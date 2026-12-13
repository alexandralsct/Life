// V.0.0.8.3 : trois gestes (Candidater, Écarter, Mettre de côté) sur TOUS les types d'offres ; une décision prise ne revient jamais,
// même si le serveur renvoie encore l'offre (liste ancienne, veille repassée) ; notifications : le « oui » est un choix gardé.
import { fauxServeur, ouvrir, attendre, pause, ls } from './outils.mjs';

const PUB = [{ reference: 'O1', organisme: 'Ville A', intitule: 'Chargé d\'opérations', lieu: 'Rennes', departement: '35', zone: false, date_fin: '2026-12-30', nouvelle: true, lien: 'https://exemple.test/o1' }];
const PRI = [{ id: 'OFF-001', titre: 'Projeteur', entreprise: 'Agence C', lieu: 'Nantes', contrat: 'CDI', score: 8, raison: '', url: 'https://exemple.test/offre1' }];
const PIS = [{ reference: 'PIS-aaaaaaaaaaaa', famille: 'Famille', piste: 'Piste A', titre: 'Offre piste', organisme: 'Org', lieu: '', source: 'S', lien: 'https://exemple.test/p1', nouvelle: true, potentiel: 3, acces: 3, date: '2026-12-10' }];
// Le serveur « en retard » renvoie TOUJOURS les mêmes offres (comme une veille qui les aurait remises) : seule l'app doit tenir la décision.
function maquette() {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => {
    if (c.action === 'offres_public' && c.op === 'liste') return { ok: true, jour: '2026-12-13', liste: PUB, resume: { total: 1, nouvelles: 1, zone: 0 } };
    if (c.action === 'candidater' && c.op === 'liste') return { ok: true, offres: PRI };
    if (c.action === 'pistes' && c.op === 'liste') return { ok: true, jour: '2026-12-13', offres: PIS, pistes: [{ famille: 'Famille', piste: 'Piste A', potentiel: 3, acces: 3, repere: '', nb: 1 }], sources: [], resume: {} };
    if (['offres_public', 'candidater', 'pistes'].includes(c.action)) { S.recu.push(c); return { ok: true, message: 'ok' }; }
    return null;
  };
  return S;
}
const clic = (p, sel, texte) => p.evaluate(([sel, t]) => { const b = [...document.querySelectorAll(sel)].find(x => x.textContent === t || x.getAttribute('aria-label') === t); b.click(); }, [sel, texte]);
const nbOffres = p => p.evaluate(() => document.querySelectorAll('#vue-offres .vf-art').length);

export const tests = [
{ nom: 'Offres : Mettre de côté sur le public ET le privé, et la décision tient face à un serveur qui renvoie encore l\'offre', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page;
  await p.evaluate(() => document.getElementById('offres').click()); await attendre(() => p.$('#vue-offres .vf-art'));
  verif(await attendre(async () => (await nbOffres(p)) === 2), '2 offres (public + privé)');
  const boutons = await p.$$eval('#vue-offres .vf-art', l => l.map(li => [...li.querySelectorAll('button')].map(b => b.textContent).join('|')));
  verif(boutons.every(b => b === 'Candidater|Écarter|Mettre de côté'), 'les trois mêmes gestes sur chaque offre', boutons);
  await p.evaluate(() => { const l = [...document.querySelectorAll('#vue-offres .vf-art')].find(x => /Chargé/.test(x.textContent)); l.querySelector('.of-cote').click(); });
  verif(await attendre(async () => (await nbOffres(p)) === 1), 'public mis de côté : disparaît');
  verif(S.recu.some(c => c.action === 'offres_public' && c.op === 'cote' && c.reference === 'O1'), 'demande cote (public)', S.recu);
  await p.evaluate(() => document.querySelector('#vue-offres .of-cote').click());
  verif(await attendre(async () => (await nbOffres(p)) === 0), 'privé mis de côté : disparaît');
  verif(S.recu.some(c => c.action === 'candidater' && c.op === 'cote' && c.id === 'OFF-001'), 'demande cote (privé)', S.recu);
  // le serveur renvoie ENCORE les deux offres : on actualise, elles ne reviennent pas
  await p.evaluate(() => document.querySelector('#vue-offres .cr-maj').click()); await pause(900);
  verif((await nbOffres(p)) === 0, 'après actualisation, les offres décidées ne reviennent pas');
  // et après rechargement complet de l'app (autre ouverture)
  await p.reload(); await attendre(() => p.$('#offres')); await p.evaluate(() => document.getElementById('offres').click()); await pause(1200);
  verif((await nbOffres(p)) === 0, 'après rechargement de l\'app, toujours rien');
  verif(Object.keys((await ls(p, 'offres_decidees')) || {}).length === 2, 'les décisions sont gardées sur l\'appareil');
  await A.ctx.close();
} },
{ nom: 'Offre autre ou piste : Candidater, Écarter, Mettre de côté ; la décision tient', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page;
  await p.evaluate(() => document.getElementById('pistes').click()); await attendre(() => p.$('#vue-pistes .vf-art'));
  const b = await p.$$eval('#vue-pistes .vf-art:first-of-type button, #vue-pistes .of-liste .vf-art button', l => l.map(x => x.textContent));
  verif(['Candidater', 'Écarter', 'Mettre de côté'].every(t => b.includes(t)), 'trois gestes sur une offre de piste', b);
  await p.evaluate(() => document.querySelector('#vue-pistes .of-cote').click()); await pause(600);
  verif(S.recu.some(c => c.action === 'pistes' && c.op === 'cote' && c.reference === 'PIS-aaaaaaaaaaaa'), 'demande cote (pistes)', S.recu);
  await p.evaluate(() => document.querySelector('#vue-pistes .cr-maj').click()); await pause(900);
  verif(await p.evaluate(() => document.querySelectorAll('#vue-pistes .of-liste .vf-art').length === 0), 'renvoyée par le serveur, l\'offre ne revient pas');
  await A.ctx.close();
} }];
