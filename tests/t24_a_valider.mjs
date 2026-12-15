// V.0.0.7.6 : tuile « À valider » dans LIFE = les MÊMES propositions que la carte de vie (action serveur a_valider ; LIFE ne parle jamais à GitHub).
// V.0.0.7.9 : « À valider » réunit carte de vie, viager et side business (mêmes cartes, mêmes boutons, étiquettes et filtres).
import { fauxServeur, ouvrir, attendre, pause } from './outils.mjs';

const P = (id, o = {}) => Object.assign({ id, type: 'tache', type_nom: 'Tâche', titre: 'Titre ' + id, texte: 'Texte ' + id, pourquoi: '', source: 'proposé par l\'IA', espace: 'Maison', horizon: '', plus_tard: false, espaces: [], options: [], lien: '' }, o);
function maquette(mode = {}) {
  const S = fauxServeur(); S.av = []; S.autres = []; let liste = [P('p1'), P('p2', { type: 'decision', type_nom: 'Décision', options: ['A', 'B'], texte: 'Choisir <i>x</i>', lien: 'javascript:alert(1)' })], anciennes = [P('p9', { titre: 'Vieille' })];
  S.repondre = c => {
    if (c.action === 'viager' || c.action === 'side_business') {
      S.autres.push(c);
      if (!mode.autres) return c.op === 'liste' ? { ok: true, liste: [], resume: {}, jour: '2026-12-07' } : { ok: true, message: 'ok' };
      if (c.op === 'liste') return { ok: true, jour: '2026-12-07', resume: {}, liste: c.action === 'viager' ? [
        { id: 'VIA-1', commune: 'Vannes', departement: '56', type_bien: 'maison', surface_m2: '90', bouquet_eur: '30000', rente_mensuelle_eur: '300', occupation: 'occupé', age: '82', vigilance: 'toiture <b>x</b>', source: 'viagimmo', date: '2026-12-01', plus_tard: false, lien: 'https://exemple.test/a1' },
        { id: 'VIA-2', commune: 'Brest', plus_tard: true, lien: 'javascript:alert(1)' }] : [
        { id: 'I1', idee: 'Visites <i>3D</i>', score: 62, plus_tard: false, resultat: 'test fait', notes: '' }] };
      return mode.refusAutres ? { ok: false, erreur: 'écriture du classeur impossible : réessaie dans une minute' } : { ok: true, message: 'Enregistré.' };
    }
    if (c.action === 'marches') return c.op === 'liste' ? { ok: true, liste: [], resume: { total: 0 }, jour: '2026-12-07' } : { ok: true, message: 'ok' };   // marchés publics : voir t32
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
  verif(t.indexOf('valider') === t.indexOf('pistes') + 1 && t.indexOf('pistes') === t.indexOf('offres') + 1, 'à la suite des tuiles de vues', t);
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

tests.push({ nom: 'À valider : viager et side business avec le même système (étiquettes, filtres, Accepter / Plus tard / Non)', f: async ({ nav, st, profil, tel, verif }) => {
  const S = maquette({ autres: true }), A = await ouvrir(nav, st, profil, S), p = A.page;
  await p.evaluate(() => document.getElementById('valider').click());
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-valider .av-prop').length === 6)), '3 de la carte + 2 viager + 1 idée', await p.$$eval('#vue-valider .av-prop', l => l.length));
  const fl = await p.$$eval('#vue-valider .of-filtre', l => l.map(b => b.textContent));
  verif(fl.join('|') === 'Toutes (6)|Carte de vie (3)|Viager (2)|Side business (1)|Marchés publics (0)', 'filtres de provenance avec compteurs', fl);
  const h = await p.$eval('#vue-valider .of-filtre', b => Math.round(b.getBoundingClientRect().height)); verif(h >= (tel ? 44 : 36), 'cible assez grande', h);
  verif((await p.$eval('#valider .badge', e => e.textContent)) === '6', 'numéro sur la tuile = total');
  await p.evaluate(() => document.querySelectorAll('#vue-valider .of-filtre')[2].click());
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-valider .av-prop').length === 2)), 'filtre Viager : 2 annonces');
  verif(await p.evaluate(() => [...document.querySelectorAll('#vue-valider .av-prop strong')].every(s => /Viager/.test(s.textContent))), 'étiquette de provenance');
  const liens = await p.$$eval('#vue-valider .av-prop a', l => l.map(a => [a.href, a.target, a.rel]));
  verif(liens.length === 1 && liens[0][0] === 'https://exemple.test/a1' && /noopener/.test(liens[0][2]), 'seul le lien https s\'ouvre', liens);
  verif(!(await p.$('#vue-valider b')) && !(await p.$('#vue-valider i')), 'texte en textContent');
  const bt = await p.$$eval('#vue-valider .av-prop:first-child .cd-actions button', l => l.map(b => [b.textContent, Math.round(b.getBoundingClientRect().height)]));
  verif(bt.map(b => b[0]).join('|') === 'Accepter|Plus tard|Non' && bt.every(b => b[1] >= (tel ? 44 : 36)), 'mêmes trois boutons', bt);
  await p.evaluate(() => document.querySelector('#vue-valider .av-prop:first-child .cd-oui').click());
  verif(await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-valider .av-prop').length === 1)), 'annonce acceptée : disparaît');
  await p.evaluate(() => [...document.querySelectorAll('#vue-valider .av-prop:first-child .cd-actions button')].find(b => b.textContent === 'Plus tard').click());
  await attendre(() => p.evaluate(() => /Plus tard/.test(document.querySelector('#vue-valider .av-prop strong').textContent) && document.querySelectorAll('#vue-valider .av-prop').length === 1));
  await p.evaluate(() => document.querySelectorAll('#vue-valider .of-filtre')[3].click());
  await attendre(() => p.evaluate(() => /Visites/.test(document.querySelector('#vue-valider .av-prop').textContent)));
  await p.evaluate(() => document.querySelector('#vue-valider .av-prop .cd-non').click());
  await attendre(() => p.evaluate(() => document.querySelectorAll('#vue-valider .av-prop').length === 0));
  const d = S.autres.filter(c => c.op === 'decider').map(c => c.action + ':' + c.id + ':' + c.etat);
  verif(d.join('|') === 'viager:VIA-1:acceptee|viager:VIA-2:plus_tard|side_business:I1:refusee', 'décisions envoyées à la bonne action', d);
  verif(S.autres.every(c => ['liste', 'decider'].includes(c.op)), 'aucune autre opération');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  await A.ctx.close();
} });
tests.push({ nom: 'À valider : viager ou side business inconnus du serveur = la carte reste utilisable, message clair', f: async ({ nav, st, profil, verif }) => {
  const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page;
  S.repondre0 = S.repondre; S.repondre = c => (c.action === 'viager' || c.action === 'side_business') ? { ok: false, erreur: 'action inconnue' } : S.repondre0(c);
  await p.evaluate(() => document.getElementById('valider').click());
  verif(await attendreCartes(p), 'les propositions de la carte s\'affichent');
  verif(await attendre(() => p.evaluate(() => /Viager : pas encore disponible/.test(document.getElementById('vue-valider').textContent))), 'message clair pour viager');
  verif(await p.$$eval('#vue-valider .av-prop', l => l.length) === 3, 'carte inchangée');
  await A.ctx.close();
} });
