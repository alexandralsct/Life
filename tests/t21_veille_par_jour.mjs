// V.0.0.7.3 : la veille finance regroupe ses articles par jour (le plus récent d'abord) : « Aujourd'hui », « Hier »,
// puis le jour en toutes lettres ; un article sans date va dans « Date non indiquée ».
import { fauxServeur, ouvrir, attendre } from './outils.mjs';

const LISTE = [
  { id: 'a', date: '2026-12-01', titre: 'Article du mardi', source: 'Presse', niveau: 'presse', lien: 'https://exemple.org/a', resume: '' },
  { id: 'b', date: '2026-12-03', titre: 'Article du jour 1', source: 'Presse', niveau: 'presse', lien: '', resume: '' },
  { id: 'c', date: '2026-12-02', titre: 'Article d\'hier', source: 'AMF', niveau: 'officielle', lien: '', resume: '', amf: true },
  { id: 'd', date: '2026-12-03T08:00:00Z', titre: 'Article du jour 2', source: 'Presse', niveau: 'presse', lien: '', resume: '' },
  { id: 'e', date: '', titre: 'Article sans date', source: 'Blog', niveau: 'autre', lien: '', resume: '' }
];
function maquette() {
  const S = fauxServeur();
  S.repondre = c => c.action !== 'veille_finance' ? null : { ok: true, jour: '2026-12-03', liste: LISTE, resume: { total: 5, officielles: 1, amf: 1, sources: [] } };
  return S;
}

export const tests = [{ nom: 'Veille finance : articles regroupés par jour, le plus récent d\'abord', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette()), p = A.page;
  await p.evaluate(() => document.getElementById('veille').click());
  await attendre(() => p.evaluate(() => document.querySelectorAll('.vf-jour').length > 0));
  const jours = await p.$$eval('.vf-jour', l => l.map(e => e.textContent));
  verif(jours.join('|') === 'Aujourd\'hui · 2 articles|Hier · 1 article|Mardi 1 décembre · 1 article|Date non indiquée · 1 article', 'un titre par jour, dans l\'ordre', jours);
  const groupes = await p.$$eval('.vf-liste', l => l.map(u => [...u.querySelectorAll('.vf-art strong')].map(s => s.firstChild.textContent).join('+')));
  verif(groupes.join('|') === 'Article du jour 1+Article du jour 2|Article d\'hier|Article du mardi|Article sans date', 'chaque article sous son jour', groupes);
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  await A.ctx.close();
} }];
