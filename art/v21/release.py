from pathlib import Path
import sys,json,statistics,bmesh
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from stage import *
out=ROOT/'web/dist/assets/v21'
out.mkdir(exist_ok=True)
def vehicle(o):
    return o.name.startswith(('wheel_','steering','coachwork','running_lights','brake_lights'))
def write(i,l):
    scene=reset()
    objects=model(i,l)
    car=[o for o in objects if vehicle(o)]
    pilot=[o for o in objects if o not in car]
    scene.view_layers[0].update()
    def limits(parts):
        points=[o.matrix_world@v.co for o in parts for v in o.data.vertices]
        return [(round(min(p[j] for p in points),4),round(max(p[j] for p in points),4)) for j in range(3)]
    bounds=limits(car)
    x,f,r,h,wide,seat,shoulder,head=dims[i]
    record=dict(bounds=bounds,length=round(bounds[1][1]-bounds[1][0],4),width=round(bounds[0][1]-bounds[0][0],4),
        wheelbase=round(r-f,4),track=2*x,seat=seat,shoulder=shoulder,head=head,tip=limits(pilot)[2][1])
    if not l:
        studio.setup(scene)
        cam=scene.camera
        cam.location=(3.83,-5.7,2.79)
        cam.rotation_euler=(V((0,0,1.17))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=55
        bpy.ops.file.pack_all()
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE/(names[i]+'.blend')),copy=True,compress=True)
        return sum(len(o.data.loop_triangles) for o in objects)
    from polish import occlusion
    occlusion(objects)
    for o in objects:
        bm=bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()
        if o.name.startswith('wheel_') and o.name.endswith('_r'):
            o.data=bpy.data.objects[o.name[:-1]+'l'].data
        if o.name in ('brake_lights','running_lights','smile'):
            o.data.uv_layers.remove(o.data.uv_layers[0])
    for key,parts in [('kart',car),('driver',pilot)]:
        bpy.ops.object.select_all(action='DESELECT')
        for o in parts:o.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        target=out/(names[i]+'_'+key+str(l-1)+'.glb')
        bpy.ops.export_scene.gltf(filepath=str(target),use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_tangents=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True)
        pack.pack(target)
        tris=sum(len(o.data.loop_triangles) for o in parts)
        record[key]=dict(triangles=tris,bytes=target.stat().st_size)
        print('COUNT',i,l,key,tris,target.stat().st_size,flush=True)
    reset()
    for key in ('kart','driver'):
        bpy.ops.import_scene.gltf(filepath=str(out/(names[i]+'_'+key+str(l-1)+'.glb')))
    for o in bpy.context.scene.objects:
        if o.type=='MESH':assert o.data.materials and len(o.data.vertices)
    assert bpy.data.objects.get('helmet') and bpy.data.objects.get('steering')
    return record
if __name__=='__main__':
    data={}
    for i,n in enumerate(names):
        data[n]=[write(i,l) for l in ([1] if '--test' in args else [1,2,0])]
    if '--test' not in args:
        (HERE/'dimensions.json').write_text(json.dumps(data,indent=2))
        median=statistics.median(v[0]['length'] for v in data.values())
        print('PASS median',median,'paopao',data['paopao'][0]['length'])
        assert abs(data['paopao'][0]['length']/median-1)<.1
