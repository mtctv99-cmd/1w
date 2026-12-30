"""Deterministic NW approach local relief, exact old WEST edge and flat service pad.
No macro units/real world scale or unsupported hydrology are inferred.
"""
from pathlib import Path
import argparse,json,math
P=Path(__file__).resolve().parent
ROOT=P.parent.parent
D=json.loads((P/'tay_bac_lo-elevation-design.json').read_text())

def smooth(t):
    t=max(0.,min(1.,t));return t*t*(3.-2.*t)

def nearest_segment(x,y,a,b,ha=0,hb=0):
    dx,dy=b[0]-a[0],b[1]-a[1]
    t=max(0.,min(1.,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-a[0]-t*dx,y-a[1]-t*dy),ha+(hb-ha)*t

def road_height(x,y,road):
    points=road['points'];h=road['height_control_px']
    return min((nearest_segment(x,y,a,b,ha,hb) for a,b,ha,hb in zip(points,points[1:],h,h[1:])),key=lambda q:q[0])

def old_west():
    old=json.loads((ROOT/'content/tay_lo.json').read_text());e=old['elevation']
    assert e['datum']==D['datum'] and e['spacing_px']==D['spacing_px']==32
    assert old['height']==D['size_px'][1] and e['rows']==27
    return [e['heights_px'][j*e['columns']] for j in range(e['rows'])]

def on_pad(x,y):
    a,b,w,h=D['service_terrace']['flat_bounds']
    return a<=x<=a+w and b<=y<=b+h

def terrain(x,y,edge_level):
    # Smooth relief from a gradually rising ridge road. Preserve low dry
    # meadow away from the route; no invented river or sea/basin link.
    d,z=road_height(x,y,D['roads'][0]); bumps=0.
    for c in D['relief_controls']:
        cx,cy=c['center_px'];rx,ry=c['radius_px']
        bumps+=c['delta_z_px']*math.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2))
    h=z+bumps*smooth((d-40)/126)
    for branch in D['roads'][1:]:
        dr,br=road_height(x,y,branch);f=smooth((dr-27)/70);h=br*(1-f)+h*f
    a,b,w,ht=D['service_terrace']['flat_bounds'];dist=math.hypot(max(a-x,0,x-a-w),max(b-y,0,y-b-ht))
    f=smooth(dist/D['service_terrace']['outer_edge_ease_px'])
    h=D['service_terrace']['height_px']*(1-f)+h*f
    # Complete eastern shared boundary equals original west heights, not
    # interpolated macro data. Ease into it across the first five cells.
    f=smooth((D['size_px'][0]-x)/160)
    return round(edge_level*(1-f)+h*f,3)

def build():
    width,height=D['size_px'];s=D['spacing_px'];nx,ny=width//s+1,height//s+1
    edge=old_west()
    H=[terrain(i*s,j*s,edge[j]) for j in range(ny) for i in range(nx)]
    fixed={j*nx+i for j in range(ny) for i in range(nx) if i==nx-1 or on_pad(i*s,j*s)}
    # For any cell intersecting the authored shoulder and player radius,
    # cap all edge deltas. The bilinear gradient components are convex
    # combinations of these differences: norm <= sqrt(2)*cap / spacing.
    pad=D['road_grade_constraints']['player_body_radius_px']
    cap=D['road_grade_constraints']['max_vertex_edge_delta_px']
    edges=set()
    for j in range(ny-1):
        for i in range(nx-1):
            x,y=(i+.5)*s,(j+.5)*s
            if any(road_height(x,y,r)[0]<=r['width_px']/2+pad+math.sqrt(2)*s/2 for r in D['roads']):
                k=j*nx+i;edges.update(((k,k+1),(k,k+nx),(k+1,k+nx+1),(k+nx,k+nx+1)))
    for _ in range(1000):
        worst=0.
        for a,b in sorted(edges):
            delta=H[b]-H[a];excess=abs(delta)-cap
            if excess<=1e-9:continue
            if a in fixed and b in fixed:raise ValueError(f'impossible fixed elevation edge {a,b}')
            worst=max(worst,excess);direction=1 if delta>0 else -1
            if a in fixed:H[b]-=direction*excess
            elif b in fixed:H[a]+=direction*excess
            else:H[a]+=direction*excess/2;H[b]-=direction*excess/2
        if worst<=1e-9:break
    else:raise ValueError('road shoulder grade constraints fail to converge')
    H=[round(h,3) for h in H]
    assert all(H[j*nx+nx-1]==edge[j] for j in range(ny))
    assert all(H[j*nx+i]==D['service_terrace']['height_px'] for j in range(ny) for i in range(nx) if on_pad(i*s,j*s))
    return {'datum':D['datum'],'spacing_px':s,'columns':nx,'rows':ny,'heights_px':H,'water':[]}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args()
    out=P/'tay_bac_lo-elevation.json';b=json.dumps(build(),ensure_ascii=False,separators=(',',':'))+'\n'
    if a.check:assert out.read_text()==b
    else:out.write_text(b)
    print('PASS actual deterministic 33×27 local dry height field; full shared boundary and pad exact')
