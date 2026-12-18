// V.0.0.7.7 : un appui sur une carte du tableur ouvre la fiche de l'entreprise (onglet « Fiches entreprises », jointure par le code),
// et un refus du serveur (ok:false + code) garde son vrai message au lieu de « pas encore branché ».
import { fauxServeur, ouvrir, pause, attendre } from './outils.mjs';

const ouvrirOnglet = async (p, k) => { await p.evaluate(() => document.getElementById('tuile-marches').click()); await attendre(() => p.$('#onglet-' + k)); await p.evaluate(k => document.getElementById('onglet-' + k).click(), k); await pause(100); };
const CARTES = [
  { valeur: 'Alpha', code: 'NASDAQ:ALP', cours: '12,30 €', var_jour: '-1,2 %', ecart_haut: '', ecart_moyenne: '', signal: '', score: '', fraicheur: '', pourquoi: '', autres: [] },
  { valeur: 'Sans fiche', code: 'EPA:ZZZ', cours: '5 €', var_jour: '', ecart_haut: '', ecart_moyenne: '', signal: '', score: '', fraicheur: '', pourquoi: '', autres: [] },
  { valeur: 'Sans code', code: '', cours: '1 €', var_jour: '', ecart_haut: '', ecart_moyenne: '', signal: '', score: '', fraicheur: '', pourquoi: '', autres: [] }
];
const FICHES = [
  { code: 'NASDAQ:ALP', nom: 'Alpha Corp', poche: 'IA', fait: 'Fabrique des puces <b>x</b>.', pourquoi: 'Poche IA.', risques: 'Cycle du secteur.', pays: 'États-Unis', taille: 'grande', type: 'action', sources: 'Site officiel', a_verifier: 'oui' },
  { code: 'EPA:BET', nom: 'Beta', poche: 'Eau', fait: 'Eau.', pourquoi: '', risques: '', pays: 'France', taille: 'petite', type: 'action', sources: '', a_verifier: 'non' }
];
function maquette(mode = {}) {
  const S = fauxServeur(); S.tb = [];
  S.repondre = c => {
    if (c.action !== 'tableur') return null;
    S.tb.push(c.onglet);
    if (c.onglet === 'fiches') return mode.fichesKo ? { ok: false, code: 'non_partage', erreur: 'refus' } : { ok: true, onglet: 'fiches', titre: 'Fiches entreprises', fiches: FICHES, avertissement: 'Jamais un conseil d\'achat.', total: 2, jour: '2026-12-06' };
    if (mode.erreur) return { ok: false, code: mode.erreur, erreur: mode.texte || 'refus' };
    return { ok: true, onglet: c.onglet, titre: 'Suivi cours de la bourse', explication: '', cartes: CARTES, total: 3, jour: '2026-12-06' };
  };
  return S;
}
const txt = (p, s) => p.$$eval(s, l => l.map(e => e.textContent));

export const tests = [{ nom: 'Fiches entreprises : appui sur une carte → fiche, retour à la liste, fiche absente', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page;
  await ouvrirOnglet(p, 'suivi');
  verif(await attendre(() => p.$('#vue-marches .tb-carte')), 'cartes affichées');
  verif(await p.$$eval('#vue-marches .tb-fiche-bouton', l => l.length) === 2, 'bouton « Voir la fiche » seulement sur les cartes qui ont un code');
  await p.evaluate(() => document.querySelector('#vue-marches .tb-fiche-bouton').click());   // « Voir la fiche » (dans le détail de la carte)
  verif(await attendre(() => p.$('#vue-marches .tb-fiche h2')), 'fiche ouverte');
  verif(S.tb.includes('fiches'), 'onglet « fiches » demandé au serveur', S.tb);
  verif((await txt(p, '#vue-marches .tb-fiche h2'))[0] === 'Alpha CorpNASDAQ:ALP', 'nom et code');
  verif((await txt(p, '#vue-marches .tb-fiche .vf-amf')).join('|') === 'IA|action|Taille : grande|États-Unis', 'étiquettes');
  verif((await txt(p, '#vue-marches .tb-fiche h3')).join('|') === 'Ce que fait l\'entreprise|Pourquoi elle est dans la liste|Risques principaux|Sources', 'rubriques (vides omises)');
  verif(await p.$eval('#vue-marches .tb-fiche p:not(.cr-note):not(.vf-info)', e => e.textContent) === 'Fabrique des puces <b>x</b>.' && !(await p.$('#vue-marches .tb-fiche b')), 'texte posé en textContent');
  verif(/À vérifier/.test(await p.$eval('#vue-marches .tb-fiche .cr-note', e => e.textContent)), 'alerte « à vérifier »');
  verif((await txt(p, '#vue-marches .tb-fiche .vf-info'))[0] === 'Jamais un conseil d\'achat.', 'avertissement du tableur');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  await p.evaluate(() => document.querySelector('#vue-marches .tb-fiche .cr-maj').click());
  verif(await attendre(() => p.$('#vue-marches .tb-carte')) && !(await p.$('#vue-marches .tb-fiche')), 'retour à la liste');
  verif(await p.evaluate(() => document.activeElement.dataset.code) === 'NASDAQ:ALP', 'le focus revient au bouton de la carte');
  await p.evaluate(() => document.querySelectorAll('#vue-marches .tb-fiche-bouton')[1].click());
  verif(await attendre(() => p.$('#vue-marches .tb-fiche .cr-note')), 'fiche absente : message');
  verif(await p.$eval('#vue-marches .tb-fiche .cr-note', e => e.textContent) === 'Pas encore de fiche', 'texte « Pas encore de fiche »');
  verif(S.tb.filter(x => x === 'fiches').length === 1, 'fiches chargées une seule fois', S.tb);
  await A.ctx.close();
} },
{ nom: 'Fiches entreprises : serveur qui refuse → « Pas encore de fiche » et retour possible', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette({ fichesKo: true })), p = A.page;
  await ouvrirOnglet(p, 'suivi');
  verif(await attendre(() => p.$('#vue-marches .tb-carte')), 'cartes affichées');
  await p.evaluate(() => document.querySelector('#vue-marches .tb-fiche-bouton').click()); await pause(500);
  verif(/^Pas encore de fiche/.test(await p.$eval('#vue-marches .tb-fiche .cr-note', e => e.textContent)), 'message clair');
  verif(!!(await p.$('#vue-marches .tb-fiche .cr-maj')), 'bouton de retour présent');
  await A.ctx.close();
} },
{ nom: 'Tuiles du tableur : le vrai message du serveur s\'affiche (plus de « pas encore branché » pour toute erreur)', f: async ({ nav, st, profil, verif }) => {
  for (const [erreur, texte, attendu, interdit] of [['structure', 'ligne d\'en-têtes introuvable', /forme n'est pas celle attendue/, /pas encore branché/], ['indisponible', 'lecture du tableur impossible : réessaie dans une minute', /impossible pour le moment/, /pas encore branché/],
    ['non_partage', 'le classeur n\'est pas partagé', /pas encore partagé/, /pas encore branché/], ['autre_code', 'quelque chose d\'inconnue', /quelque chose d'inconnue/, /pas encore branché/], ['non_configure', 'le serveur ne connaît pas encore le classeur', /pas encore branché/, /^$/]]) {
    const A = await ouvrir(nav, st, profil, maquette({ erreur, texte })), p = A.page;
    await ouvrirOnglet(p, 'suivi');
    verif(await attendre(() => p.$('#vue-marches .cr-note')), 'message (' + erreur + ')');
    const m = await p.$eval('#vue-marches .cr-note', e => e.textContent);
    verif(attendu.test(m) && !interdit.test(m), 'vrai message pour ' + erreur, m);
    await A.ctx.close();
  }
} }];
