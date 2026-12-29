"""Boîte à outils des bâtiments : pièces de maquette, matière, lumière, caméra.

Repère des modèles, le même que dans le jeu : x vers l'est, y vers le sud, z vers le haut, une tuile = 1 m,
origine au coin nord-ouest de l'emprise. Blender reçoit (x, -y, z).
"""
import math
import bpy
from mathutils import Vector, noise

TAU = math.tau
INK = '#2a1c19'
BOIS, SOMBRE, CHENE, PIERRE, CREPI = '#8a6040', '#5f3f2a', '#6b4730', '#a89d88', '#e0cda2'
CORDE, FER, CHARBON, LAITON = '#d8c79c', '#8b949b', '#3f3a3c', '#d9ad4e'
GARANCE, GUEDE, TUILE, CHAUME, ARDOISE, LIN, OS = '#a63a2e', '#3f5f82', '#a5553a', '#c2a158', '#5d6470', '#e6d8b8', '#e4dcc4'
VITRE = '#f2bd5c'
PLAT = 0.55  # la vue oblique étire la profondeur : les rondeurs sont écrasées d'autant du nord au sud
NU = 5000  # ajouté au numéro d'une pièce sans cerne : corde fine, vapeur, étincelle
MOBILE = 1000  # numéro d'objet à partir duquel une pièce bouge


def h(*a):
    """Hasard reproductible entre 0 et 1."""
    v = 0x9E3779B1
    for q in a:
        v = (v ^ int(math.floor(q * 131 + 0.5))) * 0x85EBCA6B & 0xFFFFFFFF
        v ^= v >> 13
        v = v * 0xC2B2AE35 & 0xFFFFFFFF
        v ^= v >> 16
    return v / 0xFFFFFFFF


def rgb(c):
    if isinstance(c, str):
        c = c.lstrip('#')
        return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return c


def shade(c, k):
    """Même règle que `shade()` du jeu : ombre brun-violet, lumière crème."""
    r = rgb(c)
    to = (43 / 255, 27 / 255, 46 / 255) if k < 0 else (1, 244 / 255, 214 / 255)
    return tuple(a + (b - a) * abs(k) for a, b in zip(r, to))


def lin(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in rgb(c))


def V(x, y, z):
    return Vector((x, y, z))


class Piece:
    """Un maillage en cours : sommets, faces et teinte par face."""

    def __init__(self):
        self.v, self.f, self.c, self.m = [], [], [], None

    def poly(self, pts, col):
        n = len(self.v)
        self.v += [tuple(self.m @ Vector(p)) if self.m else tuple(p) for p in pts]
        self.f.append(tuple(range(n, n + len(pts))))
        self.c.append(col)

    def hexa(self, a, col):
        """Boîte par ses huit coins : dessous 0-3, dessus 4-7, dans le même sens."""
        n = len(self.v)
        self.v += [tuple(self.m @ Vector(p)) if self.m else tuple(p) for p in a]
        for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            self.f.append(tuple(n + i for i in q))
            self.c.append(col)

    def box(self, x0, y0, z0, x1, y1, z1, col):
        self.hexa([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], col)

    def cadre(self, o, u, v, n, x0, y0, x1, y1, z0, z1, col):
        """Boîte dans un repère quelconque (o, u, v, n)."""
        p = lambda a, b, c: o + u * a + v * b + n * c
        self.hexa([p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], col)

    def tube(self, a, b, r0, r1, col, n=10, bout=None):
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((0, 1, 0))).normalized()
        w = d.cross(u)
        u, w = V(u.x, u.y * PLAT, u.z), V(w.x, w.y * PLAT, w.z)
        A = [a + (u * math.cos(i / n * TAU) + w * math.sin(i / n * TAU)) * r0 for i in range(n)]
        B = [b + (u * math.cos(i / n * TAU) + w * math.sin(i / n * TAU)) * r1 for i in range(n)]
        for i in range(n):
            j = (i + 1) % n
            self.poly([A[i], A[j], B[j], B[i]], col)
        self.poly(A[::-1], bout or col)
        self.poly(B, bout or col)

    def prisme(self, pts, d, col, tranche=None):
        """Polygone plan poussé le long de `d`."""
        a = [Vector(p) for p in pts]
        b = [p + Vector(d) for p in a]
        self.poly(a, col)
        self.poly(b[::-1], col)
        for i in range(len(a)):
            j = (i + 1) % len(a)
            self.poly([a[i], b[i], b[j], a[j]], tranche or col)

    def boule(self, c, r, col, n=12, m=8, dur=0, seed=0):
        """Ellipsoïde ; `dur` le cabosse en caillou."""
        rx, ry, rz = r if isinstance(r, tuple) else (r, r * PLAT, r * 0.92)

        def p(i, j):
            a, b = i / n * TAU, j / m * math.pi
            k = 1 + (h(i % n, j if 0 < j < m else 0, seed) - 0.5) * dur if 0 < j < m else 1
            return (c[0] + rx * k * math.sin(b) * math.cos(a), c[1] + ry * k * math.sin(b) * math.sin(a), c[2] + rz * k * math.cos(b))
        for j in range(m):
            for i in range(n):
                if j == 0:
                    self.poly([p(i, 0), p(i, 1), p(i + 1, 1)], col)
                elif j == m - 1:
                    self.poly([p(i, j), p(i, m), p(i + 1, j)], col)
                else:
                    self.poly([p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)], col)

    def drap(self, f, nu, nv, col):
        """Surface f(u, v) ; `col` peut être une fonction de (u, v)."""
        for j in range(nv):
            for i in range(nu):
                a, b, c, d = i / nu, (i + 1) / nu, j / nv, (j + 1) / nv
                self.poly([f(a, c), f(a, d), f(b, d), f(b, c)], col((a + b) / 2, (c + d) / 2) if callable(col) else col)


# ---------------------------------------------------------------- matières
def matieres(hiver):
    """Une matière teintée par face, une matière qui éclaire. L'hiver pose la neige sur tout ce qui regarde le ciel."""
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    for nom in ('mat', 'abri'):
        m = bpy.data.materials.new(nom)
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        N = t.nodes.new
        a = N('ShaderNodeAttribute'); a.attribute_name = 'teinte'
        d = N('ShaderNodeBsdfDiffuse'); o = N('ShaderNodeOutputMaterial')
        t.links.new(d.outputs[0], o.inputs[0])
        if hiver and nom == 'mat':
            g = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.9
            pos = g.outputs['Position']; t.links.new(pos, n.inputs['Vector']); t.links.new(g.outputs['True Normal'], s.inputs[0])
            q = N('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; t.links.new(n.outputs[0], q.inputs[0]); q.inputs[1].default_value = 0.9; t.links.new(s.outputs[2], q.inputs[2])
            r = N('ShaderNodeMath'); r.operation = 'GREATER_THAN'; t.links.new(q.outputs[0], r.inputs[0]); r.inputs[1].default_value = 1.13
            x = N('ShaderNodeMix'); x.data_type = 'RGBA'; t.links.new(r.outputs[0], x.inputs[0]); t.links.new(a.outputs[0], x.inputs[6]); x.inputs[7].default_value = (*lin('#eef2f3'), 1)
            t.links.new(x.outputs[2], d.inputs[0])
        else:
            t.links.new(a.outputs[0], d.inputs[0])
    m = bpy.data.materials.new('feu')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'teinte'
    e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(a.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0])


class Kit:
    """Scène d'un bâtiment. `fixe` puis `bouge` ajoutent des objets ; chaque pièce porte un numéro, cerné d'encre par le tracé."""

    def __init__(self):
        self.n, self.mobile, self.lampes = 0, False, []

    def vide(self, tout=True):
        for o in list(bpy.data.objects):
            if o.get('piece') and (tout or o.pass_index % NU >= MOBILE):
                me = o.data
                bpy.data.objects.remove(o)
                (bpy.data.meshes if isinstance(me, bpy.types.Mesh) else bpy.data.lights).remove(me)
        if tout:
            self.n = 0
        self.m = MOBILE

    def pose(self, p, arete=0.012, doux=False, mat='mat', cerne=True):
        """Ajoute la pièce. `doux` : facettes lissées. `mat` : 'mat', 'abri' (jamais enneigé) ou 'feu'."""
        me = bpy.data.meshes.new('p')
        me.from_pydata([(x, -y, z) for x, y, z in p.v], [], [f[::-1] for f in p.f])
        at = me.attributes.new('teinte', 'FLOAT_COLOR', 'CORNER')
        i = 0
        for f, c in zip(p.f, p.c):
            q = (*lin(c), 1)
            for _ in f:
                at.data[i].color = q
                i += 1
        me.materials.append(bpy.data.materials[mat])
        o = bpy.data.objects.new('p', me)
        bpy.context.scene.collection.objects.link(o)
        o['piece'] = 1
        if self.mobile:
            self.m += 1
            o.pass_index = self.m
        else:
            self.n += 1
            o.pass_index = self.n
        o.pass_index += 0 if cerne else NU
        if doux:
            for f in me.polygons:
                f.use_smooth = True
            me.shade_smooth() if hasattr(me, 'shade_smooth') else None
        elif arete:
            b = o.modifiers.new('b', 'BEVEL')
            b.width, b.segments, b.limit_method, b.angle_limit = arete, 1, 'ANGLE', 0.7
        return o

    def lampe(self, x, y, z, w, col='#ffb060', r=0.08):
        l = bpy.data.lights.new('l', 'POINT')
        l.energy, l.color, l.shadow_soft_size = w, lin(col), r
        o = bpy.data.objects.new('l', l)
        o.location = (x, -y, z)
        o['piece'] = 1
        o.pass_index = MOBILE if self.mobile else 0
        bpy.context.scene.collection.objects.link(o)

    # ------------------------------------------------------------ pièces simples
    def box(self, x0, y0, z0, x1, y1, z1, col, arete=0.015, mat='mat'):
        p = Piece(); p.box(x0, y0, z0, x1, y1, z1, col); return self.pose(p, arete, mat=mat)

    def tube(self, a, b, r, col, r1=None, n=10, bout=None, mat='mat'):
        p = Piece(); p.tube(a, b, r, r if r1 is None else r1, col, n, bout); return self.pose(p, 0.008, mat=mat)

    def poutre(self, a, b, e, col, mat='mat'):
        """Poutre équarrie d'épaisseur `e`."""
        a, b = Vector(a), Vector(b); d = b - a; L = d.length; d.normalize()
        u = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized(); w = d.cross(u); p = Piece()
        p.cadre(a, u, w, d, -e / 2, -e / 2, e / 2, e / 2, 0, L, col); return self.pose(p, 0.014, mat=mat)

    def boule(self, c, r, col, dur=0, seed=0, n=14, m=9, mat='mat', cerne=True):
        p = Piece(); p.boule(c, r, col, n, m, dur, seed); return self.pose(p, 0, doux=not dur, mat=mat, cerne=cerne)

    def corde(self, *pts, r=0.017, col=CORDE):
        p = Piece()
        for a, b in zip(pts, pts[1:]):
            p.tube(a, b, r * 1.25, r * 1.25, col, 6)
        return self.pose(p, 0, cerne=False)

    def prisme(self, pts, d, col, arete=0.012, tranche=None, mat='mat'):
        p = Piece(); p.prisme(pts, d, col, tranche); return self.pose(p, arete, mat=mat)

    def facade(self, pts, y, ep, col, arete=0.012, mat='mat', tranche=None):
        """Découpe plate posée sur une façade : points (x, z), devant de la pièce en `y`."""
        return self.prisme([(a, y - ep, b) for a, b in pts], (0, ep, 0), col, arete, tranche, mat)

    def disque(self, x, y, z, r, ep, col, n=20, mat='mat'):
        """Disque de face (axe nord-sud)."""
        return self.facade([(x + math.cos(i / n * TAU) * r, z + math.sin(i / n * TAU) * r) for i in range(n)], y, ep, col, mat=mat)

    # ------------------------------------------------------------ ouvrages
    def pierres(self, x0, x1, y, z0, z1, col=PIERRE, seed=1, rang=0.21, prof=0.3, larg=0.38, coupe=None, mat='mat'):
        """Mur de moellons vu du sud, devant en `y`. `coupe(x, z)` : faux là où il n'y a pas de mur."""
        p = Piece(); n = max(1, round((z1 - z0) / rang)); r = (z1 - z0) / n; g = 0.012
        if coupe is None:
            p.box(x0 + 0.02, y - prof, z0, x1 - 0.02, y - 0.03, z1 - 0.005, shade(col, -0.42))
        for j in range(n):
            x, i = x0 - (h(j, seed) * 0.5 * larg if j % 2 else 0), 0
            while x < x1 - 0.01:
                w = larg * (0.72 + 0.6 * h(i, j, seed)); a, b = max(x, x0), min(x + w, x1)
                if x1 - b < 0.1: b = x1
                if b - a > 0.05 and (coupe is None or coupe((a + b) / 2, z0 + (j + 0.5) * r)):
                    e = h(i, j, seed + 3) * 0.03
                    p.box(a + g, y - (prof if coupe else 0.12), z0 + j * r + g, b - g, y - 0.02 + e, z0 + (j + 1) * r - g, shade(col, (h(i, j, seed + 7) - 0.5) * 0.34))
                x = b if b == x1 else x + w; i += 1
        return self.pose(p, 0.02, mat=mat)

    def planches(self, x0, x1, y, z0, z1, col=BOIS, vert=True, seed=1, l=0.2, prof=0.12, mat='mat', coupe=None):
        """Bardage vu du sud."""
        p = Piece(); T = (x1 - x0) if vert else (z1 - z0); n = max(1, round(T / l)); l = T / n
        p.box(x0 + 0.01, y - prof, z0, x1 - 0.01, y - 0.035, z1, shade(col, -0.45)) if coupe is None else None
        for i in range(n):
            c, e = shade(col, (h(i, seed) - 0.5) * 0.3), h(i, seed, 4) * 0.018
            if vert:
                top = z1 if coupe is None else coupe(x0 + (i + 0.5) * l)
                if top > z0 + 0.03: p.box(x0 + i * l + 0.006, y - 0.06, z0, x0 + (i + 1) * l - 0.006, y - 0.015 + e, top, c)
            else:
                a = z0 + i * l; k = 0.018
                p.hexa([(x0, y - 0.06, a), (x1, y - 0.06, a), (x1, y + k, a + 0.006), (x0, y + k, a + 0.006), (x0, y - 0.06, a + l), (x1, y - 0.06, a + l), (x1, y - 0.012, a + l), (x0, y - 0.012, a + l)], c)
        return self.pose(p, 0.007, mat=mat)

    def plancher(self, x0, y0, x1, y1, z, ep=0.08, col='#a37a50', est=True, seed=1, l=0.2, mat='mat'):
        """Planches à plat ; `est` : dans le sens est-ouest."""
        p = Piece(); T = (y1 - y0) if est else (x1 - x0); n = max(1, round(T / l)); l = T / n
        for i in range(n):
            c, e = shade(col, (h(i, seed) - 0.5) * 0.26), h(i, seed, 2) * 0.012
            if est: p.box(x0, y0 + i * l + 0.006, z - ep, x1, y0 + (i + 1) * l - 0.006, z + e, c)
            else: p.box(x0 + i * l + 0.006, y0, z - ep, x0 + (i + 1) * l - 0.006, y1, z + e, c)
        return self.pose(p, 0.008, mat=mat)

    def rondins(self, x0, x1, y, z0, z1, col='#7f5a3c', seed=1, bouts=True, r=0.085):
        n = max(1, round((z1 - z0) / (2 * r))); r = (z1 - z0) / n / 2; p = Piece()
        for i in range(n):
            p.tube((x0 - (0.05 if bouts else 0), y - r, z0 + (2 * i + 1) * r), (x1 + (0.05 if bouts else 0), y - r, z0 + (2 * i + 1) * r), r, r, shade(col, (h(i, seed) - 0.5) * 0.24), 10)
        self.pose(p, 0)
        if bouts:
            q = Piece()
            for x in (x0 + 0.05, x1 - 0.05):
                for i in range(n):
                    z = z0 + (2 * i + 1) * r
                    q.tube((x, y - 0.1, z), (x, y + 0.05, z), r * 0.95, r * 0.95, '#a9804f', 10, '#dcb884')
                    q.tube((x, y + 0.045, z), (x, y + 0.055, z), r * 0.42, r * 0.42, '#b98f5c', 8)
            self.pose(q, 0)

    def pan(self, o, u, v, kind, col, seed=1, dessous=True, mat='mat'):
        """Pan de toit : `o` coin bas gauche de l'égout (vu de dehors), `u` le long de l'égout, `v` vers le faîte."""
        o, u, v = Vector(o), Vector(u), Vector(v); U, W = u.length, v.length; u, v = u / U, v / W; n = u.cross(v)
        n = -n if n.z < 0 else n; p = Piece(); p.cadre(o, u, v, n, 0, 0, U, W, -0.06, 0.0, shade(col, -0.45))
        if kind == 'uni':
            p.cadre(o, u, v, n, 0, 0, U, W, 0, 0.05, shade(col, -0.12)); return self.pose(p, 0, mat=mat)
        g2 = lambda t: 0.17 * t - 0.1  # plus clair vers le faîte
        if kind in ('tuile', 'ardoise'):
            r, l = (0.2, 0.24) if kind == 'tuile' else (0.19, 0.26); R = max(1, round(W / r)); r = W / R; L = max(1, round(U / l)); l = U / L; tilt = 0.045
            for j in range(R):
                for i in range(-1, L + 1):
                    a, b = max(0, (i + (j % 2) / 2) * l), min(U, (i + 1 + (j % 2) / 2) * l)
                    if b - a < 0.04: continue
                    e = h(i, j, seed + 9) * 0.012; y0, y1 = j * r - 0.035, (j + 1) * r + 0.01; c = shade(col, (h(i, j, seed) - 0.5) * 0.3 + g2((j + 0.5) / R)); P = lambda x, y, z: o + u * x + v * y + n * z; g = 0.007
                    if kind == 'tuile' and b - a > 0.15:  # bout arrondi
                        k = 0.05; xs = [(a + g, y0 + k), (a + g + k, y0), (b - g - k, y0), (b - g, y0 + k), (b - g, y1), (a + g, y1)]
                        z = lambda y: 0.02 + tilt * (y1 - y) / (y1 - y0) + e
                        p.poly([P(x, y, z(y)) for x, y in xs], c)
                        for s in range(4):
                            (xa, ya), (xb, yb) = xs[(s - 1) % 6], xs[s]; p.poly([P(xa, ya, z(ya)), P(xa, ya, 0), P(xb, yb, 0), P(xb, yb, z(yb))], shade(c, -0.15))
                    else:
                        z0, z1 = 0.02 + tilt + e, 0.02 + e
                        p.hexa([P(a + g, y0, 0), P(b - g, y0, 0), P(b - g, y1, 0), P(a + g, y1, 0), P(a + g, y0, z0), P(b - g, y0, z0), P(b - g, y1, z1), P(a + g, y1, z1)], c)
            return self.pose(p, 0, mat=mat)
        if kind == 'planche':
            L = max(1, round(U / 0.24)); l = U / L
            for i in range(L):
                c = shade(col, (h(i, seed) - 0.5) * 0.3); q = W * (0.35 + 0.3 * h(i, seed, 3)); e = h(i, seed, 5) * 0.02
                p.cadre(o, u, v, n, i * l + 0.006, -0.02 - e, (i + 1) * l - 0.006, q, 0, 0.055 + e, c); p.cadre(o, u, v, n, i * l + 0.006, q - 0.04, (i + 1) * l - 0.006, W, 0, 0.035, shade(c, -0.06))
            return self.pose(p, 0.007, mat=mat)
        # chaume : couches épaisses de brins
        R = max(2, round(W / 0.3)); r = W / R
        for j in range(R):
            m = max(3, round(U / 0.062)); l = U / m
            for i in range(m):
                q = h(i, j, seed); a = j * r - 0.05 - q * 0.09; z0 = 0.13 + h(i, j, seed + 2) * 0.03; P = lambda x, y, z: o + u * x + v * y + n * z; x0, x1 = i * l, (i + 1) * l; y1 = (j + 1) * r + 0.02
                c = shade(col, g2((j + 0.5) / R) * 1.4 + (0.03 if j % 2 else -0.05) + (h(i, j, seed + 4) - 0.5) * 0.3)
                p.hexa([P(x0, a, 0), P(x1, a, 0), P(x1, y1, 0), P(x0, y1, 0), P(x0 + 0.004, a, z0), P(x1 - 0.004, a, z0), P(x1, y1, 0.05), P(x0, y1, 0.05)], c)
        return self.pose(p, 0, mat=mat)

    def toit(self, x0, x1, yn, ys, zr, zf, kind, col, seed=1, axe=None, pignon=None, yp=None):
        """Toit à deux pans, faîte est-ouest. `zr` : rive, `zf` : faîte."""
        m = (yn + ys) / 2 if axe is None else axe
        self.pan((x1, yn, zr), (x0 - x1, 0, 0), (0, m - yn, zf - zr), 'uni', col, seed + 5)
        self.pan((x0, ys, zr), (x1 - x0, 0, 0), (0, m - ys, zf - zr), kind, col, seed)
        self.tube((x0 - 0.03, m, zf + 0.05), (x1 + 0.03, m, zf + 0.05), 0.07 if kind != 'chaume' else 0.1, shade(col, 0.1 if kind != 'chaume' else -0.12))
        for x in (x0 + 0.05, x1 - 0.05):  # planche de rive
            self.poutre((x, ys + 0.03, zr + 0.0), (x, m, zf + 0.07), 0.08, shade(SOMBRE, 0.05))

    def colombage(self, x0, x1, y, z0, z1, seed=1, soubassement=0.24):
        self.pierres(x0, x1, y + 0.03, z0, z0 + soubassement, PIERRE, seed + 4, 0.12, 0.3, 0.28)
        self.box(x0 + 0.02, y - 0.3, z0 + soubassement, x1 - 0.02, y - 0.05, z1, CREPI)
        n = max(1, round((x1 - x0) / 0.85)); s = (x1 - x0 - 0.1) / n; b = z0 + soubassement
        for i in range(n):
            a, c = x0 + 0.05 + i * s, x0 + 0.05 + (i + 1) * s
            if i % 2 == 0: self.poutre((a, y - 0.05, b + 0.04), (c, y - 0.05, z1 - 0.05), 0.065, CHENE)
        for i in range(n + 1): self.poutre((x0 + 0.05 + i * s, y - 0.03, b), (x0 + 0.05 + i * s, y - 0.03, z1), 0.095, CHENE)
        for z in (b + 0.03, z1 - 0.05): self.poutre((x0, y - 0.025, z), (x1, y - 0.025, z), 0.085, CHENE)

    def arc(self, x, z, w, hh, n=10, pointe=False):
        """Contour (x, z) d'une ouverture cintrée ou en ogive."""
        r = w / 2; k = hh - (r if not pointe else w * 0.8); pts = [(x - r, z), (x - r, z + k)]
        for i in range(1, n):
            a = math.pi * (1 - i / n)
            if pointe:
                t = i / n; s = 1 - abs(2 * t - 1); pts.append((x + (2 * t - 1) * r * math.sqrt(max(0, 1 - (1 - (1 - s)) ** 2 * 0)) if False else x + (2 * t - 1) * r, z + k + (hh - k) * (1 - abs(2 * t - 1) ** 1.7)))
            else: pts.append((x + math.cos(a) * r, z + k + math.sin(a) * r))
        return pts + [(x + r, z + k), (x + r, z)]

    def porte(self, x, y, z=0.0, w=0.48, hh=0.8, col='#7a4a2e', cadre=CHENE, pointe=False):
        """Porte de planches en retrait dans son cadre, pentures et bouton."""
        ext = self.arc(x, z, w + 0.15, hh + 0.08, pointe=pointe); self.facade(ext, y + 0.05, 0.1, cadre)
        self.facade(self.arc(x, z, w, hh, pointe=pointe), y + 0.062, 0.05, shade(col, -0.4), 0)
        n = max(3, round(w / 0.12)); p = Piece()
        for i in range(n):
            a, b = x - w / 2 + i * w / n, x - w / 2 + (i + 1) * w / n; m = abs((a + b) / 2 - x) / (w / 2); t = z + (hh - w / 2 + math.sqrt(max(0, 1 - m * m)) * w / 2 if not pointe else hh - w * 0.8 + w * 0.8 * (1 - m ** 1.7))
            p.box(a + 0.006, y + 0.03, z, b - 0.006, y + 0.075 + h(i, 3) * 0.008, t - 0.015, shade(col, (h(i, 5) - 0.5) * 0.26))
        self.pose(p, 0.006)
        for q in (0.24, 0.62): self.box(x - w / 2 + 0.02, y + 0.07, z + hh * q - 0.022, x + w * 0.22, y + 0.1, z + hh * q + 0.022, CHARBON, 0.006, 'abri')
        self.boule((x + w * 0.32, y + 0.1, z + hh * 0.43), 0.034, LAITON, mat='abri')

    def fenetre(self, x, y, z, s=0.3, hh=None, volets=None, col=VITRE):
        """Fenêtre : cadre, vitre éclairée, croisillons, appui ; `volets` : teinte des volets."""
        hh = hh or s; e = 0.05
        self.box(x - s / 2 - e, y - 0.06, z - hh / 2 - e, x + s / 2 + e, y + 0.025, z + hh / 2 + e, CHENE)
        self.box(x - s / 2, y - 0.02, z - hh / 2, x + s / 2, y + 0.03, z + hh / 2, col, 0, 'feu')
        p = Piece(); p.box(x - 0.018, y, z - hh / 2, x + 0.018, y + 0.05, z + hh / 2, CHENE); p.box(x - s / 2, y, z - 0.018, x + s / 2, y + 0.05, z + 0.018, CHENE); self.pose(p, 0, mat='abri')
        self.box(x - s / 2 - 0.09, y - 0.03, z - hh / 2 - 0.09, x + s / 2 + 0.09, y + 0.09, z - hh / 2 - 0.03, shade(CHENE, 0.12))
        if volets:
            for d in (-1, 1): a = x + d * (s / 2 + e + 0.085); self.planches(a - 0.075, a + 0.075, y + 0.04, z - hh / 2 - 0.02, z + hh / 2 + 0.02, volets, True, 3, 0.075, 0.05)

    def cheminee(self, x, y, z0, z1, s=0.34, col=PIERRE):
        self.pierres(x - s / 2, x + s / 2, y + s / 4, z0, z1, col, 7, 0.15, s / 2, 0.24); self.box(x - s / 2 - 0.05, y - s / 4 - 0.03, z1, x + s / 2 + 0.05, y + s / 4 + 0.05, z1 + 0.08, shade(col, 0.12))
        self.box(x - 0.08, y - 0.04, z1 + 0.05, x + 0.08, y + 0.05, z1 + 0.09, '#241a1a', 0, 'abri')

    def lanterne(self, x, y, z, k=1.0):
        """Lanterne de fer, accrochée en (x, y, z), pendue dessous."""
        a, b = 0.075 * k, 0.2 * k; self.corde((x, y, z), (x, y, z - 0.05), r=0.012, col=CHARBON); t = z - 0.05
        self.box(x - a, y - a, t - b, x + a, y + a, t - 0.03, '#ffd98a', 0.01, 'feu'); p = Piece(); p.hexa([(x - a - 0.03, y - a - 0.03, t - 0.05), (x + a + 0.03, y - a - 0.03, t - 0.05), (x + a + 0.03, y + a + 0.03, t - 0.05), (x - a - 0.03, y + a + 0.03, t - 0.05), (x - 0.02, y - 0.02, t + 0.02), (x + 0.02, y - 0.02, t + 0.02), (x + 0.02, y + 0.02, t + 0.02), (x - 0.02, y + 0.02, t + 0.02)], CHARBON)
        p.box(x - a - 0.015, y - a - 0.015, t - b - 0.03, x + a + 0.015, y + a + 0.015, t - b + 0.005, CHARBON); p.box(x - 0.01, y + a - 0.005, t - b, x + 0.01, y + a + 0.012, t - 0.03, CHARBON); self.pose(p, 0, mat='abri')

    # ------------------------------------------------------------ marchandises
    def caisse(self, x, y, z, l=0.42, p=0.36, hh=0.36, col='#c29a62', seed=1):
        """(x, y) : coin sud-ouest."""
        self.planches(x, x + l, y, z, z + hh, col, False, seed, hh / 3, p); self.plancher(x, y - p, x + l, y - 0.01, z + hh, 0.04, shade(col, 0.12), True, seed, p / 3); q = Piece(); c = shade(col, -0.24)
        for a in (x, x + l - 0.06): q.box(a, y - 0.03, z, a + 0.06, y + 0.035, z + hh, c)
        self.pose(q, 0.006); self.poutre((x + 0.06, y + 0.005, z + 0.05), (x + l - 0.06, y + 0.005, z + hh - 0.05), 0.045, c)

    def tonneau(self, x, y, z=0.0, r=0.2, hh=0.46, col='#96653f', eau=None):
        p = Piece(); n, m = 14, 6; f = lambda j: r * (0.82 + 0.2 * math.sin(j / m * math.pi))
        for j in range(m):
            for i in range(n):
                a, b = i / n * TAU, (i + 1) / n * TAU; P = lambda t, j: (x + math.cos(t) * f(j), y + math.sin(t) * f(j) * PLAT, z + j / m * hh); p.poly([P(a, j), P(b, j), P(b, j + 1), P(a, j + 1)], shade(col, (h(i, 5) - 0.5) * 0.3))
        p.tube((x, y, z + hh - 0.04), (x, y, z + hh - 0.03), r * 0.8, r * 0.8, eau or '#c29a62', n); self.pose(p, 0)
        for q in (0.2, 0.8):
            j = q * m; w = Piece(); w.tube((x, y, z + hh * q - 0.025), (x, y, z + hh * q + 0.025), f(j) + 0.012, f(j) + 0.012, CHARBON, n); self.pose(w, 0, mat='abri') if not eau or q < 0.5 else None

    def sac(self, x, y, z=0.0, r=0.2, col='#d3bd8e'):
        self.boule((x, y, z + r * 0.72), (r, r * 0.5, r * 0.85), col); self.tube((x, y, z + r * 1.42), (x, y, z + r * 1.85), r * 0.22, shade(col, 0.12), r * 0.42); self.tube((x, y, z + r * 1.42), (x, y, z + r * 1.5), r * 0.3, '#9a5b34')

    def bloc(self, x0, x1, y0, y1, z0, z1, col='#cbbd9d', seed=1):
        """Bloc équarri, deux entailles de taille."""
        self.box(x0 + 0.008, y0, z0, x1 - 0.008, y1, z1, shade(col, (h(seed, 8) - 0.5) * 0.18), 0.035); p = Piece()
        for i in range(3): a, b = x0 + (x1 - x0) * (0.18 + 0.6 * h(i, seed, 1)), z0 + (z1 - z0) * (0.3 + 0.45 * h(i, seed, 2)); p.cadre(V(a, y1, b), V(0.7, 0, -0.7), V(0, 1, 0), V(0.7, 0, 0.7), 0, -0.01, 0.075, 0.006, -0.01, 0.01, shade(col, -0.35))
        self.pose(p, 0)

    def tas(self, x, y, l, p, hh, col, n, seed=1, r=0.09):
        q = Piece(); q.boule((x, y, 0), (l * 0.86, p * 0.86, hh * 0.8), shade(col, -0.3), 14, 8); self.pose(q, 0, mat='abri')
        for i in range(n):
            a, k = h(i, seed) * TAU, math.sqrt(h(i, seed, 1)) * 0.95; g = r * (0.7 + 0.7 * h(i, seed, 2)); w = Piece(); w.boule((x + math.cos(a) * l * k, y + math.sin(a) * p * k, max(g * 0.4, hh * (1 - k * k) * 0.92)), g, shade(col, (h(i, seed, 3) - 0.35) * 0.5), 7, 5, 0.5, i + seed * 31); self.pose(w, 0)

    def bucher(self, x, y, n=4, L=0.7, r=0.125):
        """Pile de bûches vues en bout ; (x, y) : bord gauche, pied du devant."""
        for j in range(n):
            p = Piece()
            for i in range(n - j):
                cx, cz = x + r + i * 2 * r + j * r, r + j * r * 1.72; e = h(i, j, 4) * 0.06
                p.tube((cx, y - L, cz), (cx, y - e, cz), r * 0.97, r * 0.97, shade(SOMBRE, (h(i, j) - 0.3) * 0.3), 12, '#dcb884'); p.tube((cx, y - e, cz), (cx, y - e + 0.006, cz), r * 0.55, r * 0.55, '#c2965f', 10); p.tube((cx, y - e, cz), (cx, y - e + 0.012, cz), r * 0.34, r * 0.34, '#dcb884', 9)
            self.pose(p, 0)

    def enclume(self, x, y, z=0.0):
        self.tube((x, y, z), (x, y, z + 0.24), 0.16, BOIS, bout='#c79a62'); p = Piece(); c = '#7d868e'
        p.box(x - 0.08, y - 0.07, z + 0.24, x + 0.08, y + 0.07, z + 0.36, c); p.box(x - 0.16, y - 0.09, z + 0.36, x + 0.2, y + 0.09, z + 0.48, c); p.tube((x - 0.14, y, z + 0.42), (x - 0.34, y, z + 0.45), 0.065, 0.015, c, 8); self.pose(p, 0.012)

    def table(self, x0, y0, x1, y1, z, col='#b0834f'):
        for a in (x0 + 0.08, x1 - 0.08):
            for b in (y0 + 0.08, y1 - 0.07): self.poutre((a, b, 0), (a, b, z - 0.05), 0.09, CHENE)
        self.plancher(x0, y0, x1, y1, z, 0.09, col, True, 2, 0.17)

    # ------------------------------------------------------------ pièces mobiles ; t = phase entre 0 et 1
    def flamme(self, x, y, z, hh, t, g=0, tons=('#d9532b', '#f0a03a', '#ffe9a0'), l=None, puissance=0):
        """Flamme à trois tons emboîtés, langue qui danse ; la boucle se referme."""
        l = l or hh * 0.27; a = t * TAU + g * 2.1; k = 1 + 0.11 * math.sin(a * 2 + g) + 0.06 * math.sin(a * 3 + 1.3 * g)
        for i, c in enumerate(tons):
            q = (1, 0.68, 0.38)[i]; H, L = hh * q * k, l * (1, 0.68, 0.4)[i]; p = Piece(); m, n = 9, 10

            def f(j, s):
                u = j / m; r = L * (math.sin(min(1, u * 1.9 + 0.32) * math.pi / 2) if u < 0.36 else (1 - (u - 0.36) / 0.64) ** 0.85 * 1.0); b = (0.26 * math.sin(a + u * 4.2) + 0.12 * math.sin(2 * a + u * 7 + g)) * L * u * u * 2.1
                w = s / n * TAU; d = (0, l * 0.5, l * 0.8)[i]; return (x + b + math.cos(w) * r, y + d + math.sin(w) * r * 0.3, z + d + u * H)  # chaque ton devant le précédent, au même endroit de l'écran
            for j in range(m):
                for s in range(n): p.poly([f(j, s), f(j, s + 1), f(j + 1, s + 1), f(j + 1, s)], c)
            self.pose(p, 0, mat='feu').visible_shadow = False
        if puissance: self.lampe(x, y + 0.12, z + hh * 0.4, puissance * k, tons[1])

    def etoffe(self, x, y, z, l, hh, t, col, motif=None, bas='droit', amp=0.05, g=0.0, nu=10, nv=12):
        """Étoffe pendue par le haut, qui ondule face au sud."""
        def f(u, v):
            q = v * v; b = {'droit': 0, 'pointe': (0.5 - abs(u - 0.5)) * 0.35 - 0.0, 'fourche': abs(u - 0.5) * 0.36}[bas]
            return (x - l / 2 + u * l + math.sin(t * TAU - v * 2.4 + g) * amp * q, y + (math.sin(t * TAU - v * 4 - u * 3 + g) * amp * 1.5 + math.sin(2 * t * TAU - v * 5 + u * 5 + g) * amp * 0.5) * v, z - v * (hh + b))
        p = Piece(); p.drap(f, nu, nv, motif or col); return self.pose(p, 0, doux=True, mat='abri')

    def fanion(self, x, y, z, l, hh, t, col, motif=None, g=0.0, queue=0.35, amp=0.09, nu=16, nv=6):
        """Drapeau tenu par le côté, tiré vers l'est par le vent."""
        def f(u, v):
            a = t * TAU - u * 5.2 + g; s = 1 - queue * u; q = v - 0.5
            return (x + u * l, y + math.sin(a) * amp * 1.6 * u, z - hh / 2 - q * hh * s + math.sin(a + 0.6) * amp * u - 0.1 * u * u)
        p = Piece(); p.drap(f, nu, nv, motif or col); return self.pose(p, 0, doux=True, mat='abri')


def scene():
    """Scène vide, soleil haut à gauche, ciel doux, sol qui ne retient que l'ombre."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='cycles')
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = 24
    s.cycles.use_adaptive_sampling = False
    s.cycles.use_denoising = True
    s.cycles.seed = 7
    s.cycles.max_bounces = 3
    s.cycles.diffuse_bounces = 2
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.film_transparent = True
    s.render.use_persistent_data = False
    s.render.use_compositing = False
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    s.render.image_settings.color_depth = '16'
    v = s.view_layers[0]
    v.use_pass_diffuse_color = v.use_pass_object_index = v.use_pass_normal = v.use_pass_z = v.use_pass_emit = True
    w = bpy.data.worlds.new('ciel')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.80, 0.86, 1.0, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.62
    l = bpy.data.lights.new('soleil', 'SUN')
    l.energy, l.angle, l.color = 3.3, 0.1, (1, 0.94, 0.82)
    o = bpy.data.objects.new('soleil', l)
    # vient de l'ouest-sud-ouest, haut : l'ombre portée reste courte et part vers l'est
    o.rotation_euler = Vector((0.34, 0.62, -1.0)).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(o)
    me = bpy.data.meshes.new('sol')
    me.from_pydata([(-20, 20, 0), (-20, -20, 0), (20, -20, 0), (20, 20, 0)], [], [(0, 1, 2, 3)])
    g = bpy.data.objects.new('sol', me)
    g.is_shadow_catcher = True
    s.collection.objects.link(g)
    c = bpy.data.cameras.new('cam')
    c.type, c.sensor_fit = 'ORTHO', 'HORIZONTAL'
    c.clip_end = 100
    k = bpy.data.objects.new('cam', c)
    s.collection.objects.link(k)
    s.camera = k
    return s


def cadrer(s, x0, y0, x1, y1, px):
    """Vue oblique du jeu : écran = (x, y - z). Caméra à 45 degrés, pixels étirés de racine de 2 en hauteur."""
    W, H = round((x1 - x0) * px), round((y1 - y0) * px)
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100
    s.render.pixel_aspect_x, s.render.pixel_aspect_y = math.sqrt(2), 1
    k = s.camera
    k.data.ortho_scale = x1 - x0
    k.rotation_euler = (math.pi / 4, 0, 0)
    c, m = (x0 + x1) / 2, (y0 + y1) / 2
    d = Vector((0, 1, -1)).normalized()
    k.location = Vector((c, -m, 0)) - d * 40
    return W, H
