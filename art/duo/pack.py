"""Lossless positions and indices. Signed short normals and 16-bit UVs
for the seam-heavy stone scan. Store explicit orthogonal tangent frames."""
import json,struct
import numpy as np

def compact(d):
    doc=json.loads(d[20:20+int.from_bytes(d[12:16],'little')])
    base=28+int.from_bytes(d[12:16],'little')
    views=doc['bufferViews']
    buf=[d[base+v.get('byteOffset',0):base+v.get('byteOffset',0)+v['byteLength']] for v in views]
    packed=set()
    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            for key,idx in p['attributes'].items():
                if idx in packed or key not in ('NORMAL','TEXCOORD_0'):continue
                packed.add(idx)
                a=doc['accessors'][idx]
                vi=a['bufferView']
                v=views[vi]
                assert a['componentType']==5126 and not a.get('byteOffset') and not v.get('byteStride')
                arr=np.frombuffer(buf[vi],'<f4').reshape(a['count'],-1)
                if key=='NORMAL':
                    buf[vi]=np.pad(np.rint(arr*32767).astype('<i2'),[(0,0),(0,1)]).tobytes()
                    a['componentType']=5122
                    v['byteStride']=8
                else:
                    if arr.min()<0 or arr.max()>1:continue
                    buf[vi]=np.rint(arr*65535).astype('<u2').tobytes()
                    a['componentType']=5123
                a['normalized']=True
    for k in ['extensionsRequired','extensionsUsed']:
        doc.setdefault(k,[]).append('KHR_mesh_quantization')
    return tangent_frames(doc,views,buf)

def tangent_frames(doc,views,buf):
    def values(i):
        a=doc['accessors'][i]
        idx=a['bufferView']
        dtype={5126:'<f4',5123:'<u2',5122:'<i2',5125:'<u4'}[a['componentType']]
        x=np.frombuffer(buf[idx],dtype).reshape(a['count'],-1).astype(float)
        if a.get('normalized'):x/=np.iinfo(dtype).max
        return x
    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            a=p['attributes']
            if 'TANGENT' in a:continue
            pos=values(a['POSITION'])
            N=values(a['NORMAL'])[:,:3]
            N/=np.maximum(np.linalg.norm(N,axis=1)[:,None],1e-8)
            uv=values(a['TEXCOORD_0'])
            tri=values(p['indices']).astype(int).reshape(-1,3)
            i,j,k=tri.T
            q=pos[j]-pos[i];r=pos[k]-pos[i]
            u=uv[j]-uv[i];v=uv[k]-uv[i]
            sign=np.sign(u[:,0]*v[:,1]-v[:,0]*u[:,1])[:,None]
            t=sign*(q*v[:,1:2]-r*u[:,1:2])
            b=sign*(r*u[:,0:1]-q*v[:,0:1])
            T=np.zeros_like(pos);B=T.copy()
            for col in tri.T:
                np.add.at(T,col,t);np.add.at(B,col,b)
            T-=N*(N*T).sum(1)[:,None]
            bad=np.linalg.norm(T,axis=1)<1e-10
            T[bad]=np.cross(N[bad],np.eye(3)[np.argmin(abs(N[bad]),axis=1)])
            T/=np.linalg.norm(T,axis=1)[:,None]
            hand=np.where((np.cross(N,T)*B).sum(1)<0,-1,1)
            raw=np.rint(np.column_stack((T,hand))*32767).astype('<i2').tobytes()
            a['TANGENT']=len(doc['accessors'])
            doc['accessors'].append(dict(bufferView=len(views),componentType=5122,normalized=True,count=len(N),type='VEC4'))
            views.append(dict(buffer=0,target=34962))
            buf.append(raw)
    binary=bytearray()
    for v,b in zip(views,buf):
        v.update(byteOffset=len(binary),byteLength=len(b))
        binary+=b
        binary+=bytes(-len(binary)%4)
    doc['buffers'][0]['byteLength']=len(binary)
    data=json.dumps(doc,separators=(',',':')).encode()
    data+=b' '*(-len(data)%4)
    return struct.pack('<4sIII4s',b'glTF',2,28+len(data)+len(binary),len(data),b'JSON')+data+struct.pack('<I4s',len(binary),b'BIN\0')+binary
