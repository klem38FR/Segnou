"""Rend les bâtiments : python rendre.py [id ...] [--apercu dossier] [--vite]

Écrit dans assets/batiments : <id>.webp (fond), <id>-h.webp (voile de neige), <id>-m.webp (images mobiles), et la fiche commune index.json.
"""
import fcntl
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trace as T  # noqa: E402
import kit  # noqa: E402

PX, K = 80, 2  # pixels par tuile du sprite, suréchantillonnage du rendu
SORTIE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/batiments'))
TMP = '/tmp/segnou-blender'


def rendu(s, nom, zone=None):
    """`zone` : x0, y0, x1, y1 en pixels de sprite, y vers le bas."""
    r = s.render
    r.use_border = r.use_crop_to_border = zone is not None
    if zone:
        W, H = r.resolution_x / K, r.resolution_y / K
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = zone[0] / W, zone[2] / W, 1 - zone[3] / H, 1 - zone[1] / H
    r.filepath = f'{TMP}/{nom}-{os.getpid()}'
    bpy.ops.render.render(write_still=True)
    im, mob, jour = T.tracer(T.lire(r.filepath + '.exr'), PX * K)
    os.remove(r.filepath + '.exr')
    m = mob[:im.shape[0] // K * K, :im.shape[1] // K * K].reshape(im.shape[0] // K, K, im.shape[1] // K, K).max((1, 3))
    H, W = im.shape[0] // K, im.shape[1] // K
    return T.reduire(im, K), m, jour[:H * K, :W * K].reshape(H, K, W, K).mean((1, 3))


def emprise():
    """Rectangle écran, en tuiles, des pièces mobiles."""
    bpy.context.view_layer.update()
    b = [9e9, 9e9, -9e9, -9e9]
    for o in bpy.data.objects:
        if o.get('piece') and o.pass_index % kit.NU >= kit.MOBILE and o.type == 'MESH':
            co = np.empty(len(o.data.vertices) * 3, np.float32)
            o.data.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            x, y = co[:, 0], -co[:, 1] - co[:, 2]
            b = [min(b[0], x.min()), min(b[1], y.min()), max(b[2], x.max()), max(b[3], y.max())]
    return b


def webp(a, nom, q=86):
    f = f'{SORTIE}/{nom}.webp'
    Image.fromarray(a, 'RGBA').save(f, quality=q, method=6, alpha_quality=90, exact=False)
    return os.path.getsize(f)


def batiment(s, id, m, vite=False):
    t0 = time.time()
    k = kit.Kit()
    g, haut, d, b = m.marge
    x0, y0, x1, y1 = -g, -haut, m.w + d, m.h + b
    kit.cadrer(s, x0, y0, x1, y1, PX * K)
    s.cycles.samples = 10 if vite else 32
    k.vide()
    kit.matieres(False)
    mob = m.f(k)
    fond = T.fondre(rendu(s, id)[0], PX, g, d * 0.8, 0.2)
    H, W = fond.shape[:2]
    utile = np.pad((fond[..., 3] > 0.02).astype(np.uint8), 1)  # sprite au plus juste
    ys, xs = np.where(utile.any(1))[0], np.where(utile.any(0))[0]
    cx, cy, dx, dy = max(0, int(xs[0]) - 2), max(0, int(ys[0]) - 2), min(W, int(xs[-1]) + 2), min(H, int(ys[-1]) + 2)
    haut = np.where((fond[..., 3] > 0.8).any(1))[0][0]
    fiche = dict(x=round(-x0 * PX) - cx, y=round(-y0 * PX) - cy, u=round(max(0, -y0 - float(haut) / PX), 2))
    poids = 0 if m.calque else webp(T.octets(fond[cy:dy, cx:dx]), id)
    cadres = []
    if mob:
        k.mobile = True
        b4 = [9e9, 9e9, -9e9, -9e9]
        pas = max(1, m.n // 3) if vite else 1
        for i in range(0, m.n, pas):
            k.vide(False)
            mob(k, i / m.n)
            e = emprise()
            b4 = [min(b4[0], e[0]), min(b4[1], e[1]), max(b4[2], e[2]), max(b4[3], e[3])]
        z = [math.floor((b4[0] - 0.12 - x0) * PX), math.floor((b4[1] - 0.08 - y0) * PX), math.ceil((b4[2] + 0.42 - x0) * PX), math.ceil((b4[3] + 0.18 - y0) * PX)]
        if z[0] < 0 or z[1] < 0 or z[2] > W or z[3] > H:
            print('  ! pièce mobile hors cadre', id, z, W, H)
        z = [max(0, z[0]), max(0, z[1]), min(W, z[2]), min(H, z[3])]
        k.vide(False)
        ref, _, jour = rendu(s, id, z)  # même zone, même bruit, sans la pièce
        s.cycles.samples = 8 if vite else 16
        for i in range(0, m.n, pas):
            k.vide(False)
            mob(k, i / m.n)
            F, M, j = rendu(s, id, z)
            cadres.append(T.ecart(F, M, ref, j, jour, m.lueur))
        k.vide(False)
        k.mobile = False
        # au plus juste, puis en planche
        a = np.max([c[..., 3] for c in cadres], 0) > 0.03
        ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
        X0, X1, Y0, Y1 = xs[0], xs[-1] + 1, ys[0], ys[-1] + 1
        w, hh = X1 - X0, Y1 - Y0
        n = len(cadres)
        col = max(1, min(n, round(math.sqrt(n * hh / w))))
        lig = math.ceil(n / col)
        pl = np.zeros((lig * hh, col * w, 4), np.uint8)
        for i, c in enumerate(cadres):
            pl[i // col * hh:(i // col + 1) * hh, i % col * w:(i % col + 1) * w] = T.octets(c[Y0:Y1, X0:X1])
        poids += webp(pl, id + '-m', 80)
        fiche['m'] = [int(z[0] + X0) - cx, int(z[1] + Y0) - cy, int(w), int(hh), n, col, m.d]
    if m.neige and not vite:
        kit.matieres(True)
        for o in bpy.data.objects:  # les pièces gardent leur matière par son nom
            if o.get('piece') and o.type == 'MESH':
                o.data.materials.clear()
        k.vide()
        m.f(k)
        s.cycles.samples = 32
        hiv = T.fondre(rendu(s, id)[0], PX, g, d * 0.8, 0.2)
        poids += webp(T.octets(T.neige(hiv, fond)[cy:dy, cx:dx]), id + '-h', 82)
        fiche['h'] = 1
    print(f'{id:18} {W}x{H}  {m.n if mob else 0} images  {poids / 1024:.0f} Ko  {time.time() - t0:.0f} s', flush=True)
    return fiche, fond, cadres


def apercu(id, fiche, fond, dossier):
    """Planche de contrôle : le bâtiment sur l'herbe, à trois instants."""
    g = 40
    import batiments
    base = batiments.TOUS[id].calque or id
    f = Image.open(f'{SORTIE}/{base}.webp').convert('RGBA')
    W, H = f.width + 2 * g, f.height + 2 * g
    mo = Image.open(f'{SORTIE}/{id}-m.webp').convert('RGBA') if 'm' in fiche else None
    vues = (list(range(fiche['m'][4])) if base != id else [0, fiche['m'][4] // 3, 2 * fiche['m'][4] // 3]) if mo else [0]
    if 'h' in fiche: vues.append(-1)
    im = Image.new('RGBA', (W * len(vues), H), '#7da24a')
    for j, i in enumerate(vues):
        if i < 0: im.paste('#dfe6e6', (W * j, 0, W * (j + 1), H))
        im.alpha_composite(f, (W * j + g, g))
        if i < 0: im.alpha_composite(Image.open(f'{SORTIE}/{id}-h.webp').convert('RGBA'), (W * j + g, g)); i = 0
        if mo:
            x, y, w, hh, n, c, _ = fiche['m']
            im.paste(q := Image.alpha_composite(im.crop(b := (W * j + g + x, g + y, W * j + g + x + w, g + y + hh)), mo.crop((i % c * w, i // c * hh, i % c * w + w, i // c * hh + hh))), b)
    im.convert('RGB').save(f'{dossier}/{id}.png')


if __name__ == '__main__':
    import batiments
    arg = sys.argv[1:]
    vite = '--vite' in arg
    dos = arg[arg.index('--apercu') + 1] if '--apercu' in arg else None
    ids = [a for a in arg if not a.startswith('--') and a != dos] or list(batiments.TOUS)
    os.makedirs(SORTIE, exist_ok=True)
    os.makedirs(TMP, exist_ok=True)
    if vite: SORTIE = TMP + '/essai'; os.makedirs(SORTIE, exist_ok=True)
    s = kit.scene()
    if os.environ.get('FILS'): s.render.threads_mode, s.render.threads = 'FIXED', int(os.environ['FILS'])
    for id in ids:
        fiche, fond, _ = batiment(s, id, batiments.TOUS[id], vite)
        if dos: os.makedirs(dos, exist_ok=True); apercu(id, fiche, fond, dos)
        with open(TMP + '/verrou', 'w') as v:  # plusieurs rendus peuvent tourner de front
            fcntl.flock(v, fcntl.LOCK_EX)
            f = f'{SORTIE}/index.json'
            tout = json.load(open(f)) if os.path.exists(f) else {}
            tout[id] = fiche
            with open(f, 'w') as g:
                g.write('{\n' + ',\n'.join(f'  {json.dumps(a)}: {json.dumps(tout[a])}' for a in sorted(tout)) + '\n}\n')
