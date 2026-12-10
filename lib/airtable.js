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

// Marque le gagnant dans sa table (Statut tirage = "Gagnant").
export async function recordWinner(type, recordId) {
  if (!recordId) throw new Error('recordId manquant');
  const table = type === 'acquisition' ? 'Participations' : 'Parrainage';
  await airtable(`${table}/${recordId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      fields: { 'Statut tirage': 'Gagnant' },
      typecast: true,
    }),
  });
  return { ok: true };
}
