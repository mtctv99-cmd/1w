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
        x0,y0,w,h0=terrace['flat_bounds'];ds.append(math.hypot(max(x0-x,0,x-x0-w),max(y0-y,0,y-y0-h0)))
    factor=smooth(min(ds)/96);h=28*(1-factor)+h*factor
    lake=D['lake'];d=signed_dist(x,y,lake['outline']);lev=lake['level_px']
    if d<=0:h=max(4,lev+d*.10)
    elif d<160:
        f=smooth(d/160);h=lev+(max(lev,h)-lev)*f
    if x>=1216:h=0 # Exact match to implicit flat town at whole shared east edge.
    elif x>1088:h*=smooth((1216-x)/128)
    return round(h,3)
def build():
    return {'datum':D['datum'],'spacing_px':32,'columns':41,'rows':27,'heights_px':[terrain(x,y) for y in range(0,833,32) for x in range(0,1281,32)],'water':[{k:D['lake'][k] for k in ('id','name','level_px','outline')}]}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args()
    b=json.dumps(build(),ensure_ascii=False,separators=(',',':'))+'\n';out=P/'tay_lo-elevation.json'
    if a.check:assert out.read_text()==b
    else:out.write_text(b)
    print('PASS authored height grid 41×27; local px Z only, planned until engine QA')
