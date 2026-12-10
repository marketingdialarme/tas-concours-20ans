'use client';
import { useEffect } from 'react';

export default function Page() {
  useEffect(() => {
    const $ = (id) => document.getElementById(id);
    const scenes = ['start', 'draw', 'win', 'end'];
    const show = (id) => scenes.forEach((s) => $(s).classList.toggle('on', s === id));

    const CONFIG = {
      tirages: [
        { type: 'parrainage', titre: 'Parrainage', prize: 'Lot : un an de service de télésurveillance offert' },
        { type: 'acquisition', titre: 'Grand Jeu des 20 ans', prize: 'Lot : une année de surveillance 100% offerte (kit + installation + télésurveillance)' },
      ],
      dureeDefilement: 5600,
    };
    const rnd = (a) => a[Math.floor(Math.random() * a.length)];
    const ITEM = 60, CENTER = 2;

    function moisCourant() {
      const d = new Date();
      return String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    }

    async function fetchList(type) {
      const mois = ($('moisInput').value || '').trim() || moisCourant();
      const res = await fetch(`/api/participants?type=${type}&mois=${encodeURIComponent(mois)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur de chargement');
      return data.list || [];
    }

    function buildStrip(list, winner) {
      const strip = $('strip');
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      strip.innerHTML = '';
      const total = 70, winIndex = total - 8;
      const pool = list.length ? list : [{ display: '—', localite: '' }];
      for (let i = 0; i < total; i++) {
        const p = i === winIndex ? winner : rnd(pool);
        const d = document.createElement('div');
        d.className = 'item' + (i === winIndex ? ' winner-target' : '');
        const s1 = document.createElement('span');
        s1.textContent = p.display;
        const s2 = document.createElement('span');
        s2.className = 'city';
        s2.textContent = p.localite ? ' · ' + p.localite : '';
        d.appendChild(s1);
        d.appendChild(s2);
        strip.appendChild(d);
      }
      return winIndex;
    }

    function showError(i, msg) {
      show('draw');
      $('drawErr').textContent = msg;
      const btn = $('retryBtn');
      btn.style.display = 'inline-block';
      btn.onclick = () => runDraw(i);
    }

    async function runDraw(i) {
      const t = CONFIG.tirages[i];
      show('draw');
      $('drawStep').textContent = `Tirage ${i + 1} / ${CONFIG.tirages.length}`;
      $('drawTitle').textContent = t.titre;
      $('drawCount').textContent = '…';
      $('drawErr').textContent = '';
      $('retryBtn').style.display = 'none';
      $('band').classList.remove('win');

      let list;
      try {
        list = await fetchList(t.type);
      } catch (e) {
        showError(i, e.message);
        return;
      }
      $('drawCount').textContent = list.length;
      if (list.length === 0) {
        showError(i, `Aucun participant pour « ${t.titre} » ce mois.`);
        return;
      }

      const winner = rnd(list);
      const winIndex = buildStrip(list, winner);
      const strip = $('strip');
      const finalY = -(winIndex * ITEM) + CENTER * ITEM;
      void strip.offsetHeight;
      strip.style.transition = `transform ${CONFIG.dureeDefilement}ms cubic-bezier(.12,.62,.17,1)`;
      strip.style.transform = `translateY(${finalY}px)`;
      strip.addEventListener(
        'transitionend',
        () => {
          $('band').classList.add('win');
          const el = strip.querySelector('.winner-target');
          if (el) el.classList.add('winner');
          setTimeout(() => showWinner(i, winner), 1100);
        },
        { once: true }
      );
    }

    function showWinner(i, winner) {
      const t = CONFIG.tirages[i];
      show('win');
      $('winFor').textContent = t.titre;
      $('winName').textContent = (winner.display || '').split(' ')[0];
      $('winPrize').textContent = t.prize;
      // Enregistrement du gagnant (non bloquant pour le live)
      const mois = ($('moisInput').value || '').trim() || moisCourant();
      fetch('/api/winner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: t.type, recordId: winner.id, mois }),
      }).catch(() => {});
      const btn = $('winBtn');
      if (i < CONFIG.tirages.length - 1) {
        btn.textContent = 'Passer au 2ᵉ tirage';
        btn.onclick = () => runDraw(i + 1);
      } else {
        btn.textContent = 'Terminer';
        btn.onclick = () => show('end');
      }
      burst();
    }

    function burst() {
      const colors = ['#ffed00', '#ffffff', '#fff45e', '#8a8a90'];
      const stage = $('stage');
      for (let k = 0; k < 70; k++) {
        const c = document.createElement('div');
        c.className = 'confetti';
        c.style.background = rnd(colors);
        c.style.left = 10 + Math.random() * 80 + '%';
        stage.appendChild(c);
        const x = (Math.random() * 2 - 1) * 140, y = 320 + Math.random() * 220, r = Math.random() * 720;
        c.animate(
          [
            { transform: 'translate(0,0) rotate(0)', opacity: 1 },
            { transform: `translate(${x}px,${y}px) rotate(${r}deg)`, opacity: 0 },
          ],
          { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.3,1)' }
        ).onfinish = () => c.remove();
      }
    }

    $('startBtn').onclick = () => runDraw(0);
    $('replayBtn').onclick = () => show('start');
  }, []);

  return (
    <div className="stage" id="stage">
      <div className="brandbar"><span className="dot"></span>Dialarme · <b>20&nbsp;ans</b></div>

      <section className="scene on" id="start">
        <h1>Tirage au <span>sort</span></h1>
        <div className="sub">Concours des 20 ans — en direct</div>
        <div className="mois-row">
          <label htmlFor="moisInput">Mois du tirage&nbsp;:</label>
          <input id="moisInput" type="text" placeholder="MM/YYYY" defaultValue="" />
        </div>
        <button className="btn" id="startBtn">▶ Lancer le 1er tirage</button>
      </section>

      <section className="scene" id="draw">
        <div className="step" id="drawStep">Tirage 1 / 2</div>
        <div className="title" id="drawTitle">—</div>
        <div className="count-chip"><span className="n" id="drawCount">0</span>&nbsp;participants</div>
        <div className="reel-wrap">
          <div className="fade-t"></div>
          <div className="fade-b"></div>
          <div className="band" id="band"></div>
          <div className="strip" id="strip"></div>
        </div>
        <div className="err" id="drawErr"></div>
        <button className="btn ghost" id="retryBtn" style={{ display: 'none' }}>Réessayer</button>
      </section>

      <section className="scene winscene" id="win">
        <div className="tag">🎉 Gagnant</div>
        <div className="for" id="winFor">Concours</div>
        <div className="name" id="winName">—</div>
        <div className="prize" id="winPrize"></div>
        <button className="btn" id="winBtn">Passer au 2ᵉ tirage</button>
      </section>

      <section className="scene" id="end">
        <h2>Merci à toutes et à tous 🎉</h2>
        <p>Rendez-vous le mois prochain pour un nouveau tirage.</p>
        <button className="btn ghost" id="replayBtn" style={{ marginTop: '22px' }}>Recommencer</button>
      </section>
    </div>
  );
}
