"""Renders public/samples/sample-walkthrough.mp4 (H.264) with Blender from the SAMPLE room model.

SAMPLE CONTENT: a synthetic fly-through of tools/make-samples.mjs boxes, not footage of any real place.
usage:  blender --background --python tools/make_sample_video.py
"""
import math
import os

import bpy

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
samples = os.path.join(root, "public", "samples")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(samples, "sample-ground.glb"))

scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
shading = scene.display.shading
shading.light = "STUDIO"
shading.color_type = "MATERIAL"
scene.render.resolution_x, scene.render.resolution_y = 640, 360
scene.render.fps = 12
scene.frame_start, scene.frame_end = 1, 72  # 6 seconds

# Blender is Z-up; glTF import converts Y-up -> Z-up: glTF (x, y, z) -> Blender (x, -z, y)
def gl(x, y, z):
    return (x, -z, y)

cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 18
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
path = [(1, gl(-3.6, 1.5, 1.4), 200), (30, gl(-1.5, 1.5, 0.8), 270), (45, gl(0.6, 1.5, 0.65), 270), (72, gl(3.2, 1.5, 0.4), 250)]
for frame, loc, yaw in path:
    cam.location = loc
    # look along the room: base rotation (90deg about X) then yaw about Z
    cam.rotation_euler = (math.radians(88), 0, math.radians(yaw))
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_euler", frame=frame)

# Blender 5: video output is selected through media_type first (older versions: file_format only).
if hasattr(scene.render.image_settings, "media_type"):
    scene.render.image_settings.media_type = "VIDEO"
scene.render.image_settings.file_format = "FFMPEG"
scene.render.ffmpeg.format = "MPEG4"
scene.render.ffmpeg.codec = "H264"
scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
scene.render.ffmpeg.audio_codec = "NONE"
scene.render.filepath = os.path.join(samples, "sample-walkthrough.mp4")
bpy.ops.render.render(animation=True)
print("RENDERED", scene.render.filepath)
