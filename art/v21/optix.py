"""Fail closed for the island and vehicle Cycles workflow."""
import bpy

def require_gpu(scene):
    scene.render.engine='CYCLES'
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use=device.type=='OPTIX' and 'RTX 3060' in device.name
    active=[device for device in prefs.devices if device.use]
    if len(active)!=1 or prefs.compute_device_type!='OPTIX':
        raise RuntimeError('No unique RTX 3060 OptiX device available. Render cancelled.')
    scene.cycles.device='GPU'
    print('ISLAND RENDER',active[0].type,active[0].name,flush=True)

if __name__=='__main__':
    scene=bpy.context.scene
    require_gpu(scene)
    scene.render.resolution_percentage=100
    scene.render.resolution_x=scene.render.resolution_y=64
    scene.cycles.samples=2
    scene.cycles.use_denoising=False
    if bpy.ops.render.render()!={'FINISHED'}:
        raise RuntimeError('OptiX check failed')
    print('PASS OptiX probe',bpy.app.version_string)
