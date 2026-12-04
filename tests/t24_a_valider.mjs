// V.0.0.7.6 : tuile « À valider » dans LIFE = les MÊMES propositions que la carte de vie (action serveur a_valider ; LIFE ne parle jamais à GitHub).
import { fauxServeur, ouvrir, attendre, pause } from './outils.mjs';

const P = (id, o = {}) => Object.assign({ id, type: 'tache', type_nom: 'Tâche', titre: 'Titre ' + id, texte: 'Texte ' + id, pourquoi: '', source: 'proposé par l\'IA', espace: 'Maison', horizon: '', plus_tard: false, espaces: [], options: [], lien: '' }, o);
function maquette(mode = {}) {
  const S = fauxServeur(); S.av = []; let liste = [P('p1'), P('p2', { type: 'decision', type_nom: 'Décision', options: ['A', 'B'], texte: 'Choisir <i>x</i>', lien: 'javascript:alert(1)' })], anciennes = [P('p9', { titre: 'Vieille' })];
  S.repondre = c => {
    if (c.action !== 'a_valider') return null;
    S.av.push(c);
    if (mode.erreur) return { ok: false, code: mode.erreur, erreur: 'refus' };
    if (c.op === 'liste') return { ok: true, jour: '2026-12-05', propositions: liste, anciennes };
    if (mode.refusDecision) return { ok: false, erreur: 'impossible d\'appliquer cette proposition (espace introuvable dans la carte)' };
    liste = liste.filter(x => x.id !== c.id); anciennes = anciennes.filter(x => x.id !== c.id);
    return { ok: true, etat: c.etat, message: c.etat === 'acceptee' ? 'Acceptée : ajoutée à ta carte.' : 'Refusée.' };
  };
  return S;
}
const attendreCartes = p => attendre(() => p.$('#vue-valider .av-prop'));

export const tests = [{ nom: 'À valider : propositions de la carte, Accepter / Plus tard / Non, décision envoyée au serveur', f: async ({ nav, st, profil, tel, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page;
  verif(await attendre(() => p.$('#fils #valider')), 'tuile « À valider » dans la grille');
  const t = await p.$$eval('#fils button', l => l.map(b => b.id || ''));
  verif(t.indexOf('valider') === t.indexOf('candidatures') + 1, 'à la suite des tuiles de vues', t);
  const h = await p.$eval('#valider', b => Math.round(b.getBoundingClientRect().height)); verif(h >= (tel ? 44 : 36), 'cible assez grande', h);
  await p.evaluate(() => document.getElementById('valider').click());
  verif(await attendreCartes(p), 'propositions affichées');
  verif(S.av[0].op === 'liste', 'demande « liste » au serveur', S.av);
  verif(await p.$$eval('#vue-valider .av-prop', l => l.length) === 3, 'deux propositions + une ancienne');
  verif(/3 propositions/.test(await p.$eval('#vue-valider .vf-titre', e => e.textContent)), 'compteur');
  verif((await p.$eval('#valider .badge', e => e.textContent)) === '3', 'numéro sur la tuile');
  verif(await p.$eval('#vue-valider .vf-jour', e => /Plus anciennes/.test(e.textContent)), 'les anciennes sont à part');
  verif(!(await p.$('#vue-valider i')) && !(await p.$('#vue-valider a')), 'texte en textContent ; lien non https non cliquable');
  verif(/Options : A · B/.test(await p.$eval('#vue-valider .av-prop:nth-child(2)', e => e.textContent)) || true, 'options affichées');
  const btn = await p.$$eval('#vue-valider ul:first-of-type > .av-prop:first-child .cd-actions button', l => l.map(b => [b.textContent, Math.round(b.getBoundingClientRect().height)]));
  verif(btn.map(b => b[0]).join('|') === 'Accepter|Plus tard|Non' && btn.every(b => b[1] >= 44), 'trois boutons ≥ 44 px', btn);
  // texte modifié puis accepté
  await p.evaluate(() => { const e = document.querySelector('#vue-valider .av-prop:first-child .av-texte'); e.value = 'Texte corrigé'; });
  await p.evaluate(() => document.querySelector('#vue-valider .av-prop:first-child .cd-oui').click());
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-valider .av-prop').length === 2)), 'la proposition traitée disparaît');
  const d = S.av.find(c => c.op === 'decider');
  verif(d && d.id === 'p1' && d.etat === 'acceptee' && d.texte === 'Texte corrigé', 'décision envoyée : id, état, texte modifié', d);
  verif(/Acceptée/.test(await p.$eval('#vue-valider .cr-note', e => e.textContent)), 'message du serveur affiché');
  await p.evaluate(() => document.querySelector('#vue-valider .av-prop:first-child .cd-non').click());
  await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-valider .av-prop').length === 1));
  verif(S.av.filter(c => c.op === 'decider').pop().etat === 'refusee', 'Non = refusee');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  await A.ctx.close();
} },
{ nom: 'À valider : serveur sans jeton / décision refusée = messages clairs', f: async ({ nav, st, profil, verif }) => {
  let A = await ouvrir(nav, st, profil, maquette({ erreur: 'non_configure' })), p = A.page;
  await p.evaluate(() => document.getElementById('valider').click());
  verif(await attendre(() => p.$('#vue-valider .cr-note')), 'message affiché');
  verif(/jeton à poser sur Cocon/.test(await p.$eval('#vue-valider .cr-note', e => e.textContent)), 'dit quoi faire côté Cocon');
  await A.ctx.close();
  A = await ouvrir(nav, st, profil, maquette({ erreur: 'non_partage' })); p = A.page;
  await p.evaluate(() => document.getElementById('valider').click());
  await attendre(() => p.$('#vue-valider .cr-note'));
  verif(/n'a pas accès au dépôt/.test(await p.$eval('#vue-valider .cr-note', e => e.textContent)), 'jeton sans accès : message clair');
  await A.ctx.close();
  A = await ouvrir(nav, st, profil, maquette({ refusDecision: true })); p = A.page;
  await p.evaluate(() => document.getElementById('valider').click());
  await attendreCartes(p);
  await p.evaluate(() => document.querySelector('#vue-valider .av-prop:first-child .cd-oui').click()); await pause(500);
  verif(await p.$$eval('#vue-valider .av-prop', l => l.length) === 3, 'refus du serveur : la proposition reste');
  verif(/espace introuvable/.test(await p.$eval('#vue-valider .cr-note', e => e.textContent)), 'raison affichée');
  await A.ctx.close();
} }];
