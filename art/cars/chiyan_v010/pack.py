"""Pack glTF attributes with normalized components. Preserve full precision wheel pivots."""
import numpy as np,struct,json
def pack(file):
    raw=file.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    g=json.loads(raw[20:20+size]);src=raw[28+size:]
    views=g['bufferViews']
    buffer=bytearray()
    data=[src[b.get('byteOffset',0):b.get('byteOffset',0)+b['byteLength']] for b in views]
    def attr(a,n):
        b=views[a['bufferView']]
        assert a['componentType']==5126
        return np.ndarray((a['count'],n),'<f4',data[a['bufferView']],a.get('byteOffset',0),strides=(b.get('byteStride',4*n),4)).copy()
    changed=set()
    for m in g['meshes']:
        for p in m['primitives']:
            attrs=p['attributes']
            for key,n in [('NORMAL',3),('TANGENT',4),('TEXCOORD_0',2)]:
                if key not in attrs or attrs[key] in changed:continue
                a=g['accessors'][attrs[key]]
                j=a['bufferView'];v=attr(a,n)
                assert a.get('byteOffset',0)==0
                assert len(data[j])==a['count']*4*n
                assert np.isfinite(v).all()
                if n==2:
                    assert v.min()>=0 and v.max()<=1
                    encoded=np.rint(v*65535).astype('<u2')
                    a['componentType']=5123
                else:
                    if n==4:
                        broken=np.where(np.linalg.norm(v[:,:3],axis=1)<.95)[0]
                        if len(broken):
                            normal=norm[broken]
                            other=np.eye(3)[np.abs(normal).argmin(axis=1)]
                            v[broken,:3]=np.cross(normal,other)
                        v[:,3]=np.where(v[:,3]<0,-1,1)
                    v[:,:3]/=np.maximum(np.linalg.norm(v[:,:3],axis=1,keepdims=True),1e-8)
                    if n==3:
                        norm=v.copy()
                        v=np.pad(v,((0,0),(0,1)))
                    encoded=np.rint(v*32767).astype('<i2')
                    a['componentType']=5122
                a['normalized']=True
                for k in ('min','max'):a.pop(k,None)
                views[j]['byteStride']=encoded.strides[0]
                data[j]=encoded.tobytes()
                changed.add(attrs[key])
    for b,d in zip(views,data):
        buffer.extend(b'\0'*(-len(buffer)%4))
        b['byteOffset']=len(buffer);b['byteLength']=len(d)
        buffer.extend(d)
    g['buffers'][0]['byteLength']=len(buffer)
    for k in ('extensionsUsed','extensionsRequired'):
        g.setdefault(k,[]).append('KHR_mesh_quantization')
    header=json.dumps(g,separators=(',',':')).encode('utf8')
    header+=b' '*(-len(header)%4)
    buffer.extend(b'\0'*(-len(buffer)%4))
    file.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(buffer),len(header),b'JSON')+header+struct.pack('<I4s',len(buffer),b'BIN\x00')+buffer)
