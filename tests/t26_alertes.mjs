// V.0.0.8.0 : zone « Alertes » (onglet « 🚦 Alertes deux grilles » lu par le serveur, action tableur / onglet alertes) : les FORTES d'abord,
// pastille avec le nombre de FORTES sur la tuile, étiquette de niveau en toutes lettres, textContent seulement. Téléphone ET ordinateur.
import { fauxServeur, ouvrir, pause, attendre, ls } from './outils.mjs';

const ouvrirOnglet = async (p, k) => { await p.evaluate(() => document.getElementById('tuile-marches').click()); await attendre(() => p.$('#onglet-' + k)); await p.evaluate(k => document.getElementById('onglet-' + k).click(), k); await pause(100); };
const AUJ = (() => { const d = new Date(); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); })();   // alertes récentes : une alerte de plus de 2 jours est neutralisée
const ALERTES = [
  { niveau: 'surveiller', valeur: 'Beta', code: 'BET', poche: 'Tech', cours: '5 €', signal: 'À SURVEILLER', score: '40', prospectif: '55', pourquoi: 'Correct', maj: AUJ },
  { niveau: 'forte', valeur: 'Alpha', code: 'ALP', poche: 'Santé', cours: '12,30 €', signal: 'INTÉRESSANT', score: '80', prospectif: '72', pourquoi: 'Relais <b>x</b>', maj: AUJ },
  { niveau: 'forte', valeur: 'Gamma', code: 'GAM', poche: '', cours: '', signal: 'INTÉRESSANT', score: '', prospectif: '65', pourquoi: '', maj: '' }
];
function maquette(alertes, erreur) {
  const S = fauxServeur(); S.tb = [];
  S.repondre = c => {
    if (c.action !== 'tableur') return null;
    S.tb.push(c);
    if (erreur) return { ok: false, code: erreur, erreur: 'refus' };
    return { ok: true, onglet: 'alertes', titre: 'Alertes deux grilles', alertes, fortes: alertes.filter(a => a.niveau === 'forte').length, total: alertes.length, jour: '2026-12-07' };
  };
  return S;
}
const texte = (p, s) => p.$$eval(s, l => l.map(e => e.textContent));

export const tests = [
  { nom: 'V.0.0.8.1 : la zone Alertes reste cachée dans un fil (elle prenait la moitié de la conversation)', f: async ({ nav, st, profil, verif }) => {
    const S = maquette(ALERTES), A = await ouvrir(nav, st, profil, S); const p = A.page;
    await pause(600);
    const r = await p.evaluate(() => ({ alertes: getComputedStyle(document.getElementById('vue-marches')).display, main: document.querySelector('main').getBoundingClientRect().height,
      conv: document.getElementById('conv').getBoundingClientRect().height }));
    verif(r.alertes === 'none', 'vue Alertes cachée hors de la zone Alertes', r);
    verif(r.main > r.conv * 0.6, 'la conversation occupe la hauteur disponible', r);
    await A.ctx.close();
  } },
  { nom: 'Zone Alertes : FORTES d\'abord, pastille du nombre de FORTES, étiquettes, textContent', f: async ({ nav, st, profil, tel, verif }) => {
    const S = maquette(ALERTES), A = await ouvrir(nav, st, profil, S); const p = A.page;
    verif(await attendre(() => p.$('#fils #tuile-marches')), 'tuile Marchés dans la grille');
    verif(await attendre(() => p.$('#tuile-marches .badge')), 'pastille chargée sans ouvrir la vue (lecture au lancement)');
    verif(await p.$eval('#tuile-marches .badge', b => b.textContent === '2' && b.getAttribute('aria-hidden') === 'true') && await p.$eval('#tuile-marches', b => /2 fortes/.test(b.getAttribute('aria-label'))), 'pastille = 2 FORTES, aria-label complet');
    const h = await p.$eval('#tuile-marches', b => Math.round(b.getBoundingClientRect().height));
    verif(h >= (tel ? 44 : 36), tel ? 'cible d\'au moins 44 px' : 'cible d\'au moins 36 px', h);
    await ouvrirOnglet(p, 'alertes');
    verif(await attendre(() => p.$('#vue-marches .tb-alerte')), 'cartes affichées');
    verif(S.tb.length && S.tb.every(c => c.op === 'lire') && S.tb[S.tb.length - 1].onglet === 'alertes', 'demande « alertes » au serveur', S.tb);
    const noms = await texte(p, '#vue-marches .tb-alerte > strong');
    verif(noms.join('|') === 'AlphaALP|GammaGAM|BetaBET', 'FORTES d\'abord', noms);
    const niv = await texte(p, '#vue-marches .tb-niveau');
    verif(niv.join('|') === '🔴 FORTE|🔴 FORTE|🟠 À SURVEILLER', 'étiquette de niveau en toutes lettres', niv);
    verif(await p.$eval('#vue-marches .tb-alerte:first-child p', e => e.textContent) === 'Relais <b>x</b>' && !(await p.$('#vue-marches .tb-alerte b')), 'texte posé en textContent');
    verif((await texte(p, '#vue-marches .vf-titre'))[0].includes('2 fortes, 1 à surveiller'), 'titre avec les comptes');
    verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
    verif(JSON.stringify(await ls(p, 'tableur_alertes')).includes('Alpha'), 'dernière lecture gardée sur l\'appareil');
    await p.evaluate(() => { const r = document.querySelector('#vue-marches .retour'); r.focus(); r.click(); }); await pause(200);
    verif(await p.evaluate(() => document.activeElement.id) === 'tuile-marches', 'le focus revient à la tuile');
    await A.ctx.close();
  } },
  { nom: 'V.0.0.8.7 : bouton « Vu » : l\'alerte disparaît (liste et pastille), reste vue au rechargement, « Réafficher » la remet', f: async ({ nav, st, profil, tel, verif }) => {
    const S = maquette(ALERTES), A = await ouvrir(nav, st, profil, S); const p = A.page;
    await ouvrirOnglet(p, 'alertes');
    verif(await attendre(() => p.$('#vue-marches .tb-alerte .tb-vu')), 'bouton « Vu » sur chaque alerte');
    verif((await p.$$('#vue-marches .tb-vu')).length === 3, '3 boutons Vu');
    const h = await p.$eval('#vue-marches .tb-vu', b => Math.round(b.getBoundingClientRect().height));
    verif(h >= (tel ? 44 : 32), 'cible assez grande', h);
    await p.evaluate(() => document.querySelector('#vue-marches .tb-vu').click()); await pause(200);
    let noms = await texte(p, '#vue-marches .tb-alerte > strong');
    verif(noms.join('|') === 'GammaGAM|BetaBET', 'Alpha a disparu', noms);
    verif(!(await p.$('#vue-marches .tb-fiche')), 'Vu n\'ouvre pas la fiche');
    verif(await p.$eval('#tuile-marches', b => /1 forte\b/.test(b.getAttribute('aria-label'))), 'pastille : 1 forte');
    verif((await texte(p, '#vue-marches .tb-reafficher'))[0] === 'Réafficher les 1 alerte vue', 'bouton Réafficher');
    await p.reload(); await pause(400);
    await ouvrirOnglet(p, 'alertes');
    verif(await attendre(() => p.$('#vue-marches .tb-alerte')), 'cartes après rechargement');
    noms = await texte(p, '#vue-marches .tb-alerte > strong');
    verif(!noms.some(n => n.startsWith('Alpha')), 'Alpha reste vue après rechargement', noms);
    for (let i = 0; i < 2; i++) { await p.evaluate(() => document.querySelector('#vue-marches .tb-vu').click()); await pause(150); }
    verif((await texte(p, '#vue-marches .cr-vide'))[0] === 'Tu as tout vu.' && !(await p.$('#tuile-marches .badge')), 'tout vu : message, plus de pastille');
    await p.evaluate(() => document.querySelector('#vue-marches .tb-reafficher').click()); await pause(200);
    verif((await p.$$('#vue-marches .tb-alerte')).length === 3, 'Réafficher remet les 3 alertes');
    verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
    await A.ctx.close();
  } },
  { nom: 'Zone Alertes : aucune alerte (pas de pastille) et erreur du serveur', f: async ({ nav, st, profil, verif }) => {
    let S = maquette([]), A = await ouvrir(nav, st, profil, S); let p = A.page;
    await ouvrirOnglet(p, 'alertes');
    verif(await attendre(() => p.$('#vue-marches .cr-vide')), 'message « Aucune alerte »');
    verif((await texte(p, '#vue-marches .cr-vide'))[0] === 'Aucune alerte pour le moment.' && !(await p.$('#tuile-marches .badge')), 'texte et aucune pastille');
    await A.ctx.close();
    S = maquette([], 'non_partage'); A = await ouvrir(nav, st, profil, S); p = A.page;
    await ouvrirOnglet(p, 'alertes');
    verif(await attendre(() => p.$('#vue-marches .cr-note')), 'erreur annoncée');
    verif((await texte(p, '#vue-marches .cr-note'))[0].includes('pas encore partagé') && !(await p.$('#tuile-marches .badge')), 'message clair, aucune pastille');
    await A.ctx.close();
  } }
];
