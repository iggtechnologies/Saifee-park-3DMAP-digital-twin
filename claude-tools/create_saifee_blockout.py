# Saifee Park & Surroundings — first schematic 3D blockout
# Generated from map_analysis.md. All geometry is APPROXIMATE.
# Run in Blender: Scripting workspace > Open > this file > Run Script.
# Outputs: Saifee_Park_Blockout.blend and Saifee_Park_Blockout.glb
#
# Coordinate convention:
# - Source report uses normalized (x,y), origin top-left, north up.
# - Scene uses X east/right, Y north/up, Z height.
# - Map sheet is represented as 100 x 77 scene units (NOT verified metres).
#
# Important:
# - This is a labelled blockout, not a surveyed or photorealistic reconstruction.
# - Roads, zone boundaries, footprints, and heights are approximate placeholders.
# - Text-only landmarks are markers, not fabricated building footprints.

import bpy
import math
from mathutils import Vector

# -------------------- RESET --------------------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for datablocks in (bpy.data.collections,):
    for block in list(datablocks):
        if block.name != "Collection":
            try:
                datablocks.remove(block)
            except:
                pass

scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

# -------------------- CONFIG --------------------
MAP_W = 100.0
MAP_H = 77.0
ROAD_WIDTH = 1.25       # placeholder width; not measured
ROAD_Z = 0.10
ZONE_Z = 0.015
BUILDING_BASE_Z = 0.12
PLACEHOLDER_HEIGHT = 2.2
LABEL_Z = 0.25

# -------------------- COLLECTIONS --------------------
def get_collection(name):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        scene.collection.children.link(col)
    return col

COL_GROUND = get_collection("00_Ground")
COL_ROADS = get_collection("01_Roads_APPROX")
COL_ZONES = get_collection("02_Zones_APPROX")
COL_BUILDINGS = get_collection("03_Building_Blockouts")
COL_LANDMARKS = get_collection("04_Landmarks_and_Points")
COL_LABELS = get_collection("05_Labels")
COL_GUIDES = get_collection("06_Intersections_and_Exits")
COL_LIGHTS = get_collection("07_Cameras_and_Lights")

def move_to_collection(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

# -------------------- MATERIALS --------------------
def mat(name, color, roughness=0.85):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1.0)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
    return m

MATS = {
    "ground": mat("Ground | warm neutral", (0.48, 0.47, 0.43)),
    "road": mat("Road | asphalt placeholder", (0.12, 0.13, 0.14)),
    "road_edge": mat("Road edge | light grey", (0.32, 0.33, 0.33)),
    "BURHANI": mat("Zone | BURHANI", (0.38, 0.20, 0.58)),
    "ZAINEE": mat("Zone | ZAINEE", (0.40, 0.72, 0.84)),
    "JAMALI": mat("Zone | JAMALI", (0.57, 0.58, 0.60)),
    "FATEMI": mat("Zone | FATEMI", (0.91, 0.60, 0.23)),
    "SAIFEE": mat("Zone | SAIFEE", (0.48, 0.48, 0.82)),
    "BADRI": mat("Zone | BADRI", (0.32, 0.62, 0.38)),
    "EZZI": mat("Zone | EZZI", (0.87, 0.43, 0.59)),
    "building": mat("Building | placeholder", (0.78, 0.75, 0.67)),
    "building_low": mat("Building | low confidence", (0.91, 0.72, 0.39)),
    "landmark": mat("Landmark | placeholder", (0.83, 0.80, 0.65)),
    "open": mat("Open area | unverified", (0.67, 0.72, 0.55)),
    "marker": mat("Marker | bright", (0.95, 0.22, 0.08)),
    "label": mat("Label | dark", (0.025, 0.025, 0.025)),
}

# -------------------- COORDINATE HELPERS --------------------
def xy(nx, ny):
    """Convert normalized report coordinates to scene X,Y."""
    return ((nx - 0.5) * MAP_W, (0.5 - ny) * MAP_H)

def make_text(body, nx, ny, size=0.85, collection=COL_LABELS, z=LABEL_Z):
    x, y = xy(nx, ny)
    curve = bpy.data.curves.new("Text_" + body.replace(" ", "_"), type='FONT')
    curve.body = body
    curve.size = size
    curve.extrude = 0.006
    obj = bpy.data.objects.new("label_" + body.replace(" ", "_"), curve)
    collection.objects.link(obj)
    obj.location = (x, y, z)
    obj.rotation_euler = (0, 0, 0)
    curve.materials.append(MATS["label"])
    return obj

def make_cube(name, nx, ny, sx, sy, height, material, collection=COL_BUILDINGS, z=BUILDING_BASE_Z):
    x, y = xy(nx, ny)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + height/2))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (sx, sy, height)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    move_to_collection(obj, collection)
    obj.data.materials.append(material)
    obj["source"] = "Approximate normalized position from map_analysis.md"
    obj["height_status"] = "PLACEHOLDER — not measured"
    return obj

def make_polygon(name, coords, material, collection=COL_ZONES, z=ZONE_Z):
    verts = []
    for nx, ny in coords:
        x, y = xy(nx, ny)
        verts.append((x, y, z))
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata(verts, [], [list(range(len(verts)))])
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj["geometry_status"] = "Approximate schematic zone outline"
    return obj

def make_road(name, points, width=ROAD_WIDTH):
    curve = bpy.data.curves.new(name + "_curve", type='CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 16
    curve.bevel_depth = width / 2
    curve.bevel_resolution = 3
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for bp, p in zip(spline.bezier_points, points):
        x, y = xy(*p)
        bp.co = (x, y, ROAD_Z)
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, curve)
    COL_ROADS.objects.link(obj)
    curve.materials.append(MATS["road"])
    obj["width_status"] = "PLACEHOLDER — road width not present in source"
    return obj

def make_marker(name, nx, ny, radius=0.55, height=0.45):
    x, y = xy(nx, ny)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=height,
                                        location=(x, y, height/2 + 0.06))
    obj = bpy.context.object
    obj.name = name
    move_to_collection(obj, COL_GUIDES)
    obj.data.materials.append(MATS["marker"])
    return obj

# -------------------- GROUND --------------------
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, -0.08))
ground = bpy.context.object
ground.name = "Ground_Plane_100x77_APPROX"
ground.dimensions = (MAP_W, MAP_H, 1)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
move_to_collection(ground, COL_GROUND)
ground.data.materials.append(MATS["ground"])

# -------------------- ZONE OUTLINES --------------------
# Boundaries are broad illustrative polygons inferred from the report,
# not traced cadastral boundaries.
zone_polys = {
    "zone_BURHANI_APPROX": (MATS["BURHANI"], [
        (0.14,0.16),(0.38,0.13),(0.43,0.32),(0.34,0.42),(0.18,0.38)]),
    "zone_ZAINEE_APPROX": (MATS["ZAINEE"], [
        (0.17,0.38),(0.39,0.39),(0.40,0.57),(0.23,0.61),(0.16,0.52)]),
    "zone_JAMALI_APPROX": (MATS["JAMALI"], [
        (0.38,0.32),(0.61,0.31),(0.64,0.51),(0.51,0.58),(0.38,0.51)]),
    "zone_FATEMI_APPROX": (MATS["FATEMI"], [
        (0.27,0.57),(0.56,0.56),(0.59,0.72),(0.30,0.72)]),
    "zone_SAIFEE_APPROX": (MATS["SAIFEE"], [
        (0.17,0.57),(0.31,0.59),(0.29,0.81),(0.15,0.84),(0.11,0.72)]),
    "zone_BADRI_APPROX": (MATS["BADRI"], [
        (0.06,0.64),(0.18,0.66),(0.20,0.84),(0.10,0.88),(0.05,0.77)]),
    "zone_EZZI_APPROX": (MATS["EZZI"], [
        (0.58,0.12),(0.94,0.12),(0.96,0.87),(0.82,0.93),
        (0.61,0.84),(0.57,0.60),(0.63,0.38)]),
}
for name, (material, poly) in zone_polys.items():
    make_polygon(name, poly, material)

# -------------------- ROAD NETWORK --------------------
# All centrelines are schematic interpretations of report descriptions.
roads = [
    ("road_Hasanat_High_School_diagonal", [(0.36,0.42),(0.48,0.33),(0.62,0.27),(0.78,0.19),(0.89,0.14)]),
    ("road_Burhani_to_Shivaji_Nagar", [(0.37,0.34),(0.35,0.25),(0.37,0.14)]),
    ("road_Central_NS_spine", [(0.48,0.33),(0.55,0.42),(0.55,0.56),(0.56,0.73),(0.50,0.88)]),
    ("road_Shiv_Sena_Gali", [(0.49,0.40),(0.60,0.40),(0.69,0.40)]),
    ("road_Shiv_Sena_X_Lane", [(0.60,0.40),(0.63,0.34),(0.67,0.29)]),
    ("road_Saifee_Masjid", [(0.17,0.80),(0.25,0.74),(0.31,0.67),(0.40,0.64),(0.48,0.66),(0.56,0.73)]),
    ("road_Southwest_branch", [(0.13,0.73),(0.22,0.69),(0.28,0.69),(0.36,0.73)]),
    ("road_Ezzi_east_ring", [(0.89,0.14),(0.94,0.32),(0.95,0.58),(0.92,0.78),(0.83,0.90)]),
    ("road_Ezzi_south_ring", [(0.83,0.90),(0.69,0.89),(0.59,0.83),(0.56,0.73)]),
    ("road_Ezzi_west_edge", [(0.56,0.73),(0.58,0.55),(0.60,0.40),(0.62,0.27)]),
    ("road_Pipeline_exit", [(0.20,0.52),(0.28,0.49),(0.38,0.45)]),
]
for name, pts in roads:
    make_road(name, pts)

# Gate loop: approximate teardrop/drop-off loop from report description.
make_road("road_Saifee_Park_Gate_loop",
          [(0.53,0.71),(0.55,0.68),(0.59,0.68),(0.61,0.72),(0.59,0.76),(0.55,0.76),(0.53,0.71)],
          width=0.95)

# -------------------- INTERSECTIONS AND EXITS --------------------
intersections = {
    "INT_I1_Hasanat_x_spine": (0.48,0.33),
    "INT_I2_ShivSena_triple": (0.60,0.38),
    "INT_I3_ShivSena_x_spine": (0.55,0.42),
    "INT_I4_Saifee_Park_Gate": (0.55,0.72),
    "INT_I5_Marol_Maroshi_exit": (0.89,0.14),
    "INT_I6_St_John_exit": (0.50,0.88),
    "INT_I7_Jalaram_exit": (0.83,0.90),
    "INT_I8_Burhani_corner": (0.39,0.34),
    "INT_I9_Pipeline_exit": (0.20,0.52),
    "INT_I10_SW_branch": (0.28,0.69),
}
for name, p in intersections.items():
    make_marker(name, *p, radius=0.28, height=0.24)

exit_labels = [
    ("Towards Shivaji Nagar",0.37,0.12),
    ("Towards Marol Maroshi Road",0.91,0.105),
    ("Towards Jalaram",0.85,0.93),
    ("Towards St. John",0.48,0.92),
    ("Towards Marol Pipeline Road",0.12,0.52),
]
for text, nx, ny in exit_labels:
    make_text(text, nx, ny, size=0.65)

# -------------------- BUILDING BLOCKOUTS --------------------
# Footprint sizes are deliberately generic placeholders.
# Coordinates are from report inventory; no exact dimensions are claimed.
building_data = [
    # BURHANI
    ("BURHANI_Maimoon",0.31,0.21,3.2,1.8,"building"),
    ("BURHANI_Gabajiwala",0.28,0.25,3.0,1.7,"building"),
    ("BURHANI_New_Taheri",0.23,0.27,3.2,1.8,"building"),
    ("BURHANI_New_Jamali",0.20,0.31,3.0,1.7,"building"),
    ("BURHANI_Hatimi",0.26,0.37,3.0,1.7,"building"),
    ("BURHANI_Burhani",0.30,0.38,3.0,1.7,"building"),
    ("BURHANI_Mufaddal",0.35,0.39,3.0,1.7,"building"),
    ("BURHANI_Nafees",0.39,0.41,3.0,1.7,"building"),
    # ZAINEE
    ("ZAINEE_Qutbi",0.28,0.40,2.7,1.7,"building"),
    ("ZAINEE_Shamik",0.33,0.46,2.8,1.7,"building"),
    ("ZAINEE_Al_Burhan",0.38,0.45,3.5,2.0,"building"),
    ("ZAINEE_Zainee",0.25,0.52,4.0,2.2,"building"),
    # JAMALI
    ("JAMALI_Old_Jamali",0.42,0.39,3.2,1.8,"building"),
    ("JAMALI_Fatema",0.43,0.47,3.0,1.8,"building"),
    ("JAMALI_Rafea",0.48,0.48,3.0,1.8,"building"),
    ("JAMALI_Safavi",0.55,0.34,3.2,1.8,"building"),
    ("JAMALI_Tashyeed",0.58,0.46,3.2,1.8,"building"),
    # FATEMI strip proxies: no distinct building boundaries in source
    ("FATEMI_Ghurfat_PROXY",0.31,0.64,4.0,1.8,"building_low"),
    ("FATEMI_Maskan_PROXY",0.38,0.65,4.0,1.8,"building_low"),
    ("FATEMI_Shikkat_PROXY",0.45,0.67,4.0,1.8,"building_low"),
    ("FATEMI_Al_Duvairat_PROXY",0.51,0.67,3.4,1.8,"building_low"),
    ("FATEMI_Mubarak_PROXY",0.51,0.59,3.4,2.0,"building_low"),
    # SAIFEE
    ("SAIFEE_Yamani",0.23,0.60,3.2,1.8,"building"),
    ("SAIFEE_Mohammedi",0.28,0.69,3.2,1.8,"building"),
    ("SAIFEE_Al_Taheri",0.23,0.76,3.2,1.8,"building"),
    # BADRI
    ("BADRI_Fakhri",0.12,0.67,3.0,1.7,"building"),
    ("BADRI_Saifee",0.10,0.74,3.0,1.7,"building"),
    ("BADRI_Burj_Burhan",0.17,0.80,3.0,1.7,"building"),
]
for name, nx, ny, sx, sy, mkey in building_data:
    obj = make_cube(name, nx, ny, sx, sy, PLACEHOLDER_HEIGHT,
                    MATS[mkey])
    obj["footprint_status"] = "APPROXIMATE proxy footprint"
    obj["confidence"] = "Medium" if mkey == "building" else "Low"

# -------------------- IMPORTANT LANDMARKS --------------------
# These are intentionally generic volumes/markers; no facade claims.
masjid = make_cube("LANDMARK_Saifee_Masjid_PROXY",0.43,0.59,5.2,4.0,3.2,
                   MATS["landmark"], COL_LANDMARKS)
masjid["identity_status"] = "Map label + pasted thumbnail; footprint unknown"
make_text("SAIFEE MASJID",0.405,0.565, size=0.85)

jamea = make_cube("LANDMARK_Al_Jamea_tus_Saifiyah_PROXY",0.34,0.23,7.0,5.0,4.0,
                  MATS["landmark"], COL_LANDMARKS)
jamea["identity_status"] = "Pasted campus image only; footprint unknown"
make_text("AL JAMEA TUS SAIFIYAH",0.27,0.19, size=0.75)

gate = make_marker("LANDMARK_Saifee_Park_Gate",0.56,0.73, radius=0.72, height=0.55)
make_text("SAIFEE PARK GATE",0.56,0.745, size=0.75)

# Text-only / uncertain Ezzi labels: point markers, not building volumes.
ezzi_points = [
    ("S.P. Tutorail",0.72,0.28),
    ("Bhd. Frankie Video",0.80,0.20),
    ("Opp. Frankie Video",0.88,0.18),
    ("Decent Tailor",0.67,0.43),
    ("Kohinoor Bakery",0.78,0.43),
    ("Opp. Al Muffadal",0.67,0.53),
    ("Bazaar Area 1",0.68,0.70),
    ("Bazaar Area 2",0.75,0.75),
    ("Gurunanak",0.76,0.86),
    ("Hasanat High School",0.50,0.30),
]
for name, nx, ny in ezzi_points:
    make_marker("POINT_" + name.replace(" ","_"), nx, ny, radius=0.22, height=0.18)
    make_text(name, nx, ny-0.012, size=0.60)

# Open area proxies (not confirmed as parks/parking).
make_polygon("OPEN_AREA_Bazaar_1_UNVERIFIED",
             [(0.64,0.66),(0.72,0.65),(0.73,0.73),(0.66,0.75)],
             MATS["open"], COL_LANDMARKS, z=0.035)
make_polygon("OPEN_AREA_Bazaar_2_UNVERIFIED",
             [(0.72,0.72),(0.80,0.72),(0.81,0.80),(0.74,0.81)],
             MATS["open"], COL_LANDMARKS, z=0.035)

# -------------------- ZONE LABELS --------------------
zone_label_positions = [
    ("BURHANI",0.25,0.17),("ZAINEE",0.19,0.47),("JAMALI",0.45,0.30),
    ("FATEMI",0.37,0.58),("SAIFEE",0.18,0.83),("BADRI",0.07,0.86),
    ("EZZI",0.88,0.34)
]
for name, nx, ny in zone_label_positions:
    make_text(name, nx, ny, size=1.35, z=0.20)

# -------------------- SCENE TEXT / METADATA --------------------
scene["project"] = "Saifee Park & Surroundings — first schematic blockout"
scene["source"] = "map_analysis.md based on ColonyMAP.pdf + street_view.png only"
scene["scale_status"] = "UNVERIFIED — 100 x 77 scene units are not confirmed metres"
scene["geometry_status"] = "Approximate blockout; verify against original map and ground references"
scene["excluded_source"] = "AtrafMAP.pdf intentionally not used"

# Add a small north arrow and scale warning text.
make_text("N",0.965,0.045,size=1.2,z=0.3)
make_text("SCHEMATIC BLOCKOUT | SCALE NOT VERIFIED",0.02,0.035,size=0.72,z=0.3)

# -------------------- CAMERA / LIGHTS --------------------
bpy.ops.object.camera_add(location=(0,-72,88))
camera = bpy.context.object
camera.name = "Camera_Aerial"
camera.rotation_euler = (math.radians(38), 0, 0)
# Aim camera at scene centre.
direction = Vector((0,0,0)) - camera.location
camera.rotation_euler = direction.to_track_quat('-Z','Y').to_euler()
camera.data.lens = 48
scene.camera = camera
move_to_collection(camera, COL_LIGHTS)

bpy.ops.object.light_add(type='AREA', location=(0,-10,75))
key = bpy.context.object
key.name = "Light_Area"
key.data.energy = 9500
key.data.shape = 'DISK'
key.data.size = 65
move_to_collection(key, COL_LIGHTS)

# Set viewport to material colour and frame the scene.
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.region_3d.view_distance = 125
        area.spaces.active.region_3d.view_location = (0,0,0)
        area.spaces.active.region_3d.view_perspective = 'PERSP'
        area.spaces.active.shading.type = 'MATERIAL'

scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.render.resolution_x = 1600
scene.render.resolution_y = 1200
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = "//Saifee_Park_Blockout_preview.png"

# Select ground last? Select nothing and leave camera view available.
bpy.ops.object.select_all(action='DESELECT')

# -------------------- SAVE + EXPORT --------------------
# Save next to this script if Blender provides the script filepath.
blend_dir = bpy.path.abspath("//")
blend_path = blend_dir + "Saifee_Park_Blockout.blend"
glb_path = blend_dir + "Saifee_Park_Blockout.glb"

bpy.ops.wm.save_as_mainfile(filepath=blend_path)

# Export selected scene objects to GLB.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath=glb_path,
    export_format='GLB',
    use_selection=False,
    export_apply=True
)

print("\\n==============================================")
print("SAIFEE PARK BLOCKOUT GENERATED")
print("BLEND:", blend_path)
print("GLB:  ", glb_path)
print("All positions/heights/widths are approximate.")
print("==============================================\\n")
