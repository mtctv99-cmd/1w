#!/usr/bin/env python3
"""Extract the original authored ImageGen diagonal sprites by source crops.
Only nearest-neighbor downsampling and transparent placement. Existing cardinal
assets are untouched. Manifest preserves the source crop and per-sheet scale.
"""
import hashlib,json
from pathlib import Path
from PIL import Image
from scipy.ndimage import label,find_objects
import numpy as np

ROOT=Path(__file__).resolve().parents[3]
ART=ROOT/'art/source/player-customization'
OUT=ROOT/'web/assets/player-customization'
ROWS=['down_right','down_left','up_right','up_left']
PREF='female-sage-diag-'
sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()

def components(path,ncols):
    im=Image.open(path).convert('RGBA')
    alpha=np.asarray(im.getchannel('A'))
    lab,n=label(alpha>64,structure=np.ones((3,3)))
    counts=np.bincount(lab.ravel())
    objects=find_objects(lab)
    boxes=[]
    for i,sl in enumerate(objects):
        if sl is None or counts[i+1]<300:continue
        yy,xx=sl
        boxes.append((xx.start,yy.start,xx.stop,yy.stop))
    assert len(boxes)==4*ncols,(path.name,len(boxes),4*ncols)
    boxes.sort(key=lambda b:(b[1]+b[3])/2)
    grid=[sorted(boxes[i*ncols:(i+1)*ncols],key=lambda b:(b[0]+b[2])/2) for i in range(4)]
    # Alpha-visible bounds hit neither neighboring row nor column.
    for row in grid:
        for aa,bb in zip(row,row[1:]): assert aa[2]<=bb[0],(path.name,aa,bb)
    return im,alpha,grid

def centroid(alpha,b):
    x0,y0,x1,y1=b
    # Ground pivot at the actual low support pixels in the generated pose,
    # never weapon tip or entire body rectangle center.
    top=max(y0,y1-max(5,(y1-y0)//10))
    yy,xx=np.where(alpha[top:y1,x0:x1]>64)
    assert len(xx)
    return x0+float((np.percentile(xx,10)+np.percentile(xx,90))/2), y1

def extract_one(atlas,cell,anchor,im,alpha,b,source_name,r,c,scale):
    crop=[max(0,b[0]-2),max(0,b[1]-2),min(im.width,b[2]+2),min(im.height,b[3]+2)]
    foot=centroid(alpha,b)
    raw=im.crop(crop)
    dw,dh=max(1,round(raw.width*scale)),max(1,round(raw.height*scale))
    dst=raw.resize((dw,dh),Image.Resampling.NEAREST)
    fx,fy=round((foot[0]-crop[0])*dw/raw.width),round((foot[1]-crop[1])*dh/raw.height)
    ox,oy=anchor[0]-fx,anchor[1]-fy
    assert 0<=ox and 0<=oy and ox+dw<=cell[0] and oy+dh<=cell[1],(source_name,r,c,(ox,oy),dw,dh)
    atlas.paste(dst,(c*cell[0]+ox,r*cell[1]+oy))
    return {"facing":ROWS[r],"row":r,"column":c,"source":source_name,"source_crop":crop,
            "source_feet":[round(foot[0],4),foot[1]],"scale":scale,"scaled_size":[dw,dh],"offset":[ox,oy]}

def main():
    records=[]
    for source,ncols,actions,cell,anchor,target,which_cols in [
        ('walk',4,['walk'],(32,40),(16,38),32,list(range(4))),
        ('melee',8,['punch','kick'],(64,64),(32,46),34,[0,1,3,4,7]),
        ('strike-dash',8,['strike','dodge'],(64,64),(32,46),32,[3,4,7]),
    ]:
        path=ART/(PREF+source+'-source.png')
        im,alpha,grid=components(path,ncols)
        hs=[row[c][3]-row[c][1] for row in grid for c in which_cols]
        scale=round(target/np.median(hs),5)
        # Constrain sheet-level common scale to fit every frame vertically
        # within specified native anchor; source body proportions unchanged.
        max_h=max(b[3]-b[1]+4 for row in grid for b in row)
        scale=min(scale,round((anchor[1]-2)/max_h,5))
        print(path.name,im.size,'scale',scale)
        for i,action in enumerate(actions):
            atlas=Image.new('RGBA',(4*cell[0],4*cell[1]))
            frames=[]
            for r in range(4):
                for c in range(4):
                    frames.append(extract_one(atlas,cell,anchor,im,alpha,grid[r][i*4+c],path.name,r,c,scale))
            output=OUT/(PREF+action+'.png')
            atlas.save(output)
            bounds=[]
            hashes=[]
            for r in range(4):
                for c in range(4):
                    sprite=atlas.crop((c*cell[0],r*cell[1],(c+1)*cell[0],(r+1)*cell[1]))
                    b=sprite.getchannel('A').point(lambda x:255 if x>64 else 0).getbbox()
                    assert b is not None
                    assert b[0]>0 and b[1]>0 and b[2]<cell[0] and b[3]<cell[1],(action,r,c,b)
                    assert abs(b[3]-anchor[1])<=1,(action,r,c,b)
                    bounds.append(list(b))
                    hashes.append(hashlib.sha256(sprite.tobytes()).hexdigest())
            assert len(set(hashes))==16, (action,len(set(hashes)))
            records.append({"id":PREF+action,"file":str(output.relative_to(ROOT)),"sha256":sha(output),
                            "native_size":list(atlas.size),"cell":list(cell),"anchor":list(anchor),
                            "rows":ROWS,"columns":4,"frames":frames,"alpha_bounds":bounds,"distinct_frames":len(set(hashes))})
    manifest={"schema_version":1,"preset_id":"female_adult_sage","generation":"OpenAI built-in ImageGen",
        "processing":"generated source connected-component crops, fixed per-sheet nearest scaling, transparent placement; no rotation or synthetic drawing",
        "status":"candidate_unpublished_requires_actual_runtime_qa",
        "sources":{p.name:sha(p) for p in sorted(ART.glob(PREF+'*-source.png'))},
        "assets":records,"coverage":{"walk":"four diagonal directions; idle + 3 walk frames",
        "strike_punch_kick_dodge":"four diagonal directions x 4 actual source poses each",
        "mount_posture":"existing cardinal body unchanged, no new diagonal coverage claimed"}}
    path=OUT/(PREF+'manifest.json')
    path.write_text(json.dumps(manifest,indent=2)+'\n')
    assert sum(len(a['frames']) for a in records)==80
    print("PASS: 80 genuine diagonal body cels; correct alpha bounds and ground pivots, distinct per atlas.")
if __name__=='__main__':main()
