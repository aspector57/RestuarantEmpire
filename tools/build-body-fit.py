"""Sample actual CC0 MakeHuman helper-tights geometry into fit profiles for the
existing articulated character rig. Only derived garment dimensions are stored.
Usage: python3 tools/build-body-fit.py /path/to/makehuman/data
"""
import json, math, sys
from collections import defaultdict
from pathlib import Path
data=Path(sys.argv[1])
source=data/'3dobjs/base.obj'
text=source.read_text()
if 'explicitly released as CC0' not in text[:500]:
    raise ValueError('Verify CC0 source first')
verts=[]; groups=defaultdict(set); name=''
for line in text.splitlines():
    p=line.split()
    if not p: continue
    if p[0]=='v': verts.append(tuple(map(float,p[1:])))
    elif p[0]=='g': name=p[1]
    elif p[0]=='f': groups[name].update(int(x.split('/')[0])-1 for x in p[1:])
def mean(points):return tuple(sum(a)/len(a) for a in zip(*points))
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def scale(a,s):return tuple(x*s for x in a)
def norm(a):return scale(a,1/math.sqrt(dot(a,a)))
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
centers={k:mean([verts[i] for i in ids]) for k,ids in groups.items() if k.startswith('joint-')}
def joint(name):return centers['joint-l-'+name]
shell=[verts[i] for i in groups['helper-tights']]
def profile(a,b,maxradius):
    axis=norm(sub(b,a));side=norm(cross(axis,(0,0,1)));front=norm(cross(side,axis))
    length=math.sqrt(dot(sub(b,a),sub(b,a)));points=[]
    for p in shell:
        d=sub(p,a);t=dot(d,axis)/length;u=dot(d,side);v=dot(d,front)
        if -.12<t<1.12 and u*u+v*v<maxradius**2:points.append((t,u,v))
    rows=[]
    for i in range(11):
        f=i/10
        band=sorted(points,key=lambda p:abs(p[0]-f))[:max(8,len(points)//11)]
        # Quantile diameter in each source joint-local plane.
        def diameter(index):
            vals=sorted(p[index] for p in band);n=len(vals)
            return max(.05,(vals[int(.9*(n-1))]-vals[int(.1*(n-1))])/2)
        rows.append([round(diameter(1),4),round(diameter(2),4)])
    return rows
fit={
 'upperArm':profile(joint('shoulder'),joint('elbow'),.85),
 'foreArm':profile(joint('elbow'),joint('hand'),.7),
 'thigh':profile(joint('upper-leg'),joint('knee'),1.25),
 'shin':profile(joint('knee'),joint('ankle'),.9)
}
# Ratios normalize out the original model units. Runtime blends them with existing
# clothing clearance and joint locations, preserving the skeleton and accessories.
for key,rows in fit.items():
    mid=rows[4]
    fit[key]=[[round(a/mid[0],4),round(b/mid[1],4)] for a,b in rows]
out=Path(__file__).resolve().parents[1]/'web/room/bodyfit.js'
out.write_text('// CC0 MakeHuman hm08 helper-tights contours; see tools/build-body-fit.py.\nconst humanFit='+json.dumps(fit,separators=(',',':'))+';\n')
print(out,fit)
