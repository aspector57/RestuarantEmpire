"""Bake the CC0 MakeHuman hm08 portraits from a local MakeHuman checkout.
Run python3 tools/build-heads.py /path/to/makehuman/makehuman/data.
Only needed to regenerate the checked-in data, never during play.
"""
import json
import sys
from pathlib import Path

data = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1]/'web/room/heads.js'
def lines(path):
    text = path.read_text()
    if 'explicitly released as CC0' not in text[:500]:
        raise ValueError('Check asset license before using '+str(path))
    return (line.split() for line in text.splitlines() if line.strip() and not line.startswith('#'))

base, faces, eye = [], [], set()
group = ''
for tag, *fields in lines(data/'3dobjs/base.obj'):
    if tag == 'v':
        base.append(tuple(map(float, fields)))
    elif tag == 'g':
        group = fields[0]
    elif tag == 'f':
        f = [int(field.split('/')[0])-1 for field in fields]
        if group == 'joint-l-eye':
            eye.update(f)
        if group == 'body' and min(base[i][1] for i in f) > 5.92:
            faces.append(f)

# Cluster on the common neutral topology so all portraits share one index buffer.
# Retain finer detail at the eyelids and mouth. Remove the inner mouth cavity.
clusters, lookup, triangles = {}, {}, []
for f in faces:
    if all(i in range(520,610) for i in f):
        continue
    poly = []
    for i in f:
        x,y,z = base[i]
        step = .035 if z>1.32 and abs(x)<.5 else .078
        cell = (step,round(x/step),round(y/step),round(z/step))
        if cell not in clusters:
            clusters[cell] = len(clusters)
        lookup.setdefault(clusters[cell],set()).add(i)
        if clusters[cell] not in poly:
            poly.append(clusters[cell])
    for i in range(1,len(poly)-1):
        triangles.extend([poly[0],poly[i],poly[i+1]])

def mean(points):
    return tuple(sum(axis)/len(axis) for axis in zip(*points))

def portrait(name):
    points = base.copy()
    for idx, *delta in lines(data/'targets/macrodetails'/(name+'.target')):
        i = int(idx)
        points[i] = tuple(x+float(d) for x,d in zip(base[i],delta))
    ex,ey,ez = mean(points[i] for i in eye)
    def local(point):
        x,y,z = point
        return [round(1100*x),round(880+1000*(y-ey)),round(740+1030*(z-ez))]
    xyz = []
    for ids in lookup.values():
        x,y,z = local(mean(points[i] for i in sorted(ids)))
        # Blend the lower neck into the existing collar socket.
        blend = min(1,max(0,(370-y)/640))*min(1,max(0,(730-z)/300))
        if blend:
            x = round(x*(1-.27*blend))
            z = round(z*(1-blend)+blend*max(-410,min(410,z+320)))
            y = max(-510,y)
        # Tuck the covered scalp under the common hair cap.
        taper = max(0,min(1,(y-1080)/310))
        x = round(x*(1-.18*taper))
        z = round(z*(1-.15*taper))
        xyz.append((x,y,z))

    # Project the brow directly onto this variant's forehead.
    def depth(x,y):
        front = 0
        for k in range(0,len(triangles),3):
            (a,b,c),(d,e,f),(h,j,l) = (xyz[i] for i in triangles[k:k+3])
            det = (d-a)*(j-b)-(h-a)*(e-b)
            if not det:
                continue
            u = ((x-a)*(j-b)-(y-b)*(h-a))/det
            v = ((y-b)*(d-a)-(x-a)*(e-b))/det
            if min(u,v,1-u-v)>=-1e-6:
                front = max(front,c+u*(f-c)+v*(l-c))
        return round(front)
    brow = [[x,y,depth(x,y)] for x,y in [(129,1045),(205,1060),(298,1080),(385,1090),(461,1078),(530,1042)]]
    unit = data/'targets/expression/units'/name.split('-')[0]/'mouth-corner-puller.target'
    offsets = {int(i):tuple(map(float,d)) for i,*d in lines(unit)}
    smile = []
    for i,ids in lookup.items():
        movement = mean(offsets.get(j,(0,0,0)) for j in sorted(ids))
        delta = [round(d*scale) for d,scale in zip(movement,(1100,1000,1030))]
        if any(delta):
            smile.extend([i,*delta])
    return dict(eye=round(ex*1100),lip=local(points[474]),brow=brow,smile=smile,
                xyz=[v for point in xyz for v in point])

variants = ['caucasian-male-young','african-female-young','asian-female-young','african-male-young',
            'caucasian-female-young','caucasian-male-old','asian-male-young','caucasian-female-old']
with output.open('w') as out:
    out.write('// MakeHuman hm08, CC0. See docs/characters.md and tools/build-heads.py.\n')
    out.write('const headIndices='+json.dumps(triangles,separators=(',',':'))+';\nconst portraits=[\n')
    for name in variants:
        out.write(json.dumps(portrait(name),separators=(',',':'))+',\n')
    out.write('];\n')
print(len(clusters),'vertices,',len(triangles)//3,'triangles per portrait')
