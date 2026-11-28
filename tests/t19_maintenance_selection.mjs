// Maintenance (V.0.0.6.5, 28/11) : comme dans les fils, appui long ou clic droit sur une alerte → « Sélectionner plusieurs »,
// toucher d'autres alertes, « Tout », « Supprimer » (avec Annuler) ; un seul message aussi ; pas d'« Épingler » ici.
import { fauxServeur, ouvrir, ls, pause, attendre } from './outils.mjs';

const ids = async page => (await ls(page, 'messages')).map(m => m.id);
const carte = '#vue-maintenance .bulle';
const menu = (page, texte) => page.evaluate(([c, t]) => { const b = [...document.querySelectorAll(c)].find(x => x.textContent.includes(t)); b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })); }, [carte, texte]);
const toucher = (page, texte) => page.evaluate(([c, t]) => [...document.querySelectorAll(c)].find(x => x.textContent.includes(t)).click(), [carte, texte]);
const bouton = (page, zone, texte) => page.evaluate(([z, t]) => [...document.querySelectorAll(z + ' button')].find(x => x.textContent === t).click(), [zone, texte]);

export const tests = [
  { nom: 'Maintenance : sélectionner plusieurs alertes, « Tout », supprimer (avec Annuler), supprimer une seule', f: async ({ nav, st, profil, verif }) => {
    const S = fauxServeur();
    ['alpha', 'beta', 'gamma', 'delta'].forEach((t, i) => S.ajouter({ id: 'S-' + (i + 1) + '-0', horodatage: S.heure(), fil: 'systeme', texte: 'alerte ' + t }));
    S.ajouter({ id: 'S-9-0', horodatage: S.heure(), fil: 'general', texte: 'message du fil général' });
    const A = await ouvrir(nav, st, profil, S); const p = A.page;
    await attendre(async () => (await ids(p)).length >= 5);
    await p.evaluate(() => document.getElementById('maintenance').click()); await pause(300);
    verif(await p.$$eval(carte + '[data-id]', l => l.length) === 4, 'les 4 alertes de Maintenance sont sélectionnables');
    await menu(p, 'alerte alpha');
    const entrees = await p.$$eval('.feuille-msg button', l => l.map(x => x.textContent));
    verif(entrees.includes('Sélectionner plusieurs') && entrees.includes('Supprimer') && !entrees.some(x => /pingler/.test(x)), 'menu d\'une alerte : Sélectionner plusieurs, Supprimer, pas d\'Épingler', entrees);
    await bouton(p, '.feuille-msg', 'Sélectionner plusieurs');
    await toucher(p, 'alerte beta');
    let barre = await p.$eval('#selbarre', z => ({ visible: !z.hidden && z.getBoundingClientRect().height > 0, texte: z.textContent }));
    verif(barre.visible && /2 messages sélectionnés/.test(barre.texte) && /Tout/.test(barre.texte), 'la barre est visible, compte 2 et propose « Tout »', barre);
    verif(await p.$$eval(carte + '.choisie', l => l.length) === 2, 'les 2 alertes choisies sont marquées');
    await bouton(p, '#selbarre', 'Tout');
    barre = await p.$eval('#selbarre', z => z.textContent);
    verif(/4 messages sélectionnés/.test(barre), '« Tout » choisit les 4 alertes', barre);
    await toucher(p, 'alerte delta');   // retirée du choix
    await bouton(p, '#selbarre', 'Supprimer'); await pause(300);
    let reste = await ids(p);
    verif(!reste.includes('S-1-0') && !reste.includes('S-2-0') && !reste.includes('S-3-0') && reste.includes('S-4-0') && reste.includes('S-9-0'), '3 alertes supprimées ; delta et le fil général restent', reste);
    verif(await p.$$eval(carte, l => l.length) === 1, 'Maintenance n\'affiche plus que delta');
    const band = await p.$eval('#bandeau', z => z.textContent);
    verif(/3 messages supprimés/.test(band) && /Annuler/.test(band), 'bandeau « 3 messages supprimés » avec Annuler', band);
    await bouton(p, '#bandeau', 'Annuler'); await pause(300);
    verif((await ids(p)).includes('S-1-0'), 'Annuler les rend');
    await menu(p, 'alerte gamma'); await bouton(p, '.feuille-msg', 'Supprimer'); await pause(300);
    verif(!(await ids(p)).includes('S-3-0'), 'Supprimer une seule alerte');
    await menu(p, 'alerte delta'); await bouton(p, '.feuille-msg', 'Sélectionner plusieurs');
    await p.evaluate(() => document.querySelector('#vue-maintenance .retour').click()); await pause(200);
    verif(await p.$eval('#selbarre', z => z.hidden), 'quitter Maintenance ferme la sélection');
    await A.ctx.close();
  } },
];
