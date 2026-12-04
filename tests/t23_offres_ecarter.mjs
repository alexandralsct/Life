// V.0.0.7.6 : offres emploi public cliquables (https seulement, noopener) et ÉCARTABLES (action serveur offres_public / ecarter).
import { fauxServeur, ouvrir, attendre, pause } from './outils.mjs';

const OFFRES = [
  { reference: 'O1', organisme: 'Ville A', intitule: 'Chargé d\'opérations', metier: '', lieu: 'Rennes', departement: '35', zone: true, teletravail: '', versant: '', categorie: 'A', date_fin: '2026-12-20', premiere_vue: '', nouvelle: true, score: 6, mots: '', lien: 'https://choisirleservicepublic.gouv.fr/offre-emploi/-reference-O1/' },
  { reference: 'O2', organisme: 'Ville B', intitule: 'Offre <b>piégée</b>', metier: '', lieu: '', departement: '', zone: false, teletravail: '', versant: '', categorie: '', date_fin: '', premiere_vue: '', nouvelle: false, score: 3, mots: '', lien: 'javascript:alert(1)' },
  { reference: 'O3', organisme: 'Ville C', intitule: 'Sans lien', metier: '', lieu: '', departement: '', zone: false, teletravail: '', versant: '', categorie: '', date_fin: '', premiere_vue: '', nouvelle: false, score: 1, mots: '' }
];
function maquette(refus) {
  const S = fauxServeur(); S.ec = [];
  S.repondre = c => {
    if (c.action !== 'offres_public') return null;
    if (c.op === 'ecarter') { S.ec.push(c); return refus ? { ok: false, erreur: 'écriture du classeur impossible : réessaie dans une minute' } : { ok: true, reference: c.reference, message: 'Offre écartée.' }; }
    return { ok: true, jour: '2026-12-05', liste: OFFRES, resume: { total: 3, nouvelles: 1, zone: 1 } };
  };
  return S;
}

export const tests = [{ nom: 'Offres emploi public : lien cliquable (https seulement) et bouton Écarter', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(false), A = await ouvrir(nav, st, profil, S), p = A.page;
  await p.evaluate(() => document.getElementById('offres').click());
  verif(await attendre(() => p.$('#vue-offres .vf-art')), 'offres affichées');
  const liens = await p.$$eval('#vue-offres .vf-art strong', l => l.map(s => { const a = s.querySelector('a'); return a ? [a.href, a.target, a.rel] : null; }));
  verif(liens[0] && liens[0][0] === 'https://choisirleservicepublic.gouv.fr/offre-emploi/-reference-O1/' && liens[0][1] === '_blank' && /noopener/.test(liens[0][2]), 'lien https, nouvel onglet, noopener', liens);
  verif(liens[1] === null && liens[2] === null, 'lien javascript: refusé, offre sans lien : pas de lien', liens);
  verif(!(await p.$('#vue-offres b')), 'texte posé en textContent');
  const btns = await p.$$eval('#vue-offres .tb-ecarter', l => l.map(b => [b.textContent, b.getAttribute('aria-label'), Math.round(b.getBoundingClientRect().height)]));
  verif(btns.length === 3 && btns.every(b => b[0] === 'Écarter' && /^Écarter l'offre/.test(b[1]) && b[2] >= 44), 'un bouton Écarter nommé par offre, cible ≥ 44 px', btns);
  await p.evaluate(() => document.querySelector('#vue-offres .tb-ecarter').click());
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-offres .tb-ecarter').length === 2)), 'l\'offre écartée disparaît de la liste');
  verif(S.ec.length === 1 && S.ec[0].reference === 'O1' && S.ec[0].op === 'ecarter', 'demande ecarter avec la référence', S.ec);
  verif(/est écartée/.test(await p.$eval('#vue-offres .cr-note', e => e.textContent)), 'message de confirmation');
  verif(await p.$eval('#vue-offres .vf-titre', e => /2 offres ouvertes/.test(e.textContent)), 'compteur à jour', await p.$eval('#vue-offres .vf-titre', e => e.textContent));
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  await A.ctx.close();
} },
{ nom: 'Offres emploi public : écarter refusé par le serveur = l\'offre reste, message clair', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(true)), p = A.page;
  await p.evaluate(() => document.getElementById('offres').click());
  await attendre(() => p.$('#vue-offres .tb-ecarter'));
  await p.evaluate(() => document.querySelector('#vue-offres .tb-ecarter').click()); await pause(500);
  verif(await p.$$eval('#vue-offres .tb-ecarter', l => l.length === 3), 'l\'offre reste dans la liste');
  verif(/impossible/.test(await p.$eval('#vue-offres .cr-note', e => e.textContent)), 'message d\'erreur du serveur');
  await A.ctx.close();
} }];
