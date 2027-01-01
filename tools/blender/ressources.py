"""Rend les ressources naturelles : python ressources.py [id ...] [--vite dossier]

Écrit dans assets/ressources une image complète par état, <id>-<état><forme>.webp, et la fiche commune index.json.
États : p, e, a, h (printemps, été, automne, hiver), s et t (récoltée, puis récoltée sous la neige).
Un minéral ne change qu'avec la neige : e toute l'année, h l'hiver. Origine des modèles : le pied, au milieu.
"""
import fcntl
import json
import math
import os
import sys

import bpy  # noqa: F401  avant bmesh et mathutils
import bmesh
import numpy as np
from mathutils import Vector
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402
import rendre as R  # noqa: E402
import trace as T  # noqa: E402
from kit import PLAT, TAU, Piece, h, shade  # noqa: E402

SORTIE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/ressources'))
ECORCE, VIEILLE, COUPE, MOUSSE, ROCHE, GALET, SILEX = '#6d4a33', '#62483a', '#d8b27c', '#6f8447', '#a29d93', '#a6a297', '#6f6a6c'
# teintes de LEAVES (src/render/props.ts), ravivées de ce que l'ombrage leur ôte ; le chêne ancien tire vers le sombre
FEUILLES = dict(p='#639a3c', e='#457a34', a='#c0652a')


def mel(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(kit.rgb(a), kit.rgb(b)))


# ---------------------------------------------------------------- bois
def ecorce(p, pts, ray, col, seed, n=14, cotes=0.13):
    """Tronc ou branche le long de `pts` : côtes d'écorce en creux et en bosse, teinte par bande."""
    pts = [Vector(q) for q in pts]
    an = []
    for j, q in enumerate(pts):
        d = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)]).normalized()
        u = Vector((1, 0, 0)) - d * d.x if abs(d.x) < 0.9 else Vector((0, 0, 1)) - d * d.z
        u.normalize()
        w = d.cross(u)
        u, w = Vector((u.x, u.y * PLAT, u.z)), Vector((w.x, w.y * PLAT, w.z))
        an.append([q + (u * math.cos(i / n * TAU) + w * math.sin(i / n * TAU)) * ray[j] * (1 + (cotes if i % 2 else -cotes) * (0.5 + h(i, seed))) for i in range(n)])
    for j in range(len(an) - 1):
        for i in range(n):
            k = (i + 1) % n
            p.poly([an[j][i], an[j][k], an[j + 1][k], an[j + 1][i]], shade(col, (h(i, seed, 3) - 0.55) * 0.32 + (h(i, j, seed) - 0.5) * 0.12))
    p.poly(an[-1], col)


def racines(p, r, n, l, col, seed, z=1.5):
    """Pattes de racines autour du pied, accrochées à `z` rayons de haut."""
    for i in range(n):
        a = (i + 0.5 * h(i, seed)) / n * TAU
        c, s, q = math.cos(a), math.sin(a) * PLAT, l * (0.75 + 0.5 * h(i, seed, 1))
        ecorce(p, [(c * r * 0.3, s * r * 0.3, r * z), (c * r * 0.95, s * r * 0.95, r * z * 0.37), (c * (r + q * 0.6), s * (r + q * 0.6), r * 0.16), (c * (r + q), s * (r + q), -0.02)], [r * 0.5, r * 0.46, r * 0.27, 0.015], col, seed + i, 8)


def ramure(p, o, d, l, r, rang, col, seed, neige=None):
    """Branche qui se divise ; les plus fines gardent assez d'épaisseur pour ne pas finir en encre."""
    o, d = Vector(o), Vector(d).normalized()
    m = o + d * l * 0.5 + Vector(((h(seed, 1) - 0.5) * 0.16 * l, 0, 0.05 * l))
    f = o + d * l
    ecorce(p, [o, m, f], [r, r * 0.84, max(0.022, r * 0.62)], col, seed, 8)
    if neige and abs(d.x) > 0.3:  # neige tenue sur le dessus
        for a, b in ((o + d * 0.06, m), (m, f)):
            up = Vector((0, 0.1, 0.9)) * r
            neige.tube(a + up, b + up * 0.8, r * 0.45, r * 0.34, '#eef2f3', 8)
    if rang:
        for i in range(2 if rang < 2 or h(seed, 5) < 0.6 else 3):
            a = (-1 if i == 0 else 1 if i == 1 else 0.1) * (0.42 + 0.3 * h(seed, i, 2))
            e = Vector((d.x * math.cos(a) + d.z * math.sin(a), d.y + (h(seed, i, 3) - 0.5) * 0.5, d.z * math.cos(a) - d.x * math.sin(a) + 0.22))
            ramure(p, f - d * 0.02, e, l * (0.66 + 0.2 * h(seed, i, 4)), max(0.027, r * 0.6), rang - 1, col, seed * 7 + i + 1, neige)


def feuillage(k, lobes, col, seed, taille=0.17):
    """Houppier d'une seule pièce : chaque lobe est couvert de bouquets de feuilles en écailles, peu décollés pour que l'encre ne marque que les lobes."""
    p = Piece()
    for b, (x, e, r, y) in enumerate(lobes):  # e : hauteur à l'écran, y : devant ou derrière
        c = Vector((x, y, y - e))
        p.boule(c, (r * 0.96, r * 0.56, r * 0.74), shade(col, -0.2), 18, 12)
        n = int(300 * r * r / (taille / 0.17) ** 2)
        for i in range(n):
            z = 1 - 2 * (i + 0.5) / n
            a, q = i * 2.39996 + seed, math.sqrt(1 - z * z)
            v = Vector((q * math.cos(a), q * math.sin(a), z))
            if v.y < -0.45:
                continue  # dos jamais vu
            s = c + Vector((v.x * r, v.y * r * 0.58, v.z * r * 0.76)) * (0.97 + 0.05 * h(i, b, seed))
            bas = Vector((v.x * 0.5 + (h(i, b, 1) - 0.5) * 0.8, 0.25, -0.75)).normalized()
            bas = (bas - v * bas.dot(v)).normalized()
            cote = v.cross(bas).normalized()
            g = taille * (0.8 + 0.4 * h(i, b, 2))
            haut = v.z * 0.8 - v.x * 0.45 + v.y * 0.2  # côté soleil
            t = shade(col, 0.1 + 0.2 * haut + (h(i, b, seed + 4) - 0.5) * 0.16)
            A, B, D = s - bas * g * 0.5, s + cote * g * 0.45 + v * 0.008, s - cote * g * 0.45 + v * 0.008
            C1, C2 = s + bas * g * 0.4 + cote * g * 0.24 + v * 0.02, s + bas * g * 0.4 - cote * g * 0.24 + v * 0.02
            p.poly([A, D, C2, s + bas * g * 0.6 + v * 0.02, C1, B], t)
    k.pose(p, 0)


def jitter(lobes, seed, d=0.12):
    return [(x + (h(i, seed) - 0.5) * d, e + (h(i, seed, 1) - 0.5) * d, r * (0.95 + 0.1 * h(i, seed, 2)), y) for i, (x, e, r, y) in enumerate(lobes)]


def chene(k, etat, v):
    p, n = Piece(), Piece() if etat == 'h' else None
    b = (-0.05, 0.05, 0.0)[v]
    ecorce(p, [(0, 0, 0), (b * 0.4, 0, 0.3), (b, 0, 0.75), (b * 0.6, 0, 1.15)], [0.18, 0.135, 0.12, 0.11], ECORCE, 3 + v)
    racines(p, 0.15, 5, 0.17, ECORCE, 11 + v)
    for i, (x, z, l) in enumerate([(-0.95, 0.72, 0.5), (0.95, 0.78, 0.52), (-0.32, 1, 0.58), (0.38, 1, 0.56)]):
        ramure(p, (b * 0.6, 0, 1.0 + 0.06 * (i > 1)), (x, (i % 2 - 0.5) * 0.3, z), l if n else l * 0.7, 0.075, 2 if n else 0, ECORCE, 20 + i + v * 9, n)
    k.pose(p, 0)
    if n:
        k.pose(n, 0, cerne=False)
    else:
        L = ([(-0.34, -1.86, 0.5, -0.12), (0.38, -1.88, 0.47, -0.12), (0.02, -2.2, 0.42, -0.2), (-0.58, -1.36, 0.45, 0.02), (0.58, -1.38, 0.46, 0.02), (0, -1.46, 0.44, 0.12)],
             [(0.3, -1.9, 0.52, -0.12), (-0.4, -1.8, 0.47, -0.12), (-0.06, -2.2, 0.42, -0.2), (0.62, -1.42, 0.42, 0.02), (-0.6, -1.34, 0.44, 0.02), (0.06, -1.44, 0.46, 0.12)],
             [(-0.3, -1.95, 0.46, -0.12), (0.36, -1.8, 0.5, -0.12), (0.06, -2.24, 0.4, -0.2), (-0.62, -1.46, 0.45, 0.02), (0.6, -1.32, 0.43, 0.02), (-0.04, -1.42, 0.45, 0.12)])[v]
        feuillage(k, jitter(L, 5 + v, 0.06), FEUILLES[etat], 2 + v)


def vieux_chene(k, etat, v):
    """Même taille que le chêne, tronc deux fois plus fort, creux, moussu, houppier large et étagé."""
    s, p, n = (1, -1)[v], Piece(), Piece() if etat == 'h' else None
    ecorce(p, [(0, 0, 0), (-0.03 * s, 0, 0.28), (0.04 * s, 0, 0.65), (-0.02 * s, 0, 1.05)], [0.33, 0.25, 0.225, 0.21], VIEILLE, 7 + v, 18, 0.15)
    racines(p, 0.27, 7, 0.27, VIEILLE, 31 + v)
    for i, (x, z, l, r) in enumerate([(-1, 0.42, 0.66, 0.12), (1, 0.5, 0.62, 0.115), (-0.35, 1, 0.6, 0.1), (0.42, 1, 0.58, 0.1)]):
        ramure(p, (x * 0.07, 0, 0.9 + 0.06 * (i > 1)), (x * s, (i % 2 - 0.5) * 0.3, z), l if n else l * 0.7, r, 2 if n else 0, VIEILLE, 50 + i + v * 9, n)
    k.pose(p, 0)
    k.boule((0.05 * s, 0.13, 0.52), (0.075, 0.03, 0.12), '#2b1c1b', mat='abri')  # creux
    for i, (x, z, r) in enumerate([(-0.2, 0.1, 0.1), (-0.15, 0.3, 0.06), (0.24, 0.06, 0.08)]):
        k.boule((x * s, 0.15, z), (r, 0.05, r * 0.6), MOUSSE, 0.5, 4 + i, 9, 6)
    if n:
        k.pose(n, 0, cerne=False)
    else:
        L = [(-0.42, -1.92, 0.5, -0.14), (0.44, -1.94, 0.49, -0.14), (0.0, -2.24, 0.44, -0.22), (-0.82, -1.42, 0.45, 0.0), (0.82, -1.46, 0.44, 0.0), (-0.3, -1.5, 0.43, 0.12), (0.34, -1.48, 0.44, 0.12)]
        feuillage(k, jitter([(x * s, e, r, y) for x, e, r, y in L], 15 + v, 0.06), mel(FEUILLES[etat], '#34542a', 0.45 if etat != 'a' else 0.22), 6 + v, 0.18)


def souche(k, r, z, col, seed, n):
    p = Piece()
    ecorce(p, [(0, 0, 0), (0, 0, z * 0.5), (0, 0, z)], [r * 1.2, r * 1.02, r], col, seed, 16)
    racines(p, r * 0.85, n, r * 0.75, col, seed, 0.45)
    k.pose(p, 0)
    for i, (q, c) in enumerate([(0.9, COUPE), (0.62, shade(COUPE, -0.2)), (0.52, COUPE), (0.28, shade(COUPE, -0.24)), (0.19, COUPE)]):
        d = Piece(); d.tube((0, 0, z), (0, 0, z + 0.008 + i * 0.004), r * q, r * q, c, 18); k.pose(d, 0, cerne=i == 0)


def souche_chene(k, etat, v):
    souche(k, 0.2, 0.22, ECORCE, 5, 5)


def souche_vieux(k, etat, v):
    souche(k, 0.28, 0.24, VIEILLE, 8, 7)
    k.boule((-0.2, 0.15, 0.08), (0.1, 0.05, 0.06), MOUSSE, 0.5, 4, 9, 6)


# ---------------------------------------------------------------- pierre
def roche(k, c, r, col, seed, n=16, fente=None, arete=0.022):
    """Bloc à facettes : enveloppe de points semés sur un ellipsoïde, posé à plat ; `fente` : plan (point, normale) qui le fend."""
    pts = []
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        a, q, g = i * 2.39996 + seed * 1.7, math.sqrt(1 - z * z), 0.84 + 0.32 * h(i, seed)
        pts.append(Vector((c[0] + r[0] * q * math.cos(a) * g, c[1] + r[1] * q * math.sin(a) * g, max(-0.01, c[2] + r[2] * z * g))))
    for cote in (1, -1) if fente else (0,):
        b = bmesh.new()
        for q in pts: b.verts.new(q)
        bmesh.ops.convex_hull(b, input=b.verts)
        if cote:
            o, m = Vector(fente[0]), Vector(fente[1]).normalized() * cote
            bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=o + m * 0.008, plane_no=m, clear_inner=True)
            bmesh.ops.contextual_create(b, geom=[e for e in b.edges if e.is_boundary])
        bmesh.ops.delete(b, geom=[q for q in b.verts if not q.link_faces], context='VERTS')
        bmesh.ops.dissolve_limit(b, angle_limit=0.2, verts=b.verts, edges=b.edges)
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        p = Piece()
        for i, f in enumerate(b.faces):  # `pose` retourne les faces en passant de y sud à y nord
            p.poly([q.co for q in f.verts], shade(col, (h(i, seed, 6) - 0.5) * 0.12 + 0.16 * f.normal.z - 0.2 * f.normal.x))
        b.free()
        k.pose(p, arete)


def herbe(k, x, y, seed, col='#6c8a45'):
    p = Piece()
    for i in range(4):
        a = (i - 1.5) * 0.42 + (h(i, seed) - 0.5) * 0.3
        b, l = x + i * 0.028, 0.14 + 0.06 * h(i, seed, 1)
        p.poly([(b - 0.02, y, 0), (b + 0.02, y, 0), (b + math.sin(a) * l, y, l)], shade(col, (i - 1.5) * 0.12))
    k.pose(p, 0, cerne=False)


def rocher(k, etat, v):
    if v == 0:
        roche(k, (-0.06, -0.05, 0.2), (0.36, 0.22, 0.34), ROCHE, 3, 18, ((0.06, 0, 0.3), (1, 0.1, 0.35)))
        roche(k, (0.31, 0.03, 0.09), (0.17, 0.12, 0.17), shade(ROCHE, -0.07), 8, 13)
        roche(k, (-0.33, 0.07, 0.04), (0.11, 0.08, 0.1), shade(ROCHE, 0.05), 5, 11)
    elif v == 1:
        roche(k, (0.07, -0.05, 0.2), (0.35, 0.21, 0.36), ROCHE, 12, 18, ((-0.06, 0, 0.3), (1, -0.1, -0.3)))
        roche(k, (-0.29, 0.03, 0.1), (0.18, 0.12, 0.19), shade(ROCHE, -0.05), 15, 13)
        roche(k, (0.27, 0.09, 0.03), (0.1, 0.07, 0.09), shade(ROCHE, 0.06), 9, 11)
    else:
        roche(k, (-0.02, -0.05, 0.18), (0.4, 0.22, 0.35), ROCHE, 33, 20, ((0.12, 0, 0.2), (1, 0, -0.3)))
        roche(k, (-0.2, 0.09, 0.05), (0.14, 0.09, 0.12), shade(ROCHE, -0.06), 24, 12)
        roche(k, (0.36, 0.07, 0.05), (0.1, 0.08, 0.1), shade(ROCHE, 0.05), 27, 11)
    s = (-1, 1, -1)[v]
    for i, (x, y, z, r) in enumerate([(0.2, 0.13, 0.03, 0.1), (0.1, 0.15, 0.02, 0.07)]):
        k.boule((x * s, y, z), (r, 0.05, r * 0.6), MOUSSE, 0.5, 3 + i + v, 9, 6)
    herbe(k, -0.43 * s, 0.07, 2 + v)


def cailloux(k, etat, v):
    """Poignée de pierres à ramasser : rien qui arrête le pas, bien distinct du rocher."""
    L = ([(-0.2, -0.04, 0.17), (0.1, -0.07, 0.19), (0.3, 0.02, 0.12), (-0.04, 0.09, 0.13), (-0.36, 0.07, 0.085), (0.19, 0.13, 0.08)],
         [(0.18, -0.04, 0.18), (-0.13, -0.07, 0.18), (-0.33, 0.02, 0.12), (0.03, 0.1, 0.12), (0.37, 0.07, 0.09), (-0.19, 0.12, 0.085)],
         [(0.0, -0.07, 0.2), (-0.27, -0.01, 0.14), (0.27, 0.0, 0.15), (0.09, 0.11, 0.11), (-0.14, 0.11, 0.1), (0.4, 0.09, 0.07)])[v]
    for i, (x, y, r) in enumerate(L):
        c = SILEX if i == 3 else shade(GALET, (h(i, v, 9) - 0.5) * 0.26)
        roche(k, (x, y, r * 0.45), (r, r * 0.66, r * 0.72), c, 40 + i + v * 10, 14, arete=0.016)
    herbe(k, (0.42, -0.44, -0.4)[v], 0.02, 5 + v)


def eclats(k, L, col, seed):
    for i, (x, y, r) in enumerate(L):
        roche(k, (x, y, r * 0.3), (r, r * 0.66, r * 0.6), shade(col, -0.1 + (h(i, seed) - 0.5) * 0.2), seed + i, 11, arete=0.012)


def reste_rocher(k, etat, v):
    eclats(k, [(-0.22, -0.01, 0.12), (0.05, 0.05, 0.13), (0.26, -0.04, 0.09), (-0.05, -0.08, 0.07), (0.2, 0.11, 0.05)], ROCHE, 60)


def reste_cailloux(k, etat, v):
    eclats(k, [(-0.16, 0, 0.065), (0.06, 0.05, 0.075), (0.22, -0.02, 0.05)], GALET, 70)


# id : modèle, formes, modèle une fois récoltée, demi-largeur, hauteur, feuillage
TOUS = dict(chene=(chene, 3, souche_chene, 1.45, 2.9, True), vieux_chene=(vieux_chene, 2, souche_vieux, 1.55, 3.0, True),
            rocher=(rocher, 3, reste_rocher, 0.85, 1.0, False), cailloux=(cailloux, 3, reste_cailloux, 0.85, 0.8, False))


def image(s, k, f, etat, v, l, haut, sol):
    """Rend un état ; `sol` : l'ombre portée vient du rendu. Sous un arbre, le jeu pose la sienne, qui ne couvre pas les voisins."""
    neige = etat in 'ht'
    kit.cadrer(s, -l, -haut, l, 0.45, R.PX * R.K)
    s.objects['sol'].hide_render = not sol
    k.vide()
    kit.matieres(neige)
    f(k, etat, v)
    q = T.fondre(R.rendu(s, 'ressource')[0], R.PX, 0.2, 0.3, 0.2)
    if neige: q[..., :3] = T.bleuir(q[..., :3])
    ys, xs = np.where((q[..., 3] > 0.02).any(1))[0], np.where((q[..., 3] > 0.02).any(0))[0]
    x0, y0, x1, y1 = max(0, xs[0] - 1), max(0, ys[0] - 1), xs[-1] + 2, ys[-1] + 2
    return T.octets(q[y0:y1, x0:x1]), [round(l * R.PX) - int(x0), round(haut * R.PX) - int(y0)]


if __name__ == '__main__':
    arg = sys.argv[1:]
    essai = arg[arg.index('--vite') + 1] if '--vite' in arg else None
    ids = [a for a in arg if a in TOUS] or list(TOUS)
    dos = essai or SORTIE
    os.makedirs(dos, exist_ok=True)
    os.makedirs(R.TMP, exist_ok=True)
    s, k = kit.scene(), kit.Kit()
    s.cycles.samples = 10 if essai else 32
    fj, fiches = f'{dos}/index.json', {}
    for id in ids:
        f, n, reste, l, haut, arbre = TOUS[id]
        fiches[id] = dict(n=n)
        poids = 0
        for etat, v in [(e, v) for e in ('peah' if arbre else 'eh') for v in range(n)] + [('s', 0), ('t', 0)]:
            fini = etat in 'st'
            a, pied = image(s, k, reste if fini else f, etat, v, l, haut, fini or not arbre)
            fiches[id][f'{etat}{v}'] = pied
            o = f'{dos}/{id}-{etat}{v}.webp'
            Image.fromarray(a, 'RGBA').save(o, quality=86, method=6, alpha_quality=90, exact=False)
            poids += os.path.getsize(o)
        print(f'{id:12} {poids / 1024:.0f} Ko', flush=True)
    with open(R.TMP + '/verrou', 'w') as verrou:  # plusieurs rendus peuvent tourner de front
        fcntl.flock(verrou, fcntl.LOCK_EX)
        fiches = {**(json.load(open(fj)) if os.path.exists(fj) else {}), **fiches}
        with open(fj, 'w') as g:
            g.write('{\n' + ',\n'.join(f'  {json.dumps(a)}: {json.dumps(fiches[a])}' for a in sorted(fiches)) + '\n}\n')
