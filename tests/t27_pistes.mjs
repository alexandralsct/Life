// V.0.0.8.2 : tuile « Offre autre ou piste » — offres à distance rangées par piste ; onglets Offres / Pistes / Sources ; légende des états ;
// écarter = demande envoyée au serveur ; liens https seulement ; textContent ; hors ligne ; aucun nom de piste dans l'app.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { fauxServeur, ouvrir, attendre, pause, RACINE } from './outils.mjs';

const R1 = 'PIS-' + 'a'.repeat(12), R2 = 'PIS-' + 'b'.repeat(12), R3 = 'PIS-' + 'c'.repeat(12);
const OFFRES = [
  { reference: R1, famille: 'Famille un', piste: 'Piste un', titre: 'Offre <b>piégée</b>', organisme: 'Org', lieu: 'Monde', source: 'Site A', lien: 'https://exemple.test/1', nouvelle: true, potentiel: 4, acces: 3, date: '2026-12-08' },
  { reference: R2, famille: 'Famille un', piste: 'Piste un', titre: 'Sans lien sûr', organisme: '', lieu: '', source: 'Site A', lien: '', nouvelle: false, potentiel: 3, acces: 3, date: '' },
  { reference: R3, famille: 'Famille deux', piste: 'Piste deux', titre: 'Autre famille', organisme: '', lieu: '', source: 'Site B', lien: 'https://exemple.test/3', nouvelle: false, potentiel: 2, acces: 5, date: '' },
];
const PISTES = [{ famille: 'Famille un', piste: 'Piste un', potentiel: 4, acces: 3, repere: 'repère un', nb: 2 }, { famille: 'Famille deux', piste: 'Piste deux', potentiel: 2, acces: 5, repere: '', nb: 1 },
  { famille: 'Famille deux', piste: 'Piste trois', potentiel: 1, acces: 1, repere: '', nb: 0 }];
const SOURCES = [{ id: 's1', nom: 'Site A', type: 'api', lien: 'https://a.exemple.test/', etat: 'lue', nb: 2, verif: '2026-12-08', note: '' },
  { id: 's2', nom: 'Site refus', type: 'page', lien: 'https://b.exemple.test/', etat: 'refusee', nb: 0, verif: '2026-12-08', note: 'robots.txt du site interdit la lecture automatique : non lue' },
  { id: 's3', nom: 'Réseau', type: 'reseau', lien: 'javascript:alert(1)', etat: 'non_lue', nb: 0, verif: '', note: '' },
  { id: 's4', nom: 'Site bloqué', type: 'page', lien: '', etat: 'bloquee', nb: 0, verif: '', note: '' }];
function maquette(hors) {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => {
    if (c.action !== 'pistes') return null;
    if (c.op === 'ecarter') { S.recu.push(c); return { ok: true, reference: c.reference, message: 'Offre écartée.' }; }
    if (hors) return { ok: false, erreur: 'lecture des pistes impossible : réessaie dans une minute' };
    return { ok: true, offres: OFFRES, pistes: PISTES, sources: SOURCES, resume: { total: 3 }, jour: '2026-12-08' };
  };
  return S;
}
const ouvrirPistes = async A => { await A.page.evaluate(() => document.getElementById('pistes').click()); await attendre(() => A.page.$('#vue-pistes .vf-art')); };
const onglet = (p, i) => p.evaluate(i => document.querySelectorAll('#vue-pistes .pis-onglets .of-filtre')[i].click(), i);

export const tests = [{ nom: 'Offre autre ou piste : onglets, familles, liens https, textContent, rien ne déborde', f: async ({ nav, st, profil, tel, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(false)), p = A.page;
  verif(await p.evaluate(() => !!document.getElementById('pistes') && document.getElementById('pistes').getAttribute('aria-label') === 'Offre autre ou piste'), 'tuile nommée « Offre autre ou piste »');
  verif(await p.evaluate(() => !!document.getElementById('offres')), 'la tuile « Offres » existe toujours à part');
  await ouvrirPistes(A);
  const onglets = await p.$$eval('#vue-pistes .pis-onglets .of-filtre', l => l.map(b => b.textContent));
  verif(onglets.join('|') === 'Offres (3)|Pistes (2/3)|Sources (1/4 lues)', 'trois onglets avec compteurs', onglets);
  const fam = await p.$$eval('#vue-pistes .pis-famille', l => l.map(x => x.textContent));
  verif(fam.join('|') === 'Famille un|Famille deux', 'offres regroupées par famille', fam);
  verif(await p.evaluate(() => document.querySelectorAll('#vue-pistes .vf-art').length === 3), '3 offres');
  verif(!(await p.$('#vue-pistes b')), 'texte posé en textContent (aucune balise injectée)');
  const liens = await p.$$eval('#vue-pistes .of-ouvrir', l => l.map(a => [a.href, a.target, a.rel]));
  verif(liens.length === 2 && liens.every(x => x[1] === '_blank' && /noopener/.test(x[2]) && /^https:/.test(x[0])), 'seuls les liens https s\'ouvrent', liens);
  verif(await p.evaluate(() => [...document.querySelectorAll('#vue-pistes .vf-art')].every(x => /À distance/.test(x.textContent))), 'chaque offre indique « À distance »');
  verif(await p.$eval('#vue-pistes .pis-onglets', e => e.getBoundingClientRect().height >= 36), 'la rangée d\'onglets est visible (hauteur non nulle)');
  const h = await p.$eval('#vue-pistes .of-filtre', b => Math.round(b.getBoundingClientRect().height)); verif(h >= (tel ? 44 : 36), 'cible assez grande', h);
  await p.evaluate(() => document.querySelectorAll('#vue-pistes .of-corps .of-filtre')[2].click());
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-pistes .vf-art').length === 1)), 'filtre famille : 1 offre');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  await A.ctx.close();
} },
{ nom: 'Offre autre ou piste : toutes les pistes sont listées, même sans offre', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(false)), p = A.page; await ouvrirPistes(A); await onglet(p, 1);
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-pistes .vf-art').length === 3)), '3 pistes affichées (dont une sans offre)');
  const t = await p.$$eval('#vue-pistes .vf-art', l => l.map(x => x.textContent));
  verif(/Piste trois.*aucune offre/.test(t[2]), 'piste sans offre : « aucune offre »', t);
  verif(/repère un/.test(t[0]) && /2 offres/.test(t[0]), 'repère de rémunération et nombre d\'offres', t);
  await A.ctx.close();
} },
{ nom: 'Offre autre ou piste : état de chaque source écrit à côté, avec sa légende (refusée comprise)', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(false)), p = A.page; await ouvrirPistes(A); await onglet(p, 2);
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-pistes .pis-legende li').length === 6)), 'légende : 6 états');
  const leg = await p.$$eval('#vue-pistes .pis-legende li', l => l.map(x => x.textContent.replace(/^[^A-Za-zÀ-ÿ]+/, '')));
  verif(/^Refusée.*robots\.txt/.test(leg[1]) && /^Bloquée/.test(leg[2]) && /^Non lue.*réseau social/.test(leg[4]), 'légende de refusée, bloquée et non lue', leg);
  const s = await p.$$eval('#vue-pistes .vf-liste .vf-art', l => l.map(x => x.querySelector('strong').textContent));
  verif(s.length === 4 && /Site refus.*Refusée/.test(s[1]) && /Réseau.*Non lue/.test(s[2]) && /Site bloqué.*Bloquée/.test(s[3]) && /Site A.*Lue/.test(s[0]), 'l\'état est écrit à côté de chaque source', s);
  const liens = await p.$$eval('#vue-pistes .vf-liste .of-ouvrir', l => l.map(a => a.href));
  verif(liens.length === 2 && liens.every(h => /^https:/.test(h)), 'lien javascript: refusé, source sans lien : pas de bouton', liens);
  await A.ctx.close();
} },
{ nom: 'Offre autre ou piste : écarter envoie la demande et retire l\'offre ; jamais de candidature', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(false), A = await ouvrir(nav, st, profil, S), p = A.page; await ouvrirPistes(A);
  // V.0.0.8.3 : Candidater existe (il note le choix, rien n'est envoyé) ; le test de la demande est dans t28_decisions.
  verif(await p.evaluate(() => !!document.querySelector('#vue-pistes .cd-oui')), 'Candidater présent (note seulement le choix)');
  await p.evaluate(() => { const l = [...document.querySelectorAll('#vue-pistes .vf-art')].find(x => /Autre famille/.test(x.textContent)); l.querySelector('.tb-ecarter').click(); });
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-pistes .vf-art').length === 2)), 'offre écartée : disparaît');
  verif(S.recu.some(c => c.action === 'pistes' && c.op === 'ecarter' && c.reference === R3), 'demande ecarter avec la référence', S.recu);
  verif(S.recu.every(c => !/envoyer|publier|candidat/.test(JSON.stringify(c))), 'aucune action bloquée envoyée');
  await A.ctx.close();
} },
{ nom: 'Offre autre ou piste : serveur muet, rien d\'enregistré = message clair, pas de plantage', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, maquette(true)), p = A.page;
  await p.evaluate(() => document.getElementById('pistes').click()); await pause(600);
  verif(await attendre(() => p.evaluate(() => /Offre autre ou piste :/.test(document.getElementById('vue-pistes').textContent))), 'message d\'indisponibilité');
  verif(await p.evaluate(() => !document.querySelector('#vue-pistes .vf-art')), 'aucune offre inventée');
  await A.ctx.close();
} },
{ nom: 'Offre autre ou piste : aucun nom de piste ni de métier dans le code publié', f: async ({ verif }) => {
  const liste = path.join(RACINE, '..', 'cocon/serveur/pistes_metiers/pistes.csv');
  if (!fs.existsSync(liste)) { verif(true, 'liste privée absente (copie publique) : rien à comparer'); return; }   // la liste n'existe que dans le dépôt privé
  const pistes = fs.readFileSync(liste, 'utf8').split('\n').slice(1).map(l => (l.match(/^[^,]+,("[^"]+"|[^,]+)/) || [])[1]).filter(Boolean).map(x => x.replace(/"/g, '').toLowerCase());
  const code = ['app.js', 'index.html', 'app.css', 'sw.js'].map(f => fs.readFileSync(path.join(RACINE, f), 'utf8').toLowerCase()).join('\n');
  const trouves = pistes.filter(x => x.length > 12 && code.includes(x));
  verif(trouves.length === 0, 'aucun nom de piste dans app-life', trouves);
} }];
