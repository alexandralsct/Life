// V.0.0.8.5 : cycle des offres — Candidater, Écarter, Mettre de côté retirent l'offre TOUT DE SUITE ; « Mettre de côté » la range dans la vue
// « Mises de côté » (reprendre = Candidater ou Écarter) ; la date de chaque offre, en disant laquelle ; décisions gardées sur l'appareil.
import { fauxServeur, ouvrir, attendre, pause, ls } from './outils.mjs';

const PUB = [{ reference: 'O1', organisme: 'Ville A', intitule: 'Chargé d\'opérations', lieu: 'Rennes', departement: '35', zone: true, teletravail: '', versant: '', date_fin: '2026-12-30', nouvelle: true,
  lien: 'https://exemple.test/o1', publication: '2026-12-01', premiere_vue: '2026-12-05' },
  { reference: 'O2', organisme: 'Ville B', intitule: 'Instructeur', lieu: 'Nantes', departement: '44', zone: false, teletravail: '', versant: '', date_fin: '', nouvelle: false, lien: 'https://exemple.test/o2', publication: '', premiere_vue: '2026-12-06' }];
const PRI = [{ id: 'OFF-001', titre: 'Projeteur', entreprise: 'Agence C', lieu: 'Nantes', contrat: 'CDI', score: 8, raison: '', url: 'https://exemple.test/offre1', trouvee: '2026-12-10' },
  { id: 'OFF-002', titre: 'Dessinateur', entreprise: 'Agence D', lieu: 'Lyon', contrat: '', score: 5, raison: '', url: 'https://exemple.test/offre2' }];
function maquette() {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => {
    if (c.action === 'offres_public' && c.op === 'liste') return { ok: true, jour: '2026-12-14', liste: PUB, resume: { total: 2, nouvelles: 1, zone: 1 } };
    if (c.action === 'candidater' && c.op === 'liste') return { ok: true, offres: PRI };
    if (c.action === 'offres_public' || c.action === 'candidater') { S.recu.push(c); return { ok: true, message: 'ok' }; }
    return null;
  };
  return S;
}
const ouvrirOffres = async A => { await A.page.evaluate(() => document.getElementById('offres').click()); await attendre(() => A.page.$('#vue-offres .vf-art')); };
const titres = p => p.$$eval('#vue-offres .vf-art strong', l => l.map(s => s.firstChild.textContent));
const cliquer = (p, titre, classe) => p.evaluate(([t, c]) => { const l = [...document.querySelectorAll('#vue-offres .vf-art')].find(x => x.querySelector('strong').firstChild.textContent === t); l.querySelector(c).click(); }, [titre, classe]);

export const tests = [
{ nom: 'Offres : la date de chaque offre, en disant laquelle', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette()), p = A.page; await ouvrirOffres(A);
  const dates = await p.$$eval('#vue-offres .vf-art', l => l.map(x => [x.querySelector('strong').firstChild.textContent, (x.querySelector('.of-date') || {}).textContent || '']));
  const d = Object.fromEntries(dates);
  verif(/^en ligne depuis le .*2026/.test(d['Chargé d\'opérations']), 'date de publication : « en ligne depuis le … »', dates);
  verif(/^trouvée le .*2026/.test(d['Instructeur']) && /^trouvée le .*2026/.test(d['Projeteur']), 'pas de date de publication : « trouvée le … » (première vue)', dates);
  verif(d['Dessinateur'] === '', 'aucune date connue : rien d\'inventé', dates);
  await A.ctx.close();
} },
{ nom: 'Offres : Candidater, Écarter, Mettre de côté retirent l\'offre immédiatement', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page; await ouvrirOffres(A);
  verif((await titres(p)).length === 4, '4 offres au départ');
  await cliquer(p, 'Projeteur', '.cd-oui');
  verif(await attendre(async () => !(await titres(p)).includes('Projeteur')), 'Candidater : l\'offre disparaît tout de suite (pas de carte qui reste)');
  verif(/Projeteur/.test(await p.$eval('#vue-offres .cr-note', e => e.textContent)), 'le message de la décision est en haut');
  await cliquer(p, 'Dessinateur', '.tb-ecarter:not(.of-cote)');
  verif(await attendre(async () => !(await titres(p)).includes('Dessinateur')), 'Écarter : disparaît');
  await cliquer(p, 'Instructeur', '.of-cote');
  verif(await attendre(async () => !(await titres(p)).includes('Instructeur')), 'Mettre de côté : disparaît de la liste du jour');
  verif(S.recu.some(c => c.action === 'candidater' && c.op === 'oui' && c.id === 'OFF-001') && S.recu.some(c => c.action === 'candidater' && c.op === 'non' && c.id === 'OFF-002')
    && S.recu.some(c => c.action === 'offres_public' && c.op === 'cote' && c.reference === 'O2'), 'les trois demandes envoyées', S.recu);
  verif(S.recu.every(c => !/envoyer|publier/.test(JSON.stringify(c))), 'aucune action bloquée');
  await A.ctx.close();
} },
{ nom: 'Offres : « Mises de côté » à part ; reprendre = Candidater ou Écarter', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page; await ouvrirOffres(A);
  await cliquer(p, 'Instructeur', '.of-cote'); await attendre(async () => !(await titres(p)).includes('Instructeur'));
  await cliquer(p, 'Projeteur', '.of-cote'); await attendre(async () => !(await titres(p)).includes('Projeteur'));
  const vues = await p.$$eval('#vue-offres .of-vue', l => l.map(b => b.textContent));
  verif(vues.join('|') === 'Offres du jour (2)|Mises de côté (2)', 'deux vues avec compteurs', vues);
  await p.evaluate(() => document.querySelectorAll('#vue-offres .of-vue')[1].click());
  verif(await attendre(async () => (await titres(p)).length === 2), 'vue Mises de côté : 2 offres');
  verif(await p.evaluate(() => !document.querySelector('#vue-offres .of-cote')), 'pas de second « Mettre de côté » dans cette vue');
  await cliquer(p, 'Instructeur', '.cd-oui'); await pause(400);
  verif(S.recu.some(c => c.action === 'offres_public' && c.op === 'candidater' && c.reference === 'O2'), 'reprise par Candidater (public) envoyée', S.recu);
  verif(await attendre(async () => (await titres(p)).length === 1), 'l\'offre reprise quitte la vue Mises de côté');
  await cliquer(p, 'Projeteur', '.tb-ecarter'); await pause(400);
  verif(S.recu.some(c => c.action === 'candidater' && c.op === 'non' && c.id === 'OFF-001'), 'reprise par Écarter (privé) envoyée', S.recu);
  verif(await attendre(() => p.evaluate(() => /Aucune offre mise de côté/.test(document.querySelector('#vue-offres').textContent))), 'vue vide ensuite');
  await A.ctx.close();
} },
{ nom: 'Offres : décisions et mises de côté gardées sur l\'appareil après rechargement', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page; await ouvrirOffres(A);
  await cliquer(p, 'Instructeur', '.of-cote'); await attendre(async () => !(await titres(p)).includes('Instructeur'));
  await cliquer(p, 'Dessinateur', '.tb-ecarter:not(.of-cote)'); await attendre(async () => !(await titres(p)).includes('Dessinateur'));
  const cote = await ls(p, 'offres_cote'), dec = await ls(p, 'offres_decidees');
  verif(Array.isArray(cote) && cote.length === 1 && cote[0].titre === 'Instructeur', 'mise de côté gardée (clé offres_cote)', cote);
  verif(dec && dec['prive:OFF-002'] === 'ecarter' && dec['public:O2'] === 'cote', 'décisions gardées (clé offres_decidees)', dec);
  await p.reload(); await attendre(() => p.$('#offres')); await ouvrirOffres(A);
  const t = await titres(p);
  verif(!t.includes('Instructeur') && !t.includes('Dessinateur'), 'après rechargement, un serveur « en retard » ne les remet pas', t);
  await p.evaluate(() => document.querySelectorAll('#vue-offres .of-vue')[1].click());
  verif(await attendre(async () => (await titres(p)).join() === 'Instructeur'), 'la mise de côté est toujours là');
  await A.ctx.close();
} }];
