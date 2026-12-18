// V.0.0.9.0 : vue « Marchés » (une seule tuile) : phrase « Aujourd'hui », trois onglets (Classement / Cours / Alertes), cartes dépliables
// (aria-expanded), « Vu » toujours visible, aucun style en ligne. Téléphone ET ordinateur.
import { fauxServeur, ouvrir, pause, attendre } from './outils.mjs';

const AUJ = (() => { const d = new Date(); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); })();
const ALERTES = [
  { niveau: 'forte', valeur: 'Alpha', code: 'ALP', poche: 'Santé', cours: '12,30 €', signal: 'INTÉRESSANT', score: '80', prospectif: '72', pourquoi: 'Relais', maj: AUJ },
  { niveau: 'forte', valeur: 'Gamma', code: 'GAM', poche: '', cours: '', signal: 'INTÉRESSANT', score: '', prospectif: '65', pourquoi: '', maj: '' },
  { niveau: 'surveiller', valeur: 'Beta', code: 'BET', poche: 'Tech', cours: '5 €', signal: 'À SURVEILLER', score: '40', prospectif: '55', pourquoi: 'Correct', maj: AUJ }
];
const CARTES = [{ valeur: 'Alpha', code: 'ALP', cours: '12,30 €', var_jour: '-1,2 %', ecart_haut: '-8 %', ecart_moyenne: '+3 %', signal: 'Surveiller', score: '72', fraicheur: 'Aujourd\'hui', pourquoi: 'Loin du plus haut', autres: [] }];
function maquette(alertes) {
  const S = fauxServeur(); S.tb = [];
  S.repondre = c => {
    if (c.action !== 'tableur') return null;
    S.tb.push(c);
    if (c.onglet === 'alertes') return { ok: true, onglet: 'alertes', titre: 'Alertes', alertes, jour: '2026-12-07' };
    return { ok: true, onglet: c.onglet, titre: 'Classement', explication: '', cartes: CARTES, total: 1, jour: '2026-12-07' };
  };
  return S;
}
const texte = (p, s) => p.$$eval(s, l => l.map(e => e.textContent));
const ouvrirMarches = async p => { await p.evaluate(() => document.getElementById('tuile-marches').click()); await attendre(() => p.$('#onglet-alertes')); };

export const tests = [
{ nom: 'Marchés : phrase « Aujourd\'hui », trois onglets accessibles (rôles, flèches), aucun style en ligne', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(ALERTES)), p = A.page;
  await attendre(() => p.$('#tuile-marches .badge')); await ouvrirMarches(p);
  verif(await attendre(async () => (await texte(p, '#tb-aujourdhui'))[0] === '2 fortes, 1 à surveiller'), 'phrase du jour', await texte(p, '#tb-aujourdhui'));
  verif((await texte(p, '#vue-marches [role=tab]')).join('|') === 'Classement|Cours|Alertes', 'trois onglets');
  verif(await p.$eval('#onglet-invest', b => b.getAttribute('aria-selected') === 'true' && b.tabIndex === 0) && await p.$eval('#onglet-alertes', b => b.getAttribute('aria-selected') === 'false' && b.tabIndex === -1), 'onglet Classement choisi par défaut');
  verif(await p.$eval('#tb-panneau', e => e.getAttribute('role') === 'tabpanel' && e.getAttribute('aria-labelledby') === 'onglet-invest'), 'panneau relié à son onglet');
  await p.focus('#onglet-invest'); await p.keyboard.press('ArrowRight'); await pause(200);
  verif(await p.$eval('#onglet-suivi', b => b.getAttribute('aria-selected') === 'true') && await p.evaluate(() => document.activeElement.id) === 'onglet-suivi', 'flèche droite : onglet Cours, focus dessus');
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await pause(200);
  verif(await p.$eval('#onglet-alertes', b => b.getAttribute('aria-selected') === 'true'), 'flèche gauche : boucle sur Alertes');
  verif(await attendre(() => p.$('#vue-marches .tb-alerte')), 'cartes d\'alertes affichées');
  verif(await p.$$eval('#vue-marches [style]', l => l.length) === 0, 'aucun style en ligne');
  await A.ctx.close();
} },
{ nom: 'Marchés : carte compacte dépliable (aria-expanded), « Vu » reste visible sans déplier', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(ALERTES)), p = A.page;
  await ouvrirMarches(p); await p.evaluate(() => document.getElementById('onglet-alertes').click());
  verif(await attendre(() => p.$('#vue-marches .tb-alerte .tb-deplier')), 'bouton Détails sur la carte');
  const etat = () => p.$eval('#vue-marches .tb-alerte .tb-deplier', b => ({ e: b.getAttribute('aria-expanded'), t: b.textContent, h: document.getElementById(b.getAttribute('aria-controls')).hidden }));
  let e = await etat();
  verif(e.e === 'false' && e.h === true && e.t === 'Détails', 'replié au départ', e);
  verif(await p.$eval('#vue-marches .tb-alerte .tb-vu', b => !b.closest('.tb-detail')), '« Vu » hors du détail : visible sans déplier');
  await p.evaluate(() => document.querySelector('#vue-marches .tb-alerte .tb-deplier').click());
  e = await etat();
  verif(e.e === 'true' && e.h === false && e.t === 'Masquer', 'déplié : détail visible', e);
  await p.evaluate(() => document.querySelector('#vue-marches .tb-alerte .tb-deplier').click());
  verif((await etat()).e === 'false', 'replié de nouveau');
  // onglet Cours : variation du jour dans la carte compacte
  await p.evaluate(() => document.getElementById('onglet-invest').click());
  verif(await attendre(() => p.$('#vue-marches .tb-carte .tb-var')), 'variation du jour visible sur la carte compacte');
  verif((await texte(p, '#vue-marches .tb-carte .tb-var'))[0] === 'Jour : -1,2 %', 'texte de la variation');
  await A.ctx.close();
} },
{ nom: 'Marchés : « Rien à regarder » quand il n\'y a aucune alerte', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette([])), p = A.page;
  await pause(3000); await ouvrirMarches(p);
  verif(await attendre(async () => (await texte(p, '#tb-aujourdhui'))[0] === 'Rien à regarder'), 'phrase « Rien à regarder »', await texte(p, '#tb-aujourdhui'));
  await A.ctx.close();
} }];

// V.0.0.9.1 : familles de score, filtres, compteur collant, mini-graphiques SVG
const jjmm = d => { const x = new Date(Date.now() - d * 864e5); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0'); };
const ALERTES2 = [
  { niveau: 'forte', valeur: 'Alpha', code: 'ALP', poche: '', cours: '1 €', signal: 'INTÉRESSANT', score: '74,1', prospectif: '72', pourquoi: '', maj: jjmm(0) },
  { niveau: 'surveiller', valeur: 'Beta', code: 'BET', poche: '', cours: '5 €', signal: 'À SURVEILLER', score: '55', prospectif: '', pourquoi: '', maj: jjmm(10) },
  { niveau: 'surveiller', valeur: 'Delta', code: 'DEL', poche: '', cours: '', signal: 'À SURVEILLER', score: '12', prospectif: '', pourquoi: '', maj: jjmm(0) }
];
const CARTES2 = [
  { valeur: 'Alpha', code: 'ALP', cours: '1 €', var_jour: '-1,2 %', ecart_haut: '-8 %', ecart_moyenne: '+3 %', signal: '', score: '72', fraicheur: '', pourquoi: '', autres: [] },
  { valeur: 'Beta', code: 'BET', cours: '1 €', var_jour: '', ecart_haut: '', ecart_moyenne: '', signal: '', score: '50', fraicheur: 'Périmée', pourquoi: '', autres: [] },
  { valeur: 'Gamma', code: 'GAM', cours: '1 €', var_jour: '', ecart_haut: '', ecart_moyenne: '', signal: '', score: '49,9', fraicheur: '', pourquoi: '', autres: [] },
  { valeur: 'Omega', code: 'OME', cours: '1 €', var_jour: '', ecart_haut: '', ecart_moyenne: '', signal: '', score: '', fraicheur: '', pourquoi: '', autres: [] }
];
function maquette2() {
  const S = fauxServeur(); S.tb = [];
  S.repondre = c => { if (c.action !== 'tableur') return null; S.tb.push(c);
    return c.onglet === 'alertes' ? { ok: true, onglet: 'alertes', titre: 'Alertes', alertes: ALERTES2, jour: '2026-12-07' } : { ok: true, onglet: c.onglet, titre: 'Classement', explication: '', cartes: CARTES2, total: 4, jour: '2026-12-07' }; };
  return S;
}
tests.push(
{ nom: 'Marchés : score en trois familles (70 / 50 / moins de 50), nombre dans le détail, jamais de rang', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette2()), p = A.page;
  await p.evaluate(() => document.getElementById('tuile-marches').click());
  verif(await attendre(() => p.$('#vue-marches .tb-carte')), 'cartes affichées');
  const fam = await p.$$eval('#vue-marches .tb-carte', l => l.map(li => (li.querySelector('.tb-fam') || { textContent: '-' }).textContent));
  verif(fam.join('|') === 'À examiner|À surveiller|Pas pour l\'instant|-', '72 → À examiner, 50 → À surveiller, 49,9 → Pas pour l\'instant, vide → aucune famille', fam);
  verif((await texte(p, '#vue-marches .tb-carte:first-child .tb-detail small'))[0] === 'Score : 72', 'le nombre reste dans le détail');
  verif(!(await p.$$eval('#vue-marches .tb-carte > .tb-badges .vf-amf', l => l.some(e => /\d/.test(e.textContent)))), 'aucun nombre de score dans la carte compacte');
  verif(/trois familles/.test((await texte(p, '#vue-marches .tb-familles'))[0]), 'ligne d\'explication des familles');
  await p.evaluate(() => document.getElementById('onglet-alertes').click());
  verif(await attendre(() => p.$('#vue-marches .tb-alerte')), 'alertes affichées');
  const f2 = await p.$$eval('#vue-marches .tb-alerte', l => l.map(li => li.querySelector('.tb-fam').textContent));
  verif(f2.join('|') === 'À examiner|À surveiller|Pas pour l\'instant', '74,1 / 55 / 12 (virgule décimale comprise)', f2);
  await A.ctx.close();
} },
{ nom: 'Marchés : filtres Tout / Fort / À surveiller / Périmé et compteur « N sur M » collant', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette2()), p = A.page;
  await p.evaluate(() => document.getElementById('tuile-marches').click());
  verif(await attendre(() => p.$('#vue-marches .tb-carte')), 'cartes affichées');
  verif((await texte(p, '#vue-marches .tb-filtre')).join('|') === 'Tout (4)|Fort (1)|À surveiller (1)|Périmé (0)', 'pastilles avec leurs comptes (une carte sans date de mise à jour n\'est jamais périmée, même si sa fraîcheur dit « Périmée »)');
  verif((await texte(p, '#vue-marches .tb-compteur'))[0] === '4 sur 4', 'compteur « 4 sur 4 »');
  await p.focus('#tb-f-fort'); await p.keyboard.press('Enter'); await pause(200);
  verif((await texte(p, '#vue-marches .tb-carte > strong')).join('|') === 'AlphaALP' && (await texte(p, '#vue-marches .tb-compteur'))[0] === '1 sur 4', 'filtre Fort : 1 sur 4');
  verif(await p.$eval('#tb-f-fort', b => b.getAttribute('aria-pressed') === 'true') && await p.evaluate(() => document.activeElement.id) === 'tb-f-fort', 'pastille enfoncée, focus gardé');
  verif(await p.$eval('.tb-barre', e => getComputedStyle(e).position) === 'sticky', 'en-tête collant');
  await p.evaluate(() => document.getElementById('onglet-alertes').click());
  verif(await attendre(() => p.$('#vue-marches .tb-alerte')) && (await texte(p, '#vue-marches .tb-compteur'))[0] === '3 sur 3', 'changer d\'onglet remet « Tout »');
  verif((await texte(p, '#vue-marches .tb-filtre')).join('|') === 'Tout (3)|Fort (1)|À surveiller (1)|Périmé (1)', 'comptes des alertes (Beta : mise à jour il y a 10 jours, donc périmée et neutralisée)');
  await p.evaluate(() => document.getElementById('tb-f-surv').click());
  verif((await texte(p, '#vue-marches .tb-alerte > strong')).join('|') === 'DeltaDEL' && (await texte(p, '#vue-marches .tb-compteur'))[0] === '1 sur 3', 'filtre À surveiller : 1 sur 3 (la périmée n\'y est plus)');
  await A.ctx.close();
} },
{ nom: 'Marchés : mini-graphique SVG des écarts (createElementNS, texte équivalent, sans style en ligne)', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette2()), p = A.page;
  await p.evaluate(() => document.getElementById('tuile-marches').click());
  verif(await attendre(() => p.$('#vue-marches .tb-carte .tb-graphe')), 'graphique présent sur la carte qui a des écarts');
  verif(await p.$$eval('#vue-marches .tb-graphe', l => l.length) === 1, 'un seul graphique (les autres cartes n\'ont pas d\'écart)');
  verif(await p.$eval('#vue-marches .tb-graphe', s => s.namespaceURI === 'http://www.w3.org/2000/svg' && s.getAttribute('role') === 'img' && /Plus haut -8 %.*Moyenne \+3 %/.test(s.getAttribute('aria-label'))), 'texte équivalent (aria-label)');
  verif(await p.$$eval('#vue-marches .tb-graphe rect', l => l.map(r => r.getAttribute('class')).join('|')) === 'tb-rect tb-baisse|tb-rect tb-hausse', 'barres baisse / hausse');
  verif(await p.$$eval('#vue-marches [style], #vue-marches svg [style]', l => l.length) === 0, 'aucun style en ligne');
  await A.ctx.close();
} });
tests.push({ nom: 'Marchés : l\'onglet affiché se relit tout seul après 10 minutes (retour sur l\'app), pas avant', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(ALERTES), A = await ouvrir(nav, st, profil, S), p = A.page;
  await ouvrirMarches(p); await attendre(() => S.tb.some(c => c.onglet === 'classement'));
  const n = () => S.tb.filter(c => c.onglet === 'classement').length, n0 = n();
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pause(300);
  verif(n0 >= 1 && n() === n0, 'pas de relecture avant 10 minutes', n());
  await p.evaluate(() => { const r = Date.now.bind(Date); Date.now = () => r() + 11 * 60e3; document.dispatchEvent(new Event('visibilitychange')); });
  verif(await attendre(() => n() > n0), 'relecture après 10 minutes', n());
  await A.ctx.close();
} });
