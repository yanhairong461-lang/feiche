from atelier import *
from mathutils import Quaternion
from wardrobe import bones_arm,bones_leg
from portrait import eyeCenter
from appendages import wingjoints,tailpath

def make():
    scene=bpy.context.scene
    scene.frame_start=1
    scene.frame_end=91
    skeleton=bpy.data.armatures.new('huobao_skeleton')
    rig=bpy.data.objects.new('huobao_rig',skeleton)
    scene.collection.objects.link(rig)
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    def add(name,a,b,parent=None):
        p=skeleton.edit_bones.new(name)
        p.head,p.tail=a,b
        if parent:p.parent=skeleton.edit_bones[parent]
    add('root',(0,0,0),(0,0,.2))
    parent='root'
    for name,a,b in [('pelvis',.886,1.003),('spine',1.003,1.169),('chest',1.169,1.37),('neck',1.37,1.564),('head',1.564,1.83)]:
        add(name,(0,0,a),(0,0,b),parent)
        parent=name
    add('jaw',(0,-.106,1.61),(0,-.261,1.502),'head')
    for s in both:
        h=side(s)
        a,b,c,d=bones_arm(s)
        add('upper'+h,a,b,'chest')
        add('fore'+h,b,c,'upper'+h)
        add('hand'+h,c,d,'fore'+h)
        a,b,c=bones_leg(s)
        add('thigh'+h,a,b,'pelvis')
        add('shin'+h,b,c,'thigh'+h)
        add('foot'+h,c,c-Y*.2-Z*.092,'shin'+h)
        t=wingjoints(s)
        add('wing'+h,t[0],t[2],'chest')
        add('fan'+h,t[2],t[-1],'wing'+h)
        eye=eyeCenter[s]
        add('eye'+h,eye,eye+V((s*.0564,-.0826,0)),'head')
        add('lid'+h,eye,eye+Z*.059,'head')
        add('brow'+h,eye+Z*.05,eye+Z*.05+s*X*.065,'head')
        add('ear'+h,(s*.153,0,1.69),(s*.35,.12,1.78),'head')
    parent='pelvis'
    for i in range(6):
        name='tail.%02d'%(i+1)
        add(name,tailpath[i*2],tailpath[min(11,i*2+2)],parent)
        parent=name
    bpy.ops.object.mode_set(mode='OBJECT')
    skeleton.display_type='OCTAHEDRAL'
    rig.show_in_front=True
    return rig

def attach(rig,objects):
    for o in objects:
        assert all(g.name in rig.data.bones for g in o.vertex_groups), o.name
        assert all(abs(sum(g.weight for g in v.groups)-1)<.0001 for v in o.data.vertices)
        o.parent=rig
        m=o.modifiers.new('Deform','ARMATURE')
        m.object=rig

def idle(rig):
    scene=bpy.context.scene
    def key(name,q):
        p=rig.pose.bones[name]
        base=p.bone.matrix_local.to_quaternion()
        p.rotation_quaternion=base.inverted()@q@base
        p.keyframe_insert(data_path='rotation_quaternion',frame=f,group=name)
    def turn(name,axis,radians):key(name,Quaternion(axis,radians))
    for f in sorted(set(range(1,92,5))|{28,30,32,33,35,37,39}):
        u=(f-1)*tau/90
        breath=.5-.5*cos(u)
        blink={30:.51,31:.92,32:1,33:1,35:.56,36:.3,37:.105}.get(f,0)
        turn('spine',X,.014*breath)
        turn('chest',X,-.027*breath)
        chest=rig.pose.bones['chest']
        chest.scale=(1+.011*breath,1+.025*breath,1+.012*breath)
        chest.keyframe_insert(data_path='scale',frame=f,group='chest')
        turn('neck',Z,.029*sin(u))
        key('head',Quaternion(Z,.088+.061*sin(u))@Quaternion(Y,.076+.026*sin(u))@Quaternion(X,-.031+.034*breath))
        turn('jaw',X,-.094-.029*sin(u))
        for s in both:
            h=side(s)
            turn('eye'+h,Z,.033*sin(2*u))
            gaze=rig.pose.bones['eye'+h]
            gaze.location.y=-.018*blink
            gaze.keyframe_insert(data_path='location',frame=f,group='eye'+h)
            turn('lid'+h,V((.826,s*.564,0)),1.996*blink)
            turn('brow'+h,Y,s*(.035+.102*sin(u)-.116*blink+(.092 if s<0 else -.021)))
            turn('ear'+h,Y,s*.073*sin(u*2))
            turn('wing'+h,Z,s*.068*sin(u))
            turn('fan'+h,Y,s*(.052*sin(u-.43)-.024*sin(.43)))
            turn('upper'+h,Y,-s*.021*breath)
            turn('fore'+h,X,-.03*breath if s>0 else .011*breath)
            turn('hand'+h,Y,-.041*sin(u))
        for j in range(6):
            turn('tail.%02d'%(j+1),Z,.052*(sin(u-j*.497)-sin(-j*.497)))
    rig.animation_data.action.name='huobao_standing_idle'
    scene.frame_set(1)
    for name,f in [('Portrait',1),('Blink',32),('Inhale',46),('Loop',91)]:scene.timeline_markers.new(name,frame=f)
