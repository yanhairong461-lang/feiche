import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import inspect_models as io,driver,roadster
from form import *
from polish import occlusion
from mathutils import Quaternion
import bmesh
out=ROOT/'web/dist/assets/pilot'
def assemble(level):
    io.clean()
    io.scene.unit_settings.system='METRIC'
    rider=driver.build(level)
    kart=roadster.build(level)
    bpy.context.view_layer.update()
    return rider,kart
def master():
    rider,kart=assemble(0)
    # Rigid zones in the authoring rig correspond one-to-one to the live joint nodes.
    arm=bpy.data.armatures.new('pilot_controls')
    rig=bpy.data.objects.new('pilot_controls',arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    parts=rider+[o for o in kart if o.name.startswith(('wheel','steering'))]
    for o in parts:
        bone=arm.edit_bones.new(o.name)
        bone.head=o.location;bone.tail=o.location+Y*.125
    arm.edit_bones['ivory'].parent=arm.edit_bones['helmet']
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in parts:
        group=o.vertex_groups.new(name=o.name)
        group.add(range(len(o.data.vertices)),1,'REPLACE')
        o.modifiers.new('Drive','ARMATURE').object=rig
    pose=rig.pose.bones
    key=bpy.data.objects['helmet'].data.shape_keys.key_blocks['Blink']
    for frame in range(1,62,3):
        t=(frame-1)/60*tau
        steer=.45*sin(t)
        q=Quaternion(Y,steer)
        pose['steering'].rotation_quaternion=q
        pose['helmet'].rotation_quaternion=Quaternion(Z,.29*sin(t))
        for s,side in [(1,'l'),(-1,'r')]:
            a=pose['arm_'+side]
            rel=bpy.data.objects['steering'].location-bpy.data.objects[a.name].location
            u=rel+X*s*.223;v=rel+q@(X*s*.223)
            a.rotation_quaternion=u.rotation_difference(v)
            a.scale=(v.length/u.length,)*3
            pose['wing_'+side].rotation_quaternion=Quaternion(Y,-s*.075*sin(2*t))
        pose['tail'].rotation_quaternion=Quaternion(Z,.032*sin(t))
        for b in pose:
            for prop in ['rotation_quaternion','scale']:b.keyframe_insert(prop,frame=frame)
        key.value=1 if frame==31 else 0
        key.keyframe_insert('value',frame=frame)
    io.scene.frame_end=61;io.scene.frame_set(1)
    io.studio(800,800,32)
    c=io.scene.camera;c.location=(-4,-6,3.1);c.data.ortho_scale=3.95
    c.rotation_euler=(V((0,0,1.24))-c.location).to_track_quat('-Z','Y').to_euler()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(io.base/'pilot.blend'),compress=True)
    print('MASTER',len(parts),sum(len(o.data.loop_triangles) for o in rider+kart))
def export(lod):
    rider,kart=assemble(lod+1)
    for o in rider+kart:
        if not o.data.shape_keys:
            bm=bmesh.new();bm.from_mesh(o.data)
            bmesh.ops.triangulate(bm,faces=list(bm.faces))
            bm.to_mesh(o.data);bm.free();o.data.update()
    occlusion(rider+kart)
    for o in rider+kart:
        if o.name.startswith('wheel_') and o.name.endswith('_r'):
            o.data=bpy.data.objects[o.name[:-1]+'l'].data
        if o.name in ('brake_lights','running_lights'):o.data.uv_layers.remove(o.data.uv_layers[0])
    for k,objects in [('kart',kart),('driver',rider)]:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        target=out/f'huobao_{k}{lod}.glb'
        bpy.ops.export_scene.gltf(filepath=str(target),use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_tangents=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_morph_normal=False,export_try_sparse_sk=True)
        pack.pack(target)
        print('COUNT',lod,k,sum(len(o.data.loop_triangles) for o in objects),target.stat().st_size,flush=True)
if __name__=='__main__':
    if 'master' in sys.argv:master()
    else:
        for j in [0,1]:export(j)
