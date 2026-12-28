"""Models for the shop, in pixels: one Blender unit is one art pixel. X is right, Y is away from us, Z is up."""
import math
import random
import bpy
import numpy as np

PITCH = math.radians(30)
MATERIALS = []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATERIALS.clear()
    setup()


def add(mesh, mat, smooth=True, bias=0.0):
    """`mat` is a material name in pixels.py. Each object gets its own number, so its outline can be found later."""
    ob = bpy.data.objects.new(mat, mesh)
    bpy.context.collection.objects.link(ob)
    MATERIALS.append((mat, bias))
    ob.pass_index = len(MATERIALS)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    return ob


def mesh(verts, faces, mat, smooth=False, bias=0.0):
    m = bpy.data.meshes.new(mat)
    m.from_pydata([tuple(v) for v in verts], [], faces)
    m.update()
    return add(m, mat, smooth, bias)


def box(mat, x, y, z, w, d, h, bias=0.0):
    """Corner at x, y, z."""
    v = [(x + i * w, y + j * d, z + k * h) for k in (0, 1) for j in (0, 1) for i in (0, 1)]
    return mesh(v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], mat, False, bias)


def lathe(mat, x, y, z, profile, sides=40, bias=0.0, squash=1.0):
    """Turns a list of (radius, height) round a vertical axis."""
    v, f = [], []
    for r, h in profile:
        v += [(x + r * math.cos(a * math.tau / sides), y + squash * r * math.sin(a * math.tau / sides), z + h) for a in range(sides)]
    for i in range(len(profile) - 1):
        for a in range(sides):
            b = (a + 1) % sides
            f.append((i * sides + a, i * sides + b, (i + 1) * sides + b, (i + 1) * sides + a))
    if profile[0][0] > 0.01:
        f.append(tuple(range(sides))[::-1])
    if profile[-1][0] > 0.01:
        f.append(tuple(range((len(profile) - 1) * sides, len(profile) * sides)))
    return mesh(v, f, mat, True, bias) if len(profile) > 6 else mesh(v, f, mat, False, bias)


def cyl(mat, x, y, z, r, h, r2=None, **k):
    return lathe(mat, x, y, z, [(r, 0), (r if r2 is None else r2, h)], **k)


def ball(mat, x, y, z, r, squash=1.0, **k):
    return lathe(mat, x, y, z, [(r * math.cos(t * math.pi / 14 - math.pi / 2), squash * r * math.sin(t * math.pi / 14 - math.pi / 2)) for t in range(15)], **k)


def tube(mat, points, r=1.0, closed=False, bias=0.0):
    c = bpy.data.curves.new(mat, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", r, 2
    s = c.splines.new("POLY")
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points):
        p.co = (*q, 1)
    s.use_cyclic_u = closed
    o = bpy.data.objects.new(mat, c)
    bpy.context.collection.objects.link(o)
    m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    return add(m, mat, True, bias)


def arc(cx, cy, cz, rx, rz, a0, a1, n=20, ry=0.0):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n)), cz + rz * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def leaf(verts, faces, at, out, length, width, droop=0.3):
    """One pointed leaf, folded along its middle."""
    out = np.array(out, float)
    out /= np.linalg.norm(out)
    side = np.cross(out, (0, 0, 1.0))
    side = side / (np.linalg.norm(side) or 1)
    up = np.cross(side, out)
    n = len(verts)
    at = np.array(at, float)
    for t, w in ((0, 0), (0.35, 1), (0.7, 0.75), (1, 0)):
        mid = at + out * length * t - np.array((0, 0, droop * length * t * t))
        verts += [mid - side * w * width / 2 + up * w * width * 0.15, mid, mid + side * w * width / 2 + up * w * width * 0.15]
    for i in range(3):
        a = n + i * 3
        faces += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]


def bush(mat, x, y, z, r, count, length=11, width=6, seed=1, flat=0.9, droop=0.35):
    """A crown of leaves in three brightness groups, so every leaf keeps its own edge."""
    rnd = random.Random(seed)
    for group in range(6):
        v, f = [], []
        for _ in range(count // 6):
            a, b = rnd.uniform(0, math.tau), math.asin(rnd.uniform(-0.5, 1))
            d = (math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))
            k = rnd.uniform(0.35, 1) * r
            leaf(v, f, (x + d[0] * k, y + d[1] * k, z + d[2] * k * flat), (d[0] + rnd.uniform(-0.4, 0.4), d[1], d[2] * 0.6 + rnd.uniform(-0.3, 0.3)), length * rnd.uniform(0.75, 1.2), width * rnd.uniform(0.8, 1.2), droop)
        mesh(v, f, mat, False, (group % 3 - 1) * 0.5)


def vine(mat, x, y, z, length, seed=1, sway=5):
    rnd = random.Random(seed)
    phase = rnd.uniform(0, 6)
    path = [(x + math.sin(i * 0.5 + phase) * sway * i / 12, y - 1, z - i * length / 12) for i in range(13)]
    tube("stem", path, 0.5)
    for g in range(2):
        v, f = [], []
        for i in range(1, 13):
            if i % 2 == g:
                s = 1 if i % 4 < 2 else -1
                leaf(v, f, path[i], (s, -0.6, -0.35), 7, 5, 0.2)
        mesh(v, f, mat, False, 0.6 if g else -0.2)


def setup(scale=4):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.samples, c.use_denoising, c.max_bounces = 1, False, 0
    c.pixel_filter_type, c.filter_width = "BOX", 0.01
    r = s.render
    r.film_transparent, r.use_persistent_data = True, True
    s.view_settings.view_transform = "Raw"
    r.image_settings.file_format, r.image_settings.color_depth, r.image_settings.color_mode = "OPEN_EXR", "32", "RGBA"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    s.collection.objects.link(cam)
    cam.data.type, cam.data.clip_end = "ORTHO", 6000
    s.camera = cam
    lamp = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    s.collection.objects.link(lamp)
    lamp.data.energy, lamp.data.angle = math.pi, 0
    for kind in ("position", "normal", "index", "light", "ao"):
        m = bpy.data.materials.new(kind)
        m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links
        n.clear()
        out = n.new("ShaderNodeOutputMaterial")
        if kind == "light":
            d = n.new("ShaderNodeBsdfDiffuse")
            d.inputs[0].default_value = (1, 1, 1, 1)
            l.new(d.outputs[0], out.inputs[0])
            continue
        e = n.new("ShaderNodeEmission")
        l.new(e.outputs[0], out.inputs[0])
        if kind in ("position", "normal"):
            g = n.new("ShaderNodeNewGeometry")
            l.new(g.outputs["Position" if kind == "position" else "Normal"], e.inputs[0])
        elif kind == "index":
            i = n.new("ShaderNodeObjectInfo")
            l.new(i.outputs["Object Index"], e.inputs[0])
        else:
            a = n.new("ShaderNodeAmbientOcclusion")
            a.samples = 32
            a.inputs["Distance"].default_value = 16
            l.new(a.outputs["AO"], e.inputs[0])


def shoot(kind, region, pitch=PITCH, scale=4, sun=None):
    """One pass over a region of the picture: left, bottom, width, height, in art pixels."""
    from mathutils import Vector

    left, bottom, width, height = region
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = width * scale, height * scale
    cam = s.camera
    cam.data.ortho_scale = max(width, height)
    cam.rotation_euler = (math.pi / 2 - pitch, 0, 0)
    cam.location = np.array((left + width / 2, 0, (bottom + height / 2) / math.cos(pitch))) - 2500 * np.array((0, math.cos(pitch), -math.sin(pitch)))
    if sun:
        bpy.data.objects["sun"].rotation_euler = Vector(sun).to_track_quat("-Z", "Y").to_euler()
    s.view_layers[0].material_override = bpy.data.materials[kind]
    import os
    import tempfile

    f = os.path.join(tempfile.gettempdir(), f"chatukcha-{os.getpid()}.exr")
    s.render.filepath = f
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f)
    im.colorspace_settings.name = "Non-Color"
    px = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(px)
    px = px.reshape(im.size[1], im.size[0], 4)[::-1].copy()
    bpy.data.images.remove(im)
    os.remove(f)
    return px


def capture(path, region, suns, pitch=PITCH, scale=4):
    """Everything the pixel stage needs: where each point is, which way it faces, whose it is, and its sunlight."""
    d = {k: shoot(k, region, pitch, scale) for k in ("position", "normal", "index", "ao")}
    lights = {f"light-{n}": shoot("light", region, pitch, scale, v)[..., 0].astype(np.float16) for n, v in suns.items()}
    np.savez(path, scale=scale, region=np.array(region), pitch=pitch, names=np.array([m[0] for m in MATERIALS]), bias=np.array([m[1] for m in MATERIALS]), position=d["position"][..., :3], normal=d["normal"][..., :3].astype(np.float16), index=d["index"][..., 0].astype(np.uint16), ao=d["ao"][..., 0].astype(np.float16), **lights)


def quad(mat, points, bias=0.0):
    """A flat, camera-facing shape. Points run round its edge."""
    return mesh(points, [tuple(range(len(points)))], mat, False, bias)


def disc(mat, x, y, z, r, thick=1.5, bias=0.0, sides=48):
    """A plate standing upright against the wall."""
    v = [(x + r * math.cos(a * math.tau / sides), y + k * thick, z + r * math.sin(a * math.tau / sides)) for k in (0, 1) for a in range(sides)]
    f = [tuple(range(sides)), tuple(range(sides, 2 * sides))[::-1]] + [(a, a + sides, (a + 1) % sides + sides, (a + 1) % sides) for a in range(sides)]
    return mesh(v, f, mat, False, bias)
