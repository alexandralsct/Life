// V.0.0.8.4 : veille finance — date sur chaque article, bouton « Lu » (l'article disparaît pour de bon, même si le serveur le renvoie encore),
// bouton « Note » (la note part au serveur, puis apparaît dans la tuile « Notes », onglet Investissement).
import { fauxServeur, ouvrir, attendre, pause } from './outils.mjs';

const LISTE = [
  { id: 'a', date: '2026-12-13', titre: 'Article A', source: 'Alerte Google', niveau: 'presse', lien: 'https://exemple.test/a', resume: 'Résumé A' },
  { id: 'b', date: '2026-12-12', titre: 'Article B', source: 'Presse', niveau: 'presse', lien: '', resume: '' }
];
function maquette() {
  const S = fauxServeur(); S.recu = []; S.notes = [];
  S.repondre = c => {
    if (c.action === 'veille_finance' && (!c.op || c.op === 'liste')) return { ok: true, jour: '2026-12-13', liste: LISTE, resume: { total: 2, officielles: 0, amf: 0, sources: [] } };   // renvoie TOUJOURS les deux
    if (c.action === 'veille_finance') {
      S.recu.push(c);
      if (c.op === 'note') S.notes.push({ id: 'n-1', onglet: 'Investissement', titre: 'Article B', lien: '', date_article: '2026-12-12', date_note: '2026-12-13', source: 'Presse', texte: c.texte });
      return { ok: true };
    }
    if (c.action === 'notes') return { ok: true, liste: S.notes, onglets: ['Investissement'] };
    return null;
  };
  return S;
}
const nb = p => p.evaluate(() => document.querySelectorAll('#vue-veille .vf-art').length);

export const tests = [{ nom: 'Veille finance : date, Lu (ne revient jamais) et Note (tuile Notes › Investissement)', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page;
  await p.evaluate(() => document.getElementById('veille').click());
  verif(await attendre(async () => (await nb(p)) === 2), '2 articles');
  const petit = await p.$$eval('#vue-veille .vf-art small', l => l.map(e => e.textContent));
  verif(petit[0].startsWith('13/12/2026') && petit[1].startsWith('12/12/2026'), 'la date est sur chaque article', petit);
  const boutons = await p.$$eval('#vue-veille .vf-art', l => [...l[0].querySelectorAll('button')].map(b => b.textContent));
  verif(boutons.join('|') === 'Lu|Note', 'boutons Lu et Note côte à côte', boutons);
  // Note sur l'article B
  await p.evaluate(() => { const li = [...document.querySelectorAll('#vue-veille .vf-art')].find(x => /Article B/.test(x.textContent)); [...li.querySelectorAll('button')].find(b => b.textContent === 'Note').click(); });
  await attendre(() => p.$('#vue-veille textarea.vf-note'));
  await p.fill('#vue-veille textarea.vf-note', 'À suivre : taux du Livret A');
  await p.evaluate(() => [...document.querySelectorAll('#vue-veille button')].find(b => b.textContent === 'Enregistrer la note').click());
  verif(await attendre(async () => S.recu.some(c => c.op === 'note' && c.id === 'b' && c.texte === 'À suivre : taux du Livret A')), 'la note part au serveur avec l\'id de l\'article', S.recu);
  verif(await attendre(() => p.evaluate(() => /Note enregistrée/.test(document.getElementById('vue-veille').textContent))), 'confirmation affichée');
  verif((await nb(p)) === 2, 'une note ne fait pas disparaître l\'article');
  // Lu sur l'article A
  await p.evaluate(() => { const li = [...document.querySelectorAll('#vue-veille .vf-art')].find(x => /Article A/.test(x.textContent)); [...li.querySelectorAll('button')].find(b => b.textContent === 'Lu').click(); });
  verif(await attendre(async () => (await nb(p)) === 1), 'Article A lu : disparaît');
  verif(S.recu.some(c => c.op === 'lu' && c.id === 'a'), 'demande « lu » envoyée', S.recu);
  await p.evaluate(() => document.querySelector('#vue-veille .cr-maj').click()); await pause(900);
  verif((await nb(p)) === 1, 'le serveur le renvoie encore, mais il ne revient pas');
  await p.reload(); await attendre(() => p.$('#veille')); await p.evaluate(() => document.getElementById('veille').click()); await pause(1200);
  verif((await nb(p)) === 1, 'après rechargement de l\'app, toujours masqué');
  // Tuile Notes
  await p.evaluate(() => document.getElementById('notes').click());
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-notes .vf-art').length === 1)), 'la note est dans la tuile Notes');
  const t = await p.$eval('#vue-notes', e => e.textContent);
  verif(/Investissement/.test(t) && /Article B/.test(t) && /taux du Livret A/.test(t) && /12\/12\/2026/.test(t), 'onglet Investissement, titre, texte et date de l\'article', t);
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  await A.ctx.close();
} }];
