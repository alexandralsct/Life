// V.0.0.8.3 : le « oui » aux notifications est un choix GARDÉ. Abonnement perdu → l'app se réabonne seule et le renvoie au serveur ;
// permission retirée → elle le dit au lieu d'afficher « oui » ; jamais d'abonnement sans choix. Sans service worker réel : faux gestionnaire push.
import { fauxServeur, ouvrir, attendre, pause, ls } from './outils.mjs';

const CLE = 'B'.repeat(43);
function maquette() {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => {
    if (c.action === 'push_cle') return { ok: true, cle: CLE };
    if (c.action === 'push_abonne' || c.action === 'push_desabonne') { S.recu.push(c); return { ok: true }; }
    return null;
  };
  return S;
}
const faux = (perm, avecAbo) => async (ctx) => {
  await ctx.addInitScript(([perm, avecAbo]) => {
    const w = window.__push = { perm, n: 0, sub: null, creations: 0 };
    const mk = () => ({ endpoint: 'https://push.test/' + (++w.n), toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'x', auth: 'y' } }; }, async unsubscribe() { w.sub = null; return true; } });
    if (avecAbo) w.sub = mk();
    const reg = { pushManager: { getSubscription: async () => w.sub, subscribe: async () => { w.creations++; w.sub = mk(); return w.sub; } }, showNotification: async () => {} };
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), register: async () => reg, addEventListener() {}, controller: null }, configurable: true });
    window.PushManager = window.PushManager || function () {};
    Object.defineProperty(window.Notification, 'permission', { get: () => w.perm, configurable: true });
    window.Notification.requestPermission = async () => w.perm;
  }, [perm, avecAbo]);
};
const etiquette = p => p.evaluate(() => document.getElementById('notifs').textContent);

export const tests = [
{ nom: 'Notifications : choix « oui » gardé, abonnement perdu → l\'app se réabonne seule et prévient le serveur', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S, { init: { notifs_voulues: true }, avantChargement: faux('granted', false), attente: 1500 }), p = A.page;
  verif(await attendre(async () => (await p.evaluate(() => window.__push.creations)) === 1), 'un nouvel abonnement est créé sans aucun geste');
  verif(S.recu.some(c => c.action === 'push_abonne' && c.abonnement && c.abonnement.endpoint), 'le serveur reçoit le nouvel abonnement', S.recu);
  verif(/oui/.test(await etiquette(p)), 'affichage « oui »', await etiquette(p));
  await A.ctx.close();
} },
{ nom: 'Notifications : abonnement renouvelé par le navigateur → le serveur reçoit le nouveau à l\'ouverture', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S, { init: { notifs_voulues: true }, avantChargement: faux('granted', true), attente: 1500 }), p = A.page;
  verif(await attendre(() => S.recu.some(c => c.action === 'push_abonne')), 'l\'abonnement actuel est renvoyé au serveur', S.recu);
  verif(await p.evaluate(() => window.__push.creations) === 0, 'rien n\'est recréé quand il existe déjà');
  await A.ctx.close();
} },
{ nom: 'Notifications : permission retirée par le téléphone → message clair, jamais « oui »', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S, { init: { notifs_voulues: true }, avantChargement: faux('denied', false), attente: 1200 }), p = A.page;
  const t = await etiquette(p);
  verif(/bloquées/.test(t) && !/: oui/.test(t), 'dit « bloquées par le téléphone »', t);
  verif(await p.evaluate(() => window.__push.creations) === 0, 'aucune tentative d\'abonnement refusée par le navigateur');
  await A.ctx.close();
} },
{ nom: 'Notifications : jamais d\'abonnement sans choix ; désactiver demande une confirmation et l\'efface', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S, { avantChargement: faux('granted', false), attente: 1200 }), p = A.page;
  verif(await p.evaluate(() => window.__push.creations) === 0 && /non/.test(await etiquette(p)), 'sans choix : aucun abonnement, « non »');
  await p.evaluate(() => document.getElementById('notifs').click()); await pause(700);
  verif((await ls(p, 'notifs_voulues')) === true && /oui/.test(await etiquette(p)), 'activation = choix noté + « oui »');
  p.on('dialog', d => d.accept());
  await p.evaluate(() => document.getElementById('notifs').click()); await pause(400);      // 2e toucher : texte discret
  verif(/discret/.test(await etiquette(p)), '2e toucher : texte discret (pas de désactivation)', await etiquette(p));
  await p.evaluate(() => document.getElementById('notifs').click()); await pause(700);      // 3e toucher : confirmation, puis désactivation
  verif((await ls(p, 'notifs_voulues')) === false && /non/.test(await etiquette(p)), '3e toucher confirmé : désactivé, choix effacé', await etiquette(p));
  await A.ctx.close();
} },
{ nom: 'Notifications : retours répétés sur l\'app = aucun appel serveur en trop (limite de 240 par heure)', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S, { init: { notifs_voulues: true }, avantChargement: faux('granted', true), attente: 1500 }), p = A.page;
  verif(await attendre(() => S.recu.filter(c => c.action === 'push_abonne').length === 1), 'un seul envoi à l\'ouverture', S.recu);
  for (let i = 0; i < 4; i++) { await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await pause(250); }
  verif(S.recu.filter(c => c.action === 'push_abonne').length === 1, '4 retours sur l\'app : toujours 1 seul envoi', S.recu.length);
  await p.reload(); await pause(1500);
  verif(S.recu.filter(c => c.action === 'push_abonne').length === 1, 'après rechargement : l\'abonnement déjà envoyé n\'est pas renvoyé (12 h)', S.recu.length);
  await p.evaluate(() => document.getElementById('calme').click()); await pause(600);
  verif(S.recu.filter(c => c.action === 'push_abonne').length === 2, 'un vrai changement de réglage (ne pas déranger) est bien envoyé', S.recu.length);
  await A.ctx.close();
} }];
