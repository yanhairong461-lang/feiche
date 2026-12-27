from atelier import *
from mathutils import Quaternion
from wardrobe import bones_arm,bones_leg
from appendages import tailpath
import json

# Wheel rim in red roadster local space, before glTF's Y-up conversion.
HUB=V((0,-.317,1.19))
UP=V((0,.064,.192))
SHIFT=V((0,.145,.116))
def grip(s,angle):
    a=pi*.107+s*angle
    return HUB+X*(s*.218*cos(a))+UP*sin(a)
def frame(across,fwd):
    return Matrix((across,fwd,across.cross(fwd))).transposed().to_quaternion()
def fist(s):
    width=V((1,0,.41)).normalized() if s>0 else V((.28,0,.96)).normalized()
    reach=V((-.41,0,1)).normalized() if s>0 else V((.96,0,-.28)).normalized()
    return frame(width,reach),reach*.078-Y*.062
def steer(s,angle):
    a,b,c,d=bones_arm(s)
    L1=(b-a).length;L2=(c-b).length
    origin=a+SHIFT
    basis,local=fist(s)
    rotation=Quaternion(UP.normalized().cross(X),angle)@frame(-Z,-Y)@basis.inverted()
    end=grip(s,angle)-rotation@local
    line=end-origin
    length=line.length
    assert abs(L1-L2)<length<L1+L2,(s,length,L1+L2)
    u=line.normalized()
    pole=V((s*.89,.02,-.98))
    pole=(pole-u*pole.dot(u)).normalized()
    x=(L1*L1-L2*L2+length**2)/(2*length)
    elbow=origin+x*u+pole*math.sqrt(L1**2-x*x)
    q=(b-a).rotation_difference(elbow-origin)
    r=(q@(c-b)).rotation_difference(end-elbow)@q
    return q,r,rotation

def build(arm):
    scene=bpy.context.scene
    bones=arm.pose.bones
    idle=arm.animation_data.action
    idle.use_fake_user=True
    def start():
        arm.animation_data.action=None
        for p in bones:p.matrix_basis=Matrix.Identity(4)
        prev.clear()
    prev={}
    def key(n,q):
        p=bones[n]
        rest=p.bone.matrix_local.to_quaternion()
        t=rest.inverted()@q@rest
        if n in prev and t.dot(prev[n])<0:t.negate()
        prev[n]=t
        p.rotation_quaternion=t
        p.keyframe_insert(data_path='rotation_quaternion',frame=f,group=n)
    def finish(label):
        ac=arm.animation_data.action
        ac.name=label;ac.use_fake_user=True
        return ac
    def expression(blink,smile):
        key('jaw',Quaternion(X,smile))
        for s in both:
            tag=side(s)
            key('lid'+tag,Quaternion(V((.826,s*.564,0)),1.996*blink))
            p=bones['eye'+tag]
            p.location.y=-.018*blink
            p.keyframe_insert(data_path='location',frame=f,group=p.name)
            key('brow'+tag,Quaternion(Y,s*(.039-.106*blink+(.062 if s<0 else 0))))
    start()
    for f in sorted(set(range(1,92,3))|{22,23,24,46,68,69,70,51,52,53,54,55,56,57,58,59}):
        u=tau*(f-1)/90
        angle=.46*sin(u)
        p=bones['pelvis']
        p.location=p.bone.matrix_local.to_quaternion().inverted()@SHIFT
        p.keyframe_insert(data_path='location',frame=f,group='pelvis')
        for s in both:
            h=side(s)
            q,r,rot=steer(s,angle)
            key('upper'+h,q)
            key('fore'+h,q.inverted()@r)
            key('hand'+h,r.inverted()@rot)
            a,b,c=bones_leg(s)
            hip=(b-a).rotation_difference(V((s*.044,-.392,-.048)))
            knee=(c-b).rotation_difference(V((s*.025,-.307,-.223)))
            key('thigh'+h,hip)
            key('shin'+h,hip.inverted()@knee)
            key('foot'+h,knee.inverted()@Quaternion(X,-.34))
            key('wing'+h,Quaternion(Z,s*(.072+.042*sin(2*u))))
            key('fan'+h,Quaternion(Y,s*(.124+.034*sin(2*u-.6))))
            key('ear'+h,Quaternion(Y,.04*s*sin(u)))
        key('neck',Quaternion(X,.054+.024*sin(u)))
        key('head',Quaternion(Z,.195*sin(u))@Quaternion(Y,-.056*sin(u))@Quaternion(X,-.052+.019*cos(u)))
        expression({51:.19,52:.56,53:.92,54:1,55:1,56:.89,57:.58,58:.27,59:.07}.get(f,0),-.106+.014*sin(u))
        q=Quaternion()
        for j,target in enumerate([(-.029,.115,.158),(-.083,.132,.076),(-.106,.218,-.035),(-.013,.198,-.044),(.118,.093,-.029),(.071,0,.014)]):
            v=V(target);v.x+=.006*sin(u-j*.31)
            local=(q@(tailpath[min(11,j*2+2)]-tailpath[j*2])).rotation_difference(v)
            key('tail.%02d'%(j+1),q.inverted()@local@q)
            q=local@q
    drive=finish('huobao_drive')
    start()
    for f in sorted(set(range(1,92,3))|{25,26,27,28,29,30,31,32}):
        u=tau*(f-1)/90
        lift=sin(u/2)**2
        pump=lift*(.84+.16*cos(3*u))
        key('spine',Quaternion(X,.119*pump))
        key('chest',Quaternion(Z,.15*sin(u)*lift)@Quaternion(Y,-.08*lift))
        key('head',Quaternion(Z,.088+.28*lift*sin(u))@Quaternion(Y,.076-.14*pump)@Quaternion(X,-.031-.19*pump))
        expression({25:.12,26:.44,27:.85,28:1,29:1,30:.8,31:.41,32:.08}.get(f,0),-.094+.186*pump)
        for s in both:
            tag=side(s)
            key('upper'+tag,Quaternion(Y,(-1.041 if s>0 else .673)*pump)@Quaternion(Z,-.25*s*pump))
            key('fore'+tag,Quaternion(Y,(1.236 if s>0 else .14)*pump))
            key('hand'+tag,Quaternion(X,.37*sin(4*u)*lift))
            key('wing'+tag,Quaternion(Z,-.127*s*pump))
            key('fan'+tag,Quaternion(Y,-s*(.032+.19*pump)))
        for j in range(6):key('tail.%02d'%(j+1),Quaternion(Z,.088*lift*sin(2*u-.35*j)))
    victory=finish('huobao_victory')
    arm.animation_data.action=idle
    scene.frame_set(1)
    return idle,drive,victory

def activate(arm,clip,f):
    arm.animation_data.action=None
    for p in arm.pose.bones:p.matrix_basis=Matrix.Identity(4)
    arm.animation_data.action=clip
    bpy.context.scene.frame_set(f)

def steering_prop():
    # Standalone review only. Actual gameplay reuses the original steering rim.
    ring=Part('reference_rim','root')
    pts=[HUB+X*(.218*cos(tau*j/48))+UP*sin(tau*j/48) for j in range(49)]
    ring.stroke(pts,.032,'ink',10,X)
    for a in (0,pi,pi*1.5):
        ring.stroke([HUB,HUB+.92*(X*.218*cos(a)+UP*sin(a))],.015,'metal')
    ring.lens(HUB,X*.049,Y*.033,Z*.045,'metal')
    return ring.build()
