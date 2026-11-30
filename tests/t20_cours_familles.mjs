// V.0.0.6.6 : l'onglet « Cours » sépare chaque famille du serveur (finance, IA, patrimoine, bitcoin, entreprises,
// méthodes, spirituel) au lieu de tout ranger dans Finance ; une famille sans cours n'a pas d'onglet (sauf Finance et IA).
import { fauxServeur, ouvrir, attendre } from './outils.mjs';

const LISTE = [
  { id: 'finance-1', famille: 'finance', numero: 1, date: '2026-11-01', titre: 'Les taux', lu: '', dispo: true },
  { id: 'patrimoine-1', famille: 'patrimoine', numero: 1, date: '2026-11-02', titre: 'La SCI', lu: '', dispo: true },
  { id: 'patrimoine-2', famille: 'patrimoine', numero: 2, date: '2026-11-03', titre: 'Le démembrement', lu: 'oui', dispo: true },
  { id: 'bitcoin-1', famille: 'bitcoin', numero: 1, date: '2026-11-04', titre: 'Les portefeuilles', lu: '', dispo: true },
  { id: 'methodes-1', famille: 'METHODES', numero: 1, date: '2026-11-05', titre: 'La revue de semaine', lu: '', dispo: true },
  { id: 'x-1', famille: 'inconnue', numero: 1, date: '2026-11-06', titre: 'Famille inconnue', lu: '', dispo: true }
];
function maquette() {
  const S = fauxServeur();
  S.repondre = c => c.action !== 'cours' ? null : c.op === 'liste' ? { ok: true, cours: LISTE } : c.op === 'lire' ? { ok: true, cours: { ...LISTE.find(x => x.id === c.id), texte: 'Texte' } } : { ok: true };
  return S;
}
const fams = p => p.$$eval('.cr-fam', l => l.map(b => b.textContent));
const titres = p => p.$$eval('.cr-item strong', l => l.map(e => e.textContent));

export const tests = [{ nom: 'Cours : une famille par sujet (patrimoine, bitcoin, méthodes…), onglets vides masqués, famille inconnue dans Finance', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette()), p = A.page;
  await p.evaluate(() => document.getElementById('cours').click());
  await attendre(() => p.evaluate(() => document.querySelectorAll('.cr-item').length > 0));
  const f = await fams(p);
  verif(f.join() === 'Finance (2),IA (0),Patrimoine (2),Bitcoin (1),Méthodes (1)', 'un onglet par famille présente, Finance et IA toujours là', f);
  verif((await titres(p)).join() === 'Famille inconnue,Les taux', 'Finance : ses cours et la famille inconnue', await titres(p));
  await p.evaluate(() => document.querySelector('.cr-fam[data-famille="patrimoine"]').click());
  verif((await titres(p)).join() === 'Le démembrement,La SCI', 'Patrimoine : ses deux cours, du plus récent au plus ancien', await titres(p));
  verif((await p.$eval('.cr-liste', e => e.getAttribute('aria-label'))) === 'Cours de patrimoine', 'liste nommée pour le lecteur d\'écran');
  await p.evaluate(() => document.querySelector('.cr-fam[data-famille="methodes"]').click());
  verif((await titres(p)).join() === 'La revue de semaine', 'Méthodes : famille reconnue même écrite en majuscules');
  await p.evaluate(() => document.querySelector('.cr-item').click());
  verif(await attendre(() => p.evaluate(() => /Cours de méthodes de travail/.test((document.querySelector('.cr-meta') || {}).textContent || ''))), 'la fiche du cours nomme sa famille');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'les onglets ne font pas déborder la page');
  await A.ctx.close();
} }];
