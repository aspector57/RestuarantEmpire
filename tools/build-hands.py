"""Retarget the CC0 MakeHuman hm08 hands to the dinner rig's local forearm axis."""
import sys, math, json
from pathlib import Path
src=Path(sys.argv[1])/'3dobjs/base.obj'
text=src.read_text()
if 'explicitly released as CC0' not in text[:500]:
    raise ValueError('Check the source asset license')
def dot(a,b): return sum(i*j for i,j in zip(a,b))
def sub(a,b): return tuple(i-j for i,j in zip(a,b))
def unit(a): return tuple(i/math.sqrt(dot(a,a)) for i in a)
def cross(a,b):
    x,y,z=a
    u,v,w=b
    return y*w-z*v,z*u-x*w,x*v-y*u
vertices=[]; faces=[]; groups={}
for line in text.splitlines():
    if line.startswith('v '): vertices.append(tuple(map(float,line.split()[1:])))
    if line.startswith('g '): group=line.split()[1];groups[group]=set()
    if line.startswith('f '):
        face=[int(s.split('/')[0])-1 for s in line.split()[1:]]
        groups[group].update(face)
        if group=='body': faces.append(face)
def joint(k):
    return tuple(sum(a)/len(a) for a in zip(*(vertices[i] for i in groups['joint-l-'+k])))
wrist=joint('hand')
y=unit(sub(joint('elbow'),wrist))
x=unit(cross(y,sub(joint('finger-2-1'),joint('finger-5-1'))))
z=cross(x,y)
def local(p):
    u,t,v=(dot(sub(p,wrist),a) for a in (x,y,z))
    # Match the cuff radius and curve the distal fingers toward the palm.
    down=max(0,-t)
    bend=max(0,down-.62)
    u+=.12*down-.40*bend*bend
    return (u*.068,-.153+t*.063+.014*bend*bend,v*.066)
pts=[local(v) for v in vertices]
idx=[];ids={}
for f in faces:
    if not all(vertices[i][0]>3.35 and pts[i][1]<-.112 for i in f): continue
    a,b,c,*rest=[ids.setdefault(i,len(ids)) for i in f]
    idx.extend([a,b,c])
    if rest: idx.extend([a,c,rest[0]])
data=[round(k*100000) for i in ids for k in pts[i]]
out=Path(__file__).resolve().parents[1]/'web/room/hands.js'
out.write_text('// CC0 MakeHuman hm08. See docs/characters.md and tools/build-hands.py.\nconst handData='+json.dumps([data,idx],separators=(',',':'))+';\n')
print(len(ids),len(idx)//3,[(min(data[i::3]),max(data[i::3])) for i in range(3)])
