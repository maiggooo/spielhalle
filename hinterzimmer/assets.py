# Baut alle Grafiken für hinterzimmer.html (Laufkundschaft) und packt sie in einen Atlas.
# Aufruf: blender -b -P hinterzimmer/assets.py -- [name ...]      (ohne Namen: alles)
# Ergebnis: hinterzimmer/atlas.webp + hinterzimmer/atlas.js
import bpy, math, os, sys, json, random
import numpy as np
from mathutils import Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.environ.get('ATLAS_TMP', '/tmp/laufkundschaft'); os.makedirs(TMP, exist_ok=True)
ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PX = 128                      # Pixel pro Feld
EL = math.radians(55)         # Kamerahöhe über dem Boden
SY, SZ = math.sin(EL), math.cos(EL)  # Boden- bzw. Höhenverkürzung

# ---------- Grundlagen ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'   # GPU läuft auf dem Mac mit 16 GB in Speicherfehler, CPU ist schnell genug
    s.cycles.samples = 96; s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    # Verlauf als Spiegelumgebung: oben warmes Licht, unten dunkel. Macht Gold und Lack lebendig
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB')
    mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mp.inputs[0]); nt.links.new(mp.outputs[0], cr.inputs[0])
    e = cr.color_ramp.elements
    e[0].position = .35; e[0].color = (.03, .02, .02, 1); e[1].position = 1; e[1].color = (1, .86, .66, 1)
    a = e.new(.62); a.color = (.20, .13, .10, 1); b = e.new(.74); b.color = (.75, .60, .45, 1)
    nt.links.new(cr.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .55
    def area(loc, size, power, col):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.size = size; l.color = col
        o = bpy.data.objects.new('a', l); s.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    area((-4, -3.5, 7), 2.2, 420, (1, .91, .78)); area((5, -5, 4), 4, 90, (.75, .85, 1)); area((1, 6, 5), 3, 160, (1, .75, .5))

MATS = {}
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)
def mat(col, metal=0, rough=.5, emit=0, coat=0, tex=None):
    k = (col, metal, rough, emit, coat, tex)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(col); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .06
    if emit: b.inputs['Emission Color'].default_value = srgb(col); b.inputs['Emission Strength'].default_value = emit
    if tex:
        tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); r = nt.nodes.new('ShaderNodeValToRGB')
        mp = nt.nodes.new('ShaderNodeMapping'); nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs['Vector'])
        c = srgb(col)
        if tex == 'wood': mp.inputs['Scale'].default_value = (1.5, 14, 14); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 6; lo, hi = .45, 1.5
        if tex == 'felt': n.inputs['Scale'].default_value = 90; n.inputs['Detail'].default_value = 3; lo, hi = .75, 1.25
        r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
        r.color_ramp.elements[0].color = tuple(min(1, x * lo) for x in c[:3]) + (1,); r.color_ramp.elements[1].color = tuple(min(1, x * hi) for x in c[:3]) + (1,)
        nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    MATS[k] = m; return m
RED = lambda: mat('#B3142A', 0, .3, 0, 1)
GOLD = lambda: mat('#F0B73A', 1, .22)
WOOD = lambda: mat('#6B3519', 0, .4, 0, .6, 'wood')
DWOOD = lambda: mat('#3A1A0E', 0, .4, 0, .6, 'wood')
FELT = lambda: mat('#13724A', 0, .95, 0, 0, 'felt')
BLACK = lambda: mat('#141216', 0, .35, 0, .5)
WHITE = lambda: mat('#F6F1E6', 0, .5)
CHROME = lambda: mat('#D8DCE2', 1, .15)

def fin(o, m, smooth=True, bevel=0, seg=3):
    o.data.materials.clear(); o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .6
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
        if bevel: 
            n = o.modifiers.new('n', 'WEIGHTED_NORMAL'); n.keep_sharp = True
    return o
PARENT = None
def add(o):
    if PARENT is not None: o.parent = PARENT
    return o
def box(x, y, z, w, d, h, m, bevel=.02, rot=(0, 0, 0)):
    """z = Unterkante"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h / 2), rotation=rot); o = bpy.context.object
    o.scale = (w, d, h); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return add(fin(o, m, bevel > 0, min(bevel, w / 2.2, d / 2.2, h / 2.2)))
def cyl(x, y, z, r, h, m, bevel=.01, v=48, rot=(0, 0, 0), r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v, location=(x, y, z + h / 2), rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=v, location=(x, y, z + h / 2), rotation=rot)
    return add(fin(bpy.context.object, m, True, bevel))
def sph(x, y, z, r, m, sc=(1, 1, 1), seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2, location=(x, y, z)); o = bpy.context.object; o.scale = sc
    return add(fin(o, m))
def tor(x, y, z, R, r, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64, minor_segments=14, location=(x, y, z), rotation=rot)
    return add(fin(bpy.context.object, m))
def rod(a, b, r, m, v=20):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, vertices=v, location=(a + b) / 2); o = bpy.context.object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return add(fin(o, m))
def prism(pts, axis, a, b, m, bevel=.02):
    """Profil extrudieren. axis 'x': pts=(y,z); axis 'z': pts=(x,y)"""
    f = (lambda p, t: (t, p[0], p[1])) if axis == 'x' else (lambda p, t: (p[0], p[1], t))
    n = len(pts); vs = [f(p, a) for p in pts] + [f(p, b) for p in pts]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new('p'); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    return add(fin(o, m, bevel > 0, bevel))
FONT = None
def text(s, x, y, z, size, m, rot=(0, 0, 0), ext=.008, font=None):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.extrude = ext; c.align_x = 'CENTER'; c.align_y = 'CENTER'
    f = font or '/System/Library/Fonts/Supplemental/Arial Black.ttf'
    if os.path.exists(f): c.font = bpy.data.fonts.load(f, check_existing=True)
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = rot
    c.materials.append(m); return add(o)
def oval(w, d, n=64, p=2.0, cx=0, cy=0):
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n; c, s = math.cos(a), math.sin(a)
        out.append((cx + w / 2 * math.copysign(abs(c) ** (2 / p), c), cy + d / 2 * math.copysign(abs(s) ** (2 / p), s)))
    return out
CHIPC = ['#D3202F', '#2360C8', '#1C9A55', '#1A1A1E', '#E9B53A', '#F2EDE0']
def chips(x, y, z, n, c, r=.045):
    for i in range(n):
        j = random.uniform(-.004, .004)
        cyl(x + j, y - j, z + i * .017, r, .015, mat(c, 0, .4), .003, 28)
        cyl(x + j, y - j, z + i * .017 + .0005, r * .68, .0155, mat('#F6F1E6', 0, .5), 0, 24)
def card(x, y, z, rot=0, red=True, back=False):
    o = box(x, y, z, .085, .125, .004, mat('#A81C2C' if back else '#FFFDF6', 0, .5), .003, (0, 0, rot))
    if not back:
        q = sph(x, y, z + .004, .021, mat('#C8102E' if red else '#111114', 0, .5), (1, 1, .2), 12)

# ---------- Figuren ----------
SK = ['#F2C49B', '#E3A877', '#A86B43', '#6E4329', '#FFD7B8']
def person(x=0, y=0, z=0, face=0, ph=0, shirt='#2F6FD6', legs='#23273A', skin=SK[0], hair='#3A2210', style='short', kind='', scale=1, arms=0):
    """face in Grad: 0 = schaut nach Süden (zur Kamera). ph: -1/0/1 Schrittphase."""
    global PARENT
    old = PARENT
    bpy.ops.object.empty_add(location=(x, y, z)); root = bpy.context.object
    if old is not None: root.parent = old
    PARENT = root
    S, L, K, H = mat(shirt, 0, .75), mat(legs, 0, .7), mat(skin, 0, .55), mat(hair, 0, .6)
    st = .085 * ph
    dress = kind in ('oma', 'dress')
    for sx, d in ((-.06, st), (.06, -st)):
        rod((sx, 0, .24), (sx, -d, .05), .042, K if dress else L)
        sph(sx, -d - .02, .035, .045, BLACK(), (.95, 1.45, .75), 16)
    # Rumpf
    if dress:
        cyl(0, 0, .13, .165, .22, S, .03, 32, r2=.105); sph(0, 0, .40, .118, S, (1.05, .82, 1.05))
    elif kind == 'cheat':
        cyl(0, 0, .12, .165, .24, S, .03, 32, r2=.125); sph(0, 0, .40, .13, S, (1.08, .85, 1.0))
    else:
        cyl(0, 0, .21, .108, .18, S, .03, 32, r2=.125); sph(0, 0, .40, .128, S, (1.08, .82, .9)); cyl(0, 0, .205, .110, .035, BLACK(), .005, 32)
    # Arme schwingen gegen die Beine
    for sx, d in ((-1, -st), (1, st)):
        if arms: a = (sx * .135, 0, .44); b = (sx * .13, -.13, .33)
        else: a = (sx * .135, 0, .44); b = (sx * .165, -d * 1.1 - .01, .25)
        rod(a, b, .037, S); sph(*a, .04, S, seg=16); sph(*b, .036, K, seg=16)
    # Kopf: groß, damit die Figur auch klein lesbar bleibt
    hz = .625
    sph(0, 0, hz, .15, K, (1, .96, 1))
    for sx in (-1, 1):
        sph(sx * .148, 0, hz - .01, .03, K, (.6, 1, 1.1), 12)
        if kind != 'cheat' and kind != 'boss': sph(sx * .052, -.137, hz + .012, .019, BLACK(), (1, .6, 1.3), 12)
    sph(0, -.15, hz - .03, .022, K, seg=12)
    if style == 'short': sph(0, .022, hz + .032, .155, H, (1.02, 1, .92))
    if style == 'curly':
        random.seed(5)
        for i in range(26):
            a = i * 2.4; r = .125 * math.sqrt((i + 1) / 26); sph(r * math.cos(a), .035 + r * math.sin(a), hz + .17 - r * r * 6, .052, H, seg=12)
    if style == 'pony': sph(0, .022, hz + .03, .157, H, (1.03, 1, .95)); sph(0, .19, hz + .03, .06, H, (.9, 1, 1.5)); tor(0, .155, hz + .045, .03, .012, mat('#FF4FA3', 0, .4), (math.pi / 2, 0, 0))
    if style == 'long': sph(0, .025, hz + .03, .158, H, (1.05, 1, .95)); sph(0, .085, hz - .1, .13, H, (1.05, .6, 1.25))
    if style == 'bald': tor(0, .01, hz + .005, .14, .022, H)
    if style == 'cap':
        sph(0, .005, hz + .045, .16, H, (1.02, 1, .85)); sph(0, -.13, hz + .06, .125, mat('#A81F1F', 0, .6), (1, 1, .16))
    if kind == 'oma':
        W = mat('#E9E6EE', 0, .7)
        sph(0, .025, hz + .035, .158, W, (1.04, 1, .95)); sph(0, .07, hz + .19, .072, W)
        for sx in (-1, 1): tor(sx * .055, -.145, hz + .01, .037, .007, GOLD(), (math.pi / 2, 0, 0))
        sph(.19, -.05, .23, .06, mat('#7A1E46', 0, .4, 0, .4), (.6, 1.1, .95)); tor(.19, -.05, .29, .035, .008, GOLD(), (0, math.pi / 2, 0))
        for i in range(9):
            a = math.pi * (i + .5) / 9; sph(-.085 * math.cos(a), -.085 * math.sin(a) - .01, .475, .016, mat('#FFFDF6', .1, .2), seg=10)
    if kind == 'hr':
        B = mat('#17151C', 0, .25, 0, .8)
        cyl(0, .01, hz + .085, .205, .02, B, .008); cyl(0, .01, hz + .10, .128, .2, B, .012, r2=.14); cyl(0, .01, hz + .108, .132, .045, GOLD(), .004)
        box(0, -.103, .36, .075, .03, .12, WHITE(), .01); box(0, -.124, .435, .08, .025, .035, RED(), .008)
        tor(0, -.045, .45, .088, .011, GOLD(), (.75, 0, 0)); rod((.03, -.15, hz - .065), (.09, -.235, hz - .055), .013, mat('#6B3E1F')); sph(.092, -.238, hz - .055, .014, mat('#FF5A1C', 0, .5, 4), seg=10)
    if kind == 'cheat':
        F = mat('#3B2F26', 0, .7)
        cyl(0, 0, hz + .06, .215, .02, F, .008); cyl(0, 0, hz + .075, .14, .12, F, .03, r2=.115); cyl(0, 0, hz + .08, .144, .035, BLACK(), .004)
        box(0, -.135, hz + .0, .21, .04, .055, BLACK(), .015); tor(0, 0, .46, .1, .035, S)
    if kind == 'boss':
        box(0, -.135, hz + .0, .21, .04, .05, BLACK(), .015); box(0, -.108, .36, .07, .03, .11, WHITE(), .01); box(0, -.126, .36, .025, .02, .10, BLACK(), .004)
        sph(.148, 0, hz - .02, .014, CHROME(), seg=8)
    if kind == 'dealer':
        for sx in (-1, 1): box(sx * .058, -.106, .27, .07, .03, .17, BLACK(), .012)
        for sx in (-1, 1): sph(sx * .028, -.128, .455, .024, mat('#C8102E', 0, .4), (1.3, .7, .9), 12)
    root.rotation_euler = (0, 0, math.radians(face)); root.scale = (scale,) * 3
    PARENT = old; return root

GUESTS = {
    'n0': dict(shirt='#2F6FD6', hair='#3A2210', style='short'),
    'n1': dict(shirt='#E8872B', hair='#E3B04B', style='pony', skin=SK[4], legs='#3B4A7A'),
    'n2': dict(shirt='#F2EDE0', hair='#16110E', style='curly', skin=SK[3], legs='#7A3A2A'),
    'n3': dict(shirt='#1FA38A', hair='#A33A1A', style='long', skin=SK[0], legs='#1B2030', kind='dress'),
    'n4': dict(shirt='#7D4CC2', hair='#D8362F', style='cap', skin=SK[1]),
    'n5': dict(shirt='#D9C24A', hair='#6B5A4A', style='bald', skin=SK[2], legs='#4A4038'),
    'o': dict(shirt='#B48AD0', kind='oma', style='', skin=SK[4]),
    'h': dict(shirt='#17151C', legs='#17151C', kind='hr', style='short', hair='#55504C', skin=SK[4]),
    'c': dict(shirt='#B08D57', legs='#2A2320', kind='cheat', style='', skin=SK[0]),
}

# ---------- Möbel ----------
def squash(k):
    """Alles danach wird in der Höhe gestaucht (k=None: aus). Hohe Möbel würden sonst Teppich und Gäste dahinter verdecken."""
    global PARENT
    if k is None: PARENT = None; return
    bpy.ops.object.empty_add(location=(0, 0, 0)); PARENT = bpy.context.object; PARENT.scale = (1, 1, k)
def stool(x, y, h=.27, c='#A3142A'):
    cyl(x, y, 0, .10, .02, GOLD(), .008); cyl(x, y, 0, .02, h, GOLD(), 0, 20); cyl(x, y, h - .02, .115, .06, mat(c, 0, .35, 0, .5), .025)
def bulbs(pts, on, r=.02):
    for i, p in enumerate(pts):
        sph(*p, r, mat('#FFE08A', 0, .4, 5) if (i % 2 == on) else mat('#8A5A18', 0, .3, .25), seg=12)

def slot(f=0):
    squash(.70)
    prism([(-.02, 0), (.44, 0), (.44, 1.12), (.38, 1.2), (.27, 1.2), (-.0, .66), (-.13, .58), (-.13, .48), (-.02, .40)], 'x', -.37, .37, RED(), .022)
    for sx in (-1, 1):   # Messingprofile an den Seiten
        prism([(-.045, 0), (.45, 0), (.45, 1.15), (.385, 1.235), (.26, 1.235), (-.02, .69), (-.155, .60), (-.155, .46), (-.045, .385)], 'x', sx * .375 - .022, sx * .375 + .022, GOLD(), .012)
    # Schräge Front: lokales Koordinatensystem (u quer, v entlang der Schräge)
    a, b = Vector((0, 0.0, .66)), Vector((0, .27, 1.2)); t = (b - a).normalized(); n = Vector((0, -t.z, t.y)); ang = math.atan2(t.z, t.y)
    P = lambda u, v, o: tuple(a + t * v + n * o + Vector((u, 0, 0)))
    L = (b - a).length; R = (ang, 0, 0)
    def pl(u, v, o, w, h, d, m, bev=.01):
        c = P(u, v, o); x = box(0, 0, 0, w, h, d, m, bev); x.location = c; x.rotation_euler = R; return x
    pl(0, L * .47, .005, .60, .40, .03, GOLD(), .012); pl(0, L * .47, .016, .54, .335, .03, BLACK(), .008)
    SY3 = [['7', 'cherry', 'bar'], ['cherry', 'bar', '7'], ['bar', '7', 'cherry']][f]
    for i, u in enumerate((-.17, 0, .17)):
        c = P(u, L * .47, -.075); r = cyl(0, 0, 0, .125, .15, mat('#FFFBEF', 0, .35), .004, 48); r.location = c; r.rotation_euler = (0, math.pi / 2, 0)
        s = SY3[i]; q = P(u, L * .47, .055)
        if s == '7': text('7', *q, .19, mat('#D3102A', 0, .4), R, .006)
        if s == 'bar': pl(u, L * .47, .05, .125, .062, .012, mat('#1D2A5A', 0, .4), .004); text('BAR', *P(u, L * .47, .06), .05, mat('#FFD86B', 0, .4), R, .003)
        if s == 'cherry':
            for du, dv in ((-.028, -.03), (.03, -.015)): sph(*P(u + du, L * .47 + dv, .055), .034, mat('#D3102A', 0, .15, 0, 1), seg=16)
            rod(P(u - .028, L * .47 - .01, .06), P(u + .015, L * .47 + .06, .055), .006, mat('#2E7A34')); rod(P(u + .03, L * .47, .06), P(u + .015, L * .47 + .06, .055), .006, mat('#2E7A34'))
    edge = [P(u, .03, .02) for u in np.linspace(-.27, .27, 7)] + [P(u, L - .035, .02) for u in np.linspace(-.27, .27, 7)]
    bulbs(edge, f % 2, .019)
    # Schild oben
    box(0, .34, 1.19, .52, .11, .19, GOLD(), .05); box(0, .283, 1.215, .45, .02, .14, mat('#5A0812', 0, .3, 0, 1), .02)
    text('777', 0, .268, 1.285, .125, mat('#FFE08A', 0, .4, 3.5 if f != 1 else 1.6), (math.pi / 2, 0, 0), .006); 
    # Pult mit Tasten, Münzschale
    for i, c in enumerate(('#FFC531', '#5BD67A', '#7DC0FF')): sph(-.17 + i * .11, -.075, .615, .034, mat(c, 0, .3, 1.6), (1, 1, .55), 16)
    box(0, -.055, .19, .42, .10, .05, GOLD(), .02); box(0, -.055, .225, .36, .06, .03, BLACK(), .01)
    # Hebel
    k = -.9 if f == 1 else .25
    sph(.42, .10, .66, .05, GOLD()); rod((.42, .10, .66), (.42, .10 + .1 * k - .06, .66 + .30 * (1 if f != 1 else .55)), .017, CHROME()); sph(.42, .10 + .1 * k - .06, .68 + .30 * (1 if f != 1 else .55), .05, RED())
    squash(None); stool(0, -.33)

def table_leg(x, y, h=.42): cyl(x, y, 0, .15, .03, GOLD(), .01); cyl(x, y, .02, .06, h, DWOOD(), .01)
def seatpos(k): return SEATS[k]
SEATS = {  # Sitzplätze relativ zur Feldmitte (x, y nach Süden positiv gezählt im Spiel; hier y nach Norden), Blick
    'roul': [(-.45, -.78, 'n'), (.05, -.78, 'n'), (.55, -.78, 'n'), (.88, .0, 'w')],
    'bj': [(-.62, -.55, 'n'), (0, -.80, 'n'), (.62, -.55, 'n')],
    'poker': [(-.42, .66, 's'), (.42, .66, 's'), (-.9, 0, 'e'), (.9, 0, 'w'), (-.42, -.74, 'n'), (.42, -.74, 'n')],
    'bar': [(-.62, -.36, 'n'), (0, -.36, 'n'), (.62, -.36, 'n')],
    'slot': [(0, -.33, 'n')], 'atm': [(0, -.33, 'n')],
    'show': [(x, y, 'n') for y in (-.42, -.82) for x in (-1.05, -.35, .35, 1.05)],
}
def roul(f=0):
    for x in (-.5, .5): table_leg(x, .02)
    prism(oval(1.66, 1.06, p=5), 'z', .40, .50, WOOD(), .03); prism(oval(1.7, 1.1, p=5), 'z', .445, .47, GOLD(), .008)
    prism(oval(1.5, .9, p=6), 'z', .49, .508, FELT(), .004)
    # Kessel (die Drehscheibe liegt als eigenes Bild darüber)
    cyl(-.42, .02, .49, .36, .10, WOOD(), .03, 64); tor(-.42, .02, .588, .325, .018, GOLD()); cyl(-.42, .02, .55, .30, .042, mat('#2A120A', 0, .3, 0, 1), .004, 64)
    # Tableau
    cols = 6
    for i in range(cols):
        for j in range(3):
            c = '#C41E32' if (i + j) % 2 else '#17171A'
            box(.10 + i * .105, -.20 + j * .125, .507, .095, .115, .004, mat(c, 0, .8), .002)
    box(.045 - .035, -.075, .507, .05, .365, .004, mat('#1FA35C', 0, .8), .002)
    for i, c in enumerate(('#C41E32', '#17171A')): box(.20 + i * .32, -.335, .507, .30, .10, .004, mat(c, 0, .8), .002)
    box(.36, .26, .507, .62, .07, .003, mat('#E9D9A8', 0, .8), .002); box(.36, .26, .508, .60, .05, .004, FELT(), .002)
    chips(.21, -.07, .51, 5, CHIPC[0]); chips(.42, .05, .51, 3, CHIPC[1]); chips(.52, -.19, .51, 7, CHIPC[4]); chips(.62, .27, .51, 6, CHIPC[2]); chips(.52, .29, .51, 4, CHIPC[3])
    person(.15, .72, 0, 0, shirt='#F4F1EA', legs='#141216', hair='#241710', kind='dealer', arms=1)
    for x, y, _ in SEATS['roul']: stool(x, y)
WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
def rotor():
    cyl(0, 0, 0, .295, .03, mat('#3A1A0E', 0, .3, 0, 1), .004, 74)
    n = 37
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        c = '#17A35A' if i == 0 else ('#D01F34' if i % 2 else '#141416')
        pts = [(r * math.cos(a), r * math.sin(a)) for r, a in ((.20, a0), (.285, a0), (.285, a1), (.20, a1))]
        prism(pts, 'z', .03, .036, mat(c, 0, .35, 0, .6), 0)
        am = (a0 + a1) / 2; text(str(WHEEL[i]), .262 * math.cos(am), .262 * math.sin(am), .037, .026, WHITE(), (0, 0, am - math.pi / 2), .0005)
        rod((.20 * math.cos(a0), .20 * math.sin(a0), .038), (.285 * math.cos(a0), .285 * math.sin(a0), .038), .0035, GOLD(), 6)
    tor(0, 0, .036, .198, .008, GOLD()); tor(0, 0, .036, .288, .008, GOLD())
    cyl(0, 0, .03, .19, .03, mat('#8A4A1E', 0, .3, 0, 1), .01, 64, r2=.08); cyl(0, 0, .05, .035, .05, GOLD(), .01); sph(0, 0, .12, .035, GOLD())
    for i in range(4): a = i * math.pi / 2; rod((0, 0, .09), (.09 * math.cos(a), .09 * math.sin(a), .09), .011, GOLD()); sph(.095 * math.cos(a), .095 * math.sin(a), .09, .019, GOLD(), seg=16)

def halfdisc(r, y0, n=40, sq=.92): return [(r * math.cos(a), y0 - r * sq * math.sin(a)) for a in np.linspace(0, math.pi, n)]
def bj(f=0):
    for x in (-.4, .4): table_leg(x, .12)
    prism(halfdisc(.84, .40), 'z', .40, .49, WOOD(), .03); prism(halfdisc(.86, .41), 'z', .44, .465, GOLD(), .008); prism(halfdisc(.75, .36), 'z', .485, .502, mat('#1B4FA0', 0, .95, 0, 0, 'felt'), .003)
    # goldener Bogen auf dem Filz
    pr = None
    for a in np.linspace(.25, math.pi - .25, 26):
        q = (.44 * math.cos(a), .30 - .40 * math.sin(a), .503)
        if pr: rod(pr, q, .006, mat('#E9C75A', .2, .5), 8)
        pr = q
    box(0, .30, .50, .46, .09, .035, GOLD(), .012)
    for i in range(6): 
        for k in range(3): cyl(-.175 + i * .07, .28 + k * .018, .53, .027, .012, mat(CHIPC[i], 0, .4), .002, 20, rot=(1.2, 0, 0))
    box(.52, .27, .50, .13, .19, .10, BLACK(), .02); box(.52, .20, .52, .09, .04, .06, WHITE(), .004)
    card(-.05, .14, .503, .06, True); card(.05, .14, .503, -.05, back=True)
    for x, y, r in ((-.47, .02, -.5), (0, -.19, 0), (.47, .02, .5)):
        card(x - .03, y, .503, r + .1, False); card(x + .035, y - .015, .509, r - .12, True)
        chips(x * 1.24 + (.13 if x == 0 else 0), y - .10, .503, 4 if x else 6, CHIPC[0] if x < 0 else CHIPC[4] if x == 0 else CHIPC[2], .038)
    person(-.02, .66, 0, 0, shirt='#F4F1EA', legs='#141216', hair='#5A2A12', style='pony', kind='dealer', skin=SK[1], arms=1)
    for x, y, _ in SEATS['bj']: stool(x, y)
def poker(f=0):
    for x in (-.4, .4): table_leg(x, 0)
    prism(oval(1.56, 1.06, p=2.6), 'z', .40, .50, BLACK(), .045, ); prism(oval(1.58, 1.08, p=2.6), 'z', .425, .45, GOLD(), .008)
    prism(oval(1.34, .84, p=2.6), 'z', .485, .505, WOOD(), .004); prism(oval(1.16, .68, p=2.6), 'z', .50, .512, mat('#7A1026', 0, .95, 0, 0, 'felt'), .003)
    random.seed(3)
    for i in range(5): card(-.2 + i * .1, .05, .513, 0, i % 2 == 0)
    for i in range(16): a = i * 2.4; r = .016 * i ** .72; chips(.0 + r * 1.6 * math.cos(a), -.13 + r * .8 * math.sin(a), .513, 1 + (16 - i) // 4, CHIPC[i % 6], .036)
    for x, y, _ in SEATS['poker']:
        d = math.hypot(x, y); ux, uy = x / d, y / d
        rx, ry = x * .52, y * .42
        card(rx - .03, ry, .514, .15, back=True); card(rx + .03, ry, .518, -.12, back=True)
        chips(rx + (.12 if x < 0 else -.12), ry * 1.12, .513, 5, CHIPC[int((x * 7 + y * 5) % 5)], .034)
        stool(x, y, c='#1F2A44')
def bar(f=0):
    squash(.72)
    # Regal hinten
    box(0, .43, 0, 1.86, .10, 1.32, DWOOD(), .02); box(0, .375, .60, 1.70, .02, .62, mat('#FFB347', 0, .5, .55), .0)
    for z in (.60, .90): box(0, .33, z, 1.78, .13, .025, WOOD(), .006)
    box(0, .40, 1.30, 1.9, .20, .06, GOLD(), .02)
    random.seed(11); cols = ['#2E8B57', '#C8641E', '#A3142A', '#D9B13A', '#3E74C8', '#7A3FA0', '#E9E2D0']
    for z in (.625, .925):
        x = -.80
        while x < .82:
            c = random.choice(cols); h = random.uniform(.12, .17); m = mat(c, 0, .08, .25, 1)
            cyl(x, .32, z, .033, h, m, .008, 20); cyl(x, .32, z + h, .013, .055, m, 0, 12); cyl(x, .32, z + h + .05, .016, .018, GOLD(), 0, 12); x += random.uniform(.085, .12)
    squash(None); person(-.27, .16, .10, 0, shirt='#F4F1EA', legs='#141216', hair='#1A1210', kind='dealer', skin=SK[2], arms=1)
    # Tresen
    box(0, -.06, 0, 1.84, .22, .52, RED(), .02)
    for i in range(6): box(-.75 + i * .30, -.175, .08, .25, .02, .36, GOLD(), .008); box(-.75 + i * .30, -.185, .10, .21, .02, .32, mat('#8E1020', 0, .3, 0, 1), .008)
    box(0, -.07, .52, 1.92, .32, .05, WOOD(), .02); rod((-.9, -.24, .14), (.9, -.24, .14), .017, GOLD())
    for x, c in ((-.55, '#FF5A3C'), (.12, '#FFC531'), (.66, '#5BD6C0')):
        cyl(x, -.10, .57, .03, .012, CHROME(), 0, 20); cyl(x, -.10, .58, .006, .07, CHROME(), 0, 10); cyl(x, -.10, .645, .008, .065, mat(c, 0, .1, .6, 1), 0, 24, r2=.05); sph(x + .03, -.10, .72, .015, mat('#D3102A', 0, .3), seg=10)
    for x, y, _ in SEATS['bar']: stool(x, y)
def atm(f=0):
    squash(.70)
    prism([(.0, 0), (.42, 0), (.42, 1.06), (.36, 1.12), (.24, 1.12), (.06, .72), (-.08, .62), (-.08, .54), (.0, .48)], 'x', -.30, .30, mat('#1E4E9E', 0, .3, 0, 1), .025)
    for sx in (-1, 1): prism([(-.02, 0), (.43, 0), (.43, 1.08), (.365, 1.145), (.23, 1.145), (.04, .73), (-.10, .635), (-.10, .53), (-.02, .47)], 'x', sx * .305 - .018, sx * .305 + .018, CHROME(), .01)
    a, b = Vector((0, .06, .72)), Vector((0, .24, 1.12)); t = (b - a).normalized(); n = Vector((0, -t.z, t.y)); R = (math.atan2(t.z, t.y), 0, 0)
    def pl(u, v, o, w, h, d, m, bev=.008):
        x = box(0, 0, 0, w, h, d, m, bev); x.location = a + t * v + n * o + Vector((u, 0, 0)); x.rotation_euler = R; return x
    pl(0, .24, .004, .48, .30, .03, CHROME()); pl(0, .24, .014, .43, .25, .03, mat('#0C3A66', 0, .2, .5, 1))
    q = a + t * .25 + n * .034; text('€', q.x, q.y, q.z, .23, mat('#8FF0FF', 0, .4, 2.6 if f != 1 else 1.4), R, .003)
    for i in range(3):
        for j in range(3): box(-.05 + i * .05, -.055 + j * .035, .632 + j * .014, .038, .026, .016, WHITE(), .004)
    box(.17, -.045, .632, .10, .03, .012, BLACK(), .003); box(0, -.01, .30, .36, .04, .055, BLACK(), .008); box(0, -.045, .315, .24, .08, .008, mat('#7FC98F', 0, .7), .002)
    cyl(0, .33, 1.12, .165, .045, GOLD(), .012, 48, (math.pi / 2, 0, 0)).location = (0, .33, 1.27); q = text('€', 0, .295, 1.265, .22, mat('#8A5A08', .6, .4), (math.pi / 2, 0, 0), .01)
def show(f=0):
    R = 1.28
    prism(halfdisc(R, .92, 48, .78), 'z', 0, .20, DWOOD(), .02); prism(halfdisc(R + .02, .93, 48, .78), 'z', .15, .185, GOLD(), .01); prism(halfdisc(R - .05, .90, 48, .78), 'z', .19, .212, mat('#8A4F24', 0, .22, 0, 1, 'wood'), .003)
    bulbs([(R * 1.012 * math.cos(a), .925 - R * .792 * math.sin(a), .10) for a in np.linspace(.12, math.pi - .12, 23)], f % 2, .028)
    # Vorhang mit Falten
    squash(.72)
    n = 90; top = []
    pts = [(-1.36 + 2.72 * i / n, .84 + .035 * math.sin(i * .95)) for i in range(n + 1)]
    prism(pts + [(1.36, .95), (-1.36, .95)], 'z', .0, 1.42, mat('#A01226', 0, .6, 0, .15), 0)
    for sx in (-1, 1):
        pts = [(sx * (1.02 + .38 * i / 20), .74 + .04 * math.sin(i * 1.3)) for i in range(21)]
        prism(pts + [(sx * 1.40, .86), (sx * 1.02, .86)], 'z', .0, 1.42, mat('#7A0A1A', 0, .6, 0, .15), 0); tor(sx * 1.2, .80, .72, .19, .03, GOLD())
    box(0, .84, 1.40, 2.86, .24, .16, GOLD(), .04); box(0, .715, 1.425, 2.66, .02, .11, mat('#5A0812', 0, .3, 0, 1), .01)
    bulbs([(x, .70, 1.48) for x in np.linspace(-1.27, 1.27, 21)], (f + 1) % 2, .024)
    # Sängerin
    squash(None)
    person(0 + (-.05, .05, 0)[f], .35, .21, (-14, 14, 0)[f], (1, -1, 0)[f] * .7, shirt='#FF3F8E', hair='#F2C94C', style='long', kind='dress', skin=SK[4], arms=1, scale=1.12)
    cyl(0, .06, .21, .075, .015, BLACK(), .004); rod((0, .06, .21), (0, .06, .67), .012, CHROME()); sph(0, .07, .70, .036, BLACK())
    for sx in (-1, 1): box(sx * .82, .42, .21, .24, .20, .38, BLACK(), .02); cyl(sx * .82, .31, .40, .075, .03, CHROME(), .005, 32, (math.pi / 2, 0, 0)).location = (sx * .82, .32, .47); cyl(sx * .82, .31, .40, .045, .03, CHROME(), .005, 32, (math.pi / 2, 0, 0)).location = (sx * .82, .32, .30)
    for x, y, _ in SEATS['show']: stool(x, y, .24, '#5A2A86')
def boss(f=0):
    for x in (-.40, .40): cyl(x, .36, 0, .075, .02, GOLD(), .008); cyl(x, .36, 0, .018, .44, GOLD(), 0, 20); sph(x, .36, .46, .04, GOLD())
    pr = None
    for i in range(17):
        t = i / 16; q = (-.40 + .8 * t, .36, .41 - .13 * math.sin(math.pi * t))
        if pr: rod(pr, q, .017, mat('#B3142A', 0, .6), 10); sph(*q, .017, mat('#B3142A', 0, .6), seg=8)
        pr = q
    person(-.33, .16, 0, 18, shirt='#1B1A20', legs='#1B1A20', kind='boss', style='bald', hair='#2A2320', skin=SK[2], scale=1.2)

# ---------- Raum ----------
def damask():
    n = 256; y, x = np.mgrid[0:n, 0:n] / n * 2 * np.pi
    def motif(x, y): 
        r = np.cos(x) + np.cos(y); return (np.abs(r - .9 - .35 * np.cos(4 * np.arctan2(np.sin(y / 2 * 2), np.sin(x)))) < .28) | (r > 1.72)
    m = motif(x * 2, y * 2) | motif(x * 2 + np.pi, y * 2 + np.pi)
    a, b = np.array(srgb('#5C0E1C')), np.array(srgb('#7E1A2A'))
    px = np.where(m[..., None], b, a).astype(np.float32); img = bpy.data.images.new('damask', n, n, float_buffer=True); img.colorspace_settings.name = 'Linear Rec.709'; img.pixels = px.ravel(); return img
def wall(kind=0):
    H = 1.7
    w = box(0, .1, 0, 1.0, .2, H, mat('#5C0E1C', 0, .8), 0)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -.001, H / 2), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (1, H, 1)
    m = bpy.data.materials.new('d'); m.use_nodes = True; nt = m.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = damask(); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1.7, 1); tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['UV'], mp.inputs[0]); nt.links.new(mp.outputs[0], tx.inputs[0]); nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .6; o.data.materials.append(m)
    box(0, .085, H, 1.0, .25, .05, GOLD(), 0); box(0, -.01, H - .1, 1.0, .05, .10, DWOOD(), 0)
    if kind in (0, 1):
        box(0, -.02, 0, 1.0, .05, .56, WOOD(), 0); box(0, -.05, .55, 1.0, .06, .045, GOLD(), 0); box(0, -.05, 0, 1.0, .04, .10, DWOOD(), 0)
        for x in (-.25, .25): box(x, -.05, .16, .38, .02, .32, DWOOD(), .012); box(x, -.06, .19, .32, .02, .26, WOOD(), .012)
    if kind == 1:   # Wandlampe
        box(0, -.03, .92, .09, .04, .2, GOLD(), .015); rod((0, -.05, 1.0), (0, -.15, 1.03), .013, GOLD()); cyl(0, -.16, 1.03, .05, .15, mat('#FFE2A0', 0, .5, 3.2), .004, 32, r2=.085)
    if kind in (2, 3):
        dark = mat('#0B0608', 0, .9); box(0, -.012, 0, .84, .03, 1.2, GOLD(), .02); box(0, -.02, 0, .70, .03, 1.12, dark, 0)
        c = '#7A3A1C'
        for sx in (-1, 1):   # offene Flügel
            d = box(sx * .37, -.17, .02, .035, .32, 1.08, mat(c, 0, .35, 0, .8, 'wood'), .008); box(sx * .352, -.17, .62, .02, .22, .36, GOLD(), .006); box(sx * .348, -.17, .65, .02, .17, .30, mat('#3A0A12', 0, .3, .1, 1), .005); sph(sx * .335, -.29, .52, .025, GOLD(), seg=14)
        box(0, -.035, 1.235, .80, .06, .28, BLACK(), .03); g = '#FFD25A' if kind == 2 else '#5CFF9A'
        text('EIN' if kind == 2 else 'AUS', 0, -.07, 1.365, .235, mat(g, 0, .4, 3.2), (math.pi / 2, 0, 0), .008)
def floor(_=0):
    global PARENT
    random.seed(8)
    box(0, 0, -.03, 4, 4, .02, mat('#8A6A20', 1, .35), 0)
    for i in range(4):
        for j in range(4):
            dark = (i + j) % 2; m = bpy.data.materials.new('mb'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
            n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.5; n.inputs['Detail'].default_value = 9; n.inputs['Distortion'].default_value = 2.4
            tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (random.uniform(0, 50), random.uniform(0, 50), 0); mp.inputs['Rotation'].default_value = (0, 0, random.uniform(0, 6))
            r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
            A, V = ('#052219', '#0E4030') if dark else ('#0A3D2A', '#1A6148')
            e[0].position = .46; e[0].color = srgb(A); e[1].position = .54; e[1].color = srgb(A); v = e.new(.5); v.color = srgb(V)
            nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs['Vector']); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .5; b.inputs['Specular IOR Level'].default_value = .12
            box(-1.5 + i, -1.5 + j, -.02, .985, .985, .02, m, .004)

# ---------- Rendern ----------
def shoot(name, w, h, zmax, padx=.25, bot=.22, top=.12, shadow=True, straight=False, samples=96, PX=PX):
    s = bpy.context.scene; s.cycles.samples = samples
    if shadow:
        bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0)); g = bpy.context.object; g.is_shadow_catcher = True; g.name = 'catch'
    el = math.pi / 2 if straight else EL; sy, sz = math.sin(el), math.cos(el)
    W = w + 2 * padx; lo, hi = -h / 2 * sy - bot, h / 2 * sy + zmax * sz + top; Hh = hi - lo
    rx, ry = round(W * PX), round(Hh * PX); s.render.resolution_x, s.render.resolution_y = rx, ry; s.render.resolution_percentage = 100
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = W; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o
    d = Vector((0, -math.cos(el), math.sin(el))); up = Vector((0, math.sin(el), math.cos(el)))
    o.location = d * 20 + up * ((lo + hi) / 2); o.rotation_euler = (math.pi / 2 - el, 0, 0)
    s.render.filepath = f'{TMP}/{name}.png'; bpy.ops.render.render(write_still=True)
    # Anker: Pixel der linken oberen Bodenecke der Grundfläche
    json.dump({'ax': padx * PX, 'ay': (hi - h / 2 * sy) * PX, 'w': rx, 'h': ry}, open(f'{TMP}/{name}.json', 'w'))
    for x in [o] + ([bpy.data.objects['catch']] if shadow else []): bpy.data.objects.remove(x)

JOBS = {}
for k, fn, w, h, z in (('slot', slot, 1, 1, 1.0), ('roul', roul, 2, 2, .9), ('bj', bj, 2, 2, .9), ('poker', poker, 2, 2, .7), ('bar', bar, 2, 1, 1.1), ('atm', atm, 1, 1, 1.1), ('show', show, 3, 2, 1.3)):
    for f in range({'slot': 3, 'show': 3, 'atm': 2}.get(k, 1)): JOBS[f'{k}{f}'] = (lambda fn=fn, f=f: fn(f), dict(w=w, h=h, zmax=z))
JOBS['boss0'] = (boss, dict(w=1, h=1, zmax=1.0))
JOBS['rotor'] = (rotor, dict(w=.64, h=.64, zmax=0, padx=0, bot=0, top=0, shadow=False, straight=True, PX=800))
JOBS['floor'] = (floor, dict(w=4, h=4, zmax=0, padx=0, bot=0, top=0, shadow=False))
for i in range(4): JOBS[f'wall{i}'] = (lambda i=i: wall(i), dict(w=1, h=0, zmax=1.75, padx=0 if i < 2 else 0, bot=.24 if i > 1 else .04, top=.12, shadow=False))
for g, a in GUESTS.items():
    for d, ang in (('s', 0), ('n', 180), ('e', 90)):
        for i, ph in enumerate((0, 1, -1)):
            JOBS[f'{g}_{d}{i}'] = (lambda a=a, ang=ang, ph=ph: person(0, 0, 0, ang, ph, **a), dict(w=.5, h=.3, zmax=1.0 if g == 'h' else .86, padx=.03, bot=.04, top=.02, shadow=False, samples=48))

for n, (fn, kw) in JOBS.items():
    if ONLY and not any(n.startswith(o) for o in ONLY): continue
    reset(); MATS.clear(); PARENT = None; random.seed(1); fn(); shoot(n, **kw); print('OK', n, flush=True)

# ---------- Atlas ----------
if not ONLY or 'pack' in ONLY:
    ims = []
    for n in JOBS:
        im = bpy.data.images.load(f'{TMP}/{n}.png'); im.colorspace_settings.name = 'Non-Color'; W, H = im.size
        a = np.array(im.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1]; m = json.load(open(f'{TMP}/{n}.json'))
        # leeren Rand abschneiden
        if n not in ('floor',) and not n.startswith('wall'):
            ys, xs = np.where(a[..., 3] > .012); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            a = a[y0:y1, x0:x1]; m['ax'] -= int(x0); m['ay'] -= int(y0)
        ims.append((n, a, m))
    ims.sort(key=lambda t: -t[1].shape[0]); AW = 2048; x = y = rh = 0; pos = {}
    for n, a, m in ims:
        h, w = a.shape[:2]
        if x + w > AW: x = 0; y += rh + 2; rh = 0
        pos[n] = (x, y, w, h); x += w + 2; rh = max(rh, h)
    AH = y + rh; out = np.zeros((AH, AW, 4), np.float32); meta = {}
    for n, a, m in ims:
        x, y, w, h = pos[n]; out[y:y + h, x:x + w] = a; meta[n] = [x, y, w, h, round(m['ax'], 1), round(m['ay'], 1)]
    img = bpy.data.images.new('atlas', AW, AH, alpha=True); img.colorspace_settings.name = 'Non-Color'; img.alpha_mode = 'STRAIGHT'; img.pixels = out[::-1].ravel()
    bpy.context.scene.render.image_settings.file_format = 'WEBP'; bpy.context.scene.render.image_settings.color_mode = 'RGBA'; bpy.context.scene.render.image_settings.quality = 88
    img.file_format = 'WEBP'; img.filepath_raw = f'{HERE}/atlas.webp'; img.save(quality=88)
    seats = {k: [[round(x, 3), round(-y, 3), d] for x, y, d in v] for k, v in SEATS.items()}
    open(f'{HERE}/atlas.js', 'w').write('// Erzeugt von assets.py, nicht von Hand ändern. Bild: [x, y, Breite, Höhe, Anker x, Anker y]\nconst ATLAS = ' + json.dumps(meta, separators=(',', ':')) + ';\nconst SEATS = ' + json.dumps(seats, separators=(',', ':')) + ';\n')
    print('ATLAS', AW, AH, os.path.getsize(f'{HERE}/atlas.webp'))
