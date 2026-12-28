"""Original low-poly fuel dispenser; run with Blender >=4.3 in background mode.

blender -b --factory-startup -t 2 -P scripts/build-forecourt-pump.py -- src/city/forecourt-pump.json
The output is baked to the game's existing merged quad format (metres, Y up).
No external model, texture or logo is used.
"""
import bpy
import json
import sys
from pathlib import Path
from mathutils import Vector

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
parts = []
materials = {}

def part(name, xyz, scale, color):
    # Game X,Y,Z -> Blender X,-Z,Y (proper rotation).
    x,y,z = xyz
    w,h,d = scale
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x,-z,y))
    obj = bpy.context.object
    obj.name = name
    obj.scale = (w,d,h)
    if color not in materials:
        mat = bpy.data.materials.new(f"#{color:06x}")
        mat.diffuse_color = ((color>>16&255)/255,(color>>8&255)/255,(color&255)/255,1)
        materials[color] = mat
    obj.data.materials.append(materials[color])
    parts.append((obj,color))

part("plinth",(0,.24,0),(1.04,.12,1.15),0x343b3e)
part("lower cabinet",(0,.81,0),(.88,1.05,.92),0x244d96)
part("upper cabinet",(0,1.58,0),(.98,.76,1.04),0xf5f3e8)
part("top cap",(0,2.0,0),(1.02,.12,1.08),0x244d96)
for s in (-1,1):
    part("control recess",(0,1.61,s*.533),(.76,.54,.026),0x18272d)
    part("readout",(0,1.72,s*.55),(.52,.18,.018),0x8fae9e)
    part("keypad",(0,1.5,s*.55),(.34,.13,.018),0x6b7576)
    for i,col in enumerate((0xd5b938,0x84b58a,0xddddcf)):
        part("grade key",((i-1)*.19,1.38,s*.55),(.13,.065,.018),col)
    part("cabinet stripe",(0,.95,s*.47),(.68,.1,.018),0xece9d9)
    part("hose return",(s*.50,1.07,0),(.065,.9,.07),0x25272a)
    part("hose bend",(s*.50,.65,.10),(.065,.07,.27),0x25272a)
    part("nozzle",(s*.50,1.19,.22),(.095,.24,.09),0x536660)

bpy.context.view_layer.update()
quads = []
for obj, color in parts:
    for face in obj.data.polygons:
        assert len(face.vertices) == 4
        p = []
        for i in face.vertices:
            v = obj.matrix_world @ obj.data.vertices[i].co
            p.append([round(v.x,4),round(v.z,4),round(-v.y,4)])
        quads.append([color,*p])

output = Path(sys.argv[sys.argv.index("--")+1])
output.parent.mkdir(parents=True,exist_ok=True)
output.write_text(json.dumps(quads,separators=(",",":"))+"\n")
print(f"Blender original fuel dispenser: {len(parts)} parts, {len(quads)} quads, {output.stat().st_size} bytes")
