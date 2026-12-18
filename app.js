// LIFE — le script de l'app (sorti de index.html le 13/10 : la règle de sécurité CSP n'accepte plus aucun script en ligne).
// Contrat avec le serveur, version 2 : un identifiant client (cid) par message (jamais traité deux fois), un curseur donné
// par le serveur (pagination, suppressions propagées), « version » et « fils » dans chaque réponse. Sans « version »
// (ancien serveur), l'app garde un mode compatible. Tests : tests/lancer.mjs (app téléphone et app ordinateur).
/* l'adresse du serveur n'est pas dans ce code public : elle est collée dans les Réglages, avec la clé, et reste sur l'appareil */
function adresse() { try { const v = JSON.parse(localStorage.getItem('life.adresse') || '""'); return /^https:\/\/[^\s]+$/.test(v) ? v : ''; } catch (e) { return ''; } }
// ---------- Sécurité (audit expert de sécurité du 13/10) ----------
// 1. Jamais dans le cadre d'un autre site (LO2) : seule Ma carte de vie (même site) peut montrer LIFE dans un cadre.
const DANS_CARTE = (() => { try { return window.top !== window && window.parent.location.pathname.indexOf('/carte-de-vie') === 0; } catch (e) { return false; } })();
if (window.top !== window && !DANS_CARTE) { document.body.textContent = 'LIFE ne s\'ouvre pas dans le cadre d\'un autre site.'; throw new Error('cadre refusé'); }
// 2. Seconde règle de sécurité (CSP), TOUJOURS posée au lancement, avant tout appel réseau (LC2 ; audit de sécurité du
//    13/10, R6). Les deux règles se cumulent : une connexion doit passer celle de la page ET celle-ci.
//    - appareil relié : seulement le serveur EXACT enregistré ici (même un autre serveur du même domaine est bloqué) ;
//    - appareil neuf : 'self' seulement, aucun serveur extérieur (avant le 13/10 : tout « *.cloud »).
//    La règle de la page (index.html) ne nomme jamais le serveur (dépôt public). Changer d'adresse, ou relier un appareil
//    neuf, recharge l'app : la nouvelle règle suit.
const HOTE_CSP = (() => { try { const h = new URL(adresse()).host; return /^[a-z0-9.-]+(:\d+)?$/i.test(h) ? h : ''; } catch (e) { return ''; } })();
{ const m = document.createElement('meta'); m.httpEquiv = 'Content-Security-Policy';
  m.content = "connect-src 'self'" + (HOTE_CSP ? ' https://' + HOTE_CSP : ''); document.head.appendChild(m); }
// 3. Trusted Types (CSP : require-trusted-types-for 'script') : le HTML n'entre dans la page que par cette politique, qui
//    refuse tout script, cadre ou attribut d'événement ; seuls qr.js et le service worker (sw.js) peuvent être chargés.
const POLITIQUE = (() => {
  const regle = { createHTML: x => { if (/<(script|iframe|object|embed|link|meta|base)\b|\son[a-z]+\s*=|javascript:/i.test(x)) throw new TypeError('HTML refusé'); return x; },
                  createScriptURL: u => { if (u !== 'qr.js' && u !== 'sw.js') throw new TypeError('script refusé'); return u; } };
  try { return window.trustedTypes && window.trustedTypes.createPolicy ? window.trustedTypes.createPolicy('life', regle) : regle; } catch (e) { return regle; }
})();
const html = (el, x) => { el.innerHTML = POLITIQUE.createHTML(x); };
// Fils qui n'ont pas de tuile (14/10) : on y entre depuis Ma carte de vie (Omni) ou le menu ••• ; un bandeau en haut le dit.
// « futur » : conversation avec soi-même dans 5 ans (LIFE répond à la première personne, à partir d'Omniscient).
const FILS_CACHES = [['futur', 'Moi dans 5 ans']];
const FILS = [['general', 'Général'], ['travail', 'Travail'], ['metier', 'Métier'], ['metamorphose', 'Projet'], ['patrimoine', 'Patrimoine'],
  ['quotidien', 'Quotidien'], ['voyage', 'Voyage'], ['experts', 'Experts'], ['comite', 'Comité'], ['brainstorm', 'Brainstorming'], ['coach', 'Coach']];
// Cinq tuiles qui ouvrent une vue à part (pas une conversation), à la suite de Coach : [id, nom complet (étiquette), nom de la tuile].
// Elles ne sont pas dans FILS : pas de balayage entre fils, pas de compte de non-lus, pas de fil enregistré.
const TUILES_VUES = [['cours', 'Cours', 'Cours'], ['veille', 'Veille finance', 'Veille'], ['offres', 'Offres (toutes provenances)', 'Offres'], ['pistes', 'Offre autre ou piste', 'Autre ou piste'], ['valider', 'À valider (propositions de la carte de vie, viager, side business)', 'À valider'], ['notes', 'Notes', 'Notes']];
// Deux tuiles qui affichent un onglet du tableur dans LIFE (V.0.0.7.6) : [vue, id de la tuile, nom complet, nom de la tuile, onglet demandé au serveur].
// V.0.0.9.0 : une seule tuile « Marchés » (vue + trois onglets) remplace les trois tuiles ; les clés invest / suivi / alertes restent celles des données.
const TUILES_TABLEUR = [['invest', 'onglet-invest', 'Classement', 'Classement', 'classement'], ['suivi', 'onglet-suivi', 'Cours', 'Cours', 'suivi'],
  ['alertes', 'onglet-alertes', 'Alertes', 'Alertes', 'alertes']];
// Icônes au trait (couleur du texte), une par fil.
const ICONES = {
  general: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
  travail: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18"/>',
  metier: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  metamorphose: '<path d="M12 21v-9"/><path d="M12 12c0-4 2.5-7 7-7 0 4.5-3 7-7 7z"/><path d="M12 15c0-3-2-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5z"/>',
  patrimoine: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  quotidien: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3"/>',
  voyage: '<path d="M10.5 13.5L3 11l1.5-1.5 8 1 4-4c1-1 3-1.5 3.5-1s0 2.5-1 3.5l-4 4 1 8L14.5 22 12 14.5l-3 3V20l-1.5 1.5-1-3-3-1L6 16h2.5z"/>',
  experts: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5M22 9v6"/>',
  comite: '<path d="M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M2 10l10-6 10 6z"/>',
  brainstorm: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  coach: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  cours: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5C4.7 19 4 18.3 4 17.5zM20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5-.7 1.5-1.5z"/>',
  notes: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V7.5h4M9 12h6M9 15.5h6"/>',
  veille: '<path d="M4 19V5M4 19h16"/><path d="M8 15l3-4 3 2 5-6"/>',
  pistes: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2M8.5 11h5M11 8.5v5"/>',
  offres: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>',
  invest: '<path d="M12 3v9h9"/><path d="M20.5 15A9 9 0 1 1 9 3.5"/>',
  suivi: '<path d="M4 20h16"/><path d="M7 16V9M7 9v-2M12 15V6M17 17v-6"/><rect x="5.5" y="9" width="3" height="5"/><rect x="10.5" y="7" width="3" height="6"/><rect x="15.5" y="11" width="3" height="4"/>',
  alertes: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  marches: '<path d="M4 20h16"/><path d="M5 15l4-4 3 3 6-7"/><path d="M15 7h3v3"/>',
  valider: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
};
const svg = id => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONES[id] + '</svg>';
const $ = id => document.getElementById(id);
// Brief et Maintenance : des vues à part ; quand l'une est ouverte, aucun fil n'est marqué actif.
const VUES = ['brief', 'maintenance', 'cours', 'veille', 'offres', 'pistes', 'marches', 'valider', 'notes'];
const enVueAPart = () => VUES.some(v => document.body.classList.contains(v));
function majVues() {
  $('brief').setAttribute('aria-pressed', String(document.body.classList.contains('brief')));
  $('maintenance').setAttribute('aria-pressed', String(document.body.classList.contains('maintenance')));
  TUILES_VUES.forEach(([id]) => { const b = $(id); if (b) b.setAttribute('aria-pressed', String(document.body.classList.contains(id))); });
  { const b = $('tuile-marches'); if (b) b.setAttribute('aria-pressed', String(document.body.classList.contains('marches'))); }
}
function vue(nom) {   // 'brief', 'maintenance', ou null pour revenir à la conversation
  if (selection) sortirSelection();
  const avant = VUES.find(v => document.body.classList.contains(v)) || null;
  const focusDedans = avant && $('vue-' + avant).contains(document.activeElement);
  VUES.forEach(v => document.body.classList.toggle(v, nom === v));
  majVues(); afficher();
  if (nom === 'cours') coursOuvrir();
  if (nom === 'veille') veilleOuvrir();
  if (nom === 'offres') offpOuvrir();
  if (nom === 'pistes') pisOuvrir();
  if (nom === 'marches') tbOuvrir();
  if (nom === 'valider') avOuvrir();
  if (nom === 'notes') notesOuvrir();
  if (nom) { const r = $('vue-' + nom).querySelector('.retour'); if (r) r.focus({ preventScroll: true }); }
  else if (focusDedans) { const bt = $(avant) || $('tuile-' + avant); if (bt) bt.focus({ preventScroll: true }); }   // le focus revient au bouton qui avait ouvert la vue
}
// Boîtes de dialogue : le focus revient, à la fermeture, à ce qui les avait ouvertes (audit expert accessibilité LO2) ;
// si c'était une entrée du menu « Plus » (refermé entre-temps), au bouton « Plus ».
function ouvrirDialogue(d) {
  if (d.open) return;
  const o = document.activeElement; d._ouvreur = o && o !== document.body ? o : null;
  d.showModal();
}
['dlg', 'dlg-effacer', 'dlg-connexion'].forEach(id => $(id).addEventListener('close', () => {
  const o = $(id)._ouvreur; $(id)._ouvreur = null;
  if (document.querySelector('dialog[open]')) return;
  const cible = o && o.isConnected && o.offsetParent ? o : (o && o.closest && o.closest('#menu') ? $('plus') : null);
  if (cible) cible.focus({ preventScroll: true });
}));
function boutonRetour() {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'retour';
  html(b, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg><span>Conversation</span>');
  b.onclick = () => vue(null); return b;
}
const DEMO = location.search.includes('demo');
// Stockage de l'appareil (partagé avec les autres apps du même site) : une écriture ratée (stockage plein) est signalée,
// jamais ignorée en silence. ecrire() rend false en cas d'échec.
let alerteStockage = 0, dernierEchec = null;
// Copie protégée : on demande au navigateur de ne pas effacer LIFE de lui-même quand l'appareil manque de place
// (navigator.storage.persist, audit expert X2). Demandé une fois connectée, puis au plus une fois par semaine si refusé.
let persistant = null;
async function demanderPersistance() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return;
    if (await navigator.storage.persisted()) { persistant = true; return; }
    if (Date.now() - store.lire('persistDemande', 0) < 7 * 864e5) { persistant = false; return; }
    store.ecrire('persistDemande', Date.now());
    persistant = await navigator.storage.persist();
  } catch (e) { persistant = false; }
}
function placeLife() {   // caractères gardés par LIFE dans le stockage de l'appareil
  let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('life.')) n += k.length + (localStorage.getItem(k) || '').length; } } catch (e) { /* */ }
  return n;
}
function decrireAppareil() {
  const ko = Math.round(placeLife() * 2 / 1024);   // 2 octets par caractère
  let t = 'LIFE garde ' + ko + ' Ko sur cet appareil (plafond : environ 1 Mo, le reste du stockage est pour Ma carte de vie). '
    + 'Copie protégée contre l\'effacement automatique : ' + (persistant === true ? 'oui.' : persistant === false ? 'non (le navigateur décide ; installer LIFE aide).' : 'inconnu.');
  if (dernierEchec) t += ' Dernier enregistrement raté à ' + new Date(dernierEchec.t).toTimeString().slice(0, 5) + ' : ' + dernierEchec.quoi + '.';
  $('stockage').textContent = t;
}
const store = {
  lire(k, d) { try { const v = localStorage.getItem('life.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  ecrire(k, v, silence) {
    try { localStorage.setItem('life.' + k, JSON.stringify(v)); return true; }
    catch (e) { if (!silence) stockagePlein(k === 'messages' ? 'les derniers messages ne sont pas gardés hors ligne sur cet appareil' : 'un réglage n\'a pas pu être enregistré'); return false; }
  },
  effacer(k) { try { localStorage.removeItem('life.' + k); } catch (e) { /* stockage indisponible */ } }
};
function stockagePlein(quoi) {
  dernierEchec = { t: Date.now(), quoi };   // gardé pour Réglages → « Cet appareil »
  if (Date.now() - alerteStockage < 60e3) return;   // une fois par minute au plus
  alerteStockage = Date.now();
  setTimeout(() => erreur('Stockage de l\'appareil plein : ' + quoi + '.', null, 10000), 0);
}
// PLACE PRISE PAR LIFE sur l'appareil (audit expert fiabilité CC-6 / LC-6) : le stockage du navigateur est commun à
// LIFE et à Ma carte de vie (même site, environ 5 millions de caractères en tout). LIFE se borne pour ne jamais priver la
// carte de place :
//   messages : 300 au plus par fil, 150 000 caractères au plus par fil, 500 000 caractères en tout (≈ 1 Mo, soit
//   environ 10 % du quota) ; les 5 derniers messages de chaque fil sont toujours gardés (et les envois pas encore partis) ;
//   suppressions et retraits en attente : 1 500 identifiants chacun au plus ; réglages : quelques centaines d'octets.
// Le serveur garde tout : ce qui sort de l'appareil n'est jamais perdu. Réglages → « Cet appareil » montre la place prise.
const PAR_FIL = 300, PAR_FIL_SERRE = 80, CAR_FIL = 150000, CAR_TOTAL = 500000, MIN_PAR_FIL = 5, MAX_IDS = 1500;
const poids = m => String(m.texte || '').length + 120;   // texte, plus identifiant, heure et champs
function borner(l, max) {
  const n = {}, c = {}, ferme = {}, r = []; let total = 0, plein = false;
  for (let i = l.length - 1; i >= 0; i--) {
    const m = l[i], f = m.fil || 'general', t = poids(m); n[f] = (n[f] || 0) + 1;
    if (!(m.temp || m.echec || n[f] <= MIN_PAR_FIL)) {
      if (ferme[f] || plein) continue;
      if (n[f] > max || (c[f] || 0) + t > CAR_FIL) { ferme[f] = true; continue; }   // le reste de ce fil, plus ancien, reste au serveur
      if (total + t > CAR_TOTAL) { plein = true; continue; }
    }
    r.push(m); c[f] = (c[f] || 0) + t; total += t;
  }
  return r.reverse();
}
function garderMessages() {   // stockage plein : on garde moins d'historique hors ligne (le serveur a tout), et on le dit
  if (DEMO) return true;
  if (store.ecrire('messages', messages, true)) return true;
  const ok = store.ecrire('messages', borner(messages, PAR_FIL_SERRE), true);
  stockagePlein(ok ? 'seuls les ' + PAR_FIL_SERRE + ' derniers messages de chaque fil restent lisibles hors ligne' : 'les derniers messages ne sont pas gardés hors ligne sur cet appareil');
  return ok;
}
let fil = store.lire('fil', 'general');
let messages = borner(store.lire('messages', []), PAR_FIL);   // copie locale : l'app s'ouvre tout de suite, même hors ligne
// Un envoi interrompu (app fermée pendant l'attente) : la bulle revient en « Non envoyé · Réessayer », jamais perdue.
messages.forEach(m => { if (m.temp) { m.temp = false; m.echec = true; } });
let vus = store.lire('vus', {});              // fil → horodatage du dernier message lu
// Nouveaux messages d'un fil : ceux de LIFE ou du système arrivés après la dernière visite du fil.
function marquerLu(id) {
  for (let i = messages.length - 1; i >= 0; i--) if ((messages[i].fil || 'general') === id) {
    if (vus[id] !== messages[i].t) { vus[id] = messages[i].t; store.ecrire('vus', vus); }
    return;
  }
}
let pastille = -1;
function pastilleAppli(c) {   // le petit numéro sur l'icône de l'app (Android, app installée) ; c : non-lus par fil
  const total = FILS.reduce((n, [id]) => n + (id === fil && document.visibilityState === 'visible' ? 0 : (c[id] || 0)), 0);
  if (total === pastille) return; pastille = total;
  try { if (navigator.setAppBadge) total ? navigator.setAppBadge(total) : navigator.clearAppBadge(); } catch (e) { /* non pris en charge */ }
}

// Message d'état : bandeau au-dessus de la saisie, lu par les lecteurs d'écran (role="status"), qui s'efface seul.
// action = [libellé, fonction] : un bouton dans le bandeau (« Annuler », « Réessayer »).
// Erreur (erreur()) : affichée au moins 8 s (audit UX du 13/10). Tant que le doigt, la souris ou le focus est sur le bandeau,
// il ne s'efface pas (sauf « Annuler » d'une suppression, qui suit son propre délai).
let minuterieBandeau = null, dureeBandeau = 4000;
function bandeau(texte, action, duree, important) {   // important : une actualisation réussie ne l'efface pas
  const z = $('bandeau'); clearTimeout(minuterieBandeau); z.textContent = ''; z.dataset.important = important ? '1' : '';
  if (!texte) { z.hidden = true; return; }
  const s = document.createElement('span'); s.textContent = texte; z.appendChild(s);
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action[0];
    b.onclick = e => { e.stopPropagation(); clearTimeout(minuterieBandeau); z.hidden = true; action[1](); }; z.appendChild(b); }
  z.hidden = false; dureeBandeau = duree || 4000;
  minuterieBandeau = setTimeout(() => { z.hidden = true; }, dureeBandeau);
}
const erreur = (texte, action, duree) => bandeau(texte, action, Math.max(duree || 0, 8000), true);
(() => { const z = $('bandeau');
  const tenir = () => { if (!annulable) clearTimeout(minuterieBandeau); };
  const relacher = () => { if (annulable || z.hidden || z.matches(':hover') || z.contains(document.activeElement)) return;
    clearTimeout(minuterieBandeau); minuterieBandeau = setTimeout(() => { z.hidden = true; }, Math.max(3000, dureeBandeau / 2)); };
  z.addEventListener('pointerenter', tenir); z.addEventListener('focusin', tenir);
  z.addEventListener('pointerleave', relacher); z.addEventListener('focusout', () => setTimeout(relacher, 0)); })();
function etat(t) { const z = $('bandeau'); if (t) bandeau(t); else if (!z.querySelector('button') && !(z.dataset.important && !z.hidden)) bandeau(''); }   // sans texte : efface, sauf un « Annuler » en cours
// T2 : appareil « délié » = adresse ou clé absente, ou clé refusée par le serveur (drapeau life.cleRefusee, posé par appel()).
// Après un nettoyage complet du navigateur, tout est effacé, drapeau compris : l'appareil ressemble à un appareil neuf
// (« Bienvenue »), dont la page donne les mêmes gestes. Un seul parcours : Réglages → Connexion → Connecter un autre appareil.
const appareilDelie = () => !(cle() && adresse()) || !!store.lire('cleRefusee', false);
const TEXTE_BIENVENUE = 'Ici, tu écris à ton système comme dans une messagerie. Le plus court pour la relier :';
const TEXTE_DELIE = 'LIFE ne retrouve plus la clé qui la relie à ton système (navigateur nettoyé, nouveau téléphone ou clé changée). Tes messages sont toujours sur le serveur et un message écrit ici reste gardé. Pour relier cet appareil de nouveau :';
let dernierAvertDelie = 0;
function avertirDelie() {   // bandeau qui reste, avec un bouton ; au plus une fois par minute (les relèves ne le répètent pas)
  if (Date.now() - dernierAvertDelie < 60e3) return; dernierAvertDelie = Date.now();
  erreur('Cet appareil n\'est plus connecté à LIFE : la clé n\'est plus acceptée. Rien n\'est perdu.', ['Relier', ouvrirReglages], 15000);
}
function ouvrirReglages() {
  decrireAppareil();
  // premier lancement (audit UX du 13/10) : une seule page, « Bienvenue », le chemin court d'abord (code montré par un appareil
  // déjà relié) ; la saisie à la main reste à un toucher (« Saisir l'adresse et la clé à la main »)
  // pre-mortem du 18/10 (T2) : un appareil qui a perdu sa clé, ou dont la clé est refusée, reçoit la même page que l'appareil neuf, mais le dit
  const premier = appareilDelie(), perdu = premier && (!!adresse() || store.lire('cleRefusee', false));
  $('accueil').hidden = !premier; $('dlg').classList.toggle('premier', premier);
  $('accueil-intro').textContent = perdu ? TEXTE_DELIE : TEXTE_BIENVENUE;
  $('dlg-titre').textContent = perdu ? 'Cet appareil n\'est plus relié' : premier ? 'Bienvenue dans LIFE' : 'Clé et connexion';
  montrerConnexion();
  ouvrirDialogue($('dlg'));
}
// Écran « Connexion » commun (connexion.js) : un code, un QR, un test. LIFE ne parle qu'au serveur : le test GitHub se fait dans Ma carte de vie.
function montrerConnexion() {
  Connexion.monter($('connexion-ecran'), { nomApp: 'LIFE', github: false, carteUrl: location.origin + '/carte-de-vie/',
    qr: async t => { await chargerQr(); const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createDataURL(6, 2); },
    apres: () => { store.effacer('cleRefusee'); setTimeout(() => location.reload(), 1500); } });   // la règle de sécurité de la page nomme le serveur au chargement : on recharge
}
// Clé du lien : sans clé enregistrée ici, LIFE reprend celle de Ma carte de vie (même site, même stockage).
// Clé du lien (celle des experts). Depuis la V.0.0.35, LIFE ne lit plus la clé de Ma carte de vie à chaque appel
// (audit de sécurité CC3) : un appareil déjà relié qui s'en servait la recopie une seule fois, puis plus jamais.
function cle() { return store.lire('cle', ''); }
(function recopierCleCarteUneFois() {
  if (store.lire('cle', '') || !adresse()) return;
  try { const c = (localStorage.getItem('carte-de-vie-lien') || '').trim(); if (c) store.ecrire('cle', c); } catch (e) { /* stockage indisponible */ }
})();
// Clé propre à LIFE (facultative, réglage séparé) : si elle existe, le serveur de LIFE la reçoit à la place de la clé du
// lien ; le circuit des experts (lien de l'app) garde la clé du lien. Sans elle : comportement d'avant.
function cleLife() { return store.lire('cleLife', '') || cle(); }
// L'adresse vient-elle d'un lien de connexion (et non d'une saisie dans les Réglages) ? Alors un refus de clé ne doit
// surtout pas inviter à coller la vraie clé : ce serveur n'est peut-être pas le bon.
const adresseDuLien = () => !!store.lire('adresseDuLien', false);

// Délai d'attente : 60 s (audit expert de fiabilité, LC-1 : 20 s coupait des réponses normales) ; 90 s pour les fils où
// l'IA réfléchit longtemps (Comité, Brainstorming, Experts).
const DELAI = 60e3, DELAI_LONG = 90e3, TEXTE_MAX = 2000;
// Après un délai dépassé, pendant GARDE_REESSAI (à compter du premier envoi), « Réessayer » commence par une relève :
// le serveur a peut-être déjà le message (version 3 : il l'écrit avant l'IA). Avec le serveur version 2, qui n'écrit
// qu'après l'IA, on ne renvoie pas tant que ce délai court : le message n'est jamais traité deux fois.
const GARDE_REESSAI = 150e3;
const delaiPour = f => ['comite', 'brainstorm', 'experts'].includes(f) ? DELAI_LONG : DELAI;
// Contrat avec le serveur : un serveur à jour annonce sa version et ses fils dans chaque réponse.
// Sans « version » (ancien serveur), l'app garde un mode compatible (filsForces, « depuis »).
let versionServeur = store.lire('versionServeur', 0);
const serveurAJour = () => versionServeur >= 2;
// Envois dont le serveur a la demande mais pas encore la réponse (version 3 : « en_cours », ou délai dépassé) :
// cid → { fil, t }. LIFE « écrit » dans ce fil, et l'app relit le fil quelques fois jusqu'à la réponse.
let enCours = store.lire('enCours', {});
let experts = store.lire('experts', []);   // identifiants des experts connus, donnés par le serveur (jamais dans ce code)
function noterExperts(j) { if (j && Array.isArray(j.experts)) { experts = j.experts.map(String).filter(x => /^[a-z0-9_]{2,40}$/.test(x)); store.ecrire('experts', experts); } }
function noterContrat(j) {
  if (!j || typeof j !== 'object' || Array.isArray(j)) return;
  const v = Number(j.version) || 0;
  if (v !== versionServeur) { versionServeur = v; store.ecrire('versionServeur', v); }
  if (serveurAJour() && Object.keys(filsForces).length) { filsForces = {}; store.effacer('filsForces'); }   // plus utile : purgée
  if (v && !!j.transfert !== store.lire('transfert', false)) store.ecrire('transfert', !!j.transfert);   // code à usage unique possible
  noterExperts(j);
  noterSujets(j);
  noterPistes(j);
}
// Clé propre à LIFE, bascule SANS COUPURE (audit de sécurité LC1) : tant que le serveur ne l'a jamais acceptée, un refus
// fait reprendre la clé du lien (serveur pas encore passé à sa propre clé). Dès qu'il l'a acceptée une fois, la clé du
// lien n'est plus jamais envoyée au serveur de LIFE (life.cleLifeServeur).
async function appel(corps, o = {}) {
  const propre = !o.url && store.lire('cleLife', ''), k = o.url ? cle() : (propre || cle());
  if (!k || !adresse()) { ouvrirReglages(); throw new Error('clé ou adresse manquante'); }
  const ac = new AbortController(), minuterie = setTimeout(() => ac.abort(), o.delai || DELAI);
  const poster = c => fetch(o.url || adresse(), { method: 'POST', headers: { 'content-type': 'application/json', 'x-cle-app': c },
                                                 body: JSON.stringify(corps), signal: ac.signal });
  try {
    let r;
    try {
      r = await poster(k);
      if (propre && (r.status === 403 || r.status === 401) && !store.lire('cleLifeServeur', false) && cle() && cle() !== propre) r = await poster(cle());
      else if (propre && r.ok && !store.lire('cleLifeServeur', false)) store.ecrire('cleLifeServeur', true);
    } catch (e) { if (ac.signal.aborted) throw new Error('délai dépassé'); throw e; }
    if (r.status === 403 || r.status === 401) { store.ecrire('cleRefusee', true); throw new Error('clé refusée'); }
    if (r.ok && store.lire('cleRefusee', false)) store.effacer('cleRefusee');   // le serveur accepte de nouveau la clé
    const j = await r.json().catch(() => ({}));
    if (ac.signal.aborted) throw new Error('délai dépassé');
    if (o.contrat !== false) noterContrat(j); else noterExperts(j);
    if (o.brut) return { r, j };
    if (!r.ok || j.ok === false) { const e = new Error(j.erreur || ('erreur ' + r.status)); e.reponse = j; e.statut = r.status; throw e; }
    return j;
  } finally { clearTimeout(minuterie); }
}
// V.0.0.9.2 : file d'attente locale des actions (Lu, Note, Écarter) : si le serveur est injoignable, l'action est gardée sur l'appareil et rejouée au retour du serveur.
// Un refus du serveur (réponse reçue) n'est jamais mis en file. « Vu » a sa propre file (tbAtt) ; l'indicateur compte les deux. Rien n'est envoyé ailleurs que vers le serveur de LIFE.
const FILE_MAX = 100;
const fileAtt = (() => { const d = store.lire('file_actions', []); return Array.isArray(d) ? d.filter(x => x && typeof x.id === 'string' && x.corps && typeof x.corps === 'object' && typeof x.corps.action === 'string').slice(0, FILE_MAX) : []; })();
const fileGarder = () => store.ecrire('file_actions', fileAtt, true);   // false si le stockage est plein
const refusDuServeur = e => !!(e && e.reponse && !(e.statut >= 500));   // une réponse 4xx ou « ok:false » est un refus ; une 5xx (proxy, serveur en panne) se retente
function fileAjouter(corps, nom) {
  if (fileAtt.length >= FILE_MAX || JSON.stringify(corps).length > 3000) return false;
  fileAtt.push({ id: nouvelId(), corps, nom: String(nom || '').slice(0, 60), t: Date.now() });
  if (!fileGarder()) { fileAtt.pop(); return false; }   // stockage plein : on ne promet pas une action qui disparaîtrait au rechargement
  majFileAtt(); recoPlanifier(); return true;
}
// idempotente = répéter l'action ne change rien (Lu, Écarter). Une Note n'est jamais gardée après un dépassement de délai : le serveur a peut-être déjà reçu la première (doublon).
async function appelFile(corps, nom, idempotente = true) {   // envoie ; serveur injoignable : garde l'action et rend { attente: true } ; refus du serveur : l'erreur remonte
  try { return await appel(corps, { contrat: false }); }
  catch (e) { if (refusDuServeur(e) || (!idempotente && /délai dépassé/.test(String(e && e.message))) || !fileAjouter(corps, nom)) throw e; return { attente: true }; }
}
let fileOccupe = false;
async function fileRejouer() {   // true : plus rien n'est bloqué par le réseau
  if (fileOccupe || appareilDelie()) return false; fileOccupe = true;   // sans clé ou clé refusée : on ne rouvre pas les Réglages à chaque essai, l'action reste en attente
  try {
    while (fileAtt.length) {
      try { await appel(fileAtt[0].corps, { contrat: false }); }
      catch (e) { if (!refusDuServeur(e)) return false; bandeau('Une action en attente a été refusée par le serveur : elle est abandonnée.', null, 6000); }
      fileAtt.shift(); fileGarder(); majFileAtt();
    }
    return true;
  } finally { fileOccupe = false; }
}
function majFileAtt() {   // indicateur « N actions en attente » en haut de la zone de travail (visible dans toutes les vues)
  const conv = $('conv'); if (!conv) return; let z = $('file-att');
  const n = fileAtt.length + tbAtt.length;
  if (!z) { z = document.createElement('div'); z.id = 'file-att'; z.setAttribute('role', 'status'); conv.insertBefore(z, conv.firstChild); }
  z.hidden = !n; z.textContent = n ? n + (n > 1 ? ' actions en attente' : ' action en attente') + ' : elles partiront au retour du serveur.' : '';
}
// Reconnexion automatique : délais croissants (5 s, 10 s, 20 s… jusqu'à 5 min), remise à zéro dès qu'une lecture ou un envoi réussit.
const rcx = { n: 0, t: null };
function recoPlanifier() { if (rcx.t || rcx.n > 12) return; const d = Math.min(store.lire('recoBase', 5000) * 2 ** rcx.n, 300000); rcx.n++; rcx.t = setTimeout(recoEssayer, d); }
async function recoEssayer() {
  clearTimeout(rcx.t); rcx.t = null;
  await fileRejouer(); await tbEnvoyerVues();
  const e = document.body.classList.contains('marches') && tb[tbOnglet];
  if (e && e.etat === 'hors' && !e.charge) await tbCharger(tbOnglet);
  if (fileAtt.length || tbAtt.length || (e && e.etat === 'hors')) recoPlanifier(); else rcx.n = 0;
}
const recoRelancer = () => { if (fileAtt.length || tbAtt.length || rcx.t) { rcx.n = 0; recoEssayer(); } };
window.addEventListener('online', recoRelancer);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') recoRelancer(); });
const nouvelId = () => { let x = ''; const c = 'abcdefghijklmnopqrstuvwxyz0123456789';
  try { crypto.getRandomValues(new Uint8Array(14)).forEach(v => { x += c[v % 36]; }); } catch (e) { while (x.length < 14) x += c[Math.floor(Math.random() * 36)]; }
  return x; };
const duServeur = m => m && !m.local && !m.temp && !m.echec && !/^(tmp|loc)-/.test(m.id || '');
const cidDe = id => (/^L-([a-z0-9]{6,32})-[ab]$/i.exec(id || '') || [])[1] || '';

// Fusion des messages reçus : chaque bulle provisoire ou locale n'est retirée que si le serveur renvoie SON message
// (même cid ; avec un ancien serveur, même fil et même texte). Les autres envois en cours ne sont jamais touchés.
let enCoursChange = false;
function fusionner(nouveaux, retires) {
  const parId = new Map(messages.map(m => [m.id, m]));
  const partis = new Set((retires || []).map(String));   // suppressions faites sur un autre appareil
  partis.forEach(id => parId.delete(id));
  if (partis.size) Object.keys(epingles).forEach(f => { epingles[f] = (epingles[f] || []).filter(i => !partis.has(i)); });
  const cids = new Set(), textes = new Set(), arrives = [];
  (nouveaux || []).forEach(m => {
    if (!m || !m.id || supprimes.has(m.id) || partis.has(m.id)) return;
    if (!serveurAJour() && filsForces[m.id]) m.fil = filsForces[m.id];
    if (!parId.has(m.id)) arrives.push(m);
    parId.set(m.id, m);
    const c = cidDe(m.id); if (c) cids.add(c);
    if (c && /-b$/.test(m.id) && enCours[c]) { delete enCours[c]; enCoursChange = true; }   // la réponse est arrivée
    if (m.auteur === 'moi') textes.add((m.fil || 'general') + '|' + m.texte);
  });
  [...parId.values()].forEach(m => {
    if (duServeur(m) || m.expert) return;
    if (m.cid && cids.has(m.cid)) parId.delete(m.id);
    else if (m.local && textes.has((m.fil || 'general') + '|' + String(m.texte || '').slice(0, TEXTE_MAX))) parId.delete(m.id);
  });
  archiverBriefs([...parId.values()]);   // avant la borne : un brief ancien reste lisible dans la vue Brief
  messages = borner([...parId.values()].sort(ordre), PAR_FIL);
  garderMessages();
  if (partis.size) store.ecrire('epingles', epingles);
  if (enCoursChange) { enCoursChange = false; store.ecrire('enCours', enCours); }
  if (arrives.length) annoncer(arrives);
}
// Le serveur a la demande, pas encore la réponse : LIFE « écrit » dans ce fil, et l'app relit le fil à 20, 40, 60 puis
// 120 s (4 exécutions au plus), jusqu'à la réponse. Au-delà de 10 minutes, on n'attend plus.
const RELEVES_EN_COURS = [20e3, 40e3, 60e3, 120e3];
let releveEnCours = null;
function attendreReponse(cid, filCible) {
  if (cid) { enCours[cid] = { fil: filCible, t: Date.now() }; store.ecrire('enCours', enCours); }
  clearTimeout(releveEnCours);
  const suivante = k => {
    Object.keys(enCours).forEach(c => { if (Date.now() - (enCours[c].t || 0) > 600e3) delete enCours[c]; });
    if (!Object.keys(enCours).length || DEMO) return;
    // pre-mortem du 18/10 (T1) : les relèves sont finies et la réponse manque toujours : on le dit (avant : les trois
    // points restaient puis disparaissaient sans un mot)
    // revue du 18/10 : plus d'attente annoncée (trois points) une fois l'absence de réponse dite ; une réponse tardive
    // s'affiche quand même, par la relecture normale du fil
    if (k >= RELEVES_EN_COURS.length) { enCours = {}; store.ecrire('enCours', enCours); afficher(); erreur('Toujours pas de réponse de LIFE au bout de 4 minutes. Ton message est gardé ; « Vérifier » relit le fil.', ['Vérifier', () => actualiser().then(() => { afficher(); attendreReponse(); })], 12000); return; }
    releveEnCours = setTimeout(() => { actualiser().then(() => { afficher(); suivante(k + 1); }); }, RELEVES_EN_COURS[k]);
  };
  suivante(0);
}
const enCoursDans = f => Object.keys(enCours).some(c => enCours[c].fil === f && Date.now() - (enCours[c].t || 0) < 600e3);
function ordre(a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : (a.id < b.id ? -1 : 1); }

function heure(t) { return (t || '').slice(11, 16); }
function jourLisible(t) {
  const d = new Date((t || '').replace(' ', 'T'));
  if (isNaN(d)) return '';
  const auj = new Date(), hier = new Date(Date.now() - 864e5);
  if (d.toDateString() === auj.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === hier.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

const AVATAR = '<svg viewBox="79 79 354 354" fill="none" stroke="currentColor" stroke-width="34" stroke-linecap="round" aria-hidden="true"><path d="M256 96v86M256 330v86M96 256h86M330 256h86M143 143l54 54M315 315l54 54M143 369l54-54M315 197l54-54"/></svg>';   // l'étincelle, exactement celle de l'icône de l'app (charte, D10)
const SVGC = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const ICONES_CARTE = {
  '☀️': SVGC('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  '💼': SVGC('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18"/>'),
  '📚': SVGC('<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h6"/>'),
  '🛠': SVGC('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'),
  '🧭': SVGC('<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  '🏠': SVGC('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>'),
  '⚠️': SVGC('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>')
};
const SIGNES = { '⭐': '★', '🌟': '★', '✅': '✓', '✔️': '✓', '☑️': '✓', '❌': '✕', '⚠️': '⚠\ufe0e', '⚠': '⚠\ufe0e', '➡️': '→', '👉': '→', '📌': '•', '❗': '!', '❓': '?' };
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2B50}\u{2B55}\u{231A}\u{231B}\u{23E9}-\u{23F3}]\uFE0F?|\uFE0F|\u200D/gu;
const GARDES = new Set(['★', '✓', '✕', '✎', '☾', '✦', '✧', '◆', '♥', '♡', '☆', '✳', '✱', '⚠']);
function sobre(t) {
  let x = String(t || ''); Object.keys(SIGNES).forEach(k => { x = x.split(k).join(SIGNES[k]); });
  return x.replace(EMOJI, c => GARDES.has(c.replace(/\uFE0F/g, '')) ? c.replace(/\uFE0F/g, '') + '\ufe0e' : '').replace(/\uFE0E+/g, '\uFE0E').replace(/[ \t]{2,}/g, ' ');
}
// Liens (V.0.0.5.9) : une adresse web (http, https ou www.) devient un lien cliquable. Construit en DOM (createElement('a')), jamais en HTML ;
// le href est refait par URL() et limité à http / https ; ouverture dans un autre onglet, sans lien avec LIFE (noopener).
const ADRESSE_WEB = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
function lienSur(a) {
  try { const u = new URL(/^www\./i.test(a) ? 'https://' + a : a); return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null; } catch (e) { return null; }
}
function texteAvecLiens(parent, texte) {
  const t = String(texte); let i = 0, m; ADRESSE_WEB.lastIndex = 0;
  while ((m = ADRESSE_WEB.exec(t))) {
    let adr = m[0]; const fin = adr.match(/[.,;:!?)\]»…]+$/);   // la ponctuation qui suit l'adresse n'en fait pas partie
    if (fin) adr = adr.slice(0, adr.length - fin[0].length);
    const href = adr && lienSur(adr);
    if (!href) continue;
    if (m.index > i) parent.appendChild(document.createTextNode(t.slice(i, m.index)));
    const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'lien'; a.textContent = adr;
    parent.appendChild(a); i = m.index + adr.length; ADRESSE_WEB.lastIndex = i;
  }
  if (i < t.length) parent.appendChild(document.createTextNode(t.slice(i)));
}
function remplirCarte(b, texte) {   // 1re ligne = titre, lignes « ━━ » = sections (texte brut, jamais du HTML)
  sansEtiquette(texte).split('\n').forEach((l, i) => {
    if (i === 0) {
      const t = document.createElement('span'); t.className = 'titre';
      const e = Object.keys(ICONES_CARTE).find(k => l.startsWith(k));
      if (e) { html(t, ICONES_CARTE[e]); t.appendChild(document.createTextNode(sobre(l.slice(e.length).trim()))); }
      else t.textContent = sobre(l);
      b.appendChild(t); return;
    }
    if (/^━━/.test(l)) { const t = document.createElement('span'); t.className = 'section'; t.textContent = sobre(l.replace(/^━━\s*/, '')); b.appendChild(t); return; }
    if (l.trim()) texteAvecLiens(b, sobre(l) + '\n');
  });
}
function carteSysteme(m, avecId) {
  const b = document.createElement('div'); b.className = 'bulle systeme'; remplirCarte(b, m.texte);
  if (avecId && m.id) { b.dataset.id = m.id; b.tabIndex = -1; }
  const h = document.createElement('span'); h.className = 'heure'; h.textContent = jourLisible(m.t) + ' · ' + heure(m.t); b.appendChild(h);
  return b;
}
let epingles = store.lire('epingles', {});
// Suppression manuelle (appui long → Supprimer, ou ••• → Effacer ce fil) : retirée de l'appareil tout de suite, puis du serveur.
let supprimes = new Set(store.lire('supprimes', []));
// Ancien serveur seulement (sans « version ») : id du message → fil où l'échange a eu lieu. Table bornée ; purgée dès
// que le serveur est à jour (il refuse alors un fil inconnu au lieu de le ranger dans Général).
let filsForces = serveurAJour() ? {} : store.lire('filsForces', {});
if (serveurAJour()) store.effacer('filsForces');
// La suppression est d'abord locale et annulable (5 s pour un message, 10 s pour un fil entier : bandeau « Annuler ») ;
// le serveur n'est prévenu qu'après.
let aRetirer = store.lire('aRetirer', []);   // suppressions confirmées, pas encore reçues par le serveur
let annulable = null;                        // { ids, avant, minuterie } : la dernière suppression, encore annulable
function supprimer(ids, libelle, duree) {
  ids = ids.filter(Boolean); if (!ids.length) return;
  confirmerSuppression();   // une suppression précédente encore en attente part tout de suite
  const avant = { messages: messages.filter(m => ids.includes(m.id)), epingles: JSON.parse(JSON.stringify(epingles)) };
  ids.forEach(i => supprimes.add(i)); store.ecrire('supprimes', [...supprimes].slice(-MAX_IDS));
  messages = messages.filter(m => !supprimes.has(m.id)); garderMessages();
  Object.keys(epingles).forEach(f => { epingles[f] = (epingles[f] || []).filter(i => !supprimes.has(i)); }); store.ecrire('epingles', epingles);
  afficher();
  annulable = { ids, avant, minuterie: setTimeout(confirmerSuppression, duree || 5000) };
  bandeau(libelle || 'Message supprimé', ['Annuler', annulerSuppression], duree || 5000);
}
function confirmerSuppression() {
  if (!annulable) return;
  const { ids, minuterie } = annulable; clearTimeout(minuterie); annulable = null;
  const serveur = ids.filter(i => !/^(tmp|loc)-/.test(i));
  if (!serveur.length) return;
  aRetirer = [...new Set(aRetirer.concat(serveur))].slice(-MAX_IDS); store.ecrire('aRetirer', aRetirer);
  retirerServeur();
}
// Par lots de 400 (la limite du serveur) ; un lot n'est oublié qu'après un ok du serveur (ok:false si son écriture
// échoue) ; sinon on réessaie au prochain lancement.
let retraitEnCours = false;
async function retirerServeur() {
  if (DEMO || retraitEnCours || !aRetirer.length || !cle() || !adresse()) return;
  retraitEnCours = true;
  try {
    while (aRetirer.length) {
      const ids = aRetirer.slice(0, 400);
      await appel({ action: 'retirer', ids });
      aRetirer = aRetirer.filter(i => !ids.includes(i)); store.ecrire('aRetirer', aRetirer);
    }
  } catch (e) { /* gardé pour plus tard */ } finally { retraitEnCours = false; }
}
function annulerSuppression() {
  if (!annulable) return;
  const { ids, avant, minuterie } = annulable; clearTimeout(minuterie); annulable = null;
  ids.forEach(i => supprimes.delete(i)); store.ecrire('supprimes', [...supprimes].slice(-MAX_IDS));
  messages = messages.filter(m => !ids.includes(m.id)).concat(avant.messages).sort(ordre); garderMessages();
  epingles = avant.epingles; store.ecrire('epingles', epingles);
  afficher(); bandeau('Rétabli', null, 3000);
}
// ---------- Feuille d'actions d'un message (appui long, clic droit, ou clavier : Entrée, Maj+F10, touche Menu) ----------
// Un vrai menu (role="menu") : flèches haut / bas, Début / Fin, Échap ferme et rend le focus au message.
let feuilleOuverte = null;   // { f, b } : la feuille et la bulle d'où elle vient
function fermerFeuilles(rendreFocus) {
  const o = feuilleOuverte; feuilleOuverte = null;
  document.querySelectorAll('.feuille-msg').forEach(x => x.remove());
  document.querySelectorAll('#flux .ouverte').forEach(x => x.classList.remove('ouverte'));
  if (o && rendreFocus && o.b.isConnected) o.b.focus({ preventScroll: true });
}
function naviguerMenu(e, items, fermer) {   // flèches dans un menu (WAI-ARIA « menu »)
  const i = items.indexOf(document.activeElement);
  let j = null;
  if (e.key === 'ArrowDown') j = (i + 1) % items.length;
  else if (e.key === 'ArrowUp') j = (i - 1 + items.length) % items.length;
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = items.length - 1;
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(true); return; }
  else if (e.key === 'Tab') { fermer(false); return; }
  if (j !== null) { e.preventDefault(); items[j].focus(); }
}
// Sélection de plusieurs messages (14/10) : appui long (ou clic droit) → « Sélectionner plusieurs », puis toucher les messages ;
// une barre au-dessus de la saisie dit combien sont choisis et propose « Supprimer » (avec Annuler, comme pour un seul) ou « Fermer ».
let selection = null;
function barreSelection() {
  let z = $('selbarre');
  if (!z) { z = document.createElement('div'); z.id = 'selbarre'; z.setAttribute('role', 'toolbar'); z.setAttribute('aria-label', 'Messages sélectionnés');
    $('bandeau').parentNode.appendChild(z); }
  return z;
}
function marquerSelection() {
  document.querySelectorAll('#flux .bulle[data-id], #vue-maintenance .bulle[data-id]').forEach(b => { const on = !!(selection && selection.has(b.dataset.id)); b.classList.toggle('choisie', on);
    if (selection) b.setAttribute('aria-selected', String(on)); else b.removeAttribute('aria-selected'); });
  const z = barreSelection(); z.textContent = ''; z.hidden = !selection; document.body.classList.toggle('en-selection', !!selection);
  if (!selection) return;
  const n = selection.size, t = document.createElement('span'); t.textContent = n + ' message' + (n > 1 ? 's' : '') + ' sélectionné' + (n > 1 ? 's' : '') + ' · touche un message pour l\'ajouter ou l\'enlever';
  const sup = document.createElement('button'); sup.type = 'button'; sup.textContent = 'Supprimer'; sup.disabled = !n;
  sup.onclick = e => { e.stopPropagation(); const ids = [...selection]; sortirSelection(); supprimer(ids, ids.length + ' message' + (ids.length > 1 ? 's supprimés' : ' supprimé'), 8000); };
  const fin = document.createElement('button'); fin.type = 'button'; fin.textContent = 'Fermer'; fin.onclick = e => { e.stopPropagation(); sortirSelection(); };
  // Maintenance : « Tout » choisit toutes les alertes affichées (elles s'accumulent vite).
  if (document.body.classList.contains('maintenance')) {
    const tout = document.createElement('button'); tout.type = 'button'; tout.textContent = 'Tout';
    tout.onclick = e => { e.stopPropagation(); document.querySelectorAll('#vue-maintenance .bulle[data-id]').forEach(b => selection.add(b.dataset.id)); marquerSelection(); };
    z.append(t, tout, sup, fin);
  } else z.append(t, sup, fin);
}
function entrerSelection(m) { selection = new Set(m ? [m.id] : []); marquerSelection(); }
function sortirSelection() { selection = null; marquerSelection(); }
function basculerSelection(m) { if (!selection || !m) return; if (selection.has(m.id)) selection.delete(m.id); else selection.add(m.id); marquerSelection(); }
function actionsMessage(m, b) {
  fermerFeuilles();
  if (!store.lire('aideAppui', false)) { store.ecrire('aideAppui', true); const a = document.querySelector('#flux .aide'); if (a) a.remove(); }
  const f = document.createElement('div'); f.className = 'feuille-msg'; f.setAttribute('role', 'menu');
  f.setAttribute('aria-label', 'Actions sur ce message');
  const bt = (t, fn) => { const x = document.createElement('button'); x.type = 'button'; x.setAttribute('role', 'menuitem'); x.tabIndex = -1; x.textContent = t;
    x.onclick = e => { e.stopPropagation(); fermerFeuilles(true); fn(); }; f.appendChild(x); };
  const ep = (epingles[m.fil || 'general'] || []).includes(m.id);
  if (m.fil !== 'systeme') bt(ep ? 'Désépingler' : 'Épingler', () => epingler(m));
  bt('Copier', () => { try { navigator.clipboard.writeText(m.texte || '').then(() => bandeau('Copié', null, 2500), () => {}); } catch (e) { /* refusé */ } });
  bt('Sélectionner plusieurs', () => entrerSelection(m));
  bt('Supprimer', () => supprimer([m.id], 'Message supprimé'));
  f.addEventListener('keydown', e => naviguerMenu(e, [...f.querySelectorAll('button')], fermerFeuilles));
  f.addEventListener('pointerdown', e => e.stopPropagation());
  b.appendChild(f); feuilleOuverte = { f, b };
  b.classList.add('ouverte'); if (b.parentNode.classList.contains('ligne-life')) b.parentNode.classList.add('ouverte');
  f.querySelector('button').focus({ preventScroll: true });
  setTimeout(() => document.addEventListener('click', () => { if (feuilleOuverte && feuilleOuverte.f === f) fermerFeuilles(); }, { once: true }), 0);
}
function epingler(m) {   // fil → [id], 3 au plus
  const f = m.fil || 'general', l = epingles[f] || [];
  epingles[f] = l.includes(m.id) ? l.filter(x => x !== m.id) : [m.id].concat(l).slice(0, 3);
  store.ecrire('epingles', epingles);
  try { if (navigator.vibrate) navigator.vibrate(20); } catch (e) { /* pas de vibreur */ }
  afficher();
}
let sigEpingles = '';
function afficherEpingles() {
  const z = $('epingles');
  const l = enVueAPart() ? [] : (epingles[fil] || []).map(id => messages.find(m => m.id === id)).filter(Boolean);
  const sig = l.map(m => m.id + '\u0001' + m.texte).join('\u0002');
  if (sig === sigEpingles) return;
  sigEpingles = sig; z.textContent = '';
  l.forEach(m => {
    const d = document.createElement('div'); d.className = 'epingle';
    html(d, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6l-1 5 3 3H7l3-3zM12 15v5"/></svg><span></span><button type="button" aria-label="Désépingler"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>');
    d.querySelector('span').textContent = sobre(m.texte.split('\n')[0]);
    d.querySelector('button').onclick = () => epingler(m);
    z.appendChild(d);
  });
}

// ---------- Rendu incrémental (audit expert performance LT1) ----------
// Avant : toute la barre des fils, les deux vues et TOUTES les bulles (4 écouteurs chacune) étaient reconstruites à chaque
// action. Maintenant : les tuiles sont créées une fois et seulement mises à jour ; les bulles sont gardées par
// identifiant et ne sont refaites que si elles changent ; seules les FENETRE dernières bulles du fil sont dans la page
// (« Messages plus anciens » en ajoute autant) ; un seul écouteur, délégué, pour toute la conversation.
const FENETRE = 40, FENETRE_CAR = 12000;   // 40 bulles au plus, et environ 12 000 caractères (au moins 8 bulles)
const fenetre = {};            // fil → nombre de bulles affichées (fixé au premier affichage du fil, puis « plus anciens »)
const rendus = new Map();      // clé → { el, sig }
let filAffiche = null, focusFil = null;
// Étiquette « 🗂 <fil> » (envois du système) : tolérée en tête du brief, ignorée à l'affichage, au cas où le serveur ne l'aurait pas retirée.
const sansEtiquette = t => String(t || '').replace(/^\s*🗂[^\n]*\n\s*/u, '');
const estBrief = m => m.auteur === 'systeme' && /^☀/u.test(sansEtiquette(m.texte));
// Historique des briefs : gardés à part (ajout seulement), hors de la borne des messages, pour que les précédents restent lisibles.
const BRIEFS_MAX = 45, BRIEFS_CAR = 200000;
let briefsGardes = (() => { const l = store.lire('briefs', []); return Array.isArray(l) ? l.filter(b => b && b.id && b.t && b.texte) : []; })();
function archiverBriefs(liste) {
  const parId = new Map(briefsGardes.map(b => [b.id, b]));
  (liste || []).filter(estBrief).forEach(m => parId.set(m.id, { id: m.id, t: m.t, texte: sansEtiquette(m.texte) }));
  let l = [...parId.values()].sort((a, b) => String(a.t).localeCompare(String(b.t))).slice(-BRIEFS_MAX), car = 0;
  const gardes = []; for (let i = l.length - 1; i >= 0; i--) { car += l[i].texte.length; if (gardes.length && car > BRIEFS_CAR) break; gardes.unshift(l[i]); }
  if (gardes.length === briefsGardes.length && gardes.every((b, i) => b.id === briefsGardes[i].id && b.texte === briefsGardes[i].texte)) return;
  briefsGardes = gardes; store.ecrire('briefs', briefsGardes);
}
const tousLesBriefs = () => { archiverBriefs(messages); return briefsGardes; };
// Filtres du fil Patrimoine (19/10) : les sujets (clé, nom de la pastille, motif de reconnaissance) viennent du SERVEUR, dans le contrat
// de chaque réponse (comme les experts) : aucun mot de sujet n'est écrit dans ce code. Sans sujets reçus, pas de pastilles.
// Le message n'arrive qu'avec id, t, auteur, fil, texte : on classe sur le texte par le motif du sujet, sans IA. Un message qui ne
// correspond à aucun sujet reste visible dans « Tout » seulement ; un message qui correspond à plusieurs apparaît dans chacun.
let sujetsDef = store.lire('sujets', []);   // [{ k, nom, motif }] donnés par le serveur
const sujetsRe = {};
function compilerSujets() { Object.keys(sujetsRe).forEach(k => delete sujetsRe[k]);
  sujetsDef = (Array.isArray(sujetsDef) ? sujetsDef : []).filter(s => { try { sujetsRe[s.k] = new RegExp(s.motif, 'i'); return true; } catch (e) { return false; } }); }
compilerSujets();
function noterSujets(j) {
  if (!j || !Array.isArray(j.sujets)) return;
  const l = j.sujets.filter(s => s && /^[a-z0-9_]{2,20}$/.test(String(s.k)) && typeof s.nom === 'string' && s.nom.length > 0 && s.nom.length <= 24 && typeof s.motif === 'string' && s.motif.length <= 600 && String(s.k) !== 'tout')
    .slice(0, 6).map(s => ({ k: String(s.k), nom: s.nom, motif: s.motif }));
  if (JSON.stringify(l) === JSON.stringify(sujetsDef)) return;
  sujetsDef = l; compilerSujets(); store.ecrire('sujets', sujetsDef);
}
const SUJETS_PATRIMOINE = () => [['tout', 'Tout']].concat(sujetsDef.map(s => [s.k, s.nom]));
const sujetsPatrimoine = m => { const t = String(m.texte || ''); return sujetsDef.filter(s => sujetsRe[s.k].test(t)).map(s => s.k); };
const filtrePatrimoine = () => { const v = store.lire('filtrePatrimoine', 'tout'); return SUJETS_PATRIMOINE().some(x => x[0] === v) ? v : 'tout'; };
// Nom affiché sur la tuile du téléphone quand le nom complet ne tient pas à 11 px (le nom complet reste celui lu à voix haute).
const NOM_COURT = {};
const nomFil = id => (FILS.concat(FILS_CACHES).find(f => f[0] === id) || ['', id === 'systeme' ? 'Maintenance' : 'Général'])[1];
function comptesNonLus() {   // une seule passe sur les messages (avant : une par fil)
  const c = {};
  for (const m of messages) { const f = m.fil || 'general';
    if (m.auteur !== 'moi' && !m.temp && m.t > (vus[f] || '') && !estBrief(m)) c[f] = (c[f] || 0) + 1; }
  return c;
}
function heureParlee(t) { const h = heure(t); return h ? h.replace(':', ' h ') : ''; }
function auteurLisible(m) { return m.auteur === 'moi' ? 'Toi' : m.auteur === 'systeme' ? 'Information' : 'LIFE'; }
function creerBulle(m, finDeGroupe) {
  const b = document.createElement('div');
  b.className = 'bulle ' + (m.auteur === 'moi' ? 'moi' : m.auteur === 'systeme' ? 'systeme info' : 'life') + (m.temp ? ' attente' : '') + (m.echec ? ' echec' : '');
  if (m.auteur === 'systeme') { remplirCarte(b, m.texte); b.dataset.etiquette = 'Info · ' + nomFil(m.fil || 'general'); }
  else texteAvecLiens(b, m.auteur === 'moi' ? m.texte : sobre(m.texte));   // texte brut : jamais interprété comme du HTML (liens construits en DOM)
  // au clavier : chaque message est un « article » atteignable (flèches), avec ses actions (Entrée, Maj+F10, touche Menu)
  b.dataset.id = m.id; b.tabIndex = -1; b.setAttribute('role', 'article');
  b.setAttribute('aria-label', auteurLisible(m) + (m.temp ? ', envoi en cours' : m.echec ? (m.delai ? ', pas encore de réponse' : ', non envoyé') : (heure(m.t) ? ', ' + heureParlee(m.t) : '')));
  if (m.echec) {   // envoi raté : la bulle le dit, et se renvoie d'un toucher. Délai dépassé : le serveur a peut-être le message,
    // « Vérifier » relève d'abord (rien n'est renvoyé s'il est arrivé) ; sinon « Non envoyé · Réessayer ».
    const r = document.createElement('button'); r.type = 'button'; r.className = 'reessayer'; r.dataset.action = 'reessayer';
    r.textContent = m.delai ? 'Pas encore de réponse · Vérifier' : 'Non envoyé · Réessayer';
    b.appendChild(r);
  } else if (m.temp || finDeGroupe) {   // l'heure une fois par groupe de messages rapprochés
    const h = document.createElement('span'); h.className = 'heure'; h.textContent = m.temp ? 'envoi…' : heure(m.t); b.appendChild(h);
  }
  if (m.auteur !== 'life') return b;
  const l = document.createElement('div'); l.className = 'ligne-life';   // avatar de LIFE, une fois par groupe
  const a = document.createElement('span'); a.className = 'avatar' + (finDeGroupe ? '' : ' vide'); a.setAttribute('aria-hidden', 'true'); html(a, AVATAR);
  l.appendChild(a); l.appendChild(b); return l;
}
function element(cle, sig, fabriquer) {   // élément gardé (clé), refait seulement si sa signature change
  const r = rendus.get(cle);
  if (r && r.sig === sig) return r.el;
  const el = fabriquer(); rendus.set(cle, { el, sig }); return el;
}
const unique = {};   // éléments uniques de la conversation : vide, aide, « écrit », plus anciens
function elementUnique(nom, fabriquer) { return unique[nom] || (unique[nom] = fabriquer()); }
// Maintenance (V.0.0.6.5, 28/11) : ses cartes portent aussi data-id, pour les mêmes gestes que dans les fils.
const bulleDe = el => el && el.closest ? el.closest('#flux .bulle[data-id], #vue-maintenance .bulle[data-id]') : null;
const messageDe = b => b && messages.find(m => m.id === b.dataset.id);
function afficherConversation() {
  if (!$('recherche').hidden && $('q').value.trim().length >= 2) return;   // résultats de recherche à l'écran
  const zone = $('messages'), flux = $('flux');
  const sujet = fil === 'patrimoine' ? filtrePatrimoine() : 'tout';   // filtre du fil Patrimoine ; ce que j'envoie reste visible
  const liste = messages.filter(m => (m.fil || 'general') === fil && !estBrief(m) && (sujet === 'tout' || m.temp || m.echec || m.local || sujetsPatrimoine(m).includes(sujet)));
  const cleFil = fil + '|' + sujet, nouveauFil = filAffiche !== cleFil; filAffiche = cleFil;
  const enBas = nouveauFil || zone.scrollHeight - zone.scrollTop - zone.clientHeight < 120;
  const hautAvant = zone.scrollHeight - zone.scrollTop;
  if (!fenetre[fil]) { let n = 0, car = 0;
    while (n < liste.length && n < FENETRE && (n < 8 || car < FENETRE_CAR)) { car += (liste[liste.length - 1 - n].texte || '').length; n++; }
    fenetre[fil] = Math.max(n, 8); }
  const n = fenetre[fil], debut = Math.max(0, liste.length - n);
  const voulus = [];
  if (debut > 0) voulus.push(elementUnique('anciens', () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'anciens';
    b.textContent = 'Messages plus anciens'; b.onclick = () => plusAnciens(true); return b; }));
  if (!liste.length && sujet !== 'tout') voulus.push(element('vide|sujet|' + sujet, sujet, () => { const d = document.createElement('div'); d.className = 'vide';
    const g = document.createElement('strong'); g.textContent = 'Rien sur « ' + SUJETS_PATRIMOINE().find(x => x[0] === sujet)[1] + ' » pour l\'instant';
    d.append(g, 'Choisis « Tout » pour voir tous les messages du fil.'); return d; }));
  else if (!liste.length) voulus.push(elementUnique('vide', () => { const d = document.createElement('div'); d.className = 'vide';
    html(d, '<strong>Rien ici pour l\'instant</strong>Écris à LIFE : une question, une idée, une chose à ne pas oublier.'); return d; }));
  let dernierJour = debut > 0 ? jourLisible(liste[debut - 1].t) : '';
  for (let k = debut; k < liste.length; k++) {
    const m = liste[k], j = jourLisible(m.t), suivant = liste[k + 1];
    if (j && j !== dernierJour) { voulus.push(element('jour|' + fil + '|' + j + '|' + (m.t || '').slice(0, 10), j, () => {
      const s = document.createElement('div'); s.className = 'jour'; s.setAttribute('role', 'separator'); s.setAttribute('aria-label', j); s.textContent = j; return s; })); dernierJour = j; }
    const finDeGroupe = !suivant || suivant.auteur !== m.auteur || (suivant.t || '').slice(0, 15) !== (m.t || '').slice(0, 15);
    voulus.push(element('m|' + m.id, [m.texte, m.temp ? 1 : 0, m.echec ? (m.delai ? 2 : 1) : 0, finDeGroupe ? 1 : 0, m.t, m.auteur, m.fil].join('\u0001'), () => creerBulle(m, finDeGroupe)));
    if (!suivant && m.auteur === 'life' && /\?\s*$/.test(m.texte) && !envoisEnCours && !enCoursDans(fil))   // elle peut répondre d'un toucher
      voulus.push(element('rapides|' + m.id, '', () => { const r = document.createElement('div'); r.className = 'rapides'; r.setAttribute('role', 'group'); r.setAttribute('aria-label', 'Réponses rapides');
        ['Oui', 'Plus tard', 'Non merci'].forEach(t => { const x = document.createElement('button'); x.type = 'button'; x.dataset.rapide = t; x.textContent = t; r.appendChild(x); }); return r; }));
  }
  if (!store.lire('aideAppui', false)) voulus.push(elementUnique('aide', () => {   // indice discret, jusqu'à ce qu'il soit lu ou que le geste soit utilisé
    const a = document.createElement('div'); a.className = 'aide';
    const s = document.createElement('span');
    s.textContent = (matchMedia('(pointer: fine)').matches ? 'Clic droit (ou Entrée au clavier)' : 'Appui long') + ' sur un message : épingler, copier ou supprimer.';
    const ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'Compris';
    ok.onclick = () => { store.ecrire('aideAppui', true); a.remove(); };
    a.appendChild(s); a.appendChild(ok); return a; }));
  if (envoisEnCours || enCoursDans(fil)) { const e = elementUnique('ecrit', () => { const e = document.createElement('div'); e.className = 'ecrit';
      html(e, '<span class="points" aria-hidden="true"><i></i><i></i><i></i></span><span class="ecrit-txt"></span>'); return e; });
    const t = texteAttente(fil); if (e.lastChild.textContent !== t) e.lastChild.textContent = t;
    voulus.push(e); }
  // réconciliation : on ne touche qu'aux nœuds qui changent de place, apparaissent ou disparaissent
  const actif = document.activeElement, idActif = flux.contains(actif) && actif.dataset ? actif.dataset.id : null;
  let cur = flux.firstChild;
  for (const el of voulus) { if (el === cur) cur = cur.nextSibling; else flux.insertBefore(el, cur); }
  while (cur) { const nx = cur.nextSibling; flux.removeChild(cur); cur = nx; }
  if (rendus.size > messages.length + 200) { const vivants = new Set(messages.map(m => 'm|' + m.id));   // ménage du cache
    [...rendus.keys()].forEach(k => { if (k.startsWith('m|') && !vivants.has(k)) rendus.delete(k); }); }
  // un seul message dans l'ordre de tabulation (le dernier, ou celui qui avait le focus) ; les flèches parcourent les autres
  const bl = [...flux.querySelectorAll('.bulle[data-id]')];
  const garde = (idActif && bl.find(x => x.dataset.id === idActif)) || (focusFil === fil && bl.find(x => x.tabIndex === 0)) || bl[bl.length - 1];
  bl.forEach(x => { const t = x === garde ? 0 : -1; if (x.tabIndex !== t) x.tabIndex = t; });
  focusFil = fil;
  if (selection) marquerSelection();
  if (idActif && garde && document.activeElement !== garde && garde.dataset.id === idActif) garde.focus({ preventScroll: true });
  if (enBas) zone.scrollTop = zone.scrollHeight; else zone.scrollTop = zone.scrollHeight - hautAvant;
}
function plusAnciens(focus) {   // ajoute FENETRE bulles plus anciennes, sans faire sauter la lecture
  const zone = $('messages'), avant = zone.scrollHeight - zone.scrollTop;
  fenetre[fil] = (fenetre[fil] || FENETRE) + FENETRE; afficherConversation();
  zone.scrollTop = zone.scrollHeight - avant;
  if (focus) { const b = $('flux').querySelector('.bulle[data-id]'); if (b) { [...$('flux').querySelectorAll('.bulle[data-id]')].forEach(x => { x.tabIndex = x === b ? 0 : -1; }); b.focus(); } }
}
// Maintenance (V.0.0.6.5, 28/11, demande de la propriétaire) : mêmes gestes que dans les fils — appui long ou clic droit sur une
// alerte → Copier / Sélectionner plusieurs / Supprimer ; en sélection, toucher une alerte l'ajoute ou l'enlève.
(function brancherMaintenance() {
  const vm = $('vue-maintenance'); let appui = null, depart = null;
  const annuler = () => { clearTimeout(appui); appui = null; };
  vm.addEventListener('pointerdown', e => {
    const b = bulleDe(e.target); if (!b || selection || e.target.closest('button, a, summary')) return;
    depart = [e.clientX, e.clientY];
    appui = setTimeout(() => { try { if (navigator.vibrate) navigator.vibrate(15); } catch (x) { /* */ } const m = messageDe(b); if (!m) return; actionsMessage(m, b);
      const t0 = Date.now(), avale = e2 => { window.removeEventListener('click', avale, true);
        if (Date.now() - t0 < 1000 && !(e2.target.closest && e2.target.closest('.feuille-msg'))) { e2.stopPropagation(); e2.preventDefault(); } };
      window.addEventListener('click', avale, true); }, 550);
  });
  vm.addEventListener('pointermove', e => { if (appui && depart && Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) > 10) annuler(); });
  ['pointerup', 'pointercancel', 'pointerout'].forEach(ev => vm.addEventListener(ev, annuler));
  vm.addEventListener('scroll', annuler, { passive: true });
  vm.addEventListener('contextmenu', e => { const b = bulleDe(e.target), m = messageDe(b); if (!m) return; e.preventDefault(); if (selection) basculerSelection(m); else actionsMessage(m, b); });
  vm.addEventListener('click', e => { if (!selection) return; const m = messageDe(bulleDe(e.target)); if (m) { e.stopPropagation(); e.preventDefault(); basculerSelection(m); } });
  vm.addEventListener('keydown', e => { const b = e.target.classList && e.target.classList.contains('bulle') ? e.target : null; if (!b) return;
    if (e.key === 'Enter' || e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); const m = messageDe(b); if (m) { if (selection) basculerSelection(m); else actionsMessage(m, b); } } });
})();
// Un seul écouteur pour toute la conversation (avant : 4 par bulle).
(function brancherConversation() {
  const flux = $('flux'); let appui = null, depart = null;
  const annuler = () => { clearTimeout(appui); appui = null; };
  flux.addEventListener('pointerdown', e => {
    const b = bulleDe(e.target); if (!b || selection || e.target.closest('button, a')) return;
    depart = [e.clientX, e.clientY];
    appui = setTimeout(() => { try { if (navigator.vibrate) navigator.vibrate(15); } catch (x) { /* */ } const m = messageDe(b); if (!m) return; actionsMessage(m, b);
      // au doigt, relâcher après l'appui long produit un « clic » qui refermait aussitôt le menu (14/10) : on l'ignore
      const t0 = Date.now(), avale = e2 => { window.removeEventListener('click', avale, true);
        if (Date.now() - t0 < 1000 && !(e2.target.closest && e2.target.closest('.feuille-msg'))) { e2.stopPropagation(); e2.preventDefault(); } };
      window.addEventListener('click', avale, true); }, 550);   // appui long
  });
  flux.addEventListener('pointermove', e => { if (appui && depart && Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) > 10) annuler(); });
  ['pointerup', 'pointercancel', 'pointerout'].forEach(ev => flux.addEventListener(ev, annuler));
  $('messages').addEventListener('scroll', annuler, { passive: true });
  flux.addEventListener('contextmenu', e => { const b = bulleDe(e.target), m = messageDe(b); if (!m) return; e.preventDefault(); if (selection) basculerSelection(m); else actionsMessage(m, b); });
  flux.addEventListener('click', e => {
    if (selection) { const m = messageDe(bulleDe(e.target)); if (m) { e.stopPropagation(); basculerSelection(m); } return; }
    const r = e.target.closest('[data-action="reessayer"]');
    if (r) { e.stopPropagation(); const m = messageDe(bulleDe(r)); if (m) reessayer(m); return; }
    const q = e.target.closest('[data-rapide]');
    if (q) { $('saisie').value = q.dataset.rapide; envoyer(); }
  });
  flux.addEventListener('focusin', e => { const b = e.target.classList && e.target.classList.contains('bulle') ? e.target : null;
    if (b) flux.querySelectorAll('.bulle[tabindex="0"]').forEach(x => { if (x !== b) x.tabIndex = -1; }), b.tabIndex = 0; });
  flux.addEventListener('keydown', e => {   // clavier : flèches, Début / Fin, Page préc. / suiv. ; Entrée, Maj+F10 ou Menu : actions
    const b = e.target.classList && e.target.classList.contains('bulle') ? e.target : null; if (!b) return;
    const bl = [...flux.querySelectorAll('.bulle[data-id]')], i = bl.indexOf(b);
    let j = null;
    if (e.key === 'ArrowDown') j = i + 1; else if (e.key === 'ArrowUp') j = i - 1;
    else if (e.key === 'PageDown') j = i + 5; else if (e.key === 'PageUp') j = i - 5;
    else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = bl.length - 1;
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault(); const m = messageDe(b); if (m) actionsMessage(m, b); return; }
    if (j === null) return;
    e.preventDefault();
    if (j < 0 && flux.querySelector('.anciens')) { plusAnciens(true); return; }
    const c = bl[Math.max(0, Math.min(bl.length - 1, j))];
    if (c) { b.tabIndex = -1; c.tabIndex = 0; c.focus(); }
  });
  // en remontant jusqu'en haut, les messages plus anciens arrivent d'eux-mêmes
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting) && document.querySelector('#flux .anciens')) plusAnciens(false); }, { root: $('messages'), rootMargin: '200px 0px 0px 0px' });
    const veiller = () => { const a = unique.anciens; if (a && !a._vu) { io.observe(a); a._vu = true; } };
    new MutationObserver(veiller).observe(flux, { childList: true });
  }
})();
let boutonsFils = null;
function afficherFils(vueAPart) {
  const nav = $('fils');
  if (!boutonsFils) {   // créées une fois
    boutonsFils = {};
    FILS.forEach(([id, nom]) => {
      const b = document.createElement('button'); b.type = 'button';
      html(b, svg(id) + '<span class="nom" aria-hidden="true"></span>');
      b.querySelector('.nom').textContent = NOM_COURT[id] || nom;
      b.classList.toggle('long', (NOM_COURT[id] || nom).length > 11); b.classList.toggle('moyen', (NOM_COURT[id] || nom).length > 8 && (NOM_COURT[id] || nom).length <= 11);
      b.onclick = () => choisirFil(id);
      nav.appendChild(b); boutonsFils[id] = b;
    });
    const tuileVue = ([id, nom, court]) => {   // à la suite de Coach, même style que les tuiles de fils
      const b = document.createElement('button'); b.type = 'button'; b.id = id;
      html(b, svg(id) + '<span class="nom" aria-hidden="true"></span>');
      b.querySelector('.nom').textContent = court;
      b.classList.toggle('long', court.length > 11); b.classList.toggle('moyen', court.length > 8 && court.length <= 11);
      b.setAttribute('aria-label', nom); b.setAttribute('aria-pressed', String(document.body.classList.contains(id)));
      b.onclick = () => vue(document.body.classList.contains(id) ? null : id);
      nav.appendChild(b);
    };
    TUILES_VUES.filter(t => t[0] !== 'notes').forEach(tuileVue);
    { const b = document.createElement('button'); b.type = 'button'; b.id = 'tuile-marches';   // V.0.0.9.0 : remplace Investissement, Suivi cours et Alertes
      html(b, svg('marches') + '<span class="nom" aria-hidden="true"></span>');
      b.querySelector('.nom').textContent = 'Marchés';
      b.setAttribute('aria-label', 'Marchés'); b.setAttribute('aria-pressed', String(document.body.classList.contains('marches')));
      b.onclick = () => vue(document.body.classList.contains('marches') ? null : 'marches');
      nav.appendChild(b); }
    TUILES_VUES.filter(t => t[0] === 'notes').forEach(tuileVue);   // V.0.0.8.4 : Notes en dernier, les tuiles d'avant n'ont pas bougé
  }
  tbPastille();
  const c = comptesNonLus();
  FILS.forEach(([id, nom]) => {
    const b = boutonsFils[id], actif = id === fil && !vueAPart, n = actif ? 0 : (c[id] || 0), sig = n + '|' + actif;
    if (b._sig === sig) return; b._sig = sig;
    let x = b.querySelector('.badge');
    if (n && !x) { x = document.createElement('span'); x.className = 'badge'; x.setAttribute('aria-hidden', 'true'); b.appendChild(x); }
    if (x) { if (n) x.textContent = n > 99 ? '99+' : n; else x.remove(); }
    b.setAttribute('aria-pressed', String(actif));   // Brief ou Maintenance ouverts : aucun fil n'est actif
    b.setAttribute('aria-label', nom + (n ? ', ' + n + ' nouveau' + (n > 1 ? 'x' : '') + ' message' + (n > 1 ? 's' : '') : ''));
  });
  return c;
}
// Questions prêtes (lot 2 « profession de vie », I74 et I75) : une rangée de boutons au-dessus de la saisie, dans les fils Métier,
// Moi dans 5 ans et Comité. Un toucher envoie la question, jamais sans ce geste, et sans toucher à ce qui est écrit dans la saisie.
// Les pistes de métier viennent du SERVEUR (contrat de chaque réponse, comme les sujets) : aucune n'est écrite dans ce code.
let pistesDef = store.lire('pistes', []);   // [{ k, nom, repere }]
function noterPistes(j) {
  if (!j || !Array.isArray(j.pistes)) return;
  const l = j.pistes.filter(x => x && /^[A-Z]$/.test(String(x.k)) && typeof x.nom === 'string' && x.nom.length > 0 && x.nom.length <= 90 && (x.repere === undefined || (typeof x.repere === 'string' && x.repere.length <= 300)))
    .slice(0, 8).map(x => ({ k: String(x.k), nom: x.nom, repere: x.repere || '' }));
  if (JSON.stringify(l) === JSON.stringify(pistesDef)) return;
  pistesDef = l; store.ecrire('pistes', pistesDef); majPretes();
}
const PRETES = {
  metier: [['Classer par € par heure', 'Classe mes pistes de métier par euros par heure réellement travaillée, avec la source de chaque chiffre.'],
    ['Le plus payé en le moins d\'heures', 'Quelle piste me rapporte le plus pour le moins d\'heures, principalement à distance ?'],
    ['Tient avec 1 mois de marge ?', 'Quelles pistes tiennent avec au plus un mois sans revenu, et lesquelles dépassent ma marge ?'],
    ['À vérifier d\'abord', 'Qu\'est-ce que je dois vérifier en premier avant de choisir une piste ?']],
  futur: [['Mon métier, et comment ?', 'Quel est ton métier, et comment y es-tu arrivée ?']],
  comite: [['Quelle profession ?', '/direct Je ne sais pas quelle profession pour ma vie.'],
    ['Décision de métier', '/metier Quelle piste de métier choisir, selon mes critères ?'],
    ['Concours de pitch', '/pitch']]
};
function pretesDuFil() {
  const l = (PRETES[fil] || []).map(([nom, texte]) => ({ nom, texte, titre: texte }));
  if (fil === 'futur') pistesDef.forEach(p => l.push({ nom: 'Piste ' + p.k + ' · ' + p.nom, titre: p.nom,
    texte: 'Piste : ' + p.nom + ' — décris ma semaine type en 2031, mes heures, ce que je gagne à l\'heure et ce qui a failli m\'arrêter.' + (p.repere ? ' Repère : ' + p.repere : '') }));
  return l;
}
function majPretes() {
  let z = $('pretes');
  if (!z) { z = document.createElement('div'); z.id = 'pretes'; z.setAttribute('role', 'group'); z.setAttribute('aria-label', 'Questions prêtes');
    z.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; const q = pretesDuFil()[Number(b.dataset.i)]; if (q) expedier(q.texte, fil, nouvelId()); });
    $('conv').insertBefore(z, document.querySelector('#conv > footer')); }
  const l = pretesDuFil(), sig = fil + '|' + JSON.stringify(l.map(q => q.nom));
  z.hidden = !l.length; if (z._sig === sig) return; z._sig = sig; z.textContent = '';
  l.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.textContent = q.nom; b.title = q.titre; z.appendChild(b); });
}
let filAvantComite = 'general';   // d'où l'on est entré dans Comité (bouton « ‹ LIFE » de l'App téléphone)
function choisirFil(id) {
  if (selection) sortirSelection();
  if (id === 'comite' && fil !== 'comite') filAvantComite = fil;
  fil = id; store.ecrire('fil', fil);
  if (!$('recherche').hidden) { $('recherche').hidden = true; $('q').value = ''; $('resultats').hidden = true; $('flux').hidden = false; }
  document.body.classList.remove(...VUES); majVues(); afficher(); filCache();
}
function filCache() {   // bandeau « Moi dans 5 ans · Revenir à Général » quand le fil n'a pas de tuile
  const cache = FILS_CACHES.find(x => x[0] === fil); let z = $('filcache');
  if (!z) { z = document.createElement('div'); z.id = 'filcache'; z.setAttribute('role', 'note'); $('conv').insertBefore(z, $('conv').firstChild); }
  majPretes(); z.hidden = !cache; document.body.classList.toggle('fil-cache', !!cache);
  $('saisie').placeholder = fil === 'futur' ? 'Écris-toi, dans 5 ans…' : 'Écris à LIFE…';
  if (!cache) return; z.textContent = '';
  const t = document.createElement('b'); t.textContent = cache[1];
  const r = document.createElement('button'); r.type = 'button'; r.textContent = 'Revenir à Général'; r.onclick = () => choisirFil('general');
  z.append(t, r);
}
// Pastilles « Tout » + un sujet par pastille (donnés par le serveur) en haut du fil Patrimoine (dans #outilfil, construites ici :
// index.html est au plafond). Refaites si les sujets changent ; masquées s'il n'y en a aucun.
function majFiltres() {
  const barre = $('outilfil'); let g = $('filtres'); const sig = JSON.stringify(sujetsDef.map(s => [s.k, s.nom]));
  if (g && g.dataset.sig !== sig) { g.remove(); g = null; }
  if (!g) { g = document.createElement('div'); g.id = 'filtres'; g.dataset.sig = sig; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Sujet du fil Patrimoine');
    SUJETS_PATRIMOINE().forEach(([k, nom]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pastille'; b.dataset.sujet = k; b.textContent = nom;
      b.onclick = () => { store.ecrire('filtrePatrimoine', k); majFiltres(); afficherConversation(); }; g.appendChild(b); });
    barre.insertBefore(g, barre.firstChild); }
  g.hidden = !sujetsDef.length;
  const v = filtrePatrimoine();
  g.querySelectorAll('.pastille').forEach(b => { const on = b.dataset.sujet === v; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); });
}
// ---------- Tuiles Investissement et Suivi cours (V.0.0.7.6) : le tableur s'affiche DANS LIFE, en lecture seule ----------
// Un appui sur la tuile affiche l'onglet du tableur (Classement intérêt / Suivi cours de la bourse) sous forme d'une carte par valeur.
// LIFE n'appelle jamais Google : le serveur Cocon lit les valeurs affichées (action « tableur », liste blanche de 2 onglets, lecture seule).
// Aucun lien de tableur dans l'app. Textes posés avec textContent. Hors ligne : la dernière lecture est gardée sur l'appareil.
// Les anciens liens saisis (life.investUrl, life.coursUrl) ne servent plus ; ils restent simplement sur l'appareil, sans être effacés.
const tb = {};
TUILES_TABLEUR.forEach(([k]) => { tb[k] = { donnees: store.lire('tableur_' + k, null), etat: 'vide', charge: false }; });
const tbDef = k => TUILES_TABLEUR.find(t => t[0] === k);
let tbOnglet = 'invest';   // onglet affiché dans la vue Marchés (V.0.0.9.0)
function tbCreerVues() {   // sections créées ici : index.html est au plafond
  const apres = $('vue-offres'); if (!apres) return;
  [['marches', 'Marchés'], ['valider', 'À valider'], ['pistes', 'Offre autre ou piste'], ['notes', 'Notes']].forEach(([k, nom]) => { if ($('vue-' + k)) return;
    const s = document.createElement('section'); s.id = 'vue-' + k; s.setAttribute('aria-label', nom); apres.parentNode.insertBefore(s, apres.nextSibling); });
}
async function tbCharger(k) {
  const e = tb[k]; if (e.charge) return; e.charge = true; tbRendre(k);
  try {
    const j = await appel({ action: 'tableur', op: 'lire', onglet: tbDef(k)[4] }, { contrat: false });
    const t = x => String(x === undefined || x === null ? '' : x);
    if (k === 'alertes') {   // V.0.0.8.0 : zone Alertes (onglet « 🚦 Alertes deux grilles »), les FORTES d'abord
      if (!Array.isArray(j.alertes)) throw Object.assign(new Error('action inconnue'), { reponse: j });
      e.donnees = { lu: Date.now(), jour: t(j.jour), titre: t(j.titre).slice(0, 80), explication: '', cartes: [],
        alertes: j.alertes.slice(0, 100).map(a => { const o = { niveau: a && a.niveau === 'forte' ? 'forte' : 'surveiller' }; ['valeur', 'code', 'poche', 'cours', 'signal', 'score', 'prospectif', 'pourquoi', 'maj'].forEach(f => { o[f] = t(a && a[f]).slice(0, 400); }); return o; })
          .sort((a, b) => (a.niveau === 'forte' ? 0 : 1) - (b.niveau === 'forte' ? 0 : 1)) };
      store.ecrire('tableur_' + k, e.donnees, true); e.etat = 'ok'; e.code = ''; e.msg = ''; e.charge = false; e.quand = Date.now(); tbRendre(k); tbPastille(); tbEnvoyerVues(); return;
    }
    if (!Array.isArray(j.cartes)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    e.donnees = { lu: Date.now(), jour: t(j.jour), titre: t(j.titre).slice(0, 80), explication: t(j.explication).slice(0, 500),
      cartes: j.cartes.slice(0, 200).map(c => { const o = {}; ['valeur', 'code', 'cours', 'var_jour', 'ecart_haut', 'ecart_moyenne', 'signal', 'score', 'fraicheur', 'pourquoi'].forEach(f => { o[f] = t(c && c[f]).slice(0, 400); });
        o.autres = (Array.isArray(c && c.autres) ? c.autres : []).slice(0, 6).map(a => ({ k: t(a && a.k).slice(0, 40), v: t(a && a.v).slice(0, 120) })); return o; }) };
    store.ecrire('tableur_' + k, e.donnees, true); e.etat = 'ok'; e.code = ''; e.msg = ''; rcx.n = 0;
  } catch (x) {   // V.0.0.7.7 : une réponse ok:false avec un « code » garde son vrai message (avant : tout affichait « pas encore branché »)
    const r = x && x.reponse; e.code = r && r.code ? String(r.code) : ''; e.msg = r && r.ok === false && r.erreur ? String(r.erreur).slice(0, 200) : '';
    e.etat = e.code ? 'erreur' : coursEtatErreur(x);
    if (e.etat === 'hors') recoPlanifier();
  }
  e.charge = false; tbRendre(k); if (k === 'alertes') tbPastille();
}
// Fiches entreprises (V.0.0.7.7) : onglet « Fiches entreprises » lu par le serveur (même action « tableur », liste blanche, lecture seule),
// jointure par le code Google Finance (comparaison exacte, sans casse). Textes posés avec textContent seulement.
const tbF = { donnees: store.lire('tableur_fiches', null), charge: false, etat: 'vide' };
const tbCodeNorm = x => String(x === undefined || x === null ? '' : x).trim().toUpperCase();
const tbFicheDe = code => { const c = tbCodeNorm(code); return c && tbF.donnees ? (tbF.donnees.fiches.find(f => tbCodeNorm(f.code) === c) || null) : null; };
async function tbChargerFiches(k) {
  if (tbF.charge) return; tbF.charge = true; tbRendre(k);
  try {
    const j = await appel({ action: 'tableur', op: 'lire', onglet: 'fiches' }, { contrat: false });
    if (!Array.isArray(j.fiches)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    const t = (x, n) => String(x === undefined || x === null ? '' : x).slice(0, n);
    tbF.donnees = { jour: t(j.jour, 20), avertissement: t(j.avertissement, 500), fiches: j.fiches.slice(0, 400).map(f => ({ code: t(f && f.code, 40), nom: t(f && f.nom, 120), poche: t(f && f.poche, 60),
      fait: t(f && f.fait, 700), pourquoi: t(f && f.pourquoi, 500), risques: t(f && f.risques, 500), pays: t(f && f.pays, 80), taille: t(f && f.taille, 30), type: t(f && f.type, 60),
      sources: t(f && f.sources, 300), a_verifier: t(f && f.a_verifier, 10) })) };
    store.ecrire('tableur_fiches', tbF.donnees, true); tbF.etat = 'ok';
  } catch (x) { tbF.etat = x && x.reponse && x.reponse.code ? 'erreur' : coursEtatErreur(x); }
  tbF.charge = false; tbRendre(k);
}
function tbOuvrirFiche(k, code) { const e = tb[k]; e.fiche = String(code); e.focusCarte = String(code); tbRendre(k); window.scrollTo && window.scrollTo(0, 0); if (!tbF.donnees || tbF.etat === 'vide') tbChargerFiches(k); }
function tbFermerFiche(k) { const e = tb[k]; e.fiche = ''; tbRendre(k); const b = [...document.querySelectorAll('#vue-marches .tb-fiche-bouton')].find(x => x.dataset.code === e.focusCarte);
  if (b) { const det = b.closest('.tb-detail'), tg = det && det.previousElementSibling; if (det && tg) { det.hidden = false; tg.setAttribute('aria-expanded', 'true'); tg.textContent = 'Masquer'; tg.setAttribute('aria-label', 'Masquer' + (tg.getAttribute('aria-label') || '').replace(/^[^:]*/, '')); } b.focus(); } }   // le détail de la carte se rouvre pour y rendre le focus
function tbFiche(k, code) {
  const e = tb[k], f = tbFicheDe(code), sec = coursEl('div', 'tb-fiche');
  const tete = coursEl('div', 'cr-tete'); const ret = coursEl('button', 'cr-maj', 'Retour à la liste'); ret.type = 'button'; ret.onclick = () => tbFermerFiche(k); tete.appendChild(ret); sec.appendChild(tete);
  if (!f) {
    const n = coursEl('p', 'cr-note', tbF.charge ? 'Chargement de la fiche…' : tbF.donnees ? 'Pas encore de fiche' : tbF.etat === 'vide' ? 'Chargement de la fiche…' : 'Pas encore de fiche : les fiches n\'ont pas pu être chargées (' + (tbF.etat === 'indispo' ? 'le serveur ne les connaît pas encore' : 'serveur injoignable ou erreur') + ').');
    n.setAttribute('role', 'status'); sec.appendChild(n); if (tbF.donnees) sec.appendChild(coursEl('p', 'tb-code', code)); return sec;
  }
  const h = coursEl('h2', 'vf-titre', f.nom || f.code); h.tabIndex = -1; h.id = 'tb-fiche-titre'; h.appendChild(coursEl('span', 'tb-code', f.code)); sec.appendChild(h);
  const badges = coursEl('div', 'tb-badges'); [f.poche, f.type, f.taille && 'Taille : ' + f.taille, f.pays].forEach(b => { if (b) badges.appendChild(coursEl('span', 'vf-amf', b)); });
  if (badges.children.length) sec.appendChild(badges);
  if (f.a_verifier.toLowerCase() === 'oui') { const a = coursEl('p', 'cr-note', 'À vérifier : cette fiche contient des éléments incertains. Contrôle les sources avant de t\'y fier.'); a.setAttribute('role', 'status'); sec.appendChild(a); }
  [['Ce que fait l\'entreprise', f.fait], ['Pourquoi elle est dans la liste', f.pourquoi], ['Risques principaux', f.risques], ['Sources', f.sources]].forEach(([n, v]) => { if (!v) return; sec.appendChild(coursEl('h3', 'vf-titre', n)); sec.appendChild(coursEl('p', '', v)); });
  sec.appendChild(coursEl('p', 'vf-info', (tbF.donnees && tbF.donnees.avertissement) || 'Information pour comprendre, jamais un conseil d\'achat ni de vente.'));
  return sec;
}
function tbOuvrir() { tbCreerVues(); tbRendre(tbOnglet); tbCharger(tbOnglet); }
function tbChoisirOnglet(k, focus) { if (!tbDef(k) || k === tbOnglet) return; tbOnglet = k; tbFiltre = 'tout'; tbRendre(k); tbCharger(k); if (focus) { const b = $('onglet-' + k); if (b) b.focus(); } }
// « Aujourd'hui » : une phrase, tirée des alertes non vues. Information seulement.
function tbPhrase() {
  const e = tb.alertes, d = e && e.donnees;
  if (!d) return !e || e.charge || e.etat === 'vide' ? 'Lecture des alertes…' : 'Alertes indisponibles pour le moment';
  const l = tbAVoir(), f = l.filter(a => a.niveau === 'forte').length, s = l.length - f;
  if (!l.length) { const p = d.alertes.filter(a => !tbEstVue(a)).length; return 'Rien à regarder' + (p ? ' · ' + p + (p > 1 ? ' alertes périmées' : ' alerte périmée') : ''); }
  return [f && f + (f > 1 ? ' fortes' : ' forte'), s && s + ' à surveiller'].filter(Boolean).join(', ');
}
const tbMajPhrase = () => { const p = $('tb-aujourdhui'); if (p) p.textContent = tbPhrase(); };
function tbMessage(k, e) {
  const nom = tbDef(k)[2];
  if (e.code === 'non_partage') return 'Le serveur ne peut pas lire le classeur : il n\'est pas encore partagé avec le compte de lecture du serveur.';
  if (e.code === 'structure') return 'Le serveur a lu l\'onglet, mais sa forme n\'est pas celle attendue.';
  if (e.code === 'indisponible') return 'La lecture du tableur est impossible pour le moment : réessaie dans une minute.';
  if (e.code && e.code !== 'non_configure') return nom + ' : ' + (e.msg || 'le serveur a répondu une erreur') + '.';
  if (e.etat === 'indispo' || e.code === 'non_configure') return 'Le tableur n\'est pas encore branché sur le serveur : ' + nom + ' sera disponible dès que le serveur connaîtra le classeur.';
  if (e.code === 'non_partage') return 'Le serveur ne peut pas lire le classeur : il n\'est pas encore partagé avec le compte de lecture du serveur.';
  if (e.code === 'structure') return 'Le serveur a lu l\'onglet, mais sa forme n\'est pas celle attendue.';
  if (e.etat === 'hors') return 'Serveur injoignable : ' + nom + ' n\'a pas pu être chargé. LIFE réessaie toute seule.';
  return 'Erreur du serveur : ' + nom + ' n\'a pas pu être chargé.';
}
// Variation : le signe est dans le texte (+ / −) ; la couleur n'est qu'un renfort.
const tbSigne = v => /^[-−–]/.test(v) ? 'baisse' : /^\+?\s*[1-9]|^\+?\s*0[.,]\d*[1-9]/.test(v) ? 'hausse' : '';
// V.0.0.9.1 : score en trois familles (décision du 16/12), jamais en rang. Le score d'intérêt est sur 100 (formule du tableur du 04/12) ; le nombre reste dans le détail.
const TB_FAM = { examiner: 'À examiner', surveiller: 'À surveiller', pas: 'Pas pour l\'instant' };
const tbNombre = v => { const n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-')); return isFinite(n) ? n : null; };
const tbFamille = s => { const n = tbNombre(s); return n === null ? '' : n >= 70 ? 'examiner' : n >= 50 ? 'surveiller' : 'pas'; };
const TB_PERIME_H = 48;   // « Périmé » = plus de 2 jours sans mise à jour (décision du 16/12) ; jugé sur la date de « Dernière mise à jour », jamais sur les mots de la colonne Fraîcheur
// Date de mise à jour lue dans le tableur : « AAAA-MM-JJ[ HH:MM] » ou « JJ/MM[/AAAA][ HH:MM] » ; sans heure, la fin de la journée (on ne périme jamais trop tôt). Inconnue ou illisible : null.
function tbDateMaj(txt) {
  const t = String(txt === undefined || txt === null ? '' : txt).trim(); let m, a, mo, j, h = null, mi = 0;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2})[:h](\d{2}))?/.exec(t))) { a = +m[1]; mo = +m[2]; j = +m[3]; if (m[4] !== undefined) { h = +m[4]; mi = +m[5]; } }
  else if ((m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?:[ T,]+(?:à\s*)?(\d{1,2})[:h](\d{2}))?/.exec(t))) { j = +m[1]; mo = +m[2]; a = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : null; if (m[4] !== undefined) { h = +m[4]; mi = +m[5]; } }
  else return null;
  if (mo < 1 || mo > 12 || j < 1 || j > 31 || (h !== null && (h > 23 || mi > 59))) return null;
  const n = new Date(); if (a === null) { a = n.getFullYear(); if (new Date(a, mo - 1, j) > n) a--; }
  const d = new Date(a, mo - 1, j, h === null ? 23 : h, h === null ? 59 : mi); return isNaN(d.getTime()) ? null : d;
}
const tbPerime = x => { const d = tbDateMaj(x && x.maj); return !!d && Date.now() - d.getTime() > TB_PERIME_H * 36e5; };
const tbLectureVieille = k => { const d = tb[k] && tb[k].donnees; return !!(d && d.lu && Date.now() - d.lu > TB_PERIME_H * 36e5); };   // la dernière lecture du serveur date de plus de 2 jours
const tbAgeTexte = lu => { const ms = Math.max(0, Date.now() - lu), mn = Math.floor(ms / 6e4), h = Math.floor(ms / 36e5);
  return ms < 6e4 ? 'Données lues à l\'instant' : mn < 60 ? 'Données d\'il y a ' + mn + ' min' : h < 48 ? 'Données d\'il y a ' + h + ' h' : 'Données d\'il y a ' + Math.floor(h / 24) + ' j'; };
let tbFiltre = 'tout', tbFt = '';   // tbFt : élément (onglet ou pastille) qui avait le focus avant la reconstruction de la vue
// En-tête collant : pastilles Tout / Fort / À surveiller / Périmé et compteur « N sur M ». cls(x) → { fort, surv, perime }.
function tbBarre(pn, tous, cls) {
  const c = tous.map(cls), nb = f => f === 'tout' ? tous.length : c.filter(x => x[f]).length;
  if (tbFiltre !== 'tout' && !nb(tbFiltre)) tbFiltre = 'tout';
  const garde = tous.filter((x, i) => tbFiltre === 'tout' || c[i][tbFiltre]);
  const bar = coursEl('div', 'tb-barre'), g = coursEl('div', 'tb-filtres'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Filtrer la liste');
  [['tout', 'Tout'], ['fort', 'Fort'], ['surv', 'À surveiller'], ['perime', 'Périmé']].forEach(([f, nom]) => {
    const b = coursEl('button', 'tb-filtre', nom + ' (' + nb(f) + ')'); b.type = 'button'; b.id = 'tb-f-' + f; b.setAttribute('aria-pressed', String(tbFiltre === f));
    b.onclick = () => { tbFiltre = f; tbRendre(tbOnglet); }; g.appendChild(b); });
  const cpt = coursEl('p', 'tb-compteur', garde.length + ' sur ' + tous.length); cpt.setAttribute('role', 'status');
  bar.appendChild(g); bar.appendChild(cpt); pn.appendChild(bar);
  return { garde, apres: () => { if (/^tb-f-/.test(tbFt) && $(tbFt)) $(tbFt).focus({ preventScroll: true }); } };
}
const tbFamilles = () => coursEl('p', 'tb-familles', 'Le score est rangé en trois familles : À examiner (70 et plus), À surveiller (50 à 69), Pas pour l\'instant (moins de 50). Information seulement.');
// Mini-graphique : écarts au plus haut et à la moyenne (barres SVG, sans style en ligne) ; le texte équivalent est dans aria-label et dans la liste des chiffres.
function tbGraphe(c) {
  const l = [['Plus haut', c.ecart_haut], ['Moyenne', c.ecart_moyenne]].map(([n, v]) => [n, v, tbNombre(v)]).filter(x => x[2] !== null); if (!l.length) return null;
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 200 ' + l.length * 16); s.setAttribute('class', 'tb-graphe'); s.setAttribute('role', 'img');
  s.setAttribute('aria-label', 'Écarts : ' + l.map(x => x[0] + ' ' + x[1]).join(', '));
  const ax = document.createElementNS(NS, 'line'); [['x1', 100], ['x2', 100], ['y1', 0], ['y2', l.length * 16]].forEach(([k, v]) => ax.setAttribute(k, v)); ax.setAttribute('class', 'tb-axe'); s.appendChild(ax);
  l.forEach(([n, v, x], i) => {
    const w = Math.round(Math.min(Math.abs(x), 50) / 50 * 95), r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x < 0 ? 100 - w : 100); r.setAttribute('y', i * 16 + 3); r.setAttribute('width', w); r.setAttribute('height', 10); r.setAttribute('class', 'tb-rect ' + (x < 0 ? 'tb-baisse' : 'tb-hausse')); s.appendChild(r);
    const t = document.createElementNS(NS, 'text'); t.setAttribute('x', x < 0 ? 104 : 96); t.setAttribute('y', i * 16 + 12); t.setAttribute('text-anchor', x < 0 ? 'start' : 'end'); t.setAttribute('class', 'tb-lib'); t.textContent = n; s.appendChild(t);
  });
  return s;
}
// V.0.0.9.0 : carte compacte (valeur, code, signal en texte, score, variation du jour) ; le reste est dans le détail, qu'un bouton déplie (aria-expanded).
let tbNum = 0;
function tbDeplier(li, detail, nom) {
  const id = 'tb-detail-' + (++tbNum); detail.id = id; detail.hidden = true;
  const b = coursEl('button', 'tb-deplier', 'Détails'); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', id); b.setAttribute('aria-label', 'Détails : ' + (nom || ''));
  b.onclick = () => { const ouvert = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(ouvert)); detail.hidden = !ouvert; b.textContent = ouvert ? 'Masquer' : 'Détails'; b.setAttribute('aria-label', b.textContent + ' : ' + (nom || '')); };
  li.appendChild(b); li.appendChild(detail);
}
function tbCarte(c, k) {
  const li = coursEl('li', 'vf-art tb-carte' + (tbLectureVieille(k) ? ' tb-perime' : '')), t = coursEl('strong', '', c.valeur);
  if (c.code) t.appendChild(coursEl('span', 'tb-code', c.code));
  li.appendChild(t);
  const badges = coursEl('div', 'tb-badges');
  if (c.signal) badges.appendChild(coursEl('span', 'vf-amf', c.signal));
  if (tbFamille(c.score)) badges.appendChild(coursEl('span', 'vf-amf tb-fam', TB_FAM[tbFamille(c.score)]));
  if (c.var_jour) badges.appendChild(coursEl('span', 'tb-var ' + (tbSigne(c.var_jour) ? 'tb-' + tbSigne(c.var_jour) : ''), 'Jour : ' + c.var_jour));
  if (badges.children.length) li.appendChild(badges);
  const det = coursEl('div', 'tb-detail');
  if (c.score) det.appendChild(coursEl('small', '', 'Score : ' + c.score));
  const dl = coursEl('dl', 'tb-chiffres');
  [['Cours', c.cours, ''], ['Var. jour', c.var_jour, tbSigne(c.var_jour)], ['Écart au plus haut', c.ecart_haut, tbSigne(c.ecart_haut)], ['Écart à la moyenne', c.ecart_moyenne, tbSigne(c.ecart_moyenne)]]
    .forEach(([n, v, s]) => { if (!v) return; const d = coursEl('div', 'tb-ch'); d.appendChild(coursEl('dt', '', n)); d.appendChild(coursEl('dd', s ? 'tb-' + s : '', v)); dl.appendChild(d); });
  if (dl.children.length) det.appendChild(dl);
  { const gr = tbGraphe(c); if (gr) det.appendChild(gr); }
  if (c.fraicheur) det.appendChild(coursEl('small', '', 'Fraîcheur : ' + c.fraicheur));
  if (c.pourquoi) det.appendChild(coursEl('p', '', c.pourquoi));
  c.autres.forEach(a => det.appendChild(coursEl('small', '', a.k + ' : ' + a.v)));
  if (c.code) { const b = coursEl('button', 'tb-ecarter tb-fiche-bouton', 'Voir la fiche'); b.type = 'button'; b.dataset.code = c.code; b.setAttribute('aria-label', 'Voir la fiche de ' + c.valeur); b.onclick = () => tbOuvrirFiche(k, c.code); det.appendChild(b); }
  tbDeplier(li, det, c.valeur);
  return li;
}
function tbRendre(k) {
  const v = $('vue-marches'); if (!v || !document.body.classList.contains('marches')) return;
  if (k !== tbOnglet) { tbMajPhrase(); return; }   // une lecture arrivée pour un autre onglet : seule la phrase du haut peut changer
  const e = tb[k], d = e.donnees, def = tbDef(k), ft = document.activeElement && /^(onglet|tb-f)-/.test(document.activeElement.id) && v.contains(document.activeElement) ? document.activeElement.id : '';
  tbFt = ft;
  v.textContent = '';
  if (e.fiche) { v.appendChild(tbFiche(k, e.fiche)); const h = $('tb-fiche-titre'); if (h) h.focus(); return; }
  const tete = coursEl('div', 'cr-tete'); tete.appendChild(boutonRetour());
  const maj = coursEl('button', 'cr-maj', e.charge ? 'Chargement…' : 'Actualiser'); maj.type = 'button'; maj.disabled = e.charge; maj.onclick = () => tbCharger(k); tete.appendChild(maj);
  v.appendChild(tete);
  const ph = coursEl('p', 'tb-aujourdhui', tbPhrase()); ph.id = 'tb-aujourdhui'; ph.setAttribute('role', 'status'); v.appendChild(ph);
  const onglets = coursEl('div', 'tb-onglets'); onglets.setAttribute('role', 'tablist'); onglets.setAttribute('aria-label', 'Marchés');
  TUILES_TABLEUR.forEach(([ok, id, nom]) => {
    const b = coursEl('button', 'tb-onglet', nom); b.type = 'button'; b.id = id; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(ok === k)); b.setAttribute('aria-controls', 'tb-panneau'); b.tabIndex = ok === k ? 0 : -1;
    b.onclick = () => tbChoisirOnglet(ok, true);
    b.onkeydown = ev => { const i = TUILES_TABLEUR.findIndex(t => t[0] === ok), n = TUILES_TABLEUR.length, j = ev.key === 'ArrowRight' ? (i + 1) % n : ev.key === 'ArrowLeft' ? (i + n - 1) % n : -1; if (j >= 0) { ev.preventDefault(); tbChoisirOnglet(TUILES_TABLEUR[j][0], true); } };
    onglets.appendChild(b);
  });
  v.appendChild(onglets);
  if (ft && $(ft)) $(ft).focus({ preventScroll: true });   // une relecture ne fait pas perdre le focus de l'onglet
  const pn = coursEl('div', 'tb-panneau'); pn.id = 'tb-panneau'; pn.setAttribute('role', 'tabpanel'); pn.setAttribute('aria-labelledby', 'onglet-' + k); v.appendChild(pn);
  if (e.etat !== 'ok' && e.etat !== 'vide') {
    const note = coursEl('p', 'cr-note', d && e.etat === 'hors' ? 'Serveur injoignable : la dernière lecture gardée sur cet appareil est affichée. LIFE réessaie toute seule.' : tbMessage(k, e)); note.setAttribute('role', 'status'); pn.appendChild(note);
  } else if (e.charge && !d) { const n = coursEl('p', 'cr-note', 'Chargement du tableur…'); n.setAttribute('role', 'status'); pn.appendChild(n); }
  if (d && d.lu) {   // V.0.0.9.2 : chaque vue garde sa dernière lecture et en dit l'âge
    const suite = tbLectureVieille(k) ? ' : plus de 2 jours, ' + (k === 'alertes' ? 'alertes neutralisées' : 'cartes grisées') : '';
    const ag = coursEl('p', 'tb-age' + (suite ? ' tb-vieux' : ''), tbAgeTexte(d.lu) + suite); ag.dataset.lu = d.lu; pn.appendChild(ag);
  }
  if (!d) return;
  if (k === 'alertes') { tbRendreAlertes(pn, d, def); return; }
  pn.appendChild(coursEl('h2', 'vf-titre', def[2] + ' — ' + d.cartes.length + (d.cartes.length > 1 ? ' valeurs' : ' valeur')));
  if (d.jour) pn.appendChild(coursEl('p', 'vf-date', 'Tableur « ' + d.titre + ' », lu le ' + coursDate(d.jour)));
  if (d.explication) pn.appendChild(coursEl('p', 'vf-sources', d.explication));
  pn.appendChild(tbFamilles());
  const fb = tbBarre(pn, d.cartes, c => ({ fort: tbFamille(c.score) === 'examiner', surv: tbFamille(c.score) === 'surveiller', perime: tbPerime(c) })); fb.apres();
  const ul = coursEl('ul', 'vf-liste'); ul.setAttribute('aria-label', def[2]);
  if (!d.cartes.length) ul.appendChild(coursEl('li', 'cr-vide', 'Aucune valeur dans cet onglet.'));
  fb.garde.forEach(c => ul.appendChild(tbCarte(c, k)));
  pn.appendChild(ul);
  pn.appendChild(coursEl('p', 'vf-info', 'Information seulement : lecture du tableur, rien n\'est modifié ni conseillé.'));
}
// Zone Alertes (V.0.0.8.0) : une carte par valeur en alerte, les FORTES d'abord, étiquette de niveau en toutes lettres (la couleur n'est qu'un renfort).
// V.0.0.8.7 : bouton « Vu » : l'alerte disparaît de la liste et de la pastille, sur CET appareil (400 au plus). Elle revient seulement si
// son niveau ou son signal change (nouvelle situation). « Réafficher » remet les alertes vues.
const TB_VUES_JOURS = 30;
const tbVues = (() => { const d = store.lire('alertes_vues', {}), o = {}, lim = Date.now() - TB_VUES_JOURS * 864e5;   // gardées 30 jours seulement
  if (d && typeof d === 'object' && !Array.isArray(d)) Object.keys(d).forEach(k => { if (+d[k] > lim) o[k] = +d[k]; }); return o; })();
// V.0.0.8.8 (décision du 2026-12-15, « tous les appareils ») : « Vu » est enregistré dans la carte (document meta/alertes_vues, par le serveur, action a_valider)
// et l'alerte disparaît sur tous les appareils. Cet appareil garde une copie (hors ligne, ou serveur injoignable) ; ce qui n'a pas pu partir attend dans
// « alertes_vues_att » (clés à envoyer, ou « * » = réafficher) et repart au prochain chargement. Rien n'est jamais envoyé ailleurs que dans la carte.
const tbAtt = (() => { const d = store.lire('alertes_vues_att', []); return Array.isArray(d) ? d.filter(x => typeof x === 'string' && x.length <= 200).slice(0, 200) : []; })();
const tbCleAlerte = a => [a.code || a.valeur || '', a.niveau || '', a.signal || ''].join('|');
const tbEstVue = a => Object.prototype.hasOwnProperty.call(tbVues, tbCleAlerte(a));
const tbVivante = a => !tbPerime(a) && !tbLectureVieille('alertes');   // une alerte périmée (ou lue il y a plus de 2 jours) est neutralisée : ni pastille, ni phrase du jour
const tbAVoir = () => { const d = tb.alertes && tb.alertes.donnees; return d && Array.isArray(d.alertes) ? d.alertes.filter(a => !tbEstVue(a) && tbVivante(a)) : []; };
const tbGarderVues = () => { store.ecrire('alertes_vues', tbVues, true); store.ecrire('alertes_vues_att', tbAtt, true); majFileAtt(); };
let tbVuesOccupe = false;
async function tbEnvoyerVues() {   // envoie ce qui attend, puis relit la liste de la carte (union avec ce qui reste en attente) ; silencieux si le serveur ne répond pas
  if (tbVuesOccupe) return; tbVuesOccupe = true;
  try {
    while (tbAtt.length) {
      const k = tbAtt[0];
      await appel(k === '*' ? { action: 'a_valider', op: 'alertes_reafficher' } : { action: 'a_valider', op: 'alerte_vue', cle: k }, { contrat: false });
      tbAtt.shift(); store.ecrire('alertes_vues_att', tbAtt, true); majFileAtt();
    }
    const j = await appel({ action: 'a_valider', op: 'alertes_liste' }, { contrat: false });
    if (!j || !Array.isArray(j.vues)) return;
    Object.keys(tbVues).forEach(k => delete tbVues[k]);
    j.vues.forEach(v => { if (v && typeof v.id === 'string' && v.id.length <= 200 && +v.t > Date.now() - TB_VUES_JOURS * 864e5) tbVues[v.id] = +v.t; });
    tbAtt.forEach(k => { if (k !== '*') tbVues[k] = Date.now(); });
    tbGarderVues(); tbRendre('alertes'); tbPastille();
  } catch (e) { /* hors ligne ou serveur en retard : la copie de cet appareil sert, l'envoi repart au prochain chargement */ }
  tbVuesOccupe = false;
}
function tbMarquerVue(a) {
  const k = tbCleAlerte(a); tbVues[k] = Date.now();
  const cles = Object.keys(tbVues); if (cles.length > 400) cles.sort((x, y) => tbVues[x] - tbVues[y]).slice(0, cles.length - 400).forEach(c => delete tbVues[c]);
  if (k.length <= 200 && !tbAtt.includes(k)) tbAtt.push(k);
  tbGarderVues(); tbRendre('alertes'); tbPastille(); tbEnvoyerVues(); recoPlanifier();
}
function tbReafficher() { Object.keys(tbVues).forEach(k => delete tbVues[k]); tbAtt.length = 0; tbAtt.push('*'); tbGarderVues(); tbRendre('alertes'); tbPastille(); tbEnvoyerVues(); }
const tbNbFortes = () => tbAVoir().filter(a => a.niveau === 'forte').length;
function tbPastille() {   // pastille sur la tuile Alertes : nombre de FORTES (cachée à 0, ou quand la vue est ouverte)
  const b = $('tuile-marches'); if (!b) return;
  const n = tbNbFortes(); let x = b.querySelector('.badge');
  if (n && !x) { x = document.createElement('span'); x.className = 'badge'; x.setAttribute('aria-hidden', 'true'); b.appendChild(x); }
  if (x) { if (n) x.textContent = n > 99 ? '99+' : n; else x.remove(); }
  b.setAttribute('aria-label', 'Marchés' + (n ? ', ' + n + ' forte' + (n > 1 ? 's' : '') : ''));
}
function tbCarteAlerte(a, k) {
  const forte = a.niveau === 'forte', vieille = !tbVivante(a), li = coursEl('li', 'vf-art tb-carte tb-alerte ' + (vieille ? 'tb-perime' : forte ? 'tb-forte' : 'tb-surveiller')), t = coursEl('strong', '', a.valeur);
  if (a.code) t.appendChild(coursEl('span', 'tb-code', a.code));
  li.appendChild(t);
  const badges = coursEl('div', 'tb-badges'); badges.appendChild(coursEl('span', 'vf-amf tb-niveau', vieille ? '⚪ PÉRIMÉE (' + (forte ? 'forte' : 'à surveiller') + ')' : forte ? '🔴 FORTE' : '🟠 À SURVEILLER'));
  [a.poche, a.signal && 'Signal : ' + a.signal].forEach(x => { if (x) badges.appendChild(coursEl('span', 'vf-amf', x)); });
  if (tbFamille(a.score)) badges.appendChild(coursEl('span', 'vf-amf tb-fam', TB_FAM[tbFamille(a.score)]));
  li.appendChild(badges);
  const det = coursEl('div', 'tb-detail');
  if (a.score || a.prospectif) det.appendChild(coursEl('small', '', [a.score && 'Intérêt : ' + a.score, a.prospectif && 'Prospectif : ' + a.prospectif].filter(Boolean).join(' · ')));
  if (a.cours) { const dl = coursEl('dl', 'tb-chiffres'), d = coursEl('div', 'tb-ch'); d.appendChild(coursEl('dt', '', 'Cours')); d.appendChild(coursEl('dd', '', a.cours)); dl.appendChild(d); det.appendChild(dl); }
  if (a.pourquoi) det.appendChild(coursEl('p', '', a.pourquoi));
  if (a.maj) det.appendChild(coursEl('small', '', 'Cours mis à jour : ' + a.maj));
  if (a.code) { const b = coursEl('button', 'tb-ecarter tb-fiche-bouton', 'Voir la fiche'); b.type = 'button'; b.dataset.code = a.code; b.setAttribute('aria-label', 'Voir la fiche de ' + a.valeur); b.onclick = () => tbOuvrirFiche(k, a.code); det.appendChild(b); }
  tbDeplier(li, det, a.valeur);
  const vu = coursEl('button', 'cd-oui tb-vu', 'Vu'); vu.type = 'button'; vu.setAttribute('aria-label', 'Vu : retirer l\'alerte ' + (a.valeur || '')); vu.onclick = () => tbMarquerVue(a); const act = coursEl('div', 'cd-actions'); act.appendChild(vu); li.appendChild(act);
  return li;
}
function tbRendreAlertes(v, d, def) {
  const lst = d.alertes.filter(a => !tbEstVue(a)), n = lst.length, f = tbNbFortes(), nv = d.alertes.length - n, vives = lst.filter(tbVivante).length, p = n - vives;
  v.appendChild(coursEl('h2', 'vf-titre', def[2] + ' — ' + (n ? f + ' forte' + (f > 1 ? 's' : '') + ', ' + (vives - f) + ' à surveiller' + (p ? ', ' + p + ' périmée' + (p > 1 ? 's' : '') : '') : 'aucune alerte')));
  if (d.jour) v.appendChild(coursEl('p', 'vf-date', 'Tableur « ' + d.titre + ' », lu le ' + coursDate(d.jour)));
  v.appendChild(tbFamilles());
  const fb = tbBarre(v, lst, a => ({ fort: a.niveau === 'forte' && tbVivante(a), surv: a.niveau !== 'forte' && tbVivante(a), perime: !tbVivante(a) })); fb.apres();
  const ul = coursEl('ul', 'vf-liste'); ul.setAttribute('aria-label', def[2]);
  if (!n) ul.appendChild(coursEl('li', 'cr-vide', nv ? 'Tu as tout vu.' : 'Aucune alerte pour le moment.'));
  fb.garde.forEach(a => ul.appendChild(tbCarteAlerte(a, 'alertes')));
  v.appendChild(ul);
  if (nv) { const r = coursEl('button', 'tb-ecarter tb-reafficher', 'Réafficher les ' + nv + ' alerte' + (nv > 1 ? 's' : '') + ' vue' + (nv > 1 ? 's' : '')); r.type = 'button'; r.onclick = tbReafficher; v.appendChild(r); }
  v.appendChild(coursEl('p', 'vf-info', 'Information seulement : lecture du tableur, rien n\'est modifié ni conseillé. Une alerte FORTE qui apparaît te prévient aussi par notification (si elles sont activées).'));
}
tbCreerVues(); majFileAtt();
setTimeout(() => { if (fileAtt.length) recoEssayer(); }, 3000);   // au lancement : ce qui attendait encore est rejoué
setInterval(() => { document.querySelectorAll('.tb-age').forEach(p => { const lu = +p.dataset.lu; if (lu) p.textContent = tbAgeTexte(lu) + (p.classList.contains('tb-vieux') ? p.textContent.slice(p.textContent.indexOf(' : ')) : ''); }); }, 60000);
// La pastille « FORTES » doit être à jour sans ouvrir la vue : une lecture au lancement et au retour sur l'app (au plus une toutes les 10 min), lecture seule.
const tbRafraichirAlertes = () => { const e = tb.alertes; if (e && !e.charge && document.visibilityState === 'visible' && (!e.quand || Date.now() - e.quand > 600000)) { e.quand = Date.now(); tbCharger('alertes'); } };
setTimeout(tbRafraichirAlertes, 2500);
document.addEventListener('visibilitychange', tbRafraichirAlertes);
// V.0.0.9.3 : la vue Marchés ouverte se relit toute seule (onglet affiché) toutes les 10 minutes, et au retour sur l'app, sans geste.
const tbRelu = {};   // dernière relecture demandée par onglet (succès ou non : jamais plus d'une demande automatique toutes les 10 minutes)
const tbRafraichirOuvert = () => { const k = tbOnglet, e = tb[k]; if (!document.body.classList.contains('marches') || document.visibilityState !== 'visible' || !e || e.charge) return;
  const der = Math.max(tbRelu[k] || 0, (e.donnees && e.donnees.lu) || 0); if (Date.now() - der > 600000) { tbRelu[k] = Date.now(); tbCharger(k); } };
setInterval(tbRafraichirOuvert, 60e3);
document.addEventListener('visibilitychange', tbRafraichirOuvert);
// ---------- À valider (V.0.0.7.6 ; réunit en V.0.0.7.9 carte de vie, viager et side business, MÊME système de validation) ----------
// Trois provenances, mêmes cartes, mêmes boutons Accepter / Plus tard / Non, une étiquette et des filtres comme dans Offres :
//  - « Carte de vie » : les propositions de la carte (document meta/propositions de carte.json ; action serveur a_valider, LIFE ne parle jamais à GitHub) ;
//  - « Viager » : les annonces collectées par la veille viager (action viager) ; Accepter = gardée, Non = écartée ;
//  - « Side business » : les idées de l'onglet idees_business (action side_business) ; Accepter = validée, Non = refusée.
// Les offres d'emploi restent dans la tuile « Offres ». Le serveur n'écrit que le statut et les notes d'UNE ligne ; rien n'est contacté ni lancé.
// Textes posés avec textContent ; liens https seulement. Hors ligne : les dernières listes sont gardées, mais décider demande le serveur.
const AV_PROV = { carte: 'Carte de vie', viager: 'Viager', sidebiz: 'Side business', marches: 'Marchés publics' };
const av = { donnees: store.lire('aValider2', null), etats: {}, codes: {}, charge: false, occupe: {}, msg: '', filtre: 'toutes' };
const AV_CHAMPS = ['id', 'type', 'type_nom', 'titre', 'texte', 'pourquoi', 'source', 'espace', 'horizon'];
const avT = x => String(x === undefined || x === null ? '' : x);
const avHttps = x => /^https:\/\/[^\s"'<>]+$/.test(avT(x)) ? avT(x) : '';
function avNettoyer(l) {
  return (Array.isArray(l) ? l : []).filter(p => p && p.id).slice(0, 100).map(p => { const o = { src: 'carte' }; AV_CHAMPS.forEach(f => { o[f] = avT(p[f]).slice(0, 700); });
    o.plus_tard = p.plus_tard === true; o.espaces = (Array.isArray(p.espaces) ? p.espaces : []).slice(0, 12).map(x => avT(x).slice(0, 80));
    o.options = (Array.isArray(p.options) ? p.options : []).slice(0, 8).map(x => avT(x).slice(0, 160)); o.lien = avHttps(p.lien); return o; });
}
function avCarteBase(src, id, titre, detail, pourquoi, lien, plusTard, source) {
  return { src, id, type: '', type_nom: AV_PROV[src], titre: avT(titre).slice(0, 300), texte: '', pourquoi: avT(pourquoi).slice(0, 700), source: avT(source).slice(0, 60), espace: avT(detail).slice(0, 300), horizon: '',
    plus_tard: plusTard === true, espaces: [], options: [], lien: avHttps(lien) };
}
const AV_SOURCES = [
  { cle: 'carte', async charger() {
    const j = await appel({ action: 'a_valider', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.propositions)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    return { propositions: avNettoyer(j.propositions), anciennes: avNettoyer(j.anciennes), jour: avT(j.jour) };
  } },
  { cle: 'viager', async charger() {
    const j = await appel({ action: 'viager', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.liste)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    return j.liste.filter(a => a && /^[A-Za-z0-9_.\-]{1,100}$/.test(avT(a.id))).slice(0, 150).map(a => avCarteBase('viager', avT(a.id),
      [avT(a.commune), avT(a.type_bien)].filter(Boolean).join(' · ') || 'Annonce viager',
      [a.departement ? 'Dép. ' + avT(a.departement) : '', a.surface_m2 ? avT(a.surface_m2) + ' m²' : '', a.bouquet_eur ? 'Bouquet : ' + avT(a.bouquet_eur) + ' €' : '', a.rente_mensuelle_eur ? 'Rente : ' + avT(a.rente_mensuelle_eur) + ' €/mois' : '',
        avT(a.occupation), a.age ? 'crédirentier ' + avT(a.age) + ' ans' : '', a.date ? 'détectée le ' + avT(a.date) : ''].filter(Boolean).join(' · '),
      a.vigilance ? 'À vérifier : ' + avT(a.vigilance) : '', a.lien, a.plus_tard, a.source));
  } },
  // V.0.0.8.8 (décision du 2026-12-15) : marchés publics (BOAMP, onglet prospection). « Valider » = je réponds : le marché passe en « Candidature » et un rappel
  // est créé avant la date limite de remise (action serveur « marches »). Un marché dont la date limite est passée disparaît. Rien n'est envoyé ni déposé.
  { cle: 'marches', async charger() {
    const j = await appel({ action: 'marches', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.liste)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    return j.liste.filter(m => m && /^BOAMP-[A-Za-z0-9_.\-]{1,60}$/.test(avT(m.id)) && !(/^\d{4}-\d{2}-\d{2}$/.test(avT(m.limite)) && avT(m.limite) < offsAujourdhui())).slice(0, 100).map(m => avCarteBase('marches', avT(m.id), avT(m.structure) || 'Marché public',
      [m.ville ? 'Dép. ' + avT(m.ville) : '', m.limite ? 'réponse avant le ' + avT(m.limite) : 'pas de date limite indiquée', m.score ? 'score ' + avT(m.score) : ''].filter(Boolean).join(' · '),
      avT(m.detail), m.lien, false, 'BOAMP'));
  } },
  { cle: 'sidebiz', async charger() {
    const j = await appel({ action: 'side_business', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.liste)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    return j.liste.filter(i => i && /^[A-Za-z0-9_.\-]{1,60}$/.test(avT(i.id)) && avT(i.idee)).slice(0, 100).map(i => avCarteBase('sidebiz', avT(i.id), i.idee,
      i.score ? 'Score : ' + avT(i.score) + '/100' : '', [i.resultat ? 'Test : ' + avT(i.resultat) : '', avT(i.notes)].filter(Boolean).join(' · '), '', i.plus_tard, ''));
  } },
];
async function avCharger() {
  if (av.charge) return; av.charge = true; avRendre();
  const d = av.donnees || { carte: { propositions: [], anciennes: [], jour: '' }, viager: [], sidebiz: [], marches: [] };
  await Promise.all(AV_SOURCES.map(async s => {
    try { d[s.cle] = await s.charger(); av.etats[s.cle] = 'ok'; av.codes[s.cle] = ''; }
    catch (e) { av.codes[s.cle] = e && e.reponse && e.reponse.code ? String(e.reponse.code) : ''; av.etats[s.cle] = coursEtatErreur(e); }
  }));
  av.donnees = d; store.ecrire('aValider2', d, true);
  av.charge = false; avRendre();
}
function avOuvrir() { av.msg = ''; avRendre(); avCharger(); }
const avCle = p => p.src + ':' + p.id;
const avTout = () => { const d = av.donnees; return d ? (d.carte ? d.carte.propositions.concat(d.carte.anciennes) : []).concat(d.viager || [], d.sidebiz || [], d.marches || []) : []; };
function avRetirer(p) {
  const d = av.donnees; if (!d) return;
  if (p.src === 'carte') { d.carte.propositions = d.carte.propositions.filter(x => x.id !== p.id); d.carte.anciennes = d.carte.anciennes.filter(x => x.id !== p.id); }
  else d[p.src] = d[p.src].filter(x => x.id !== p.id);
  store.ecrire('aValider2', d, true);
}
async function avDecider(p, etat, texte) {
  const k = avCle(p); if (av.occupe[k]) return; av.occupe[k] = true; av.msg = ''; avRendre();
  try {
    const demande = p.src === 'carte' ? { action: 'a_valider', op: 'decider', id: p.id, etat, texte: etat === 'acceptee' ? texte : undefined }
      : p.src === 'marches' ? { action: 'marches', op: etat === 'acceptee' ? 'valider' : 'ecarter', id: p.id }
      : { action: p.src === 'viager' ? 'viager' : 'side_business', op: 'decider', id: p.id, etat };
    const j = await appel(demande, { contrat: false });
    if (etat === 'plus_tard' && p.src !== 'carte') { p.plus_tard = true; store.ecrire('aValider2', av.donnees, true); } else avRetirer(p);
    av.msg = String(j.message || 'Fait.');
  } catch (e) { av.msg = String((e && e.reponse && e.reponse.erreur) || 'Impossible pour l\'instant : réessaie dans une minute.'); }
  delete av.occupe[k]; avRendre();
}
function avMessage(cle) {
  const e = av.etats[cle], c = av.codes[cle], nom = AV_PROV[cle];
  if (e === 'indispo' || c === 'non_configure') return cle === 'carte' ? 'À valider n\'est pas encore branché : le serveur n\'a pas encore le droit de lire la carte (jeton à poser sur Cocon).' : nom + ' : pas encore disponible, le serveur ne connaît pas encore cette liste.';
  if (c === 'non_partage') return 'Le serveur ne peut pas lire la carte : son jeton n\'a pas accès au dépôt de données.';
  if (c === 'version') return 'La carte demande une version plus récente que celle que le serveur sait écrire.';
  if (e === 'hors') return nom + ' : le serveur ne répond pas.';
  return nom + ' n\'a pas pu être chargé : ' + (c ? 'le serveur a refusé.' : 'le serveur a répondu une erreur.');
}
function avCarte(p) {
  const li = coursEl('li', 'vf-art av-prop'), k = avCle(p), occ = !!av.occupe[k];
  li.appendChild(coursEl('small', '', [p.src === 'carte' ? p.type_nom : '', p.espace, p.horizon, p.source, p.plus_tard && p.src === 'carte' ? 'remise à plus tard' : ''].filter(Boolean).join(' · ')));
  if (p.titre) { const t = coursEl('strong', '', p.titre); t.appendChild(coursEl('span', 'vf-amf', AV_PROV[p.src])); if (p.plus_tard && p.src !== 'carte') t.appendChild(coursEl('span', 'vf-amf', 'Plus tard')); li.appendChild(t); }
  let ed = null;
  if (p.texte) { ed = document.createElement(p.texte.length > 80 ? 'textarea' : 'input'); ed.value = p.texte; ed.className = 'av-texte'; ed.setAttribute('aria-label', 'Texte proposé, modifiable'); if (ed.tagName === 'TEXTAREA') ed.rows = 3; ed.disabled = occ; li.appendChild(ed); }
  if (p.espaces.length) li.appendChild(coursEl('p', '', 'Espaces : ' + p.espaces.join(', ')));
  if (p.options.length) li.appendChild(coursEl('p', '', 'Options : ' + p.options.join(' · ')));
  if (p.pourquoi) li.appendChild(coursEl('p', '', p.pourquoi));
  if (p.lien) { const a = document.createElement('a'); a.href = p.lien; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = p.src === 'carte' ? 'Ouvrir le lien' : 'Ouvrir'; li.appendChild(a); }
  const act = coursEl('div', 'cd-actions');
  (p.src === 'marches' ? [['Valider — je réponds', 'cd-oui', 'acceptee'], ['Écarter', 'cd-non', 'refusee']] : [['Accepter', 'cd-oui', 'acceptee'], ['Plus tard', '', 'plus_tard'], ['Non', 'cd-non', 'refusee']]).forEach(([n, c, etat]) => {
    const b = coursEl('button', c, occ ? 'Un instant…' : n); b.type = 'button'; b.disabled = occ; b.setAttribute('aria-label', n + ' : ' + (p.titre || p.texte || p.type_nom));
    b.onclick = () => avDecider(p, etat, ed ? ed.value.trim() : undefined); act.appendChild(b); });
  li.appendChild(act);
  return li;
}
function avRendre() {
  const d = av.donnees, tout = avTout(), n = tout.length, b = $('valider');
  if (b) { let x = b.querySelector('.badge'); if (n && !x) { x = document.createElement('span'); x.className = 'badge'; x.setAttribute('aria-hidden', 'true'); b.appendChild(x); } if (x) { if (n) x.textContent = n > 99 ? '99+' : n; else x.remove(); }
    b.setAttribute('aria-label', 'À valider' + (n ? ', ' + n + ' en attente' : '')); }
  const v = $('vue-valider'); if (!v || !document.body.classList.contains('valider')) return;
  v.textContent = '';
  const tete = coursEl('div', 'cr-tete'); tete.appendChild(boutonRetour());
  const maj = coursEl('button', 'cr-maj', av.charge ? 'Chargement…' : 'Actualiser'); maj.type = 'button'; maj.disabled = av.charge; maj.onclick = avCharger; tete.appendChild(maj);
  v.appendChild(tete);
  AV_SOURCES.forEach(s => { const e = av.etats[s.cle]; if (e && e !== 'ok') {
    const note = coursEl('p', 'cr-note', d && e === 'hors' ? AV_PROV[s.cle] + ' : hors ligne, dernière liste gardée sur cet appareil (décider demande le serveur).' : avMessage(s.cle)); note.setAttribute('role', 'status'); v.appendChild(note); } });
  if (av.charge && !d) { const c = coursEl('p', 'cr-note', 'Chargement…'); c.setAttribute('role', 'status'); v.appendChild(c); }
  if (av.msg) { const m = coursEl('p', 'cr-note', av.msg); m.setAttribute('role', 'status'); v.appendChild(m); }
  if (!d) return;
  const nb = k => tout.filter(p => p.src === k).length;
  if (av.filtre !== 'toutes' && !AV_PROV[av.filtre]) av.filtre = 'toutes';
  const vues = av.filtre === 'toutes' ? tout : tout.filter(p => p.src === av.filtre);
  v.appendChild(coursEl('h2', 'vf-titre', n ? 'À valider — ' + n + (n > 1 ? ' propositions' : ' proposition') : 'À valider — rien en attente'));
  v.appendChild(coursEl('p', 'vf-date', 'Un seul système pour tout ce qui n\'est pas une offre d\'emploi : propositions de la carte de vie (mêmes que dans la carte), annonces viager, idées de side business, marchés publics (Valider = je réponds : « Candidature » et un rappel avant la date limite). Accepter, Plus tard ou Non : rien n\'est envoyé ni contacté.'));
  const corps = coursEl('div', 'of-corps'), fl = coursEl('div', 'of-filtres'); fl.setAttribute('role', 'group'); fl.setAttribute('aria-label', 'Filtrer par provenance');
  [['toutes', 'Toutes', n]].concat(Object.keys(AV_PROV).map(k => [k, AV_PROV[k], nb(k)])).forEach(([k, nom, c]) => {
    const bt = coursEl('button', 'of-filtre', nom + ' (' + c + ')'); bt.type = 'button'; bt.setAttribute('aria-pressed', String(av.filtre === k)); bt.onclick = () => { av.filtre = k; avRendre(); }; fl.appendChild(bt); });
  corps.appendChild(fl);
  const ul = coursEl('ul', 'vf-liste of-liste'); ul.setAttribute('aria-label', 'Propositions à valider');
  const anc = d.carte ? d.carte.anciennes : [], ancIds = new Set(anc.map(p => avCle(p)));
  vues.filter(p => !ancIds.has(avCle(p))).forEach(p => ul.appendChild(avCarte(p)));
  corps.appendChild(ul);
  const vAnc = vues.filter(p => ancIds.has(avCle(p)));
  if (vAnc.length) { corps.appendChild(coursEl('h3', 'vf-jour', 'Plus anciennes (plus de 7 jours) · ' + vAnc.length)); const u2 = coursEl('ul', 'vf-liste'); u2.setAttribute('aria-label', 'Plus anciennes'); vAnc.forEach(p => u2.appendChild(avCarte(p))); corps.appendChild(u2); }
  if (!vues.length) ul.appendChild(coursEl('li', 'cr-vide', av.charge ? '' : 'Tout est traité. Les prochaines propositions arriveront ici.'));
  v.appendChild(corps);
}
let sigBrief = null, sigMaint = null;
function afficherVues() {
  const briefs = tousLesBriefs(), maint = messages.filter(m => m.fil === 'systeme');
  const ouvBrief = document.body.classList.contains('brief'), ouvMaint = document.body.classList.contains('maintenance');
  // Brief et Maintenance : lus quand on ouvre leur section ; sinon un petit numéro sur leur bouton.
  if (ouvBrief && briefs.length && vus.brief !== briefs[briefs.length - 1].t) { vus.brief = briefs[briefs.length - 1].t; store.ecrire('vus', vus); }
  if (ouvMaint && maint.length && vus.systeme !== maint[maint.length - 1].t) { vus.systeme = maint[maint.length - 1].t; store.ecrire('vus', vus); }
  [['brief', briefs.filter(m => m.t > (vus.brief || '')).length], ['maintenance', maint.filter(m => m.t > (vus.systeme || '')).length]].forEach(([id, n]) => {
    const b = $(id); let x = b.querySelector('.badge');
    if (!n) { if (x) x.remove(); return; }
    if (!x) { x = document.createElement('span'); x.className = 'badge'; x.setAttribute('aria-hidden', 'true'); b.appendChild(x); }
    x.textContent = n > 9 ? '9+' : n;
    b.setAttribute('aria-label', (id === 'brief' ? 'Brief du jour' : 'Maintenance') + ', ' + n + ' nouveau' + (n > 1 ? 'x' : ''));
  });
  // contenu des vues : construit seulement quand on les ouvre, et refait seulement s'il a changé
  const sb = briefs.map(b => b.id + '|' + b.texte.length).join();
  if (ouvBrief && sb !== sigBrief) { sigBrief = sb;
    const vb = $('vue-brief'); vb.textContent = ''; vb.appendChild(boutonRetour());
    if (!briefs.length) vb.insertAdjacentHTML('beforeend', POLITIQUE.createHTML('<div class="vide"><strong>Pas encore de brief</strong>Il arrive chaque matin à 7 h 50.</div>'));
    else {   // le plus récent en entier ; les précédents en dessous, par date, du plus récent au plus ancien
      vb.appendChild(carteSysteme(briefs[briefs.length - 1]));
      if (briefs.length > 1) {
        const t = document.createElement('span'); t.className = 'section'; t.textContent = 'Briefs précédents'; vb.appendChild(t);
        briefs.slice(0, -1).reverse().forEach(b => {
          const d = document.createElement('details'); d.className = 'brief-ancien';
          const r = document.createElement('summary'); r.textContent = jourLisible(b.t) + ' · ' + sobre(String(b.texte).split('\n')[0].replace(/^☀️?\s*/u, '')); d.appendChild(r);
          d.addEventListener('toggle', () => { if (d.open && !d.dataset.ouvert) { d.dataset.ouvert = '1'; d.appendChild(carteSysteme(b)); } });
          vb.appendChild(d); });
      } } }
  const sm = maint.slice(-10).map(m => m.id).join();
  if (ouvMaint && sm !== sigMaint) { sigMaint = sm;
    const vm = $('vue-maintenance'); vm.textContent = ''; vm.appendChild(boutonRetour());
    if (!maint.length) vm.insertAdjacentHTML('beforeend', POLITIQUE.createHTML('<div class="vide"><strong>Rien à signaler</strong>Le rapport du système et ses alertes arrivent ici.</div>'));
    else maint.slice(-10).forEach(m => vm.appendChild(carteSysteme(m, true)));
    vm.scrollTop = vm.scrollHeight; if (selection) marquerSelection(); }
}

// ---------- Cours (V.0.0.6.4) : cours à lire dans LIFE ; V.0.0.6.6 : une famille par sujet (demande du 29/11) ----------
// Lecture seule ; seule écriture : la marque lu / non lu. Les textes reçus sont posés avec textContent, jamais en HTML.
// Hors ligne : la liste et les derniers cours ouverts sont gardés sur l'appareil.
// Les 7 familles du serveur (scripts/cours_serveur.js) : chacune son onglet ; une famille sans cours n'a pas d'onglet,
// sauf Finance et IA, toujours là. Une famille inconnue du serveur est rangée dans Finance (comme avant).
const COURS_FAMILLES = [['finance', 'Finance', 'de finance'], ['ia', 'IA', 'd\'IA'], ['patrimoine', 'Patrimoine', 'de patrimoine'],
  ['bitcoin', 'Bitcoin', 'sur le bitcoin'], ['entreprises', 'Entreprises', 'sur les entreprises'], ['methodes', 'Méthodes', 'de méthodes de travail'],
  ['spirituel', 'Spirituel', 'de développement spirituel']];
const coursFamille = f => COURS_FAMILLES.some(x => x[0] === f) ? f : 'finance';
const coursDe = f => (COURS_FAMILLES.find(x => x[0] === f) || COURS_FAMILLES[0])[2];
const COURS_PLACE = 120000;   // caractères de texte gardés hors ligne au plus (le plus ancien part d'abord)
const cr = { liste: store.lire('cours', []), textes: store.lire('coursTextes', {}), famille: store.lire('coursFamille', 'finance'), sel: '', etat: 'vide', lecture: false, charge: false };
const coursDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(d || ''); };
const coursLu = c => c.lu === 'oui' || c.lu === true;
function coursGarder() {
  store.ecrire('cours', cr.liste, true);
  let ids = Object.keys(cr.textes).sort((a, b) => (cr.textes[b].t || 0) - (cr.textes[a].t || 0)), n = 0;
  const gardes = {}; ids.forEach(i => { n += String(cr.textes[i].texte || '').length; if (n <= COURS_PLACE) gardes[i] = cr.textes[i]; });
  cr.textes = gardes; store.ecrire('coursTextes', gardes, true);
}
const coursEtatErreur = e => /inconnue|introuvable|non support/i.test(String(e && e.message)) ? 'indispo' : e && e.reponse ? 'erreur' : 'hors';
async function coursCharger() {
  if (cr.charge) return; cr.charge = true; coursRendre();
  try {
    const j = await appel({ action: 'cours', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.cours)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    cr.liste = j.cours.filter(c => c && c.id).map(c => ({ id: String(c.id), famille: coursFamille(String(c.famille || '').toLowerCase()), numero: c.numero, date: c.date, titre: String(c.titre || ''), lu: coursLu(c) ? 'oui' : '', dispo: c.dispo !== false }));
    cr.etat = 'ok'; coursGarder();
  } catch (e) { cr.etat = coursEtatErreur(e); }
  cr.charge = false; coursRendre();
}
async function coursLire(id) {
  const c = cr.liste.find(x => x.id === id); if (!c || c.dispo === false || cr.textes[id]) return;
  cr.lecteur = id; coursRendre();
  try {
    const j = await appel({ action: 'cours', op: 'lire', id }, { contrat: false });
    const t = j.cours && typeof j.cours.texte === 'string' ? j.cours.texte : '';
    if (!t) { c.dispo = false; } else { cr.textes[id] = { t: Date.now(), texte: t }; coursGarder(); }
    cr.erreurLecture = '';
  } catch (e) { cr.erreurLecture = coursEtatErreur(e) === 'indispo' ? 'indispo' : 'hors'; }
  cr.lecteur = ''; coursRendre();
}
async function coursMarquer(id, lu) {
  const c = cr.liste.find(x => x.id === id); if (!c) return;
  const avant = c.lu; c.lu = lu ? 'oui' : ''; coursGarder(); coursRendre();
  try { await appelFile({ action: 'cours', op: 'lu', id, lu: !!lu }, 'Lu'); }
  catch (e) { c.lu = avant; coursGarder(); coursRendre(); bandeau('La marque lu / non lu n\'a pas pu être enregistrée : réessaie.', null, 5000); }
}
function coursOuvrir() { cr.lecture = false; if (!cr.sel || !cr.liste.some(c => c.id === cr.sel)) cr.sel = ''; coursRendre(); coursCharger(); }
function coursEchap() { if (cr.lecture && window.matchMedia('(max-width: 899px)').matches) { cr.lecture = false; coursRendre(); const b = $('vue-cours').querySelector('.cr-item.sel'); if (b) b.focus({ preventScroll: true }); return true; } return false; }
function coursEl(tag, classe, texte) { const e = document.createElement(tag); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; }
const MSG_COURS = { indispo: 'Les cours ne sont pas encore disponibles : le serveur ne les connaît pas encore.', hors: 'Les cours n\'ont pas pu être chargés : le serveur ne répond pas.', erreur: 'Les cours n\'ont pas pu être chargés : le serveur a répondu une erreur.' };
function coursRendre() {
  const v = $('vue-cours'); if (!v) return;
  const ouvert = document.body.classList.contains('cours'); if (!ouvert) return;
  const avantListe = v.querySelector('.cr-liste'), defil = avantListe ? avantListe.scrollTop : 0, avantOng = v.querySelector('.cr-onglets'), defilOng = avantOng ? avantOng.scrollLeft : null, aFocus = v.contains(document.activeElement) ? document.activeElement.dataset && document.activeElement.dataset.cr : '';
  v.textContent = ''; v.classList.toggle('lecture', cr.lecture);
  const tete = coursEl('div', 'cr-tete'); tete.appendChild(boutonRetour());
  const onglets = coursEl('div', 'cr-onglets'); onglets.setAttribute('role', 'group'); onglets.setAttribute('aria-label', 'Famille de cours');
  if (!COURS_FAMILLES.some(([id]) => id === cr.famille && (id === 'finance' || id === 'ia' || cr.liste.some(c => c.famille === id)))) cr.famille = 'finance';
  COURS_FAMILLES.forEach(([id, nom]) => {
    const n = cr.liste.filter(c => c.famille === id), nl = n.filter(c => !coursLu(c)).length;
    if (!n.length && id !== 'finance' && id !== 'ia') return;
    const b = coursEl('button', 'cr-fam', nom + (cr.liste.length ? ' (' + n.length + ')' : '')); b.type = 'button'; b.dataset.famille = id; b.setAttribute('aria-pressed', String(cr.famille === id));
    if (nl) { b.setAttribute('aria-label', nom + ', ' + n.length + ' cours, ' + nl + ' non lu' + (nl > 1 ? 's' : '')); }
    b.onclick = () => { cr.famille = id; store.ecrire('coursFamille', id, true); cr.sel = ''; cr.lecture = false; coursRendre(); };
    onglets.appendChild(b);
  });
  tete.appendChild(onglets);
  // V.0.0.6.7 : la rangée d'onglets défile de côté sur le téléphone : on garde sa position, sinon on montre l'onglet choisi
  requestAnimationFrame(() => { if (defilOng !== null) onglets.scrollLeft = defilOng; const s = onglets.querySelector('[aria-pressed="true"]'); if (s) { const g = s.offsetLeft - onglets.offsetLeft, d = g + s.offsetWidth; if (g < onglets.scrollLeft || d > onglets.scrollLeft + onglets.clientWidth) onglets.scrollLeft = Math.max(0, g - 16); } });
  const maj = coursEl('button', 'cr-maj', cr.charge ? 'Chargement…' : 'Actualiser'); maj.type = 'button'; maj.disabled = cr.charge; maj.onclick = coursCharger; tete.appendChild(maj);
  v.appendChild(tete);
  if (cr.etat !== 'ok' && cr.etat !== 'vide') {
    const note = coursEl('p', 'cr-note', cr.liste.length ? (cr.etat === 'indispo' ? MSG_COURS.indispo : 'Hors ligne : la liste gardée sur cet appareil est affichée.') : MSG_COURS[cr.etat]); note.setAttribute('role', 'status'); v.appendChild(note);
  }
  const corps = coursEl('div', 'cr-corps'); v.appendChild(corps);
  const liste = coursEl('ul', 'cr-liste'); liste.setAttribute('aria-label', 'Cours ' + coursDe(cr.famille));
  const lignes = cr.liste.filter(c => c.famille === cr.famille).sort((a, b) => String(b.date).localeCompare(String(a.date)) || (Number(b.numero) || 0) - (Number(a.numero) || 0));
  lignes.forEach(c => {
    const li = document.createElement('li'); const b = coursEl('button', 'cr-item' + (c.id === cr.sel ? ' sel' : '') + (coursLu(c) ? ' lu' : ''));
    b.type = 'button'; b.dataset.cr = c.id; b.dataset.id = c.id; if (c.id === cr.sel) b.setAttribute('aria-current', 'true');
    b.appendChild(coursEl('span', 'cr-pt', coursLu(c) ? '✓' : '●')); const t = coursEl('span', 'cr-txt'); t.appendChild(coursEl('small', '', 'N° ' + (c.numero === undefined ? '?' : c.numero) + ' · ' + coursDate(c.date)));
    t.appendChild(coursEl('strong', '', c.titre || 'Sans titre')); b.appendChild(t);
    b.appendChild(coursEl('span', 'cr-etat', coursLu(c) ? ' lu' : ' non lu')); b.lastChild.className = 'lecteur';
    b.onclick = () => { cr.sel = c.id; cr.lecture = true; cr.erreurLecture = ''; coursRendre(); coursLire(c.id); const r = v.querySelector('.cr-lecture h2'); if (r) r.focus({ preventScroll: true }); };
    li.appendChild(b); liste.appendChild(li);
  });
  if (!lignes.length && cr.etat !== 'indispo' && !(cr.etat === 'hors' && !cr.liste.length) && !cr.charge) liste.appendChild(coursEl('li', 'cr-vide', cr.etat === 'vide' ? '' : 'Aucun cours ' + coursDe(cr.famille) + ' pour l\'instant.'));
  corps.appendChild(liste);
  const art = coursEl('article', 'cr-lecture'); art.setAttribute('aria-label', 'Lecture du cours'); const c = cr.liste.find(x => x.id === cr.sel);
  if (!c) art.appendChild(coursEl('p', 'cr-choisir', 'Choisis un cours dans la liste.'));
  else {
    const retour = coursEl('button', 'retour cr-retour', 'Cours'); retour.type = 'button'; retour.setAttribute('aria-label', 'Retour à la liste des cours'); retour.onclick = () => { cr.lecture = false; coursRendre(); const b = v.querySelector('.cr-item.sel'); if (b) b.focus({ preventScroll: true }); };
    art.appendChild(retour);
    const h = coursEl('h2', '', c.titre || 'Sans titre'); h.tabIndex = -1; art.appendChild(h);
    art.appendChild(coursEl('p', 'cr-meta', 'Cours ' + coursDe(c.famille) + ' · N° ' + (c.numero === undefined ? '?' : c.numero) + ' · ' + coursDate(c.date)));
    const T = cr.textes[c.id];
    if (c.dispo === false) art.appendChild(coursEl('p', 'cr-note', 'Texte non conservé'));
    else if (T) art.appendChild(coursEl('div', 'cr-texte', T.texte));
    else if (cr.lecteur === c.id) art.appendChild(coursEl('p', 'cr-note', 'Chargement du cours…'));
    else art.appendChild(coursEl('p', 'cr-note', cr.erreurLecture === 'indispo' ? MSG_COURS.indispo : 'Ce cours n\'est pas gardé hors ligne : reconnecte-toi pour le lire.'));
    const m = coursEl('button', 'cr-lu', coursLu(c) ? 'Marquer comme non lu' : 'Marquer comme lu'); m.type = 'button'; m.setAttribute('aria-pressed', String(coursLu(c))); m.onclick = () => coursMarquer(c.id, !coursLu(c)); art.appendChild(m);
  }
  corps.appendChild(art);
  const ls = v.querySelector('.cr-liste'); if (ls) ls.scrollTop = defil;
  if (aFocus) { const f = [...v.querySelectorAll('[data-cr]')].find(e => e.dataset.cr === aFocus); if (f) f.focus({ preventScroll: true }); }
}
// ---------- Veille finance (V.0.0.6.8) : les articles de finance de la semaine, avec leur source ----------
// Lecture seule, information seulement : aucun conseil. Même contenu que la tuile « Veille finance » de Patrimoine (Ma carte
// de vie). Les textes reçus sont posés avec textContent ; un lien n'est cliquable que s'il commence par https.
// Hors ligne : la dernière liste reçue est gardée sur l'appareil.
const vf = { donnees: store.lire('veilleFinance', null), etat: 'vide', charge: false };
const vfPluriel = (n, un, plusieurs) => n + ' ' + (n > 1 ? plusieurs : un);
async function veilleCharger() {
  if (vf.charge) return; vf.charge = true; veilleRendre();
  try {
    const j = await appel({ action: 'veille_finance', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.liste) || !j.resume) throw Object.assign(new Error('action inconnue'), { reponse: j });
    const t = x => String(x === undefined || x === null ? '' : x);
    vf.donnees = {
      jour: t(j.jour),
      liste: j.liste.filter(a => a && a.titre).slice(0, 150).map(a => ({ id: t(a.id), date: t(a.date), titre: t(a.titre), source: t(a.source), niveau: t(a.niveau),
        lien: /^https:\/\/[^\s]+$/.test(t(a.lien)) ? t(a.lien) : '', resume: t(a.resume).slice(0, 300), amf: a.amf === true })),
      resume: { total: Number(j.resume.total) || 0, officielles: Number(j.resume.officielles) || 0, amf: Number(j.resume.amf) || 0,
        sources: (Array.isArray(j.resume.sources) ? j.resume.sources : []).slice(0, 12).map(s => ({ nom: t(s && s.nom), nb: Number(s && s.nb) || 0 })) } };
    store.ecrire('veilleFinance', vf.donnees, true); vf.etat = 'ok';
  } catch (e) { vf.etat = coursEtatErreur(e); }
  vf.charge = false; veilleRendre();
}
function veilleOuvrir() { veilleRendre(); veilleCharger(); }
const MSG_VEILLE = { indispo: 'La veille finance n\'est pas encore disponible : le serveur ne la connaît pas encore.', hors: 'La veille finance n\'a pas pu être chargée : le serveur ne répond pas.', erreur: 'La veille finance n\'a pas pu être chargée : réessaie dans une minute.' };
function veilleRendre() {
  const v = $('vue-veille'); if (!v || !document.body.classList.contains('veille')) return;
  v.textContent = '';
  const tete = coursEl('div', 'cr-tete'); tete.appendChild(boutonRetour());
  const maj = coursEl('button', 'cr-maj', vf.charge ? 'Chargement…' : 'Actualiser'); maj.type = 'button'; maj.disabled = vf.charge; maj.onclick = veilleCharger; tete.appendChild(maj);
  v.appendChild(tete);
  if (vf.etat !== 'ok' && vf.etat !== 'vide') {
    const note = coursEl('p', 'cr-note', vf.donnees ? (vf.etat === 'indispo' ? MSG_VEILLE.indispo : 'Hors ligne : la dernière liste gardée sur cet appareil est affichée.') : MSG_VEILLE[vf.etat]); note.setAttribute('role', 'status'); v.appendChild(note);
  }
  const d = vf.donnees;
  if (!d) { if (!vf.charge && vf.etat === 'vide') v.appendChild(coursEl('p', 'cr-vide', '')); return; }
  // V.0.0.8.4 : un article marqué « Lu » disparaît (décision gardée sur l'appareil, 800 au plus, et écrite au tableur : il ne revient jamais)
  const lst = d.liste.filter(a => !estDecidee('vf:' + a.id)), r = d.resume;
  v.appendChild(coursEl('h2', 'vf-titre', 'Veille finance — ' + vfPluriel(lst.length, 'article', 'articles') + ' (dont ' + vfPluriel(lst.filter(a => a.niveau === 'officielle').length, 'officiel', 'officiels') + ', ' + vfPluriel(lst.filter(a => a.amf).length, 'mise en garde AMF', 'mises en garde AMF') + ')'));
  if (d.jour) v.appendChild(coursEl('p', 'vf-date', 'Articles des 7 derniers jours, à jour le ' + coursDate(d.jour)));
  if (r.sources.length) v.appendChild(coursEl('p', 'vf-sources', 'Sources : ' + r.sources.map(s => s.nom + ' (' + s.nb + ')').join(' · ')));
  // V.0.0.7.3 : articles regroupés par jour (le plus récent d'abord), un titre par jour (« Aujourd'hui », « Hier », sinon le jour en toutes lettres).
  if (!lst.length) { const ul = coursEl('ul', 'vf-liste'); ul.setAttribute('aria-label', 'Articles de la veille finance'); ul.appendChild(coursEl('li', 'cr-vide', 'Aucun article cette semaine.')); v.appendChild(ul); }
  const jours = [], parJour = {};
  lst.slice().sort((a, b) => (b.date || '').slice(0, 10).localeCompare((a.date || '').slice(0, 10))).forEach(a => {
    const k = /^\d{4}-\d{2}-\d{2}/.test(a.date) ? a.date.slice(0, 10) : '';
    if (!parJour[k]) { parJour[k] = []; jours.push(k); } parJour[k].push(a);
  });
  jours.forEach(k => {
    const nom = vfJour(k, d.jour), h = coursEl('h3', 'vf-jour', nom + ' · ' + vfPluriel(parJour[k].length, 'article', 'articles'));
    const ul = coursEl('ul', 'vf-liste'); ul.setAttribute('aria-label', 'Articles de la veille finance — ' + nom);
    parJour[k].forEach(a => vfArticle(ul, a));
    v.appendChild(h); v.appendChild(ul);
  });
  v.appendChild(coursEl('p', 'vf-info', 'Information seulement : ce que disent les sources, rien de conseillé.'));
}
// « Aujourd'hui », « Hier », sinon « mercredi 3 décembre » ; sans date : « Date non indiquée ». jour = date du serveur (AAAA-MM-JJ).
function vfJour(k, jour) {
  if (!k) return 'Date non indiquée';
  const ref = /^\d{4}-\d{2}-\d{2}/.test(jour || '') ? Date.parse(jour.slice(0, 10) + 'T00:00:00Z') : NaN, t = Date.parse(k + 'T00:00:00Z');
  const ecart = Math.round((ref - t) / 86400000);
  if (ecart === 0) return 'Aujourd\'hui';
  if (ecart === 1) return 'Hier';
  const n = new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return n.charAt(0).toUpperCase() + n.slice(1);
}
// V.0.0.8.4 : date de l'article, bouton « Lu » (l'article disparaît pour de bon) et bouton « Note » (la note va dans la tuile « Notes », onglet Investissement).
const vfE = { note: null, brouillon: {}, occupe: {}, msg: {}, focus: false };
const vfErreur = e => String((e && e.reponse && e.reponse.erreur) || 'Impossible pour l\'instant : réessaie dans une minute.');
async function vfLu(a) {
  if (vfE.occupe[a.id]) return; vfE.occupe[a.id] = true; vfE.msg[a.id] = null; veilleRendre();
  try {
    await appelFile({ action: 'veille_finance', op: 'lu', id: a.id }, 'Lu');
    noterDecision('vf:' + a.id, 'lu'); delete vfE.brouillon[a.id]; if (vfE.note === a.id) vfE.note = null;
    vf.donnees.liste = vf.donnees.liste.filter(x => x.id !== a.id); store.ecrire('veilleFinance', vf.donnees, true);
  } catch (e) { vfE.msg[a.id] = vfErreur(e); }
  delete vfE.occupe[a.id]; veilleRendre();
}
async function vfNoter(a) {
  const texte = String(vfE.brouillon[a.id] || '').trim();
  if (!texte) { vfE.msg[a.id] = 'Écris ta note avant de l\'enregistrer.'; veilleRendre(); return; }
  if (vfE.occupe[a.id]) return; vfE.occupe[a.id] = true; vfE.msg[a.id] = null; veilleRendre();
  try {
    const r = await appelFile({ action: 'veille_finance', op: 'note', id: a.id, texte: texte.slice(0, 1000) }, 'Note', false);
    delete vfE.brouillon[a.id]; vfE.note = null; vfE.msg[a.id] = r.attente ? 'Note gardée sur cet appareil : elle partira au retour du serveur.' : 'Note enregistrée dans Notes › Investissement.'; nt.donnees = null;
  } catch (e) { vfE.msg[a.id] = vfErreur(e); }
  delete vfE.occupe[a.id]; veilleRendre();
}
function vfArticle(ul, a) {
    const li = coursEl('li', 'vf-art'), t = document.createElement('strong');
    if (a.lien) { const l = document.createElement('a'); l.href = a.lien; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.textContent = a.titre; t.appendChild(l); } else t.textContent = a.titre;
    if (a.amf) t.appendChild(coursEl('span', 'vf-amf', 'AMF'));
    li.appendChild(t);
    li.appendChild(coursEl('small', '', [a.date ? coursDate(a.date) : '', a.source || 'source non indiquée', a.niveau].filter(Boolean).join(' · ')));
    if (a.resume) li.appendChild(coursEl('p', '', a.resume));
    if (vfE.msg[a.id]) { const n = coursEl('p', 'cr-note', vfE.msg[a.id]); n.setAttribute('role', 'status'); li.appendChild(n); }
    const occ = !!vfE.occupe[a.id], act = coursEl('div', 'cd-actions');
    act.appendChild(offsBouton('cd-oui', occ ? 'Un instant…' : 'Lu', 'Marquer comme lu : ' + a.titre, occ, () => vfLu(a)));
    const bn = offsBouton('tb-ecarter', 'Note', 'Prendre une note sur : ' + a.titre, occ, () => { vfE.note = vfE.note === a.id ? null : a.id; vfE.focus = vfE.note === a.id; veilleRendre(); });
    bn.setAttribute('aria-expanded', String(vfE.note === a.id)); act.appendChild(bn);
    li.appendChild(act);
    if (vfE.note === a.id) {
      const z = document.createElement('textarea'); z.className = 'vf-note'; z.rows = 3; z.maxLength = 1000; z.value = vfE.brouillon[a.id] || '';
      z.setAttribute('aria-label', 'Ta note sur : ' + a.titre); z.placeholder = 'Ce qui t\'intéresse dans cet article…';
      z.oninput = () => { vfE.brouillon[a.id] = z.value; };
      li.appendChild(z);
      const ac2 = coursEl('div', 'cd-actions');
      ac2.appendChild(offsBouton('cd-oui', 'Enregistrer la note', 'Enregistrer la note sur : ' + a.titre, occ, () => vfNoter(a)));
      ac2.appendChild(offsBouton('tb-ecarter', 'Annuler', 'Fermer la note sans l\'enregistrer', occ, () => { vfE.note = null; veilleRendre(); }));
      li.appendChild(ac2);
      if (vfE.focus) { vfE.focus = false; setTimeout(() => z.focus({ preventScroll: true }), 0); }
    }
    ul.appendChild(li);
}
// ---------- Notes (V.0.0.8.4) : les notes prises depuis la veille finance, rangées par onglet (aujourd'hui : Investissement). Lecture seule. ----------
const nt = { donnees: store.lire('notes1', null), etat: 'vide', charge: false, onglet: 'Investissement' };
const MSG_NOTES = { indispo: 'Les notes ne sont pas encore disponibles : le serveur ne les connaît pas encore.', hors: 'Les notes n\'ont pas pu être chargées : le serveur ne répond pas.', erreur: 'Les notes n\'ont pas pu être chargées : réessaie dans une minute.' };
async function notesCharger() {
  if (nt.charge) return; nt.charge = true; notesRendre();
  try {
    const j = await appel({ action: 'notes', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.liste)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    const t = x => String(x === undefined || x === null ? '' : x);
    nt.donnees = { onglets: (Array.isArray(j.onglets) ? j.onglets : ['Investissement']).map(t).filter(Boolean).slice(0, 12),
      liste: j.liste.slice(0, 300).map(n => ({ id: t(n.id), onglet: t(n.onglet) || 'Investissement', titre: t(n.titre).slice(0, 200), date_note: t(n.date_note), date_article: t(n.date_article),
        source: t(n.source), lien: /^https:\/\/[^\s]+$/.test(t(n.lien)) ? t(n.lien) : '', texte: t(n.texte).slice(0, 1000) })) };
    store.ecrire('notes1', nt.donnees, true); nt.etat = 'ok';
  } catch (e) { nt.etat = coursEtatErreur(e); }
  nt.charge = false; notesRendre();
}
function notesOuvrir() { notesRendre(); notesCharger(); }
function notesRendre() {
  const v = $('vue-notes'); if (!v || !document.body.classList.contains('notes')) return;
  v.textContent = '';
  const tete = coursEl('div', 'cr-tete'); tete.appendChild(boutonRetour());
  const maj = coursEl('button', 'cr-maj', nt.charge ? 'Chargement…' : 'Actualiser'); maj.type = 'button'; maj.disabled = nt.charge; maj.onclick = notesCharger; tete.appendChild(maj);
  v.appendChild(tete);
  if (nt.etat !== 'ok' && nt.etat !== 'vide') { const n = coursEl('p', 'cr-note', nt.donnees ? 'Hors ligne : les dernières notes gardées sur cet appareil sont affichées.' : (MSG_NOTES[nt.etat] || MSG_NOTES.erreur)); n.setAttribute('role', 'status'); v.appendChild(n); }
  const d = nt.donnees; if (!d) { if (!nt.charge && nt.etat === 'vide') v.appendChild(coursEl('p', 'cr-vide', '')); return; }
  v.appendChild(coursEl('h2', 'vf-titre', 'Notes'));
  const onglets = coursEl('div', 'of-filtres pis-onglets'); onglets.setAttribute('role', 'group'); onglets.setAttribute('aria-label', 'Onglets des notes');
  if (!d.onglets.includes(nt.onglet)) nt.onglet = d.onglets[0] || 'Investissement';
  d.onglets.forEach(nom => { const b = coursEl('button', 'of-filtre', nom + ' (' + d.liste.filter(n => n.onglet === nom).length + ')'); b.type = 'button'; b.setAttribute('aria-pressed', String(nt.onglet === nom)); b.onclick = () => { nt.onglet = nom; notesRendre(); }; onglets.appendChild(b); });
  v.appendChild(onglets);
  const ul = coursEl('ul', 'vf-liste'); ul.setAttribute('aria-label', 'Notes — ' + nt.onglet);
  const l = d.liste.filter(n => n.onglet === nt.onglet);
  if (!l.length) ul.appendChild(coursEl('li', 'cr-vide', 'Aucune note pour le moment : utilise le bouton « Note » dans la veille finance.'));
  l.forEach(n => {
    const li = coursEl('li', 'vf-art'), t = document.createElement('strong');
    if (n.lien) { const a = document.createElement('a'); a.href = n.lien; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = n.titre || 'Article'; t.appendChild(a); } else t.textContent = n.titre || 'Article';
    li.appendChild(t);
    li.appendChild(coursEl('small', '', ['Article du ' + coursDate(n.date_article), n.source, 'noté le ' + coursDate(n.date_note)].filter(Boolean).join(' · ')));
    li.appendChild(coursEl('p', 'vf-note-texte', n.texte));
    ul.appendChild(li);
  });
  v.appendChild(ul);
}
// ---------- Offres (V.0.0.7.8) : UNE tuile pour toutes les offres, une étiquette de provenance, des filtres ----------
// Réunit les offres de la fonction publique (action serveur offres_public) et du privé en France (action candidater) ; les autres
// provenances (carte de vie, étranger, freelance) s'ajoutent à SOURCES_OFFRES dès que le serveur les fournit. Pour chaque offre :
// ouvrir (lien https seulement), écarter (même geste partout : le serveur écrit une ligne dans la source de l'offre ; elle ne revient plus),
// candidater = PRÉPARER seulement (le serveur passe l'offre en a_candidater, [ACTION] candidature crée un brouillon plus tard : rien n'est envoyé).
// Textes posés avec textContent. Hors ligne : les dernières listes reçues sont gardées sur l'appareil.
const OFFRES_PROV = { carte: 'Carte de vie', public: 'Fonction publique', prive: 'Privé France', monde: 'Étranger', free: 'Freelance' };
// Provenances qui n'apparaissent QUE quand le serveur les fournit (champ « provenance » d'une offre privée) : Étranger (monde entier), Freelance (sans plancher).
const PROV_OPTIONNELLES = ['monde', 'free'];
// V.0.0.8.3 : décisions prises sur CET appareil (candidater, écarter, mettre de côté), gardées en mémoire : une liste ancienne (hors ligne, cache)
// ou un serveur en retard ne remet jamais une offre déjà décidée. Le serveur reste la référence ; ceci n'est qu'un filet.
const decidees = (() => { const d = store.lire('offres_decidees', {}); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; })();
const estDecidee = cle => Object.prototype.hasOwnProperty.call(decidees, cle);
function noterDecision(cle, op) {
  decidees[cle] = op;
  const cles = Object.keys(decidees); if (cles.length > 800) cles.slice(0, cles.length - 800).forEach(k => delete decidees[k]);
  store.ecrire('offres_decidees', decidees, true);
}
const offs = { listes: store.lire('offres2', null) || {}, etats: {}, charge: false, filtre: 'toutes', occupe: {}, msg: {}, info: null, vue: 'liste' };
// V.0.0.8.5 : « Mises de côté » = vue à part (sur CET appareil, comme les décisions) ; reprendre une offre = Candidater ou Écarter (elle quitte alors cette vue).
const coteStock = (() => { const l = store.lire('offres_cote', []); return Array.isArray(l) ? l.filter(o => o && typeof o.cle === 'string' && o.titre) : []; })();
function coteEcrire() { if (coteStock.length > 300) coteStock.splice(0, coteStock.length - 300); store.ecrire('offres_cote', coteStock, true); }
function coteNoter(o) { const i = coteStock.findIndex(x => x.cle === o.cle); if (i >= 0) coteStock.splice(i, 1); coteStock.push({ cle: o.cle, liste: o.liste, src: o.src, id: o.id, titre: o.titre, org: o.org, lieu: o.lieu, lien: o.lien, fin: o.fin, pub: o.pub || '', vu: o.vu || '', nouveau: false, zone: !!o.zone, score: o.score || 0, detail: o.detail || '' }); coteEcrire(); }
function coteRetirer(cle) { const i = coteStock.findIndex(x => x.cle === cle); if (i >= 0) { coteStock.splice(i, 1); coteEcrire(); } }
const offsTxt = x => String(x === undefined || x === null ? '' : x);
const offsLien = x => /^https:\/\/[^\s"'<>]+$/.test(offsTxt(x)) ? offsTxt(x) : '';
const SOURCES_OFFRES = [
  { cle: 'public', async charger() {
    const j = await appel({ action: 'offres_public', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.liste) || !j.resume) throw Object.assign(new Error('action inconnue'), { reponse: j });
    return j.liste.filter(o => o && o.intitule && o.reference).slice(0, 150).map(o => ({ cle: 'public:' + offsTxt(o.reference), liste: 'public', src: 'public', id: offsTxt(o.reference),
      titre: offsTxt(o.intitule), org: offsTxt(o.organisme), lieu: offsTxt(o.lieu || o.departement), lien: offsLien(o.lien), fin: offsTxt(o.date_fin),
      nouveau: o.nouvelle === true, zone: o.zone === true, score: 0, pub: offsTxt(o.publication).slice(0, 10), vu: offsTxt(o.premiere_vue).slice(0, 10), detail: [o.versant, o.metier, o.teletravail ? 'télétravail : ' + o.teletravail : ''].filter(Boolean).join(' · ') }));
  } },
  { cle: 'prive', async charger() {
    const j = await appel({ action: 'candidater', op: 'liste' }, { contrat: false });
    if (!Array.isArray(j.offres)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    return j.offres.filter(o => o && /^OFF-[A-Za-z0-9-]{3,48}$/.test(offsTxt(o.id))).slice(0, 80).map(o => ({ cle: 'prive:' + offsTxt(o.id), liste: 'prive', src: PROV_OPTIONNELLES.includes(offsTxt(o.provenance)) ? offsTxt(o.provenance) : 'prive', id: offsTxt(o.id),
      titre: offsTxt(o.titre) || 'Sans titre', org: offsTxt(o.entreprise), lieu: offsTxt(o.lieu), lien: offsLien(o.url), fin: '', nouveau: true, zone: false,
      score: Number(o.score) || 0, pub: '', vu: offsTxt(o.trouvee).slice(0, 10), detail: [o.contrat, o.raison].filter(Boolean).join(' · ') }));
  } },
];
async function offsCharger() {
  if (offs.charge) return; offs.charge = true; offsRendre();
  await Promise.all(SOURCES_OFFRES.map(async s => {
    try { offs.listes[s.cle] = (await s.charger()).filter(o => !estDecidee(o.cle)); offs.etats[s.cle] = 'ok'; }
    catch (e) { offs.etats[s.cle] = coursEtatErreur(e); }
  }));
  store.ecrire('offres2', offs.listes, true);
  offs.charge = false; offsRendre();
}
function offpOuvrir() { offsRendre(); offsCharger(); }
// V.0.0.9.0 (décision du 2026-12-15) : une offre disparaît à sa date limite si elle en a une ; sinon 30 jours après sa publication (à défaut, après la
// première fois trouvée), même si elle n'a pas été vue. Les offres « mises de côté » ne périment pas (elles sont dans coteStock, jamais filtrées ici).
// Filet côté appareil : marche sans serveur à jour, pour toutes les sources.
const OFFS_VIE_JOURS = 30;
const offsAujourdhui = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function offsPerimee(fin, pub, vu) {
  const auj = offsAujourdhui(), iso = x => /^\d{4}-\d{2}-\d{2}/.test(offsTxt(x)) ? offsTxt(x).slice(0, 10) : '';
  if (iso(fin)) return iso(fin) < auj;
  const ref = iso(pub) || iso(vu); if (!ref) return false;
  return (Date.parse(auj + 'T00:00:00Z') - Date.parse(ref + 'T00:00:00Z')) / 864e5 > OFFS_VIE_JOURS;
}
const offsTout = () => SOURCES_OFFRES.flatMap(s => offs.listes[s.cle] || []).filter(o => !estDecidee(o.cle) && !offsPerimee(o.fin, o.pub, o.vu));   // V.0.0.8.5 : toute offre décidée (candidater, écarter, mettre de côté) quitte la liste TOUT DE SUITE ; le message de la décision s'affiche en haut (offs.info)
// Même règle partout (V.0.0.8.3) : trois gestes — Candidater, Écarter, Mettre de côté — décision côté serveur, puis l'offre sort de la liste
// et la décision est notée sur l'appareil. Rien n'est envoyé.
const OFFS_MSG = { ecarter: 'Écartée : elle ne reviendra pas dans la liste.', cote: 'Mise de côté : elle ne reviendra pas dans la liste.' };
async function offsDecider(o, op) {
  if (offs.occupe[o.cle]) return; offs.occupe[o.cle] = true; offs.msg[o.cle] = null; offsRendre();
  try {
    const ap = c => op === 'ecarter' ? appelFile(c, 'Écarter') : appel(c, { contrat: false });   // seul « Écarter » attend le retour du serveur
    const j = o.liste === 'public' ? await ap({ action: 'offres_public', op: op, reference: o.id })
      : await ap({ action: 'candidater', op: op === 'candidater' ? 'oui' : op === 'cote' ? 'cote' : 'non', id: o.id });
    noterDecision(o.cle, op);
    if (op === 'cote') coteNoter(o); else coteRetirer(o.cle);   // reprise d'une offre mise de côté (Candidater ou Écarter) : elle quitte la vue « Mises de côté »
    store.ecrire('offres2', Object.fromEntries(Object.entries(offs.listes).map(([k, l]) => [k, (l || []).filter(x => x.cle !== o.cle)])), true);   // la liste gardée hors ligne ne la contient plus
    offs.info = { t: o.titre + ' — ' + (op === 'candidater' ? String(j.message || 'Candidature demandée : un brouillon (CV et portfolio) sera préparé au prochain passage, rien n\'est envoyé.') : OFFS_MSG[op]) };
    delete offs.msg[o.cle];
  } catch (e) { offs.msg[o.cle] = { ok: false, t: String((e && e.reponse && e.reponse.erreur) || 'Impossible pour l\'instant : réessaie dans une minute.') }; }
  delete offs.occupe[o.cle]; offsRendre();
}
function offsBouton(classe, texte, label, off, fn) { const b = coursEl('button', classe, texte); b.type = 'button'; b.disabled = !!off; b.setAttribute('aria-label', label); b.onclick = fn; return b; }
function offsCarte(o) {
  const li = coursEl('li', 'vf-art'), t = coursEl('strong', '', o.titre);
  t.appendChild(coursEl('span', 'vf-amf', OFFRES_PROV[o.src]));
  if (o.nouveau && o.liste === 'public') t.appendChild(coursEl('span', 'vf-amf', 'Nouvelle'));
  if (o.zone) t.appendChild(coursEl('span', 'vf-amf', 'Zone prioritaire'));
  if (o.score) t.appendChild(coursEl('span', 'vf-amf', o.score + '/10'));
  li.appendChild(t);
  li.appendChild(coursEl('small', '', [o.org, o.lieu, o.fin ? 'jusqu\'au ' + coursDate(o.fin) : ''].filter(Boolean).join(' · ')));
  // V.0.0.8.5 : la date de l'offre, en disant laquelle : « en ligne depuis le … » (date de publication) sinon « trouvée le … » (première fois vue ici)
  const quand = o.pub ? 'en ligne depuis le ' + coursDate(o.pub) : o.vu ? 'trouvée le ' + coursDate(o.vu) : '';
  if (quand) li.appendChild(coursEl('small', 'of-date', quand));
  if (o.detail) li.appendChild(coursEl('p', '', o.detail));
  const m = offs.msg[o.cle];
  if (m) { const n = coursEl('p', 'cr-note', m.t); n.setAttribute('role', 'status'); li.appendChild(n); }
  if (!(m && m.ok)) {
    const occ = !!offs.occupe[o.cle], nom = o.titre, act = coursEl('div', 'cd-actions');
    if (o.lien) { const a = coursEl('a', 'of-ouvrir', 'Ouvrir'); a.href = o.lien; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Ouvrir l\'offre : ' + nom); act.appendChild(a); }
    act.appendChild(offsBouton('cd-oui', occ ? 'Un instant…' : 'Candidater', 'Candidater (préparer seulement) : ' + nom, occ || !o.lien, () => offsDecider(o, 'candidater')));
    act.appendChild(offsBouton('tb-ecarter', 'Écarter', 'Écarter l\'offre « ' + nom + ' »', occ, () => offsDecider(o, 'ecarter')));
    if (offs.vue !== 'cote') act.appendChild(offsBouton('tb-ecarter of-cote', 'Mettre de côté', 'Mettre de côté l\'offre « ' + nom + ' »', occ, () => offsDecider(o, 'cote')));
    li.appendChild(act);
  }
  return li;
}
const MSG_OFFS = { indispo: 'pas encore disponibles : le serveur ne les connaît pas encore', hors: 'non chargées : le serveur ne répond pas', erreur: 'non chargées : réessaie dans une minute' };
function offsRendre() {
  const v = $('vue-offres'); if (!v || !document.body.classList.contains('offres')) return;
  v.textContent = '';
  const tete = coursEl('div', 'cr-tete'); tete.appendChild(boutonRetour());
  const maj = coursEl('button', 'cr-maj', offs.charge ? 'Chargement…' : 'Actualiser'); maj.type = 'button'; maj.disabled = offs.charge; maj.onclick = () => { offs.info = null; offsCharger(); }; tete.appendChild(maj);
  v.appendChild(tete);
  SOURCES_OFFRES.forEach(s => { const e = offs.etats[s.cle]; if (e && e !== 'ok') {
    const n = coursEl('p', 'cr-note', OFFRES_PROV[s.cle] + ' : ' + (offs.listes[s.cle] ? 'hors ligne, dernière liste gardée sur cet appareil.' : 'offres ' + (MSG_OFFS[e] || MSG_OFFS.erreur) + '.')); n.setAttribute('role', 'status'); v.appendChild(n); } });
  if (offs.info) { const n = coursEl('p', 'cr-note', offs.info.t); n.setAttribute('role', 'status'); v.appendChild(n); }
  const tout = offsTout(), nb = k => tout.filter(o => o.src === k).length;
  const bas = coursEl('div', 'of-filtres of-vues'); bas.setAttribute('role', 'group'); bas.setAttribute('aria-label', 'Vue');
  [['liste', 'Offres du jour (' + tout.length + ')'], ['cote', 'Mises de côté (' + coteStock.length + ')']].forEach(([k, nom]) => {
    const b = coursEl('button', 'of-vue', nom); b.type = 'button'; b.setAttribute('aria-pressed', String(offs.vue === k)); b.onclick = () => { offs.vue = k; offs.info = null; offsRendre(); }; bas.appendChild(b); });
  v.appendChild(bas);
  if (offs.vue === 'cote') {
    v.appendChild(coursEl('h2', 'vf-titre', 'Mises de côté — ' + coteStock.length + ' ' + (coteStock.length > 1 ? 'offres' : 'offre')));
    const ulc = coursEl('ul', 'vf-liste of-liste'); ulc.setAttribute('aria-label', 'Offres mises de côté');
    if (!coteStock.length) ulc.appendChild(coursEl('li', 'cr-vide', 'Aucune offre mise de côté.'));
    coteStock.slice().reverse().forEach(o => ulc.appendChild(offsCarte(o)));
    const corpsc = coursEl('div', 'of-corps'); corpsc.appendChild(ulc); v.appendChild(corpsc);
    v.appendChild(coursEl('p', 'vf-info', 'Reprendre une offre mise de côté : Candidater (brouillon seulement, rien n\'est envoyé) ou Écarter. Cette vue est gardée sur cet appareil.'));
    return;
  }
  const provs = SOURCES_OFFRES.map(s => s.cle).concat(PROV_OPTIONNELLES.filter(k => nb(k) > 0));   // Étranger et Freelance : seulement si le serveur en fournit
  if (offs.filtre !== 'toutes' && !provs.includes(offs.filtre)) offs.filtre = 'toutes';
  const vues = tout.filter(o => offs.filtre === 'toutes' || o.src === offs.filtre).sort((a, b) => (b.nouveau - a.nouveau) || (b.score - a.score));
  v.appendChild(coursEl('h2', 'vf-titre', 'Offres — ' + vues.length + ' ' + (vues.length > 1 ? 'offres' : 'offre')));
  const corps = coursEl('div', 'of-corps'), fl = coursEl('div', 'of-filtres'); fl.setAttribute('role', 'group'); fl.setAttribute('aria-label', 'Filtrer par provenance');
  [['toutes', 'Toutes', tout.length]].concat(provs.map(k => [k, OFFRES_PROV[k], nb(k)])).forEach(([k, nom, n]) => {
    const b = coursEl('button', 'of-filtre', nom + ' (' + n + ')'); b.type = 'button'; b.setAttribute('aria-pressed', String(offs.filtre === k)); b.onclick = () => { offs.filtre = k; offsRendre(); }; fl.appendChild(b); });
  corps.appendChild(fl);
  const ul = coursEl('ul', 'vf-liste of-liste'); ul.setAttribute('aria-label', 'Offres');
  if (!vues.length) ul.appendChild(coursEl('li', 'cr-vide', offs.charge ? '' : 'Aucune offre pour le moment.'));
  vues.forEach(o => ul.appendChild(offsCarte(o)));
  corps.appendChild(ul); v.appendChild(corps);
  v.appendChild(coursEl('p', 'vf-info', 'Candidater prépare seulement un brouillon (CV et portfolio) : rien n\'est envoyé. Écarter ou Mettre de côté retire l\'offre pour de bon. Le lien « fonction publique » mène au site de recherche (à vérifier).'));
}
// ---------- Offre autre ou piste (V.0.0.8.2) : offres à distance trouvées par veille internet, rangées par piste ----------
// Distincte de « Offres » : ici, une offre est rattachée à UNE piste de la liste du serveur (famille > piste), seulement si elle est à distance ;
// une offre déjà dans « Offres » n'y est jamais en double. Trois onglets : Offres, Pistes (toutes, même sans offre), Sources (état de chacune,
// légende des états). Aucun nom de piste ni de métier dans l'app : tout vient du serveur (action « pistes », lecture de l'onglet offres_pistes).
// Seul geste : ouvrir (lien https) ou écarter (le serveur écrit une ligne ; l'offre ne revient plus). Rien n'est envoyé, aucune candidature.
// Textes posés avec textContent. Hors ligne : la dernière lecture est gardée sur l'appareil.
const PIS_ETATS = { lue: 'Lue', refusee: 'Refusée', bloquee: 'Bloquée', erreur: 'Erreur', non_lue: 'Non lue', a_tester: 'À tester' };
const PIS_LEGENDE = { lue: 'la page ou l\'API a répondu et a été lue.', refusee: 'le site interdit la lecture automatique (robots.txt) : je ne la lis pas.',
  bloquee: 'le site a répondu non (401, 403 ou 429) : je ne contourne pas le blocage.', erreur: 'adresse injoignable ou page illisible.',
  non_lue: 'réseau social, jamais lu par le script : seules tes alertes e-mail comptent.', a_tester: 'pas encore lue.' };
const pis = { donnees: store.lire('pistes1', null), etat: 'vide', charge: false, onglet: 'offres', famille: 'toutes', occupe: {}, msg: {} };
async function pisCharger() {
  if (pis.charge) return; pis.charge = true; pisRendre();
  try {
    const j = await appel({ action: 'pistes', op: 'liste' }, { contrat: false });
    if (!j.ok && !Array.isArray(j.offres)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    if (!Array.isArray(j.offres) || !Array.isArray(j.pistes) || !Array.isArray(j.sources)) throw Object.assign(new Error('action inconnue'), { reponse: j });
    pis.donnees = { offres: j.offres.filter(o => o && o.titre && /^PIS-[a-f0-9]{12}$/.test(offsTxt(o.reference)) && !estDecidee('pis:' + o.reference)).slice(0, 300), pistes: j.pistes.slice(0, 300), sources: j.sources.slice(0, 80), jour: offsTxt(j.jour) };
    store.ecrire('pistes1', pis.donnees, true); pis.etat = 'ok';
  } catch (e) { pis.etat = coursEtatErreur(e); }
  pis.charge = false; pisRendre();
}
function pisOuvrir() { pisRendre(); pisCharger(); }
async function pisAgir(o, op) {   // V.0.0.8.3 : Candidater, Écarter, Mettre de côté (mêmes trois gestes que « Offres »)
  if (pis.occupe[o.reference]) return; pis.occupe[o.reference] = true; pis.msg[o.reference] = null; pisRendre();
  try {
    if (op === 'ecarter') await appelFile({ action: 'pistes', op: op, reference: o.reference }, 'Écarter'); else await appel({ action: 'pistes', op: op, reference: o.reference }, { contrat: false });
    noterDecision('pis:' + o.reference, op);
    pis.donnees.offres = pis.donnees.offres.filter(x => x.reference !== o.reference); store.ecrire('pistes1', pis.donnees, true);
  } catch (e) { pis.msg[o.reference] = String((e && e.reponse && e.reponse.erreur) || 'Impossible pour l\'instant : réessaie dans une minute.'); }
  delete pis.occupe[o.reference]; pisRendre();
}
function pisCarte(o) {
  const li = coursEl('li', 'vf-art'), t = coursEl('strong', '', offsTxt(o.titre));
  if (o.nouvelle) t.appendChild(coursEl('span', 'vf-amf', 'Nouvelle'));
  li.appendChild(t);
  li.appendChild(coursEl('small', '', [o.piste, o.organisme, o.lieu, o.source].filter(Boolean).join(' · ')));
  if (o.date) li.appendChild(coursEl('small', 'of-date', 'trouvée le ' + coursDate(o.date)));
  li.appendChild(coursEl('p', '', 'À distance · potentiel ' + (Number(o.potentiel) || 0) + '/5 · accès ' + (Number(o.acces) || 0) + '/5'));
  if (pis.msg[o.reference]) { const n = coursEl('p', 'cr-note', pis.msg[o.reference]); n.setAttribute('role', 'status'); li.appendChild(n); }
  const occ = !!pis.occupe[o.reference], act = coursEl('div', 'cd-actions'), lien = offsLien(o.lien);
  if (lien) { const a = coursEl('a', 'of-ouvrir', 'Ouvrir'); a.href = lien; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Ouvrir l\'offre : ' + offsTxt(o.titre)); act.appendChild(a); }
  act.appendChild(offsBouton('cd-oui', occ ? 'Un instant…' : 'Candidater', 'Candidater (noter seulement) : ' + offsTxt(o.titre), occ || !lien, () => pisAgir(o, 'candidater')));
  act.appendChild(offsBouton('tb-ecarter', 'Écarter', 'Écarter l\'offre « ' + offsTxt(o.titre) + ' »', occ, () => pisAgir(o, 'ecarter')));
  act.appendChild(offsBouton('tb-ecarter of-cote', 'Mettre de côté', 'Mettre de côté l\'offre « ' + offsTxt(o.titre) + ' »', occ, () => pisAgir(o, 'cote')));
  li.appendChild(act);
  return li;
}
function pisParFamille(liste, fabrique) {   // titres de famille puis éléments, dans l'ordre reçu du serveur
  const ul = coursEl('ul', 'vf-liste of-liste'); let f = null;
  liste.forEach(x => { if (x.famille !== f) { f = x.famille; ul.appendChild(coursEl('li', 'pis-famille', f || 'Autres')); } ul.appendChild(fabrique(x)); });
  return ul;
}
function pisRendre() {
  const v = $('vue-pistes'); if (!v || !document.body.classList.contains('pistes')) return;
  v.textContent = '';
  const tete = coursEl('div', 'cr-tete'); tete.appendChild(boutonRetour());
  const maj = coursEl('button', 'cr-maj', pis.charge ? 'Chargement…' : 'Actualiser'); maj.type = 'button'; maj.disabled = pis.charge; maj.onclick = pisCharger; tete.appendChild(maj);
  v.appendChild(tete);
  const d = pis.donnees && Object.assign({}, pis.donnees, { offres: pis.donnees.offres.filter(o => !estDecidee('pis:' + o.reference) && !offsPerimee('', '', o.date)) });
  if (pis.etat !== 'ok' && pis.etat !== 'vide') { const n = coursEl('p', 'cr-note', 'Offre autre ou piste : ' + (d ? 'hors ligne, dernière liste gardée sur cet appareil.' : (MSG_OFFS[pis.etat] || MSG_OFFS.erreur) + '.')); n.setAttribute('role', 'status'); v.appendChild(n); }
  if (!d) { v.appendChild(coursEl('p', 'cr-vide', pis.charge ? '' : 'Rien à afficher pour le moment.')); return; }
  const lues = d.sources.filter(s => s.etat === 'lue').length, avec = d.pistes.filter(p => p.nb > 0).length;
  v.appendChild(coursEl('h2', 'vf-titre', 'Offre autre ou piste — ' + d.offres.length + ' ' + (d.offres.length > 1 ? 'offres' : 'offre') + ' à distance'));
  const onglets = coursEl('div', 'of-filtres pis-onglets'); onglets.setAttribute('role', 'group'); onglets.setAttribute('aria-label', 'Affichage');
  [['offres', 'Offres (' + d.offres.length + ')'], ['pistes', 'Pistes (' + avec + '/' + d.pistes.length + ')'], ['sources', 'Sources (' + lues + '/' + d.sources.length + ' lues)']].forEach(([k, nom]) => {
    const b = coursEl('button', 'of-filtre', nom); b.type = 'button'; b.setAttribute('aria-pressed', String(pis.onglet === k)); b.onclick = () => { pis.onglet = k; pisRendre(); }; onglets.appendChild(b); });
  v.appendChild(onglets);
  const corps = coursEl('div', 'of-corps');
  if (pis.onglet === 'offres') {
    const fams = [...new Set(d.offres.map(o => o.famille || 'Autres'))];
    if (pis.famille !== 'toutes' && !fams.includes(pis.famille)) pis.famille = 'toutes';
    const fl = coursEl('div', 'of-filtres'); fl.setAttribute('role', 'group'); fl.setAttribute('aria-label', 'Filtrer par famille');
    [['toutes', 'Toutes (' + d.offres.length + ')']].concat(fams.map(f => [f, f + ' (' + d.offres.filter(o => (o.famille || 'Autres') === f).length + ')'])).forEach(([k, nom]) => {
      const b = coursEl('button', 'of-filtre', nom); b.type = 'button'; b.setAttribute('aria-pressed', String(pis.famille === k)); b.onclick = () => { pis.famille = k; pisRendre(); }; fl.appendChild(b); });
    corps.appendChild(fl);
    const vues = d.offres.filter(o => pis.famille === 'toutes' || (o.famille || 'Autres') === pis.famille);
    const ul = vues.length ? pisParFamille(vues, pisCarte) : coursEl('ul', 'vf-liste of-liste');
    ul.setAttribute('aria-label', 'Offres à distance'); if (!vues.length) ul.appendChild(coursEl('li', 'cr-vide', pis.charge ? '' : 'Aucune offre à distance pour le moment.'));
    corps.appendChild(ul);
  } else if (pis.onglet === 'pistes') {
    const ul = pisParFamille(d.pistes, p => { const li = coursEl('li', 'vf-art'), t = coursEl('strong', '', offsTxt(p.piste));
      t.appendChild(coursEl('span', 'vf-amf', p.nb > 0 ? p.nb + (p.nb > 1 ? ' offres' : ' offre') : 'aucune offre')); li.appendChild(t);
      li.appendChild(coursEl('small', '', 'potentiel ' + (Number(p.potentiel) || 0) + '/5 · accès ' + (Number(p.acces) || 0) + '/5' + (p.repere ? ' · ' + p.repere : ''))); return li; });
    ul.setAttribute('aria-label', 'Pistes'); corps.appendChild(ul);
  } else {
    const col = coursEl('div', 'pis-colonne'), lg = coursEl('ul', 'pis-legende'); lg.setAttribute('aria-label', 'Légende des états');
    Object.keys(PIS_ETATS).forEach(k => { const li = coursEl('li', '', ''); li.appendChild(coursEl('span', 'vf-amf pis-etat-' + k, PIS_ETATS[k])); li.appendChild(document.createTextNode(' ' + PIS_LEGENDE[k])); lg.appendChild(li); });
    col.appendChild(lg);
    const ul = coursEl('ul', 'vf-liste of-liste'); ul.setAttribute('aria-label', 'Sources');
    d.sources.forEach(s => { const li = coursEl('li', 'vf-art'), t = coursEl('strong', '', offsTxt(s.nom));
      t.appendChild(coursEl('span', 'vf-amf pis-etat-' + (PIS_ETATS[s.etat] ? s.etat : 'erreur'), PIS_ETATS[s.etat] || 'Erreur')); li.appendChild(t);
      li.appendChild(coursEl('small', '', [s.etat === 'lue' ? s.nb + (s.nb > 1 ? ' offres retenues' : ' offre retenue') : '', s.verif ? 'vérifiée le ' + coursDate(s.verif) : '', s.note].filter(Boolean).join(' · ')));
      const l = offsLien(s.lien); if (l) { const act = coursEl('div', 'cd-actions'), a = coursEl('a', 'of-ouvrir', 'Ouvrir le site'); a.href = l; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Ouvrir le site : ' + offsTxt(s.nom)); act.appendChild(a); li.appendChild(act); }
      ul.appendChild(li); });
    col.appendChild(ul); corps.appendChild(col);
  }
  v.appendChild(corps);
  v.appendChild(coursEl('p', 'vf-info', 'Seules les offres à distance (full remote) sont gardées, où qu\'elles soient. Écarter ou Mettre de côté retire l\'offre pour de bon. Candidater note seulement ton choix : rien n\'est envoyé.'));
}
const PLACEHOLDERS = { metier: 'Une piste, un tarif, une offre : je juge d\'abord € par heure, heures et distance', experts: 'Ta question — ou « notaire : … » pour un expert précis', comite: 'Ta décision à prendre — /direct, /fiche, /vite, /comite', brainstorm: 'Un besoin, une idée : je pars dans tous les sens' };
function afficher() {
  const vueAPart = enVueAPart();
  const p = PLACEHOLDERS[fil] || 'Écris à LIFE…'; if ($('saisie').placeholder !== p) $('saisie').placeholder = p;
  if (document.visibilityState !== 'hidden' && !vueAPart) marquerLu(fil);   // le fil ouvert est lu
  const c = afficherFils(vueAPart);
  pastilleAppli(c);
  afficherEpingles(); afficherVues();
  $('outilfil').hidden = fil !== 'patrimoine' || vueAPart;   // bouton « Boussole » : fil Patrimoine seulement
  majFiltres();
  $('flux').setAttribute('aria-label', 'Messages du fil ' + nomFil(fil));
  if (!vueAPart) afficherConversation();
  majComite(vueAPart);
}
// Annonce des nouveaux messages pour les lecteurs d'écran : une zone à part (avant : toute la conversation était
// « vivante » et relue à chaque reconstruction).
function annoncer(nouveaux) {
  const l = nouveaux.filter(m => m.auteur !== 'moi' && !m.local); if (!l.length) return;
  const dernier = l[l.length - 1], z = $('annonce');
  const t = l.length > 3 ? l.length + ' nouveaux messages' : auteurLisible(dernier) + ' (' + nomFil(dernier.fil || 'general') + ') : ' + String(dernier.texte || '').slice(0, 240);
  z.textContent = ''; setTimeout(() => { z.textContent = t; }, 50);
}

let envoisEnCours = 0;   // LIFE écrit (trois points) tant qu'au moins un envoi attend sa réponse
// Curseur de synchronisation : donné par le serveur (position dans son registre), jamais une heure de l'appareil.
// Rangé avec l'adresse : une autre adresse repart de zéro.
function curseur() { const c = store.lire('curseur', null); return serveurAJour() && c && c.a === adresse() && Number.isInteger(c.k) ? c.k : null; }
function majCurseur(k) { if (Number.isInteger(k) && k >= 0) store.ecrire('curseur', { a: adresse(), k }); }
// Repli pour un ancien serveur (sans curseur) : l'heure du dernier message VENU DU SERVEUR (jamais une copie locale à
// l'heure de l'appareil), moins une seconde (un message écrit dans la même seconde n'est plus sauté ; doublons écartés par id).
function depuisServeur() {
  const l = messages.filter(duServeur).map(m => m.t || '').filter(t => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/.test(t)).sort();
  if (!l.length) return '';
  const [d, h] = l[l.length - 1].split(' '), [a, mo, j] = d.split('-').map(Number), [hh, mi, se] = h.split(':').map(Number);
  const x = new Date(Date.UTC(a, mo - 1, j, hh, mi, se) - 1000).toISOString();
  return x.slice(0, 10) + ' ' + x.slice(11, 19);
}
let actuEnCours = null;
function actualiser() {
  if (DEMO) return Promise.resolve();
  if (actuEnCours) return actuEnCours;
  derniereActu = Date.now();
  actuEnCours = (async () => {
    try {
      for (let page = 0; page < 10; page++) {   // le serveur pagine (plus: true) : on suit jusqu'au bout, rien n'est sauté
        const k = curseur(), corps = { action: 'fil', depuis: depuisServeur() };
        if (k !== null) corps.curseur = k;
        const j = await appel(corps);
        fusionner(j.messages || [], j.retires);
        if (serveurAJour() && Number.isInteger(j.curseur)) majCurseur(j.curseur);
        if (!(serveurAJour() && j.plus)) break;
      }
      afficher(); etat('');
      if (persistant === null) demanderPersistance();   // connectée : on protège la copie de l'appareil
    } catch (e) { if (e && e.message === 'clé refusée' && !adresseDuLien()) avertirDelie(); else etat(raison(e)); }
    finally { actuEnCours = null; }
  })();
  return actuEnCours;
}
// Dire pourquoi la connexion ne passe pas, au lieu d'un simple « hors ligne » (Réglages → « Tester la connexion »).
function raison(e) {
  const m = (e && e.message) || '';
  if (/manquante/.test(m)) return Connexion.ERREUR;   // un seul message pour « pas connecté » (simplification de la connexion, 19/10)
  if (m === 'clé refusée') return adresseDuLien()
    ? 'le serveur « ' + hoteDe(adresse()) + ' », reçu par un lien, refuse la clé — ne lui donne pas ta clé : saisis toi-même l\'adresse dans les Réglages'
    : Connexion.ERREUR;
  if (m === 'délai dépassé') return 'pas de réponse à temps (réseau lent ?) — le message est peut-être arrivé : LIFE vérifie d\'elle-même, et « Réessayer » ne le traitera jamais deux fois';
  if (m === 'fil inconnu') return 'le serveur ne connaît pas ce fil — sa dernière version doit être installée puis publiée';
  if (/erreur 404/.test(m)) return 'serveur introuvable (404) — lien LIFE pas encore publié dans ton système ?';
  if (/^erreur \d/.test(m)) return 'le serveur répond mal (' + m + ')';
  if (!navigator.onLine) return 'hors ligne';
  if (e instanceof TypeError) return 'serveur injoignable — connexion instable ou adresse à vérifier';
  return m.slice(0, 120) || 'hors ligne';
}

// Heure de Paris, comme le serveur (audit expert LC-5) : en voyage, les bulles provisoires et les échanges experts se
// rangent au bon endroit et comptent juste dans les non-lus.
function heureLocale() {
  try { return new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).replace('T', ' ').slice(0, 19); }
  catch (e) { const d = new Date(), z = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); }
}
const ACCENTS = /[\u0300-\u036f]/g;
// « nom : question » ne vise un expert que si « nom » est un expert connu (liste donnée par le serveur) ;
// sinon (« Rappel : … », ou liste encore inconnue) la question part entière et le système choisit l'expert.
function prefixeExpert(texte) {
  const m = texte.match(/^\s*([A-Za-zÀ-ÿ_ ]{2,30})\s*:\s*([\s\S]+)$/);
  if (!m) return { membre: '', texte };
  const membre = m[1].normalize('NFD').replace(ACCENTS, '').toLowerCase().trim().replace(/\s+/g, '_');
  return experts.includes(membre) ? { membre, texte: m[2].trim() } : { membre: '', texte };
}
async function demanderExpert(texte) {
  const q = prefixeExpert(texte);
  const url = adresse().replace(/\/life\/?$/, '/app-lien');
  const { r, j } = await appel({ type: 'expert', texte: q.texte, expert: { membre: q.membre } }, { url, delai: DELAI_LONG, contrat: false, brut: true });
  const motif = String(j.erreur || '');
  if (r.status === 404 || /type inconnu/i.test(motif)) return [{ nom: 'LIFE', texte: 'Les experts ne sont pas encore branchés : le circuit du lien avec l\'app doit être publié dans ton système.' }];
  // refus du serveur (ok:false) : on montre son explication (reponse, sinon erreur), jamais « erreur 200 »
  if (j.ok === false && (j.reponse || motif)) return [{ nom: 'LIFE', texte: String(j.reponse || ('Refusé : ' + motif)), refus: true }];
  if (!r.ok || j.ok === false) throw new Error(motif || ('erreur ' + r.status));
  const L = (j.reponses || []).filter(x => x && x.texte).map(x => ({ nom: String(x.nom || 'Expert'), texte: String(x.texte) }));
  return L.length ? L : [{ nom: 'LIFE', texte: String(j.reponse || 'Pas de réponse.') }];
}
function envoyer() {
  let texte = $('saisie').value.trim();
  if (!texte) return;
  $('saisie').value = ''; ajuster();
  const long = texte.length > TEXTE_MAX;
  if (long) texte = texte.slice(0, TEXTE_MAX).trim();   // un seul enregistrement, coupé ici et signalé (plus de doublon)
  const dire = () => bandeau('Message raccourci à 2 000 caractères (la limite du serveur) : la fin n\'est pas partie.', null, 8000);
  const envoi = expedier(texte, fil, nouvelId());
  if (long) { dire(); envoi.then(ok => { if (ok) dire(); }); }   // redit après la réponse (qui efface le bandeau)
}
// Attente annoncée (audit UX du 13/10) : « LIFE réfléchit… d'habitude ≈ N s », N = médiane des 9 dernières réponses du fil,
// mesurées sur cet appareil (rien n'est affiché comme durée avant 3 mesures). Annoncé aussi au lecteur d'écran.
let durees = store.lire('durees', {});
function dureeHabituelle(f) { const d = (durees[f] || []).slice().sort((a, b) => a - b); return d.length >= 3 ? d[d.length >> 1] : 0; }
function texteAttente(f) { const n = dureeHabituelle(f); return 'LIFE réfléchit…' + (n ? ' d\'habitude ≈ ' + Math.max(1, Math.round(n / 1000)) + ' s' : ''); }
function noterDuree(f, ms) { if (!(ms > 0 && ms < DELAI_LONG)) return; durees[f] = (durees[f] || []).concat(Math.round(ms)).slice(-9); store.ecrire('durees', durees); }
function direAuLecteur(t) { const a = $('annonce'); a.textContent = ''; setTimeout(() => { a.textContent = t; }, 50); }
// Un envoi = un identifiant client (cid). Le même cid est renvoyé par « Réessayer » : le serveur ne traite jamais deux fois.
async function expedier(texte, filCible, cid, parti) {
  const temp = { id: 'tmp-' + cid, cid, t: heureLocale(), auteur: 'moi', fil: filCible, texte, temp: true, parti: parti || Date.now() };
  try { if (navigator.vibrate && !enCalme()) navigator.vibrate(12); } catch (e) { /* pas de vibreur */ }
  messages.push(temp); garderMessages();   // gardée sur l'appareil AVANT l'envoi (app fermée pendant l'attente : rien de perdu)
  envoisEnCours++; afficher();
  { const n = dureeHabituelle(filCible); direAuLecteur('Message envoyé. LIFE réfléchit' + (n ? ', d\'habitude environ ' + Math.max(1, Math.round(n / 1000)) + ' secondes' : '') + '.'); }
  const debut = Date.now();
  const retirerTemp = () => { messages = messages.filter(m => m.id !== temp.id); };
  try {
    if (filCible === 'experts') {
      if (!cle() || !adresse()) { ouvrirReglages(); throw new Error('clé ou adresse manquante'); }
      const rep = await demanderExpert(texte);
      retirerTemp();
      fusionner([Object.assign({}, temp, { id: 'loc-' + cid, temp: false, local: true, expert: true }),
        ...rep.map((x, k) => ({ id: 'loc-' + cid + '-' + k, t: heureLocale(), auteur: 'life', fil: 'experts', texte: x.nom + '\n' + x.texte, local: true, expert: true }))]);
      noterDuree(filCible, Date.now() - debut); etat(''); return true;
    }
    const k = curseur(), corps = { action: 'envoyer', texte, fil: filCible, cid };
    if (k !== null) corps.curseur = k;
    if (filCible === 'comite') Object.assign(corps, jointComite(texte));   // D3 : mode de la table (et table actuelle) joints à l'envoi
    const j = await appel(corps, { delai: delaiPour(filCible) });
    // pre-mortem du 18/10 (T1) : une « réponse » de LIFE vide n'est pas une réponse (ni bulle vide, ni silence)
    const recus = (j.messages || []).filter(m => m && m.id && !(m.auteur === 'life' && !String(m.texte || '').trim()));
    let horsFil = false;
    if (!serveurAJour()) {
      // ANCIEN serveur seulement : il range un fil qu'il ne connaît pas dans Général ; l'échange reste affiché dans le fil
      // où il a été écrit (table filsForces bornée), et on le dit.
      horsFil = recus.some(m => m.auteur === 'life' && m.fil && m.fil !== filCible && m.fil !== 'systeme');
      const echange = new Set(recus.filter(m => m.auteur === 'moi' && m.texte === texte).map(m => m.id));
      recus.forEach(m => { if ((echange.has(m.id) || m.auteur === 'life') && m.fil !== filCible && m.fil !== 'systeme') { filsForces[m.id] = filCible; m.fil = filCible; } });
      const gardes = new Set(messages.map(m => m.id).concat(recus.map(m => m.id)));
      filsForces = Object.fromEntries(Object.entries(filsForces).filter(([id]) => gardes.has(id)).slice(-400));
      store.ecrire('filsForces', filsForces);
    }
    retirerTemp();
    const echo = recus.some(m => m.auteur === 'moi' && (cidDe(m.id) === cid || ((m.fil || 'general') === filCible && m.texte === texte)));
    if (!echo) recus.push(Object.assign({}, temp, { id: 'loc-' + cid, temp: false, local: true }));
    fusionner(recus, j.retires);
    if (recus.some(m => m.auteur === 'life')) noterDuree(filCible, Date.now() - debut);
    if (serveurAJour() && k !== null && Number.isInteger(j.curseur)) { majCurseur(j.curseur); derniereActu = Date.now(); if (j.plus) actualiser(); }
    etat('');
    if (j.tronque) bandeau('Le serveur a gardé les ' + j.tronque + ' premiers caractères de ce message.', null, 6000);
    // version 3 : le serveur traite déjà ce message (un premier envoi est en cours) : rien n'est retraité, la réponse suit
    if (j.en_cours) { attendreReponse(cid, filCible); bandeau('LIFE traite déjà ce message : sa réponse arrive.', null, 5000); }
    // pre-mortem du 18/10 (T1) : le serveur a dit « ok » sans réponse de LIFE : on le dit, et on guette la réponse
    else if (serveurAJour() && !recus.some(m => m.auteur === 'life')) {
      attendreReponse(cid, filCible);
      erreur('LIFE n\'a rien répondu à ce message. Il est bien arrivé et gardé ; « Vérifier » regarde si la réponse est venue depuis.', ['Vérifier', () => actualiser().then(afficher)], 10000);
    }
    if (horsFil && filCible !== 'general') bandeau('Le serveur ne connaît pas encore le fil ' + ((FILS.concat(FILS_CACHES).find(x => x[0] === filCible) || [0, filCible])[1]) + ' : c\'est Général qui a répondu. La dernière version du serveur doit être installée puis publiée.', null, 9000);
    return true;
  } catch (e) {
    // la bulle reste (remise dans la liste si une fusion l'avait écartée), marquée « Non envoyé · Réessayer », gardée sur l'appareil
    let m = messages.find(x => x.cid === cid && !duServeur(x));
    if (!m) { m = temp; messages.push(m); messages.sort(ordre); }
    m.temp = false; m.echec = true; m.parti = temp.parti;
    if (e.message === 'délai dépassé') m.delai = true;
    garderMessages();
    if (m.delai) erreur('Pas encore de réponse de LIFE : ton message est peut-être bien arrivé. « Vérifier » regarde avant de renvoyer.', ['Vérifier', () => reessayer(m)], 10000);
    else if (/manquante|^clé refusée$/.test(e.message) && !(e.message === 'clé refusée' && adresseDuLien()))   // T2 : appareil délié
      erreur('Non envoyé : ' + raison(e) + '. Ton message est gardé : une fois l\'appareil connecté, touche « Réessayer ».', ['Relier', ouvrirReglages], 12000);
    else erreur('Non envoyé : ' + raison(e), ['Réessayer', () => reessayer(m)]);
    if (e.message === 'délai dépassé' && serveurAJour()) attendreReponse(cid, filCible);   // la réponse a pu arriver entre-temps
    return false;
  } finally {
    envoisEnCours = Math.max(0, envoisEnCours - 1); afficher();
  }
}
// Renvoie un message resté « Non envoyé », dans son fil, avec le même cid, sans toucher à la saisie.
// Après un délai dépassé (le serveur a peut-être le message) : d'abord une relève ; s'il l'a, rien n'est renvoyé.
const arrive = cid => !!cid && messages.some(x => duServeur(x) && cidDe(x.id) === cid);
let reessaiEnCours = false;
async function reessayer(m) {
  if (m.fil && m.fil !== fil) { fil = m.fil; store.ecrire('fil', fil); }
  if (enVueAPart()) { document.body.classList.remove(...VUES); majVues(); }
  if (m.delai && serveurAJour() && m.cid && Date.now() - (m.parti || 0) < GARDE_REESSAI) {
    if (reessaiEnCours) return; reessaiEnCours = true;
    try { await actualiser(); } finally { reessaiEnCours = false; }
    if (arrive(m.cid)) { afficher(); bandeau('Ton message était bien arrivé : rien n\'a été renvoyé.', null, 5000);
      if (!messages.some(x => duServeur(x) && x.id === 'L-' + m.cid + '-b')) attendreReponse(m.cid, m.fil || fil);
      return; }
    if (versionServeur < 3) {   // serveur version 2 : il écrit après l'IA ; renvoyer maintenant risquerait un second traitement
      const s = Math.ceil((GARDE_REESSAI - (Date.now() - (m.parti || 0))) / 1000);
      bandeau('LIFE traite peut-être encore ce message : réessaie dans ' + s + ' s (il ne sera jamais traité deux fois).', null, 6000);
      return;
    }
  }
  messages = messages.filter(x => x !== m && x.id !== m.id); garderMessages();
  expedier(m.texte, m.fil || fil, m.cid || nouvelId(), m.parti);
}

function ajuster() {
  const s = $('saisie'); s.style.height = 'auto'; s.style.height = Math.min(s.scrollHeight, 140) + 'px';
  $('envoyer').disabled = !s.value.trim();
}

// Dictée : reconnaissance vocale du navigateur. Dans Chrome, le son passe par le service vocal de Google (c'est dit
// dans l'infobulle et la première fois qu'on dicte) ; le texte reconnu n'arrive que dans la saisie, rien n'est envoyé seul.
const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
let reco = null;
const ERREURS_DICTEE = {
  'not-allowed': 'Micro refusé : autorise-le pour ce site dans les réglages du navigateur.',
  'service-not-allowed': 'Dictée refusée par le navigateur sur cet appareil.',
  'audio-capture': 'Aucun micro trouvé sur cet appareil.',
  'network': 'Dictée impossible sans réseau : elle passe par le service vocal de Google.',
  'no-speech': 'Je n\'ai rien entendu : touche le micro et parle tout de suite.',
  'language-not-supported': 'La dictée en français n\'est pas disponible ici.'
};
$('micro').setAttribute('aria-pressed', 'false');
$('micro').title = 'Dicter (la dictée passe par le service vocal de Google)';
$('micro').onclick = () => {
  if (!Reco) { erreur('Dictée non disponible dans ce navigateur (elle marche dans Chrome).'); return; }
  if (reco) { reco.stop(); return; }
  if (!store.lire('dicteeVue', false)) { store.ecrire('dicteeVue', true); bandeau('La dictée passe par le service vocal de Google. Touche à nouveau le micro pour arrêter.', null, 8000); }
  reco = new Reco(); reco.lang = 'fr-FR'; reco.interimResults = true; reco.continuous = false;
  const base = $('saisie').value ? $('saisie').value + ' ' : '';
  reco.onresult = ev => { $('saisie').value = base + [...ev.results].map(r => r[0].transcript).join(''); ajuster(); };
  reco.onend = () => { reco = null; $('micro').classList.remove('actif'); $('micro').setAttribute('aria-pressed', 'false'); };
  reco.onerror = ev => { if (ev && ev.error === 'aborted') return; erreur(ERREURS_DICTEE[ev && ev.error] || 'Dictée interrompue : réessaie.'); };
  $('micro').classList.add('actif'); $('micro').setAttribute('aria-pressed', 'true');
  try { reco.start(); } catch (e) { reco = null; $('micro').classList.remove('actif'); $('micro').setAttribute('aria-pressed', 'false'); erreur('Dictée impossible pour le moment : réessaie.'); }
};

$('saisie').addEventListener('input', ajuster);
// Brief : section à part, ouverte par le soleil de l'en-tête.
$('brief').onclick = () => vue(document.body.classList.contains('brief') ? null : 'brief');
// Maintenance : section à part (rapport journalier, alertes du système), jamais mêlée aux conversations.
$('maintenance').onclick = () => vue(document.body.classList.contains('maintenance') ? null : 'maintenance');
// Téléphone : les fils sur une rangée qui défile ; la grille complète s'ouvre avec ⌄ (choix gardé sur l'appareil).
// Pendant la saisie, la grille se range pour laisser la place à la conversation.
let grille = store.lire('grille2', true), enSaisie = false;   // tuiles à icônes par défaut (13/10)
function majGrille() {
  const g = grille && !enSaisie, t = g ? 'Replier les fils' : 'Voir tous les fils';
  document.body.classList.toggle('grille', g);
  $('plier').setAttribute('aria-expanded', String(g)); $('plier').setAttribute('aria-label', t); $('plier').title = t;
}
majGrille();
$('saisie').addEventListener('focus', () => { enSaisie = true; majGrille(); });
$('saisie').addEventListener('blur', () => { enSaisie = false; majGrille(); });
$('plier').onclick = () => { grille = !grille; store.ecrire('grille2', grille); majGrille(); };
$('saisie').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); envoyer(); } });
$('envoyer').onclick = envoyer;
function ouvrirRecherche() { if (enVueAPart()) vue(null); $('recherche').hidden = false; $('q').focus(); $('q').select(); }
function fermerRecherche() { $('recherche').hidden = true; $('q').value = ''; $('resultats').hidden = true; $('flux').hidden = false; afficher(); }
$('chercher').onclick = () => { if ($('recherche').hidden) ouvrirRecherche(); else fermerRecherche(); };
$('fermer-recherche').onclick = fermerRecherche;
// Raccourcis (ordinateur surtout) : Ctrl/⌘ + K = rechercher ; Échap = fermer ce qui est ouvert ;
// Entrée = envoyer et Maj + Entrée = aller à la ligne (sur la saisie, avec un clavier physique).
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
$('raccourci').textContent = MAC ? '⌘ K' : 'Ctrl K';
$('chercher').title = 'Rechercher (' + (MAC ? '⌘' : 'Ctrl') + ' K)';
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key || '').toLowerCase() === 'k') { e.preventDefault(); ouvrirRecherche(); return; }
  if (e.key !== 'Escape' || $('dlg').open) return;   // la boîte des réglages se ferme d'elle-même
  if (!$('installe').hidden) { fermerInstalle(); return; }
  if (document.querySelector('.feuille-msg')) { fermerFeuilles(true); return; }
  if (selection) { sortirSelection(); return; }
  if (!$('menu').hidden) { fermerMenu(true); return; }
  if (!$('recherche').hidden) { fermerRecherche(); $('chercher').focus(); return; }
  if (document.body.classList.contains('cours') && coursEchap()) return;
  if (enVueAPart()) { vue(null); $('saisie').focus(); }
});
$('q').addEventListener('input', () => {   // résultats dans leur propre zone : la conversation gardée reste intacte
  const q = $('q').value.trim().toLowerCase(), zone = $('resultats');
  if (q.length < 2) { zone.hidden = true; $('flux').hidden = false; afficher(); return; }
  zone.textContent = ''; zone.hidden = false; $('flux').hidden = true;
  const trouves = messages.filter(m => (m.texte || '').toLowerCase().includes(q)).slice(-40).reverse();
  if (!trouves.length) { html(zone, '<div class="vide"><strong>Rien trouvé</strong>Essaie un autre mot.</div>'); return; }
  trouves.forEach(m => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bulle life resultat';
    const ou = document.createElement('span'); ou.className = 'ou';
    ou.textContent = nomFil(m.fil || 'general') + ' · ' + jourLisible(m.t);
    b.appendChild(ou);
    const t = m.texte, i = t.toLowerCase().indexOf(q), debut = Math.max(0, i - 60);
    b.appendChild(document.createTextNode((debut ? '…' : '') + t.slice(debut, i)));
    const mk = document.createElement('mark'); mk.textContent = t.slice(i, i + q.length); b.appendChild(mk);
    b.appendChild(document.createTextNode(t.slice(i + q.length, i + q.length + 120) + '…'));
    b.onclick = () => { $('recherche').hidden = true; $('q').value = ''; zone.hidden = true; $('flux').hidden = false;
      if (m.fil !== 'systeme') choisirFil(m.fil || 'general'); else vue('maintenance'); };
    zone.appendChild(b);
  });
});
// Ne pas déranger (21 h – 8 h) : pas de vibration ; servira aussi aux notifications.
let calme = store.lire('calme', false);
const libelleCalme = () => { $('calme').textContent = 'Ne pas déranger 21 h – 8 h : ' + (calme ? 'oui' : 'non'); };
libelleCalme();
$('calme').onclick = () => { calme = !calme; store.ecrire('calme', calme); libelleCalme(); pousserReglage(true); };

// Vraies notifications, même app fermée (18/10) : le téléphone s'abonne (Web Push) ; l'abonnement — une adresse d'envoi,
// rien de personnel — part au serveur (action push_abonne) avec « ne pas déranger » et « texte discret ». La clé publique
// d'envoi est demandée au serveur (action push_cle) : elle n'est jamais écrite dans ce code. Le serveur envoie : réponse de
// LIFE, alerte ⚠️, réponse d'un assistant convoqué, brief du matin.
const pushDispo = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u8 = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...b].map(c => c.charCodeAt(0))); };
async function abonnement() { try { const r = await navigator.serviceWorker.ready; return await r.pushManager.getSubscription(); } catch (e) { return null; } }
// V.0.0.8.3 : le « oui » est un CHOIX gardé sur l'appareil (notifs_voulues), pas seulement l'état du navigateur. Si l'abonnement a disparu
// (expiré, renouvelé, nettoyé) alors que tu l'avais voulu, l'app se réabonne d'elle-même au démarrage et au retour sur l'app, puis le renvoie
// au serveur. Si le téléphone a retiré la permission, elle le dit clairement au lieu d'afficher « oui ». Seul un geste explicite le coupe.
const notifsVoulues = () => store.lire('notifs_voulues', false) === true;
let notifsEtat = '';   // '' | 'retablissement' | 'bloque'
async function libelleNotifs() {
  const s = pushDispo() ? await abonnement() : null, voulu = notifsVoulues(), refus = pushDispo() && Notification.permission === 'denied';
  let t;
  if (voulu && refus) t = 'Notifications : bloquées par le téléphone (à rouvrir dans les réglages du site)';
  else if (s) t = 'Notifications : oui' + (store.lire('discret', false) ? ' (texte discret)' : '');
  else if (voulu) t = notifsEtat === 'retablissement' ? 'Notifications : rétablissement…' : 'Notifications : à rétablir (touche ici)';
  else t = 'Notifications : non';
  $('notifs').textContent = t;
}
// V.0.0.8.4 : chaque appel au serveur compte dans la limite de 240 par heure (« trop de demandes en une heure ») : l'abonnement n'est renvoyé que s'il a
// changé ou s'il date de plus de 12 h, jamais à chaque retour sur l'app (V.0.0.8.3 le faisait : appels en trop).
const pushEnvoye = s => { const v = store.lire('push_envoye', null); return !!v && v.endpoint === s.endpoint && v.discret === store.lire('discret', false) && v.calme === !!calme && Date.now() - v.t < 12 * 3600e3; };
async function pousserReglage(force) { const s = pushDispo() ? await abonnement() : null; if (!s) return;
  if (!force && pushEnvoye(s)) return;
  try { await appel({ action: 'push_abonne', app: 'life', abonnement: s.toJSON(), discret: store.lire('discret', false), calme }); store.ecrire('push_envoye', { endpoint: s.endpoint, discret: store.lire('discret', false), calme: !!calme, t: Date.now() }, true); } catch (e) { /* réessayé au prochain changement */ } }
async function abonner(discret) {   // permission déjà accordée : crée l'abonnement et le donne au serveur
  const { j } = await appel({ action: 'push_cle' }, { brut: true }), k = typeof j.cle === 'string' ? j.cle.trim() : '';
  if (!/^[A-Za-z0-9_-]{40,}$/.test(k)) throw Object.assign(new Error('cle'), { sansCle: true });
  const r = await navigator.serviceWorker.ready, s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u8(k) });
  await appel({ action: 'push_abonne', app: 'life', abonnement: s.toJSON(), discret: !!discret, calme });
  store.ecrire('push_envoye', { endpoint: s.endpoint, discret: !!discret, calme: !!calme, t: Date.now() }, true);
}
let reabonnementEnCours = false, reabonnementQuand = 0;
async function reabonner() {   // au démarrage et au retour sur l'app (au plus une vérification par 30 min) : rétablit l'abonnement perdu, jamais sans que tu l'aies voulu
  if (!pushDispo() || reabonnementEnCours || Date.now() - reabonnementQuand < 30 * 60e3) return; reabonnementEnCours = true; reabonnementQuand = Date.now();
  try {
    const s = await abonnement();
    if (s && !notifsVoulues()) store.ecrire('notifs_voulues', true);   // abonnement existant d'avant cette version : le choix est noté
    if (notifsVoulues()) {
      if (Notification.permission === 'granted') {
        if (!s) { notifsEtat = 'retablissement'; libelleNotifs(); try { await abonner(store.lire('discret', false)); } catch (e) { /* réessayé au prochain retour sur l'app */ } notifsEtat = ''; }
        else await pousserReglage();   // le serveur reçoit l'abonnement actuel s'il a changé (renouvelé sans prévenir) ou toutes les 12 h, pas plus
      }
    }
  } finally { reabonnementEnCours = false; libelleNotifs(); }
}
$('notifs').onclick = async () => {
  if (!pushDispo()) { bandeau('Ce navigateur ne sait pas recevoir de notifications.', null, 5000); return; }
  const deja = await abonnement();
  if (deja) {   // activées : texte complet ⇄ texte discret ; la désactivation demande une confirmation explicite
    if (!store.lire('discret', false)) { store.ecrire('discret', true); await pousserReglage(true); bandeau('Notifications en texte discret : « Nouveau message », sans le contenu. Touche encore pour les désactiver.', null, 6000); }
    else if (window.confirm('Désactiver les notifications sur cet appareil ?\n\nOK : désactiver. Annuler : texte complet.')) {
      store.ecrire('notifs_voulues', false); await deja.unsubscribe().catch(() => {}); store.ecrire('discret', false);
      try { await appel({ action: 'push_desabonne', app: 'life', endpoint: deja.endpoint }); } catch (e) { /* rien */ } bandeau('Notifications désactivées sur cet appareil.', null, 5000); }
    else { store.ecrire('discret', false); await pousserReglage(true); bandeau('Notifications avec le texte complet.', null, 4000); }
    libelleNotifs(); return; }
  if (Notification.permission === 'denied') { bandeau('Notifications bloquées par le téléphone : rouvre-les dans les réglages du site (cadenas à côté de l\'adresse).', null, 8000); store.ecrire('notifs_voulues', true); libelleNotifs(); return; }
  if (await Notification.requestPermission() !== 'granted') { bandeau('Notifications non autorisées (réglages du téléphone).', null, 6000); return; }
  try {
    await abonner(false); store.ecrire('notifs_voulues', true);
    bandeau('Notifications activées : tu seras prévenue même app fermée. Touche encore pour le texte discret.', null, 6000);
  } catch (e) { bandeau(e && e.sansCle ? 'Bientôt disponible : le serveur n\'a pas encore branché l\'envoi des notifications.' : 'Impossible d\'activer les notifications : ' + String(e && e.message || e).slice(0, 80), null, 6000); }
  libelleNotifs(); };
libelleNotifs(); reabonner();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reabonner(); });
// toucher une notification : LIFE s'ouvre sur le bon fil (message du service worker, ou #fil dans l'adresse)
const filConnu = f => FILS.concat(FILS_CACHES).some(([id]) => id === f);
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.life === 'fil' && filConnu(e.data.fil)) choisirFil(e.data.fil); if (e.data && e.data.life === 'abonnement') reabonner(); });
{ const h = location.hash.slice(1); if (filConnu(h)) setTimeout(() => choisirFil(h), 300); }
const enCalme = () => { const h = new Date().getHours(); return calme && (h >= 21 || h < 8); };
// Menu « Plus » : un vrai menu (WAI-ARIA) — flèches haut / bas, Début / Fin, Échap (focus rendu à « Plus »), Tab ferme.
const itemsMenu = () => [...$('menu').querySelectorAll('[role="menuitem"]')].filter(b => !b.hidden);
itemsMenu().forEach(b => { b.tabIndex = -1; });
function fermerMenu(rendre) { if ($('menu').hidden) return; $('menu').hidden = true; $('plus').setAttribute('aria-expanded', 'false'); if (rendre === true) $('plus').focus(); }
function ouvrirMenu(dernier) { $('menu').hidden = false; $('plus').setAttribute('aria-expanded', 'true');
  const l = itemsMenu(); (dernier ? l[l.length - 1] : l[0]).focus({ preventScroll: true }); }
$('plus').onclick = e => { e.stopPropagation(); if ($('menu').hidden) ouvrirMenu(); else fermerMenu(); };
$('plus').addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ouvrirMenu(e.key === 'ArrowUp'); } });
$('menu').addEventListener('keydown', e => naviguerMenu(e, itemsMenu(), fermerMenu));
document.addEventListener('click', fermerMenu);
$('actualiser').onclick = actualiser;
$('vers-futur').onclick = () => { $('menu').hidden = true; choisirFil('futur'); $('saisie').focus(); };
$('ouvrir-boussole').onclick = () => { location.href = 'boussole.html'; };   // Boussole des choix (18/10) : placement et habitudes, page à côté de l'app ; bouton du fil Patrimoine (V.0.0.5.9)
filCache();   // au lancement, si l'app rouvre sur un fil sans tuile
// Effacer ce fil : tout de suite à l'écran, annulable 10 s (bandeau « Annuler ») avant de partir au serveur, puis effacé
// sur tous les appareils (audit UX du 13/10 : 5 s était trop court pour une action de cette taille).
$('effacer-fil').onclick = () => { fermerMenu(); if (enVueAPart()) vue(null);
  const nom = (FILS.find(([i]) => i === fil) || [, 'ce fil'])[1];
  const ids = messages.filter(m => (m.fil || 'general') === fil).map(m => m.id);
  if (!ids.length) { bandeau('Rien à effacer dans « ' + nom + ' »', null, 2500); return; }
  supprimer(ids, '« ' + nom + ' » effacé sur tous tes appareils (' + ids.length + ' message' + (ids.length > 1 ? 's' : '') + ')', 10000); };
// Tirer la conversation vers le bas, en haut de la liste, pour actualiser.
let tire = null;
$('messages').addEventListener('touchstart', e => { tire = $('messages').scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
$('messages').addEventListener('touchmove', e => { if (tire === null) return; const d = e.touches[0].clientY - tire;
  $('tirer').style.height = d > 20 ? Math.min(d / 2, 40) + 'px' : '0'; }, { passive: true });
$('messages').addEventListener('touchend', () => { if ($('tirer').offsetHeight >= 36) actualiser(); $('tirer').style.height = '0'; tire = null; });
$('reglages').onclick = () => { fermerMenu(); ouvrirReglages(); };

// ===== V.0.0.4.9 =====
// Connecter un autre appareil : une entrée à part dans le menu ••• ; elle ouvre les Réglages au bon endroit et montre le code tout de suite.
$('vers-appareil').onclick = () => { fermerMenu(); ouvrirReglages();
  };

// Balayer pour changer de fil (APP TÉLÉPHONE : au doigt seulement ; même mécanique que le balayage des remarques dans
// « Mes assistants » de Ma carte de vie : pointeur ≠ souris, 12 px pour décider, le vertical reste celui du téléphone).
// Gauche = fil suivant, droite = fil précédent, dans l'ordre des tuiles ; aux deux bouts, le fil revient en place.
(function balayerFils() {
  const zone = $('messages'); let x0 = null, y0 = 0, dx = 0, id = null, lat = false, t0 = 0;
  const cibleOk = e => !e.target.closest('button, a, textarea, input, select, dialog, .feuille-msg, #resultats');
  const bloque = () => enVueAPart() || selection || !$('recherche').hidden || document.querySelector('dialog[open]') || ORDI.matches;
  const remet = () => { const f = $('flux'); f.style.transition = ''; f.style.transform = ''; f.style.opacity = ''; };
  const voisin = d => { const o = FILS.map(x => x[0]), i = o.indexOf(fil); return i < 0 ? null : o[i + d] || null; };
  zone.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !cibleOk(e) || bloque()) return; x0 = e.clientX; y0 = e.clientY; dx = 0; lat = false; id = e.pointerId; t0 = Date.now(); });
  zone.addEventListener('pointermove', e => { if (x0 === null || e.pointerId !== id) return; dx = e.clientX - x0; const dy = e.clientY - y0;
    if (!lat) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { x0 = null; return; } if (Math.abs(dx) <= 12) return; lat = true; try { zone.setPointerCapture(id); } catch (err) { /* */ } }
    const f = $('flux'), bout = !voisin(dx < 0 ? 1 : -1), r = bout ? .25 : 1;
    f.style.transition = 'none'; f.style.transform = 'translateX(' + dx * r + 'px)'; f.style.opacity = String(Math.max(.3, 1 - Math.abs(dx) * r / (zone.offsetWidth || 320))); });
  zone.addEventListener('pointerup', () => { if (x0 === null) return; x0 = null; if (!lat) return; lat = false;
    const large = zone.offsetWidth || 320, rapide = Date.now() - t0 < 300 && Math.abs(dx) > 50, suivant = voisin(dx < 0 ? 1 : -1);
    if (!suivant || !(Math.abs(dx) > large * .3 || rapide)) { const f = $('flux'); f.style.transition = ''; remet(); return; }
    const f = $('flux'), sens = dx < 0 ? -1 : 1; f.style.transition = 'transform .15s, opacity .15s'; f.style.transform = 'translateX(' + sens * 40 + '%)'; f.style.opacity = '0';
    setTimeout(() => { choisirFil(suivant); f.style.transition = 'none'; f.style.transform = 'translateX(' + -sens * 40 + '%)';
      requestAnimationFrame(() => { f.style.transition = 'transform .15s, opacity .15s'; remet(); setTimeout(() => { f.style.transition = ''; }, 200); });
      try { boutonsFils[suivant].scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* */ }
      const z = $('annonce'); z.textContent = ''; setTimeout(() => { z.textContent = 'Fil ' + nomFil(suivant); }, 50); }, 150); });
  zone.addEventListener('pointercancel', () => { x0 = null; lat = false; remet(); });
})();

// Comité (maquette du Drive, dossier « 25_LIFE PROJET » → « LIFE — maquettes des brainstormings », écran « Le comité ») :
// une table de 5 à 8 sièges, la décision au centre, étapes en haut, la voix qui parle en bas. Affichage seulement : rien n'est
// envoyé ni décidé ici. Deux modes (D3, 2026-10-18), au choix au début de chaque décision et modifiables ensuite :
//   « Les 5 voix »               : la raison, le cœur, l'argent, le temps, toi dans 5 ans ;
//   « Les personnes du sujet »   : 5 à 8 personnes ou rôles choisis par le serveur selon la question.
// Le serveur répond avec, en plus du texte, un CHAMP structuré `comite` { mode, membres:[{id,nom}], parle } : la table se dessine
// avec ces membres et allume celui qui parle. Rien n'est deviné dans le texte ; sans champ (ancien serveur), le texte reste lisible
// et rien ne s'allume. L'étape compte les réponses de LIFE depuis la décision posée (nouvelle décision après 12 h de silence).
const COMITE_VOIX = [{ id: 'raison', nom: 'la raison' }, { id: 'coeur', nom: 'le cœur' }, { id: 'argent', nom: 'l\'argent' }, { id: 'temps', nom: 'le temps' }, { id: 'futur', nom: 'toi dans 5 ans' }];
const COMITE_ROND = { raison: 'R', coeur: 'C', argent: '€', temps: 'T', futur: '+5' };
const COMITE_MODES = [['voix', 'Les 5 voix'], ['personnes', 'Les personnes du sujet']];
// Le champ vient du serveur : rien n'est cru sans contrôle (mode connu, 5 à 8 membres, identifiants simples et distincts).
function tableComite(c) {
  if (!c || typeof c !== 'object' || !['voix', 'personnes'].includes(c.mode) || !Array.isArray(c.membres) || c.membres.length < 5 || c.membres.length > 8) return null;
  const vus = new Set(), membres = [];
  for (const m of c.membres) {
    const id = m && typeof m.id === 'string' ? m.id : '', nom = m && typeof m.nom === 'string' ? m.nom.trim() : '';
    if (!/^[a-z0-9-]{1,24}$/.test(id) || !nom || nom.length > 40 || vus.has(id)) return null;
    vus.add(id); membres.push({ id, nom });
  }
  return { mode: c.mode, membres, parle: typeof c.parle === 'string' && vus.has(c.parle) ? c.parle : '' };
}
function sessionComite() {
  const l = messages.filter(m => (m.fil || 'general') === 'comite' && m.auteur !== 'systeme' && !estBrief(m)), ms = m => Date.parse(String(m.t || '').replace(' ', 'T'));
  let d = 0; for (let i = l.length - 1; i > 0; i--) if (ms(l[i]) - ms(l[i - 1]) > 12 * 3600e3) { d = i; break; }
  return l.slice(d);
}
const modeComite = () => { const m = store.lire('comiteMode', 'voix'); return m === 'personnes' ? 'personnes' : 'voix'; };
// Table à dessiner pour un mode : « voix » = toujours les cinq voix ; « personnes » = les membres du dernier champ reçu dans ce mode
// (aucun siège tant que le serveur n'en a pas choisi). `parle` n'est allumé que si la DERNIÈRE réponse de LIFE porte un champ de ce mode.
function tableDuMode(S, mode) {
  const vies = S.filter(m => m.auteur === 'life'), derniere = vies[vies.length - 1], cd = derniere && tableComite(derniere.comite);
  let membres = mode === 'voix' ? COMITE_VOIX : [];
  if (mode === 'personnes') for (let i = vies.length - 1; i >= 0; i--) { const t = tableComite(vies[i].comite); if (t && t.mode === 'personnes') { membres = t.membres; break; } }
  return { membres, parle: cd && cd.mode === mode && S[S.length - 1] === derniere ? cd.parle : '' };
}
// Ce que l'app joint à un envoi dans le fil Comité : le mode choisi, et la table actuelle en mode « personnes » (pour qu'elle reste la même).
function jointComite(texte) {
  const mode = modeComite(), j = { mode };
  if (mode === 'personnes' && !/^\s*\/comite\b/i.test(texte)) { const m = tableDuMode(sessionComite(), 'personnes').membres; if (m.length) j.membres = m; }
  return j;
}
let sigComite = '';
function majComite(vueAPart) {
  let z = $('comite');
  const voir = fil === 'comite' && !vueAPart && $('recherche').hidden;
  if (!z) { if (!voir) return; z = document.createElement('section'); z.id = 'comite'; z.setAttribute('aria-label', 'Le comité'); $('conv').insertBefore(z, $('tirer')); }
  z.hidden = !voir; document.body.classList.toggle('comite-plein', voir); if (!voir) { document.body.classList.remove('comite-echange'); return; }   // téléphone : entrée dans l'écran plein (css)
  const S = sessionComite(), q = S.find(m => m.auteur === 'moi'), vies = S.filter(m => m.auteur === 'life'), dernier = S[S.length - 1];
  const etape = q ? Math.min(5, Math.max(1, vies.length)) : 0, attend = envoisEnCours || enCoursDans('comite');
  const mode = modeComite(), T = tableDuMode(S, mode), siege = T.membres.find(m => m.id === T.parle) || null;
  const replie = !!store.lire('comiteRepli', false), echange = !!store.lire('comiteEchange', false);
  document.body.classList.toggle('comite-echange', echange);
  const sig = [echange ? 1 : 0, etape, q && q.id, dernier && dernier.id, mode, T.membres.map(m => m.id + m.nom).join(','), T.parle, attend ? 1 : 0, replie ? 1 : 0].join('|');
  if (sig === sigComite) return; sigComite = sig; z.textContent = '';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const tete = el('div', 'cm-tete');
  const ret = el('button', 'cm-retour', '‹ LIFE'); ret.type = 'button'; ret.setAttribute('aria-label', 'Quitter le comité et revenir à LIFE');
  ret.onclick = () => choisirFil(filAvantComite && filAvantComite !== 'comite' ? filAvantComite : 'general');
  tete.append(ret, el('h2', '', 'Le comité'), el('span', 'cm-etape', etape ? 'ÉTAPE ' + etape + ' SUR 5' : 'PAS ENCORE DE DÉCISION'));
  const rep = el('button', 'cm-repli', replie ? 'Montrer la table' : 'Réduire'); rep.type = 'button'; rep.setAttribute('aria-expanded', String(!replie));
  rep.onclick = () => { store.ecrire('comiteRepli', !replie); sigComite = ''; majComite(false); }; tete.appendChild(rep);
  const ech = el('button', 'cm-echange', echange ? 'La table' : 'L\'échange'); ech.type = 'button'; ech.setAttribute('aria-pressed', String(echange));
  ech.onclick = () => { store.ecrire('comiteEchange', !echange); sigComite = ''; majComite(false); if (!echange) $('messages').scrollTop = $('messages').scrollHeight; }; tete.appendChild(ech);
  const barre = el('div', 'cm-barre'); barre.setAttribute('role', 'img'); barre.setAttribute('aria-label', etape ? 'Étape ' + etape + ' sur 5' : 'Aucune étape');
  for (let i = 1; i <= 5; i++) barre.appendChild(el('i', i <= etape ? 'on' : ''));
  const modes = el('div', 'cm-modes'); modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'Autour de la table');
  COMITE_MODES.forEach(([k, nom]) => { const b = el('button', 'cm-mode' + (k === mode ? ' on' : ''), nom); b.type = 'button'; b.setAttribute('aria-pressed', String(k === mode));
    b.onclick = () => { if (k === modeComite()) return; store.ecrire('comiteMode', k); sigComite = ''; majComite(false);
      direAuLecteur('Table : ' + nom + '. Elle s\'applique à ton prochain message.'); }; modes.appendChild(b); });
  z.append(tete, barre, modes);
  if (!replie) {
    const table = el('div', 'cm-table' + (T.membres.length > 5 ? ' large' : '')), centre = el('div', 'cm-centre');
    centre.append(el('small', '', q ? 'SUR LA TABLE' : 'LA TABLE EST VIDE'), el('b', '', q ? String(q.texte).slice(0, 90) : 'Pose ta décision ci-dessous'));
    table.appendChild(centre);
    T.membres.forEach((m, i) => { const a = (-90 + i * 360 / T.membres.length) * Math.PI / 180, e = el('div', 'cm-siege' + (siege && siege.id === m.id ? ' parle' : '') + (mode === 'voix' && m.id === 'futur' ? ' futur' : ''));
      e.style.left = (50 + 43 * Math.cos(a)) + '%'; e.style.top = (50 + 43 * Math.sin(a)) + '%'; e.title = m.nom;
      const lettre = mode === 'voix' && COMITE_ROND[m.id] ? COMITE_ROND[m.id] : ((m.nom.match(/[A-Za-zÀ-ÿ0-9]/) || ['?'])[0]).toUpperCase();
      e.append(el('span', 'cm-rond', lettre), el('small', '', m.nom)); table.appendChild(e); });
    if (!T.membres.length) centre.append(el('small', 'cm-aide', 'Cocon choisira les personnes selon ta question.'));
    z.appendChild(table);
  }
  const parole = el('div', 'cm-parole'); parole.setAttribute('role', 'status');
  if (attend) { parole.append(el('small', '', 'LE COMITÉ DÉLIBÈRE'), el('p', '', '…')); }
  else if (dernier && dernier.auteur === 'life') { parole.append(el('small', '', (siege ? siege.nom.toUpperCase() : 'LE COMITÉ') + ' PREND LA PAROLE'), el('p', '', String(dernier.texte).replace(/\s+/g, ' ').slice(0, 220))); }
  else parole.append(el('small', '', 'LE COMITÉ T\'ÉCOUTE'), el('p', '', q ? 'Réponds-lui : le comité continue à partir de là.' : 'Choisis ta table, puis écris la décision que tu hésites à prendre. Il te posera ses questions, une voix après l\'autre.'));
  z.append(parole, el('p', 'cm-pied', 'Le comité guide. Il ne décide jamais à ta place.'));
}

// Jour / nuit : automatique → jour → nuit → automatique ; gardé sur l'appareil
const THEMES = { auto: 'Jour / nuit : automatique', jour: 'Mode jour', nuit: 'Mode nuit' };
function appliquerTheme(t) {
  if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  const nuit = t === 'nuit' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.setAttribute('content', nuit ? '#0e1830' : '#f5eee2'); m.removeAttribute('media'); });
  $('theme').title = THEMES[t]; $('theme').setAttribute('aria-label', THEMES[t]);
}
let theme = store.lire('theme', 'auto'); appliquerTheme(theme);
$('theme').onclick = e => { e.stopPropagation(); theme = { auto: 'jour', jour: 'nuit', nuit: 'auto' }[theme] || 'auto'; store.ecrire('theme', theme); appliquerTheme(theme); bandeau(THEMES[theme], null, 2500); };
$('annuler').onclick = () => $('dlg').close();
$('annuler').onclick = () => $('dlg').close();
// Effacer cet appareil : seulement ce que LIFE garde ici (clés « life. » et caches « life- ») ; la carte et les autres apps
// du même site ne sont pas touchées. Confirmation forte : retaper EFFACER.
$('effacer-appareil').onclick = () => { $('ef-saisie').value = ''; $('ef-ok').disabled = true; ouvrirDialogue($('dlg-effacer')); $('ef-saisie').focus(); };
$('ef-saisie').addEventListener('input', () => { $('ef-ok').disabled = $('ef-saisie').value.trim().toUpperCase() !== 'EFFACER'; });
$('ef-non').onclick = () => $('dlg-effacer').close();
$('ef-ok').onclick = async () => {
  if ($('ef-saisie').value.trim().toUpperCase() !== 'EFFACER') return;
  try { Object.keys(localStorage).filter(k => k.startsWith('life.')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* stockage indisponible */ }
  try { for (const k of await caches.keys()) if (k.startsWith('life-')) await caches.delete(k); } catch (e) { /* pas de cache */ }
  location.replace(location.pathname);
};
// Une actualisation = une exécution du serveur (quota). Après un envoi, les nouveaux messages arrivent dans la réponse :
// pas d'appel en plus.
//   APP TÉLÉPHONE : au retour dans l'app, pas plus d'une fois toutes les 5 minutes ; aucune relève en arrière-plan.
//   APP ORDINATEUR : au retour sur l'onglet ou la fenêtre (focus) après 2 minutes, et toutes les 15 minutes tant que la
//   fenêtre est visible et qu'on s'en est servi dans les 2 dernières heures.
let derniereActu = 0, derniereActivite = Date.now();
const ORDI = matchMedia('(min-width: 900px) and (pointer: fine)');
const RETOUR_TEL = 5 * 60e3, RETOUR_ORDI = 2 * 60e3, RELEVE_ORDI = 15 * 60e3, VEILLE_ORDI = 2 * 3600e3;
const siPasRecent = seuil => { if (!DEMO && document.visibilityState === 'visible' && Date.now() - derniereActu > seuil && cle() && adresse()) actualiser(); };
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') siPasRecent(ORDI.matches ? RETOUR_ORDI : RETOUR_TEL);
  if (document.visibilityState === 'hidden') confirmerSuppression();   // on quitte l'app : la suppression en attente part
});
window.addEventListener('focus', () => { if (ORDI.matches) siPasRecent(RETOUR_ORDI); });
['pointerdown', 'keydown', 'wheel'].forEach(ev => window.addEventListener(ev, () => { derniereActivite = Date.now(); }, { passive: true, capture: true }));
setInterval(() => { if (ORDI.matches && Date.now() - derniereActivite < VEILLE_ORDI) siPasRecent(RELEVE_ORDI - 30e3); }, 60e3);
window.addEventListener('pagehide', confirmerSuppression);

// Connexion d'un autre appareil : le lien porte l'adresse et la clé dans le « # », qui n'est jamais envoyé à un serveur.
// À l'ouverture, on les range sur l'appareil puis on efface le « # » de la barre d'adresse et de l'historique.
if (DANS_CARTE) { document.body.classList.add('dans-carte'); $('retour-carte').hidden = false; $('vers-carte').hidden = true;
  $('retour-carte').onclick = () => { try { window.parent.postMessage({ life: 'fermer' }, location.origin); } catch (e) { /* */ } }; }
$('vers-carte').onclick = () => { $('menu').hidden = true; location.href = '../carte-de-vie/'; };
// Ma carte de vie peut PRÉPARER un message (jamais l'envoyer) : elle choisit le fil et remplit la saisie, la personne relit et
// touche Envoyer. Seulement depuis la page qui contient LIFE, sur la même origine (cerveau « Ma mémoire » : oublie, pause…).
if (DANS_CARTE) window.addEventListener('message', e => {
  if (e.origin !== location.origin || e.source !== window.parent) return;
  const d = e.data || {}; if (d.life !== 'preparer' || typeof d.texte !== 'string' || !d.texte.trim()) return;
  choisirFil(FILS.concat(FILS_CACHES).some(x => x[0] === d.fil) ? d.fil : 'general');
  const s = $('saisie'); s.value = d.texte.slice(0, 2000); ajuster(); s.focus(); });
if (DANS_CARTE) try { window.parent.postMessage({ life: 'pret' }, location.origin); } catch (e) { /* */ }
const VERSION = 'V.0.0.9.3';   // un chiffre par position : V.0.0.3.7, puis V.0.0.3.8… ; à augmenter à chaque mise en ligne (avec CACHE dans sw.js)
$('version').textContent = 'Version ' + VERSION + ' · mise à jour automatique'; $('ver-haut').textContent = VERSION;
// Connecter un autre appareil (audit de sécurité LT2, LO1) : avec un serveur qui le permet (version 3, « transfert »),
// le code ne contient PLUS la clé : l'appareil dépose au serveur un paquet chiffré (AES-GCM, clé de 128 bits tirée au
// hasard), et le code ne porte que l'adresse, le numéro du paquet et la clé de déchiffrement. Le nouvel appareil retire
// le paquet UNE SEULE FOIS, dans les 2 minutes : une photo du code, ou l'historique d'un lecteur, ne sert plus à rien
// ensuite. Le serveur, lui, ne voit jamais la clé en clair. Avec un ancien serveur : l'ancien lien (clé dedans), signalé.
const b64u = o => btoa(typeof o === 'string' ? unescape(encodeURIComponent(o)) : String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deb64u = t => { const b = t.replace(/-/g, '+').replace(/_/g, '/'); return atob(b + '==='.slice((b.length + 3) % 4)); };
const octets = t => Uint8Array.from(deb64u(t), c => c.charCodeAt(0));
async function lienConnexion() {
  const o = { a: adresse(), c: cle() }; if (store.lire('cleLife', '')) o.l = store.lire('cleLife', '');
  // V.0.0.4.9 : plus jamais de clé dans un lien ni dans un code. Sans serveur à jour (code à usage unique), on refuse au lieu de
  // retomber sur l'ancien lien « #connexion= » qui portait la clé en clair (la réception d'un tel lien reste possible, plus loin).
  if (!store.lire('transfert', false) || !(window.crypto && crypto.subtle)) throw new Error('le serveur doit être mis à jour pour un code à usage unique (la clé ne passe jamais dans un lien)');
  const k = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ck = await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, ck, new TextEncoder().encode(JSON.stringify({ c: o.c, l: o.l || '' }))));
  const paquet = new Uint8Array(12 + ct.length); paquet.set(iv); paquet.set(ct, 12);
  const id = nouvelId() + nouvelId();   // 28 caractères
  await appel({ action: 'transfert_deposer', id, donnees: b64u(paquet) });
  return { lien: location.origin + location.pathname + '#transfert=' + b64u(JSON.stringify({ a: o.a, i: id, k: b64u(k) })), unique: true };
}
async function retirerTransfert(n) {   // nouvel appareil : retire le paquet (une fois) et le déchiffre
  const url = n.a.replace(/\/life\/?$/, '/life-transfert');
  if (url === n.a) throw new Error('adresse inattendue');
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'transfert_retirer', id: n.transfert.i }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok || typeof j.donnees !== 'string') throw new Error(j.erreur || 'code inconnu, déjà utilisé ou expiré');
  const p = octets(j.donnees), ck = await crypto.subtle.importKey('raw', octets(n.transfert.k), 'AES-GCM', false, ['decrypt']);
  const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, ck, p.slice(12))));
  if (typeof o.c !== 'string' || !o.c.trim()) throw new Error('code illisible');
  return { c: o.c.trim(), l: typeof o.l === 'string' ? o.l.trim() : '' };
}
// presse-papiers vidé après un délai (lien ou clé copiés) ; sans effet si le navigateur le refuse
const viderPressePapiers = ms => setTimeout(() => { try { if (document.hasFocus()) navigator.clipboard.writeText('').catch(() => {}); } catch (e) { /* */ } }, ms);
function pretAConnecter() {
  if (adresse() && cle()) return true;
  etat('enregistre d\'abord l\'adresse et la clé'); return false;
}
let qrCharge = null;
const chargerQr = () => (qrCharge = qrCharge || new Promise((ok, ko) => { const s = document.createElement('script'); s.src = POLITIQUE.createScriptURL('qr.js'); s.onload = ok; s.onerror = ko; document.head.appendChild(s); }));
// Installation : Chrome (Android, ordinateur) donne l'invitation « beforeinstallprompt » ; on la garde pour le bouton
// « Installer LIFE » affiché après une connexion par code. Sans elle (iPhone, ou Chrome qui croit l'app déjà là) : le geste à faire.
let invitation = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invitation = e; });
window.addEventListener('appinstalled', () => { $('installe').hidden = true; annonce('LIFE est installée ✓'); });
function proposerInstallation() {
  if (window.matchMedia('(display-mode: standalone)').matches) return;   // déjà ouverte comme app
  setTimeout(() => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    if (!invitation) $('installe-txt').textContent = ios
      ? 'Pour l\'installer : touche Partager (le carré avec une flèche), puis « Sur l\'écran d\'accueil ».'
      : 'Pour l\'installer : menu ⋮ de Chrome → « Installer l\'application » (ou « Ajouter à l\'écran d\'accueil »). Pas la flèche ⬇, qui enregistre seulement la page.';
    $('installe-ok').hidden = !invitation;
    $('installe')._ouvreur = document.activeElement !== document.body ? document.activeElement : null;
    $('installe').hidden = false; ($('installe-ok').hidden ? $('installe-non') : $('installe-ok')).focus();
  }, 1200);   // laisse à Chrome le temps d'envoyer son invitation
}
$('installe-ok').onclick = async () => {
  if (!invitation) return;
  invitation.prompt(); const r = await invitation.userChoice.catch(() => ({})); invitation = null;
  $('installe').hidden = true; if (r && r.outcome === 'accepted') annonce('installation en cours…');
};
function fermerInstalle() { $('installe').hidden = true; const o = $('installe')._ouvreur; if (o && o.isConnected && o.offsetParent) o.focus(); else $('saisie').focus(); }
$('installe-non').onclick = fermerInstalle;
// le message reste après la première actualisation, puis s'efface
function annonce(t) { setTimeout(() => bandeau(t, null, 5000), 1500); }
// Un lien reçu ne remplace JAMAIS l'adresse ni la clé sans confirmation : la boîte montre le serveur (son nom d'hôte).
// Le nom du serveur est affiché en gros, un toucher sur « Connecter » suffit (décision de la propriétaire, 19/10 : rien à taper).
// Appareil déjà relié à un autre serveur : le lien est refusé.
let connexionEnAttente = null;
const hoteDe = a => { try { return new URL(a).host.toLowerCase(); } catch (e) { return ''; } };
function recevoirConnexion(ev) {
  const m = location.hash.match(/^#(connexion|transfert)=([A-Za-z0-9_-]+)$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  let o;
  try {
    o = JSON.parse(decodeURIComponent(escape(deb64u(m[2]))));
    if (!/^https:\/\/[^\s]+$/.test(o.a || '') || !hoteDe(o.a)) throw new Error('lien incomplet');
    if (m[1] === 'transfert' ? !(/^[a-z0-9]{20,40}$/.test(o.i || '') && /^[A-Za-z0-9_-]{22}$/.test(o.k || '')) : (typeof o.c !== 'string' || !o.c.trim())) throw new Error('lien incomplet');
  } catch (e) { annonce('lien de connexion illisible'); return; }
  // code à usage unique : la clé n'est pas dans le lien, elle sera retirée du serveur après confirmation
  const nouveau = m[1] === 'transfert' ? { a: o.a, transfert: { i: o.i, k: o.k } } : { a: o.a, c: o.c.trim(), l: typeof o.l === 'string' ? o.l.trim() : '' };
  const hote = hoteDe(nouveau.a), actuel = adresse() ? hoteDe(adresse()) : '';
  if (!nouveau.transfert && nouveau.a === adresse() && nouveau.c === cle() && (!nouveau.l || nouveau.l === store.lire('cleLife', ''))) { annonce('cet appareil est déjà connecté ✓'); return; }
  const meme = actuel && actuel === hote, refuse = actuel && !meme;
  connexionEnAttente = refuse ? null : nouveau;
  $('cx-titre').textContent = refuse ? 'Lien refusé' : 'Connecter cet appareil ?';
  $('cx-hote').textContent = hote;
  // Appareil déjà relié à un serveur : un lien ne peut JAMAIS en changer (refus par défaut) ; même serveur : un toucher.
  $('cx-avert').textContent = refuse ? 'Cet appareil est relié au serveur « ' + actuel + ' ». Un lien ne peut pas le remplacer : rien n\'a changé. Pour changer de serveur, saisis toi-même l\'adresse dans les Réglages.'
    : meme ? 'C\'est le serveur déjà enregistré sur cet appareil : seule la clé sera mise à jour.'
    : 'Ne continue que si c\'est toi qui as créé ce lien (code montré par ton autre appareil).';
  $('cx-ok').hidden = !!refuse; $('cx-ok').disabled = false;
  $('cx-non').textContent = refuse ? 'Fermer' : 'Refuser';
  if ($('dlg').open) $('dlg').close();
  ouvrirDialogue($('dlg-connexion'));
  (refuse ? $('cx-non') : $('cx-ok')).focus();
}
$('cx-ok').onclick = async () => {
  const n = connexionEnAttente; if (!n) return;
  const actuel = adresse() ? hoteDe(adresse()) : '';
  if (actuel && actuel !== hoteDe(n.a)) return;   // jamais un autre serveur par un lien
  connexionEnAttente = null; $('dlg-connexion').close();
  if (!actuel) {   // appareil neuf : la règle de sécurité du lancement n'autorise encore aucun serveur. On enregistre
    // l'adresse (et la clé si le lien la porte), puis on relance : la nouvelle règle nomme ce serveur exact, et la
    // connexion se termine (retrait du code à usage unique) après la relance.
    store.ecrire('adresseDuLien', true); store.effacer('curseur'); store.ecrire('adresse', n.a);
    if (!n.transfert) { store.ecrire('cle', n.c); if (n.l) store.ecrire('cleLife', n.l); }
    try { sessionStorage.setItem('life.reprise', JSON.stringify(n.transfert ? { a: n.a, transfert: n.transfert } : { a: n.a })); } catch (e) { /* sans reprise : les Réglages s'ouvriront */ }
    location.reload(); return;
  }
  finirConnexion(n, false);
};
// Fin d'une connexion par lien (même serveur, ou appareil neuf après la relance) ; neuf = l'adresse vient d'être posée.
async function finirConnexion(n, neuf) {
  if (n.transfert) {   // code à usage unique : la clé est retirée du serveur maintenant (une seule fois)
    try { Object.assign(n, await retirerTransfert(n)); }
    catch (e) {
      if (neuf) { store.effacer('adresse'); store.effacer('adresseDuLien'); store.effacer('curseur'); }   // rien de relié : comme avant le lien
      bandeau('Connexion impossible : ' + ((e && e.message) || 'code illisible') + '. Montre un nouveau code sur l\'autre appareil.', null, 9000, true);
      if (!(cle() && adresse())) setTimeout(ouvrirReglages, 300); return; }
    store.ecrire('cle', n.c); if (n.l) store.ecrire('cleLife', n.l); store.effacer('cleRefusee');
  } else if (!neuf) { store.ecrire('adresse', n.a); store.ecrire('cle', n.c); if (n.l) store.ecrire('cleLife', n.l); store.effacer('cleRefusee'); }
  annonce('appareil connecté ✓'); proposerInstallation(); actualiser(); retirerServeur();
}
$('cx-non').onclick = () => {
  connexionEnAttente = null; $('dlg-connexion').close();
  bandeau('Lien de connexion ' + ($('cx-ok').hidden ? 'refusé' : 'ignoré') + ' : rien n\'a changé sur cet appareil.', null, 5000);
  if (!(cle() && adresse())) ouvrirReglages();
};
$('dlg-connexion').addEventListener('cancel', () => { connexionEnAttente = null; });
recevoirConnexion();
window.addEventListener('hashchange', recevoirConnexion);

// Mise à jour automatique : l'app vérifie s'il y a une nouvelle version à chaque retour au premier plan (et toutes les heures).
// La nouvelle version s'installe d'elle-même ; on recharge tout de suite si rien n'est en cours, sinon un bouton le propose.
if ('serviceWorker' in navigator) {
  const pageAvecSW = !!navigator.serviceWorker.controller;
  let recharge = false;
  const rechargerSiLibre = () => {
    if (recharge) return;
    if (!$('saisie').value.trim() && !$('dlg').open && !envoisEnCours) { recharge = true; location.reload(); }
    else $('maj').hidden = false;
  };
  $('maj').onclick = () => { recharge = true; location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (pageAvecSW) rechargerSiLibre(); });
  navigator.serviceWorker.register(POLITIQUE.createScriptURL('sw.js'), { updateViaCache: 'none' }).then(reg => {
    const verifier = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifier(); });
    setInterval(verifier, 60 * 60e3);
  }).catch(() => {});
}
// Aperçu (?demo) : une conversation d'exemple, sans clé ni réseau.
setTimeout(() => { const o = $('ouverture'); if (o) { o.classList.add('fini'); setTimeout(() => o.remove(), 400); } }, 650);
// Reprise d'une connexion par lien sur un appareil neuf (voir « cx-ok ») : seulement si la règle de ce lancement nomme
// bien ce serveur, et une seule fois.
let reprise = null;
try { reprise = JSON.parse(sessionStorage.getItem('life.reprise') || 'null'); sessionStorage.removeItem('life.reprise'); } catch (e) { reprise = null; }
if (!reprise || typeof reprise.a !== 'string' || reprise.a !== adresse() || hoteDe(reprise.a) !== HOTE_CSP.toLowerCase()) reprise = null;
if (DEMO) {
  fil = 'general'; vus = {}; epingles = { travail: ['d5'] };
  messages = [
    { id: 'd1', t: '2026-10-13 07:50:00', auteur: 'systeme', fil: 'general', texte: '☀️ Bonjour — mardi 13 octobre\n\n━━ L\'essentiel\n• 1 suivi en retard, à reprendre aujourd\'hui.\n• 17 nouvelles offres d\'emploi.\n\n━━ Marchés\nLes marchés montent sans à-coup : rien d\'inhabituel cette semaine. La BCE parle jeudi, c\'est le rendez-vous à surveiller.' },
    { id: 'd2', t: '2026-10-13 09:12:00', auteur: 'moi', fil: 'general', texte: 'j\'ai combien de candidatures en attente ?' },
    { id: 'd3', t: '2026-10-13 09:12:06', auteur: 'life', fil: 'general', texte: '4 candidatures attendent une réponse. La plus ancienne : Atelier Dupont, envoyée il y a 12 jours — je te prépare une relance ?' },
    { id: 'd4', t: '2026-10-13 09:13:00', auteur: 'moi', fil: 'general', texte: 'oui' },
    { id: 'd4b', t: '2026-10-13 09:13:08', auteur: 'life', fil: 'general', texte: 'C\'est prêt : la relance est dans tes brouillons. Je te la rappelle vendredi si Dupont ne répond pas ?' },
    { id: 'd5', t: '2026-10-13 12:01:00', auteur: 'systeme', fil: 'travail', texte: '💼 2 offres qui te ressemblent\n★ Chef de projet — Agence A · 8/10\n★ Projeteur — Agence B · 8/10' },
    { id: 'd6', t: '2026-10-13 12:02:00', auteur: 'life', fil: 'travail', texte: 'La relance pour Atelier Dupont est prête en brouillon dans ta boîte mail.' },
    { id: 'd7', t: '2026-10-13 12:05:00', auteur: 'life', fil: 'travail', texte: 'Studio K a répondu : entretien proposé jeudi 10 h.' },
    { id: 'd9', t: '2026-10-13 07:55:00', auteur: 'systeme', fil: 'systeme', texte: '🛠 Rapport du système — mardi 13 octobre\n━━ En bref\n• 52 workflows en ordre · 0 erreur en 24 h\n• Quota : 612 / 2 500 exécutions ce mois-ci\n━━ À publier\n• Aucun brouillon en attente\n━━ Sécurité\n• Vérification de la carte : tout va bien' },
    { id: 'd8', t: '2026-10-13 19:00:00', auteur: 'systeme', fil: 'patrimoine', texte: '📚 Cours de finance n° 6 : « La diversification » — à lire dans l\'app, dans l\'app.' }
  ];
  afficher();
} else {
  afficher();
  if (reprise) finirConnexion(reprise, true);
  else if (cle() && adresse()) { actualiser(); retirerServeur(); if (Object.keys(enCours).length) attendreReponse(); } else if (!connexionEnAttente) ouvrirReglages();
}
