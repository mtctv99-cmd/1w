"""Generate actual local terrain from frozen NW edge + 2026-12-30 approved geometry.
Road constraints cover entire width and player body, not just centerline.
The terrain does not imply macro/local scale or an unverified stream.
"""
from pathlib import Path
import argparse,json,math
from build_tay_bac_lo_elevation import smooth,road_height
P=Path(__file__).resolve().parent
ROOT=P.parents[1]
D=json.loads((P/'thanh_ha_tran-elevation-design.json').read_text())

def old_west():
    old=json.loads((ROOT/'content/tay_bac_lo.json').read_text())
    e=old['elevation']
    assert old['height']==D['size_px'][1] and e['datum']==D['datum'] and e['spacing_px']==32
    return [e['heights_px'][j*e['columns']] for j in range(e['rows'])]

def on_pad(x,y):
    a,b,w,h=D['town_terrace']['flat_bounds']
    return a<=x<=a+w and b<=y<=b+h

def terrain(x,y,edge_level):
    d,z=road_height(x,y,D['roads'][0])
    bumps=sum(c['delta_z_px']*math.exp(-(((x-c['center_px'][0])/c['radius_px'][0])**2+((y-c['center_px'][1])/c['radius_px'][1])**2)) for c in D['relief_controls'])
    h=z+bumps*smooth((d-36)/125)
    a,b,w,ht=D['town_terrace']['flat_bounds']
    dist=math.hypot(max(a-x,0,x-a-w),max(b-y,0,y-b-ht))
    f=smooth(dist/D['town_terrace']['outer_edge_ease_px'])
    h=D['town_terrace']['height_px']*(1-f)+h*f
    f=smooth((D['size_px'][0]-x)/160)
    return round(edge_level*(1-f)+h*f,3)

def build():
    w,h=D['size_px'];s=D['spacing_px'];nx,ny=w//s+1,h//s+1
    edge=old_west()
    H=[terrain(i*s,j*s,edge[j]) for j in range(ny) for i in range(nx)]
    fixed={j*nx+i for j in range(ny) for i in range(nx) if i==nx-1 or on_pad(i*s,j*s)}
    edges=set()
    for j in range(ny-1):
        for i in range(nx-1):
            x,y=(i+.5)*s,(j+.5)*s
            if any(road_height(x,y,r)[0]<=r['width_px']/2+5+math.hypot(s/2,s/2) for r in D['roads']):
                k=j*nx+i;edges.update(((k,k+1),(k,k+nx),(k+1,k+nx+1),(k+nx,k+nx+1)))
    cap=7.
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
    else:raise ValueError('road grade failed to converge')
    H=[round(z,3) for z in H]
    assert [H[j*nx+nx-1] for j in range(ny)]==edge
    assert all(H[j*nx+i]==64 for j in range(ny) for i in range(nx) if on_pad(i*s,j*s))
    return {'datum':D['datum'],'spacing_px':s,'columns':nx,'rows':ny,'heights_px':H,'water':[]}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args()
    f=P/'thanh_ha_tran-elevation.json';b=json.dumps(build(),ensure_ascii=False,separators=(',',':'))+'\n'
    if a.check:assert f.read_text()==b
    else:f.write_text(b)
    print('PASS exact shared 27-edge samples; dry 33×27 height grid and flat town district')
