// V.0.0.9.2 : résilience. « Périmé » = plus de 2 jours (48 h) sans mise à jour, jugé sur la date (bornes 47 h / 49 h ; date absente : jamais périmé) ;
// âge de la dernière lecture ; alertes périmées neutralisées ; file d'attente locale (Lu, Note, Écarter) rejouée au retour du serveur ;
// reconnexion à délais croissants ; messages distincts « injoignable » / « erreur du serveur ». Téléphone ET ordinateur.
import { fauxServeur, ouvrir, pause, attendre, ls } from './outils.mjs';

const p2 = n => String(n).padStart(2, '0');
const UTC = { contexte: { timezoneId: 'UTC' } };   // le navigateur lit les dates du tableur à l'heure locale : on le cale sur UTC, comme le formatage ci-dessous
const depuis = h => { const d = new Date(Date.now() - h * 36e5); return p2(d.getUTCDate()) + '/' + p2(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear() + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
const al = (valeur, niveau, maj) => ({ niveau, valeur, code: valeur.slice(0, 3).toUpperCase(), poche: '', cours: '', signal: 'INTÉRESSANT', score: '', prospectif: '', pourquoi: '', maj });
function maquette(alertes) {
  const S = fauxServeur(); S.tb = [];
  S.repondre = c => { if (c.action !== 'tableur') return null; S.tb.push(c);
    return c.onglet === 'alertes' ? { ok: true, onglet: 'alertes', titre: 'Alertes', alertes, jour: '2026-12-16' } : { ok: true, onglet: c.onglet, titre: 'Classement', explication: '', cartes: [{ valeur: 'Alpha', code: 'ALP', cours: '1 €', var_jour: '', ecart_haut: '', ecart_moyenne: '', signal: '', score: '72', fraicheur: '', pourquoi: '', autres: [] }], total: 1, jour: '2026-12-16' }; };
  return S;
}
const texte = (p, s) => p.$$eval(s, l => l.map(e => e.textContent));
const ouvrirAlertes = async p => { await p.evaluate(() => document.getElementById('tuile-marches').click()); await attendre(() => p.$('#onglet-alertes')); await p.evaluate(() => document.getElementById('onglet-alertes').click()); };

export const tests = [
{ nom: 'Périmé aux bornes : 47 h → pas périmé, 49 h → périmé, date absente → jamais périmé ; l\'alerte périmée est neutralisée', f: async ({ nav, st, profil, verif }) => {
  const S = maquette([al('Quarante', 'forte', depuis(47)), al('Cinquante', 'forte', depuis(49)), al('Sansdate', 'surveiller', '')]);
  const A = await ouvrir(nav, st, profil, S, UTC), p = A.page;
  verif(await attendre(() => p.$('#tuile-marches .badge')), 'pastille chargée');
  verif(await p.$eval('#tuile-marches .badge', b => b.textContent === '1'), 'pastille : une seule FORTE vivante (la périmée est neutralisée)');
  await ouvrirAlertes(p);
  verif(await attendre(() => p.$('#vue-marches .tb-alerte')), 'alertes affichées');
  verif((await texte(p, '#vue-marches .tb-filtre')).join('|') === 'Tout (3)|Fort (1)|À surveiller (1)|Périmé (1)', 'comptes : 47 h et date absente vivantes, 49 h périmée');
  verif((await texte(p, '#vue-marches .vf-titre'))[0].includes('1 forte, 1 à surveiller, 1 périmée'), 'titre : 1 forte, 1 à surveiller, 1 périmée');
  const niv = await p.$$eval('#vue-marches .tb-alerte', l => l.map(li => li.querySelector('.tb-niveau').textContent + (li.classList.contains('tb-perime') ? ' [grisée]' : '')));
  verif(niv.join('|') === '🔴 FORTE|⚪ PÉRIMÉE (forte) [grisée]|🟠 À SURVEILLER', 'étiquettes en toutes lettres, la périmée est grisée', niv);
  verif((await texte(p, '#tb-aujourdhui'))[0] === '1 forte, 1 à surveiller', 'phrase du jour : la périmée ne compte pas');
  await A.ctx.close();
} },
{ nom: 'Âge de la dernière lecture : « Données d\'il y a 3 h », grisé et alertes neutralisées au-delà de 2 jours ; serveur injoignable ≠ erreur du serveur', f: async ({ nav, st, profil, verif }) => {
  const S = maquette([al('Alpha', 'forte', '')]); S.coupe = true;
  const alertes = d => ({ lu: Date.now() - d * 36e5, jour: '2026-12-10', titre: 'Alertes', explication: '', cartes: [], alertes: [al('Alpha', 'forte', '')] });
  let A = await ouvrir(nav, st, profil, S, { ...UTC, init: { tableur_alertes: alertes(3) } }), p = A.page;
  await ouvrirAlertes(p);
  verif(await attendre(async () => /Serveur injoignable.*dernière lecture/.test((await texte(p, '#vue-marches .cr-note')).join())), 'message « Serveur injoignable » (avec la dernière lecture gardée)', await texte(p, '#vue-marches .cr-note'));
  verif((await texte(p, '#vue-marches .tb-age'))[0] === 'Données d\'il y a 3 h', 'âge de la dernière lecture gardée', await texte(p, '#vue-marches .tb-age'));
  verif(await p.$$eval('#vue-marches .tb-perime', l => l.length) === 0 && await p.$('#tuile-marches .badge') !== null, 'à 3 h : alerte vivante, pastille présente');
  await A.ctx.close();
  A = await ouvrir(nav, st, profil, S, { ...UTC, init: { tableur_alertes: alertes(50) } }); p = A.page;
  await ouvrirAlertes(p);
  verif(await attendre(() => p.$('#vue-marches .tb-age.tb-vieux')), 'ligne d\'âge « plus de 2 jours »');
  verif(/il y a 2 j.*alertes neutralisées/.test((await texte(p, '#vue-marches .tb-age'))[0]), 'texte : il y a 2 j, alertes neutralisées', await texte(p, '#vue-marches .tb-age'));
  verif(await p.$$eval('#vue-marches .tb-alerte.tb-perime', l => l.length) === 1 && await p.$('#tuile-marches .badge') === null, 'lecture de 50 h : carte grisée, plus de pastille');
  await A.ctx.close();
  S.coupe = false; S.statut = 500;
  A = await ouvrir(nav, st, profil, S); p = A.page;
  await ouvrirAlertes(p);
  verif(await attendre(async () => /Erreur du serveur/.test((await texte(p, '#vue-marches .cr-note')).join())), 'message « Erreur du serveur » (distinct)', await texte(p, '#vue-marches .cr-note'));
  await A.ctx.close();
} },
{ nom: 'File d\'attente : Lu gardé hors ligne, indicateur « N actions en attente », rejoué au retour du serveur ; refus du serveur jamais mis en file', f: async ({ nav, st, profil, verif }) => {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => { if (c.action === 'veille_finance' && (!c.op || c.op === 'liste')) return { ok: true, jour: '2026-12-13', liste: [{ id: 'a', date: '2026-12-13', titre: 'Article A', source: 'S', niveau: 'presse', lien: '', resume: '' }, { id: 'b', date: '2026-12-12', titre: 'Article B', source: 'S', niveau: 'presse', lien: '', resume: '' }], resume: { total: 2, officielles: 0, amf: 0, sources: [] } };
    if (c.action === 'veille_finance') { S.recu.push(c); return S.refus ? { ok: false, erreur: 'refusé' } : { ok: true }; } return null; };
  const A = await ouvrir(nav, st, profil, S), p = A.page;
  await p.evaluate(() => document.getElementById('veille').click());
  verif(await attendre(async () => (await p.$$('#vue-veille .vf-art')).length === 2), '2 articles');
  S.coupe = true;
  await p.evaluate(() => { const li = [...document.querySelectorAll('#vue-veille .vf-art')].find(x => /Article A/.test(x.textContent)); [...li.querySelectorAll('button')].find(b => b.textContent === 'Lu').click(); });
  verif(await attendre(async () => (await p.$$('#vue-veille .vf-art')).length === 1), 'Lu appliqué tout de suite (l\'article disparaît)');
  verif(await attendre(async () => (await texte(p, '#file-att'))[0] === '1 action en attente : elles partiront au retour du serveur.'), 'indicateur « 1 action en attente »', await texte(p, '#file-att'));
  verif((await ls(p, 'file_actions')).length === 1 && (await ls(p, 'file_actions'))[0].corps.op === 'lu', 'action gardée sur l\'appareil');
  S.coupe = false; await p.evaluate(() => window.dispatchEvent(new Event('online')));
  verif(await attendre(async () => S.recu.some(c => c.op === 'lu' && c.id === 'a')), 'rejouée au retour du serveur', S.recu);
  verif(await attendre(async () => (await p.$eval('#file-att', e => e.hidden))), 'indicateur masqué quand la file est vide');
  verif((await ls(p, 'file_actions')).length === 0, 'file vide');
  S.refus = true; const avant = S.recu.length;
  await p.evaluate(() => { const li = [...document.querySelectorAll('#vue-veille .vf-art')][0]; [...li.querySelectorAll('button')].find(b => b.textContent === 'Lu').click(); });
  await pause(500);
  verif((await ls(p, 'file_actions')).length === 0 && S.recu.length === avant + 1, 'un refus du serveur n\'est jamais mis en file d\'attente');
  await A.ctx.close();
} },
{ nom: 'Reconnexion automatique : délais croissants entre les essais, file vidée dès que le serveur revient', f: async ({ nav, st, profil, verif }) => {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => { if (c.action === 'veille_finance' && (!c.op || c.op === 'liste')) return { ok: true, jour: '2026-12-13', liste: [{ id: 'a', date: '2026-12-13', titre: 'Article A', source: 'S', niveau: 'presse', lien: '', resume: '' }], resume: { total: 1, officielles: 0, amf: 0, sources: [] } };
    if (c.action === 'veille_finance') { S.recu.push(c); return { ok: true }; } return null; };
  const A = await ouvrir(nav, st, profil, S, { init: { recoBase: 250 } }), p = A.page;
  await p.evaluate(() => document.getElementById('veille').click());
  verif(await attendre(async () => (await p.$$('#vue-veille .vf-art')).length === 1), 'article affiché');
  const essais = []; p.on('requestfailed', r => { if (/webhook\/life/.test(r.url())) essais.push(Date.now()); });
  S.coupe = true;
  await p.evaluate(() => { const li = document.querySelector('#vue-veille .vf-art'); [...li.querySelectorAll('button')].find(b => b.textContent === 'Lu').click(); });
  await attendre(async () => essais.filter((t, i) => !i || t - essais[i - 1] > 60).length >= 4, 12000);
  verif(essais.length >= 4, 'plusieurs essais automatiques sans rien toucher', essais.length);
  const uniques = essais.filter((t, i) => !i || t - essais[i - 1] > 60);   // une relance = une rafale de 1 à 2 requêtes presque simultanées
  const ecarts = uniques.slice(1).map((t, i) => t - uniques[i]);
  verif(ecarts[1] > ecarts[0] && ecarts[2] > ecarts[1], 'les délais entre essais augmentent', ecarts);
  S.coupe = false;
  verif(await attendre(async () => S.recu.some(c => c.op === 'lu' && c.id === 'a'), 9000), 'au retour du serveur, l\'action part toute seule', S.recu);
  verif(await attendre(async () => (await ls(p, 'file_actions')).length === 0), 'file vide');
  await A.ctx.close();
} }];

// Relecture : une réponse 5xx (proxy, serveur en panne) se retente ; elle n'est jamais prise pour un refus
tests.push({ nom: 'File d\'attente : une erreur 5xx est rejouée, jamais abandonnée', f: async ({ nav, st, profil, verif }) => {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => { if (c.action === 'veille_finance' && (!c.op || c.op === 'liste')) return { ok: true, jour: '2026-12-13', liste: [{ id: 'a', date: '2026-12-13', titre: 'Article A', source: 'S', niveau: 'presse', lien: '', resume: '' }], resume: { total: 1, officielles: 0, amf: 0, sources: [] } };
    if (c.action === 'veille_finance') { S.recu.push(c); return { ok: true }; } return null; };
  const A = await ouvrir(nav, st, profil, S), p = A.page;
  await p.evaluate(() => document.getElementById('veille').click());
  verif(await attendre(async () => (await p.$$('#vue-veille .vf-art')).length === 1), 'article affiché');
  S.statut = 503;
  await p.evaluate(() => { const li = document.querySelector('#vue-veille .vf-art'); [...li.querySelectorAll('button')].find(b => b.textContent === 'Lu').click(); });
  verif(await attendre(async () => (await ls(p, 'file_actions') || []).length === 1), 'une 503 met l\'action en attente');
  S.statut = 200; await p.evaluate(() => window.dispatchEvent(new Event('online')));
  verif(await attendre(async () => S.recu.some(c => c.op === 'lu' && c.id === 'a')), 'rejouée quand le serveur répond');
  await A.ctx.close();
} });
