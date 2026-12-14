// Points 5, 6 et 10 de l'audit du 13/10 : mise en page (ordinateur = souris et 900 px ; tablette tactile = app
// téléphone ; zones tactiles de 44 px sans changer la disposition des tuiles), lien de connexion confirmé, CSP stricte.
import { fauxServeur, ouvrir, ls, pause, TEL, ORDI } from './outils.mjs';

// Disposition de référence mesurée sur la V.0.0.28 (avant les corrections) : elle ne doit pas bouger d'un pixel.
// 14/10 : hauteur de la conversation (« main ») remise à jour, 1 à 2 px de moins depuis la charte de la V.0.0.3.9 ; tuiles et en-tête inchangés.
// V.0.0.6.6 : référence mise à jour pour la 11e tuile « Métier » (ajoutée en V.0.0.6.5) : les 10 tuiles d'avant n'ont pas bougé ;
// téléphone : la tuile ouvre une 3e rangée, ⌄, loupe et conversation descendent d'une rangée (77 px) ; ordinateur : une ligne de plus.
// V.0.0.8.0 : + tuile « Alertes » (18 tuiles) : les 17 d'avant n'ont pas bougé ; références mises à jour.
// V.0.0.8.1 : hauteurs de « main » rendues à leur valeur d'avant la V.0.0.8.0 (la référence 8.0 avait enregistré la conversation coupée de moitié par la zone Alertes affichée à tort).
// V.0.0.8.5 : + tuile « Notes » en dernier (20 tuiles) : les 19 d'avant n'ont pas bougé ; seule la liste des tuiles est mise à jour.
// V.0.0.8.2 : + tuile « Offre autre ou piste » (19 tuiles) : les 18 d'avant n'ont pas bougé ; seule la liste des tuiles est mise à jour.
// V.0.0.7.8 : tuile « Candidatures » fusionnée dans « Offres » (17 tuiles), positions recalées. V.0.0.7.6 : + tuile « À valider » (18 tuiles) : les 17 d'avant n'ont pas bougé au pixel près ; références mises à jour.
const REF = {"tel_grille":{"tuiles":[[16,72,70,70],[94,72,70,70],[171,72,70,70],[249,72,70,70],[326,72,70,70],[16,150,70,70],[94,150,70,70],[171,150,70,70],[249,150,70,70],[326,150,70,70],[16,228,70,70],[94,228,70,70],[171,228,70,70],[249,228,70,70],[326,228,70,70],[16,305,70,70],[94,305,70,70],[171,305,70,70],[249,305,70,70],[326,305,70,70]],"plier":[183,387,46,20],"chercher":[368,383,28,28],"entete":[[224,10,40,40],[268,10,40,40],[312,10,40,40],[356,10,40,40]],"main":[0,419,412,432]},"tel_replie":{"tuiles":[[16,64,33,33],[55,64,33,33],[93,64,33,33],[132,64,33,33],[170,64,33,33],[209,64,33,33],[248,64,33,33],[286,64,33,33],[325,64,33,33],[363,64,33,33],[16,103,33,33],[55,103,33,33],[93,103,33,33],[132,103,33,33],[170,103,33,33],[209,103,33,33],[248,103,33,33],[286,103,33,33],[325,103,33,33],[363,103,33,33]],"plier":[183,142,46,20],"chercher":[368,138,28,28],"entete":[[224,10,40,40],[268,10,40,40],[312,10,40,40],[356,10,40,40]],"main":[0,174,412,677]},"petit_grille":{"tuiles":[[16,58,61,54],[83,58,61,54],[150,58,61,54],[216,58,61,54],[283,58,61,54],[16,118,61,54],[83,118,61,54],[150,118,61,54],[216,118,61,54],[283,118,61,54],[16,178,61,54],[83,178,61,54],[150,178,61,54],[216,178,61,54],[283,178,61,54],[16,238,61,54],[83,238,61,54],[150,238,61,54],[216,238,61,54],[283,238,61,54]],"plier":[157,296,46,20],"chercher":[316,292,28,28],"entete":[[172,6,40,40],[216,6,40,40],[260,6,40,40],[304,6,40,40]],"main":[0,328,360,251]},"petit_replie":{"tuiles":[[16,58,27,27],[49,58,27,27],[83,58,27,27],[116,58,27,27],[150,58,27,27],[183,58,27,27],[216,58,27,27],[250,58,27,27],[283,58,27,27],[317,58,27,27],[16,92,27,27],[49,92,27,27],[83,92,27,27],[116,92,27,27],[150,92,27,27],[183,92,27,27],[216,92,27,27],[250,92,27,27],[283,92,27,27],[317,92,27,27]],"plier":[157,125,46,20],"chercher":[316,121,28,28],"entete":[[172,6,40,40],[216,6,40,40],[260,6,40,40],[304,6,40,40]],"main":[0,157,360,423]},"ordi_grille":{"tuiles":[[144,138,240,40],[144,182,240,40],[144,226,240,40],[144,270,240,40],[144,314,240,40],[144,358,240,40],[144,402,240,40],[144,446,240,40],[144,490,240,40],[144,534,240,40],[144,578,240,40],[144,622,240,40],[144,666,240,40],[144,710,240,40],[144,754,240,40],[144,798,240,40],[144,842,240,40],[144,886,240,40],[144,930,240,40],[144,974,240,40]],"plier":[0,0,0,0],"chercher":[144,86,240,40],"entete":[[952,24,40,40],[1000,24,40,40],[1048,24,40,40],[1096,24,40,40]],"main":[409,85,718,619]}};

// Dessin VISIBLE de chaque élément : la boîte, moins ce que la cible tactile ajoute autour (::before tracé à l'intérieur,
// ou marge intérieure) — depuis la V.0.0.33, ronds, ⌄ et loupe sont des boîtes de 44 px dont le dessin n'a pas bougé.
const mesurer = page => page.evaluate(() => {
  const r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const vis = e => { const b = e.getBoundingClientRect(), p = getComputedStyle(e, '::before'), c = getComputedStyle(e);
    const [t, d, bo, g] = p.content !== 'none' && p.position === 'absolute' ? [p.top, p.right, p.bottom, p.left].map(parseFloat)
      : [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(parseFloat);
    return [Math.round(b.x + g), Math.round(b.y + t), Math.round(b.width - g - d), Math.round(b.height - t - bo)]; };
  const ent = [...document.querySelectorAll('header > button')].filter(b => b.offsetParent);
  const tel = !matchMedia('(min-width: 900px) and (pointer: fine)').matches;
  return { tuiles: [...document.querySelectorAll('#fils button')].map(r), plier: tel ? vis(document.getElementById('plier')) : r(document.getElementById('plier')),
    chercher: tel ? vis(document.getElementById('chercher')) : r(document.getElementById('chercher')),
    entete: ent.map(tel ? vis : r), main: r(document.querySelector('main')),
    boites: tel ? ent.concat([document.getElementById('plier'), document.getElementById('chercher')]).map(e => r(e).slice(2)) : [] };
});
// Zone sensible réelle (elementFromPoint) : largeur et hauteur de la zone qui atteint l'élément, en passant par son centre.
const zones = page => page.evaluate(() => {
  const z = e => { const b = e.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    const touche = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };
    let w = 0, h = 0; for (let x = b.left - 40; x <= b.right + 40; x++) if (touche(x, cy)) w++; for (let y = b.top - 40; y <= b.bottom + 40; y++) if (touche(cx, y)) h++;
    return [e.id || e.className, w, h]; };
  const cibles = [...document.querySelectorAll('header > button')].filter(b => b.offsetParent).concat([document.getElementById('plier'), document.getElementById('chercher')]);
  // chaque tuile reste entièrement à elle : le bord de chaque côté et son centre la touchent
  const tuilesVolees = [...document.querySelectorAll('#fils button')].filter(e => { const b = e.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;   // milieux des bords (1 px à l'intérieur ; les coins sont arrondis) et centre
    return [[cx, b.top + 1], [cx, b.bottom - 1], [b.left + 1, cy], [b.right - 1, cy], [cx, cy]]
      .some(([x, y]) => { const t = document.elementFromPoint(x, y); return !t || !(t === e || e.contains(t)); }); }).length;
  return { cibles: cibles.map(z), tuilesVolees };
});

export const lien = (a, c) => '#connexion=' + Buffer.from(JSON.stringify({ a, c })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const tests = [
  { nom: 'App téléphone : tuiles exactement comme avant (412×915 et 360×640, grille et repliée), zones tactiles ≥ 44 px', profils: ['tel'], f: async ({ nav, st, verif }) => {
    for (const [nom, vp] of [['tel', { width: 412, height: 915 }], ['petit', { width: 360, height: 640 }]]) for (const plie of [false, true]) {
      const A = await ouvrir(nav, st, { ...TEL, viewport: vp }, null, { chemin: '?demo', init: { grille2: !plie } });
      const cle = nom + (plie ? '_replie' : '_grille'), m = await mesurer(A.page);
      
      const { entete, boites, ...reste } = m, { entete: entRef, ...resteRef } = REF[cle];
      verif(boites.length === 6 && boites.every(([w, h]) => w >= 44 && h >= 44), cle + ' : ronds de l\'en-tête, ⌄ et loupe sont des cibles de 44 px au moins (boîte de l\'élément)', boites);
      verif(JSON.stringify(reste) === JSON.stringify(resteRef), cle + ' : tuiles, ⌄, loupe et conversation identiques à la V.0.0.28', m);
      // en-tête : mêmes ronds de 40 px, calés à droite comme avant ; écart porté de 3 à 4 px pour 44 px de zone chacun
      // V.0.0.7.5 : + tuiles Investissement et Suivi des cours (les 15 d'avant inchangées au pixel près ; références mises à jour)
      // V.0.0.7.2 : Cours, Veille, Offres sont des tuiles de la grille (après Coach) ; l'en-tête reprend ses 4 ronds d'origine
      verif(entete.length === 4 && entete.every((e, i) => e[1] === entRef[i][1] && e[2] === 40 && e[3] === 40) && entete[3][0] === entRef[3][0]
        && entete.slice(1).every((e, i) => e[0] - entete[i][0] === 44), cle + ' : en-tête calé à droite, 4 ronds de 40 px tous les 44 px', entete);
      verif(m.tuiles.length === 20, cle + ' : 20 tuiles, Cours, Veille, Offres, Offre autre ou piste, À valider, Investissement, Suivi des cours, Alertes et Notes à la suite de Coach', m.tuiles.length);
      const z = await zones(A.page);
      verif(z.cibles.every(([, w, h]) => w >= 44 && h >= 44), cle + ' : en-tête, ⌄ et loupe ont une zone tactile de 44 px au moins', z.cibles);
      verif(z.tuilesVolees === 0, cle + ' : aucune tuile n\'a perdu de surface tactile', z.tuilesVolees);
      await A.ctx.close();
    }
  } },
  { nom: 'App ordinateur : colonne des fils inchangée (1280 px, souris)', profils: ['ordi'], f: async ({ nav, st, verif }) => {
    const A = await ouvrir(nav, st, ORDI, null, { chemin: '?demo' });
    const m = await mesurer(A.page);
    const { boites, ...mm } = m;
    verif(JSON.stringify(mm) === JSON.stringify(REF.ordi_grille), 'disposition identique à la V.0.0.28', mm);
    const z = await zones(A.page);
    verif(z.cibles.filter(c => c[0] !== 'plier').every(([, w, h]) => w >= 24 && h >= 24), 'cibles de 24 px au moins à la souris', z.cibles);
    await A.ctx.close();
  } },
  { nom: 'Tablette 1024×768 et téléphone en paysage 915×412, tactiles : app téléphone (pas de mélange avec l\'ordinateur)', profils: ['tel'], f: async ({ nav, st, verif }) => {
    for (const vp of [{ width: 1024, height: 768 }, { width: 915, height: 412 }]) {
      const A = await ouvrir(nav, st, { ...TEL, viewport: vp }, null, { chemin: '?demo' });
      const d = await A.page.evaluate(() => ({ colonnes: getComputedStyle(document.getElementById('fils')).gridTemplateColumns.split(' ').length,
        barre: Math.round(document.getElementById('barre-fils').getBoundingClientRect().width), plier: !!document.getElementById('plier').offsetParent,
        ordi: matchMedia('(min-width: 900px) and (pointer: fine)').matches, deborde: document.documentElement.scrollWidth > innerWidth,
        nomCoupe: [...document.querySelectorAll('#fils .nom')].some(n => n.offsetParent && n.scrollWidth > n.clientWidth + 1) }));
      const z = await zones(A.page);
      verif(z.cibles.every(([, w, h]) => w >= 44 && h >= 44) && z.tuilesVolees === 0, vp.width + '×' + vp.height + ' : zones tactiles de 44 px, tuiles intactes', z);
      verif(!d.ordi && d.colonnes === 5 && d.plier && d.barre > 300 && !d.deborde && !d.nomCoupe, vp.width + '×' + vp.height + ' : grille de 5 tuiles du téléphone, ⌄ visible, rien de coupé', d);
      await A.ctx.close();
    }
  } },
  { nom: 'Lien #connexion= : jamais de remplacement silencieux ; un autre serveur est refusé d\'office', f: async ({ nav, st, profil, verif }) => {
    const S = fauxServeur();
    // 1. appareil déjà connecté, lien vers un autre serveur : refus par défaut, aucun moyen de l'accepter
    let A = await ouvrir(nav, st, profil, S, { chemin: lien('https://pirate.exemple.cloud/webhook/life', 'cle-piege-123456') });
    const d = await A.page.evaluate(() => ({ ouvert: document.getElementById('dlg-connexion').open, titre: document.getElementById('cx-titre').textContent,
      ok: !document.getElementById('cx-ok').hidden, focus: document.activeElement.id }));
    verif(d.ouvert && d.titre === 'Lien refusé' && !d.ok && d.focus === 'cx-non', 'boîte « Lien refusé », sans bouton pour accepter', d);
    verif((await A.page.textContent('#cx-hote')) === 'pirate.exemple.cloud', 'elle affiche le nom d\'hôte du lien', await A.page.textContent('#cx-hote'));
    verif(/relié au serveur « essai\.exemple\.cloud »/.test(await A.page.textContent('#cx-avert')), 'elle dit à quel serveur l\'appareil reste relié');
    await A.page.evaluate(() => document.getElementById('cx-ok').click());   // même forcé, le bouton caché ne fait rien
    verif((await ls(A.page, 'adresse')).includes('essai.exemple.cloud') && (await ls(A.page, 'cle')) === 'cle-de-test-123456', 'adresse et clé inchangées');
    verif(!(await A.page.evaluate(() => location.hash)), 'le lien est effacé de la barre d\'adresse');
    await A.ctx.close();
    // 2. même serveur, nouvelle clé : un toucher, « Refuser » par défaut
    A = await ouvrir(nav, st, profil, S, { chemin: lien('https://essai.exemple.cloud/webhook/life', 'cle-renouvelee-123456') });
    verif(await A.page.evaluate(() => !document.getElementById('cx-ok').disabled && document.activeElement.id === 'cx-ok'), 'même serveur : un seul bouton « Connecter », actif tout de suite');
    verif((await ls(A.page, 'cle')) === 'cle-de-test-123456', 'rien de changé avant le toucher');
    await A.page.evaluate(() => document.getElementById('cx-ok').click());
    verif((await ls(A.page, 'cle')) === 'cle-renouvelee-123456' && !(await ls(A.page, 'adresseDuLien')), 'clé mise à jour après confirmation');
    await A.ctx.close();
    // 3. appareil neuf : confirmation, nom du serveur affiché en gros, rien à taper, pas de boîte des réglages par-dessus
    A = await ouvrir(nav, st, profil, S, { sansConnexion: true, chemin: lien('https://nouveau.exemple.cloud/webhook/life', 'cle-nouvelle-123456') });
    const e = await A.page.evaluate(() => ({ cx: document.getElementById('dlg-connexion').open, reglages: document.getElementById('dlg').open, actif: !document.getElementById('cx-ok').disabled, saisie: !!document.getElementById('cx-saisie') }));
    verif(e.cx && !e.reglages && e.actif && !e.saisie, 'appareil neuf : « Connecter » actif tout de suite, rien à taper, sans autre boîte', e);
    verif((await ls(A.page, 'adresse')) === null, 'rien d\'enregistré avant confirmation');
    // appareil neuf : la règle de sécurité du lancement n'autorise aucun serveur ; l'app enregistre et se relance (V.0.0.3.9)
    await Promise.all([A.page.waitForNavigation(), A.page.evaluate(() => document.getElementById('cx-ok').click())]); await pause(400);
    verif((await ls(A.page, 'adresse')) === 'https://nouveau.exemple.cloud/webhook/life' && (await ls(A.page, 'adresseDuLien')) === true, 'un toucher : connecté, adresse marquée « venue d\'un lien »');
    verif(await A.page.evaluate(() => [...document.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')].some(m => m.content === "connect-src 'self' https://nouveau.exemple.cloud")), 'après la relance : la règle de sécurité nomme le nouveau serveur exact');
    await A.ctx.close();
  } },
  { nom: 'Sécurité : CSP sans « unsafe-inline », aucun script ni style dans la page, aucune violation', f: async ({ nav, st, profil, verif }) => {
    const S = fauxServeur(); const A = await ouvrir(nav, st, profil, S);
    const d = await A.page.evaluate(() => ({ csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]').content,
      inline: [...document.scripts].filter(s => !s.src).length, styles: document.querySelectorAll('style').length, attrs: document.querySelectorAll('[style]').length,
      evts: [...document.querySelectorAll('*')].filter(e => [...e.attributes].some(a => /^on/.test(a.name))).length }));
    verif(!/unsafe-inline/.test(d.csp) && /script-src 'self';/.test(d.csp) && /style-src 'self';/.test(d.csp), 'CSP stricte (script-src et style-src \'self\')', d.csp);
    verif(/connect-src 'self' https:\/\/\*\.cloud https:\/\/cocon\.metamorphose-architecture\.fr;/.test(d.csp) && /img-src 'self' data:;/.test(d.csp) && !/blob:/.test(d.csp), 'connexions et images : seulement ce qui sert', d.csp);
    verif(d.inline === 0 && d.styles === 0 && d.evts === 0, 'aucun script, style ou gestionnaire en ligne', d);
    await A.page.evaluate(() => { document.getElementById('plus').click(); document.getElementById('reglages').click(); });
    const qrOk = await A.page.evaluate(async () => { await chargerQr(); const q = qrcode(0, 'M'); q.addData('essai'); q.make(); const i = new Image(); i.src = q.createDataURL(6, 2); await i.decode(); return i.naturalWidth > 0; });
    verif(qrOk, 'le code QR (image data:) s\'affiche sous la CSP');
    verif(A.csp.length === 0 && A.erreurs.length === 0, 'aucune violation de CSP ni erreur', A.csp.concat(A.erreurs));
    await A.ctx.close();
  } }
];
