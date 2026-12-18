// V.0.0.7.6 : les tuiles Investissement et Suivi cours affichent le tableur DANS LIFE (une carte par valeur, lecture seule).
// L'app n'appelle jamais Google : action serveur « tableur » (faux serveur ci-dessous). Plus de lien de tableur dans l'app.
import { fauxServeur, ouvrir, choisirFil, pause, attendre, ls } from './outils.mjs';

const VALEURS = [
  { valeur: 'Alpha', code: 'ALP', cours: '12,30 €', var_jour: '-1,2 %', ecart_haut: '-8 %', ecart_moyenne: '+3 %', signal: 'Surveiller', score: '72', fraicheur: 'Aujourd\'hui', pourquoi: 'Loin du plus haut <b>x</b>', autres: [{ k: 'Divers', v: 'info' }] },
  { valeur: 'Beta', code: 'BET', cours: '5 €', var_jour: '+0,4 %', ecart_haut: '', ecart_moyenne: '', signal: '', score: '', fraicheur: '', pourquoi: '', autres: [] }
];
function maquette(mode) {
  const S = fauxServeur(); S.tb = [];
  S.repondre = c => {
    if (c.action !== 'tableur') return null;
    S.tb.push(c);
    if (mode.erreur) return { ok: false, code: mode.erreur, erreur: 'refus' };
    return { ok: true, onglet: c.onglet, titre: c.onglet === 'classement' ? 'Classement intérêt' : 'Suivi cours de la bourse', explication: c.onglet === 'classement' ? 'Le score mesure l\'intérêt.' : '', cartes: VALEURS, total: 2, jour: '2026-12-05' };
  };
  return S;
}
const ouvrirOnglet = async (p, k) => { await p.evaluate(() => document.getElementById('tuile-marches').click()); await attendre(() => p.$('#onglet-' + k)); await p.evaluate(k => document.getElementById('onglet-' + k).click(), k); await pause(100); };
const texte = (p, s) => p.$$eval(s, l => l.map(e => e.textContent));

export const tests = [{ nom: 'Tuiles Investissement et Suivi cours : le tableur s\'affiche dans LIFE (cartes, lecture seule)', f: async ({ nav, st, profil, tel, verif }) => {
  const S = maquette({}), A = await ouvrir(nav, st, profil, S, { init: { investUrl: 'ancien-lien-fictif' } }); const p = A.page;
  verif(await attendre(() => p.$('#fils #tuile-marches')) && !(await p.$('#tuile-invest, #tuile-suivi, #tuile-alertes')), 'une seule tuile Marchés (plus les trois anciennes)');
  const t = await p.$$eval('#fils button', l => l.map(b => b.id || ''));
  verif(t.indexOf('tuile-marches') === t.indexOf('valider') + 1 && t.indexOf('notes') === t.indexOf('tuile-marches') + 1 && t.indexOf('valider') === t.indexOf('pistes') + 1 && t.indexOf('pistes') === t.indexOf('offres') + 1, 'à la suite des tuiles de vues', t);
  const g = await p.$$eval('#tuile-marches', l => l.map(b => ({ t: b.querySelector('.nom').textContent, a: b.getAttribute('aria-label'), svg: !!b.querySelector('svg'), h: Math.round(b.getBoundingClientRect().height) })));
  verif(g.map(x => x.t).join('|') === 'Marchés' && g.every(x => x.svg), 'nom et icône', g);
  verif(g.every(x => x.h >= (tel ? 44 : 36)), tel ? 'cibles d\'au moins 44 px' : 'cibles d\'au moins 36 px', g);
  verif(!(await p.$('#liens-tableur')), 'plus de rubrique « Liens du tableur » dans les Réglages');
  const lien = await p.evaluate(() => { window.__ouv = 0; window.open = () => { window.__ouv++; return null; }; return typeof urlInvestOk; });
  verif(lien === 'undefined', 'plus de fonction de lien');

  await p.evaluate(() => document.getElementById('tuile-marches').click());
  verif(await attendre(() => p.$('#vue-marches .tb-carte')), 'Classement : cartes affichées');
  verif(S.tb.length === 1 && S.tb[0].onglet === 'classement' && S.tb[0].op === 'lire', 'demande « classement » au serveur', S.tb);
  verif(await p.evaluate(() => window.__ouv) === 0, 'aucun onglet de navigateur ouvert');
  verif(await p.evaluate(() => document.body.classList.contains('marches')) && await p.$eval('#tuile-marches', b => b.getAttribute('aria-pressed') === 'true'), 'vue ouverte, tuile enfoncée');
  const noms = await texte(p, '#vue-marches .tb-carte > strong');
  verif(noms.join('|') === 'AlphaALP|BetaBET', 'une carte par valeur', noms);
  const ch = await texte(p, '#vue-marches .tb-carte:first-child .tb-ch');
  verif(ch.join('|') === 'Cours12,30 €|Var. jour-1,2 %|Écart au plus haut-8 %|Écart à la moyenne+3 %', 'champs clés', ch);
  verif(await p.$eval('#vue-marches .tb-carte:first-child dd.tb-baisse', e => e.textContent) === '-1,2 %' && await p.$eval('#vue-marches .tb-carte:nth-child(2) dd.tb-hausse', e => e.textContent) === '+0,4 %', 'variation : baisse / hausse');
  verif((await texte(p, '#vue-marches .vf-sources')).join('') === 'Le score mesure l\'intérêt.', 'phrase d\'explication du score');
  verif(await p.$eval('#vue-marches .tb-carte:first-child p', e => e.textContent) === 'Loin du plus haut <b>x</b>' && !(await p.$('#vue-marches .tb-carte b')), 'texte posé en textContent (aucun HTML)');
  verif((await texte(p, '#vue-marches .tb-carte:first-child .vf-amf')).join('|') === 'Surveiller|À examiner', 'signal et famille du score (72 = À examiner)');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  verif(JSON.stringify(await ls(p, 'tableur_invest')).includes('Alpha') && await ls(p, 'investUrl'), 'dernière lecture gardée ; ancien lien non effacé');

  // actualiser, puis Suivi cours (autre onglet)
  await p.evaluate(() => document.querySelector('#vue-marches .cr-maj').click()); await pause(400);
  verif(S.tb.length === 2, 'Actualiser refait la demande', S.tb.length);
  await p.evaluate(() => { const r = document.querySelector('#vue-marches .retour'); r.focus(); r.click(); }); await pause(200);
  verif(await p.evaluate(() => document.activeElement.id) === 'tuile-marches', 'le focus revient à la tuile');
  await ouvrirOnglet(p, 'suivi');
  verif(await attendre(() => p.$('#vue-marches .tb-carte')), 'Suivi cours : cartes affichées');
  verif(S.tb[S.tb.length - 1].onglet === 'suivi', 'demande « suivi » au serveur');
  verif((await texte(p, '#vue-marches .vf-sources')).length === 0, 'pas de phrase d\'explication sur Suivi cours');
  await choisirFil(p, 'Patrimoine'); await pause(200);
  verif(!(await p.evaluate(() => document.body.classList.contains('marches'))), 'choisir un fil ferme la vue');
  await A.ctx.close();
} },
{ nom: 'Tuiles du tableur : messages clairs (classeur pas partagé, serveur sans classeur, serveur absent)', f: async ({ nav, st, profil, verif }) => {
  for (const [erreur, attendu] of [['non_partage', /pas encore partagé/], ['non_configure', /pas encore branché/], ['structure', /forme n'est pas celle attendue/]]) {
    const A = await ouvrir(nav, st, profil, maquette({ erreur })), p = A.page;
    await ouvrirOnglet(p, 'suivi');
    verif(await attendre(() => p.$('#vue-marches .cr-note')), 'message affiché (' + erreur + ')');
    verif(attendu.test(await p.$eval('#vue-marches .cr-note', e => e.textContent)), 'message clair (' + erreur + ')', await p.$eval('#vue-marches .cr-note', e => e.textContent));
    verif(await p.$eval('#vue-marches .cr-maj', b => b.textContent === 'Actualiser' && !b.disabled), 'bouton Actualiser disponible');
    await A.ctx.close();
  }
} }];
