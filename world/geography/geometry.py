"""Exact rational 2-D geometry for macro topology audits, not terrain simulation."""
from fractions import Fraction as F
from math import hypot


def edges(line, closed=False):
    return zip(line, line[1:] + ([line[0]] if closed else []))


def cross(a, b):
    return a[0]*b[1]-a[1]*b[0]


def sub(a, b):
    return a[0]-b[0], a[1]-b[1]


def at(a,b,t):
    return (F(a[0])+(b[0]-a[0])*t,F(a[1])+(b[1]-a[1])*t)


def on(p,a,b):
    return cross(sub(p,a),sub(b,a))==0 and all(min(a[i],b[i])<=p[i]<=max(a[i],b[i]) for i in (0,1))


def params(a,b,c,d):
    """Intersection parameters on segment AB; collinear overlap returns endpoints."""
    r=sub(b,a);s=sub(d,c);den=cross(r,s);q=sub(c,a)
    if den:
        t=F(cross(q,s),den);u=F(cross(q,r),den)
        return [t] if 0<=t<=1 and 0<=u<=1 else []
    if cross(q,r):return []
    if a==b:return [F(0)] if on(a,c,d) else []
    i=0 if r[0] else 1
    out={F(p[i]-a[i],r[i]) for p in (c,d) if on(p,a,b)}
    if on(a,c,d):out.add(F(0))
    if on(b,c,d):out.add(F(1))
    return sorted(out)


def polygon_class(p,poly):
    x,y=p;inside=False
    for a,b in edges(poly,True):
        if on(p,a,b):return 'shore'
        if (a[1]>y)!=(b[1]>y) and x<F((b[0]-a[0])*(y-a[1]),b[1]-a[1])+a[0]:inside=not inside
    return 'land' if inside else 'sea'


def land_class(p,polys):
    classes=[polygon_class(p,poly) for poly in polys]
    return 'land' if 'land' in classes else 'shore' if 'shore' in classes else 'sea'


def intersections(line,other,closed=False):
    points=set()
    for a,b in edges(line):
        for c,d in edges(other,closed):
            points.update(at(a,b,t) for t in params(a,b,c,d))
    return sorted(points)


def spans(line,polys):
    """Ordered open-segment classes; no approximate raster sampling."""
    out=[]
    for a,b in edges(line):
        cut={F(0),F(1)}
        for poly in polys:
            for c,d in edges(poly,True):cut.update(params(a,b,c,d))
        cut=sorted(cut)
        for lo,hi in zip(cut,cut[1:]):
            if lo==hi:continue
            k=land_class(at(a,b,(lo+hi)/2),polys)
            if not out or out[-1]!=k:out.append(k)
    return out


def distance_to_segment(p,a,b):
    d=sub(b,a);sq=d[0]*d[0]+d[1]*d[1]
    t=max(F(0),min(F(1),F((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1],sq))) if sq else F(0)
    q=at(a,b,t);return hypot(float(p[0]-q[0]),float(p[1]-q[1]))


def point_json(p):
    return [int(v) if v.denominator==1 else str(v) for v in p]
