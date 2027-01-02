"""Les bâtiments de Sègnou. Une fonction par construction : elle pose les pièces fixes et rend, s'il y a lieu, celle qui pose les pièces mobiles à l'instant t (0 à 1)."""
import math
from dataclasses import dataclass
from typing import Callable

from kit import *  # noqa: F403

TOUS = {}
sin, cos, pi = math.sin, math.cos, math.pi


@dataclass
class Modele:
    f: Callable
    w: float
    h: float
    marge: tuple  # gauche, haut, droite, bas, en tuiles
    n: int  # images de la boucle
    d: float  # durée de la boucle, en secondes
    neige: bool
    lueur: str  # teinte du feu sur ce qui l'entoure
    calque: str = ''  # pièces posées par-dessus cet autre bâtiment : seule la planche est gardée, une image par état


def bat(id, w, h_, haut=1.0, n=16, d=2.0, marge=(0.3, 0.55, 0.2), neige=True, lueur='#ffcc73', calque=''):
    def deco(f):
        TOUS[id] = Modele(f, w, h_, (marge[0], haut, marge[1], marge[2]), n, d, neige, lueur, calque); return f
    return deco


def pignon(k, x, demi, yn, ys, zr, zf, kind, col, seed=1, rive=None, epi=True):
    """Toit à deux pans, faîte nord-sud, pignon vers le sud. `demi` : demi-largeur ; `rive` : teinte des planches de rive."""
    k.pan((x - demi, yn, zr), (0, ys - yn, 0), (demi, 0, zf - zr), kind, col, seed); k.pan((x + demi, ys, zr), (0, yn - ys, 0), (-demi, 0, zf - zr), kind, col, seed + 1)
    if epi: k.tube((x, yn, zf + 0.05), (x, ys + 0.03, zf + 0.05), 0.07, shade(col, 0.12))
    if rive:
        for d in (-1, 1): k.poutre((x + d * (demi + 0.05), ys + 0.02, zr - 0.02), (x, ys + 0.02, zf + 0.05), 0.11, rive)


def fronton(k, x, demi, y, zr, zf, col, ep=0.08):
    k.facade([(x - demi, zr), (x + demi, zr), (x, zf)], y, ep, col)


def balance(k, x, y, z, a, f):
    """Pièces pendues en (x, y, z), tournées de l'angle `a` autour d'un axe nord-sud. `f(M)` reçoit la matrice."""
    from mathutils import Matrix
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Y')


def epees(k, x, y, z, s):
    for d in (-1, 1):
        k.poutre((x - d * 0.17 * s, y, z - 0.2 * s), (x + d * 0.17 * s, y, z + 0.22 * s), 0.05 * s, '#e9e2cf', mat='abri'); k.poutre((x - d * 0.19 * s, y + 0.01, z - 0.06 * s), (x - d * 0.04 * s, y + 0.01, z - 0.18 * s), 0.05 * s, LAITON, mat='abri')


# ================================================================ village
@bat('chaumiere', 4, 3, 1.9, n=16, d=2.4)
def chaumiere(k):
    k.colombage(0.2, 3.8, 2.8, 0, 1.3); k.porte(2, 2.81, 0, 0.52, 0.86); k.fenetre(0.85, 2.79, 0.7, 0.3, volets='#5c7a3a'); k.fenetre(3.15, 2.79, 0.7, 0.3, volets='#5c7a3a')
    k.box(1.65, 2.8, 0, 2.35, 2.98, 0.07, shade(PIERRE, 0.1)); k.toit(-0.08, 4.08, 0.05, 2.92, 1.28, 2.45, 'chaume', CHAUME, 2); k.cheminee(3.0, 1.15, 1.7, 2.8)
    for x in (0.16, 1.42): k.poutre((x, 2.98, 0), (x, 2.98, 0.72), 0.07, CHENE)
    k.corde((0.16, 2.98, 0.68), (0.8, 2.98, 0.64), (1.42, 2.98, 0.68)); k.tonneau(3.62, 2.93, 0, 0.18, 0.4, eau='#4f86a0'); k.poutre((2.42, 2.78, 0.98), (2.42, 2.98, 0.98), 0.05, CHENE)

    def vie(k, t):  # le linge au vent, la lanterne de la porte
        k.etoffe(0.46, 3.0, 0.65, 0.36, 0.36, t, LIN, amp=0.05); k.etoffe(0.92, 3.0, 0.63, 0.34, 0.3, t, GUEDE, amp=0.05, g=1); k.etoffe(1.24, 3.0, 0.65, 0.2, 0.34, t, GARANCE, amp=0.05, g=2); k.lanterne(2.42 + 0.02 * sin(t * TAU), 2.98, 0.97)
    return vie


@bat('maison_longue', 6, 4, 2.3, n=16, d=2.4)
def maison_longue(k):
    k.colombage(0.2, 5.8, 3.7, 0, 1.3); k.toit(-0.08, 6.08, 0.05, 3.85, 1.25, 2.85, 'chaume', '#b08a45', 4)
    for x in (0.75, 1.65, 4.35, 5.25): k.fenetre(x, 3.69, 0.74, 0.3, volets='#8d4a34')
    # porche à pignon, faîtières croisées
    for x in (2.35, 3.65): k.poutre((x, 3.92, 0), (x, 3.92, 1.35), 0.12, CHENE)
    fronton(k, 3, 0.8, 3.88, 1.3, 2.05, '#94693f'); pignon(k, 3, 0.88, 2.4, 3.98, 1.24, 2.12, 'chaume', '#b08a45', 8, SOMBRE, epi=False); k.porte(3, 3.71, 0, 0.7, 1.0); k.box(2.4, 3.72, 0, 3.6, 3.98, 0.07, shade(PIERRE, 0.1)); k.disque(3, 3.93, 1.6, 0.15, 0.06, LAITON); k.disque(3, 3.96, 1.6, 0.08, 0.05, GARANCE)
    for x in (0.0, 6.0):
        d = 1 if x else -1
        for e in (-1, 1): k.poutre((x, 1.95 + e * 0.32, 2.62), (x + d * 0.06, 1.95 - e * 0.18, 3.18), 0.09, SOMBRE)
    k.cheminee(4.5, 1.6, 2.4, 3.3); k.bucher(0.35, 3.98, 3, 0.3, 0.1); k.tonneau(5.65, 3.92, 0, 0.19, 0.44)

    def vie(k, t):  # deux bannières de part et d'autre du porche
        for x, g in ((2.02, 0), (3.98, 1.2)):
            c = lambda u, v: LAITON if v < 0.12 or 0.42 < v < 0.6 and abs(u - 0.5) < 0.22 else GARANCE
            k.poutre((x - 0.2, 3.86, 1.16), (x + 0.2, 3.86, 1.16), 0.045, SOMBRE); k.etoffe(x, 3.9, 1.14, 0.34, 0.66, t, GARANCE, c, 'fourche', 0.05, g)
    return vie


@bat('logis', 6, 4, 2.6, n=16, d=2.6)
def logis(k):
    k.pierres(0.2, 5.8, 3.7, 0, 1.4, PIERRE, 3); k.toit(-0.08, 6.08, 0.05, 3.88, 1.36, 3.0, 'tuile', TUILE, 5); k.cheminee(4.45, 1.5, 2.5, 3.5, 0.4)
    for x in (0.85, 4.65, 5.35): k.fenetre(x, 3.69, 0.78, 0.32, volets='#355f73')
    # auvent sur poteaux
    for x in (2.3, 3.7): k.poutre((x, 3.95, 0), (x, 3.95, 1.42), 0.12, CHENE)
    fronton(k, 3, 0.85, 3.9, 1.38, 2.2, CREPI); k.poutre((3, 3.92, 1.4), (3, 3.92, 2.12), 0.08, CHENE); k.poutre((2.2, 3.93, 1.42), (3.8, 3.93, 1.42), 0.1, CHENE); pignon(k, 3, 0.95, 2.2, 4.0, 1.32, 2.28, 'tuile', TUILE, 9, SOMBRE); k.porte(3, 3.71, 0, 0.62, 1.0, '#355f73')
    k.box(2.35, 3.72, 0, 3.65, 4.0, 0.08, shade(PIERRE, 0.12)); k.poutre((1.72, 3.7, 1.18), (1.72, 3.98, 1.18), 0.06, CHENE)
    for x in (0.5, 1.2): k.box(x - 0.2, 3.72, 0, x + 0.2, 3.95, 0.22, '#a4623c')
    for i, x in enumerate((0.36, 0.5, 0.64, 1.06, 1.2, 1.34)): k.boule((x, 3.84, 0.28), 0.1, '#5c7a3a', 0.4, i, 8, 6); k.boule((x, 3.9, 0.36), 0.045, ('#c8553d', '#f0d58a')[i % 2], mat='abri')

    def vie(k, t):  # l'enseigne à la clé et la lanterne se balancent
        a = 0.16 * sin(t * TAU); M = balance(k, 1.72, 3.96, 1.16, a, None); p = Piece(); p.m = M; p.box(-0.2, -0.03, -0.52, 0.2, 0.03, -0.1, '#355f73'); k.pose(p, 0.02, mat='abri'); q = Piece(); q.m = M
        q.tube((0, 0.02, -0.2), (0, 0.055, -0.2), 0.07, 0.07, LAITON, 14); q.box(-0.02, 0.03, -0.46, 0.02, 0.055, -0.22, LAITON); q.box(0, 0.03, -0.46, 0.09, 0.055, -0.42, LAITON); q.box(0, 0.03, -0.39, 0.07, 0.055, -0.35, LAITON); k.pose(q, 0, mat='abri')
        for x in (-0.13, 0.13): b = M @ Vector((x, 0, -0.1)); k.corde((1.72 + x * 0.6, 3.96, 1.17), tuple(b), r=0.012, col=CHARBON)
        k.lanterne(3.46 + 0.03 * sin(t * TAU + 1), 3.97, 1.34, 1.1)
    return vie


@bat('manoir', 7, 5, 3.4, n=16, d=2.2)
def manoir(k):
    k.pierres(0.2, 5.7, 4.7, 0, 1.75, PIERRE, 3); k.toit(-0.08, 5.8, 0.05, 4.88, 1.7, 3.55, 'ardoise', ARDOISE, 5); k.cheminee(1.2, 1.9, 3.0, 4.1, 0.4)
    k.box(0.16, 4.6, 1.55, 5.7, 4.76, 1.66, shade(PIERRE, 0.18))
    for x in (0.7, 1.55, 3.95, 4.8):
        k.fenetre(x, 4.69, 0.92, 0.36, 0.52); k.box(x - 0.3, 4.6, 1.26, x + 0.3, 4.78, 1.36, shade(PIERRE, 0.2))
    # corps d'entrée en avancée
    fronton(k, 2.75, 0.85, 4.84, 1.85, 2.75, shade(PIERRE, 0.12), 0.5); k.pierres(2.0, 3.5, 4.84, 0, 1.9, shade(PIERRE, 0.08), 9); pignon(k, 2.75, 0.95, 2.6, 4.92, 1.78, 2.86, 'ardoise', ARDOISE, 12, shade(PIERRE, 0.2)); k.porte(2.75, 4.85, 0.12, 0.72, 1.08); k.disque(2.75, 4.88, 2.12, 0.2, 0.06, CHENE); k.disque(2.75, 4.9, 2.12, 0.15, 0.06, VITRE, mat='feu')
    k.box(2.1, 4.8, 0, 3.4, 5.02, 0.1, shade(PIERRE, 0.15)); k.box(2.25, 4.8, 0.1, 3.25, 4.93, 0.17, shade(PIERRE, 0.2))
    # tour d'angle
    k.pierres(5.5, 6.85, 4.85, 0, 3.1, shade(PIERRE, 0.05), 21, 0.22, 1.3); k.box(5.42, 3.5, 3.05, 6.93, 4.92, 3.2, shade(PIERRE, 0.15)); k.fenetre(6.17, 4.86, 2.45, 0.3, 0.46); k.fenetre(6.17, 4.86, 1.3, 0.3, 0.46)
    p = Piece(); s = Vector((6.17, 4.1, 4.75))
    for j in range(8):
        for i, (a, b) in enumerate((((5.35, 4.98), (6.99, 4.98)), ((5.35, 3.4), (5.35, 4.98)), ((6.99, 4.98), (6.99, 3.4)))):
            A, B = Vector((*a, 3.18)), Vector((*b, 3.18)); u0, u1 = j / 8, (j + 1) / 8 + 0.01
            for q in range(6): P = lambda f, u: A.lerp(B, f).lerp(s, u) + Vector((0, 0.03 * (1 - (u - u0) * 8) if i == 0 else 0, 0.03)); g = 0.02; o = (j % 2) / 12; p.poly([P(min(1, q / 6 + o * (q > 0)) + 0.008, u0), P(min(1, (q + 1) / 6 + o * (q < 5)) - 0.008, u0), P(min(1, (q + 1) / 6 + o * (q < 5)) - 0.008, u1), P(min(1, q / 6 + o * (q > 0)) + 0.008, u1)], shade(ARDOISE, (h(q, j, i) - 0.5) * 0.3 + 0.12 * j / 8 - 0.05))
    p.poly([(5.35, 4.98, 3.17), (6.99, 4.98, 3.17), (6.17, 4.0, 4.74)], shade(ARDOISE, -0.4)); k.pose(p, 0); k.tube((6.17, 4.12, 4.7), (6.17, 4.12, 5.55), 0.035, SOMBRE); k.boule((6.17, 4.12, 5.58), 0.06, LAITON)

    def vie(k, t):
        c = lambda u, v: LAITON if abs(v - 0.5) < 0.14 or abs(u - 0.35) < 0.07 else GARANCE
        k.fanion(6.19, 4.12, 5.5, 0.85, 0.5, t, GARANCE, c, amp=0.08)
        for x, g in ((1.13, 0), (4.38, 1)): k.poutre((x - 0.18, 4.8, 1.5), (x + 0.18, 4.8, 1.5), 0.04, SOMBRE); k.etoffe(x, 4.84, 1.49, 0.3, 0.9, t, GARANCE, lambda u, v: LAITON if v < 0.09 or abs(v - 0.45) < 0.1 and abs(u - 0.5) < 0.25 else GARANCE, 'pointe', 0.045, g)
    return vie


@bat('chapelle', 3, 5, 2.2, n=24, d=4.0)
def chapelle(k):
    P = '#c2b59a'; pignon(k, 1.5, 1.55, 1.2, 4.72, 1.35, 2.75, 'ardoise', ARDOISE, 3)
    k.box(0.15, 1.3, 0, 2.85, 4.6, 1.3, shade(P, -0.2)); k.pierres(0.15, 2.85, 4.8, 0, 2.7, P, 4, coupe=lambda x, z: z < 1.45 + (1.35 - abs(x - 1.5)) * 0.92); k.facade([(0.17, 0), (2.83, 0), (2.83, 1.38), (1.5, 2.66), (0.17, 1.38)], 4.765, 0.1, shade(P, -0.3), 0)
    for d in (-1, 1):
        k.poutre((1.5 + d * 1.62, 4.78, 1.3), (1.5 + d * 0.02, 4.78, 2.84), 0.14, shade(P, 0.15)); x = 1.5 + d * 1.27; k.pierres(x - 0.15, x + 0.15, 4.92, 0, 0.95, shade(P, -0.06), 5, 0.18, 0.3); k.prisme([(x - 0.18, 4.96, 0.93), (x - 0.18, 4.7, 1.15), (x - 0.18, 4.7, 0.93)], (0.36, 0, 0), shade(P, 0.15))
    # clocher-mur percé d'une baie
    baie = k.arc(1.5, 3.02, 0.5, 0.72); k.box(1.02, 4.5, 2.5, 1.98, 4.82, 3.0, shade(P, 0.03)); k.box(0.94, 4.48, 2.92, 2.06, 4.88, 3.02, shade(P, 0.18))
    for d in (-1, 1): k.pierres(min(1.5 + d * 0.48, 1.5 + d * 0.25), max(1.5 + d * 0.48, 1.5 + d * 0.25), 4.82, 3.02, 3.8, P, 6 + d, 0.18, 0.3, 0.24)
    k.facade([(1.02, 3.98), (1.02, 3.6), (1.25, 3.55), (1.36, 3.7), (1.5, 3.75), (1.64, 3.7), (1.75, 3.55), (1.98, 3.6), (1.98, 3.98)], 4.83, 0.3, P); k.facade(baie, 4.56, 0.03, '#2b2230', 0, 'abri'); pignon(k, 1.5, 0.62, 4.42, 4.92, 3.9, 4.45, 'ardoise', ARDOISE, 7, shade(ARDOISE, 0.15), epi=False)
    k.poutre((1.5, 4.7, 4.45), (1.5, 4.7, 5.0), 0.055, LAITON); k.poutre((1.35, 4.7, 4.85), (1.65, 4.7, 4.85), 0.055, LAITON)
    # rosace, lancettes, porche
    k.disque(1.5, 4.86, 1.82, 0.36, 0.1, shade(P, 0.2), 28); k.disque(1.5, 4.88, 1.82, 0.28, 0.06, '#31485c', 28, 'abri'); C = ['#e8694a', '#f5c456', '#5fa8c8', '#93b858']
    for i in range(8): a = (i + 0.5) / 8 * TAU; k.disque(1.5 + cos(a) * 0.18, 4.895, 1.82 + sin(a) * 0.18, 0.066, 0.03, C[i % 4], 12, 'feu')
    k.disque(1.5, 4.9, 1.82, 0.085, 0.03, '#f8dc92', 14, 'feu')
    for x in (0.72, 2.28): k.facade(k.arc(x, 0.42, 0.34, 0.74, pointe=True), 4.84, 0.08, shade(P, 0.2)); k.facade(k.arc(x, 0.46, 0.24, 0.62, pointe=True), 4.86, 0.05, VITRE, 0, 'feu'); k.poutre((x, 4.87, 0.46), (x, 4.87, 1.05), 0.025, INK); k.poutre((x - 0.12, 4.87, 0.72), (x + 0.12, 4.87, 0.72), 0.025, INK)
    k.facade(k.arc(1.5, 0, 0.92, 1.22, pointe=True), 4.9, 0.14, shade(P, 0.16)); k.porte(1.5, 4.9, 0.06, 0.62, 0.98, cadre=shade(P, -0.05), pointe=True); k.box(0.95, 4.86, 0, 2.05, 5.04, 0.07, shade(P, 0.1))
    for d in (-1, 1): k.tube((1.5 + d * 0.66, 4.98, 0), (1.5 + d * 0.66, 4.98, 0.24), 0.045, '#f1e6c8')

    def vie(k, t):  # les cierges du seuil ; la cloche est à part, sa teinte dépend du métal choisi
        for d in (-1, 1): k.flamme(1.5 + d * 0.66, 4.99, 0.24, 0.2, t * 2, d + 1, puissance=0.8)
        a = 0.4 * sin(t * TAU); M = balance(k, 1.5, 4.72, 3.62, a, None); k.poutre((1.26, 4.72, 3.63), (1.74, 4.72, 3.63), 0.05, SOMBRE); p = Piece(); p.m = M; prof = [(0.05, 0), (0.09, -0.05), (0.11, -0.2), (0.18, -0.36), (0.19, -0.4)]
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]): p.tube((0, 0, z1), (0, 0, z0), r1, r0, LAITON, 16)
        k.pose(p, 0, mat='abri'); b = balance(k, 1.5, 4.72, 3.62, a * 0.6, None) @ Vector((0, 0.03, -0.44)); k.boule(tuple(b), 0.05, CHARBON, mat='abri')
    return vie


@bat('entrepot', 5, 3, 2.0, n=24, d=5.0)
def entrepot(k):
    A = 2.5; k.pierres(0.05, 4.95, 2.8, 0, 0.16, shade(PIERRE, -0.08), 2, 0.16, 2.0)
    k.box(0.2, 0.4, 0.1, 4.8, 2.3, 1.2, '#2a1c1e', mat='abri')
    for a, b in ((0.18, A - 0.72), (A + 0.72, 4.82)): k.planches(a, b, 2.62, 0.45, 1.36, '#b08a58', True, 1); k.pierres(a, b, 2.66, 0.12, 0.46, PIERRE, 5, 0.17)
    for x in (0.2, 1.46, 3.54, 4.8): k.poutre((x, 2.62, 0.14), (x, 2.62, 1.36), 0.13, SOMBRE)
    for x in (0.85, 4.15):
        k.box(x - 0.27, 2.5, 0.8, x + 0.27, 2.65, 1.06, '#2c2226', mat='abri')
        for i in (-1, 0, 1): k.tube((x + i * 0.14, 2.66, 0.8), (x + i * 0.14, 2.66, 1.06), 0.02, FER)
    k.plancher(A - 0.72, 1.2, A + 0.72, 2.78, 0.18, col='#8a6a48', est=False); k.caisse(A - 0.62, 2.3, 0.18, 0.5, 0.4, 0.4, seed=4); k.caisse(A - 0.5, 2.2, 0.62, 0.4, 0.3, 0.3, '#b0834f', 6); k.sac(A + 0.34, 2.3, 0.18, 0.23)
    for d in (-1, 1): x = A + d * 0.94; k.planches(x - 0.2, x + 0.2, 2.74, 0.17, 1.2, '#7a4a2e', True, 3, 0.13); [k.box(x - 0.18, 2.74, z, x + 0.18, 2.77, z + 0.05, CHARBON, 0.005) for z in (0.4, 0.95)]
    k.toit(-0.08, 5.08, 0.05, 2.82, 1.32, 2.5, 'tuile', TUILE, 5)
    # lucarne de levage
    k.planches(A - 0.52, A - 0.28, 2.5, 1.3, 2.25, '#b08a58', True, 8, 0.12); k.planches(A + 0.28, A + 0.52, 2.5, 1.3, 2.25, '#b08a58', True, 9, 0.12); k.box(A - 0.3, 1.6, 1.4, A + 0.3, 2.42, 2.2, '#2a1c1e', mat='abri'); fronton(k, A, 0.62, 2.52, 2.2, 2.85, shade('#b08a58', -0.1)); pignon(k, A, 0.74, 1.2, 2.62, 2.12, 2.92, 'tuile', TUILE, 12, SOMBRE); k.poutre((A, 2.3, 2.5), (A, 2.98, 2.5), 0.12, BOIS)
    k.caisse(0.12, 3.0, 0, 0.5, 0.36, 0.38); k.caisse(0.68, 2.98, 0, 0.42, 0.3, 0.32, '#b0834f', 2); k.caisse(0.22, 2.92, 0.42, 0.42, 0.28, 0.3, '#d0aa70', 3); k.tonneau(3.85, 2.93, 0, 0.2, 0.46); k.sac(4.62, 2.9, 0, 0.21, '#c7ae7c'); k.sac(4.28, 2.97, 0, 0.22)

    def vie(k, t):  # la poulie hisse un sac jusqu'à la lucarne, puis le redescend
        u = 0.5 - 0.5 * cos(t * TAU); z = 0.62 + 0.82 * u; x = A + 0.05 * sin(t * TAU * 2) * (1 - u); M = balance(k, A, 2.96, 2.4, u * 9, None); p = Piece(); p.m = M; p.tube((0, -0.03, 0), (0, 0.03, 0), 0.11, 0.11, FER, 16)
        for i in range(3): p.cadre(Vector((0, 0.035, 0)), Vector((cos(i * 1.05), 0, sin(i * 1.05))), Vector((-sin(i * 1.05), 0, cos(i * 1.05))), Vector((0, 1, 0)), -0.1, -0.012, 0.1, 0.012, -0.005, 0.008, CHARBON)
        k.pose(p, 0, mat='abri'); k.corde((A + 0.02, 2.99, 2.34), (x, 2.99, z + 0.33)); k.sac(x, 3.0, z, 0.19)
    return vie


@bat('arsenal', 5, 3, 2.0, n=24, d=2.4)
def arsenal(k):
    A, G, S, ARD = 2.5, '#a39d93', '#cfd6da', '#5d6b7a'; k.pierres(0.05, 4.95, 2.8, 0, 0.14, shade(G, -0.12), 2, 0.14, 2.0)
    k.box(0.2, 0.4, 0.1, 4.8, 2.3, 1.2, '#2a1c1e', mat='abri')
    for a, b in ((0.18, A - 0.5), (A + 0.5, 4.82)): k.pierres(a, b, 2.62, 0.12, 1.4, G, 5, 0.2)
    k.pierres(A - 0.52, A + 0.52, 2.6, 1.16, 1.4, G, 9, 0.2)
    for x in (0.2, 1.62, 3.38, 4.8): k.pierres(x - 0.16, x + 0.16, 2.76, 0, 1.06, shade(G, 0.1), 11, 0.2, 0.2, 0.3); k.box(x - 0.18, 2.55, 1.04, x + 0.18, 2.78, 1.12, shade(G, 0.2), 0.03)
    k.porte(A, 2.6, 0.12, 0.84, 0.98, '#7a4a2e'); [k.box(A - 0.4, 2.62, z, A + 0.4, 2.66, z + 0.06, CHARBON, 0.005) for z in (0.36, 0.82)]; k.box(A - 0.6, 2.7, 0, A + 0.6, 2.98, 0.08, shade(G, 0.12))
    k.toit(-0.08, 5.08, 0.05, 2.8, 1.36, 2.42, 'tuile', ARD, 5)
    # fronton, son écu et ses épées croisées
    fronton(k, A, 0.72, 2.72, 1.4, 2.32, shade(G, 0.06)); pignon(k, A, 0.86, 1.3, 2.82, 1.36, 2.4, 'tuile', ARD, 12, SOMBRE)
    k.facade([(A - 0.2, 1.98), (A + 0.2, 1.98), (A + 0.2, 1.72), (A, 1.48), (A - 0.2, 1.72)], 2.78, 0.05, GARANCE, 0.02); epees(k, A, 2.82, 1.76, 0.85)
    # râteliers : épées à gauche, lances et bouclier à droite
    for a, b in ((0.48, 1.36), (3.64, 4.52)): [k.poutre((a, 2.74, z), (b, 2.74, z), 0.07, SOMBRE) for z in (0.4, 0.86)]
    for i in range(4):
        x = 0.58 + i * 0.225; k.poutre((x, 2.82, 0.2), (x, 2.8, 1.04), 0.062, S, mat='abri'); k.box(x - 0.09, 2.8, 0.82, x + 0.09, 2.86, 0.87, LAITON, 0.005, 'abri'); k.tube((x, 2.83, 0.87), (x, 2.83, 1.02), 0.03, SOMBRE)
    for x in (3.72, 3.92): k.tube((x, 2.84, 0.1), (x, 2.8, 1.1), 0.026, '#b98a55'); k.facade([(x - 0.07, 1.08), (x + 0.07, 1.08), (x, 1.32)], 2.83, 0.03, S, mat='abri')
    k.disque(4.28, 2.86, 0.62, 0.24, 0.06, GUEDE); k.disque(4.28, 2.88, 0.62, 0.17, 0.06, shade(GUEDE, 0.25)); k.disque(4.28, 2.92, 0.62, 0.07, 0.06, LAITON)
    # devant : caisse d'armes, et le bâti de la meule
    k.caisse(0.16, 3.0, 0, 0.56, 0.34, 0.3); [k.poutre((0.26 + i * 0.13, 2.9, 0.26), (0.36 + i * 0.13, 2.8, 0.62), 0.045, S, mat='abri') for i in range(3)]
    X = 3.42
    for x in (X - 0.24, X + 0.24): k.poutre((x, 3.0, 0), (x, 3.0, 0.4), 0.07, CHENE)
    k.poutre((X - 0.3, 3.0, 0.37), (X + 0.3, 3.0, 0.37), 0.06, CHENE)
    k.poutre((4.86, 2.66, 1.2), (4.86, 2.98, 1.2), 0.05, CHENE)

    def vie(k, t):  # la meule tourne et mord l'acier, la lanterne balance
        k.disque(X, 3.06, 0.4, 0.22, 0.09, '#9a938a'); k.disque(X, 3.09, 0.4, 0.05, 0.09, CHARBON)
        for i in range(4): a = -t * TAU + i * TAU / 4; k.poutre((X + cos(a) * 0.09, 3.1, 0.4 + sin(a) * 0.09), (X + cos(a) * 0.19, 3.1, 0.4 + sin(a) * 0.19), 0.03, '#6f6962')
        k.poutre((X + 0.1, 3.1, 0.66), (X + 0.56, 3.1, 0.78), 0.05, S, mat='abri')
        for i in range(6): u = (t * 3 + i / 6) % 1; k.boule((X + 0.12 - u * 0.42, 3.12, 0.64 + u * 0.3 * (1 if i % 2 else 0.5) - u * u * 0.42), 0.022 * (1.1 - u), '#ffd66a', mat='feu', cerne=False)
        k.lanterne(4.86 + 0.02 * sin(t * TAU), 2.98, 1.18, 1.1)
    return vie


@bat('autel', 2, 2, 1.7, n=16, d=1.2, lueur='#9fdcf0')
def autel(k):
    P = PIERRE; k.pierres(0.05, 1.95, 1.94, 0, 0.18, P, 1, 0.18, 1.5); k.box(0.05, 0.55, 0.1, 1.95, 1.86, 0.2, shade(P, 0.14), 0.03); k.pierres(0.26, 1.74, 1.66, 0.2, 0.36, shade(P, 0.05), 2, 0.16, 1.0); k.box(0.26, 0.7, 0.3, 1.74, 1.6, 0.38, shade(P, 0.18), 0.03)
    k.facade([(0.6, 0.38), (0.64, 1.75), (0.8, 1.98), (1.2, 1.98), (1.36, 1.75), (1.4, 0.38)], 1.12, 0.22, shade(P, 0.02), 0.04); k.disque(1, 1.14, 1.55, 0.18, 0.05, GUEDE); k.disque(1, 1.16, 1.55, 0.085, 0.05, LAITON)
    for x in (0.72, 1.28):
        for z in (0.95, 1.15, 1.35): k.box(x - 0.035, 1.1, z, x + 0.035, 1.13, z + 0.11, shade(P, -0.45), 0, 'abri')
    k.pierres(0.52, 1.48, 1.5, 0.38, 0.72, shade(P, 0.08), 3, 0.17, 0.4); k.box(0.42, 1.06, 0.72, 1.58, 1.58, 0.84, shade(P, 0.2), 0.03); k.facade([(0.86, 0.82), (1.14, 0.82), (1.14, 0.5), (1, 0.4), (0.86, 0.5)], 1.6, 0.02, GARANCE); k.tube((1, 1.32, 0.84), (1, 1.32, 0.96), 0.2, '#5a5658', 0.32, 18); k.tube((1, 1.32, 0.95), (1, 1.32, 0.965), 0.26, '#241c1c', n=18)
    for x in (0.52, 1.48): k.tube((x, 1.46, 0.84), (x, 1.46, 0.98), 0.04, '#f1e6c8')

    def vie(k, t):
        B = ('#2f7fb0', '#83cde4', '#f0fbff'); k.flamme(1, 1.36, 0.95, 0.72, t, 0, B, 0.2, 9); k.flamme(0.84, 1.38, 0.95, 0.4, t, 1, B, 0.12); k.flamme(1.17, 1.38, 0.95, 0.36, t, 2, B, 0.11)
        for x in (0.52, 1.48): k.flamme(x, 1.47, 0.98, 0.15, t, x * 5, B)
    return vie


@bat('autel_bourses', 2, 2, 1.7, n=4, d=1, neige=False, calque='autel')
def autel_bourses(k):
    """La caisse du domaine : une image par état, de la simple bourse au petit trésor. Seuils dans src/render/index.ts."""
    autel(k); CUIR, ROUX, BLEU, OR = '#a8713f', '#8a4f33', '#5f7390', '#f0bf45'

    def bourse(x, y, z, r, col, ouverte=False):
        k.boule((x, y, z + r * 0.78), (r, r * 0.8, r * 0.84), col, n=18, m=11); k.tube((x, y, z + r * 1.38), (x, y, z + r * 1.56), r * 0.42, '#e9d3a0', r * 0.42, 12)
        k.tube((x, y, z + r * 1.52), (x, y, z + r * 2.0), r * 0.36, shade(col, 0.14), r * (0.85 if ouverte else 0.66), 12)
        if ouverte: k.tube((x, y, z + r * 2.0), (x, y, z + r * 2.06), r * 0.7, OR, n=12, mat='abri'); piece(x - r * 0.25, y, z + r * 2.06, 0.05); piece(x + r * 0.22, y + 0.02, z + r * 2.08, 0.05)

    def piece(x, y, z, r=0.055, n=1): [k.tube((x + (i % 2) * 0.008, y, z + i * 0.034), (x + (i % 2) * 0.008, y, z + i * 0.034 + 0.03), r, shade(OR, 0.12 * (i % 2)), n=12, mat='abri') for i in range(n)]

    def etat(k, t):
        n = round(t * 4); bourse(0.5, 1.76, 0.2, 0.15, CUIR)
        if n > 0: bourse(1.5, 1.75, 0.2, 0.17, ROUX, n > 2); piece(0.74, 1.8, 0.2); piece(1.24, 1.82, 0.2)
        if n > 1: bourse(0.24, 1.72, 0.2, 0.16, BLEU); piece(0.74, 1.8, 0.23, n=3); piece(0.87, 1.82, 0.2); piece(1.76, 1.8, 0.2, n=2)
        if n > 2: bourse(0.42, 1.36, 0.38, 0.13, ROUX, True); bourse(1.6, 1.34, 0.38, 0.12, BLEU); piece(1.24, 1.82, 0.23, n=3); piece(1.1, 1.8, 0.2, n=2); piece(1.76, 1.8, 0.26, n=3); piece(0.98, 1.83, 0.2)
    return etat


@bat('arene', 5, 5, 1.8, n=16, d=2.2, marge=(0.3, 0.55, 0.25))
def arene(k):
    G, P, X, Y, R = '#a8604a', '#b59a7c', 2.5, 2.55, 2.3; H = 1.35; C = lambda a, r, z=0: Vector((X + cos(a) * r, Y + sin(a) * r * 0.92, z))
    p = Piece(); N = 64
    for j in range(7):  # mur rond, moellons du côté sud
        for i in range(N // 2 + 2):
            a, b = (i + (j % 2) / 2 - 1) / N * TAU, (i + 1 + (j % 2) / 2 - 1) / N * TAU; z0, z1 = j * H / 7 + 0.01, (j + 1) * H / 7 - 0.01; g = 0.006; r0, r1 = R - 0.2, R + h(i, j, 5) * 0.03
            p.hexa([C(a + g, r0, z0), C(b - g, r0, z0), C(b - g, r1, z0), C(a + g, r1, z0), C(a + g, r0, z1), C(b - g, r0, z1), C(b - g, r1, z1), C(a + g, r1, z1)], shade(P, (h(i, j) - 0.55) * 0.34))
    k.pose(p, 0.015); f = Piece()
    for i in range(N):
        a, b = i / N * TAU, (i + 1) / N * TAU; f.poly([C(a, R - 0.03, 0), C(b, R - 0.03, 0), C(b, R - 0.03, H), C(a, R - 0.03, H)], shade(P, -0.5))
    k.pose(f, 0)
    for j, (r1, r0, z) in enumerate(((2.32, 2.0, 1.4), (2.0, 1.78, 1.15), (1.78, 1.56, 0.9), (1.56, 1.36, 0.65))):  # gradins
        q = Piece()
        for i in range(N): a, b = i / N * TAU, (i + 1) / N * TAU; c = shade('#a37c58' if j % 2 else '#b59a7c' if j == 0 else '#8d6a4b', (h(i // 2, j) - 0.5) * 0.12); q.poly([C(a, r0, z), C(a, r1, z), C(b, r1, z), C(b, r0, z)], c); q.poly([C(a, r0, z - 0.3), C(a, r0, z), C(b, r0, z), C(b, r0, z - 0.3)], shade(c, -0.25))
        k.pose(q, 0)
    s = Piece(); s.poly([C(-i / N * TAU, 1.37, 0.36) for i in range(N)], '#dcb67e'); s.poly([C(-i / N * TAU, 0.8, 0.365) for i in range(N)], '#e6c592'); k.pose(s, 0, mat='abri')
    T = [GARANCE, GUEDE, '#5d7a45', '#c98f3a', '#8a6b8f']
    for j, (r, z) in enumerate(((1.88, 1.15), (1.67, 0.9), (1.46, 0.65))):  # public
        for i in range(40):
            a = pi * (1.02 + i / 40 * 0.96)
            if h(i, j, 9) < 0.3: continue
            c = C(a, r, z); k.boule((c.x, c.y, z + 0.08), (0.06, 0.035, 0.09), T[int(h(i, j, 7) * 5)], n=8, m=5, mat='abri'); k.boule((c.x, c.y + 0.01, z + 0.2), 0.05, '#e0b48c', n=8, m=5, mat='abri')
    def pilier(a, r=R, z1=1.95, e=0.13, z0=0):
        c = C(a, r); k.box(c.x - e, c.y - e, z0, c.x + e, c.y + e * 0.8, z1, G, 0.02); k.box(c.x - e - 0.05, c.y - e - 0.03, z1, c.x + e + 0.05, c.y + e, z1 + 0.13, shade(G, 0.18), 0.02)
    for d in (184, 205, 226, 248, 292, 314, 335, 356): pilier(d * pi / 180, z1=1.98, z0=1.2)
    for d in (8, 34, 146, 172): pilier(d * pi / 180)
    for d0, n, col in ((207, 5, GUEDE), (250, 5, GARANCE), (293, 5, GUEDE)):  # vélums rayés
        v = Piece()
        for i in range(n): a, b = (d0 + i * 8) * pi / 180, (d0 + i * 8 + 8) * pi / 180; v.hexa([C(a, 1.72, 1.82), C(b, 1.72, 1.82), C(b, 2.3, 2.06), C(a, 2.3, 2.06), C(a, 1.72, 1.86), C(b, 1.72, 1.86), C(b, 2.3, 2.1), C(a, 2.3, 2.1)], '#efe0ba' if i % 2 else col)
        k.pose(v, 0)
        for a in (d0 + 1, d0 + n * 8 - 1): c = C(a * pi / 180, 1.75); k.tube((c.x, c.y, 1.0), (c.x, c.y, 1.84), 0.03, SOMBRE)
    for d in (20, 48, 132, 160):  # baies
        c = C(d * pi / 180, R + 0.02); w = 0.16 + 0.2 * sin(d * pi / 180); k.facade(k.arc(c.x, 0.35, w, 0.7), c.y + 0.03, 0.12, '#2f2430', mat='abri'); k.tube((c.x, c.y + 0.05, 0.35), (c.x, c.y + 0.05, 1.03), 0.018, '#6d7379')
    # porche
    for d in (-1, 1): x = X + d * 0.82; k.box(x - 0.2, 4.55, 0, x + 0.2, 4.95, 1.75, G, 0.02); k.box(x - 0.27, 4.5, 1.75, x + 0.27, 5.0, 1.95, shade(G, 0.18), 0.02); k.box(x - 0.26, 4.5, 0, x + 0.26, 5.0, 0.18, shade(G, -0.12), 0.02)
    k.box(X - 0.7, 4.5, 1.3, X + 0.7, 4.86, 1.82, shade(P, 0.1), 0.02); k.prisme([(X - 1.0, 4.5, 1.9), (X + 1.0, 4.5, 1.9), (X, 4.5, 2.5)], (0, 0.42, 0), shade(P, 0.2), 0.03); epees(k, X, 4.96, 1.98, 1.25); k.porte(X, 4.82, 0, 1.1, 1.38, '#6d4530', shade(P, -0.05)); k.poutre((X, 4.92, 0), (X, 4.92, 1.34), 0.03, INK)

    def vie(k, t):
        for d, c, g in ((-1, GARANCE, 0), (1, GUEDE, 1.4)):
            x = X + d * 1.45; y = 4.6; k.poutre((x - 0.24, y, 1.28), (x + 0.24, y, 1.28), 0.05, SOMBRE); k.etoffe(x, y + 0.06, 1.27, 0.4, 0.86, t, c, lambda u, v, c=c: LAITON if v < 0.1 or abs(u + v * 0.9 - 0.95) < 0.09 and 0.25 < v < 0.75 or abs(v * 0.9 - u + 0.05) < 0.09 and 0.25 < v < 0.75 else c, 'fourche', 0.05, g)
        for d in (205, 335): c = C(d * pi / 180, R); k.tube((c.x, c.y, 2.1), (c.x, c.y, 2.75), 0.025, SOMBRE); k.fanion(c.x, c.y, 2.74, 0.42, 0.24, t, LAITON, amp=0.06, g=d, queue=1)
    return vie


# ================================================================ ateliers
@bat('moulin', 3, 3, 2.1, n=16, d=2.2)
def moulin(k):
    k.pierres(0.3, 2.7, 2.7, 0, 0.9, PIERRE, 11, 0.2, 1.8)
    p = Piece(); p.hexa([(0.36, 0.9, 0.9), (2.64, 0.9, 0.9), (2.64, 2.62, 0.9), (0.36, 2.62, 0.9), (0.72, 1.2, 2.3), (2.28, 1.2, 2.3), (2.28, 2.32, 2.3), (0.72, 2.32, 2.3)], CREPI); k.pose(p)
    f = lambda x, z: (1.5 + (x - 1.5) * (1 - (z - 0.9) / 1.4 * 0.316), 2.64 - (z - 0.9) / 1.4 * 0.3, z)
    for x in (0.42, 1.5, 2.58): k.poutre(f(x, 0.9), f(x, 2.3), 0.1, CHENE)
    for z in (0.93, 1.6, 2.26): k.poutre(f(0.36, z), f(2.64, z), 0.09, CHENE)
    k.poutre(f(0.45, 0.95), f(1.45, 1.58), 0.07, CHENE); k.poutre(f(2.55, 0.95), f(1.55, 1.58), 0.07, CHENE)
    k.pan((0.55, 2.5, 2.25), (1.9, 0, 0), (0, -0.75, 0.8), 'tuile', TUILE, 3); k.pan((2.45, 1.0, 2.25), (-1.9, 0, 0), (0, 0.75, 0.8), 'tuile', TUILE, 4); k.tube((0.5, 1.75, 3.08), (2.5, 1.75, 3.08), 0.08, shade(TUILE, 0.1))
    k.porte(1.5, 2.71, 0, 0.52, 0.78); k.fenetre(0.8, 2.7, 0.5, 0.24); k.sac(2.3, 2.92, 0, 0.17); k.sac(2.62, 2.88, 0, 0.15, '#c7ae7c'); k.tube((1.5, 2.2, 2.05), (1.5, 2.95, 2.05), 0.09, SOMBRE)

    def ailes(k, t):
        for i in range(4):
            a = (t + i) * pi / 2; u, v = Vector((sin(a), 0, cos(a))), Vector((cos(a), 0, -sin(a))); o = Vector((1.5, 2.9, 2.05)); k.poutre(o, o + u * 1.38, 0.07, BOIS)
            p = Piece(); n = Vector((0, 1, 0)); p.cadre(o, v, u, n, 0.04, 0.32, 0.36, 1.34, -0.02, 0.0, '#eadfc2'); k.pose(p, 0); q = Piece()
            for j in range(5): q.cadre(o, v, u, n, 0.03, 0.32 + j * 0.25, 0.37, 0.35 + j * 0.25, 0, 0.022, '#a08a62')
            q.cadre(o, v, u, n, 0.34, 0.32, 0.375, 1.35, 0, 0.022, '#a08a62'); k.pose(q, 0)
        k.disque(1.5, 2.99, 2.05, 0.12, 0.08, LAITON)
    return ailes


@bat('etabli', 2, 1, 1.0, n=12, d=1.4)
def etabli(k):
    k.table(0.08, 0.32, 1.92, 0.94, 0.5); k.box(0.2, 0.55, 0.5, 0.46, 0.78, 0.6, FER, 0.02); k.tube((0.1, 0.68, 0.55), (0.2, 0.68, 0.55), 0.025, CHENE)
    for y in (0.36,): k.poutre((0.12, y, 0.5), (0.12, y, 1.22), 0.07, CHENE); k.poutre((1.88, y, 0.5), (1.88, y, 1.22), 0.07, CHENE)
    k.planches(0.1, 1.9, 0.38, 0.8, 1.2, '#94693f', False, 4, 0.13, 0.05)
    k.poutre((0.5, 0.42, 0.85), (0.5, 0.42, 1.1), 0.04, '#b98a55'); k.box(0.42, 0.4, 1.06, 0.58, 0.46, 1.15, FER); k.facade([(0.72, 0.9), (1.05, 0.95), (1.05, 1.04), (0.72, 1.12)], 0.43, 0.015, '#b9c2c8'); k.box(1.03, 0.4, 0.94, 1.15, 0.45, 1.08, '#8d5a34'); k.box(1.3, 0.55, 0.5, 1.75, 0.82, 0.56, '#dcb884'); k.box(1.35, 0.5, 0.56, 1.7, 0.74, 0.61, '#c79a62')
    k.box(0.66, 0.5, 0.5, 1.16, 0.84, 0.58, '#c79a62')
    for i in range(5): k.boule((0.75 + h(i) * 0.8, 0.95 + h(i, 2) * 0.04, 0.02), 0.03, '#e6cfa0', 0.4, i, 6, 4, cerne=False)

    def vie(k, t):  # le rabot va et vient, un copeau s'enroule
        x = 0.79 + 0.12 * (1 - cos(t * TAU)); k.box(x - 0.13, 0.6, 0.585, x + 0.13, 0.74, 0.68, '#8d5a34', 0.02, 'abri'); k.boule((x - 0.06, 0.67, 0.72), 0.035, '#6b4730', mat='abri'); k.boule((x + 0.05, 0.68, 0.71 + 0.02 * sin(t * TAU * 2)), 0.04, '#ecd9ae', mat='abri'); k.etoffe(1.62, 0.42, 1.12, 0.16, 0.3, t, '#c9b58a', amp=0.03)
    return vie


def foyer(k, x, y, z0, z1, l, prof=0.3):
    k.facade(k.arc(x, z0, l + 0.12, z1 - z0 + 0.07), y + 0.015, 0.1, shade(PIERRE, -0.12)); k.facade(k.arc(x, z0, l, z1 - z0), y + 0.03, 0.04, '#2a1512', 0, 'abri')
    for i in range(4): k.boule((x - l * 0.3 + i * l * 0.2, y + 0.045, z0 + 0.03), 0.05, ('#e0602a', '#7a3020', '#f0a03a', '#5a2a20')[i], 0.4, i, 7, 5, 'feu')


@bat('fourneau', 2, 2, 1.2, n=12, d=0.9)
def fourneau(k):
    B = '#b08a68'; k.pierres(0.15, 1.85, 1.85, 0, 0.8, B, 3, 0.2, 1.0); k.box(0.12, 0.8, 0.78, 1.88, 1.88, 0.88, shade(B, 0.16)); k.pierres(0.36, 1.64, 1.7, 0.88, 1.32, B, 4, 0.2, 0.7); k.box(0.34, 0.98, 1.3, 1.66, 1.73, 1.38, shade(B, 0.12)); k.pierres(0.62, 1.38, 1.5, 1.38, 1.85, B, 5, 0.17, 0.4); k.box(0.56, 1.06, 1.85, 1.44, 1.55, 1.95, shade(B, 0.16)); k.box(0.78, 1.14, 1.9, 1.22, 1.44, 1.965, '#2a1c19', 0, 'abri')
    foyer(k, 1, 1.86, 0.06, 0.62, 0.62); k.tas(0.26, 1.94, 0.2, 0.08, 0.18, '#3d3840', 7, 2, 0.07)
    for i in range(3): k.box(1.52 + (i % 2) * 0.03, 1.88, i * 0.075, 1.86 + (i % 2) * 0.03, 1.98, 0.07 + i * 0.075, ('#c57f45', '#b9713a')[i % 2])

    def vie(k, t): [k.flamme(1 + d, 1.95, 0.08, z, t, g, l=l, puissance=p) for d, z, g, l, p in ((0, 0.44, 0, 0.13, 5), (-0.17, 0.3, 1, 0.09, 0), (0.17, 0.28, 2, 0.09, 0))]; k.flamme(1, 1.36, 1.93, 0.22, t, 3, l=0.1)
    return vie


@bat('forge', 2, 2, 2.3, n=16, d=1.6)
def forge(k):
    k.pierres(0.1, 1.3, 1.7, 0, 0.66, PIERRE, 5, 0.18, 0.9); k.box(0.06, 0.75, 0.64, 1.34, 1.74, 0.76, shade(PIERRE, 0.16)); k.box(0.3, 1.0, 0.72, 1.1, 1.56, 0.79, '#33211f', mat='abri')
    for i in range(12): k.boule((0.36 + h(i) * 0.68, 1.08 + h(i, 1) * 0.4, 0.8), 0.07, ('#e0602a', '#3f3a3c', '#5a3a34', '#f0903a')[i % 4], 0.4, i, 7, 5, 'feu' if i % 4 in (0, 3) else 'abri')
    p = Piece(); p.hexa([(0.16, 0.7, 1.25), (1.24, 0.7, 1.25), (1.24, 1.35, 1.25), (0.16, 1.35, 1.25), (0.48, 0.8, 1.7), (0.92, 0.8, 1.7), (0.92, 1.05, 1.7), (0.48, 1.05, 1.7)], '#746860'); k.pose(p, 0.02); k.pierres(0.5, 0.9, 1.05, 1.7, 2.45, PIERRE, 8, 0.15, 0.25, 0.22); k.box(0.45, 0.76, 2.45, 0.95, 1.1, 2.54, shade(PIERRE, 0.14))
    for x in (0.2, 1.2): k.poutre((x, 1.3, 0.74), (x, 1.3, 1.28), 0.08, CHENE)
    foyer(k, 0.7, 1.71, 0.05, 0.42, 0.42); k.enclume(1.62, 1.72); k.tonneau(1.75, 1.2, 0, 0.18, 0.36, eau='#4f86a0'); k.poutre((1.34, 1.05, 0), (1.34, 1.05, 1.1), 0.08, CHENE); k.poutre((1.92, 1.05, 0), (1.92, 1.05, 1.1), 0.08, CHENE); k.poutre((1.3, 1.05, 1.06), (1.96, 1.05, 1.06), 0.07, CHENE)
    for i, x in enumerate((1.46, 1.62, 1.78)): k.tube((x, 1.08, 0.72), (x, 1.08, 1.04), 0.018, '#b98a55' if i % 2 else FER); k.box(x - 0.05, 1.06, 0.66, x + 0.05, 1.12, 0.74, FER)

    def vie(k, t):
        k.flamme(0.7, 1.4, 0.78, 0.5, t * 2, 0, l=0.17, puissance=7); k.flamme(0.5, 1.42, 0.78, 0.3, t * 2, 1, l=0.1); k.flamme(0.92, 1.42, 0.78, 0.28, t * 2, 2, l=0.1); k.flamme(0.7, 1.82, 0.06, 0.28, t * 2, 3, l=0.12)
        u = max(0, sin(t * TAU)) ** 0.7; a = 1.1 * u; b = Vector((1.86, 1.8, 0.56)); q = b + Vector((-cos(a), 0, sin(a))) * 0.3; k.poutre(tuple(b), tuple(q), 0.04, '#b98a55'); v = Vector((sin(a), 0, cos(a))); k.poutre(tuple(q - v * 0.07), tuple(q + v * 0.07), 0.09, FER)  # le marteau frappe l'enclume
        if 0.5 < t < 0.75:
            for i in range(5): w = i * 0.75 - 1.5; r = (t - 0.5) * 1.3; k.boule((1.56 + sin(w) * r, 1.84, 0.52 + cos(w) * r * 0.7), 0.022, '#ffd66a', mat='feu', cerne=False)
    return vie


@bat('tannerie', 2, 2, 1.1, n=16, d=2.6)
def tannerie(k):
    for x in (0.12, 1.0, 1.88): k.poutre((x, 1.3, 0), (x, 1.3, 1.62), 0.1, CHENE)
    k.poutre((0.02, 1.3, 1.6), (1.98, 1.3, 1.6), 0.1, BOIS)
    for x, l in ((0.42, 0.3), (1.3, 0.34)):  # cuves
        p = Piece(); y = 1.72; n = 14
        for i in range(n): a, b = i / n * TAU, (i + 1) / n * TAU; q = lambda t, r, z: (x + cos(t) * r, y + sin(t) * r * 0.6, z); p.hexa([q(a, l * 0.86, 0), q(b, l * 0.86, 0), q(b, l * 0.94, 0), q(a, l * 0.94, 0), q(a, l * 0.86, 0.32), q(b, l * 0.86, 0.32), q(b, l, 0.32), q(a, l, 0.32)], shade(BOIS, (h(i) - 0.5) * 0.25))
        k.pose(p, 0); k.tube((x, y, 0.24), (x, y, 0.26), l * 0.88, '#7a4430', n=18, mat='abri')
    k.poutre((1.2, 1.7, 0.2), (1.62, 1.6, 0.75), 0.05, '#b98a55'); k.box(1.72, 1.6, 0, 1.96, 1.86, 0.14, '#c08d5a', 0.03); k.box(1.7, 1.6, 0.14, 1.94, 1.84, 0.24, '#a5713f', 0.03)

    def vie(k, t):  # les peaux sèchent au vent
        for x, c, g in ((0.55, '#c08d5a', 0), (1.45, '#a5713f', 1.6)):
            def f(u, v):
                l = 0.36 * (1 - 0.32 * sin(v * pi) ** 2 + (0.12 if v > 0.85 or v < 0.1 else 0)); q = v * v
                return (x + (u - 0.5) * 2 * l + 0.05 * q * sin(t * TAU - v * 2 + g), 1.38 + 0.07 * v * sin(t * TAU - v * 4 + u * 2 + g), 1.56 - v * (0.95 + 0.14 * abs(u - 0.5) * 2 - 0.05))
            p = Piece(); p.drap(f, 12, 12, lambda u, v, c=c: shade(c, 0.3) if (u - 0.5) ** 2 * 5 + (v - 0.5) ** 2 * 2.6 < 0.3 else c); k.pose(p, 0, doux=True, mat='abri')
            for d in (-0.3, 0, 0.3): k.boule((x + d, 1.37, 1.57), 0.035, '#5f3f2a', mat='abri')
    return vie


@bat('metier', 2, 1, 1.35, n=12, d=1.5)
def metier(k):
    for x in (0.16, 1.84):
        k.poutre((x, 0.45, 0), (x, 0.45, 1.6), 0.11, CHENE); k.poutre((x, 0.92, 0), (x, 0.92, 0.62), 0.1, CHENE); k.poutre((x, 0.42, 0.58), (x, 0.96, 0.58), 0.09, BOIS); k.poutre((x, 0.45, 1.5), (x, 0.85, 0.6), 0.06, BOIS)
    k.poutre((0.04, 0.45, 1.58), (1.96, 0.45, 1.58), 0.12, BOIS); k.tube((0.1, 0.9, 0.56), (1.9, 0.9, 0.56), 0.085, '#c79a62'); p = Piece()
    for i in range(24): x = 0.32 + i * 0.059; p.tube((x, 0.5, 1.5), (x, 0.86, 0.64), 0.013, 0.013, '#efe4c8', 5)
    k.pose(p, 0, mat='abri', cerne=False); q = Piece(); q.drap(lambda u, v: (0.3 + 1.4 * u, 0.62 + 0.27 * v, 1.2 - 0.62 * v), 1, 9, lambda u, v: [GARANCE, GARANCE, '#e2b04a', GARANCE, GUEDE, GARANCE, '#e2b04a', GARANCE, GARANCE][int(v * 9)]); k.pose(q, 0, mat='abri')
    k.table(0.55, 0.78, 1.45, 0.98, 0.26, '#9a7048'); k.boule((0.24, 0.92, 0.68), 0.07, GUEDE); k.boule((1.72, 0.93, 0.68), 0.07, '#e2b04a')

    def vie(k, t):  # la navette passe, le battant tasse
        u = 0.5 - 0.5 * cos(t * TAU); x = 0.45 + 1.1 * u; k.facade([(x - 0.13, 1.23), (x - 0.05, 1.19), (x + 0.05, 1.19), (x + 0.13, 1.23), (x + 0.05, 1.27), (x - 0.05, 1.27)], 0.7, 0.05, '#8d5a34', mat='abri'); z = 1.33 - 0.07 * max(0, cos(2 * t * TAU)); k.poutre((0.2, 0.66, z), (1.8, 0.66, z), 0.065, '#c79a62')
    return vie


@bat('cuisine', 2, 1, 1.35, n=16, d=1.6)
def cuisine(k):
    k.pierres(0.06, 1.94, 0.88, 0, 0.55, PIERRE, 9, 0.18, 0.5); k.box(0.02, 0.36, 0.53, 1.98, 0.94, 0.64, shade(PIERRE, 0.18)); foyer(k, 0.5, 0.89, 0.04, 0.42, 0.44)
    k.tube((0.5, 0.68, 0.64), (0.5, 0.68, 0.72), 0.2, '#4a4748', 0.26, 18); k.tube((0.5, 0.68, 0.72), (0.5, 0.68, 0.9), 0.26, '#4a4748', 0.24, 18); k.tube((0.5, 0.68, 0.89), (0.5, 0.68, 0.91), 0.21, '#c07a3e', n=18, mat='abri')
    for x in (1.02, 1.9): k.poutre((x, 0.42, 0.6), (x, 0.42, 1.6), 0.07, CHENE)
    k.poutre((0.96, 0.42, 1.56), (1.96, 0.42, 1.56), 0.07, CHENE); k.box(1.15, 0.55, 0.64, 1.62, 0.84, 0.69, '#c79a62'); k.boule((1.38, 0.72, 0.75), (0.16, 0.08, 0.09), '#d09a52', mat='abri'); k.tonneau(1.79, 0.72, 0.64, 0.09, 0.2, '#b98a55')

    def vie(k, t):
        k.flamme(0.5, 0.98, 0.05, 0.28, t * 2, 0, l=0.12, puissance=3); k.flamme(0.38, 0.99, 0.05, 0.18, t * 2, 1, l=0.07); k.flamme(0.63, 0.99, 0.05, 0.18, t * 2, 2, l=0.07)
        for i in range(5):  # le ragoût bouillonne
            u = (t * 2 + i * 0.37) % 1; k.boule((0.5 + 0.13 * cos(i * 2.4), 0.68 + 0.06 * sin(i * 2.4), 0.905), 0.012 + 0.04 * sin(u * pi), '#e0a05c', mat='abri')
        for i in range(3): u = (t + i / 3) % 1; k.boule((0.5 + 0.06 * sin(u * 6 + i * 2), 0.68, 0.98 + u * 0.5), 0.075 * sin(u * pi) + 0.01, '#f0eadc', mat='abri', cerne=False).visible_shadow = False
        for i, x in enumerate((1.2, 1.4, 1.58, 1.76)):
            M = balance(k, x, 0.46, 1.53, 0.14 * sin(t * TAU + i), None); p = Piece(); p.m = M; p.tube((0, 0, -0.1), (0, 0, 0), 0.01, 0.01, CORDE, 5); c = ('#8a4a34', '#6c8a44', '#e6d8b8', '#6c8a44')[i]
            p.boule((0, 0, -0.2), (0.055 if i != 1 else 0.08, 0.04, 0.12), c, 9, 7); k.pose(p, 0, doux=True, mat='abri')
    return vie


@bat('alambic', 1, 1, 1.1, n=12, d=1.6)
def alambic(k):
    C = '#c57f45'; k.table(0.05, 0.42, 0.95, 0.92, 0.42, '#9a7048'); k.tube((0.34, 0.66, 0.42), (0.34, 0.66, 0.5), 0.17, PIERRE, n=14); k.boule((0.34, 0.66, 0.68), 0.22, C); k.tube((0.34, 0.66, 0.84), (0.34, 0.66, 1.0), 0.085, C, 0.07, 14); k.boule((0.34, 0.66, 1.04), 0.11, shade(C, 0.08)); k.boule((0.26, 0.76, 0.76), 0.045, '#f0c090', mat='abri'); p = Piece(); pts = [(0.36, 0.66, 1.1), (0.5, 0.68, 1.12), (0.64, 0.7, 0.98), (0.72, 0.72, 0.78)]
    for a, b in zip(pts, pts[1:]): p.tube(a, b, 0.036, 0.032, C, 8)
    k.pose(p, 0); k.boule((0.73, 0.74, 0.53), 0.14, '#a9cfc0', mat='abri'); k.tube((0.73, 0.74, 0.62), (0.73, 0.74, 0.74), 0.05, '#cfe6dc', mat='abri'); k.boule((0.73, 0.8, 0.5), (0.1, 0.05, 0.07), '#6fae62', mat='abri')
    for x, c in ((0.12, GARANCE), (0.9, GUEDE)): k.tube((x, 0.86, 0.42), (x, 0.86, 0.53), 0.04, c); k.tube((x, 0.86, 0.53), (x, 0.86, 0.57), 0.02, CORDE)

    def vie(k, t):
        k.flamme(0.34, 0.8, 0.44, 0.13, t * 2, 0, l=0.06, puissance=0.8); u = t; k.boule((0.73, 0.82, 0.74 - 0.2 * min(1, u * 1.6) ** 2), 0.028 if u < 0.62 else 0.006, '#8fd07a', mat='abri')
        for i in range(3): w = (t + i / 3) % 1; k.boule((0.69 + i * 0.045, 0.87, 0.45 + w * 0.1), 0.02 * sin(w * pi) + 0.004, '#c4ecae', mat='abri')
        for i in range(2): w = (t + i / 2) % 1; k.boule((0.34 + 0.05 * sin(w * 6), 0.66, 1.18 + w * 0.32), 0.055 * sin(w * pi) + 0.008, '#e6e0f0', mat='abri', cerne=False).visible_shadow = False
    return vie


# ================================================================ production
@bat('cabane_bucheron', 3, 2, 1.7, n=16, d=2.0)
def cabane_bucheron(k):
    k.planches(0.15, 1.95, 1.75, 0, 1.02, '#94693f', True, 2); [k.poutre((x, 1.75, 0), (x, 1.75, 1.05), 0.1, CHENE) for x in (0.18, 1.92)]; k.toit(-0.02, 2.12, 0.05, 1.92, 0.98, 1.95, 'planche', '#7a5a3f', 3); k.porte(0.62, 1.76, 0, 0.48, 0.8); k.fenetre(1.42, 1.75, 0.58, 0.28)
    k.poutre((1.92, 1.88, 0.75), (1.98, 1.88, 0.2), 0.05, '#b98a55'); k.box(1.86, 1.86, 0.68, 2.06, 1.9, 0.82, FER); k.bucher(2.1, 1.3, 3, 0.4, 0.14); k.cheminee(0.55, 0.85, 1.6, 2.15, 0.3)
    # chantier de sciage
    k.tube((2.02, 1.72, 0.34), (2.98, 1.72, 0.34), 0.13, SOMBRE, bout='#dcb884')
    for x in (2.14, 2.86): [k.poutre((x - d * 0.13, 1.74, 0), (x + d * 0.13, 1.74, 0.5), 0.055, BOIS) for d in (-1, 1)]
    for i in range(7): k.boule((2.4 + h(i) * 0.3, 1.8 + h(i, 2) * 0.12, 0.01), 0.04, '#e6cfa0', 0.4, i, 6, 4, cerne=False)

    def vie(k, t):  # la scie à cadre va et vient dans la bûche
        x = 2.5 + 0.2 * sin(t * TAU); z = 0.42 + 0.02 * cos(t * TAU); y = 1.86; q = Piece(); q.box(x - 0.36, y, z - 0.03, x + 0.36, y + 0.012, z + 0.04, '#c3ccd2')
        for i in range(12): q.poly([(x - 0.36 + i * 0.06, y + 0.012, z - 0.03), (x - 0.3 + i * 0.06, y + 0.012, z - 0.03), (x - 0.33 + i * 0.06, y + 0.012, z - 0.07)], '#8b949b')
        k.pose(q, 0, mat='abri'); [k.poutre((x + d * 0.37, y, z - 0.06), (x + d * 0.37, y, z + 0.34), 0.05, '#b98a55') for d in (-1, 1)]; k.poutre((x - 0.37, y, z + 0.2), (x + 0.37, y, z + 0.2), 0.04, '#b98a55'); k.corde((x - 0.37, y, z + 0.33), (x + 0.37, y, z + 0.33))
        for i in range(3): u = (t * 2 + i / 3) % 1; k.boule((2.5 + (i - 1) * 0.06, 1.9, 0.3 - u * 0.28), 0.018, '#efdcae', mat='abri', cerne=False)
    return vie


@bat('carriere', 3, 3, 2.2, n=48, d=8.0, marge=(0.3, 0.55, 0.2))
def carriere(k):
    P = '#cbbd9d'; sol = Piece(); n = 26; sol.prisme([(1.5 + 1.48 * cos(i / n * TAU) * (0.96 + 0.06 * h(i)), 1.95 + 1.04 * sin(i / n * TAU) * (0.96 + 0.06 * h(i, 2)), 0.0) for i in range(n)][::-1], (0, 0, 0.04), '#a99c80'); k.pose(sol, 0.02)
    def gradin(x0, x1, y0, y1, z0, z1, m, s):
        cuts = [x0] + [x0 + (x1 - x0) * (i + (h(i, s, 9) - 0.5) * 0.4) / m for i in range(1, m)] + [x1]
        for i in range(m): k.bloc(cuts[i], cuts[i + 1], y0, y1 + h(i, s) * 0.05, z0, z1, P, s * 9 + i)
    gradin(0.05, 2.95, 0.6, 1.1, 0, 0.42, 5, 3); gradin(0.1, 2.4, 0.3, 0.8, 0.42, 0.86, 4, 2); gradin(0.18, 1.6, 0.05, 0.5, 0.86, 1.3, 2, 1)
    for i in range(20): k.boule((0.25 + h(i, 3) * 2.5, 1.35 + h(i, 4) * 1.45, 0.04), 0.03 + h(i, 5) * 0.03, shade(P, 0.15 if i % 3 else -0.25), 0.5, i, 6, 4)
    # fosse sciée : margelle, assises, ombre
    x0, x1, y0, y1 = 0.42, 1.38, 1.4, 1.98
    for a in ((x0 - 0.1, y0 - 0.1, x1 + 0.1, y0), (x0 - 0.1, y1, x1 + 0.1, y1 + 0.1), (x0 - 0.1, y0, x0, y1), (x1, y0, x1 + 0.1, y1)): k.box(a[0], a[1], 0.02, a[2], a[3], 0.1, shade(P, 0.2), 0.015)
    q = Piece(); q.box(x0, y0, 0.04, x1, y1, 0.055, '#241c22'); k.pose(q, 0, mat='abri'); r = Piece()
    for j in range(3):
        for i in range(-1, 4): a, b = max(x0, x0 + i * 0.32 + (j % 2) * 0.16), min(x1, x0 + (i + 1) * 0.32 + (j % 2) * 0.16 - 0.02); r.box(a, y0 + j * 0.12, 0.05, b, y0 + j * 0.12 + 0.105, 0.07, shade(P, -0.3 - j * 0.2)) if b > a else None
    k.pose(r, 0, mat='abri')
    # grue
    M = Vector((2.0, 1.75, 0)); k.box(1.76, 1.6, 0.04, 2.24, 1.9, 0.16, shade(P, -0.15)); k.tube((2, 1.75, 0.1), (2, 1.75, 2.5), 0.085, BOIS, 0.07, 12)
    for x in (1.62, 2.4): k.poutre((x, 1.3, 0.05), (2, 1.72, 1.75), 0.08, shade(BOIS, -0.2))
    for z in (0.5, 1.75, 2.3): k.tube((2, 1.75, z - 0.03), (2, 1.75, z + 0.03), 0.1, CHARBON)
    k.tube((1.98, 1.86, 0.55), (2.44, 1.86, 0.55), 0.1, SOMBRE, bout='#c79a62'); [k.tube((2.12 + i * 0.06, 1.86, 0.55), (2.16 + i * 0.06, 1.86, 0.55), 0.115, CORDE) for i in range(4)]
    # tas de blocs et bloc à fendre
    k.bloc(1.95, 2.44, 2.45, 2.9, 0, 0.34, P, 31); k.bloc(2.44, 2.94, 2.45, 2.88, 0, 0.34, P, 32); k.bloc(2.0, 2.42, 2.4, 2.75, 0.34, 0.66, P, 33); k.bloc(2.44, 2.9, 2.4, 2.75, 0.34, 0.66, P, 34)
    k.bloc(0.2, 1.05, 2.35, 2.85, 0, 0.34, P, 41); [k.box(0.36 + i * 0.17, 2.58, 0.3, 0.41 + i * 0.17, 2.62, 0.44, FER) for i in range(4)]; k.poutre((1.36, 2.9, 0.02), (1.16, 2.84, 0.5), 0.05, '#b98a55'); k.poutre((1.03, 2.84, 0.46), (1.28, 2.84, 0.56), 0.13, FER)

    def vie(k, t):  # descend dans la fosse, remonte un bloc, pivote, le range derrière le tas, revient à vide
        S = lambda a, b: (lambda q: q * q * (3 - 2 * q))(max(0, min(1, (t - a) / (b - a))))
        bas = S(0, 0.14) - S(0.18, 0.38) + S(0.56, 0.68) - S(0.72, 0.82); tour = S(0.38, 0.56) - S(0.82, 1); plein = 0.16 <= t < 0.70; a = pi * (1 + 0.0) - tour * 2.0; R = 1.08; d = Vector((cos(a), sin(a) * 0.75, 0)); tete = Vector((2, 1.75, 2.42)); b = tete + d * R + Vector((0, 0, 0.12)); k.poutre(tuple(tete - d * 0.28 - Vector((0, 0, 0.03))), tuple(b), 0.11, shade(BOIS, 0.08)); k.poutre((2, 1.76, 1.95), tuple(tete + d * R * 0.62 + Vector((0, 0, 0.05))), 0.07, shade(BOIS, -0.12)); k.tube((2, 1.75, 2.36), (2, 1.75, 2.58), 0.12, CHARBON)
        z = b.z - 0.3 - (1.72 - 0.62 * tour) * bas; k.corde((b.x, b.y + 0.03, b.z), (b.x, b.y + 0.03, z)); k.boule((b.x, b.y + 0.03, b.z), 0.08, FER, mat='abri'); e = 0.2 if plein else 0.11; y = b.y + 0.04
        fond = tour < 0.4 and z < 0.5
        for s in (-1, 1): k.corde((b.x, y, z), (b.x + s * e, y, z - 0.12), (b.x + s * (e - 0.03), y, z - 0.24), r=0.022, col=FER)
        if plein and not (fond and z - 0.44 < 0.02): k.box(b.x - 0.19, y - 0.14, z - 0.44, b.x + 0.19, y + 0.12, z - 0.12, P, 0.03, 'abri')
        w = bas * 14; k.poutre((2.47, 1.88, 0.55), (2.47, 1.88 , 0.55 + 0.001), 0.03, FER); k.poutre((2.47, 1.88, 0.55), (2.47 + 0.17 * sin(w), 1.88, 0.55 + 0.17 * cos(w)), 0.045, FER)
    return vie


@bat('puits_mine', 3, 3, 2.1, n=32, d=6.0)
def puits_mine(k):
    T, HO = '#7b6250', '#3d3840'; n = 26; s = Piece(); s.prisme([(1.5 + 1.48 * cos(i / n * TAU) * (0.96 + 0.06 * h(i)), 1.72 + 1.27 * sin(i / n * TAU) * (0.96 + 0.06 * h(i, 2)), 0.0) for i in range(n)][::-1], (0, 0, 0.04), T); k.pose(s, 0.02)
    for i in range(16): k.boule((0.4 + h(i, 3) * 2.2, 0.8 + h(i, 4) * 1.9, 0.04), 0.03 + h(i, 5) * 0.03, HO if i % 3 else shade(T, 0.2), 0.5, i, 6, 4)
    k.tas(2.38, 1.05, 0.48, 0.3, 0.5, HO, 30, 3, 0.1)
    x0, x1, y0, y1 = 0.66, 1.62, 1.5, 2.12; q = Piece(); q.box(x0, y0, 0.04, x1, y1, 0.055, '#130d12'); [q.box(x0, y0 + i * 0.075, 0.05, x1, y0 + i * 0.075 + 0.06, 0.07, shade('#5a3c2c', -0.16 * i)) for i in range(4)]; k.pose(q, 0, mat='abri')
    for y in (y0 - 0.06, y1 + 0.06): k.poutre((x0 - 0.18, y, 0.12), (x1 + 0.18, y, 0.12), 0.15, BOIS)
    for x in (x0 - 0.08, x1 + 0.08): k.poutre((x, y0 - 0.05, 0.13), (x, y1 + 0.05, 0.13), 0.14, shade(BOIS, -0.1))
    for x in (1.38, 1.54): k.poutre((x, 1.5, 0.35), (x, 2.0, 0.08), 0.035, '#b98a55')
    for i in range(5): k.poutre((1.38, 1.54 + i * 0.1, 0.33 - i * 0.055), (1.54, 1.54 + i * 0.1, 0.33 - i * 0.055), 0.03, '#b98a55')
    # voie et wagonnet
    for i in range(6): k.poutre((1.98 + i * 0.19, 2.5, 0.05), (1.98 + i * 0.19, 2.95, 0.05), 0.07, SOMBRE)
    for y in (2.6, 2.86): k.poutre((1.88, y, 0.1), (3.0, y, 0.1), 0.04, FER)
    for x in (2.2, 2.68): [k.disque(x, y, 0.2, 0.12, 0.05, CHARBON) for y in (2.64, 2.92)]; k.disque(x, 2.94, 0.2, 0.045, 0.03, FER)
    w = Piece(); w.hexa([(2.06, 2.58, 0.24), (2.82, 2.58, 0.24), (2.82, 2.86, 0.24), (2.06, 2.86, 0.24), (1.96, 2.5, 0.66), (2.92, 2.5, 0.66), (2.92, 2.92, 0.66), (1.96, 2.92, 0.66)], BOIS); k.pose(w, 0.02); [k.poutre((x, 2.88 + 0.0, 0.26), (x, 2.94, 0.66), 0.05, CHARBON) for x in (2.2, 2.68)]; k.poutre((1.94, 2.93, 0.66), (2.94, 2.93, 0.66), 0.055, FER)
    for i in range(16): a, r = h(i, 71) * TAU, h(i, 72); k.boule((2.44 + cos(a) * r * 0.38, 2.7 + sin(a) * r * 0.13, 0.7 + 0.16 * (1 - r)), 0.09, shade('#a85f3c', (h(i, 73) - 0.4) * 0.5), 0.5, i, 7, 5)
    # chevalement
    A = 1.14; H = 2.0
    for x, y, d, c in ((0.55, 1.25, -0.24, -0.25), (1.73, 1.25, 0.24, -0.25)): k.poutre((x, y, 0), (A + d, 1.7, H), 0.11, shade(BOIS, c))
    for x, d in ((0.24, -0.34), (2.04, 0.34)): k.box(x - 0.14, 2.32, 0, x + 0.14, 2.56, 0.12, PIERRE); k.poutre((x, 2.44, 0.08), (A + d, 1.9, H), 0.125, BOIS)
    F = lambda z, d: (A + d * (0.9 - 0.56 * z / H), 2.44 - 0.54 * z / H + 0.05, z); [k.poutre(F(z, -1.05), F(z, 1.05), 0.09, BOIS) for z in (0.95, 1.55)]; [k.poutre(F(0.98, d * 0.8), F(1.52, d * 0.25), 0.055, shade(BOIS, 0.1)) for d in (-1, 1)]
    k.plancher(A - 0.56, 1.6, A + 0.56, 2.0, H + 0.1, 0.12, shade(BOIS, 0.1), False); [k.poutre((A + d * 0.46, 1.8, H), (A + d * 0.46, 1.8, H + 0.8), 0.09, BOIS) for d in (-1, 1)]
    k.pan((A - 0.72, 1.98, H + 0.78), (1.44, 0, 0), (0, -0.3, 0.26), 'planche', '#7a5a3f', 3); k.pan((A + 0.72, 1.38, H + 0.78), (-1.44, 0, 0), (0, 0.3, 0.26), 'uni', '#7a5a3f', 3)
    k.poutre((1.62, 1.98, 1.42), (2.1, 1.98, 1.42), 0.05, SOMBRE)

    def vie(k, t):  # la molette tourne, le cuffat descend vide et remonte plein
        p = t; e = p / 0.4 if p < 0.4 else 1 if p < 0.5 else 1 - (p - 0.5) / 0.4 if p < 0.9 else 0; q = e * e * (3 - 2 * e); y = 1.9; z = 1.12 - q * 1.35; c = Vector((A, 1.86, H + 0.42)); M = balance(k, *c, q * 4.2, None); w = Piece(); w.m = M; n = 28
        for i in range(n): a, b = i / n * TAU, (i + 1) / n * TAU; P = lambda t, r, y: (cos(t) * r, y, sin(t) * r); w.hexa([P(a, 0.3, -0.04), P(b, 0.3, -0.04), P(b, 0.3, 0.04), P(a, 0.3, 0.04), P(a, 0.37, -0.04), P(b, 0.37, -0.04), P(b, 0.37, 0.04), P(a, 0.37, 0.04)], FER)
        k.pose(w, 0, mat='abri'); r = Piece(); r.m = M
        for i in range(3): r.tube((-0.31 * cos(i * pi / 3), 0, -0.31 * sin(i * pi / 3)), (0.31 * cos(i * pi / 3), 0, 0.31 * sin(i * pi / 3)), 0.028, 0.028, '#b98a55', 6)
        k.pose(r, 0, mat='abri'); k.disque(A, 1.95, H + 0.42, 0.08, 0.08, LAITON, mat='abri'); g = max(z, -0.14); k.corde((A, 1.92, H + 0.1), (A, 1.92, g))
        if z > 0.12:  # au jour
            u = Piece(); b = z - 0.52; u.tube((A, y, b), (A, y, z - 0.22), 0.14, 0.19, '#9a6d45', 14)
            if b > 0.1 or True: k.pose(u, 0, mat='abri'); [k.tube((A, y, b + d), (A, y, b + d + 0.035), 0.155 + d * 0.17, CHARBON, n=14, mat='abri') for d in (0.05, 0.2)]; [k.corde((A, 1.92, z), (A + s * 0.17, 1.92, z - 0.22), col=FER) for s in (-1, 1)]
            if p >= 0.5: [k.boule((A + d, y + 0.02, z - 0.2), 0.075, '#a85f3c' if d > 0.1 else HO, 0.4, i, 7, 5, 'abri') for i, d in enumerate((-0.09, 0.02, 0.11))]
        k.lanterne(2.0 + 0.02 * sin(t * TAU * 3), 1.99, 1.41, 1.1); k.lampe(2.0, 2.15, 1.25, 1.2 + 0.2 * sin(t * TAU * 5))
    return vie


@bat('loge_chasse', 3, 2, 1.8, n=16, d=2.6)
def loge_chasse(k):
    M = '#5f7044'; k.rondins(0.2, 2.8, 1.62, 0, 1.0, bouts=False); k.toit(-0.05, 3.05, 0.05, 1.8, 0.94, 1.85, 'planche', M, 4)
    X = 1.25; k.rondins(X - 0.58, X + 0.58, 1.8, 0, 1.12, seed=4); k.planches(X - 0.6, X + 0.6, 1.8, 1.1, 1.9, SOMBRE, True, 6, 0.17, 0.12, coupe=lambda x: 1.1 + max(0, 0.62 - abs(x - X)) * 1.15); pignon(k, X, 0.78, 0.7, 1.9, 1.02, 1.92, 'planche', M, 8, shade(M, 0.12), epi=False)
    for d in (-1, 1): k.poutre((X - d * 0.02, 1.95, 1.86), (X + d * 0.2, 1.95, 2.2), 0.1, shade(M, 0.12))
    k.porte(X, 1.82, 0, 0.5, 0.82, '#6d4128')
    for d in (-1, 1):  # grands bois de cerf
        P = [(0.05, 1.42), (0.42, 1.5), (0.56, 1.75), (0.5, 2.05)]; [k.tube((X + d * a[0], 1.98, a[1]), (X + d * b[0], 1.98, b[1]), 0.042, OS, 0.034) for a, b in zip(P, P[1:])]
        for a, b in (((0.28, 1.47), (0.24, 1.78)), ((0.5, 1.62), (0.76, 1.8)), ((0.54, 1.85), (0.32, 2.03))): k.tube((X + d * a[0], 1.98, a[1]), (X + d * b[0], 1.98, b[1]), 0.034, OS, 0.012)
    k.facade([(X - 0.12, 1.46), (X + 0.12, 1.46), (X + 0.1, 1.3), (X + 0.05, 1.12), (X - 0.05, 1.12), (X - 0.1, 1.3)], 2.0, 0.08, OS, 0.03); [k.box(X + d * 0.05 - 0.02, 1.99, 1.34, X + d * 0.05 + 0.02, 2.012, 1.4, INK, 0, 'abri') for d in (-1, 1)]
    for x in (2.1, 2.88): k.poutre((x, 1.9, 0), (x, 1.9, 1.02), 0.08, BOIS)
    for z in (0.12, 0.96): k.poutre((2.02, 1.9, z), (2.96, 1.9, z), 0.07, BOIS)
    k.poutre((0.02, 1.88, 0.86), (0.6, 1.88, 0.86), 0.05, SOMBRE); k.poutre((0.06, 1.88, 0), (0.06, 1.88, 0.9), 0.07, SOMBRE)

    def vie(k, t):  # la peau tendue respire, le gibier se balance
        def f(u, v): r = 1 - 0.34 * sin(u * pi) ** 2 * abs(v - 0.5) * 2 - 0; s = 1 - 0.34 * sin(v * pi) ** 2; return (2.49 + (u - 0.5) * 0.66 * s, 1.93 + 0.06 * sin(t * TAU) * sin(u * pi) * sin(v * pi), 0.54 - (v - 0.5) * 0.76 * r)
        p = Piece(); p.drap(f, 14, 14, lambda u, v: shade('#c08d5a', 0.26) if (u - 0.5) ** 2 * 6 + (v - 0.5) ** 2 * 3 < 0.25 else '#c08d5a'); k.pose(p, 0, doux=True, mat='abri')
        for a, b in ((2.18, 0.9), (2.8, 0.9), (2.18, 0.18), (2.8, 0.18)): k.corde((a, 1.93, b), (2.12 if a < 2.5 else 2.86, 1.93, b + (0.05 if b > 0.5 else -0.05)), r=0.013)
        for x, g in ((0.2, 0), (0.46, 1.3)):
            q = Piece(); q.m = balance(k, x, 1.92, 0.86, 0.13 * sin(t * TAU + g), None); q.tube((0, 0, -0.1), (0, 0, 0), 0.012, 0.012, CORDE, 5)
            if g: q.boule((0, 0, -0.27), (0.08, 0.05, 0.16), '#a4532f', 10, 7); q.boule((0, 0.01, -0.45), (0.045, 0.035, 0.06), '#2f6a55', 8, 6); q.tube((0, 0, -0.06), (0.07, 0, 0.0), 0.02, 0.03, '#8a5a30', 6)
            else: q.boule((0, 0, -0.27), (0.085, 0.05, 0.2), '#a98459', 10, 7); q.boule((0, 0.01, -0.49), (0.06, 0.045, 0.07), '#b8936a', 8, 6); [q.tube((s * 0.03, 0.01, -0.53), (s * 0.06, 0.01, -0.67), 0.022, 0.014, '#8a6844', 6) for s in (-1, 1)]
            k.pose(q, 0, doux=True, mat='abri')
    return vie


@bat('hutte_pecheur', 3, 2, 1.6, n=16, d=2.4)
def hutte_pecheur(k):
    R, B = '#a39f78', '#6f8b99'; k.plancher(0.05, 1.3, 1.86, 1.92, 0.14, 0.07, '#a08a6a', False, 2); [k.tube((x, 1.88, 0), (x, 1.88, 0.2), 0.05, SOMBRE) for x in (0.12, 0.92, 1.74)]
    k.planches(0.18, 1.74, 1.55, 0.12, 1.22, B, False, 1, 0.15, 1.2); [k.poutre((x, 1.55, 0.12), (x, 1.55, 1.08), 0.09, '#d9d2bd') for x in (0.2, 1.72)]; k.porte(0.62, 1.56, 0.12, 0.44, 0.72, '#8a5a3a'); k.fenetre(1.28, 1.55, 0.66, 0.27)
    k.toit(-0.02, 1.96, 0.05, 1.7, 1.2, 2.05, 'chaume', R, 6); poisson(k, 0.98, 1.64, 1.5, 0.27, '#d9b36a', None)
    for x in (2.08, 2.88): k.poutre((x, 1.2, 0), (x, 1.2, 1.5), 0.08, BOIS)
    k.poutre((1.98, 1.2, 1.42), (2.98, 1.2, 1.42), 0.06, BOIS); k.poutre((2.06, 1.2, 0.82), (2.9, 1.2, 0.82), 0.05, SOMBRE)
    # barque échouée
    p, n = Piece(), 14; f = lambda u: (sin(u * pi) ** 0.6 if 0 < u < 1 else 0); X = lambda u: 1.4 + 1.58 * u; rim = lambda u: 0.34 + 0.16 * abs(2 * u - 1) ** 2.2
    for i in range(n):
        a, b = i / n, (i + 1) / n
        for s in (-1, 1):
            c = lambda u, r, z: (X(u) if r else X(0.08 + 0.84 * u), 1.72 + s * r * f(u), z); p.poly([c(a, 0.12, 0.02), c(b, 0.12, 0.02), c(b, 0.23, rim(b)), c(a, 0.23, rim(a))], '#a4623c' if s > 0 else '#7a4a30'); p.poly([c(a, 0.1, 0.05), c(b, 0.1, 0.05), c(b, 0.2, rim(b) - 0.01), c(a, 0.2, rim(a) - 0.01)], '#6d4530')
        p.poly([(X(a), 1.72 - 0.12 * f(a), 0.05), (X(b), 1.72 - 0.12 * f(b), 0.05), (X(b), 1.72 + 0.12 * f(b), 0.05), (X(a), 1.72 + 0.12 * f(a), 0.05)], '#4a3226')
    k.pose(p, 0); q = Piece()
    for i in range(n):
        for s in (-1, 1): q.tube((X(i / n), 1.72 + s * 0.23 * f(i / n), rim(i / n)), (X((i + 1) / n), 1.72 + s * 0.23 * f((i + 1) / n), rim((i + 1) / n)), 0.026, 0.026, LIN, 6)
    k.pose(q, 0); [k.box(x, 1.53, 0.26, x + 0.12, 1.91, 0.3, '#b98a55') for x in (1.88, 2.4)]; k.poutre((1.75, 1.86, 0.5), (2.75, 1.7, 0.4), 0.045, '#d0aa70'); k.box(1.5, 1.82, 0.44, 1.78, 1.9, 0.58, '#d0aa70', 0.03)

    def vie(k, t):  # poissons et filet au vent
        for i in range(4): x = 2.2 + i * 0.187; poisson(k, 0, 0, -0.28 - (i % 2) * 0.03, 0.19, '#c98f6a' if i % 2 else '#a9bcc4', balance(k, x, 1.27, 1.4, 0.13 * sin(t * TAU + i * 0.9), None))
        g = lambda u, v: (2.12 + 0.72 * u + 0.03 * v * sin(t * TAU + v * 2), 1.25 + 0.06 * v * sin(t * TAU - v * 3 + u * 2), 0.8 - v * (0.5 + 0.08 * abs(sin(u * 2 * pi)))); p = Piece(); n = 7
        for i in range(n):
            for j in range(5):
                a, b, c, d = [Vector(g(u / n, v / 5)) for u, v in ((i, j), (i + 1, j + 1), (i + 1, j), (i, j + 1))]; p.tube(a, b, 0.012, 0.012, CORDE, 4); p.tube(c, d, 0.012, 0.012, CORDE, 4)
        k.pose(p, 0, mat='abri', cerne=False); [k.boule((2.16 + i * 0.16, 1.28, 0.81), 0.045, LIN if i % 2 else GARANCE, mat='abri') for i in range(5)]
    return vie


def poisson(k, x, y, z, l, col, M):
    """Poisson : à plat sur une enseigne, ou pendu par la queue si une matrice est donnée."""
    p = Piece(); P = lambda a, b, e: (x + a * l, y + e, z + b * l) if M is None else (x + b * l, e, z - a * l)
    c = [(-0.95, 0), (-0.5, 0.36), (0, 0.5), (0.6, 0.38), (1.08, 0), (0.6, -0.38), (0, -0.5), (-0.5, -0.36)]
    if M is not None: p.m = M; p.tube((0, 0, 0), (0, 0, z + l), 0.012, 0.012, CORDE, 5)
    p.prisme([P(a, b, 0) for a, b in c], (0, 0.045, 0), col); p.prisme([P(*q, 0) for q in ((-0.8, 0), (-1.2, 0.44), (-1.08, 0), (-1.2, -0.44))], (0, 0.045, 0), shade(col, -0.2)); p.prisme([P(*q, 0.045) for q in ((0.62, 0.16), (0.74, 0.16), (0.74, 0.04), (0.62, 0.04))], (0, 0.008, 0), INK); p.prisme([P(*q, 0.045) for q in ((-0.5, 0.12), (0.4, 0.16), (0.4, 0.06), (-0.5, 0.04))], (0, 0.006, 0), shade(col, 0.45)); k.pose(p, 0, mat='abri')


@bat('grange', 4, 3, 2.6, n=16, d=3.0)
def grange(k):
    R = '#8d4a34'; k.planches(0.15, 3.85, 2.8, 0, 1.25, R, True, 2, 0.22); [k.poutre((x, 2.8, 0), (x, 2.8, 1.25), 0.11, shade(R, -0.3)) for x in (0.18, 3.82)]; k.toit(-0.06, 4.06, 0.05, 2.95, 1.2, 2.45, 'planche', '#8f6a48', 3)
    k.planches(1.3, 2.7, 2.86, 1.05, 2.2, R, True, 5, 0.2, 0.1, coupe=lambda x: 1.05 + max(0, 0.75 - abs(x - 2)) * 1.25 + 0.2); pignon(k, 2, 0.92, 0.9, 2.98, 1.3, 2.4, 'planche', '#8f6a48', 7, '#ecdfc0'); k.box(1.76, 2.7, 1.36, 2.24, 2.885, 1.78, '#2a1c1e', mat='abri'); [k.tube((1.78 + i * 0.11, 2.9, 1.38), (1.76 + i * 0.115, 2.94, 1.5 + h(i) * 0.08), 0.045, '#d9b24a') for i in range(5)]
    for d in (-1, 1):  # grands vantaux croisillonnés
        a, b = sorted((2, 2 + d * 0.62)); k.planches(a + 0.01, b, 2.93, 0, 1.06, shade(R, 0.16), True, 5 + d, 0.155, 0.05); c = '#ecdfc0'
        for z in (0.05, 0.53, 1.02): k.poutre((a + 0.02, 2.93, z), (b - 0.01, 2.93, z), 0.05, c)
        k.poutre((a + 0.03, 2.93, 0.08), (b - 0.03, 2.93, 0.5), 0.045, c); k.poutre((b - 0.03, 2.93, 0.56), (a + 0.03, 2.93, 1.0), 0.045, c)
    k.poutre((2, 2.6, 2.02), (2, 3.05, 2.02), 0.09, CHENE)
    for x, z in ((3.05, 0), (3.5, 0), (3.28, 0.34)): p = Piece(); p.box(x - 0.21, 2.86, z, x + 0.21, 3.02, z + 0.33, '#d3b05a'); k.pose(p, 0.04); [k.box(x + e - 0.015, 2.88, z + 0.03, x + e + 0.015, 3.027, z + 0.335, '#8f6f30', 0) for e in (-0.1, 0.1)]
    k.fenetre(0.65, 2.79, 0.72, 0.28); k.tonneau(0.35, 2.95, 0, 0.17, 0.38); k.poutre((0.95, 3.0, 0), (1.05, 2.86, 0.85), 0.04, '#b98a55'); [k.tube((1.05 + d, 2.87, 0.84), (1.06 + d * 1.3, 2.86, 1.05), 0.012, FER) for d in (-0.06, 0, 0.06)]
    k.tube((2, 1.2, 2.4), (2, 1.2, 2.95), 0.02, CHARBON)

    def vie(k, t):  # la botte pendue au palan, le coq de la girouette
        M = balance(k, 2, 3.02, 1.98, 0.12 * sin(t * TAU), None); p = Piece(); p.m = M; p.tube((0, 0, -0.34), (0, 0, 0), 0.015, 0.015, CORDE, 5); k.pose(p, 0, mat='abri'); q = Piece(); q.m = M; q.box(-0.19, -0.07, -0.62, 0.19, 0.07, -0.34, '#dcb85c'); k.pose(q, 0.03, mat='abri'); r = Piece(); r.m = M; [r.box(e - 0.015, -0.075, -0.625, e + 0.015, 0.078, -0.335, '#8f6f30') for e in (-0.09, 0.09)]; k.pose(r, 0, mat='abri')
        a = 0.55 * sin(t * TAU) + 0.2 * sin(2 * t * TAU); c = cos(a); X = lambda x, z: (2 + x * c, 1.2 + x * sin(a) * 0.4, 2.95 + z); k.prisme([X(*q) for q in ((-0.28, 0.24), (-0.2, 0.05), (0.02, 0.0), (0.14, 0.08), (0.18, 0.22), (0.27, 0.22), (0.18, 0.32), (0.1, 0.3), (0.04, 0.14), (-0.1, 0.14), (-0.16, 0.3))], (0, 0.03, 0), LAITON, 0, mat='abri')
    return vie


def poule(k, x, y, a, s, col, z=0.0):
    """Poule de profil ; `a` : inclinaison du cou, 0 debout, 1 bec au sol."""
    k.boule((x, y, z + 0.17), (0.13, 0.07, 0.1), col, mat='abri'); k.tube((x - s * 0.08, y, z + 0.2), (x - s * 0.2, y, z + 0.3), 0.05, shade(col, -0.15), 0.02, mat='abri'); b = Vector((x + s * (0.1 + 0.08 * a), y, z + 0.33 - 0.23 * a)); k.tube((x + s * 0.07, y, z + 0.2), tuple(b), 0.055, col, 0.04, mat='abri'); k.boule(tuple(b), 0.055, col, mat='abri'); k.boule((b.x, y + 0.01, b.z + 0.055), 0.03, GARANCE, mat='abri'); k.tube((b.x + s * 0.04, y, b.z), (b.x + s * 0.1, y, b.z - 0.02 - 0.03 * a), 0.02, '#e0a03a', 0.004, mat='abri'); k.boule((b.x + s * 0.02, y + 0.03, b.z + 0.01), 0.011, INK, mat='abri')
    for d in (-0.03, 0.04): k.tube((x + d, y, z), (x + d, y, z + 0.1), 0.011, '#d9903a', mat='abri')


@bat('poulailler', 2, 2, 1.4, n=16, d=2.4)
def poulailler(k):
    [k.poutre((x, 1.35, 0), (x, 1.35, 0.35), 0.1, CHENE) for x in (0.24, 1.32)]; k.planches(0.14, 1.42, 1.4, 0.3, 0.95, '#a37a50', True, 2, 0.16, 0.9); k.toit(0.0, 1.56, 0.1, 1.56, 0.9, 1.65, 'chaume', CHAUME, 3); k.facade(k.arc(0.55, 0.34, 0.34, 0.44), 1.42, 0.05, '#2a1c19', mat='abri'); k.fenetre(1.08, 1.4, 0.64, 0.2)
    p = Piece(); p.hexa([(0.42, 1.4, 0.3), (0.7, 1.4, 0.3), (0.7, 1.85, 0.0), (0.42, 1.85, 0.0), (0.42, 1.42, 0.35), (0.7, 1.42, 0.35), (0.7, 1.9, 0.03), (0.42, 1.9, 0.03)], '#94693f'); k.pose(p, 0); [k.poutre((0.42, 1.48 + i * 0.1, 0.32 - i * 0.07), (0.7, 1.48 + i * 0.1, 0.32 - i * 0.07), 0.03, SOMBRE) for i in range(4)]
    for i in range(6): x = 1.52 + (i % 6) * 0.085; k.poutre((x, 1.2, 0), (x, 1.2, 0.5), 0.05, '#b98a55')
    [k.poutre((1.48, 1.22, z), (2.0, 1.22, z), 0.045, '#c79a62') for z in (0.18, 0.4)]; k.tube((1.68, 1.5, 0.02), (1.68, 1.5, 0.1), 0.2, '#d3b05a', 0.22, 14); [k.boule((1.62 + i * 0.07, 1.52, 0.13), 0.045, '#f4ead2') for i in range(3)]
    for i in range(12): k.boule((0.9 + h(i) * 0.9, 1.75 + h(i, 1) * 0.2, 0.01), 0.018, '#e6c96a', n=6, m=4, cerne=False)

    def vie(k, t):  # deux poules picorent, une troisième regarde dehors
        S = lambda t: max(0, sin((t % 1) * TAU)) ** 0.6 * (0.8 + 0.2 * abs(cos(t * TAU * 3))); poule(k, 1.05, 1.88, S(t), 1, '#efe6d2'); poule(k, 1.7, 1.93, S(t + 0.45), -1, '#b8693a'); q = 0.04 * sin(t * TAU); k.boule((0.55 + q, 1.43, 0.52), (0.1, 0.05, 0.1), '#efe6d2', mat='abri'); k.boule((0.57 + q, 1.46, 0.64), 0.055, '#efe6d2', mat='abri'); k.boule((0.57 + q, 1.47, 0.7), 0.03, GARANCE, mat='abri'); k.tube((0.61 + q, 1.47, 0.64), (0.67 + q, 1.47, 0.62), 0.018, '#e0a03a', 0.004, mat='abri')
    return vie


@bat('maconnerie', 3, 2, 1.8, n=24, d=4.0)
def maconnerie(k):
    P = '#c4b89f'; k.pierres(0.15, 1.75, 1.75, 0, 1.05, PIERRE, 2); k.toit(-0.02, 1.92, 0.05, 1.92, 1.0, 2.0, 'ardoise', ARDOISE, 3); k.porte(0.55, 1.76, 0, 0.46, 0.8); k.fenetre(1.28, 1.75, 0.6, 0.28)
    k.bloc(1.95, 2.4, 1.6, 1.95, 0, 0.28, P, 1); k.bloc(2.42, 2.9, 1.62, 1.96, 0, 0.28, P, 2); k.bloc(2.0, 2.38, 0.95, 1.25, 0, 0.3, P, 3); X = 2.45
    for x in (1.95, 2.94): k.poutre((x, 1.55, 0), (X, 1.4, 1.95), 0.085, BOIS)
    k.poutre((X, 0.7, 0), (X, 1.38, 1.9), 0.08, shade(BOIS, -0.2)); k.poutre((2.18, 1.5, 0.95), (2.72, 1.5, 0.95), 0.07, BOIS); k.poutre((0.95, 1.95, 0.02), (0.88, 1.84, 0.55), 0.04, '#b98a55'); k.box(0.76, 1.82, 0.5, 1.0, 1.9, 0.62, FER); k.tas(1.55, 1.93, 0.22, 0.07, 0.16, '#d2c7ae', 9, 3, 0.06)

    def vie(k, t):  # la chèvre hisse un bloc puis le repose sur le tas
        u = 0.5 - 0.5 * cos(t * TAU); z = 0.34 + u * 0.75; x = X + 0.05 * sin(t * TAU * 2) * u; p = Piece(); p.m = balance(k, X, 1.52, 1.84, u * 7, None); p.tube((0, -0.03, 0), (0, 0.04, 0), 0.09, 0.09, CHENE, 14); p.box(-0.075, 0.04, -0.012, 0.075, 0.05, 0.012, LAITON); k.pose(p, 0, mat='abri'); k.corde((X + 0.03, 1.55, 1.8), (x, 1.62, z + 0.36)); [k.corde((x, 1.62, z + 0.36), (x + d * 0.17, 1.66, z + 0.2)) for d in (-1, 1)]; k.box(x - 0.18, 1.52, z, x + 0.18, 1.76, z + 0.22, shade(P, 0.08), 0.03, 'abri')
    return vie


@bat('marche', 3, 2, 1.6, n=16, d=2.4)
def marche(k):
    [k.poutre((x, y, 0), (x, y, z), 0.085, CHENE) for x in (0.14, 2.86) for y, z in ((0.7, 1.75), (1.72, 1.4))]; k.table(0.12, 1.15, 2.88, 1.85, 0.48); k.box(0.16, 1.8, 0.1, 2.84, 1.84, 0.4, '#8a5533')
    for i in range(6):
        x = 0.22 + i * 0.36; k.caisse(x, 1.74, 0.48, 0.33, 0.34, 0.14, '#b98a55', i); c = ['#b8443a', '#d9a03e', '#6c8a44', '#c98a4a', '#8a4a6a', '#e6d8b8'][i]
        for j in range(8): k.boule((x + 0.06 + (j % 4) * 0.07, 1.5 + (j // 4) * 0.13, 0.66), 0.05, shade(c, (h(i, j) - 0.4) * 0.3), n=8, m=6, mat='abri')
    k.sac(2.62, 1.98, 0, 0.17); k.tonneau(0.32, 1.97, 0, 0.16, 0.36); k.poutre((2.62, 1.6, 0.48), (2.62, 1.6, 0.98), 0.045, LAITON, mat='abri')

    def vie(k, t):  # l'auvent ondule, la balance oscille
        n = 9; w = 3.12 / n
        def f(u, v): x = -0.06 + 3.12 * u; o = 0.035 * sin(t * TAU + u * 9) * v; q = v * 1.18; return (x, 0.62 + min(q, 1) * 1.2 + 0.02 * sin(t * TAU + u * 9) * v, 1.92 - min(q, 1) * 0.42 + o - max(0, q - 1) * (1.15 + 0.5 * abs(sin(u * n * pi))) )
        for i in range(n): p = Piece(); p.drap(lambda u, v, i=i: f((i + u) / n, v), 4, 12, '#ecdfc0' if i % 2 else GARANCE); k.pose(p, 0, doux=True)
        a = 0.2 * sin(t * TAU); c = Vector((2.62, 1.66, 0.96)); d = Vector((cos(a), 0, sin(a))) * 0.17; k.poutre(tuple(c - d), tuple(c + d), 0.03, LAITON, mat='abri')
        for s in (-1, 1): e = c + d * s; k.corde(tuple(e), (e.x, e.y, e.z - 0.2), r=0.008); k.tube((e.x, e.y + 0.02, e.z - 0.22), (e.x, e.y + 0.02, e.z - 0.2), 0.04, LAITON, 0.08, mat='abri')
    return vie


@bat('doleances', 3, 2, 1.8, n=16, d=2.0)
def doleances(k):
    k.planches(0.15, 1.75, 1.75, 0, 1.08, '#a07a4c', True, 2); [k.poutre((x, 1.75, 0), (x, 1.75, 1.08), 0.1, CHENE) for x in (0.18, 1.72)]; k.toit(-0.02, 1.92, 0.05, 1.92, 1.02, 2.0, 'planche', '#6d4b6a', 3); k.porte(0.55, 1.76, 0, 0.48, 0.82); k.fenetre(1.3, 1.75, 0.62, 0.28); X, Y = 2.42, 1.8
    [k.poutre((X + d * 0.46, Y, 0), (X + d * 0.46, Y, 1.32), 0.1, CHENE) for d in (-1, 1)]; k.planches(X - 0.54, X + 0.54, Y + 0.04, 0.42, 1.2, '#9a7146', False, 3, 0.2, 0.08); k.pan((X - 0.68, Y + 0.16, 1.2), (1.36, 0, 0), (0, -0.2, 0.24), 'tuile', '#8c4a30', 2); k.pan((X + 0.68, Y - 0.24, 1.2), (-1.36, 0, 0), (0, 0.2, 0.24), 'uni', '#8c4a30', 2)
    k.poutre((1.0, 1.75, 1.0), (1.0, 1.98, 1.0), 0.05, CHENE); k.tonneau(0.12, 1.93, 0, 0.13, 0.3); k.poutre((2.0, 1.96, 0), (2.0, 1.96, 0.36), 0.05, CHENE); k.box(1.86, 1.86, 0.34, 2.14, 1.99, 0.39, '#b0834f')

    def vie(k, t):  # les feuillets battent au vent, la clochette tinte
        for i, (x, z, w, l, c) in enumerate(((-0.42, 1.12, 0.26, 0.3, '#f0e2bc'), (-0.1, 1.1, 0.24, 0.25, '#e2cd9a'), (0.2, 1.13, 0.26, 0.33, '#f4e9cc'), (-0.34, 0.76, 0.3, 0.24, '#e2cd9a'), (0.04, 0.78, 0.28, 0.28, '#f0e2bc'))):
            g = i * 1.7; f = lambda u, v: (X + x + u * w, Y + 0.09 + v * v * (0.07 + 0.07 * sin(t * TAU + g - v * 2)), z - v * l + v * v * 0.05 * (1 + sin(t * TAU + g))); p = Piece(); p.drap(f, 4, 9, lambda u, v, c=c: '#a08a6a' if int(v * 9) in (2, 4, 6) and 0.1 < u < 0.9 else c); k.pose(p, 0, mat='abri'); k.boule((X + x + w / 2, Y + 0.11, z - 0.02), 0.022, '#c4432e', mat='abri')
        a = 0.4 * sin(t * TAU); q = Piece(); q.m = balance(k, 1.0, 1.96, 0.99, a, None); q.tube((0, 0, -0.17), (0, 0, -0.03), 0.09, 0.04, LAITON, 12); q.boule((0, 0.01, -0.19), 0.025, CHARBON, 7, 5); k.pose(q, 0, mat='abri')
    return vie


# ================================================================ défense
@bat('poste_garde', 2, 2, 1.8, n=16, d=2.0)
def poste_garde(k):
    k.plancher(0.1, 0.8, 1.9, 1.9, 0.08, col='#a37a50'); k.planches(0.16, 1.84, 0.95, 0.08, 1.3, '#7f5a3c', True, 2, 0.2, 0.08); [k.poutre((x, y, 0), (x, y, 1.42), 0.11, CHENE) for x in (0.16, 1.84) for y in (0.92, 1.84)]
    k.toit(-0.05, 2.05, 0.45, 1.98, 1.38, 2.1, 'planche', '#7a5a3f', 3); [k.poutre((0.4, 1.02, z), (1.1, 1.02, z), 0.06, CHENE) for z in (0.45, 0.95)]
    for x in (0.52, 0.74, 0.96): k.tube((x - 0.16, 1.72, 0.08), (x - 0.2, 1.62, 0.98), 0.024, '#b98a55'); k.facade([(x - 0.26, 0.96), (x - 0.14, 0.96), (x - 0.2, 1.16)], 1.66, 0.03, FER, mat='abri')
    k.caisse(1.3, 1.6, 0.08, 0.42, 0.3, 0.3); k.facade([(0.92, 0.66), (1.3, 0.66), (1.3, 0.36), (1.11, 0.12), (0.92, 0.36)], 1.86, 0.06, GARANCE, 0.02); k.disque(1.11, 1.88, 0.45, 0.085, 0.05, LAITON); k.poutre((1.84, 1.84, 1.3), (1.84, 2.02, 1.3), 0.05, CHENE); k.poutre((0.16, 1.9, 1.3), (0.16, 1.9, 2.35), 0.05, SOMBRE)

    def vie(k, t): k.fanion(0.18, 1.92, 2.32, 0.6, 0.34, t, GUEDE, lambda u, v: LAITON if (u - 0.38) ** 2 * 3 + (v - 0.5) ** 2 < 0.06 else GUEDE, amp=0.07, queue=0.6); k.lanterne(1.84 + 0.02 * sin(t * TAU), 2.0, 1.29, 1.1)
    return vie


def tour(k, col, seed, H=2.3):
    k.pierres(0.2, 1.8, 1.85, 0, H, col, seed, 0.22, 1.5); k.pierres(0.12, 1.88, 1.9, 0, 0.24, shade(col, -0.12), seed + 1, 0.24, 1.6); [k.pierres(x - 0.12, x + 0.12, 1.88, 0.24, H, shade(col, 0.1), seed + 2, 0.22, 0.4, 0.5) for x in (0.3, 1.7)]
    k.porte(1, 1.87, 0, 0.46, 0.78); k.facade(k.arc(1, 1.25, 0.2, 0.5), 1.87, 0.05, shade(col, 0.18)); k.box(0.96, 1.8, 1.3, 1.04, 1.885, 1.66, '#241a1c', 0, 'abri'); [k.box(0.3 + i * 0.35 - 0.06, 1.8, H - 0.12, 0.3 + i * 0.35 + 0.06, 1.98, H, shade(col, -0.15)) for i in range(5)]
    return H


@bat('tour_guet', 2, 2, 3.4, n=16, d=2.0, marge=(0.3, 0.95, 0.2))
def tour_guet(k):
    H = tour(k, PIERRE, 3, 1.85); k.plancher(0.02, 0.3, 1.98, 2.0, H + 0.1, 0.12, '#94693f', False)  # hourd de bois couvert
    k.planches(0.04, 1.96, 2.0, H + 0.1, H + 0.55, '#8a6040', True, 4, 0.19, 0.08); k.poutre((0, 2.0, H + 0.56), (2, 2.0, H + 0.56), 0.09, CHENE); [k.poutre((x, y, H), (x, y, H + 1.12), 0.1, CHENE) for x in (0.1, 1.9) for y in (0.4, 1.94)]; k.toit(-0.1, 2.1, 0.2, 2.1, H + 1.08, H + 1.75, 'planche', '#7a5a3f', 6)
    k.box(0.5, 1.4, H + 0.1, 0.7, 1.6, H + 0.5, '#8a5a34'); k.tube((1.9, 1.2, H + 1.4), (1.9, 1.2, H + 2.15), 0.03, SOMBRE)

    def vie(k, t): k.fanion(1.9, 1.22, H + 2.12, 0.55, 0.3, t, GARANCE, amp=0.07, queue=1); k.lanterne(1 + 0.03 * sin(t * TAU), 1.97, H + 1.06, 1.2)
    return vie


@bat('tour_baliste', 2, 2, 2.4, n=32, d=6.0)
def tour_baliste(k):
    P = '#968f86'; H = tour(k, P, 6); k.box(0.02, 0.2, H, 1.98, 2.0, H + 0.12, shade(P, 0.05), 0.02); k.plancher(0.2, 0.42, 1.8, 1.8, H + 0.14, 0.03, '#94693f', True)
    for i in range(5): k.box(0.02 + i * 0.44, 1.8, H + 0.12, 0.22 + i * 0.44, 2.0, H + 0.4, shade(P, 0.14), 0.025); k.box(0.02 + i * 0.44, 0.2, H + 0.12, 0.22 + i * 0.44, 0.36, H + 0.36, shade(P, 0.08), 0.025)
    for y in (0.75, 1.2): [k.box(x, y, H + 0.12, x + 0.18, y + 0.24, H + 0.36, shade(P, 0.12), 0.025) for x in (0.02, 1.8)]
    k.box(0.02, 1.84, H + 0.1, 1.98, 1.99, H + 0.2, shade(P, 0.1), 0.02); [k.tube((0.36 + i * 0.07, 1.6, H + 0.14), (0.36 + i * 0.07, 1.6, H + 0.6), 0.016, '#b98a55') for i in range(3)]; k.tube((1, 1.1, H + 0.12), (1, 1.1, H + 0.42), 0.13, CHENE, 0.09)

    def vie(k, t):  # la baliste balaie l'horizon
        a = 0.75 * sin(t * TAU); d, n = Vector((sin(a), cos(a), 0)), Vector((cos(a), -sin(a), 0)); c = Vector((1, 1.1, H + 0.48)); k.poutre(tuple(c - d * 0.5), tuple(c + d * 0.62), 0.13, BOIS); b = c + d * 0.42 + Vector((0, 0, 0.05)); [k.poutre(tuple(b), tuple(b + n * s * 0.6 - d * 0.22), 0.075, '#b98a55') for s in (-1, 1)]; [k.tube(tuple(b + n * s * 0.12 + Vector((0, 0, -0.06))), tuple(b + n * s * 0.12 + Vector((0, 0, 0.13))), 0.06, FER) for s in (-1, 1)]
        [k.corde(tuple(b + n * s * 0.6 - d * 0.22), tuple(c - d * 0.3 + Vector((0, 0, 0.09)))) for s in (-1, 1)]; k.tube(tuple(c - d * 0.3 + Vector((0, 0, 0.1))), tuple(c + d * 0.74 + Vector((0, 0, 0.1))), 0.022, '#dcb884'); k.tube(tuple(c + d * 0.72 + Vector((0, 0, 0.1))), tuple(c + d * 0.9 + Vector((0, 0, 0.1))), 0.05, FER, 0.004)
    return vie


# ================================================================ survie et décor
def feu(k, x, y, z, hh, t, w):
    k.flamme(x, y, z, hh, t, 0, l=hh * 0.27, puissance=w); k.flamme(x - hh * 0.22, y + 0.02, z, hh * 0.56, t, 1, l=hh * 0.15); k.flamme(x + hh * 0.24, y + 0.02, z, hh * 0.5, t, 2, l=hh * 0.14)
    for i in range(3): u = (t + i / 3) % 1; k.boule((x + 0.14 * sin(i * 2.3 + u * 4), y, z + hh * 0.7 + u * 0.55), 0.024 * (1 - u) + 0.006, '#ffc05a', mat='feu', cerne=False)


@bat('feu_camp', 1, 1, 0.9, n=16, d=1.0)
def feu_camp(k):
    k.tube((0.5, 0.64, 0), (0.5, 0.64, 0.02), 0.34, '#3a2a26', n=18)
    for i in range(10): a = i / 10 * TAU; k.boule((0.5 + cos(a) * 0.37, 0.64 + sin(a) * 0.23, 0.05), 0.1, shade('#a59b88', (h(i, 3) - 0.5) * 0.3), 0.4, i, 8, 6)
    for a, b in (((0.26, 0.74, 0.03), (0.66, 0.6, 0.2)), ((0.74, 0.74, 0.03), (0.36, 0.6, 0.2)), ((0.5, 0.82, 0.03), (0.5, 0.58, 0.22))): k.tube(a, b, 0.055, SOMBRE, bout='#dcb884')
    return lambda k, t: feu(k, 0.5, 0.72, 0.08, 0.66, t, 7)


@bat('foyer_pierre', 1, 1, 0.95, n=16, d=1.0)
def foyer_pierre(k):
    n = 12; k.tube((0.5, 0.62, 0), (0.5, 0.62, 0.12), 0.36, '#2e211f', n=18, mat='abri')
    for j in range(2):
        for i in range(n):
            a, b = (i + j / 2) / n * TAU + 0.03, (i + 1 + j / 2) / n * TAU - 0.03; P = lambda t, r, z: (0.5 + cos(t) * r, 0.62 + sin(t) * r * 0.72, z); p = Piece(); r0, r1, z0, z1 = 0.32, 0.45, j * 0.15 + 0.005, (j + 1) * 0.15 - 0.005; p.hexa([P(a, r0, z0), P(b, r0, z0), P(b, r1, z0), P(a, r1, z0), P(a, r0, z1), P(b, r0, z1), P(b, r1, z1), P(a, r1, z1)], shade(PIERRE, (h(i, j) - 0.5) * 0.3)); k.pose(p, 0.02)
    for a, b in (((0.32, 0.66, 0.12), (0.64, 0.6, 0.32)), ((0.68, 0.66, 0.12), (0.38, 0.6, 0.32))): k.tube(a, b, 0.055, SOMBRE, bout='#dcb884')
    [k.poutre((0.5 + d * 0.42, 0.62, 0.25), (0.5 + d * 0.42, 0.62, 0.62), 0.05, FER) for d in (-1, 1)]
    return lambda k, t: feu(k, 0.5, 0.68, 0.2, 0.7, t, 8)


@bat('collecteur_pluie', 1, 1, 0.95, n=16, d=1.8)
def collecteur_pluie(k):
    [k.poutre((x, y, 0), (x, y, z), 0.06, CHENE) for x in (0.1, 0.9) for y, z in ((0.35, 1.12), (0.85, 0.95))]; p = Piece(); f = lambda u, v: (0.06 + 0.88 * u, 0.3 + 0.6 * v, 1.12 - 0.17 * v - 0.24 * sin(u * pi) ** 1.3 * sin(v * pi) ** 0.8); p.drap(f, 12, 9, '#d8c79c'); k.pose(p, 0, doux=True); k.tonneau(0.5, 0.72, 0, 0.26, 0.5, eau='#4f86a0')

    def vie(k, t):  # une goutte tombe, l'eau se ride
        u = min(1, t * 2.2); k.boule((0.5, 0.78, 0.8 - 0.3 * u * u), (0.02, 0.012, 0.035), '#a8d8ea', mat='abri') if t < 0.45 else None; w = max(0, (t - 0.4) / 0.6); p = Piece(); n = 20; r = 0.03 + 0.17 * w; e = 0.018 * (1 - w) + 0.001
        for i in range(n): a, b = i / n * TAU, (i + 1) / n * TAU; P = lambda t, q: (0.5 + cos(t) * q, 0.72 + sin(t) * q * PLAT, 0.482); p.poly([P(a, r), P(a, r + e), P(b, r + e), P(b, r)], '#cfe9f2')
        if t > 0.4: k.pose(p, 0, mat='feu')
    return vie


@bat('puits', 2, 2, 1.3, n=24, d=4.0)
def puits(k):
    n = 18; Y = 1.25
    for j in range(3):
        p = Piece()
        for i in range(n): a, b = (i + j / 2) / n * TAU + 0.02, (i + 1 + j / 2) / n * TAU - 0.02; P = lambda t, r, z: (1 + cos(t) * r, Y + sin(t) * r * 0.72, z); r0, r1, z0, z1 = 0.6, 0.8 + h(i, j) * 0.02, j * 0.18 + 0.006, (j + 1) * 0.18 - 0.006; p.hexa([P(a, r0, z0), P(b, r0, z0), P(b, r1, z0), P(a, r1, z0), P(a, r0, z1), P(b, r0, z1), P(b, r1, z1), P(a, r1, z1)], shade(PIERRE, (h(i, j, 4) - 0.5) * 0.3 + (0.12 if j == 2 else 0)))
        k.pose(p, 0.02)
    p = Piece(); p.poly([(1 + cos(-i / 24 * TAU) * 0.62, Y + sin(-i / 24 * TAU) * 0.62 * 0.72, 0.36) for i in range(24)], '#24384a'); k.pose(p, 0, mat='abri')
    [k.poutre((1 + d * 0.72, Y, 0.4), (1 + d * 0.72, Y, 1.5), 0.11, BOIS) for d in (-1, 1)]; k.pan((0.1, Y + 0.42, 1.42), (1.8, 0, 0), (0, -0.42, 0.42), 'tuile', TUILE, 2); k.pan((1.9, Y - 0.42, 1.42), (-1.8, 0, 0), (0, 0.42, 0.42), 'uni', TUILE, 2); k.tube((0.08, Y, 1.86), (1.92, Y, 1.86), 0.06, shade(TUILE, 0.1)); k.tonneau(1.78, 1.9, 0, 0.14, 0.26, eau='#4f86a0')

    def vie(k, t):  # le seau descend et remonte, le treuil tourne
        u = 0.5 - 0.5 * cos(t * TAU); a = u * 11; k.tube((0.3, Y + 0.02, 1.18), (1.72, Y + 0.02, 1.18), 0.055, '#94693f'); [k.tube((0.92 + i * 0.05, Y + 0.02, 1.18), (0.95 + i * 0.05, Y + 0.02, 1.18), 0.068, CORDE) for i in range(4)]; k.poutre((1.86, Y + 0.02, 1.18), (1.86, Y + 0.02 , 1.18 + 0.17 * cos(a) + 0.001), 0.04, FER); k.boule((1.88, Y + 0.05, 1.18 + 0.17 * cos(a)), 0.045, '#b98a55', mat='abri'); z = 0.98 - 0.42 * u; k.corde((1, Y + 0.06, 1.14), (1, Y + 0.06, z)); k.tube((1, Y + 0.05, z - 0.26), (1, Y + 0.05, z - 0.06), 0.1, '#8d633c', 0.13, 14); k.tube((1, Y + 0.05, z - 0.15), (1, Y + 0.05, z - 0.12), 0.125, CHARBON, n=14); [k.corde((1 + d * 0.12, Y + 0.05, z - 0.07), (1, Y + 0.06, z + 0.02), r=0.012, col=FER) for d in (-1, 1)]
    return vie


def coffre(k, w, ouvert):
    g = w > 1.5; a = 0.08 if g else 0.13; x0, x1, y0, y1 = a, w - a, 0.5, 0.88; H = 0.42 if g else 0.34; C, mt = '#8a5a34', FER if g else LAITON; k.planches(x0, x1, y1, 0, H, C, False, 3, H / 3, y1 - y0); F = lambda s: (x0 + 0.17 * (x1 - x0), x0 + 0.83 * (x1 - x0)) if not g else (x0 + 0.12 * (x1 - x0), x0 + 0.5 * (x1 - x0), x0 + 0.88 * (x1 - x0)); n, r = 8, (y1 - y0) / 2 + 0.02
    arc = [((y0 + y1) / 2 - cos(i / n * pi) * r, H + 0.02 + sin(i / n * pi) * r * 0.85) for i in range(n + 1)]
    if ouvert: k.box(x0 + 0.03, y0 + 0.02, H - 0.02, x1 - 0.03, y1 - 0.05, H + 0.01, '#241816', 0, 'abri'); arc = [(y0 - 0.02 + (z - H) * 0.35 * -1, H + (y - y0 + 0.02)) for y, z in arc]; [k.boule((x0 + 0.12 + i * 0.11, y0 + 0.2 + 0.05 * (i % 2), H + 0.01), 0.05, LAITON if i % 3 else '#b8443a', mat='abri') for i in range(int((x1 - x0 - 0.2) / 0.11))]
    p = Piece(); p.prisme([(x0 - 0.02, y, z) for y, z in arc], (x1 - x0 + 0.04, 0, 0), '#a06d40'); k.pose(p, 0.012)
    for f in F(0): q = Piece(); m = Vector((sum(y for y, _ in arc) / len(arc), sum(z for _, z in arc) / len(arc))); q.prisme([(f - 0.035, m.x + (y - m.x) * 1.07, m.y + (z - m.y) * 1.08) for y, z in arc], (0.07, 0, 0), mt); k.pose(q, 0); k.box(f - 0.035, y1 - 0.02, 0, f + 0.035, y1 + 0.03, H, mt, 0.006)
    k.box(w / 2 - 0.07, y1, H - 0.1, w / 2 + 0.07, y1 + 0.05, H + 0.06, mt, 0.012)


bat('coffre', 1, 1, 0.5, neige=False)(lambda k: coffre(k, 1, False))
bat('coffre_ouvert', 1, 1, 0.6, neige=False)(lambda k: coffre(k, 1, True))
bat('grand_coffre', 2, 1, 0.5, neige=False)(lambda k: coffre(k, 2, False))
bat('grand_coffre_ouvert', 2, 1, 0.6, neige=False)(lambda k: coffre(k, 2, True))


@bat('lit', 1, 2, 0.8, neige=False)
def lit(k):
    k.box(0.1, 0.25, 0.08, 0.9, 1.88, 0.24, BOIS); [k.poutre((x, y, 0), (x, y, z), 0.09, CHENE) for x in (0.1, 0.9) for y, z in ((0.22, 0.78), (1.88, 0.42))]; k.planches(0.1, 0.9, 0.24, 0.24, 0.72, '#7a5232', True, 2, 0.2, 0.06); k.box(0.1, 1.86, 0.1, 0.9, 1.92, 0.36, '#7a5232'); k.box(0.12, 0.28, 0.22, 0.88, 1.84, 0.36, '#efe6d0', 0.05); k.boule((0.5, 0.48, 0.4), (0.28, 0.14, 0.09), '#fff8e6')
    p = Piece(); f = lambda u, v: (0.08 + 0.84 * u, 0.8 + 1.04 * v, 0.44 + 0.02 * sin(u * 9 + v * 4) * sin(v * 7) - 0.12 * (abs(u - 0.5) * 2) ** 8); p.drap(f, 14, 14, lambda u, v: '#e2b04a' if v < 0.1 else shade(GARANCE, 0.14) if int(u * 14) % 5 == 2 else GARANCE); k.pose(p, 0, doux=True)


@bat('torche_plantee', 1, 1, 1.4, n=16, d=1.0)
def torche_plantee(k):
    k.tube((0.5, 0.88, 0), (0.5, 0.88, 1.0), 0.05, CHENE, 0.042); k.tube((0.5, 0.88, 0.48), (0.5, 0.88, 0.54), 0.065, CORDE); k.tube((0.5, 0.88, 0.96), (0.5, 0.88, 1.18), 0.075, CHARBON, 0.13); [k.boule((0.5 + d, 0.9, 0.02), 0.06, PIERRE, 0.4, i, 7, 5) for i, d in enumerate((-0.1, 0.02, 0.12))]
    return lambda k, t: feu(k, 0.5, 0.9, 1.12, 0.46, t, 4)


@bat('brasero', 1, 1, 1.1, n=16, d=1.0)
def brasero(k):
    f = '#6a7078'; [k.poutre((0.5 + a * 0.36, 0.7 + b, 0), (0.5 + a * 0.24, 0.7 + b * 0.5, 0.4), 0.06, f) for a, b in ((-1, 0.12), (1, 0.12), (0, -0.2))]; k.poutre((0.2, 0.8, 0.14), (0.8, 0.8, 0.14), 0.04, f); k.tube((0.5, 0.7, 0.32), (0.5, 0.7, 0.56), 0.22, f, 0.42, 20); k.tube((0.5, 0.7, 0.55), (0.5, 0.7, 0.61), 0.44, shade(f, 0.15), n=20); k.tube((0.5, 0.7, 0.6), (0.5, 0.7, 0.615), 0.37, '#2a1a18', n=20, mat='abri')
    for i in range(12): a, r = h(i) * TAU, 0.3 * math.sqrt(h(i, 1)); k.boule((0.5 + cos(a) * r, 0.7 + sin(a) * r * 0.55, 0.63), 0.075, ('#e0602a', CHARBON, '#4a3a3c')[i % 3], 0.4, i, 7, 5, 'feu' if i % 3 == 0 else 'abri')
    [k.box(0.5 + d - 0.03, 0.89 - abs(d) * 0.25, 0.42, 0.5 + d + 0.03, 0.92 - abs(d) * 0.25, 0.52, '#f0a03a', 0, 'feu') for d in (-0.16, 0, 0.16)]
    return lambda k, t: feu(k, 0.5, 0.76, 0.6, 0.78, t, 9)


@bat('table', 2, 1, 0.7, neige=False)
def table(k):
    k.table(0.08, 0.36, 1.92, 0.94, 0.42, '#a87a4a'); k.tube((0.55, 0.65, 0.42), (0.55, 0.65, 0.5), 0.1, '#c79a62', 0.15, 16); [k.boule((0.55 + d, 0.65, 0.54), 0.06, c, mat='abri') for d, c in ((-0.05, '#b8443a'), (0.05, '#d9a03e'))]; k.tonneau(1.5, 0.66, 0.42, 0.065, 0.14, '#8d633c'); k.tube((1.1, 0.6, 0.42), (1.1, 0.6, 0.6), 0.035, '#f1e6c8'); k.boule((1.1, 0.62, 0.64), 0.03, '#ffd66a', mat='feu'); k.box(1.18, 0.74, 0.42, 1.36, 0.86, 0.44, '#f0e2bc')


@bat('chaise', 1, 1, 0.7, neige=False)
def chaise(k):
    [k.poutre((x, y, 0), (x, y, z), 0.075, CHENE) for x in (0.29, 0.71) for y, z in ((0.5, 0.86), (0.84, 0.32))]; k.plancher(0.25, 0.48, 0.75, 0.88, 0.36, 0.06, '#a87a4a', False, 2, 0.17); [k.box(0.27, 0.48, z, 0.73, 0.53, z + 0.13, BOIS) for z in (0.5, 0.7)]


@bat('banniere', 1, 1, 1.6)
def banniere(k):
    k.tube((0.5, 0.86, 0), (0.5, 0.86, 2.0), 0.045, BOIS); k.boule((0.5, 0.86, 2.04), 0.075, LAITON); k.poutre((0.13, 0.88, 1.8), (0.87, 0.88, 1.8), 0.06, BOIS); [k.boule((0.13 + d * 0.74, 0.88, 1.8), 0.045, LAITON) for d in (0, 1)]; [k.boule((0.5 + d, 0.9, 0.03), 0.09, PIERRE, 0.4, i, 8, 6) for i, d in enumerate((-0.14, 0.0, 0.15))]
