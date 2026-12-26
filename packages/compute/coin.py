"""One fixed Blender 4.x scene. Inputs are a quality preset and the output folder supplied by the CLI."""
import json
import math
from pathlib import Path
import re
import sys

import bpy
from mathutils import Vector

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Run only in a fresh background process without an open file")

preset, output = sys.argv[sys.argv.index("--") + 1:]
settings = json.loads(Path(__file__).with_name("profiles.json").read_text(encoding="utf-8"))[preset]
width, height, samples = settings["width"], settings["height"], settings["samples"]
target = Path(output) / "image.png"
if target.exists():
    raise ValueError("Output must be new")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = samples
scene.cycles.max_bounces = 5
# Distribution builds may omit the optional denoiser. Keep the CPU smoke test independent of it.
scene.cycles.use_denoising = preset != "draft" and bpy.app.version >= (4, 5, 0)
scene.cycles.seed = 24
scene.render.resolution_x = width
scene.render.resolution_y = height
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.color_depth = "8"
scene.render.filepath = str(target)
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    # Some distribution color profiles only expose the base AgX look.
    pass
scene.world = bpy.data.worlds.new("Midnight")
scene.world.color = (0.045, 0.057, 0.095)

pi, sin, cos = math.pi, math.sin, math.cos


def material(name, color, metallic, rough, grain=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    surf = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    surf.inputs["Base Color"].default_value = (*color, 1)
    surf.inputs["Metallic"].default_value = metallic
    surf.inputs["Roughness"].default_value = rough
    if grain:
        texture = nodes.new("ShaderNodeTexNoise")
        texture.inputs["Scale"].default_value = grain
        texture.inputs["Detail"].default_value = 3
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.12
        bump.inputs["Distance"].default_value = 0.008
        mat.node_tree.links.new(texture.outputs["Fac"], bump.inputs["Height"])
        mat.node_tree.links.new(bump.outputs["Normal"], surf.inputs["Normal"])
    return mat


gold = material("Satin gold", (0.84, 0.42, 0.058), 0.95, 0.26, 360)
bright = material("Raised fine gold", (1.0, 0.64, 0.118), 0.93, 0.20)
shadow = material("Burnished bronze", (0.22, 0.068, 0.015), 0.95, 0.30)
navy = material("Midnight enamel", (0.006, 0.017, 0.033), 0.52, 0.26, 190)
slate = material("Graphite stage", (0.016, 0.023, 0.037), 0.49, 0.34, 900)

# All minted details are built face-up around a common axis before setting the coin on its edge.
coin = bpy.data.objects.new("Quinvium", None)
scene.collection.objects.link(coin)
coin.rotation_euler.x = pi / 2 - 0.055
coin.location.z = 1.404


def finish(obj, mat, bevel=0):
    obj.parent = coin
    obj.data.materials.append(mat)
    if bevel:
        edge = obj.modifiers.new("Soft milled edges", "BEVEL")
        edge.width = bevel
        edge.segments = 3
        edge.harden_normals = True
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj


def disk(radius, depth, z, mat, bevel):
    bpy.ops.mesh.primitive_cylinder_add(vertices=192, radius=radius, depth=depth, location=(0, 0, z))
    finish(bpy.context.object, mat, bevel)


def ring(radius, tube, z, mat):
    bpy.ops.mesh.primitive_torus_add(major_segments=192, minor_segments=12,
                                    major_radius=radius, minor_radius=tube, location=(0, 0, z))
    obj = finish(bpy.context.object, mat)
    for face in obj.data.polygons:
        face.use_smooth = True


def marks(name, count, radius, length, thickness, depth, z, mat):
    # One indexed mesh per band of reeds. No per-tooth subdivision.
    vertices, faces = [], []
    for i in range(count):
        a = i * 2 * pi / count
        index = len(vertices)
        for h in [-depth / 2, depth / 2]:
            for dx, dy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
                x, y = radius + dx * length / 2, dy * thickness / 2
                vertices.append((x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z + h))
        for quad in [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
            faces.append(tuple(index + j for j in quad))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    finish(obj, mat, min(0.003, thickness / 4))


disk(1.39, 0.226, 0, shadow, 0.015)
marks("Reeded edge", 196, 1.389, 0.024, 0.025, 0.208, 0, gold)
disk(1.4, 0.045, -0.123, gold, 0.014)
disk(1.4, 0.049, 0.124, gold, 0.014)
disk(1.253, 0.013, 0.150, navy, 0.004)
disk(1.012, 0.025, 0.157, gold, 0.007)
disk(0.973, 0.015, 0.174, navy, 0.006)
ring(1.359, 0.018, 0.154, bright)
ring(1.259, 0.009, 0.156, bright)
ring(1.013, 0.018, 0.164, bright)
ring(0.937, 0.005, 0.184, gold)
marks("Outer engraved track", 128, 1.309, 0.053, 0.014, 0.01, 0.151, shadow)
marks("Points of light", 64, 0.897, 0.036, 0.009, 0.008, 0.182, gold)

# Read only numeric contour coordinates from the repository's fixed polygon logo.
svg = (Path(__file__).resolve().parents[1] / "website" / "src" / "logo.svg").read_text(encoding="utf-8")
path = re.search(r'<path[^>]+ d="([MLZ0-9. ]+)"', svg).group(1)
for outline in re.findall(r"M([^Z]+)Z", path):
    points = [[float(x) for x in pair.split()] for pair in outline.split("L")]
    shape = bpy.data.curves.new("Quinvium mark", "CURVE")
    shape.dimensions = "2D"
    shape.fill_mode = "BOTH"
    shape.extrude = 0.029
    shape.bevel_depth = 0.008
    shape.bevel_resolution = 4
    poly = shape.splines.new("POLY")
    poly.points.add(len(points) - 1)
    for pt, (x, y) in zip(poly.points, points):
        pt.co = ((x - 32) * 0.025, (32 - y) * 0.025, 0, 1)
    poly.use_cyclic_u = True
    logo = bpy.data.objects.new("Quinvium mark", shape)
    scene.collection.objects.link(logo)
    logo.location.z = 0.206
    finish(logo, bright)


def inscription(label, size, spacing, bottom=False):
    for i, character in enumerate(label):
        if character == " ":
            continue
        angle = (i - (len(label) - 1) / 2) * spacing
        font = bpy.data.curves.new("Inscription", "FONT")
        font.body = character
        font.size = size
        font.extrude = 0.0045
        font.bevel_depth = 0.0015
        font.align_x = "CENTER"
        font.align_y = "CENTER"
        obj = bpy.data.objects.new(character, font)
        scene.collection.objects.link(obj)
        obj.location = (1.133 * sin(angle), 1.133 * cos(angle) * (-1 if bottom else 1), 0.161)
        obj.rotation_euler.z = angle if bottom else -angle
        finish(obj, bright)


inscription("QUINVIUM", 0.203, 0.185)
inscription("PROOF OF WORK", 0.142, 0.135, bottom=True)
for sign in (-1, 1):
    for i in range(-3, 4):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.034 if i == 0 else 0.014,
                                            location=(1.132 * sign * cos(i * 0.12), 1.132 * sin(i * 0.12), 0.16))
        finish(bpy.context.object, bright)

bpy.ops.mesh.primitive_plane_add(size=70, location=(0, 0, 0))
bpy.context.object.data.materials.append(slate)


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def softbox(name, xyz, energy, color, w, h, point=(0, 0, 1.34)):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.energy, data.color, data.size, data.size_y = energy, color, w, h
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = xyz
    aim(obj, point)


softbox("Key", (-3.5, -4.7, 4.4), 550, (1.0, 0.87, 0.63), 2.1, 4.3)
softbox("Large bounce", (2.4, -4.5, 2.4), 180, (0.87, 0.93, 1.0), 2.8, 3.0)
softbox("Edge", (3.4, 0.3, 3.4), 490, (1.0, 0.64, 0.28), 0.45, 4.0)
softbox("Blue wash", (-2.3, 3.9, 3), 950, (0.24, 0.52, 1.0), 3.7, 1.9, (0, 1.8, 0))
softbox("Crown", (0, 0.3, 5.3), 270, (0.96, 0.98, 1.0), 3.2, 0.5)

bpy.ops.object.camera_add(location=(3.45, -8.45, 2.77))
camera = bpy.context.object
camera.data.lens = 55
aim(camera, (0, 0, 1.35))
scene.camera = camera
bpy.ops.render.render(write_still=True)
