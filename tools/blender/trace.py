"""Du rendu Blender au sprite : valeurs aplaties, cerne d'encre, neige et images mobiles à part."""
import numpy as np
import OpenEXR
from scipy import ndimage as nd
from kit import INK, MOBILE, NU, rgb

ENCRE = np.array(rgb(INK), np.float32)


def lire(f):
    """Couches d'un rendu : couleur, albédo, émission, numéro, profondeur, normale."""
    c = {n: v for p in OpenEXR.File(f, separate_channels=True).parts for n, v in p.channels.items()}
    t = lambda n, k: np.stack([c[f'ViewLayer.{n}.{q}'].pixels for q in k], -1).astype(np.float32)
    return dict(c=t('Combined', 'RGB'), a=t('Combined', 'A')[..., 0], d=t('Diffuse Color', 'RGB'), e=t('Emission', 'RGB'), n=t('Normal', 'XYZ'),
                i=np.rint(t('Object Index', 'X')[..., 0]).astype(np.int32), z=t('Depth', 'Z')[..., 0])


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def paliers(L):
    """Lumière ramenée vers quatre valeurs, sans marche dure : l'aplat du jeu, avec du volume."""
    v = np.array([0.30, 0.55, 0.80, 1.02, 1.14])
    x = np.clip(L, 0.2, 1.14)
    i = np.clip(np.searchsorted(v, x) - 1, 0, 3)
    a, b = v[i], v[i + 1]
    t = np.clip((x - a) / (b - a), 0, 1)
    s = t * t * (3 - 2 * t)
    s = s * s * (3 - 2 * s)
    return 0.45 * x + 0.55 * (a + (b - a) * s)


def rond(r):
    k = int(np.ceil(r))
    y, x = np.mgrid[-k:k + 1, -k:k + 1]
    return x * x + y * y <= r * r


def tracer(p, px):
    """Image RVBA (droite, non prémultipliée) à la taille du rendu, et numéros élargis au cerne. `px` : pixels par tuile."""
    i, a = p['i'], p['a']
    plein = i > 0
    alb = np.maximum(p['d'], 1e-3)
    lum = lambda q: q @ np.array([0.3, 0.55, 0.15], np.float32)
    em = lum(p['e']) > 0.02
    L = lum(p['c']) / np.maximum(lum(alb), 1e-3)
    teinte = p['c'] / np.maximum(lum(p['c'])[..., None], 1e-4) * lum(alb)[..., None] / alb  # couleur de la lumière
    teinte = np.clip(teinte, 0.6, 1.5) ** 0.7
    Q = paliers(L * 0.87)
    som = np.clip((0.95 - Q) / 0.7, 0, 1)[..., None]  # l'ombre tire vers le brun-violet
    col = srgb(alb * teinte * (Q ** 1.25)[..., None])
    col = col * (1 - 0.16 * som) + np.array([0.23, 0.14, 0.24], np.float32) * 0.16 * som
    col = np.where(em[..., None], srgb(p['e']), col)
    # cernes : silhouette, limites entre pièces, arêtes vives d'une même pièce
    z = np.where(plein, p['z'], 1e3)
    vois = [(0, 1), (1, 0)]
    fort, fin = np.zeros_like(plein), np.zeros_like(plein)
    for dy, dx in vois:
        lisse = np.zeros_like(plein); lisse[(-1, slice(None)) if dy else (slice(None), -1)] = True  # pas de voisin au bord
        j, zz = np.roll(i, (-dy, -dx), (0, 1)), np.roll(z, (-dy, -dx), (0, 1))
        n = np.roll(p['n'], (-dy, -dx), (0, 1))
        bord = (i > 0) != (j > 0)
        saut = (i != j) & ~bord & (np.abs(z - zz) > 0.10)
        cont = (i != j) & ~bord & ~saut & ~(em & np.roll(em, (-dy, -dx), (0, 1)))
        lisse |= (i >= NU) | (j >= NU)
        bord, saut, cont = bord & ~lisse, saut & ~lisse, cont & ~lisse
        fort |= bord | saut
        fin |= cont | ((i == j) & plein & ~lisse & (np.abs(z - zz) > 0.13))
    G = nd.binary_dilation(fort, rond(px * 0.0165))
    F = nd.binary_dilation(fin, rond(px * 0.0085))
    trait = np.maximum(G.astype(np.float32), F * 0.82)
    A = np.where(plein, 1.0, np.clip(a, 0, 1) * 0.62).astype(np.float32)
    col = np.where(plein[..., None], col, np.array([32, 20, 30], np.float32) / 255)
    col = col * (1 - trait[..., None]) + ENCRE * trait[..., None]
    A = np.maximum(A, trait)
    k = nd.maximum_filter(np.where(i % NU >= MOBILE, 1, 0), footprint=rond(px * 0.022)) > 0
    jour = np.where(plein, L, 1 - np.clip(a, 0, 1)).astype(np.float32)  # lumière brute, pour les ombres qui bougent
    return np.dstack([col, A]).astype(np.float32), k, jour


def reduire(im, k=2):
    """Moyenne par blocs, en prémultiplié ; rend du RVBA prémultiplié."""
    q = im.copy()
    q[..., :3] *= q[..., 3:]
    H, W = q.shape[0] // k, q.shape[1] // k
    return q[:H * k, :W * k].reshape(H, k, W, k, 4).mean((1, 3))


def octets(q):
    a = q[..., 3:]
    c = np.where(a > 1e-4, q[..., :3] / np.maximum(a, 1e-4), 0)
    return (np.clip(np.dstack([c, a]), 0, 1) * 255 + 0.5).astype(np.uint8)


def ecart(F, mob, B, jF, jB, lueur):
    """Ce qu'une image mobile ajoute au fond : la pièce elle-même, puis son ombre (noire) et sa lueur (chaude) en voile.
    Le voile se pose aussi bien sur le fond d'hiver."""
    r = nd.gaussian_filter(jF, 1.2) / np.maximum(nd.gaussian_filter(jB, 1.2), 0.05)
    pas = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 1.3
    o, g = pas(1 - r, 0.10, 0.75) * 0.5, pas(r - 1, 0.10, 1.4) * 0.6 * (B[..., 3] > 0.9)
    out = np.zeros_like(F)
    H, W = o.shape
    y, x = np.arange(H)[:, None], np.arange(W)
    a = np.maximum(o, g) * np.clip(np.minimum(np.minimum(x, W - 1 - x), np.minimum(y, H - 1 - y)) / 12, 0, 1)  # jamais coupé net au bord de la zone
    out[..., :3] = np.where((g > o)[..., None], np.array(rgb(lueur)), np.array([32, 20, 30]) / 255) * a[..., None]
    out[..., 3] = a
    return np.where(mob[..., None], F, out)


def fondre(q, px, g, d, h):
    """L'ombre s'efface avant le bord du sprite, au lieu d'y être coupée."""
    H, W = q.shape[:2]
    x, y = np.arange(W), np.arange(H)[:, None]
    k = np.clip((W - 1 - x) / (px * d), 0, 1) * np.clip(x / (px * g), 0, 1) * np.clip(y / (px * h), 0, 1)
    q = np.where((q[..., 3] < 0.05)[..., None], 0, q)
    ombre = (q[..., 3] < 0.64) & (q[..., :3].sum(-1) < 0.4 * q[..., 3] + 0.02)
    return np.where(ombre[..., None], q * k[..., None], q)


def bleuir(c):
    """La neige n'est jamais blanc pur : elle tire vers le bleu du sol d'hiver."""
    t = np.clip((c.min(-1, keepdims=True) - 0.7) / 0.25, 0, 1)
    return c * (1 - t * np.array([0.09, 0.055, 0.02], np.float32))


def neige(H, B):
    """Voile de neige : les pixels d'hiver qui diffèrent du fond."""
    d = np.abs(H - B).max(-1) > 0.035
    d = nd.binary_dilation(nd.binary_opening(d, np.ones((2, 2))), rond(1.5))
    H = np.where(d[..., None], H, 0).astype(np.float32)
    H[..., :3] = bleuir(H[..., :3])
    return H
