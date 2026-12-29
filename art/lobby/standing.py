"""Prepare the two original standing Hunyuan scans. No rendering or changes to the race meshes."""
from pathlib import Path
import os, tempfile, json, bpy, bmesh
root=Path(__file__).resolve().parents[2]
desk=Path.home()/'Desktop'
out=root/'web/dist/assets/lobby'
for name,folder,faces in [('huobao','TurboIsland_3D_Pilot/TurboIsland_3D_Pilot',30500),('mika','TurboIsland_3D_Mika',24000)]:
    source=Path(os.environ.get(name.upper()+'_SOURCE',str(desk/folder/'raw'/f'{name}_raw.glb')))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    ob=bpy.context.object
    ob.name=name+'_standing'
    m=ob.data
    bm=bmesh.new()
    bm.from_mesh(m)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
    bm.to_mesh(m)
    bm.free()
    m.update()
    for f in m.polygons:f.use_smooth=True
    d=ob.modifiers.new('Silhouette LOD','DECIMATE')
    d.ratio=faces/len(m.polygons)
    d.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=d.name)
    assert m.uv_layers.active
    with tempfile.TemporaryDirectory() as tmp:
        for i,node in enumerate(ob.active_material.node_tree.nodes):
            if node.type!='TEX_IMAGE':continue
            im=node.image
            srgb=im.colorspace_settings.name=='sRGB'
            size=1024 if srgb else 512
            im.scale(size,size)
            im.filepath_raw=str(Path(tmp)/(str(i)+'.png'))
            im.file_format='PNG'
            im.save()
            node.image=bpy.data.images.load(im.filepath_raw)
            if not srgb:node.image.colorspace_settings.name='Non-Color'
        target=out/(name+'.glb')
        bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_image_format='JPEG',export_jpeg_quality=90,export_animations=False)
        data=target.read_bytes()
        doc=json.loads(data[20:20+int.from_bytes(data[12:16],'little')])
        assert len(doc['images'])==3
        print('PASS',name,len(m.polygons),target.stat().st_size,doc['materials'][0],flush=True)
