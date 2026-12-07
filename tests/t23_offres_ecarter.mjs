// V.0.0.7.8 : UNE tuile « Offres » (fonction publique + privé France) : provenance, filtres, ouvrir / écarter / candidater (préparer seulement).
import { fauxServeur, ouvrir, attendre, pause } from './outils.mjs';

const PUB = [
  { reference: 'O1', organisme: 'Ville A', intitule: 'Chargé d\'opérations', metier: '', lieu: 'Rennes', departement: '35', zone: true, teletravail: '', versant: '', date_fin: '2026-12-30', nouvelle: true, mots: '', lien: 'https://choisirleservicepublic.gouv.fr/offre-emploi/-reference-O1/' },
  { reference: 'O2', organisme: 'Ville B', intitule: 'Offre <b>piégée</b>', metier: '', lieu: '', departement: '', zone: false, teletravail: '', versant: '', date_fin: '', nouvelle: false, mots: '', lien: 'javascript:alert(1)' },
];
const PRI = [{ id: 'OFF-001', titre: 'Projeteur', entreprise: 'Agence C', lieu: 'Nantes', contrat: 'CDI', score: 8, raison: 'Distance courte', url: 'https://exemple.test/offre1' },
  { id: 'OFF-002', titre: 'Sans lien', entreprise: 'Agence D', lieu: '', contrat: '', score: 5, raison: '', url: '' }];
function maquette(refus) {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => {
    if (c.action === 'offres_public' && c.op === 'liste') return { ok: true, jour: '2026-12-06', liste: PUB, resume: { total: 2, nouvelles: 1, zone: 1 } };
    if (c.action === 'candidater' && c.op === 'liste') return { ok: true, offres: PRI };
    if (c.action === 'offres_public' || c.action === 'candidater') {
      S.recu.push(c); return refus ? { ok: false, erreur: 'écriture du classeur impossible : réessaie dans une minute' } : { ok: true, message: 'ok' };
    }
    return null;
  };
  return S;
}
const ouvrirOffres = async (A) => { await A.page.evaluate(() => document.getElementById('offres').click()); await attendre(() => A.page.$('#vue-offres .vf-art')); };

export const tests = [{ nom: 'Offres : une seule tuile, provenances, filtres, liens https seulement', f: async ({ nav, st, profil, tel, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(false)), p = A.page;
  verif(await p.evaluate(() => !document.getElementById('candidatures')), 'plus de tuile « Candidatures » séparée');
  await ouvrirOffres(A);
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-offres .vf-art').length === 4)), '4 offres (2 publiques + 2 privées)');
  const fl = await p.$$eval('#vue-offres .of-filtre', l => l.map(b => b.textContent));
  verif(fl.join('|') === 'Toutes (4)|Fonction publique (2)|Privé France (2)', 'filtres de provenance avec compteurs', fl);
  const h = await p.$eval('#vue-offres .of-filtre', b => Math.round(b.getBoundingClientRect().height)); verif(h >= (tel ? 44 : 36), 'cible assez grande', h);
  await p.evaluate(() => document.querySelectorAll('#vue-offres .of-filtre')[2].click());
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-offres .vf-art').length === 2)), 'filtre Privé France : 2 offres');
  verif(await p.evaluate(() => [...document.querySelectorAll('#vue-offres .vf-art strong')].every(s => /Privé France/.test(s.textContent))), 'étiquette de provenance sur chaque offre');
  await p.evaluate(() => document.querySelectorAll('#vue-offres .of-filtre')[0].click());
  const liens = await p.$$eval('#vue-offres .of-ouvrir', l => l.map(a => [a.href, a.target, a.rel]));
  verif(liens.length === 2 && liens.every(x => x[1] === '_blank' && /noopener/.test(x[2]) && /^https:/.test(x[0])), 'seuls les liens https s\'ouvrent (javascript: refusé, offre sans lien : pas de lien)', liens);
  verif(!(await p.$('#vue-offres b')), 'texte posé en textContent');
  const cand = await p.$$eval('#vue-offres .cd-oui', l => l.map(b => [b.textContent, b.disabled]));
  verif(cand.length === 2 && cand.some(x => x[1]) && cand.some(x => !x[1]), 'Candidater seulement sur le privé ; désactivé sans lien', cand);
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  await A.ctx.close();
} },
{ nom: 'Offres : écarter (public et privé) et candidater envoient la bonne demande, l\'offre écartée disparaît', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(false), A = await ouvrir(nav, st, profil, S), p = A.page; await ouvrirOffres(A);
  await p.evaluate(() => { const l = [...document.querySelectorAll('#vue-offres .vf-art')].find(x => /Chargé d/.test(x.textContent)); l.querySelector('.tb-ecarter').click(); });
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-offres .vf-art').length === 3)), 'offre publique écartée : disparaît');
  verif(S.recu.some(c => c.action === 'offres_public' && c.op === 'ecarter' && c.reference === 'O1'), 'demande ecarter (public) avec la référence', S.recu);
  await p.evaluate(() => { const l = [...document.querySelectorAll('#vue-offres .vf-art')].find(x => /Sans lien/.test(x.textContent)); l.querySelector('.tb-ecarter').click(); });
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-offres .vf-art').length === 2)), 'offre privée écartée : disparaît');
  verif(S.recu.some(c => c.action === 'candidater' && c.op === 'non' && c.id === 'OFF-002'), 'demande non (privé) = même geste', S.recu);
  await p.evaluate(() => { const l = [...document.querySelectorAll('#vue-offres .vf-art')].find(x => /Projeteur/.test(x.textContent)); l.querySelector('.cd-oui').click(); });
  await pause(500);
  verif(S.recu.some(c => c.action === 'candidater' && c.op === 'oui' && c.id === 'OFF-001'), 'candidater = demande « oui » (préparer seulement)', S.recu);
  await A.ctx.close();
} },
{ nom: 'Offres : écarter refusé par le serveur = l\'offre reste, message clair', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(true)), p = A.page; await ouvrirOffres(A);
  await p.evaluate(() => document.querySelector('#vue-offres .tb-ecarter').click()); await pause(500);
  verif(await p.$$eval('#vue-offres .vf-art', l => l.length === 4), 'l\'offre reste dans la liste');
  verif(/impossible/.test(await p.$eval('#vue-offres .cr-note', e => e.textContent)), 'message d\'erreur du serveur');
  await A.ctx.close();
} }];
