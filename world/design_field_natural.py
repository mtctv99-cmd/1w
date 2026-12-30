#!/usr/bin/env python3
"""Authored natural field paths and ecology placements; not procedural random terrain.

Existing geography, resources, creature profiles/IDs, spawn, NPC anchors and bridge collision remain.
Source centerlines are deliberate named trails. Runtime path rectangles are generated coverage of
these connected polylines; the renderer blends their union, never invents collision.
"""
from pathlib import Path
import argparse,json,math,copy
ROOT=Path(__file__).resolve().parents[1]
FIELD=ROOT/'content/field.json'
LOCK=ROOT/'world/field_layout_lock.json'
REV="0.8.1-field-natural-v2"

TRAILS=[
 ("main_crossing","dirt",30,[(0,416),(120,416),(180,420),(240,414),(300,422),(350,416),(405,416),(448,416),(528,416),(565,416),(622,412),(679,420),(747,414),(815,423),(882,418),(950,420),(1000,410),(1070,416),(1110,416)]),
 ("shrine_approach","stone",30,[(224,304),(219,342),(207,372),(213,397),(240,414)]),
 ("western_herb_trod","dirt",20,[(155,418),(148,448),(155,474),(160,500)]),
 ("herbal_grove_trod","dirt",22,[(350,416),(340,381),(342,345),(356,310),(356,269),(350,232)]),
 ("southern_loop_west","dirt",24,[(350,416),(360,459),(365,500),(349,542),(351,593),(362,641),(350,688)]),
 ("southern_bridge_path","dirt",28,[(350,688),(395,681),(430,688),(448,688),(528,688),(565,688),(610,681),(650,685),(704,690),(758,689)]),
 ("southern_loop_east","dirt",22,[(758,689),(765,650),(749,610),(756,569),(767,520),(751,470),(747,414)]),
 ("east_herb_trod","dirt",22,[(815,423),(823,376),(805,327),(823,275),(813,230),(816,184)]),
 ("east_ore_trod","dirt",22,[(1070,416),(1062,378),(1077,333),(1070,280)]),
 ("riverbank_herb_trod","dirt",18,[(679,420),(667,461),(651,507),(656,560)]),
 ("south_ore_spur","dirt",18,[(650,685),(654,669),(650,654)]),
]
# Silhouettes are deliberately asymmetric, not rectangular habitat boundaries.
# AABB territory ownership stays exact; renderer blends these authored outlines.
OUTLINES={
 "northwest_grove":[[0,0],[448,0],[448,145],[420,151],[393,145],[364,163],[331,151],[303,179],[269,168],[239,184],[203,169],[178,177],[147,157],[111,170],[86,155],[50,163],[20,149],[0,160]],
 "west_scrub":[[0,184],[67,184],[83,198],[105,192],[128,218],[114,241],[128,268],[108,287],[117,312],[95,342],[73,332],[45,352],[0,345]],
 "shrine_clearing":[[151,233],[180,211],[223,207],[258,220],[290,214],[301,244],[286,270],[304,302],[289,330],[262,345],[232,350],[195,343],[164,352],[132,330],[140,290]],
 "herbal_grove":[[304,195],[328,184],[366,198],[395,184],[427,199],[448,184],[448,339],[421,352],[396,335],[374,344],[351,325],[327,337],[305,317]],
 "entry_meadow":[[0,352],[78,356],[153,352],[211,361],[282,352],[339,359],[409,352],[448,359],[448,455],[397,464],[326,453],[265,464],[205,451],[143,464],[82,455],[0,464]],
 "west_low_meadow":[[0,464],[48,464],[78,477],[113,468],[120,496],[102,515],[120,540],[108,565],[76,584],[40,570],[0,592]],
 "herb_edge":[[134,473],[166,464],[192,476],[226,465],[257,487],[264,517],[249,541],[263,565],[235,587],[208,579],[179,592],[151,572],[120,552],[129,525]],
 "west_low_meadow_east":[[276,470],[311,464],[342,477],[376,465],[412,478],[448,464],[448,580],[421,592],[384,582],[352,592],[317,580],[281,591],[264,559]],
 "south_west_meadow":[[0,592],[65,606],[104,592],[150,612],[193,599],[239,618],[284,602],[327,615],[376,592],[418,604],[448,592],[448,832],[0,832]],
 "east_riverbank":[[528,0],[704,0],[686,85],[704,147],[688,216],[704,276],[686,327],[704,383],[675,428],[690,474],[704,519],[682,570],[704,600],[528,600]],
 "south_rocky_bank":[[548,619],[584,600],[626,618],[664,605],[690,625],[704,671],[690,707],[704,750],[674,792],[688,832],[528,832],[537,760],[528,705]],
 "north_east_forest":[[704,0],[1024,0],[1024,286],[1004,313],[1024,336],[986,352],[957,337],[931,352],[901,327],[870,344],[844,328],[811,350],[790,332],[760,348],[734,319],[704,329]],
 "east_rocky_slope":[[1040,0],[1280,0],[1280,450],[1240,433],[1216,450],[1172,427],[1138,445],[1100,416],[1070,432],[1044,403],[1024,372],[1040,333],[1024,296],[1038,248],[1024,213],[1045,178],[1024,143],[1041,83]],
 "east_meadow":[[704,352],[747,364],[786,352],[823,373],[860,356],[897,373],[935,352],[970,368],[1006,352],[1024,386],[1011,423],[1024,467],[1024,832],[704,832],[715,762],[705,710],[721,661],[704,615],[718,563],[704,511],[719,468],[704,416]],
 "east_south_grove":[[1024,467],[1057,450],[1086,467],[1116,456],[1150,476],[1185,450],[1214,468],[1248,450],[1280,459],[1280,832],[1024,832],[1040,793],[1024,751],[1042,708],[1030,670],[1045,629],[1024,589],[1039,543]],
}

# New clusters deliberately occupy backwoods, grove edges and slopes, not the
# accessible travel corridors. Tuples: habitat, sprite kind, feet x/y, art width, collision core radius.
COPSES=[
 ("northwest_grove","forest-pine-cluster",58,35,82,12),("northwest_grove","forest-broadleaf",157,37,60,8),
 ("northwest_grove","forest-tree-cluster",249,35,84,12),("northwest_grove","forest-pine-cluster",420,38,80,12),
 ("northwest_grove","forest-broadleaf",335,145,56,8),("northwest_grove","forest-tree-cluster",110,164,72,11),
 ("west_scrub","forest-tree-cluster",25,245,71,11),("west_scrub","forest-broadleaf",103,290,54,8),
 ("herbal_grove","forest-pine-cluster",414,188,76,11),("herbal_grove","forest-broadleaf",385,285,54,8),
 ("herb_edge","forest-broadleaf",227,485,56,8),("herb_edge","forest-tree-cluster",139,576,71,10),
 ("east_riverbank","forest-pine-cluster",668,122,75,11),("east_riverbank","forest-broadleaf",569,262,52,7),
 ("east_riverbank","forest-tree-cluster",680,318,70,10),("east_riverbank","forest-broadleaf",600,548,52,8),
 ("north_east_forest","forest-pine-cluster",747,38,84,12),("north_east_forest","forest-tree-cluster",807,131,82,12),
 ("north_east_forest","forest-pine-cluster",964,37,85,12),("north_east_forest","forest-tree-cluster",991,272,80,11),
 ("north_east_forest","forest-broadleaf",865,299,59,8),("north_east_forest","forest-pine-cluster",736,185,77,11),
 ("east_rocky_slope","forest-boulder",1138,92,42,10),("east_rocky_slope","forest-boulder",1207,165,41,10),
 ("east_rocky_slope","forest-pine-cluster",1250,52,73,11),("east_rocky_slope","forest-boulder",1184,398,38,9),
 ("south_rocky_bank","forest-boulder",555,782,44,11),("south_rocky_bank","forest-boulder",615,741,39,9),
 ("east_south_grove","forest-tree-cluster",1114,474,78,10),("east_south_grove","forest-pine-cluster",1243,466,83,12),
 ("east_south_grove","forest-broadleaf",1184,527,58,8),("east_south_grove","forest-pine-cluster",1261,568,78,11),
 ("east_south_grove","forest-tree-cluster",1092,681,80,11),("east_south_grove","forest-broadleaf",1212,738,59,8),
 ("east_south_grove","forest-pine-cluster",1261,759,86,12),("east_south_grove","forest-tree-cluster",1143,803,82,11),
 ("south_west_meadow","forest-broadleaf",192,786,58,8),("south_west_meadow","forest-tree-cluster",321,797,75,10),
 ("east_meadow","forest-broadleaf",929,768,55,8),
]
# Natural ground cover follows sheltered pockets and banks, not a uniform repeated grid.
# Decorative zero-radius art; no new resource POI or item production.
ACCENTS=[
 ("west_low_meadow","meadow-clump",25,474,19),("west_low_meadow","meadow-flower-patch",64,489,23),
 ("west_low_meadow","meadow-clump",93,528,17),("west_low_meadow","meadow-clump",35,568,25),
 ("west_low_meadow_east","meadow-clump",284,493,20),("west_low_meadow_east","meadow-flower-patch",400,528,26),
 ("west_low_meadow_east","meadow-clump",290,554,16),("west_low_meadow_east","meadow-clump",417,585,20),
 ("south_west_meadow","meadow-clump",31,612,18),("south_west_meadow","meadow-clump",122,640,22),
 ("south_west_meadow","meadow-flower-patch",161,624,20),("south_west_meadow","meadow-clump",203,667,28),
 ("south_west_meadow","meadow-clump",257,704,22),("south_west_meadow","meadow-flower-patch",288,733,24),
 ("south_west_meadow","meadow-clump",79,718,22),("south_west_meadow","meadow-flower-patch",48,741,20),
 ("south_west_meadow","meadow-clump",230,761,20),("south_west_meadow","meadow-clump",415,743,19),
 ("northwest_grove","forest-leaf-cover",32,94,29),("northwest_grove","forest-leaf-cover",74,120,34),
 ("northwest_grove","forest-mushrooms",137,92,22),("northwest_grove","forest-root-edge",238,108,33),
 ("northwest_grove","forest-leaf-cover",277,163,27),("northwest_grove","forest-mushrooms",412,127,18),
 ("northwest_grove","forest-leaf-cover",365,54,25),("west_scrub","forest-leaf-cover",75,218,30),
 ("west_scrub","forest-mushrooms",26,287,18),("west_scrub","forest-root-edge",90,334,30),
 ("herbal_grove","forest-leaf-cover",324,213,24),("herbal_grove","forest-mushrooms",420,300,19),
 ("herb_edge","forest-leaf-cover",194,485,28),("herb_edge","forest-root-edge",246,568,31),
 ("herb_edge","forest-mushrooms",178,550,18),("east_riverbank","forest-leaf-cover",595,83,29),
 ("east_riverbank","meadow-clump",634,162,21),("east_riverbank","forest-leaf-cover",556,221,25),
 ("east_riverbank","meadow-flower-patch",686,294,22),("east_riverbank","meadow-clump",564,529,22),
 ("east_riverbank","forest-leaf-cover",684,555,26),("east_meadow","meadow-clump",784,475,25),
 ("east_meadow","meadow-flower-patch",835,490,24),("east_meadow","meadow-clump",886,466,19),
 ("east_meadow","meadow-clump",988,495,22),("east_meadow","meadow-flower-patch",919,520,25),
 ("east_meadow","meadow-clump",823,560,18),("east_meadow","meadow-clump",871,595,28),
 ("east_meadow","meadow-flower-patch",990,612,24),("east_meadow","meadow-clump",951,643,23),
 ("east_meadow","meadow-clump",790,721,19),("east_meadow","meadow-flower-patch",904,700,24),
 ("east_meadow","meadow-clump",1010,738,17),("north_east_forest","forest-leaf-cover",718,73,25),
 ("north_east_forest","forest-root-edge",782,102,32),("north_east_forest","forest-leaf-cover",859,142,31),
 ("north_east_forest","forest-mushrooms",945,138,22),("north_east_forest","forest-leaf-cover",985,184,28),
 ("north_east_forest","forest-root-edge",738,304,34),("north_east_forest","forest-leaf-cover",920,276,30),
 ("east_rocky_slope","forest-scree-patch",1060,61,27),("east_rocky_slope","forest-scree-patch",1168,103,32),
 ("east_rocky_slope","forest-scree-patch",1241,150,25),("east_rocky_slope","forest-rock-cluster",1135,225,35),
 ("east_rocky_slope","forest-scree-patch",1202,320,29),("east_rocky_slope","forest-scree-patch",1096,393,28),
 ("south_rocky_bank","forest-scree-patch",545,649,30),("south_rocky_bank","forest-scree-patch",614,622,29),
 ("south_rocky_bank","forest-scree-patch",670,783,34),("south_rocky_bank","forest-leaf-cover",587,803,26),
 ("east_south_grove","forest-leaf-cover",1066,486,32),("east_south_grove","forest-mushrooms",1114,539,20),
 ("east_south_grove","forest-root-edge",1244,521,33),("east_south_grove","forest-leaf-cover",1168,616,30),
 ("east_south_grove","forest-mushrooms",1080,636,19),("east_south_grove","forest-leaf-cover",1229,672,27),
 ("east_south_grove","forest-root-edge",1116,736,32),("east_south_grove","forest-leaf-cover",1194,801,31),
 # Feet anchors along the bank, away from both bridge corridors. The generated
 # vertical shoreline art is decorative and may overlap the real water edge.
 ("northwest_grove","forest-riverbank",437,74,28),("northwest_grove","forest-riverbank",438,157,31),
 ("herbal_grove","forest-riverbank",437,245,27),("herbal_grove","forest-riverbank",438,337,32),
 ("west_low_meadow_east","forest-riverbank",435,524,28),("south_west_meadow","forest-riverbank",436,629,26),
 ("south_west_meadow","forest-riverbank",438,785,30),("east_riverbank","forest-riverbank",539,110,27),
 ("east_riverbank","forest-riverbank",541,276,30),("east_riverbank","forest-riverbank",539,526,26),
 ("south_rocky_bank","forest-riverbank",541,618,28),("south_rocky_bank","forest-riverbank",539,782,31),
]
VEGETATION={"tree","pine","bamboo","cherry","forest-pine","forest-broadleaf","forest-pine-cluster","forest-tree-cluster"}
DECORATION={"meadow-clump","meadow-flower-patch","forest-mushrooms","forest-root-edge","forest-rock-cluster","forest-leaf-cover","forest-scree-patch","forest-riverbank"}

def dist_rect(x,y,p):return math.hypot(max(0,p['x']-x,x-p['x']-p['w']),max(0,p['y']-y,y-p['y']-p['h']))
def inside(x,y,b):return b[0]<=x<b[0]+b[2] and b[1]<=y<b[1]+b[3]

def build_paths(w,old):
    paths=[];seen=set()
    for id,kind,width,points in TRAILS:
        half=width/2
        for i,(a,b) in enumerate(zip(points,points[1:])):
            dx,dy=b[0]-a[0],b[1]-a[1]
            # Use an exact long rectangle for horizontal/vertical segments;
            # short overlapping envelopes for oblique segments avoid straight oversized boxes.
            n=1 if not(dx and dy) else max(1,math.ceil(math.hypot(dx,dy)/20))
            for j in range(n):
                x0,y0=a[0]+dx*j/n,a[1]+dy*j/n
                x1,y1=a[0]+dx*(j+1)/n,a[1]+dy*(j+1)/n
                left=max(0,min(x0,x1)-half);top=max(0,min(y0,y1)-half)
                right=min(w['width'],max(x0,x1)+half);bottom=min(w['height'],max(y0,y1)+half)
                vals=tuple(round(v,2) for v in (left,top,right-left,bottom-top))
                k=(*vals,kind)
                if k not in seen:seen.add(k);paths.append(dict(x=vals[0],y=vals[1],w=vals[2],h=vals[3],kind=kind))
    # This is intentional human-built stone courtyard, not an artificial forest path.
    paths.extend(copy.deepcopy([p for p in old if p["kind"]=="plaza"]))
    return paths

def existing_anchor_points(w, npcs):
    result=[(p['x'],p['y']) for p in w['pois']+w['mobs']]+[tuple(w['spawn'])]
    pois={p['id']:p for p in w['pois']};buildings={p['id']:p for p in w['buildings']}
    for npc in npcs:
        if npc['world_id']!=w['id']:continue
        for k in ('home','work','market','rest','food'):
            a=npc.get(k) or {};p=pois.get(a.get('poi')) or buildings.get(a.get('building'))
            if p:
                dx,dy=a.get('offset',[0,0]);result.append((p['x']+p.get('w',0)/2+dx,p['y']+p.get('h',0)+dy))
            elif a.get('point'):result.append(tuple(a['point']))
    return result

def build(w):
    w=copy.deepcopy(w);old=json.loads(LOCK.read_text());npcs=json.loads((ROOT/'content/npcs.json').read_text())
    w['paths']=build_paths(w,old['paths'])
    w['landscape']['revision']=REV
    w['landscape']['status']="authored_natural_candidate"
    habitats={h['id']:h for h in w['landscape']['habitats']}
    for h in habitats.values():
        if h['id'] in OUTLINES:h['surface_outline']=OUTLINES[h['id']]
    # Preserve every previous actual tree feet position and radius; replace only
    # repetitive appearance on nonlegacy authored biome trees.
    w['props']=[p for p in w['props'] if not p['id'].startswith('field_natural_')]
    for p in w['props']:
        if p['id'].startswith('field_biome_') and '_tree_' in p['id']:
            old_kind=p['kind']
            if old_kind in ('pine','forest-pine','tree','forest-broadleaf'):
                p['kind']='forest-pine' if old_kind in ('pine','forest-pine') else 'forest-broadleaf'
                i=int(p['id'].rsplit('_',1)[-1])
                p['art_width']=[48,56,44,61,51,58,46][i%7]
    # Preserve not only the new trails but the original unobstructed legacy
    # approach corridor. This avoids silently invalidating older player routes.
    reserved_paths=old['paths']+w['paths']
    anchors=existing_anchor_points(w,npcs)
    accepted=[];skipped=[]
    for i,(hid,kind,x,y,width,radius) in enumerate(COPSES):
        id=f'field_natural_{hid}_copse_{i+1:02d}'
        if (not inside(x,y,habitats[hid]['bounds']) or
            any(dist_rect(x,y,p)<radius+9 for p in reserved_paths) or
            any(dist_rect(x,y,b)<radius+14 for b in w['buildings']) or
            any(math.hypot(x-a,y-b)<radius+27 for a,b in anchors) or
            any(math.hypot(x-p['x'],y-p['y'])<radius+p.get('radius',0)+12 for p in w['props']+accepted)):
            skipped.append(id);continue
        accepted.append(dict(id=id,kind=kind,x=x,y=y,radius=radius,art_width=width))
    w['props']+=accepted
    for i,(hid,kind,x,y,width) in enumerate(ACCENTS):
        id=f'field_natural_{hid}_accent_{i+1:02d}'
        # Decorative only: a few small ground clumps may sit at old trail
        # shoulders, but keep new actual trail surface and entry visually open.
        if (not inside(x,y,habitats[hid]['bounds']) or
            any(dist_rect(x,y,p)<8 for p in w['paths']) or
            any(dist_rect(x,y,b)<6 for b in w['buildings']) or
            any(math.hypot(x-a,y-b)<18 for a,b in anchors) or
            any(math.hypot(x-p['x'],y-p['y'])<10 for p in w['props'])):
            skipped.append(id);continue
        w['props'].append(dict(id=id,kind=kind,x=x,y=y,radius=0,art_width=width))
    return w,skipped,len(accepted)

def main():
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
    w=json.loads(FIELD.read_text());out,skipped,copses=build(w)
    data=(json.dumps(out,ensure_ascii=False,indent=2)+'\n').encode()
    if args.check:
        if FIELD.read_bytes()!=data:raise SystemExit('stale natural field layout')
    else:FIELD.write_bytes(data)
    print(f'PASS natural authored field: {len(TRAILS)} connected centerlines, {len(out["paths"])} real coverage rectangles, {len(out["props"])} props, {copses} new copse/boulder colliders, {len(skipped)} candidates held back for clearance')
if __name__=='__main__':main()
