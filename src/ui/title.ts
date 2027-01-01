import type { Content, Difficulty, NewGameOpts, SpriteLook } from '../core/types';
import { $, esc, lireVolume, readFile, volumeHtml } from './dom';
import type { Options } from './dom';
import { drawCharacter } from '../render';
import { LOOK_BASE, fullLook } from '../core/look';
import { allureClic, allureHtml } from './allure';
import { bouton, verifie } from './pwa';
import type { Table } from './table';
import { MAX_MONDES, MAX_PERSOS, mondeDe, type Duree, type Saves } from './saves';
const st = { name: '', look: fullLook(LOOK_BASE), diff: 'normal' as Difficulty, seed: '', monde: '' /* emplacement choisi, vide pour un monde neuf */, nom: '' };
const SAISON: Record<string, string> = { printemps: 'printemps', ete: 'été', automne: 'automne', hiver: 'hiver' };
/** « Temps de jeu : 3 h 05 », et d'où part le compte pour une partie commencée avant lui. */
const temps = (d: Duree | null, quoi: string) => { if (!d) return 'Temps de jeu : compté dès la prochaine partie'; const m = Math.floor(d.s / 60), h = Math.floor(m / 60); return `Temps de jeu : ${h ? `${h} h ${String(m % 60).padStart(2, '0')}` : m ? `${m} min` : "moins d'une minute"}${d.depuis ? `, compté depuis le ${quoi} ${d.depuis}` : ''}`; };
let raf = 0;
const graine = (t: string) => { t = t.trim(); let seed = 0; if (/^\d+$/.test(t)) return Number(t) >>> 0; if (!t) return Math.floor(Math.random() * 1e9); for (const ch of t) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0; return seed; };

export interface TitleCb {
  /** Reprend un personnage, dans le monde donné ou dans le sien. */ play(perso: string, monde?: string): boolean;
  /** Revient à la sauvegarde demandée au menu. */ point(perso: string): boolean;
  /** Commence une partie : monde neuf, ou emplacement `monde`. */ create(o: NewGameOpts, monde?: string): void;
  addMonde(o: { nom: string; seed: number; difficulty: Difficulty }, look: SpriteLook): string | null /* emplacement créé */;
  /** Texte d'erreur ; `ask` : ce que l'import remplacerait, à confirmer. */ importText(t: string, sure: boolean): { err?: string; ask?: string };
  /** Code du salon porté par l'adresse, vide sans invitation, null si le jeu n'est pas servi avec un salon. */ code: string | null; /** À dire en arrivant. */ mot: string;
  /** Entre au hub d'un ami. */ rejoint(code: string): void; table: Table; /** Un personnage neuf, sans monde ; null si la place manque. */ addPerso(o: { name: string; look: SpriteLook }): string | null;
  options: Options; volume(k: 'musique' | 'effets', v: number): void;
}
export function showTitle(content: Content, saves: Saves, anciens: string[], cb: TitleCb) {
  const root = $('#ecran'); root.hidden = false; let perso = '', monde = '', sure = '' /* suppression ou retour en attente de confirmation */, ami = cb.code ?? ''; const T = cb.table;
  const home = () => {
    const c = saves.courant, jouable = c && c.monde, vide = !saves.persos().length;
    root.innerHTML = `<canvas id="decor"></canvas><div class="titre"><h1>Sègnou</h1><p>Tu arrives sans terre, sans toit et sans nom. Le reste se bâtit.</p>
    <div class="choix">${jouable ? `<button class="fort" id="continuer">Continuer, ${esc(c.nom)} niv. ${c.niveau}<small>${esc(c.lieu)}</small></button>` : ''}${vide ? '' : `<button class="${jouable ? '' : 'fort'}" id="choisir">Personnages et mondes</button>`}<button class="${vide ? 'fort' : ''}" id="neuf">Nouvelle partie</button>${cb.code === null ? '' : '<button id="ami">Jouer à plusieurs</button>'}<button id="imp">Importer une sauvegarde</button><button id="installer" hidden>Installer l'application</button></div>
    <input type="file" id="fic-imp" accept=".json,application/json" hidden aria-label="Fichier de sauvegarde"><p id="err-imp" class="neg" role="status">${anciens.length ? "Une ancienne partie n'a pas pu être reprise. Elle reste dans ce navigateur, intacte." : esc(cb.mot)}</p>
    <div class="sons">${volumeHtml('Musique', cb.options.musique, 'data-vol="musique"')}${volumeHtml('Sons', cb.options.effets, 'data-vol="effets"')}</div></div>`;
    bouton(); scene($<HTMLCanvasElement>('#decor')); const err = (t: string) => { const p = $('#err-imp'); if (p) p.textContent = t; };
    if (jouable) $('#continuer').onclick = () => { if (!cb.play(c.id)) err('Cette sauvegarde est illisible.'); }; if (!vide) $('#choisir').onclick = () => { perso = c?.id ?? ''; monde = c?.monde ?? ''; sure = ''; choose(); };
    if (cb.code !== null) $('#ami').onclick = () => porte();
    $('#neuf').onclick = () => { if (saves.persos().length >= MAX_PERSOS) return err(`Il y a déjà ${MAX_PERSOS} personnages. Ouvre « Personnages et mondes » pour en supprimer un, ou emmène l'un d'eux dans un monde neuf.`); st.monde = saves.mondes().length >= MAX_MONDES ? saves.mondes()[0].id : ''; create(home); };
    $('#imp').onclick = () => $('#fic-imp').click();
    $<HTMLInputElement>('#fic-imp').onchange = async e => {
      const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; const t = await readFile(f), r = cb.importText(t, false), i = $<HTMLInputElement>('#fic-imp'); if (i) i.value = '';
      if (r.err) err(r.err); else if (r.ask) { const p = $('#err-imp'); p.innerHTML = `Ce fichier remplacera ${esc(r.ask)}. <button id="imp-oui">Remplacer</button> <button id="imp-non">Annuler</button>`; $('#imp-non').onclick = () => err(''); $('#imp-oui').onclick = () => { const q = cb.importText(t, true); if (q.err) err(q.err); }; }
    };
    root.querySelectorAll<HTMLInputElement>('[data-vol]').forEach(i => { i.oninput = () => cb.volume(i.dataset.vol as 'musique', lireVolume(i)); });
  };
  /** Qui joue, et où : un personnage à gauche, un monde à droite. */
  const choose = (msg = '') => {
    const ps = saves.persos(), ms = saves.mondes(); if (!ps.length) return home(); const p = ps.find(x => x.id === perso) ?? ps[0]; perso = p.id; if (!ms.some(m => m.id === monde)) monde = p.monde || ms[0]?.id || ''; const m = ms.find(x => x.id === monde), part = !!m && p.monde !== m.id;
    const del = (k: string, id: string, nom: string) => sure === k + id ? `<span class="rang"><button type="button" class="danger" data-oui="${k}" data-id="${id}">Supprimer ${esc(nom)}</button><button type="button" data-non>Garder</button></span>` : `<button type="button" class="discret" data-del="${k}" data-id="${id}" aria-label="Supprimer ${esc(nom)}">Supprimer</button>`;
    root.innerHTML = `<canvas id="decor"></canvas><div class="creation emplacements"><header><h2>Qui joue, et où ?</h2></header>
      <div class="deux"><section><h3>Personnages <small>${ps.length}/${MAX_PERSOS}</small></h3><ul>${ps.map(x => `<li class="${x.id === perso ? 'sel' : ''}"><button type="button" data-perso="${x.id}" aria-pressed="${x.id === perso}"><b>${esc(x.nom)}</b><span>Niveau ${x.niveau}${x.lieu ? `, dans ${esc(x.lieu)}` : ', sans monde'}</span><span>${temps(x.duree, 'niveau')}</span></button>${del('p', x.id, x.nom)}</li>`).join('')}</ul>${ps.length < MAX_PERSOS ? '<button type="button" id="n-perso">Nouveau personnage</button>' : ''}</section>
      <section><h3>Mondes <small>${ms.length}/${MAX_MONDES}</small></h3><ul>${ms.map(x => `<li class="${x.id === monde ? 'sel' : ''}"><button type="button" data-monde="${x.id}" aria-pressed="${x.id === monde}"><b>${esc(x.nom)}</b><span>Jour ${x.jour}, ${SAISON[x.saison]}, ${x.difficulte}. Graine ${x.graine}. ${x.batis} construction${x.batis > 1 ? 's' : ''}</span><span>${temps(x.duree, 'jour')}</span></button>${del('m', x.id, x.nom)}</li>`).join('')}</ul>${ms.length < MAX_MONDES ? '<button type="button" id="n-monde">Nouveau monde</button>' : ''}</section></div>
      <p id="suite-choix">${sure.startsWith('m') ? 'Tout ce qui est bâti dans ce monde disparaîtra, coffres et villageois compris. Les personnages et leur Logis restent.' : sure.startsWith('p') ? 'Le personnage, son sac et son Logis disparaîtront. Les mondes restent.' : sure === 'point' ? `${esc(p.nom)} et le monde de cette sauvegarde reviendront tels qu'ils étaient. Ce qui a été fait depuis sera perdu.` : !m ? 'Crée un monde pour y jouer.' : part ? `${esc(p.nom)} part pour ${esc(m.nom)} avec son sac, ses niveaux et son Logis.${p.quetes ? ` ${p.quetes === 1 ? 'Sa quête en cours sera perdue' : `Ses ${p.quetes} quêtes en cours seront perdues`}, à reprendre auprès de qui les donne. Les quêtes accomplies le restent.` : ''}` : `${esc(p.nom)} reprend là où il en était.`}</p><p id="err-choix" class="neg" role="status">${esc(msg)}</p>
      <footer><button type="button" id="retour">Retour</button><span class="rang">${p.point ? sure === 'point' ? '<button type="button" class="danger" id="point-oui">Revenir en arrière</button><button type="button" data-non>Annuler</button>' : `<button type="button" id="point">Reprendre ma sauvegarde${p.point > 1 ? ` du ${new Date(p.point).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</button>` : ''}<button type="button" class="fort" id="jouer" ${m && !sure ? '' : 'disabled'}>Jouer</button></span></footer></div>`;
    scene($<HTMLCanvasElement>('#decor')); const box = $('.emplacements');
    box.onclick = e => {
      const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!b) return; const d = b.dataset, top = box.scrollTop, again = (m = '') => { choose(m); const n = $('.emplacements'); if (n) n.scrollTop = top; };
      if (b.id === 'retour') return home(); if (b.id === 'jouer') { if (!cb.play(perso, monde)) again('Cette sauvegarde est illisible.'); return; } if (b.id === 'point') { sure = 'point'; return again(); } if (b.id === 'point-oui') { if (!cb.point(perso)) { sure = ''; again('Cette sauvegarde est illisible, ou la place manque pour son monde.'); } return; }
      if (b.id === 'n-perso') { st.monde = monde; return create(choose); } if (b.id === 'n-monde') return world();
      if (d.perso) { perso = d.perso; monde = ps.find(x => x.id === perso)?.monde || monde; sure = ''; } else if (d.monde) { monde = d.monde; sure = ''; } else if (d.del) sure = d.del + d.id; else if (d.non !== undefined) sure = ''; else if (d.oui) { if (d.oui === 'p') saves.delPerso(d.id!); else saves.delMonde(d.id!); sure = ''; } again();
    };
  };
  const mondeForm = () => `<div class="ligne"><label for="nom-monde">Nom du monde</label><input id="nom-monde" maxlength="24" value="${esc(st.nom)}" placeholder="au choix" autocomplete="off"></div>
      <div class="ligne"><span>Difficulté</span>${(['paisible', 'normal', 'rude'] as const).map(d => `<button type="button" class="puce ${st.diff === d ? 'sel' : ''}" data-diff="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}</div>
      <div class="ligne"><label for="graine">Graine du monde</label><input id="graine" value="${esc(st.seed)}" placeholder="au hasard" inputmode="numeric" autocomplete="off"></div>`;
  const keep = () => { const v = (s: string, k: 'name' | 'seed' | 'nom') => { const i = $<HTMLInputElement>(s); if (i) st[k] = i.value; }; v('#nom', 'name'); v('#graine', 'seed'); v('#nom-monde', 'nom'); };
  const world = () => {
    root.innerHTML = `<canvas id="decor"></canvas><form class="creation"><header><h2>Un autre monde</h2></header><p>La graine décide du relief et de la place des villages. Leurs habitants, eux, sont partout les mêmes. Coffres, maîtres et ressources t'y attendent, au complet.</p>${mondeForm()}<p id="err-choix" class="neg" role="status"></p><footer><button type="button" id="retour">Retour</button><button class="fort">Créer ce monde</button></footer></form>`;
    scene($<HTMLCanvasElement>('#decor')); const f = $<HTMLFormElement>('.creation');
    f.onclick = e => { const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!b || b.type === 'submit') return; keep(); if (b.id === 'retour') return choose(); if (b.dataset.diff) { st.diff = b.dataset.diff as Difficulty; world(); } };
    f.onsubmit = e => { e.preventDefault(); keep(); const id = cb.addMonde({ nom: st.nom.trim() || saves.libre('Nouveau monde'), seed: graine(st.seed), difficulty: st.diff }, st.look); if (!id) { $('#err-choix').textContent = "Ce navigateur n'a plus de place pour un monde de plus."; return; } st.nom = st.seed = ''; monde = id; choose(); };
  };
  const IP = '<p class="sous">Vos navigateurs se relient directement : les autres joueurs peuvent connaître ton adresse Internet. Ne joue qu\'avec des gens de confiance.</p>';
  /** La porte du multijoueur : ouvrir son salon, ou entrer dans celui d'un ami. Personne n'y choisit encore rien. */
  const porte = (msg = '') => {
    void verifie(true); T.montre = null; root.innerHTML = `<canvas id="decor"></canvas><form class="creation"><header><h2>Jouer à plusieurs</h2></header>
      <section class="porte"><h3>Rejoindre un salon</h3><div class="ligne"><label for="code">Code du salon</label><input id="code" class="code" maxlength="7" value="${esc(ami)}" placeholder="6 signes" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="${ami ? 'fort' : ''}">Rejoindre</button></div></section>
      <section class="porte"><h3>Ouvrir un salon</h3><p class="sous">Six joueurs au plus. Tu reçois un code à donner à tes amis, et tu lances la partie quand ils sont là. Le monde reste enregistré chez toi.</p><button type="button" id="ouvrir" class="${ami ? '' : 'fort'}">Ouvrir un salon</button></section>
      ${IP}<p id="err-choix" class="neg" role="status">${esc(msg)}</p><footer><button type="button" id="retour">Retour</button></footer></form>`;
    scene($<HTMLCanvasElement>('#decor')); const f = $<HTMLFormElement>('.creation'), o = $<HTMLButtonElement>('#ouvrir');
    $('#retour').onclick = () => home(); o.onclick = async () => { o.disabled = true; o.textContent = 'Ouverture...'; const err = await T.cree(); if (!o.isConnected) { if (T.mode === 'hote') T.ferme(); return; } if (err) return porte(err); const c = saves.courant; perso = c?.id ?? ''; st.monde = c?.monde ?? ''; annonce(); hub(); };
    f.onsubmit = e => { e.preventDefault(); ami = $<HTMLInputElement>('#code').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (ami.length !== 6) return porte('Un code compte six signes.'); perso = ''; cb.rejoint(ami); T.montre = () => hub(); }; if (!ami) $('#code').focus();
  };
  const annonce = () => T.choisit(perso, saves.mondes().find(m => m.id === st.monde)?.nom ?? '');
  /** Le hub : qui est là, son personnage, et pour l'organisateur le monde à ouvrir. */
  const hub = (msg = '') => {
    const e = T.vu; if (!e) return; const hote = T.mode === 'hote', ps = saves.persos(), ms = saves.mondes(), p = ps.find(x => x.id === perso); if (hote && !ms.some(m => m.id === st.monde)) st.monde = ms.length >= MAX_MONDES ? ms[0].id : '';
    const gens = () => T.vu!.joueurs.map(j => `<li><span>${j.nom ? esc(j.nom) : 'Choisit son personnage'}${j.hote ? ' (organisateur)' : ''}</span><small>${j.nom ? `Niveau ${j.niveau}` : ''}</small></li>`).join(''), dit = () => { const v = T.vu!; return hote ? (p ? '' : 'Crée ou choisis ton personnage pour lancer la partie.') : v.partie ? (p ? '' : 'La partie est en cours. Crée ou choisis ton personnage pour y entrer.') : p ? `${p.nom} est prêt. La partie commencera quand l'organisateur la lancera.` : "Crée ou choisis ton personnage. L'organisateur n'a pas encore lancé la partie."; };
    const perd = p?.quetes && (hote ? p.monde !== st.monde : true) ? `<p class="sous">${esc(p.nom)} a ${p.quetes} quête${p.quetes > 1 ? 's' : ''} en cours : en entrant dans un autre monde que ${p.lieu ? `« ${esc(p.lieu)} »` : 'celui où il était'}, il ${p.quetes > 1 ? 'les' : 'la'} perd, à reprendre auprès de qui ${p.quetes > 1 ? 'les' : 'la'} donne.</p>` : '';
    root.innerHTML = `<canvas id="decor"></canvas><form class="creation hub"><header><h2>Salon <b class="code">${esc(T.code)}</b></h2><button type="button" id="lien">Copier le lien d'invitation</button></header>
      <section><h3>Joueurs</h3><ul class="liste joueurs" id="gens">${gens()}</ul></section>
      <section class="emplacements"><h3>Ton personnage</h3><ul>${ps.map(x => `<li class="${x.id === perso ? 'sel' : ''}"><button type="button" data-perso="${x.id}" aria-pressed="${x.id === perso}"><b>${esc(x.nom)}</b><span>Niveau ${x.niveau}</span></button></li>`).join('')}</ul>${ps.length < MAX_PERSOS ? `<button type="button" id="n-perso" class="${ps.length ? '' : 'fort'}">Créer un personnage</button>` : ''}</section>${perd}
      ${hote ? `<section><h3>Monde</h3>${ms.length ? `<div class="ligne"><label for="monde">Monde</label><select id="monde">${ms.length < MAX_MONDES ? '<option value="">Un monde neuf</option>' : ''}${ms.map(m => `<option value="${m.id}" ${m.id === st.monde ? 'selected' : ''}>${esc(m.nom)}, jour ${m.jour}</option>`).join('')}</select></div>` : ''}${st.monde ? '' : mondeForm()}</section>` : `<p class="sous">Le monde et le domaine sont ceux de l'organisateur. Ton personnage, son sac et son Logis restent enregistrés ici, chez toi.</p>`}
      <p id="etat-hub" role="status">${esc(dit())}</p><p id="err-choix" class="neg" role="status">${esc(msg)}</p>
      <footer><button type="button" id="retour">${hote ? 'Fermer le salon' : 'Quitter le salon'}</button>${hote ? `<button class="fort" ${p ? '' : 'disabled'}>Lancer la partie</button>` : e.partie ? `<button class="fort" ${p ? '' : 'disabled'}>Entrer dans la partie</button>` : ''}</footer></form>`;
    scene($<HTMLCanvasElement>('#decor')); const f = $<HTMLFormElement>('.creation'), again = (m = '') => { const top = f.scrollTop; hub(m); $('.creation').scrollTop = top; }, sel = $<HTMLSelectElement>('#monde'); if (sel) sel.onchange = () => { keep(); st.monde = sel.value; annonce(); again(); };
    // quelqu'un arrive ou s'en va : on ne touche qu'à la liste, pour ne pas interrompre une saisie
    T.montre = () => { if (!f.isConnected) return; if (T.vu?.partie !== e.partie) return again(); $('#gens').innerHTML = gens(); $('#etat-hub').textContent = dit(); };
    f.onclick = ev => {
      const b = (ev.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!b || b.type === 'submit') return; keep();
      if (b.id === 'retour') { T.montre = null; T.quitte(); ami = ''; return porte(); } if (b.id === 'lien') { const ok = (t: string) => { const q = $('#lien'); if (q) q.textContent = t; }; if (navigator.clipboard) navigator.clipboard.writeText(T.lien).then(() => ok('Lien copié'), () => again(T.lien)); else again(T.lien); return; }
      if (b.id === 'n-perso') { T.montre = null; return create(() => hub(), true); } if (b.dataset.diff) { st.diff = b.dataset.diff as Difficulty; return again(); }
      if (b.dataset.perso) { perso = b.dataset.perso; if (hote) { const q = ps.find(x => x.id === perso); if (q?.monde) st.monde = q.monde; annonce(); } else if (!T.vu?.partie) T.choisit(perso); again(); }
    };
    f.onsubmit = ev => {
      ev.preventDefault(); keep(); if (!p) return; if (!hote) return T.choisit(perso);
      let m = st.monde; if (!m) { m = cb.addMonde({ nom: st.nom.trim() || saves.libre(mondeDe(p.nom)), seed: graine(st.seed), difficulty: st.diff }, st.look) ?? ''; if (!m) return again("Ce navigateur n'a plus de place pour un monde de plus."); st.monde = m; st.nom = st.seed = ''; }
      T.montre = null; if (!cb.play(perso, m)) again('Cette sauvegarde est illisible.');
    };
  };
  const create = (back: () => void, invite = false) => {
    const ms = invite ? [] : saves.mondes(); if (!ms.some(m => m.id === st.monde)) st.monde = '';
    root.innerHTML = `<canvas id="decor"></canvas><form class="creation"><header><h2>Qui es-tu ?</h2></header>
      <div class="fiche"><canvas id="perso" width="320" height="320"></canvas><div><p>Un couteau, des sabots, un baluchon. Personne ne t'a rien appris : une femme du premier village te donnera ton arme, ta voie viendra en chemin.</p><p class="sous">Arme de prédilection au premier village, spécialisations aux niveaux 3 et 10. Les deux ensemble donnent ta classe.</p></div></div>
      <div class="ligne"><label for="nom">Nom</label><input id="nom" maxlength="18" value="${esc(st.name)}" placeholder="Ton nom" autocomplete="off"></div>
      ${allureHtml(st.look)}
      ${ms.length ? `<div class="ligne"><label for="monde">Monde</label><select id="monde">${ms.length < MAX_MONDES ? '<option value="">Un monde neuf</option>' : ''}${ms.map(m => `<option value="${m.id}" ${m.id === st.monde ? 'selected' : ''}>${esc(m.nom)}, jour ${m.jour}</option>`).join('')}</select></div>` : ''}${st.monde || invite ? '' : mondeForm()}
      <footer><button type="button" id="retour">Retour</button><button class="fort">${invite ? 'Créer ce personnage' : 'Commencer'}</button></footer></form>`;
    scene($<HTMLCanvasElement>('#decor'));
    const x = $<HTMLCanvasElement>('#perso').getContext('2d')!; const w = content.start.equip.map(i => content.items[i]).find(i => i?.weapon);
    drawCharacter(x, st.look, 320, { dir: Math.PI / 2, weapon: w?.icon });
    const f = $<HTMLFormElement>('.creation'), again = () => { const top = f.scrollTop; create(back, invite); $('.creation').scrollTop = top; }, sel = $<HTMLSelectElement>('#monde'); if (sel) sel.onchange = () => { keep(); st.monde = sel.value; again(); };
    f.onclick = e => {
      const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!b || b.type === 'submit') return; keep(); const d = b.dataset;
      if (b.id === 'retour') return back();
      st.look = allureClic(st.look, d); if (d.diff) st.diff = d.diff as Difficulty; again();
    };
    f.onsubmit = e => { e.preventDefault(); keep(); if (invite) { const id = cb.addPerso({ name: st.name.trim() || 'Sans-Terre', look: st.look }); if (!id) return hub("Ce navigateur n'a plus de place pour un personnage de plus."); st.name = ''; perso = id; if (T.mode === 'hote') annonce(); else T.choisit(id); return hub(); } const name = st.name.trim() || 'Sans-Terre', o = { name, look: st.look, difficulty: st.diff, seed: graine(st.seed), monde: st.nom.trim() || saves.libre(mondeDe(name)) }, m = st.monde || undefined; st.name = st.nom = st.seed = st.monde = ''; cb.create(o, m); };
  };
  if (ami) { cb.code = ''; porte(cb.mot); } else home();
}
export function hideTitle() { cancelAnimationFrame(raf); const r = $('#ecran'); r.hidden = true; r.innerHTML = ''; }

/** Paysage de titre : soir de moisson, collines, tour sur sa motte, fumées. */
function scene(cv: HTMLCanvasElement) {
  cancelAnimationFrame(raf); const x = cv.getContext('2d')!, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const rnd = (i: number) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
  const draw = (ms: number) => {
    if (!cv.isConnected) return; const w = cv.clientWidth, h = cv.clientHeight, q = Math.min(1.5, devicePixelRatio || 1), t = ms / 1000;
    if (cv.width !== Math.round(w * q) || cv.height !== Math.round(h * q)) { cv.width = Math.round(w * q); cv.height = Math.round(h * q); } x.setTransform(q, 0, 0, q, 0, 0);
    const g = x.createLinearGradient(0, 0, 0, h * .75); g.addColorStop(0, '#31545c'); g.addColorStop(.55, '#c98a5a'); g.addColorStop(1, '#f0c27a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const sx = w * .7, sy = h * .5; x.fillStyle = '#fbe3a6'; x.beginPath(); x.arc(sx, sy, h * .075, 0, 7); x.fill(); x.fillStyle = 'rgba(251,227,166,.22)'; x.beginPath(); x.arc(sx, sy, h * .13, 0, 7); x.fill();
    const hill = (y: number, a: number, f: number, o: number, c: string) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 8; i += 8) x.lineTo(i, y + Math.sin(i * f + o) * a + Math.sin(i * f * 2.7 + o * 2) * a * .3); x.lineTo(w, h); x.fill(); };
    hill(h * .53, h * .05, .004, 1, '#6d7f78'); hill(h * .6, h * .045, .006, 3.2, '#4f6a58');
    // motte et tour
    const m = w * .7, b = h * .64; x.fillStyle = '#33483a'; x.beginPath(); x.ellipse(m, b + h * .06, w * .15 + 60, h * .13, 0, Math.PI, 0); x.fill(); const u = h * .011; x.fillStyle = '#2b2622'; x.fillRect(m - 5 * u, b - 22 * u, 10 * u, 22 * u); for (let i = 0; i < 4; i++) x.fillRect(m - 6 * u + i * 3.4 * u, b - 24.5 * u, 2 * u, 3 * u); x.fillRect(m - 6 * u, b - 22 * u, 12 * u, 1.6 * u); x.fillRect(m + 5 * u, b - 10 * u, 13 * u, 10 * u); x.beginPath(); x.moveTo(m + 4 * u, b - 10 * u); x.lineTo(m + 11.5 * u, b - 16 * u); x.lineTo(m + 19 * u, b - 10 * u); x.fill();
    x.fillStyle = '#f6b851'; x.fillRect(m - 1 * u, b - 16 * u, 1.6 * u, 2.6 * u); x.fillRect(m + 9 * u, b - 6 * u, 2 * u, 2.4 * u); x.fillStyle = '#a93226'; x.beginPath(); x.moveTo(m, b - 32 * u); for (let i = 0; i <= 8; i++) x.lineTo(m + i * u, b - 32 * u + Math.sin(t * 3 + i * .7) * .5 * u); for (let i = 8; i >= 0; i--) x.lineTo(m + i * u, b - 28 * u + Math.sin(t * 3 + i * .7) * .5 * u); x.fill(); x.fillStyle = '#2b2622'; x.fillRect(m - .3 * u, b - 32.5 * u, .5 * u, 10 * u);
    for (let i = 0; i < 9; i++) { const k = (t * .05 + i / 9) % 1; x.fillStyle = `rgba(60,58,56,${.3 * (1 - k)})`; x.beginPath(); x.arc(m + 15 * u + k * 60 + Math.sin(i + t * .4) * 6, b - 15 * u - k * h * .22, u * (1 + k * 4), 0, 7); x.fill(); }
    hill(h * .72, h * .03, .008, 5, '#2f4433');
    for (let i = 0; i < 46; i++) { const tx = (i + rnd(i)) * w / 45, ty = h * (.76 + rnd(i + 90) * .06), s = h * (.05 + rnd(i + 40) * .07); x.fillStyle = i % 3 ? '#1f3027' : '#26392c'; const sway = Math.sin(t * .8 + i) * s * .02; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(tx - s * (.26 - k * .05), ty - k * s * .28); x.lineTo(tx + sway * (k + 1), ty - s * (.5 + k * .28)); x.lineTo(tx + s * (.26 - k * .05), ty - k * s * .28); x.fill(); } }
    hill(h * .86, h * .02, .01, 0, '#a9813e'); for (let i = 0; i < w / 5; i++) { const px = i * 5 + rnd(i) * 4, hh = h * (.05 + rnd(i + 7) * .05), k = Math.sin(t * 1.2 + px * .02) * 5; x.strokeStyle = i % 2 ? '#c79a4b' : '#8a6630'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, h); x.quadraticCurveTo(px, h - hh, px + k, h - hh - h * .06); x.stroke(); }
    if (!still) raf = requestAnimationFrame(draw);
  };
  if (still) { draw(0); } else raf = requestAnimationFrame(draw);
}
