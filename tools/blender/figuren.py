"""Figuren für die Schneeballschlacht 3D: Anton, Emil, Grinch und Flocke.

Aufruf (Blender als Python-Modul, kein Blender-Fenster nötig):

    python3.13 tools/blender/figuren.py              # schreibt models/*.glb
    python3.13 tools/blender/figuren.py grinch       # nur eine Figur neu bauen

Vorschau: tests/schnee3d-scene.html?view=intro (bzw. lineup, closeup) im Browser.

Bauweise
- Jede Figur besteht aus wenigen benannten Teilen (Koerper, Kopf, ArmL, ArmR, BeinL/BeinR
  bzw. FussL/FussR, …). Jedes Teil ist EIN Mesh mit Vertex-Farben (= 1 Draw-Call in three.js).
  Der Ursprung eines Teils ist sein Drehpunkt (Schulter, Hüfte, Hals), so kann
  spiele/schnee3d-scene.js die Teile ohne Skelett bewegen.
- Gesichter sind keine Texturen, sondern dünne „Aufkleber“-Flächen (Decals), die auf
  Kopf- oder Augen-Ellipsoide gelegt werden: Augen mit Glanzpunkt, Lachen, Bäckchen.
- Koordinaten werden wie in three.js geschrieben (x rechts, y oben, z zur Kamera) und beim
  Bauen nach Blender gedreht; der glTF-Export (+Y oben) dreht sie wieder zurück.
  Größen in Metern wie die bisherigen Code-Figuren, Ursprung an den Füßen, Blick nach +z.
"""
import math
import os
import sys

import bpy  # noqa: I001  (bpy zuerst, sonst fehlen bmesh/mathutils)
import bmesh
from mathutils import Euler, Matrix, Vector, noise

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'models')

# three.js (y oben, z vorn) → Blender (z oben, -y vorn)
TO_BLENDER = Matrix.Rotation(math.radians(90), 4, 'X')
POLE_Y = Matrix.Rotation(math.radians(-90), 4, 'X')   # Kugelpole von z auf y legen


def lin(h):
    """sRGB-Hex → lineares RGBA (glTF-Vertexfarben sind linear)."""
    def ch(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (ch((h >> 16) & 255), ch((h >> 8) & 255), ch(h & 255), 1.0)


PAL = {
    'red': 0xc8202a, 'redDark': 0x9e1620, 'green': 0x1f5a2c, 'greenDark': 0x174621, 'lightGreen': 0x56a82e,
    'gold': 0xd4a640, 'white': 0xf8f9ff, 'snow': 0xf4f8ff,
    'skin': 0xf8bf96, 'skinDark': 0xe89a72, 'nose': 0xf3a982, 'blush': 0xf59a92,
    'hair': 0xf6cd52, 'hairDark': 0xdcaa36, 'brow': 0xc99232,
    'iris': 0x5b8fc4, 'irisDark': 0x34618f, 'pupil': 0x1b1b2a, 'lash': 0x4a3020,
    'mouth': 0x7a1d2a, 'tongue': 0xf07c8a, 'teeth': 0xfffdf4,
    'jeans': 0x34508c, 'boot': 0x7a4826, 'bootDark': 0x4e2d16, 'blue': 0x2f6fc8, 'blueDark': 0x24589f,
    'moss': 0x8a9c2c, 'mossLight': 0xa9b83e, 'mossDark': 0x66771f, 'mossDeep': 0x33400f,
    'hood': 0x3f4a3d, 'hoodDark': 0x2b332a, 'yellow': 0xf7e46a, 'grinchIris': 0x8fbf2a,
    'bear': 0xf4f3ee, 'bearShade': 0xdcd6c8, 'ink': 0x1b1b24, 'pink': 0xf4a6b4,
}


def col(name_or_hex):
    return lin(PAL[name_or_hex] if isinstance(name_or_hex, str) else name_or_hex)


# ---------------------------------------------------------------- Teile ----
class Part:
    """Ein benanntes Teil: sammelt Stücke in einem bmesh, Ursprung = Drehpunkt."""

    def __init__(self, name, pivot=(0, 0, 0), parent=None):
        self.name, self.pivot, self.parent = name, Vector(pivot), parent
        self.bm = bmesh.new()
        self.c = self.bm.loops.layers.float_color.new('Color')
        self.empties = []          # (Name, Position in Welt-Koordinaten)

    def paint(self, faces, color, ref=None):
        """Flächen einfärben, glatt schattieren und (bei ref) nach außen drehen."""
        color = col(color) if not callable(color) else color
        for f in faces:
            if ref is not None:
                r = ref(f) if callable(ref) else ref
                if f.normal.dot(f.calc_center_median() - r) < 0:
                    f.normal_flip()
            c = color(f.calc_center_median()) if callable(color) else color
            c = col(c) if isinstance(c, (int, str)) else c
            for loop in f.loops:
                loop[self.c] = c
            f.smooth = True
        return faces

    def empty(self, name, pos):
        self.empties.append((name, Vector(pos)))


def mat(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    return Matrix.LocRotScale(Vector(loc), Euler(rot, 'XYZ').to_quaternion(), Vector(scale))


def faces_of(verts):
    fs = set()
    for v in verts:
        fs.update(v.link_faces)
    return list(fs)


def sphere(p, loc, radii, color, rot=(0, 0, 0), seg=32, keep=None, lumpy=0.0, seed=0.0):
    """Ellipsoid (Pole oben/unten). keep(local_unit_xyz) → False löscht Ecken (z. B. Mützen-Kuppel)."""
    M = mat(loc, rot, radii)
    r = bmesh.ops.create_uvsphere(p.bm, u_segments=seg, v_segments=max(8, seg // 2), radius=1, matrix=M @ POLE_Y)
    verts = r['verts']
    if keep:
        Mi = M.inverted()
        gone = [v for v in verts if not keep(Mi @ v.co)]
        bmesh.ops.delete(p.bm, geom=gone, context='VERTS')
        verts = [v for v in verts if v.is_valid]
    if lumpy:
        for v in verts:
            d = (v.co - Vector(loc))
            v.co += d.normalized() * noise.noise(d * 9 + Vector((seed, seed, seed))) * lumpy
    p.paint(faces_of(verts), color)
    return M


def surface(M, yaw, pitch, lift=0.0):
    """Punkt und Normale auf dem Ellipsoid M (Einheitskugel → Welt) in Richtung yaw/pitch (Bogenmaß, 0/0 = vorn)."""
    d = Vector((math.sin(yaw) * math.cos(pitch), math.sin(pitch), math.cos(yaw) * math.cos(pitch)))
    pnt = M @ d
    n = (M.to_3x3().inverted().transposed() @ d).normalized()
    return pnt + n * lift, n


def grid(p, rows, color, closed_u=False, ref=None, closed_v=False):
    """rows: Liste von Punkt-Reihen (gleich lang) → Viereck-Netz."""
    bm = p.bm
    vs = [[bm.verts.new(pt) for pt in row] for row in rows]
    if closed_v:
        vs.append(vs[0])
    faces = []
    n = len(rows[0])
    for i in range(len(vs) - 1):
        for j in range(n if closed_u else n - 1):
            a, b = vs[i][j], vs[i][(j + 1) % n]
            c, d = vs[i + 1][(j + 1) % n], vs[i + 1][j]
            faces.append(bm.faces.new((a, b, c, d)))
    p.paint(faces, color, ref)
    return faces


def tube(p, pts, radii, color, closed=False, seg=12, flat=1.0, up=(0, 1, 0), cap=True):
    """Schlauch entlang einer Punktliste, Radius je Punkt (Arme, Ränder, Brauen, Zipfel, Finger)."""
    pts = [Vector(x) for x in pts]
    if not hasattr(radii, '__len__'):
        radii = [radii] * len(pts)
    n = len(pts)
    upv = Vector(up)
    rows = []
    for i, c in enumerate(pts):
        if closed:
            t = pts[(i + 1) % n] - pts[i - 1]
        else:
            t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        t.normalize()
        side = t.cross(upv)
        if side.length < 1e-4:
            side = t.cross(Vector((1, 0, 0)))
        side.normalize()
        nrm = side.cross(t).normalized()
        r = radii[i]
        rows.append([c + (side * math.cos(a) * r + nrm * math.sin(a) * r * flat)
                     for a in (k / seg * 2 * math.pi for k in range(seg))])
    ring = grid(p, rows, color, closed_u=True, closed_v=closed)
    if not closed and cap:
        for i, idx in ((0, 0), (n - 1, -1)):
            if radii[i] < 1e-4:
                continue
            vs = [p.bm.verts.new(x) for x in rows[idx]]
            f = p.bm.faces.new(vs if idx else vs[::-1])
            p.paint([f], color)
    # Außen = weg von der Mittellinie
    for f in ring:
        cm = f.calc_center_median()
        k = min(range(n), key=lambda i: (pts[i] - cm).length_squared)
        if f.normal.dot(cm - pts[k]) < 0:
            f.normal_flip()
    return ring


def decal(p, M, yaw0, pitch0, outline, color, lift=0.002, bulge=0.0, rings=None, center=(0.0, 0.0)):
    """Flacher Aufkleber auf dem Ellipsoid M. outline: Umriss als (u, v) in Bogenmaß um (yaw0, pitch0),
    sternförmig um center. bulge wölbt die Mitte etwas vor (Augen)."""
    cu, cv = center
    rings = rings or (3 if bulge else 1)
    rows = []
    for k in range(1, rings + 1):
        t = k / rings
        rows.append([surface(M, yaw0 + cu + (u - cu) * t, pitch0 + cv + (v - cv) * t,
                             lift + bulge * (1 - t * t))[0] for (u, v) in outline])
    bm = p.bm
    mid = bm.verts.new(surface(M, yaw0 + cu, pitch0 + cv, lift + bulge)[0])
    first = [bm.verts.new(x) for x in rows[0]]
    n = len(outline)
    faces = [bm.faces.new((mid, first[j], first[(j + 1) % n])) for j in range(n)]
    prev = first
    for row in rows[1:]:
        cur = [bm.verts.new(x) for x in row]
        for j in range(n):
            faces.append(bm.faces.new((prev[j], cur[j], cur[(j + 1) % n], prev[(j + 1) % n])))
        prev = cur
    centre = M.to_translation()
    p.paint(faces, color, ref=centre)
    return faces


def ellipse(a, b, n=28, rot=0.0):
    out = []
    for i in range(n):
        t = i / n * 2 * math.pi
        x, y = math.cos(t) * a, math.sin(t) * b
        out.append((x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot)))
    return out


def offset(shape, du, dv):
    return [(u + du, v + dv) for (u, v) in shape]


def stroke(p, M, pts, width, color, lift=0.003, taper=0.4, steps=3):
    """Pinselstrich (Brauen, Lidstrich, Mundwinkel) entlang (u, v)-Punkten auf dem Ellipsoid M."""
    n = len(pts)
    rows = []
    for k in range(steps + 1):
        s = -1 + 2 * k / steps
        row = []
        for i, (u, v) in enumerate(pts):
            a = pts[max(i - 1, 0)]
            b = pts[min(i + 1, n - 1)]
            tu, tv = b[0] - a[0], b[1] - a[1]
            ln = math.hypot(tu, tv) or 1
            nu, nv = -tv / ln, tu / ln
            t = i / (n - 1)
            w = width * (taper + (1 - taper) * math.sin(math.pi * t) ** 0.6) / 2
            row.append(surface(M, u + nu * w * s, v + nv * w * s, lift)[0])
        rows.append(row)
    return grid(p, rows, color, ref=M.to_translation())


def bezier(p0, p1, p2, n=10):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in (i / (n - 1) for i in range(n))]


def eye(p, head, yaw, pitch, size, sink=0.35, iris=None, look=(0.0, -0.05), rot_z=0.0, sclera='white',
        pupil=0.34, iris_r=0.66, highlights=True):
    """Großes Comic-Auge: Augapfel (leicht vorgewölbt) + Iris + Pupille + zwei Glanzpunkte.
    Gibt die Matrix des Augapfels zurück (für Lider)."""
    sx, sy, sz = size
    base, n = surface(head, yaw, pitch)
    loc = base - n * sz * sink
    rot = (-pitch * 0.8, yaw * 0.9, rot_z)
    M = sphere(p, loc, (sx, sy, sz), sclera, rot=rot, seg=28)
    lu, lv = look
    if iris:
        decal(p, M, lu, lv, ellipse(iris_r, iris_r * 1.08, 30), iris[0], lift=0.0012, bulge=0.002)
        decal(p, M, lu, lv + 0.04, ellipse(iris_r * 0.74, iris_r * 0.78, 30), iris[1], lift=0.0024, bulge=0.002)
    decal(p, M, lu, lv, ellipse(pupil, pupil * 1.1, 24), 'pupil', lift=0.0036, bulge=0.002)
    if highlights:
        decal(p, M, lu - iris_r * 0.32, lv + iris_r * 0.4, ellipse(0.2, 0.24, 18), 'white', lift=0.0050, bulge=0.002)
        decal(p, M, lu + iris_r * 0.36, lv - iris_r * 0.38, ellipse(0.09, 0.09, 14), 'white', lift=0.0050, bulge=0.002)
    return M


# -------------------------------------------------------------- Export ----
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = bpy.data.materials.new('Figur')
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.85
    return m


def build(parts, material):
    objs = {}
    for p in parts:
        bm = p.bm
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
        bmesh.ops.translate(bm, verts=bm.verts, vec=-p.pivot)
        bmesh.ops.transform(bm, matrix=TO_BLENDER, verts=bm.verts)
        me = bpy.data.meshes.new(p.name)
        bm.to_mesh(me)
        bm.free()
        me.color_attributes.active_color_name = 'Color'
        me.color_attributes.render_color_index = 0
        me.materials.append(material)
        ob = bpy.data.objects.new(p.name, me)
        bpy.context.scene.collection.objects.link(ob)
        par = objs.get(p.parent) if p.parent else None
        rel = p.pivot - (next(q.pivot for q in parts if q.name == p.parent) if par else Vector())
        ob.location = TO_BLENDER @ rel
        if par:
            ob.parent = par
        objs[p.name] = ob
        for name, pos in p.empties:
            e = bpy.data.objects.new(name, None)
            bpy.context.scene.collection.objects.link(e)
            e.empty_display_size = 0.05
            e.location = TO_BLENDER @ (pos - p.pivot)
            e.parent = ob
    return objs


def export(name):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_texcoords=False, export_normals=True, export_tangents=False,
                              export_materials='EXPORT', export_yup=True, export_apply=False,
                              export_cameras=False, export_lights=False, export_extras=False)
    print(f'{name}.glb: {os.path.getsize(path) // 1024} KB')
    return path


# ------------------------------------------------------------ Kinder ----
def kid(who):
    hat, hatDark = ('red', 'redDark') if who == 'anton' else ('blue', 'blueDark')
    material = reset()
    H = (0, 1.34, 0.0)
    HR = (0.335, 0.315, 0.305)
    parts = []

    # Körper: Pulli mit Weihnachtsband, Kragen, Bund
    body = Part('Koerper')
    torso = sphere(body, (0, 0.76, 0), (0.25, 0.3, 0.215), 'green', seg=40)
    band_v = 0.12
    zig = lambda u, s: band_v + s * (0.17 + 0.035 * abs(((u * 12 / math.pi) % 2) - 1))
    us = [(-math.pi + i / 96 * 2 * math.pi) for i in range(97)]
    grid(body, [[surface(torso, u, zig(u, -1), 0.003)[0] for u in us],
                [surface(torso, u, band_v, 0.003)[0] for u in us],
                [surface(torso, u, zig(u, 1), 0.003)[0] for u in us]], 'red', ref=Vector((0, 0.76, 0)))
    for i in range(12):        # weiße Schneeflocken-Punkte im Band, goldene Sternchen darüber
        u = -math.pi + (i + 0.5) / 12 * 2 * math.pi
        decal(body, torso, u, band_v, ellipse(0.075, 0.085, 14), 'white', lift=0.005)
        decal(body, torso, u + math.pi / 12, band_v + 0.42, ellipse(0.06, 0.06, 5), 'gold', lift=0.003)
        decal(body, torso, u, band_v - 0.42, ellipse(0.055, 0.055, 12), 'lightGreen', lift=0.003)
    ring = lambda y, r, rr, c, seg=40: tube(body, [(math.cos(a) * r, y, math.sin(a) * r * 0.86)
                                                   for a in (k / seg * 2 * math.pi for k in range(seg))],
                                            rr, c, closed=True, seg=10)
    ring(1.0, 0.115, 0.045, 'red')
    ring(0.5, 0.228, 0.05, 'greenDark')
    parts.append(body)

    # Kopf (im Spiel nur von hinten zu sehen: Gesicht bewusst schlicht)
    head = Part('Kopf', pivot=(0, 1.04, 0))
    HM = sphere(head, H, HR, 'skin', seg=36)
    for s in (-1, 1):  # Ohren
        sphere(head, (s * 0.325, 1.32, -0.01), (0.05, 0.075, 0.04), 'skin', seg=14)
        sphere(head, (s * 0.345, 1.32, 0.0), (0.022, 0.045, 0.02), 'skinDark', seg=10)
        decal(head, HM, s * 0.28, -0.05, ellipse(0.05, 0.075, 16), 'pupil', lift=0.002)
        decal(head, HM, s * 0.28 - 0.015, -0.02, ellipse(0.016, 0.02, 8), 'white', lift=0.003)
        decal(head, HM, s * 0.5, -0.24, ellipse(0.1, 0.06, 16), 'blush', lift=0.0015)
    stroke(head, HM, bezier((-0.17, -0.27), (0, -0.4), (0.17, -0.27), 9), 0.035, 'mouth', lift=0.002, taper=0.5)

    # blonde Strubbelhaare: Kappe + unregelmäßige Spitzen rundum (vorn Pony, hinten Nacken)
    def hair_keep(q):
        x, y, z = q
        t = (z + 1) / 2
        return y > -0.62 + 1.05 * t ** 1.6
    sphere(head, H, (HR[0] * 1.04, HR[1] * 1.04, HR[2] * 1.05), 'hair', seg=32, keep=hair_keep)
    rng = lambda i, k: (math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1.0
    for i in range(30):
        yaw = -math.pi + (i + rng(i, 1) * 0.6) / 30 * 2 * math.pi
        front = math.cos(yaw)                     # 1 = Stirn, -1 = Nacken
        pitch = 0.42 * front ** 3 if front > 0 else -0.12 + 0.55 * front * 0.0 - 0.35 * (-front) ** 1.5
        pitch += (rng(i, 2) - 0.5) * 0.12
        base, n = surface(HM, yaw, pitch, 0.004)
        ln = 0.08 + rng(i, 3) * 0.07
        side = Vector((math.cos(yaw), 0, -math.sin(yaw))) * (rng(i, 4) - 0.5) * 0.08
        tip = base + n * ln * 0.55 + Vector((0, -ln, 0)) + side
        tube(head, [base, base.lerp(tip, 0.5) + n * 0.025, tip], [0.045 + rng(i, 5) * 0.02, 0.03, 0.0],
             'hairDark' if rng(i, 6) > 0.65 else 'hair', seg=8)

    # Bommelmütze: schlicht gestrickt (feine Rippen in der Form, keine Pixel-Muster)
    hat_c, hat_rot = (0, 1.43, -0.045), (-0.42, 0, 0)
    hatM = sphere(head, hat_c, (0.35, 0.33, 0.335), hat, rot=hat_rot, seg=36, keep=lambda q: q.y > -0.02)
    cuff = [surface(hatM, a, 0.0)[0] for a in (k / 36 * 2 * math.pi for k in range(36))]
    tube(head, cuff, 0.062, hatDark, closed=True, seg=10)
    top_pt, top_n = surface(hatM, 0.0, math.pi / 2 - 0.25)
    sphere(head, top_pt + top_n * 0.07, (0.1, 0.1, 0.1), 'white', seg=18, lumpy=0.014, seed=3)
    parts.append(head)

    # Arme: Pulli-Ärmel, rotes Bündchen, Hand; Drehpunkt Schulter
    for s, nm in ((-1, 'ArmL'), (1, 'ArmR')):
        x = s * 0.27
        arm = Part(nm, pivot=(x, 0.95, 0))
        tube(arm, [(x, 0.97, 0), (x, 0.8, 0.0), (x, 0.66, 0.0)], [0.08, 0.075, 0.07], 'green', seg=14)
        sphere(arm, (x, 0.97, 0), (0.08, 0.08, 0.08), 'green', seg=16)
        tube(arm, [(x, 0.68, 0), (x, 0.62, 0)], 0.077, 'red', seg=14)
        sphere(arm, (x, 0.55, 0.01), (0.082, 0.088, 0.08), 'skin', seg=16)
        sphere(arm, (x - s * 0.06, 0.57, 0.03), (0.032, 0.046, 0.032), 'skin', seg=10, rot=(0, 0, s * 0.5))
        if s > 0:
            arm.empty('HandR', (x, 0.52, 0.06))
        parts.append(arm)

    # Beine: Jeans + Stiefel mit Fellrand; Drehpunkt Hüfte
    for s, nm in ((-1, 'BeinL'), (1, 'BeinR')):
        x = s * 0.115
        leg = Part(nm, pivot=(x, 0.52, 0))
        tube(leg, [(x, 0.56, 0), (x, 0.36, 0), (x, 0.18, 0.0)], [0.095, 0.088, 0.085], 'jeans', seg=14)
        sphere(leg, (x, 0.09, 0.035), (0.105, 0.09, 0.15), 'boot', seg=20)
        sphere(leg, (x, 0.025, 0.035), (0.11, 0.03, 0.155), 'bootDark', seg=20)
        ring_pts = [(x + math.cos(a) * 0.095, 0.17, math.sin(a) * 0.095) for a in (k / 24 * 2 * math.pi for k in range(24))]
        tube(leg, ring_pts, 0.04, 'white', closed=True, seg=10)
        parts.append(leg)

    build(parts, material)
    return export(who)


# ------------------------------------------------------------ Grinch ----
def grinch():
    material = reset()
    parts = []
    body = Part('Koerper')
    rng = lambda i, k: (math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1.0

    def tuft(part, M, yaw, pitch, ln, r, color, droop=0.6, out=0.5, i=0):
        """Fellbüschel: kurzer, spitzer Schlauch, wächst aus dem Ellipsoid M und hängt etwas herab."""
        base, n = surface(M, yaw, pitch, -0.01)
        side = Vector((math.cos(yaw), 0, -math.sin(yaw))) * (rng(i, 7) - 0.5) * 0.4
        d = (n * out + Vector((0, -droop, 0)) + side).normalized()
        tip = base + d * ln
        tube(part, [base, base.lerp(tip, 0.5) + n * ln * 0.15, tip], [r, r * 0.6, 0.0], color, seg=8)

    def strand(part, M, yaw, pitch, length, r, color, dyaw=0.0, lift=0.004, rise=0.006, n=4):
        """Feine, flach anliegende Fellsträhne: folgt der Oberfläche von M nach unten (bzw. dyaw zur Seite)."""
        pts = [surface(M, yaw + dyaw * k / (n - 1), pitch - length * k / (n - 1), lift + rise * k)[0] for k in range(n)]
        tube(part, pts, [r * (1 - 0.7 * k / (n - 1)) for k in range(n)], color, seg=6, flat=0.35)

    # Körper: schlank, leicht vorgebeugt; wenige feine Fellsträhnen statt Zapfen
    B = sphere(body, (0, 0.7, 0.02), (0.3, 0.5, 0.27), 'moss', rot=(0.14, 0, 0), seg=32, lumpy=0.012, seed=1)
    k = 0
    for row, pitch in enumerate((0.85, 0.5, 0.15, -0.2, -0.55)):
        n_row = 9
        for j in range(n_row):
            yaw = -math.pi + (j + (row % 2) * 0.5 + rng(k, 1) * 0.4) / n_row * 2 * math.pi
            strand(body, B, yaw, pitch + (rng(k, 2) - 0.5) * 0.15, 0.35 + rng(k, 3) * 0.12, 0.05 + rng(k, 4) * 0.012,
                   'mossDark' if rng(k, 5) > 0.75 else ('mossLight' if rng(k, 5) < 0.35 else 'moss'), dyaw=(rng(k, 6) - 0.5) * 0.3)
            k += 1
    for i in range(14):        # zottelige Fransen unten, dünn
        a = i / 14 * 2 * math.pi
        base = Vector((math.sin(a) * 0.24, 0.32, math.cos(a) * 0.22 + 0.02))
        tip = base + Vector((math.sin(a) * 0.06, -0.15 - rng(i, 9) * 0.06, math.cos(a) * 0.05))
        tube(body, [base, base.lerp(tip, 0.5), tip], [0.055, 0.04, 0.02], 'moss' if i % 2 else 'mossLight', seg=7)
    parts.append(body)

    # Kopf: breite Backen, spitz zulaufendes Kinn; leicht vorgeschoben (geduckt, verschlagen)
    head = Part('Kopf', pivot=(0, 1.12, 0.08))
    H = Vector((0, 1.47, 0.12))
    HM = sphere(head, H, (0.39, 0.36, 0.34), 'moss', seg=36)

    def warp(v):
        dy = v.y - H.y
        t = min(1.0, max(0.0, (-dy - 0.06) / 0.3))
        fx = 1 + 0.2 * math.exp(-((dy + 0.02) / 0.13) ** 2) - 0.5 * t ** 1.3
        v.x = H.x + (v.x - H.x) * fx
        v.y -= 0.07 * t * t
        v.z += 0.04 * t * t * max(0.0, (v.z - H.z) / 0.34 + 0.3)
    # Grinsen als echte 3D-Form: Kopf um den Mund verfeinern, Mundhöhle eindrücken,
    # Lippen und Backen nach außen wölben (Mundwinkel drücken die Backen hoch)
    W = 0.6
    top_v = lambda u: -0.25 + 0.27 * (u / W) ** 2
    bot_v = lambda u: top_v(u) - 0.23 * max(0.0, 1 - (u / W) ** 2) ** 0.8
    HMi = HM.inverted()

    def uv(co):
        q = (HMi @ co).normalized()
        return math.atan2(q.x, q.z), math.asin(max(-1.0, min(1.0, q.y))), q
    near = [f for f in head.bm.faces if (lambda u, v: abs(u) < W + 0.3 and -0.62 < v < 0.12)(*uv(f.calc_center_median())[:2])]
    edges = list({e for f in near for e in f.edges})
    bmesh.ops.subdivide_edges(head.bm, edges=edges, cuts=2, use_grid_fill=True)
    for v in head.bm.verts:   # neue Ecken zurück auf das Ellipsoid
        v.co = HM @ (HMi @ v.co).normalized()

    def inside(u, v):
        return abs(u) < W and bot_v(u) < v < top_v(u)

    def edge_dist(u, v):     # grob: Abstand zum Mundrand in Bogenmaß (positiv = innen)
        if abs(u) >= W:
            return -math.hypot(abs(u) - W, v - top_v(W))
        return min(v - bot_v(u), top_v(u) - v) if inside(u, v) else -min(abs(v - bot_v(u)), abs(v - top_v(u)))
    for v in head.bm.verts:
        u, w, q = uv(v.co)
        n = (HM.to_3x3().inverted().transposed() @ q).normalized()
        d = edge_dist(u, w)
        push = 0.0
        if d > 0:
            push -= 0.07 * min(1.0, d / 0.06) ** 0.7                    # Mundhöhle
        else:
            push += 0.014 * max(0.0, 1 + d / 0.05)                     # Lippenwulst
        for s in (-1, 1):                                             # Backen über den Mundwinkeln
            push += 0.045 * math.exp(-(((u - s * (W - 0.05)) / 0.17) ** 2 + ((w - top_v(W) - 0.06) / 0.13) ** 2))
        v.co += n * push
    # Farben: Höhle dunkel, Zunge unten
    for f in head.bm.faces:
        for lp in f.loops:
            cu, cw, _ = uv(lp.vert.co)
            if edge_dist(cu, cw) > 0.0:
                lp[head.c] = col(0xd05a5e) if (abs(cu) < 0.22 and cw < bot_v(cu) + 0.07) else col(0x3a0c12)
    # Lippenwulst: weicher Ring entlang des Mundrands (deckt die Kanten der Höhle ab)
    lip_u = [(-W + i * 2 * W / 30) for i in range(31)]
    lip = [(u, top_v(u)) for u in lip_u] + [(u, bot_v(u)) for u in reversed(lip_u[1:-1])]
    lip_pts = [surface(HM, u, v, 0.004)[0] for (u, v) in lip]
    tube(head, lip_pts, [0.02 if abs(u) < W - 0.05 else 0.026 for (u, v) in lip], 'mossDark', closed=True, seg=8)
    # Zähne: kleine runde Klötzchen oben in der Höhle
    for t in (-1.5, -0.5, 0.5, 1.5):
        u0 = t * 0.1
        pos, n = surface(HM, u0, top_v(u0) - 0.035, -0.016)
        sphere(head, pos, (0.022, 0.026, 0.014), 'teeth', rot=(-0.4, u0, 0), seg=12)
    sphere(head, surface(HM, 0, -0.06, -0.012)[0], (0.05, 0.038, 0.04), 0x9a4634, seg=18)       # kleine rotbraune Nase
    # Fell: flache Backensträhnen nach außen, Stirnsträhnen nach unten
    for s in (-1, 1):
        for j, pitch in enumerate((0.05, -0.08, -0.2, -0.32)):
            strand(head, HM, s * 1.0, pitch, 0.06 + 0.03 * (j % 2), 0.045, 'mossLight' if j % 2 else 'moss',
                   dyaw=s * (0.45 + 0.05 * j), lift=0.004, rise=0.012)
    for j in range(7):
        yaw = -0.45 + j * 0.15
        strand(head, HM, yaw, 0.78 + 0.04 * (j % 2), 0.28, 0.04, 'moss' if j % 2 else 'mossLight', dyaw=yaw * 0.25)
    for v in head.bm.verts:
        warp(v.co)

    # Kapuze: dunkel grau-grün, rahmt das Gesicht und reicht seitlich bis zu den Schultern
    hc, hr, hrot = (0, 1.4, 0.06), (0.56, 0.57, 0.47), (0.12, 0, 0)
    hoodM = mat(hc, hrot, hr)
    ox, oy, oc = 0.66, 0.8, 0.1            # Gesichtsöffnung (Ellipse in Kapuzen-Koordinaten)
    hole = lambda q: q.z > 0 and (q.x / ox) ** 2 + ((q.y - oc) / oy) ** 2 < 1
    hoodMi = hoodM.inverted()
    for v in head.bm.verts:                # nichts darf durch die Kapuze stechen
        q = hoodMi @ v.co
        if q.length > 0.93 and not hole(q.normalized()):
            v.co = hoodM @ (q.normalized() * 0.93)
    # Kapuze als Ringe von der Gesichtsöffnung bis zum Hinterkopf (sauberer Rand, keine Löcher),
    # außen Stoff, innen dunkles Futter (eigene Fläche, damit man sie auch von vorn sieht)
    rim_dirs = []
    for kk in range(40):
        a2 = kk / 40 * 2 * math.pi
        x, y = ox * math.cos(a2), oc + oy * math.sin(a2)
        rim_dirs.append(Vector((x, y, math.sqrt(max(0.0, 1 - x * x - y * y)))))
    back = Vector((0, 0.15, -1)).normalized()
    for scale, color in ((1.0, 'hood'), (0.965, 'hoodDark')):
        rows = [[hoodM @ (((1 - t) * r + t * back).normalized() * scale) for r in rim_dirs]
                for t in [(i / 11) ** 1.2 * 0.97 for i in range(12)]]
        centre = Vector(hc)
        ring = grid(head, rows, color, closed_u=True)
        last = [head.bm.verts.new(x) for x in rows[-1]]
        mid = head.bm.verts.new(hoodM @ (back * scale))
        cap = [head.bm.faces.new((mid, last[j], last[(j + 1) % len(last)])) for j in range(len(last))]
        head.paint(cap, color)
        for f in ring + cap:     # außen nach außen, Futter nach innen
            out = f.normal.dot(f.calc_center_median() - centre) > 0
            if out != (scale == 1.0):
                f.normal_flip()
    rim = [hoodM @ r for r in rim_dirs]
    tube(head, rim, 0.026, 'hoodDark', closed=True, seg=8)
    tip_base = hoodM @ Vector((0, 0.55, -0.6))
    tip = [tip_base, tip_base + Vector((0.05, 0.2, -0.12)), tip_base + Vector((0.2, 0.3, -0.28)), tip_base + Vector((0.36, 0.24, -0.4))]
    tube(head, tip, [0.2, 0.13, 0.07, 0.02], 'hood', seg=12)
    parts.append(head)

    # Augen (normal): gelb, kleine Pupillen; Lid und Braue sind EIN schwerer Wulst, der zur Mitte abfällt
    eyes = Part('Augen', pivot=head.pivot, parent='Kopf')
    for s in (-1, 1):
        EM = eye(eyes, HM, s * 0.2, 0.1, (0.1, 0.085, 0.055), sclera='yellow', look=(-s * 0.12, -0.2),
                 pupil=0.2, highlights=False)
        decal(eyes, EM, -s * 0.12 - 0.06, -0.12, ellipse(0.07, 0.08, 10), 'white', lift=0.005)
        LM = sphere(eyes, EM.to_translation(), (0.115, 0.1, 0.072), 'mossDark', rot=(-0.1, s * 0.2, s * 0.42), seg=26,
                    keep=lambda q: q.y > 0.0)
        ridge = [LM @ Vector((math.sin(a2) * math.cos(0.55), math.sin(0.55), math.cos(a2) * math.cos(0.55)))
                 for a2 in [(-1.35 + i * 2.7 / 8) for i in range(9)]]
        tube(eyes, ridge, [0.02, 0.032, 0.04, 0.042, 0.042, 0.04, 0.035, 0.028, 0.015], 'mossDeep', seg=10)
    for v in eyes.bm.verts:
        warp(v.co)
    parts.append(eyes)
    # Augen (getroffen): Spiralen
    dizzy = Part('AugenAua', pivot=head.pivot, parent='Kopf')
    for s in (-1, 1):
        EM = eye(dizzy, HM, s * 0.2, 0.1, (0.1, 0.085, 0.055), sclera='yellow', pupil=0.0001, highlights=False)
        spiral = [(s * math.cos(t) * t * 0.08, math.sin(t) * t * 0.08) for t in [0.3 + i * 0.35 for i in range(28)]]
        stroke(dizzy, EM, spiral, 0.1, 'mossDeep', lift=0.004, taper=0.6, steps=2)
    for v in dizzy.bm.verts:
        warp(v.co)
    parts.append(dizzy)

    # Arme: lang und schlank, Hände mit langen Fingern und Daumen
    for s, nm in ((-1, 'ArmL'), (1, 'ArmR')):
        x = s * 0.33
        arm = Part(nm, pivot=(x, 1.0, 0.06))
        A = sphere(arm, (x, 0.72, 0.06), (0.068, 0.3, 0.068), 'moss', seg=16)
        for j in range(5):
            strand(arm, A, j / 5 * 2 * math.pi, 0.6 - (j % 2) * 0.5, 0.5, 0.025, 'mossDark' if j % 2 else 'mossLight')
        sphere(arm, (x, 0.41, 0.07), (0.075, 0.07, 0.07), 'mossDark', seg=16)
        for k in (-1, 0, 1):
            b = Vector((x + k * 0.04, 0.37, 0.08))
            tube(arm, [b, b + Vector((k * 0.02, -0.09, 0.02)), b + Vector((k * 0.03, -0.16, 0.08))], [0.024, 0.019, 0.0], 'mossDark', seg=7)
        b = Vector((x - s * 0.065, 0.42, 0.11))  # Daumen
        tube(arm, [b, b + Vector((-s * 0.03, -0.05, 0.05))], [0.024, 0.0], 'mossDark', seg=7)
        if s > 0:
            arm.empty('HandR', (x, 0.33, 0.1))
        parts.append(arm)

    for s, nm in ((-1, 'FussL'), (1, 'FussR')):
        x = s * 0.18
        foot = Part(nm, pivot=(x, 0.28, 0))
        tube(foot, [(x, 0.32, 0), (x, 0.15, 0), (x, 0.07, 0.02)], [0.075, 0.07, 0.065], 'mossDark', seg=12)
        sphere(foot, (x, 0.06, 0.1), (0.13, 0.07, 0.2), 'mossDark', seg=20)
        tip = Vector((x, 0.06, 0.28))
        tube(foot, [tip, tip + Vector((0, 0.06, 0.04)), tip + Vector((0, 0.1, -0.01))], [0.05, 0.035, 0.0], 'mossDark', seg=8)
        parts.append(foot)

    build(parts, material)
    return export('grinch')


# ------------------------------------------------------------ Flocke ----
def flocke():
    material = reset()
    parts = []
    body = Part('Koerper')
    B = sphere(body, (0, 0.47, 0), (0.4, 0.42, 0.37), 'bear', seg=40)
    decal(body, B, 0, -0.15, ellipse(0.55, 0.62, 26), 'bearShade', lift=0.003)
    # Schal: rot-weiß geringelt
    loop = [(math.cos(a) * 0.27, 0.8 + 0.02 * math.sin(a), math.sin(a) * 0.25) for a in (k / 40 * 2 * math.pi for k in range(40))]
    stripes = lambda c: col('red') if int((math.atan2(c.z, c.x) + math.pi) / (2 * math.pi) * 16) % 2 else col('white')
    tube(body, loop, 0.08, stripes, closed=True, seg=12)
    parts.append(body)

    tail = Part('SchalEnde', pivot=(0.2, 0.78, 0.24))
    tstr = lambda c: col('red') if int((0.8 - c.y) / 0.07) % 2 == 0 else col('white')
    tube(tail, [(0.2, 0.8, 0.24), (0.21, 0.6, 0.3), (0.22, 0.42, 0.31), (0.22, 0.3, 0.3)], 0.075, tstr, seg=12, flat=0.35)
    for k in range(4):
        b = Vector((0.22 - 0.05 + k * 0.033, 0.3, 0.3))
        tube(tail, [b, b + Vector((0, -0.06, 0))], [0.012, 0.008], 'red', seg=6)
    parts.append(tail)

    head = Part('Kopf', pivot=(0, 0.84, 0.03))
    H = (0, 1.03, 0.03)
    HM = sphere(head, H, (0.36, 0.32, 0.32), 'bear', seg=48)
    for s in (-1, 1):
        ear = surface(HM, s * 0.75, 0.75, -0.02)[0]
        sphere(head, ear, (0.1, 0.1, 0.06), 'bear', rot=(0, s * 0.5, 0), seg=18)
        sphere(head, ear + Vector((0, 0, 0.03)), (0.055, 0.055, 0.04), 'pink', rot=(0, s * 0.5, 0), seg=14)
        decal(head, HM, s * 0.55, -0.25, ellipse(0.13, 0.08, 20), 'blush', lift=0.0015)
    muzzle = sphere(head, (0, 0.95, 0.25), (0.16, 0.115, 0.11), 'bearShade', seg=28)
    nose = sphere(head, surface(muzzle, 0, 0.45, -0.01)[0], (0.06, 0.042, 0.04), 'ink', seg=18)
    decal(head, nose, -0.25, 0.4, ellipse(0.22, 0.14, 12), 'white', lift=0.002)
    # Mund: kleines „ω“-Lächeln mit Zunge
    stroke(head, muzzle, [(0, 0.15), (0, -0.05)], 0.06, 'ink', lift=0.002, taper=1)
    for s in (-1, 1):
        stroke(head, muzzle, [(0, -0.05)] + [(s * 0.22 * math.sin(t), -0.05 - 0.22 * (1 - math.cos(t)) * 0.9 + 0.12 * math.sin(t) ** 2)
                                             for t in [i / 6 * math.pi * 0.6 for i in range(1, 7)]], 0.06, 'ink', lift=0.002, taper=0.6)
    decal(head, muzzle, 0, -0.33, ellipse(0.13, 0.11, 16), 'tongue', lift=0.0015)
    parts.append(head)

    eyes = Part('Augen', pivot=head.pivot, parent='Kopf')
    for s in (-1, 1):
        eye(eyes, HM, s * 0.33, 0.12, (0.055, 0.07, 0.035), sclera='ink', look=(0, 0.0), pupil=0.0001, iris_r=0.5)
    parts.append(eyes)
    ouch = Part('AugenAua', pivot=head.pivot, parent='Kopf')
    for s in (-1, 1):
        stroke(ouch, HM, [(s * 0.24, 0.2), (s * 0.36, 0.12), (s * 0.24, 0.04)], 0.035, 'ink', lift=0.003, taper=0.6)
    parts.append(ouch)

    for s, nm in ((-1, 'ArmL'), (1, 'ArmR')):
        x = s * 0.36
        arm = Part(nm, pivot=(x, 0.64, 0.05))
        tube(arm, [(x, 0.66, 0.05), (x, 0.52, 0.05), (x, 0.45, 0.06)], [0.1, 0.095, 0.09], 'bear', seg=14)
        sphere(arm, (x, 0.66, 0.05), (0.1, 0.1, 0.1), 'bear', seg=16)
        sphere(arm, (x, 0.42, 0.06), (0.095, 0.075, 0.09), 'bear', seg=16)
        if s > 0:
            arm.empty('HandR', (x, 0.42, 0.05))
        parts.append(arm)
    for s, nm in ((-1, 'FussL'), (1, 'FussR')):
        x = s * 0.19
        foot = Part(nm, pivot=(x, 0.08, 0.1))
        F = sphere(foot, (x, 0.08, 0.1), (0.125, 0.085, 0.16), 'bear', seg=20)
        decal(foot, F, 0, -0.35, ellipse(0.35, 0.28, 16), 'pink', lift=0.002)
        for k in (-1, 0, 1):
            decal(foot, F, k * 0.32, 0.12, ellipse(0.11, 0.1, 10), 'pink', lift=0.002)
        parts.append(foot)

    build(parts, material)
    return export('flocke')


if __name__ == '__main__':
    args = sys.argv[1:]
    only = [a for a in args if a in ('anton', 'emil', 'grinch', 'flocke')]
    for name, fn in (('anton', lambda: kid('anton')), ('emil', lambda: kid('emil')), ('grinch', grinch), ('flocke', flocke)):
        if only and name not in only:
            continue
        fn()
