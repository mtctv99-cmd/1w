"""Author deterministic local terrain controls; no macro scale/real-world survey."""
from pathlib import Path
import argparse,json,math
P=Path(__file__).resolve().parent
D=json.loads((P/'tay_lo-elevation-design.json').read_text())
def segdist(x,y,a,b):
    dx=b[0]-a[0];dy=b[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)
def signed_dist(x,y,poly):
    inside=False;dist=1e9
    for a,b in zip(poly,poly[1:]+poly[:1]):
        d=segdist(x,y,a,b);dist=min(dist,d)
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:inside=not inside
    return -dist if inside else dist
def smooth(t):t=max(0,min(1,t));return t*t*(3-2*t)
def profile(x):
    p=D['road']['relief_profile_x_z']
    for a,b in zip(p,p[1:]):
        if a[0]<=x<=b[0]:return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
    return p[-1][1]
def project_height(x,y,a,b,ha,hb):
    dx=b[0]-a[0];dy=b[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-a[0]-t*dx,y-a[1]-t*dy),ha+(hb-ha)*t
def terrain(x,y):
    road=D['road']['points'];base=profile(x)
    dist=min(segdist(x,y,a,b) for a,b in zip(road,road[1:]))
    # Keep an 80px eased corridor; uplands rise away from it.
    bump=sum(c['height_delta_px']*math.exp(-(((x-c['center'][0])/c['radius'][0])**2+((y-c['center'][1])/c['radius'][1])**2)) for c in D['upland_controls'])
    h=base+bump*smooth((dist-64)/128)
    # Flatten the named accessible branch corridor around an authored height
    # profile (same paths as content contract); slope beyond it remains real.
    for branch in D['road_branches']:
        q=branch['points'];z=branch['heights_px']
        dist,level=min((project_height(x,y,a,b,ha,hb) for a,b,ha,hb in zip(q,q[1:],z,z[1:])),key=lambda q:q[0])
        f=smooth((dist-32)/96);h=level*(1-f)+h*f
    # Lodging and temple share one elevation terrace, continuous overlap.
    ds=[]
    for terrace in (D['temple_terrace'],D['lodging_terrace']):
        for rect in [terrace['flat_bounds']]+terrace.get('retained_flat_bounds',[]):
            x0,y0,w,h0=rect;ds.append(math.hypot(max(x0-x,0,x-x0-w),max(y0-y,0,y-y0-h0)))
    factor=smooth(min(ds)/96);h=28*(1-factor)+h*factor
    lake=D['lake'];d=signed_dist(x,y,lake.get('bed_control_outline',lake['outline']));lev=lake['level_px']
    if d<=0:h=max(4,lev+d*.10)
    elif d<160:
        f=smooth(d/160);h=lev+(max(lev,h)-lev)*f
    if x>=1216:h=0 # Exact match to implicit flat town at whole shared east edge.
    elif x>1088:h*=smooth((1216-x)/128)
    return round(h,3)
def segment_hits_cell(a,b,x,y,s):
    # Liang-Barsky closed intersection. Flatten every touched cell corner,
    # including edge/corner cases; no interpolation mismatch on the shore.
    dx=b[0]-a[0];dy=b[1]-a[1];lo,hi=0.,1.
    for p,q in ((-dx,a[0]-x),(dx,x+s-a[0]),(-dy,a[1]-y),(dy,y+s-a[1])):
        if p==0:
            if q<0:return False
        else:
            t=q/p
            if p<0:lo=max(lo,t)
            else:hi=min(hi,t)
            if lo>hi:return False
    return True

def build():
    s=32;nx,ny=41,27
    heights=[terrain(x,y) for y in range(0,833,s) for x in range(0,1281,s)]
    lake=D['lake'];poly=lake['outline'];level=lake['level_px']
    if lake.get('bed_control_outline'):
        old=lake['bed_control_outline']
        # Preserve the original basin field outside changed wet/dry vertices;
        # only fix classification transitions and the actual narrow shore shelf.
        for j in range(ny):
            for i in range(nx):
                x,y=i*s,j*s;k=j*nx+i
                before=signed_dist(x,y,old);after=signed_dist(x,y,poly)
                if after<=0 and before>0:heights[k]=min(heights[k],level)
                elif after>0 and before<=0:heights[k]=max(heights[k],level)
        for j in range(ny-1):
            for i in range(nx-1):
                if any(segment_hits_cell(a,b,i*s,j*s,s) for a,b in zip(poly,poly[1:]+poly[:1])):
                    for dx,dy in ((0,0),(1,0),(0,1),(1,1)):heights[(j+dy)*nx+i+dx]=level
    if D['lodging_terrace'].get('retained_flat_bounds'):
        # Local grade-constrained earthworks: constrain the four edge differences
        # of every grid cell intersecting the altered NW road/spur shoulder.
        # For bilinear height, each gradient component is a convex interpolation
        # of those differences / spacing; 7.5px/32 in both axes implies
        # norm <= .332, not merely longitudinal grade. Exact foundations fixed.
        roads=[D['road'],next(r for r in D['road_branches'] if r['id']=='rocky_spur')]
        edges=set();fixed=set();cap=D['road_grade_earthworks']['max_vertex_edge_delta_px']
        for j in range(ny):
            for i in range(nx):
                x,y=i*s,j*s
                if x>=1216 or any(a<=x<=a+w and b<=y<=b+h for terrace in (D['temple_terrace'],D['lodging_terrace']) for a,b,w,h in [terrace['flat_bounds']]+terrace.get('retained_flat_bounds',[])):
                    fixed.add(j*nx+i)
        for j in range(ny-1):
            for i in range(nx-1):
                x=(i+.5)*s;y=(j+.5)*s
                if x>700 or y>420:continue
                if any(min(segdist(x,y,a,b) for a,b in zip(r['points'],r['points'][1:]))<=r['width_px']/2+math.sqrt(2)*s/2+2 for r in roads):
                    k=j*nx+i;edges.update(((k,k+1),(k,k+nx),(k+1,k+nx+1),(k+nx,k+nx+1)))
        for _ in range(1000):
            worst=0
            for a,b in sorted(edges):
                delta=heights[b]-heights[a];excess=abs(delta)-cap
                if excess<=1e-8:continue
                worst=max(worst,excess);direction=1 if delta>0 else -1
                if a in fixed and b in fixed:raise ValueError('conflicting fixed road grades')
                if a in fixed:heights[b]-=direction*excess
                elif b in fixed:heights[a]+=direction*excess
                else:heights[a]+=direction*excess/2;heights[b]-=direction*excess/2
            if worst<=1e-8:break
        else:raise ValueError('road grade constraints did not converge')
        heights=[round(h,3) for h in heights]
    return {'datum':D['datum'],'spacing_px':s,'columns':nx,'rows':ny,'heights_px':heights,'water':[{k:lake[k] for k in ('id','name','level_px','outline')}]}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args()
    b=json.dumps(build(),ensure_ascii=False,separators=(',',':'))+'\n';out=P/'tay_lo-elevation.json'
    if a.check:assert out.read_text()==b
    else:out.write_text(b)
    print('PASS authored height grid 41×27; local px Z only, planned until engine QA')
