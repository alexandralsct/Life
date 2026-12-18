// Décision du 2026-12-15 : « Vu » des alertes bourse valable sur TOUS les appareils (enregistré dans la carte par le serveur), gardé 30 jours.
// Deux appareils = deux contextes de navigateur qui parlent au même faux serveur (la carte simulée). Téléphone ET ordinateur.
import { fauxServeur, ouvrir, pause, attendre, ls } from './outils.mjs';

const ALERTES = [
  { niveau: 'forte', valeur: 'Alpha', code: 'ALP', poche: '', cours: '', signal: 'INTÉRESSANT', score: '', prospectif: '', pourquoi: '', maj: '' },
  { niveau: 'surveiller', valeur: 'Beta', code: 'BET', poche: '', cours: '', signal: 'À SURVEILLER', score: '', prospectif: '', pourquoi: '', maj: '' }
];
function carteSimulee(options = {}) {
  const S = fauxServeur(); S.carte = new Map(); S.recus = []; S.hs = !!options.hs;
  S.repondre = c => {
    if (c.action === 'tableur') return { ok: true, onglet: 'alertes', titre: 'Alertes', alertes: ALERTES, fortes: 1, total: 2, jour: '2026-12-15' };
    if (c.action !== 'a_valider') return null;
    S.recus.push(c);
    if (S.hs) return { ok: false, code: 'indisponible', erreur: 'carte injoignable' };
    if (c.op === 'alertes_liste') return { ok: true, vues: [...S.carte].map(([id, t]) => ({ id, t })) };
    if (c.op === 'alerte_vue') { S.carte.set(c.cle, Date.now()); return { ok: true, vues: [...S.carte].map(([id, t]) => ({ id, t })) }; }
    if (c.op === 'alertes_reafficher') { S.carte.clear(); return { ok: true, vues: [] }; }
    return { ok: false, erreur: 'opération inconnue' };
  };
  return S;
}
const noms = p => p.$$eval('#vue-marches .tb-alerte > strong', l => l.map(e => e.firstChild.textContent));
const ouvrirAlertes = async p => { await p.evaluate(() => document.getElementById('tuile-marches').click()); await attendre(() => p.$('#onglet-alertes')); await p.evaluate(() => document.getElementById('onglet-alertes').click()); await attendre(() => p.$('#vue-marches .tb-alerte, #vue-marches .cr-vide')); };

export const tests = [
{ nom: 'Alertes : « Vu » enregistré dans la carte, l\'alerte disparaît sur l\'autre appareil', f: async ({ nav, st, profil, verif }) => {
  const S = carteSimulee(), A = await ouvrir(nav, st, profil, S), B = await ouvrir(nav, st, profil, S);
  await ouvrirAlertes(A.page); await ouvrirAlertes(B.page);
  verif((await noms(B.page)).length === 2, 'l\'autre appareil voit les 2 alertes au départ');
  await A.page.evaluate(() => document.querySelector('#vue-marches .tb-vu').click()); await pause(500);
  verif(S.recus.some(c => c.op === 'alerte_vue' && c.cle === 'ALP|forte|INTÉRESSANT'), 'le serveur reçoit le « Vu » (clé de l\'alerte)', S.recus);
  verif(S.carte.has('ALP|forte|INTÉRESSANT'), 'enregistré dans la carte');
  await B.page.reload(); await pause(300); await ouvrirAlertes(B.page);
  verif(await attendre(async () => (await noms(B.page)).join() === 'Beta'), 'l\'alerte vue sur A a disparu sur B', await noms(B.page));
  verif(await B.page.$eval('#tuile-marches', b => !b.querySelector('.badge')), 'plus de pastille sur B (plus aucune forte)');
  await B.page.evaluate(() => document.querySelector('#vue-marches .tb-reafficher').click()); await pause(500);
  await A.page.reload(); await pause(300); await ouvrirAlertes(A.page);
  verif(await attendre(async () => (await noms(A.page)).length === 2), 'Réafficher sur B remet les 2 alertes sur A', await noms(A.page));
  verif(S.recus.every(c => !/envoyer|publier|payer/.test(JSON.stringify(c))), 'aucune action bloquée');
  await A.ctx.close(); await B.ctx.close();
} },
{ nom: 'Alertes : carte injoignable, le « Vu » reste sur l\'appareil et repart au chargement suivant', f: async ({ nav, st, profil, verif }) => {
  const S = carteSimulee({ hs: true }), A = await ouvrir(nav, st, profil, S);
  await ouvrirAlertes(A.page);
  await A.page.evaluate(() => document.querySelector('#vue-marches .tb-vu').click()); await pause(400);
  verif((await noms(A.page)).join() === 'Beta', 'disparaît tout de suite sur cet appareil');
  verif(JSON.stringify(await ls(A.page, 'alertes_vues_att')).includes('ALP'), 'envoi en attente gardé', await ls(A.page, 'alertes_vues_att'));
  S.hs = false; await A.page.reload(); await attendre(() => S.carte.has('ALP|forte|INTÉRESSANT'), 6000);
  verif(S.carte.has('ALP|forte|INTÉRESSANT'), 'carte revenue : l\'envoi en attente est parti', [...S.carte.keys()]);
  verif((await ls(A.page, 'alertes_vues_att')).length === 0, 'plus rien en attente');
  await A.ctx.close();
} },
{ nom: 'Alertes : un « Vu » de plus de 30 jours n\'est plus compté', f: async ({ nav, st, profil, verif }) => {
  const S = carteSimulee(), vieux = Date.now() - 31 * 864e5;
  const A = await ouvrir(nav, st, profil, S, { init: { alertes_vues: { 'ALP|forte|INTÉRESSANT': vieux } } });
  await ouvrirAlertes(A.page);
  verif(await attendre(async () => (await noms(A.page)).length === 2), 'l\'alerte vue il y a 31 jours revient', await noms(A.page));
  await A.ctx.close();
} }];
