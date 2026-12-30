"""Keep the original V3 authoring files intact. Append only used vertex-painted parts to V6."""
import json
import struct
from pathlib import Path

root = Path(__file__).resolve().parents[2] / 'web/dist/assets'

def read(path):
    raw = path.read_bytes()
    n = struct.unpack_from('<I', raw, 12)[0]
    return json.loads(raw[20:20+n]), raw[28+n:]

def build(dst, source):
    path = root / f'coast6/{dst}.glb'
    kit, blob = read(root / f'coast3/{source}.glb')
    doc, data = read(path)
    if any(n['name'] == 'sabre_palm' for n in doc['nodes']):
        return
    data = bytearray(data)
    def copy(i):
        acc = kit['accessors'][i].copy()
        view = kit['bufferViews'][acc['bufferView']].copy()
        start = view.get('byteOffset', 0)
        view['byteOffset'] = len(data)
        data.extend(blob[start:start + view['byteLength']])
        data.extend(bytes(-len(data) % 4))
        acc['bufferView'] = len(doc['bufferViews'])
        doc['bufferViews'].append(view)
        doc['accessors'].append(acc)
        return len(doc['accessors']) - 1
    assert kit['materials'][0] == doc['materials'][0]
    for obj in kit['nodes']:
        if obj['name'] in ('headland', 'arcade', 'pinwheel'):
            continue
        mesh = kit['meshes'][obj['mesh']]
        for prim in mesh['primitives']:
            prim['attributes'] = {k:copy(i) for k,i in prim['attributes'].items() if k != 'TEXCOORD_0'}
            prim['indices'] = copy(prim['indices'])
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(obj, mesh=len(doc['meshes'])))
        doc['meshes'].append(mesh)
    doc['buffers'][0]['byteLength'] = len(data)
    j = json.dumps(doc, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(data),len(j),b'JSON') + j +
                     struct.pack('<I4s',len(data),b'BIN\0') + data)
    print('packed', path.name, path.stat().st_size)

if __name__ == '__main__':
    build('lite','low')
    build('full','near')
