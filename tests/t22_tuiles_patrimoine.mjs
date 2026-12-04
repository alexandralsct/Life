// V.0.0.7.4 puis V.0.0.7.5 : tuiles Investissement et Suivi des cours, vraies tuiles de la grille, qui ouvrent des onglets d'un
// tableur Google. Les liens ne sont jamais dans le code : saisis sur l'appareil (Réglages → « Liens du tableur », ou un appui sur
// une tuile pas encore reliée), gardés dans life.investUrl / life.coursUrl. Liens FICTIFS ci-dessous.
import { fauxServeur, ouvrir, choisirFil, pause, attendre, ls } from './outils.mjs';

const LIEN_A = 'https://docs.google.com/spreadsheets/d/EXEMPLE_a1/edit#gid=0';
const LIEN_B = 'https://docs.google.com/spreadsheets/d/EXEMPLE_b2/edit#gid=12';
// répond aux prompt() successifs avec les valeurs données (null = Annuler)
function reponses(p, liste) {
  const r = [...liste];
  const h = async d => { const v = r.shift(); if (v === null || v === undefined) await d.dismiss(); else await d.accept(v); if (!r.length) p.off('dialog', h); };
  p.on('dialog', h);
}
const etats = p => p.$$eval('#liens-tableur .lien-etat', l => l.map(e => e.textContent));

export const tests = [{ nom: 'Tuiles Investissement et Suivi des cours (grille ; liens saisis sur l\'appareil)', f: async ({ nav, st, profil, tel, verif }) => {
  const A = await ouvrir(nav, st, profil, fauxServeur()); const p = A.page;
  verif(await attendre(() => p.$('#fils #tuile-invest') && p.$('#fils #tuile-suivi')), 'deux tuiles dans la grille');
  const t = await p.$$eval('#fils button', l => l.map(b => b.id || ''));
  verif(t.indexOf('tuile-invest') === t.indexOf('candidatures') + 1 && t.indexOf('tuile-suivi') === t.indexOf('tuile-invest') + 1, 'à la suite des tuiles de vues', t);
  const g = await p.$$eval('#tuile-invest, #tuile-suivi', l => l.map(b => ({ t: b.querySelector('.nom').textContent, a: b.getAttribute('aria-label'), r: b.classList.contains('a-relier'), svg: !!b.querySelector('svg'), h: Math.round(b.getBoundingClientRect().height), ty: b.type })));
  verif(g.map(x => x.t).join('|') === 'Investissement|Suivi cours' && g.every(x => x.svg && x.ty === 'button'), 'noms et icônes', g);
  verif(g.every(x => x.r) && g[0].a === 'Investissement, à relier' && g[1].a === 'Suivi des cours, à relier', 'état « à relier » au départ, dit aux lecteurs d\'écran', g);
  verif(g.every(x => x.h >= (tel ? 44 : 36)), tel ? 'cibles d\'au moins 44 px (téléphone)' : 'cibles d\'au moins 36 px (ordinateur)', g);
  verif(!(await p.$('#tuiles-sheet')), 'plus de boutons dans le fil Patrimoine');
  await choisirFil(p, 'Patrimoine'); await pause(200);
  verif(!(await p.$('#tuiles-sheet')), 'fil Patrimoine : seulement les pastilles et Boussole');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');

  // Réglages : rubrique « Liens du tableur »
  verif((await etats(p)).join('|') === 'Investissement : à relier|Suivi des cours : à relier', 'Réglages : état des deux liens', await etats(p));
  verif(await p.$$eval('#liens-tableur button', l => l.length === 2 && l.every(b => b.type === 'button' && b.getAttribute('aria-label'))), 'deux boutons Modifier nommés');

  // lien refusé, puis liens acceptés
  reponses(p, ['https://exemple.org/pas-un-tableur']);
  await p.evaluate(() => document.getElementById('tuile-invest-modifier').click()); await pause(300);
  verif(await ls(p, 'investUrl') === null, 'lien hors docs.google.com/spreadsheets refusé');
  verif(await p.evaluate(() => ['javascript:alert(1)', 'http://docs.google.com/spreadsheets/d/x', 'https://docs.google.com/spreadsheets/d/x"><b>', 'https://docs.google.com.exemple.org/spreadsheets/x'].every(u => !urlInvestOk(u)) && urlInvestOk('https://docs.google.com/spreadsheets/d/a-b_c/edit?usp=x#gid=3')), 'validation des liens');
  reponses(p, [LIEN_A]);
  await p.evaluate(() => document.getElementById('tuile-invest-modifier').click()); await pause(300);
  // une tuile pas encore reliée demande son lien quand on l'appuie
  reponses(p, [LIEN_B]);
  await p.evaluate(() => document.getElementById('tuile-suivi').click()); await pause(300);
  verif(await ls(p, 'investUrl') === LIEN_A && await ls(p, 'coursUrl') === LIEN_B, 'liens gardés dans life.investUrl et life.coursUrl');
  verif((await etats(p)).join('|') === 'Investissement : relié|Suivi des cours : relié', 'Réglages à jour', await etats(p));
  verif(await p.$$eval('#tuile-invest, #tuile-suivi', l => l.every(b => !b.classList.contains('a-relier') && /ouvre le tableur$/.test(b.getAttribute('aria-label')))), 'tuiles reliées');
  reponses(p, [null]); await p.evaluate(() => document.getElementById('tuile-suivi-modifier').click()); await pause(200);
  verif(await ls(p, 'coursUrl') === LIEN_B, 'Annuler ne change rien');

  // ouverture dans un nouvel onglet, sans référent
  await p.evaluate(() => { window.__ouv = []; window.open = (...a) => { window.__ouv.push(a); return null; }; });
  await p.evaluate(() => { document.getElementById('tuile-invest').click(); document.getElementById('tuile-suivi').click(); });
  const ouv = await p.evaluate(() => window.__ouv);
  verif(ouv.length === 2 && ouv[0][0] === LIEN_A && ouv[1][0] === LIEN_B && ouv.every(a => a[1] === '_blank' && a[2] === 'noopener,noreferrer'), 'chaque tuile ouvre son onglet', ouv);

  // lien vidé = retiré
  reponses(p, ['']); await p.evaluate(() => document.getElementById('tuile-suivi-modifier').click()); await pause(300);
  verif(await ls(p, 'coursUrl') === null && await p.$eval('#tuile-suivi', b => b.classList.contains('a-relier')), 'lien vidé : retiré, tuile à relier');
  await A.ctx.close();
} },
{ nom: 'Tuiles du tableur : un lien déjà saisi (V.0.0.7.4) est repris', f: async ({ nav, st, profil, verif }) => {
  const A = await ouvrir(nav, st, profil, fauxServeur(), { init: { investUrl: LIEN_A } }); const p = A.page;
  verif(await attendre(() => p.$('#tuile-invest')), 'tuile présente');
  verif(await p.$eval('#tuile-invest', b => !b.classList.contains('a-relier')), 'Investissement reprend le lien déjà enregistré');
  await A.ctx.close();
} }];
