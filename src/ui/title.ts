import type { Content, Difficulty, NewGameOpts, SpriteLook } from '../core/types';
import { $, esc, readFile } from './dom';
import type { Options } from './dom';
import { drawCharacter } from '../render';
const SKIN = ['#f0cfae', '#dcae84', '#b98258', '#7d5236'], HAIR = ['#2c211b', '#5d3a20', '#9a5a2b', '#c9a35a', '#8d8a85'], CLOTH = ['#8e3b2e', '#355f73', '#5f6b36', '#8a6a3a', '#5b4560', '#4a4640'];
const st = { name: '', skin: 1, hair: 1, cloth: 0, beard: false, dress: false, diff: 'normal' as Difficulty, seed: '' };
const look = (): SpriteLook => ({ skin: SKIN[st.skin], hair: HAIR[st.hair], cloth: CLOTH[st.cloth], cloth2: '#3a2c20', beard: st.beard, dress: st.dress, hat: 'none' });
let raf = 0;

export function showTitle(content: Content, saves: { key: string; label: string }[], cb: { load(k: string): void; create(o: NewGameOpts): void; importText(t: string): boolean; options: Options; volume(k: 'musique' | 'effets', v: number): void }) {
  const root = $('#ecran'); root.hidden = false;
  const home = () => {
    root.innerHTML = `<canvas id="decor"></canvas><div class="titre"><h1>Sègnou</h1><p>Tu arrives sans terre, sans toit et sans nom. Le reste se bâtit.</p>
    <div class="choix">${saves.map(s => `<button class="fort" data-load="${s.key}">${esc(s.label)}</button>`).join('')}<button class="${saves.length ? '' : 'fort'}" id="neuf">Nouvelle partie</button><button id="imp">Importer une sauvegarde</button></div>
    <input type="file" id="fic-imp" accept=".json,application/json" hidden aria-label="Fichier de sauvegarde"><p id="err-imp" class="neg"></p>
    <div class="sons"><label class="regle">Musique<input type="range" min="0" max="100" value="${cb.options.musique * 100}" data-vol="musique"></label><label class="regle">Sons<input type="range" min="0" max="100" value="${cb.options.effets * 100}" data-vol="effets"></label></div></div>`;
    scene($<HTMLCanvasElement>('#decor'));
    root.querySelectorAll<HTMLElement>('[data-load]').forEach(b => b.onclick = () => cb.load(b.dataset.load!));
    $('#neuf').onclick = create; $('#imp').onclick = () => $('#fic-imp').click();
    $<HTMLInputElement>('#fic-imp').onchange = async e => { const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; const t = await readFile(f); if (!cb.importText(t)) { const p = $('#err-imp'); if (p) p.textContent = "Ce fichier n'est pas une sauvegarde lisible de Sègnou."; $<HTMLInputElement>('#fic-imp').value = ''; } };
    root.querySelectorAll<HTMLInputElement>('[data-vol]').forEach(i => { i.oninput = () => cb.volume(i.dataset.vol as 'musique', +i.value / 100); });
  };
  const create = () => {
    const sw = (l: string, k: 'skin' | 'hair' | 'cloth', a: string[]) => `<div class="ligne"><span>${l}</span>${a.map((x, i) => `<button type="button" class="nuance ${st[k] === i ? 'sel' : ''}" style="background:${x}" data-k="${k}" data-v="${i}" aria-label="${l} ${i + 1}"></button>`).join('')}</div>`;
    root.innerHTML = `<canvas id="decor"></canvas><form class="creation"><header><h2>Qui es-tu ?</h2></header>
      <div class="fiche"><canvas id="perso" width="320" height="320"></canvas><div><p>Un couteau, des sabots, un baluchon. Personne ne t'a rien appris : une femme du premier village te donnera ton arme, ta voie viendra en chemin.</p><p class="sous">Arme de prédilection au premier village, spécialisations aux niveaux 3 et 10. Les deux ensemble donnent ta classe.</p></div></div>
      <div class="ligne"><label for="nom">Nom</label><input id="nom" maxlength="18" value="${esc(st.name)}" placeholder="Ton nom" autocomplete="off"></div>
      ${sw('Peau', 'skin', SKIN)}${sw('Cheveux', 'hair', HAIR)}${sw('Habit', 'cloth', CLOTH)}
      <div class="ligne"><span>Allure</span><button type="button" class="puce ${st.beard ? 'sel' : ''}" data-tog="beard">Barbe</button><button type="button" class="puce ${st.dress ? 'sel' : ''}" data-tog="dress">Robe longue</button></div>
      <div class="ligne"><span>Difficulté</span>${(['paisible', 'normal', 'rude'] as const).map(d => `<button type="button" class="puce ${st.diff === d ? 'sel' : ''}" data-diff="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}</div>
      <div class="ligne"><label for="graine">Graine du monde</label><input id="graine" value="${esc(st.seed)}" placeholder="au hasard" inputmode="numeric" autocomplete="off"></div>
      <footer><button type="button" id="retour">Retour</button><button class="fort">Commencer</button></footer></form>`;
    scene($<HTMLCanvasElement>('#decor'));
    const x = $<HTMLCanvasElement>('#perso').getContext('2d')!; const w = content.start.equip.map(i => content.items[i]).find(i => i?.weapon);
    drawCharacter(x, look(), 320, { dir: Math.PI / 2, weapon: w?.icon });
    const keep = () => { st.name = $<HTMLInputElement>('#nom').value; st.seed = $<HTMLInputElement>('#graine').value; };
    const f = $<HTMLFormElement>('.creation');
    f.onclick = e => {
      const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!b || b.type === 'submit') return; keep(); const d = b.dataset, top = f.scrollTop;
      if (b.id === 'retour') return home();
      if (d.k) st[d.k as 'skin'] = +d.v!; if (d.tog) st[d.tog as 'beard'] = !st[d.tog as 'beard']; if (d.diff) st.diff = d.diff as Difficulty; create(); $('.creation').scrollTop = top;
    };
    f.onsubmit = e => {
      e.preventDefault(); keep(); let seed = 0; const t = st.seed.trim(); if (/^\d+$/.test(t)) seed = Number(t) >>> 0; else if (t) for (const ch of t) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0; else seed = Math.floor(Math.random() * 1e9);
      cb.create({ name: st.name.trim() || 'Sans-Terre', look: look(), difficulty: st.diff, seed });
    };
  };
  home();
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
