// V.0.0.6.4 : onglet « Cours » (finance + IA), testé contre une MAQUETTE du contrat {action:'cours', op:'liste'|'lire'|'lu'}.
// Téléphone : liste puis lecture plein écran avec retour. Ordinateur : liste à gauche, cours à droite.
import { fauxServeur, ouvrir, pause, attendre } from './outils.mjs';

const LISTE = [
  { id: 'f-1', famille: 'finance', numero: 1, date: '2026-10-10', titre: 'Les taux d\'intérêt', lu: '', dispo: true },
  { id: 'f-2', famille: 'finance', numero: 2, date: '2026-10-17', titre: 'L\'inflation <b>expliquée</b>', lu: 'oui', dispo: true },
  { id: 'i-1', famille: 'ia', numero: 1, date: '2026-10-12', titre: 'Les modèles de langage', lu: '', dispo: true },
  { id: 'i-2', famille: 'ia', numero: 2, date: '2026-10-05', titre: 'Cours d\'avant', lu: '', dispo: false }
];
const TEXTES = { 'f-1': 'Ligne un.\nLigne deux.\n\nLigne quatre.', 'f-2': '<img src=x onerror="window.__xss=1"> texte', 'i-1': 'Texte IA' };
// o.booleen : le serveur rend `lu` en booléen true/false (écart de contrat du 29/10) ; sinon 'oui' / '' (forme d'origine). L'app accepte les deux.
function maquette(o = {}) {
  const S = fauxServeur(); S.coursEtat = LISTE.map(c => ({ ...c, lu: o.booleen ? c.lu === 'oui' : c.lu })); S.coursAppels = [];
  const vrai = c => c.lu === true || c.lu === 'oui', ecrire = (c, v) => { c.lu = o.booleen ? !!v : v ? 'oui' : ''; };
  S.repondre = corps => {
    if (corps.action !== 'cours') return null;
    S.coursAppels.push(corps);
    if (o.inconnue) return { ok: false, erreur: 'action inconnue' };
    if (corps.op === 'liste') return { ok: true, cours: S.coursEtat };
    if (corps.op === 'lire') { const c = S.coursEtat.find(x => x.id === corps.id); return c ? { ok: true, cours: { ...c, texte: TEXTES[c.id] || '' } } : { ok: false, erreur: 'cours introuvable' }; }
    if (corps.op === 'lu') { const c = S.coursEtat.find(x => x.id === corps.id); if (c) ecrire(c, corps.lu); return { ok: true }; }
    return { ok: false, erreur: 'op inconnue' };
  };
  return S;
}
const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, sel);
const ouvrirCours = async p => { await p.evaluate(() => document.getElementById('cours').click()); await attendre(() => p.evaluate(() => document.querySelectorAll('.cr-item').length > 0)); };

export const tests = [
  ...[false, true].map(booleen => ({ nom: 'Cours : deux familles, liste par date, lecture complète (retours à la ligne, aucun HTML interprété), marque lu / non lu, texte non conservé — `lu` en ' + (booleen ? 'booléen' : '« oui » / vide'), f: async ({ nav, st, profil, verif, tel }) => {
    const S = maquette({ booleen }), A = await ouvrir(nav, st, profil, S), p = A.page;
    verif(await vis(p, '#cours'), 'la tuile « Cours » est dans la grille des fils');
    const larg = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth); verif(larg, 'l\'en-tête ne déborde pas');
    await ouvrirCours(p);
    verif(await p.evaluate(() => document.body.classList.contains('cours')), 'la vue Cours est ouverte');
    const fam = await p.$$eval('.cr-fam', l => l.map(b => b.textContent)); verif(fam.join() === 'Finance (2),IA (2)', 'deux familles avec leur nombre', fam);
    let titres = await p.$$eval('.cr-item strong', l => l.map(e => e.textContent));
    verif(titres[0] === 'L\'inflation <b>expliquée</b>' && titres[1] === 'Les taux d\'intérêt', 'Finance : du plus récent au plus ancien, titre en texte brut', titres);
    verif((await p.$eval('.cr-item small', e => e.textContent)) === 'N° 2 · 17/10/2026', 'numéro et date lisibles');
    verif((await p.$$eval('.cr-item', l => l.map(b => b.textContent.includes('non lu')))).join() === 'false,true', 'lu / non lu annoncé (mot, pas la couleur seule)');
    if (tel) verif(!(await vis(p, '.cr-lecture')), 'téléphone : la liste seule d\'abord');
    else verif((await vis(p, '.cr-liste')) && (await vis(p, '.cr-lecture')), 'ordinateur : liste et lecture côte à côte');
    // lecture
    await p.evaluate(() => document.querySelectorAll('.cr-item')[1].click());
    verif(await attendre(() => p.evaluate(() => !!document.querySelector('.cr-texte'))), 'le texte s\'affiche');
    const texte = await p.$eval('.cr-texte', e => e.textContent); verif(texte === TEXTES['f-1'], 'texte complet, retours à la ligne gardés', texte);
    verif(await p.$eval('.cr-texte', e => getComputedStyle(e).whiteSpace === 'pre-wrap'), 'retours à la ligne visibles (pre-wrap)');
    if (tel) {
      verif(!(await vis(p, '.cr-liste')) && (await vis(p, '.cr-lecture')), 'téléphone : lecture en plein écran, liste masquée');
      await p.evaluate(() => document.querySelector('.cr-retour').click());
      verif((await vis(p, '.cr-liste')) && !(await vis(p, '.cr-lecture')), 'téléphone : « Cours » ramène à la liste');
      await p.evaluate(() => document.querySelectorAll('.cr-item')[1].click()); await pause(200);
    } else verif((await vis(p, '.cr-liste')) && (await vis(p, '.cr-texte')), 'ordinateur : la liste reste visible pendant la lecture');
    // marque lu
    await p.evaluate(() => document.querySelector('.cr-lu').click());
    verif(await attendre(() => S.coursAppels.some(c => c.op === 'lu' && c.lu === true) && S.coursEtat.find(c => c.id === 'f-1').lu === (booleen ? true : 'oui')), 'marqué lu côté serveur (envoyé en booléen true)');
    verif((await p.$eval('.cr-lu', e => e.textContent)) === 'Marquer comme non lu', 'le bouton propose « non lu »');
    await p.evaluate(() => document.querySelector('.cr-lu').click());
    verif(await attendre(() => S.coursEtat.find(c => c.id === 'f-1').lu === (booleen ? false : '')), 'remis non lu côté serveur (envoyé en booléen false)');
    // aucun HTML interprété
    await p.evaluate(() => { document.querySelector('.cr-fam[data-famille="finance"]').click(); });
    await p.evaluate(() => { if (document.querySelector('.cr-retour') && getComputedStyle(document.querySelector('.cr-retour')).display !== 'none') document.querySelector('.cr-retour').click(); });
    await p.evaluate(() => [...document.querySelectorAll('.cr-item')].find(b => b.textContent.includes('inflation')).click());
    await attendre(() => p.evaluate(() => (document.querySelector('.cr-texte') || {}).textContent?.includes('<img')));
    verif(!(await p.evaluate(() => window.__xss || document.querySelector('.cr-texte img'))), 'un texte reçu n\'est jamais interprété comme du HTML');
    // IA et texte non conservé
    await p.evaluate(() => { if (document.querySelector('.cr-retour') && getComputedStyle(document.querySelector('.cr-retour')).display !== 'none') document.querySelector('.cr-retour').click(); });
    await p.evaluate(() => document.querySelector('.cr-fam[data-famille="ia"]').click());
    titres = await p.$$eval('.cr-item strong', l => l.map(e => e.textContent)); verif(titres.join() === 'Les modèles de langage,Cours d\'avant', 'IA : ses deux cours, du plus récent au plus ancien', titres);
    const avant = S.coursAppels.filter(c => c.op === 'lire').length;
    await p.evaluate(() => document.querySelectorAll('.cr-item')[1].click()); await pause(300);
    verif((await p.$eval('.cr-lecture .cr-note', e => e.textContent)) === 'Texte non conservé' && S.coursAppels.filter(c => c.op === 'lire').length === avant, '« Texte non conservé » (sans appel au serveur)');
    verif(A.erreurs.length === 0 && A.csp.length === 0, 'aucune erreur de page ni de règle de sécurité', [A.erreurs, A.csp]);
    await A.ctx.close();
  } })),
  { nom: 'Cours : serveur sans l\'action → message clair, aucune erreur ; retour à la conversation', f: async ({ nav, st, profil, verif }) => {
    const S = maquette({ inconnue: true }), A = await ouvrir(nav, st, profil, S), p = A.page;
    await p.evaluate(() => document.getElementById('cours').click());
    verif(await attendre(() => p.evaluate(() => /pas encore disponibles/.test((document.querySelector('.cr-note') || {}).textContent || ''))), 'message « cours pas encore disponibles »');
    verif(A.erreurs.length === 0, 'aucune erreur de page', A.erreurs);
    await p.evaluate(() => document.querySelector('#vue-cours .retour').click()); await pause(200);
    verif(!(await p.evaluate(() => document.body.classList.contains('cours'))) && (await vis(p, '#messages')), 'retour à la conversation');
    await A.ctx.close();
  } },
  { nom: 'Cours : hors ligne, la liste et les cours déjà ouverts restent ; un cours jamais ouvert le dit', f: async ({ nav, st, profil, verif }) => {
    const S = maquette(), A = await ouvrir(nav, st, profil, S), p = A.page;
    await ouvrirCours(p);
    await p.evaluate(() => [...document.querySelectorAll('.cr-item')].find(b => b.textContent.includes('taux')).click());
    await attendre(() => p.evaluate(() => !!document.querySelector('.cr-texte')));
    S.coupe = true;
    await p.evaluate(() => document.querySelector('.cr-maj').click());
    verif(await attendre(() => p.evaluate(() => /Hors ligne/.test((document.querySelector('.cr-note') || {}).textContent || ''))), 'note « hors ligne » avec la liste gardée');
    verif((await p.$$eval('.cr-item', l => l.length)) === 2, 'la liste reste affichée');
    verif((await p.$eval('.cr-texte', e => e.textContent)) === TEXTES['f-1'], 'le cours déjà ouvert reste lisible');
    await p.evaluate(() => { const r = document.querySelector('.cr-retour'); if (r && getComputedStyle(r).display !== 'none') r.click(); });
    await p.evaluate(() => [...document.querySelectorAll('.cr-item')].find(b => b.textContent.includes('inflation')).click());
    await attendre(() => p.evaluate(() => /gardé hors ligne/.test((document.querySelector('.cr-lecture .cr-note') || {}).textContent || '')), 8000);
    verif(/pas gardé hors ligne/.test(await p.$eval('.cr-lecture .cr-note', e => e.textContent)), 'un cours jamais ouvert dit qu\'il n\'est pas gardé hors ligne');
    // la liste survit à un rechargement
    await p.reload({ waitUntil: 'load' }); await pause(700);
    await p.evaluate(() => document.getElementById('cours').click()); await pause(500);
    verif((await p.$$eval('.cr-item', l => l.length)) === 2, 'après rechargement hors ligne, la liste est encore là');
    await A.ctx.close();
  } }
];
