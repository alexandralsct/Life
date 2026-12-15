// Décisions du 2026-12-15 : (3) marchés publics dans « À valider » : Valider = je réponds (candidature + rappel côté serveur) ;
// (1) offres périmées : date limite passée, ou 30 jours après la publication (à défaut, après la première fois trouvée) ; les « mises de côté » ne périment pas.
import { fauxServeur, ouvrir, attendre, pause } from './outils.mjs';

const auj = new Date(), iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const jour = n => { const d = new Date(auj); d.setDate(d.getDate() + n); return iso(d); };

function maquetteMarches() {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => {
    if (c.action === 'marches') {
      S.recu.push(c);
      if (c.op === 'liste') return { ok: true, jour: iso(auj), resume: { total: 3 }, liste: [
        { id: 'BOAMP-1', structure: 'Mairie de Lorient', ville: '56', limite: jour(10), score: 6, detail: 'Réhabilitation <b>école</b>', lien: 'https://boamp.test/1' },
        { id: 'BOAMP-2', structure: 'Ville de Brest', ville: '29', limite: jour(-2), score: 3, detail: 'Périmé côté appareil', lien: 'https://boamp.test/2' },
        { id: 'BOAMP-3', structure: 'Commune de Vannes', ville: '', limite: '', score: 0, detail: 'Sans limite', lien: 'javascript:alert(1)' }] };
      return { ok: true, message: c.op === 'valider' ? 'Marché validé : il passe en « Candidature ». Rappel créé.' : 'Marché écarté : il ne reviendra pas.' };
    }
    if (c.action === 'a_valider' || c.action === 'viager' || c.action === 'side_business') return c.op === 'liste' ? { ok: true, propositions: [], anciennes: [], liste: [], resume: {}, jour: iso(auj) } : { ok: true };
    return null;
  };
  return S;
}
const ouvrirValider = async A => { await A.page.evaluate(() => document.getElementById('valider').click()); await attendre(() => A.page.$('#vue-valider .av-prop')); };
const titres = p => p.$$eval('#vue-valider .av-prop strong', l => l.map(s => s.firstChild.textContent));

function maquetteOffres(pub, pri, pis) {
  const S = fauxServeur(); S.recu = [];
  S.repondre = c => {
    if (c.action === 'offres_public' && c.op === 'liste') return { ok: true, jour: iso(auj), liste: pub, resume: { total: pub.length, nouvelles: 0, zone: 0 } };
    if (c.action === 'candidater' && c.op === 'liste') return { ok: true, offres: pri };
    if (c.action === 'pistes' && c.op === 'liste') return { ok: true, offres: pis, pistes: [], sources: [], jour: iso(auj) };
    if (c.action === 'offres_public' || c.action === 'candidater') { S.recu.push(c); return { ok: true, message: 'ok' }; }
    return null;
  };
  return S;
}
const O = (ref, o) => Object.assign({ reference: ref, organisme: 'Ville', intitule: 'Offre ' + ref, lieu: 'Rennes', departement: '35', zone: true, teletravail: '', versant: '', date_fin: '', nouvelle: false, lien: 'https://exemple.test/' + ref, publication: '', premiere_vue: '' }, o);
const titresOffres = p => p.$$eval('#vue-offres .vf-art strong', l => l.map(s => s.firstChild.textContent));

export const tests = [
{ nom: 'Marchés publics : Valider = je réponds, Écarter ; un marché à date limite passée n\'apparaît pas', f: async ({ nav, st, profil, verif }) => {
  const S = maquetteMarches(), A = await ouvrir(nav, st, profil, S), p = A.page; await ouvrirValider(A);
  const t = await titres(p);
  verif(t.join('|') === 'Mairie de Lorient|Commune de Vannes', 'marché périmé absent, les deux autres affichés', t);
  const bts = await p.$$eval('#vue-valider .av-prop:first-child .cd-actions button', l => l.map(b => b.textContent));
  verif(bts.join('|') === 'Valider — je réponds|Écarter', 'boutons Valider et Écarter (pas de « Plus tard » : rien à reporter côté serveur)', bts);
  verif(await p.$$eval('#vue-valider .av-prop a', l => l.map(a => a.href).join()) === 'https://boamp.test/1', 'seul le lien https est gardé');
  verif(!(await p.$('#vue-valider .av-prop b')), 'texte du détail posé en textContent');
  const chip = await p.$$eval('#vue-valider .of-filtre', l => l.map(b => b.textContent));
  verif(chip.some(x => x.startsWith('Marchés publics (2)')), 'filtre « Marchés publics » avec son compte', chip);
  await p.evaluate(() => document.querySelector('#vue-valider .av-prop:first-child .cd-oui').click());
  verif(await attendre(async () => (await titres(p)).join() === 'Commune de Vannes'), 'le marché validé quitte la liste');
  verif(S.recu.some(c => c.op === 'valider' && c.id === 'BOAMP-1'), 'demande « valider » envoyée', S.recu);
  verif(/Candidature/.test(await p.$eval('#vue-valider', e => e.textContent)), 'message du serveur affiché (candidature + rappel)');
  await p.evaluate(() => document.querySelector('#vue-valider .av-prop .cd-non').click());
  verif(await attendre(async () => (await titres(p)).length === 0), 'Écarter : disparaît');
  verif(S.recu.some(c => c.op === 'ecarter' && c.id === 'BOAMP-3'), 'demande « ecarter » envoyée', S.recu);
  verif(S.recu.every(c => !/envoyer|publier|payer/.test(JSON.stringify(c))), 'aucune action bloquée');
  await A.ctx.close();
} },
{ nom: 'Offres : périmées (date limite passée, 30 jours après publication ou première vue) ; les mises de côté ne périment pas', f: async ({ nav, st, profil, verif }) => {
  const pub = [O('P1', { date_fin: jour(-1) }), O('P2', { date_fin: jour(5), publication: jour(-90) }), O('P3', { publication: jour(-31) }),
    O('P4', { publication: jour(-30) }), O('P5', { premiere_vue: jour(-40) }), O('P6', { premiere_vue: jour(-3) }), O('P7', {})];
  const pri = [{ id: 'OFF-001', titre: 'Privée vieille', entreprise: 'A', lieu: 'Nantes', contrat: '', score: 5, raison: '', url: 'https://exemple.test/o1', trouvee: jour(-45) },
    { id: 'OFF-002', titre: 'Privée récente', entreprise: 'B', lieu: 'Lyon', contrat: '', score: 5, raison: '', url: 'https://exemple.test/o2', trouvee: jour(-2) }];
  const S = maquetteOffres(pub, pri, []), A = await ouvrir(nav, st, profil, S), p = A.page;
  await p.evaluate(() => document.getElementById('offres').click()); await attendre(() => p.$('#vue-offres .vf-art'));
  const t = (await titresOffres(p)).sort();
  verif(t.join('|') === 'Offre P2|Offre P4|Offre P6|Offre P7|Privée récente', 'ne restent que les offres non périmées', t);
  // une mise de côté ancienne reste dans « Mises de côté » même rechargée
  await A.ctx.close();
  const B = await ouvrir(nav, st, profil, S, { init: { offres_cote: [{ cle: 'public:PX', liste: 'public', src: 'public', id: 'PX', titre: 'Mise de côté ancienne', org: 'V', lieu: '', lien: '', fin: jour(-100), nouveau: false, zone: false, score: 0, pub: jour(-200), vu: jour(-200), detail: '' }] } });
  await B.page.evaluate(() => document.getElementById('offres').click()); await attendre(() => B.page.$('#vue-offres .of-vue'));
  await B.page.evaluate(() => document.querySelectorAll('#vue-offres .of-vue')[1].click());
  verif(await attendre(async () => (await titresOffres(B.page)).join() === 'Mise de côté ancienne'), 'mise de côté périmée par ses dates : toujours là');
  await B.ctx.close();
} }];
