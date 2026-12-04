// V.0.0.7.4 : deux tuiles du fil Patrimoine (Investissement, Suivi des cours) qui ouvrent des onglets d'un tableur Google.
// Les liens ne sont jamais dans le code : saisis sur l'appareil (✎), gardés dans life.<clé>Url / life.<clé>Chiffres.
// Liens FICTIFS ci-dessous.
import { fauxServeur, ouvrir, choisirFil, pause, attendre, ls } from './outils.mjs';

const LIEN_A = 'https://docs.google.com/spreadsheets/d/EXEMPLE_a1/edit#gid=0';
const LIEN_B = 'https://docs.google.com/spreadsheets/d/EXEMPLE_b2/edit#gid=12';
const libelles = p => p.$$eval('#tuiles-sheet .tuile-ouvrir', l => l.map(b => b.textContent));
// répond aux deux prompt() successifs avec les valeurs données (null = Annuler)
function reponses(p, liste) {
  const r = [...liste];
  const h = async d => { const v = r.shift(); if (v === null || v === undefined) await d.dismiss(); else await d.accept(v); if (!r.length) p.off('dialog', h); };
  p.on('dialog', h);
}

export const tests = [{ nom: 'Patrimoine : tuiles Investissement et Suivi des cours (liens saisis sur l\'appareil)', f: async ({ nav, st, profil, tel, verif }) => {
  const A = await ouvrir(nav, st, profil, fauxServeur()); const p = A.page;
  await choisirFil(p, 'Travail'); await pause(200);
  verif(await p.$eval('#outilfil', e => e.hidden), 'tuiles masquées hors du fil Patrimoine');
  await choisirFil(p, 'Patrimoine');
  verif(await attendre(() => p.$('#tuile-invest') && p.$('#tuile-cours')), 'deux tuiles présentes');
  verif((await libelles(p)).join('|') === '📈 Investissement · à relier|📊 Suivi des cours · à relier', 'état « à relier » au départ', await libelles(p));
  const g = await p.$$eval('#tuiles-sheet button', l => l.map(b => { const r = b.getBoundingClientRect(); return { h: Math.round(r.height), y: Math.round(r.top), x: Math.round(r.left), r: Math.round(r.right), a: b.getAttribute('aria-label'), t: b.type }; }));
  verif(g.every(b => b.h >= (tel ? 44 : 36) && b.t === 'button'), tel ? 'vrais boutons d\'au moins 44 px (téléphone)' : 'vrais boutons d\'au moins 36 px (ordinateur)', g);
  verif(Math.abs(g[0].y - g[2].y) < 4 && g[2].x > g[0].x, 'les deux tuiles côte à côte', g);
  verif(!!g[1].a && !!g[3].a, 'boutons ✎ nommés (aria-label)', g);
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');

  // lien refusé
  reponses(p, ['https://exemple.org/pas-un-tableur']);
  await p.click('#invest-modifier'); await pause(300);
  verif(await ls(p, 'investUrl') === null, 'lien hors docs.google.com/spreadsheets refusé');
  verif(await p.evaluate(() => ['javascript:alert(1)', 'http://docs.google.com/spreadsheets/d/x', 'https://docs.google.com/spreadsheets/d/x"><b>', 'https://docs.google.com.exemple.org/spreadsheets/x'].every(u => !urlInvestOk(u)) && urlInvestOk('https://docs.google.com/spreadsheets/d/a-b_c/edit?usp=x#gid=3')), 'validation des liens');

  // Investissement relié avec des chiffres ; Suivi des cours relié sans chiffres
  reponses(p, [LIEN_A, '  Total +3,2 %\n  ']);
  await p.click('#invest-modifier'); await pause(300);
  reponses(p, [LIEN_B, '']);
  await p.click('#cours-modifier'); await pause(300);
  verif(await ls(p, 'investUrl') === LIEN_A && await ls(p, 'coursUrl') === LIEN_B, 'liens gardés dans life.investUrl et life.coursUrl');
  verif(await ls(p, 'investChiffres') === 'Total +3,2 %' && await ls(p, 'coursChiffres') === null, 'chiffres nettoyés ; vide = rien gardé');
  verif((await libelles(p)).join('|') === '📈 Investissement · Total +3,2 %|📊 Suivi des cours · ouvrir', 'libellés à jour', await libelles(p));

  // chiffres limités à 80 caractères
  reponses(p, [null]); await p.click('#cours-modifier'); await pause(200);
  verif(await ls(p, 'coursUrl') === LIEN_B, 'Annuler ne change rien');
  reponses(p, [LIEN_B, 'x'.repeat(120)]); await p.click('#cours-modifier'); await pause(300);
  verif((await ls(p, 'coursChiffres')).length === 80, 'chiffres coupés à 80 caractères');
  verif(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'libellé long : rien ne déborde');

  // ouverture dans un nouvel onglet, sans référent
  await p.evaluate(() => { window.__ouv = []; window.open = (...a) => { window.__ouv.push(a); return null; }; });
  await p.click('#invest-ouvrir'); await p.click('#cours-ouvrir');
  const ouv = await p.evaluate(() => window.__ouv);
  verif(ouv.length === 2 && ouv[0][0] === LIEN_A && ouv[1][0] === LIEN_B && ouv.every(a => a[1] === '_blank' && a[2] === 'noopener,noreferrer'), 'chaque tuile ouvre son onglet', ouv);

  // compatibilité : une valeur déjà saisie (ancienne tuile) est reprise telle quelle
  await p.evaluate(l => { localStorage.setItem('life.investUrl', JSON.stringify(l)); localStorage.setItem('life.investChiffres', JSON.stringify('PEA 12')); majTuilesSheet(); }, LIEN_B);
  verif((await libelles(p))[0] === '📈 Investissement · PEA 12', 'valeurs déjà enregistrées reprises', await libelles(p));
  verif(await p.$$eval('#tuiles-sheet', l => l.length === 1), 'tuiles construites une seule fois');
  await A.ctx.close();
} }];
