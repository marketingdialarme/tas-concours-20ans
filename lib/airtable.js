// Accès Airtable — UNIQUEMENT côté serveur (le token ne doit jamais partir au navigateur).

const API = 'https://api.airtable.com/v0';

function baseId() {
  const id = process.env.AIRTABLE_BASE_ID;
  if (!id) throw new Error('AIRTABLE_BASE_ID manquant');
  return id;
}

async function airtable(path, opts = {}) {
  const token = process.env.AIRTABLE_TOKEN;
  if (!token) throw new Error('AIRTABLE_TOKEN manquant');
  const res = await fetch(`${API}/${baseId()}/${path}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Airtable ${res.status}: ${body}`);
  }
  return res.json();
}

// « Marie Dupont » -> « Marie D. » (affichage RGPD-safe)
function displayFromFull(nom) {
  const parts = (nom || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  const prenom = parts[0];
  const initiale = parts.length > 1 ? parts[parts.length - 1][0].toUpperCase() + '.' : '';
  return (prenom + (initiale ? ' ' + initiale : '')).trim();
}

function listFromRecords(records, nameField) {
  return records.map((r) => ({
    id: r.id,
    display: displayFromFull(r.fields[nameField]),
    localite: r.fields['Localité'] || '',
  }));
}

// Récupère les participants éligibles du mois (format mois : "MM/YYYY").
export async function getParticipants(type, mois) {
  if (!mois) throw new Error('Mois manquant');

  if (type === 'acquisition') {
    const formula = `AND({Mois}='${mois}', {OTP vérifié}=TRUE())`;
    const params = new URLSearchParams();
    params.set('filterByFormula', formula);
    params.append('fields[]', 'Nom complet');
    params.append('fields[]', 'Localité');
    const data = await airtable(`Participations?${params.toString()}`);
    return listFromRecords(data.records, 'Nom complet');
  }

  // parrainage
  const formula = `{Mois}='${mois}'`;
  const params = new URLSearchParams();
  params.set('filterByFormula', formula);
  params.append('fields[]', 'Parrain');
  params.append('fields[]', 'Localité');
  const data = await airtable(`Parrainage?${params.toString()}`);
  return listFromRecords(data.records, 'Parrain');
}

// Champs de lien dans la table Tirages (par ID, plus robuste que les noms).
const TIRAGE_LINK_FIELD = {
  acquisition: 'fldgSivksleCJ3Zxi', // Tirages → Gagnant (lien Participations)
  parrainage: 'fldNPUSHE4xMN5pjF', // Tirages → Parrainage (lien Parrainage)
};
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// Trouve la ligne du mois dans Tirages, par nom (« Mois AAAA ») ou par Date du tirage.
async function findTirageId(mois) {
  const [mm, yyyy] = String(mois).split('/');
  const idx = parseInt(mm, 10) - 1;
  if (!(idx >= 0 && idx <= 11)) return null;
  const moisFr = MOIS_FR[idx];
  const data = await airtable('Tirages?pageSize=50');
  for (const r of data.records) {
    const nom = String(r.fields['Tirage'] || '').toLowerCase();
    if (nom.includes(moisFr) && nom.includes(String(yyyy))) return r.id;
    const date = r.fields['Date du tirage'];
    if (date) {
      const d = new Date(date);
      if (d.getUTCFullYear() === parseInt(yyyy, 10) && d.getUTCMonth() === idx) return r.id;
    }
  }
  return null;
}

// Liste les IDs des participants acquisition éligibles du mois (OTP vérifié + Mois).
async function listEligibleAcquisitionIds(mois) {
  const base = new URLSearchParams();
  base.set('filterByFormula', `AND({Mois}='${mois}', {OTP vérifié}=TRUE())`);
  base.append('fields[]', 'Mois');
  let records = [];
  let offset;
  do {
    const p = new URLSearchParams(base);
    if (offset) p.set('offset', offset);
    const data = await airtable(`Participations?${p.toString()}`);
    records = records.concat(data.records);
    offset = data.offset;
  } while (offset);
  return records.map((r) => r.id);
}

// Marque les non-gagnants acquisition du mois : Statut tirage = "Non-gagnant", Statut traitement = "À traiter".
async function markNonWinnersAcquisition(mois, winnerId) {
  const ids = (await listEligibleAcquisitionIds(mois)).filter((id) => id !== winnerId);
  for (let i = 0; i < ids.length; i += 10) {
    const chunk = ids.slice(i, i + 10).map((id) => ({
      id,
      fields: { 'Statut tirage': 'Non-gagnant', 'Statut traitement': 'À traiter' },
    }));
    await airtable('Participations', {
      method: 'PATCH',
      body: JSON.stringify({ records: chunk, typecast: true }),
    });
  }
}

// Marque le gagnant (Statut tirage = "Gagnant") et le lie à la ligne du mois dans Tirages.
export async function recordWinner(type, recordId, mois) {
  if (!recordId) throw new Error('recordId manquant');
  const table = type === 'acquisition' ? 'Participations' : 'Parrainage';

  // 1) Statut du gagnant dans sa table
  await airtable(`${table}/${recordId}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: { 'Statut tirage': 'Gagnant' }, typecast: true }),
  });

  // 2) Lien vers la ligne du mois dans Tirages (best effort — ne bloque pas le live)
  let linkedTirageId = null;
  if (mois) {
    try {
      const tirageId = await findTirageId(mois);
      if (tirageId) {
        await airtable(`Tirages/${tirageId}`, {
          method: 'PATCH',
          body: JSON.stringify({ fields: { [TIRAGE_LINK_FIELD[type]]: [recordId] } }),
        });
        linkedTirageId = tirageId;
      }
    } catch (_) {
      /* lien non critique : on continue */
    }
  }

  // 3) Non-gagnants acquisition « À traiter » (best effort)
  if (type === 'acquisition' && mois) {
    try {
      await markNonWinnersAcquisition(mois, recordId);
    } catch (_) {
      /* non critique */
    }
  }

  return { ok: true, linkedTirageId };
}
