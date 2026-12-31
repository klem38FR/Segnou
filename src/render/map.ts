/** Carte et minicarte : bitmap 3 px par tuile, repeint tuile par tuile, zones inconnues en parchemin. */
import { QUEST_COLOR, T, type IGame, type MapState } from '../core/types';
import { bannerColor } from '../core/banner';
import { TIER_COLOR, tierLabel } from '../core/scaling';
import { FONT } from './fx';
import { mapMark, type QuestMark } from './marks';
import { groundTones } from './tiles';
import { Ctx, DYE, INK, TAU, hash, mkCanvas, poly, rgb, setLine, lineW, shade, ell, box } from './util';

const K = 3;
interface Base { cv: HTMLCanvasElement; img: ImageData; px: Uint32Array; seen: Uint8Array; season: string }
const bases = new WeakMap<MapState, Base>();
const u = (c: string) => { const v = rgb(c); return (255 << 24 | v[2] << 16 | v[1] << 8 | v[0]) >>> 0; };
const EXTRA: Record<number, string> = { [T.WOODFLOOR]: '#a67d53', [T.HOUSEWALL]: '#5d4030', [T.BRIDGE]: '#8a6040', [T.CRYPTWALL]: '#3b3843', [T.ROOF]: DYE.tuile, [T.COBBLE]: '#b5aa95', [T.CRYPTFLOOR]: '#85868c' };
let pals: Record<string, Uint32Array> = {}, parch: Uint32Array | null = null;
function palette(season: string, theme?: string) { // 4 nuances par tuile, tirées vers le parchemin
  const k = season + theme; if (pals[k]) return pals[k]; const g = groundTones(season as never, theme), o = new Uint32Array(32 * 4), wash = (c: string) => shade(c, 0.1);
  for (let t = 0; t < 32; t++) { const h = EXTRA[t] ? [shade(EXTRA[t], -0.12), EXTRA[t], shade(EXTRA[t], 0.12)] : g[t]; if (h) { o[t * 4] = u(wash(h[0])); o[t * 4 + 1] = u(wash(h[1])); o[t * 4 + 2] = u(wash(h[2])); o[t * 4 + 3] = u(shade(h[0], -0.35)); } } return pals[k] = o;
}
function refresh(m: MapState, season: string): Base {
  const W = m.w * K, H = m.h * K; let b = bases.get(m);
  if (!b) { const cv = mkCanvas(W, H), img = cv.getContext('2d')!.createImageData(W, H); b = { cv, img, px: new Uint32Array(img.data.buffer), seen: new Uint8Array(m.w * m.h).fill(255), season }; bases.set(m, b); }
  if (b.season !== season) { b.seen.fill(255); b.season = season; }
  parch ??= Uint32Array.from({ length: 16 }, (_, i) => u(shade('#cdb68a', (i / 15 - 0.5) * 0.16)));
  const pal = palette(season, m.theme), w = m.w, h = m.h, t = m.tiles, ex = m.explored, seen = b.seen; let x0 = w, x1 = -1, y0 = h, y1 = -1; const dirty: number[] = [];
  for (let i = 0; i < seen.length; i++) { const v = ex[i] ? t[i] : 200; if (v !== seen[i]) { seen[i] = v; dirty.push(i); } }
  if (!dirty.length) return b;
  const todo = dirty.length > 6000 ? null : new Set<number>(); if (todo) for (const i of dirty) { todo.add(i); if (i % w) todo.add(i - 1); if (i % w < w - 1) todo.add(i + 1); if (i >= w) todo.add(i - w); if (i + w < seen.length) todo.add(i + w); }
  const one = (i: number) => {
    const x = i % w, y = (i - x) / w, v = seen[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    const n = [i % w ? seen[i - 1] : v, x < w - 1 ? seen[i + 1] : v, y ? seen[i - w] : v, y < h - 1 ? seen[i + w] : v];
    for (let j = 0; j < K; j++) for (let q = 0; q < K; q++) {
      const r = hash(x * K + q, y * K + j, 77); let c: number;
      if (v === 200) c = parch![r * 16 | 0]; else {
        let k = r < 0.18 ? 0 : r > 0.84 ? 2 : 1; const e = (q === 0 && n[0] !== v) || (q === 2 && n[1] !== v) || (j === 0 && n[2] !== v) || (j === 2 && n[3] !== v), nb = q === 0 ? n[0] : q === 2 ? n[1] : j === 0 ? n[2] : n[3];
        if (v === T.FOREST) k = (q + j + x + y) % 3 === 0 ? 3 : k; else if (v === T.MOUNTAIN || v === T.CAVEWALL) k = n[3] !== v && j === 2 ? 3 : (q + x * 3) % 4 === j ? 2 : k; else if ((v === T.WATER || v === T.DEEP) && e && nb !== T.WATER && nb !== T.DEEP) k = 3; else if (v === T.MARSH && r > 0.7) k = 3;
        if (e && nb === 200) k = 3; c = pal[v * 4 + k] || parch![0];
      } b!.px[(y * K + j) * W + x * K + q] = c;
    }
  };
  if (todo) todo.forEach(one); else for (let i = 0; i < seen.length; i++) one(i);
  b.cv.getContext('2d')!.putImageData(b.img, 0, 0, x0 * K, y0 * K, (x1 - x0 + 1) * K, (y1 - y0 + 1) * K); return b;
}
export function drawMap(canvas: HTMLCanvasElement, game: IGame, opts: { cx: number; cy: number; tilesAcross: number; markers: boolean }): void {
  const c = canvas.getContext('2d'); if (!c || !canvas.width) return; const st = game.state, m = st.map, W = canvas.width, H = canvas.height, s = W / opts.tilesAcross, d = W / (canvas.clientWidth || W), css = W / d;
  const b = refresh(m, game.season()), ox = W / 2 - opts.cx * s, oy = H / 2 - opts.cy * s; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#c4ac7e'; c.fillRect(0, 0, W, H); c.imageSmoothingEnabled = s < K; c.drawImage(b.cv, ox, oy, m.w * s, m.h * s); c.imageSmoothingEnabled = true;
  const X = (x: number) => ox + x * s, Y = (y: number) => oy + y * s, vis = (x: number, y: number, p = 20) => X(x) > -p && X(x) < W + p && Y(y) > -p && Y(y) < H + p, big = css >= 320, lw = lineW(); setLine(1.3 * d);
  const known = (x: number, y: number) => !!m.explored[(y | 0) * m.w + (x | 0)];
  // Point ramené au bord de la carte, dans sa direction depuis le centre, s'il tombe à moins de `pad` du cadre ou au-delà
  const edge = (tx: number, ty: number, pad: number) => { const x = X(tx), y = Y(ty), dx = x - W / 2, dy = y - H / 2, out = x < pad || y < pad || x > W - pad || y > H - pad, f = out ? Math.min((W / 2 - pad) / Math.abs(dx || 1e-6), (H / 2 - pad) / Math.abs(dy || 1e-6)) : 1; return { x: W / 2 + dx * f, y: H / 2 + dy * f, a: Math.atan2(dy, dx), out }; };
  const home = !big && m === st.world && st.player.bed ? edge(st.player.bed.x, st.player.bed.y, 12.5 * d) : null; // « Ton domaine » hors champ : montré au bord de la minicarte
  if (opts.markers) {
    const q = Math.max(s, 2 * d); for (const e of m.structs) { if (!vis(e.x, e.y)) continue; const f = game.content.builds[e.def]; if (!f) continue; c.fillStyle = f.altar ? (e.out ? '#5b5f66' : '#4f9fc4') : f.floor ? '#b08a5c' : f.solid ? '#5b2f24' : '#8a5a34'; c.fillRect(X(e.x), Y(e.y), Math.max(q, f.w * s), Math.max(q, f.h * s)); }
    // Un habitant des lieux n'est montré que s'il a une quête, dans la couleur et la forme de sa famille (creux : en cours) ; tes villageois restent en bleu
    const who = (px: number, py: number, base: string | null, q: QuestMark | null) => { if (!q && !base) return; const x = X(px), y = Y(py), r = (q ? 3.6 : 2.6) * d; if (!q) return ell(c, x, y, r, r, base!, 0.8); const form = (r: number, col: string, w: number) => q.k === 'principale' ? poly(c, [x, y - r * 1.4, x + r * 1.4, y, x, y + r * 1.4, x - r * 1.4, y], col, w) : q.k === 'annonce' ? box(c, x - r, y - r, r * 2, r * 2, col, w) : ell(c, x, y, r, r, col, w); form(r, QUEST_COLOR[q.k], 1); if (q.m === 'a') form(r * 0.5, '#3a2a24', 0); };
    for (const v of m.villagers) if (vis(v.x, v.y)) who(v.x, v.y, '#7fb0d8', mapMark(game, 'villager', v.id)); m.npcs.forEach((n, i) => { if (known(n.x, n.y) && vis(n.x, n.y)) who(n.x, n.y, null, mapMark(game, 'npc', i)); });
    for (const e of m.creatures) if ((e.boss || e.leurre !== undefined || e.raid || e.quest || e.ally) && e.hp > 0 && vis(e.x, e.y) && known(e.x, e.y)) ell(c, X(e.x), Y(e.y), (e.boss || e.leurre !== undefined ? 4 : 2.6) * d, (e.boss || e.leurre !== undefined ? 4 : 2.6) * d, e.ally ? '#8cc860' : '#d8402c', 0.9);
    const label = (t: string, x: number, y: number, z: number, col?: string /* clair et gras, sur cerne sombre */) => { c.font = `${col ? 800 : 600} ${z * d}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = col ? 'rgba(43,33,26,.95)' : 'rgba(243,230,196,.92)'; c.lineWidth = 3.6 * d; c.strokeText(t, x, y); c.fillStyle = col ?? INK; c.fillText(t, x, y); };
    for (const p of m.portals) if (known(p.x, p.y) && vis(p.x, p.y)) { const x = X(Math.floor(p.x) + 0.5), y = Y(Math.floor(p.y) + 0.5), r = 5 * d; c.beginPath(); c.moveTo(x - r, y + r * 0.7); c.lineTo(x - r, y); c.arc(x, y, r, Math.PI, 0); c.lineTo(x + r, y + r * 0.7); c.closePath(); c.fillStyle = p.kind === 'sortie' ? '#f4e2a0' : '#33262a'; c.fill(); c.strokeStyle = p.kind === 'sortie' ? INK : '#f0e2bc'; c.lineWidth = 1.4 * d; c.stroke(); if (big && p.kind !== 'cave') label(p.label, x, y + 13 * d, 11); }
    for (const p of m.places) { const at = p.kind === 'depart' ? st.player.bed : p; /* « Ton domaine » suit la dernière couche où l'on a dormi */ if (!p.known || !at || !vis(at.x, at.y, 80) || (p.kind === 'depart' && home?.out)) continue; const x = X(at.x), y = Y(at.y), k = (big ? 1 : 0.75) * d; if (p.kind === 'ville') { for (const [a, w2, h2] of [[-6, 6, 9], [0, 7, 13], [6, 6, 8]]) { box(c, x + (a - w2 / 2) * k, y - h2 * k + 4 * k, w2 * k, h2 * k, '#e6d3a8'); poly(c, [x + (a - w2 / 2 - 1) * k, y - h2 * k + 4 * k, x + a * k, y - (h2 + 4) * k, x + (a + w2 / 2 + 1) * k, y - h2 * k + 4 * k], DYE.garance); } } else if (p.kind === 'comptoir') { poly(c, [x - 8 * k, y + 4 * k, x, y - 8 * k, x + 8 * k, y + 4 * k], DYE.ocre); poly(c, [x - 2.4 * k, y + 4 * k, x, y - 2 * k, x + 2.4 * k, y + 4 * k], '#4a2f22', 0); } else if (p.kind === 'depart') { ell(c, x, y, 5 * k, 5 * k, DYE.guede); ell(c, x, y, 2 * k, 2 * k, '#f0e2bc', 0); } else ell(c, x, y, 3.4 * k, 3.4 * k, '#33262a'); if (big) { label(p.name, x, y + 15 * d, p.kind === 'ville' ? 14 : 12); const min = p.kind === 'cave' && game.content.caves.find(q => q.id === p.id)?.min; if (min) label(tierLabel(min), x, y - 15 * d, 13, TIER_COLOR[min]); } }
    // Domaine du joueur : bannière si des bâtiments existent
    const f = m.structs.find(e => game.content.builds[e.def]?.sprite === 'banner'); if (f && vis(f.x, f.y)) { const x = X(f.x + 0.5), y = Y(f.y + 0.5); c.fillStyle = INK; c.fillRect(x - 0.7 * d, y - 14 * d, 1.6 * d, 14 * d); poly(c, [x + d, y - 14 * d, x + 9 * d, y - 11 * d, x + d, y - 7 * d], bannerColor(f.banner?.color).cloth); }
  }
  const goals = opts.markers && m === st.world ? game.questTargets().map(t => ({ t, ...edge(t.x, t.y, 13 * d) })) : [];
  if (opts.markers && home?.out) { // même direction qu'une quête : le repère recule vers le centre, sur le même axe, pour rester lisible
    let { x, y } = home; for (let i = 0; i < 4 && goals.some(g => Math.hypot(g.x - x, g.y - y) < 14 * d); i++) { x -= Math.cos(home.a) * 8 * d; y -= Math.sin(home.a) * 8 * d; }
    c.save(); c.translate(x, y); c.rotate(home.a); poly(c, [11 * d, 0, d, -6 * d, d, 6 * d], DYE.guede); c.restore(); ell(c, x, y, 4.6 * d, 4.6 * d, DYE.guede); ell(c, x, y, 1.9 * d, 1.9 * d, '#f0e2bc', 0);
  }
  // Repères de quête : étoile sur place, ou flèche au bord si le but est hors champ
  const poses: [number, number, number][] = []; // libellés déjà écrits : un nouveau se décale d'une ligne plutôt que d'en couvrir un
  for (const { t, x, y, a, out } of goals) {
    const col = QUEST_COLOR[t.kind]; const k = (big ? 9 : 7) * d;
    if (out) { c.save(); c.translate(x, y); c.rotate(a); poly(c, [k, 0, -k * 0.7, -k * 0.8, -k * 0.25, 0, -k * 0.7, k * 0.8], col, 1.4); c.restore(); }
    else { const pts: number[] = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? k * 0.45 : k; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r); } poly(c, pts, col, 1.4); }
    if (big) { c.font = `700 ${12 * d}px ${FONT}`; c.textBaseline = 'middle'; const w = c.measureText(t.label).width / 2 + 6 * d; c.textAlign = 'center'; const tx = Math.max(w, Math.min(W - w, x)), bas = y > H - 34 * d; let ty = bas ? y - 18 * d : y + 18 * d; for (let i = 0; i < 12 && poses.some(([px, py, pw]) => Math.abs(px - tx) < pw + w && Math.abs(py - ty) < 15 * d); i++) ty += (bas || y > H / 2 ? -15 : 15) * d; poses.push([tx, ty, w]); c.lineJoin = 'round'; c.strokeStyle = 'rgba(43,33,26,.92)'; c.lineWidth = 4 * d; c.strokeText(t.label, tx, ty); c.fillStyle = col; c.fillText(t.label, tx, ty); }
  }
  for (const o of game.others()) { const q = o.corps; if (!q || (m.kind === 'monde' && !vis(q.x, q.y, 200) && big)) continue; const e = edge(q.x, q.y, 9 * d), k = (big ? 6 : 5) * d; if (e.out) { c.save(); c.translate(e.x, e.y); c.rotate(e.a); poly(c, [k, 0, -k * 0.7, -k * 0.8, -k * 0.7, k * 0.8], '#8fd06a', 1.3); c.restore(); } else ell(c, e.x, e.y, k * 0.8, k * 0.8, o.over ? '#e06a55' : '#8fd06a'); if (big) { c.font = `700 ${12 * d}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(43,33,26,.92)'; c.lineWidth = 4 * d; c.strokeText(o.nom, e.x, e.y - 13 * d); c.fillStyle = '#d6f2c4'; c.fillText(o.nom, e.x, e.y - 13 * d); } }
  const p = st.player, a = p.dir, r = (big ? 8 : 6.5) * d; c.save(); c.translate(X(p.x), Y(p.y)); c.rotate(a); poly(c, [r, 0, -r * 0.8, -r * 0.72, -r * 0.4, 0, -r * 0.8, r * 0.72], '#fff4d8', 1.3); poly(c, [r * 0.8, 0, -r * 0.6, r * 0.52, -r * 0.32, 0], DYE.garance, 0); c.restore();
  // voile de vieux papier sur les bords
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72); g.addColorStop(0, 'rgba(90,58,30,0)'); g.addColorStop(1, 'rgba(90,58,30,.38)'); c.fillStyle = g; c.fillRect(0, 0, W, H); setLine(lw); void TAU;
}
export type { Ctx };
