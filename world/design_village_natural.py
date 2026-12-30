"""Author natural ground overlays for Thanh Khê Thôn; idempotent.
All existing building/door/resource/gate IDs/coordinates, river, bridges,
road centerlines, job anchors and macro geometry remain unchanged.
"""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]; C=ROOT/'content'
P=C/'town.json';town=json.loads(P.read_text())
d=town["design"]
d["layout_revision"]="0.8-natural-town"
d["status"]="candidate_natural_undelivered"
# Every patch is an authored polygon, not random procedural terrain.
# Bounds are computed only for chunk culling. Actual lot ownership, crop
# output, resource interaction, bridge/river collider remain independent.
patches=[]
def patch(id,name,kind,surface,pts):
 xs,ys=zip(*pts)
 patches.append(dict(id=id,name=name,kind=kind,bounds=[min(xs),min(ys),max(xs)-min(xs),max(ys)-min(ys)],surface=surface,surface_outline=pts))
patch("bank_w_upper","Bờ tây thượng lưu","river_verge","riparian_grass",
 [(2,0),(90,0),(93,54),(82,95),(91,138),(81,184),(90,242),(52,250),(18,239),(0,216),(0,4)])
patch("bank_w_middle","Bờ tây quanh dược thảo","river_verge","riparian_grass",
 [(0,310),(31,303),(86,308),(94,351),(80,387),(93,433),(91,485),(76,516),(20,523),(0,491)])
patch("bank_w_lower","Bờ tây hạ lưu","river_verge","riparian_grass",
 [(0,579),(27,568),(80,571),(94,605),(82,645),(94,704),(0,704)])
patch("bank_e_upper","Bờ đông sát xóm Bắc","river_verge","riparian_grass",
 [(180,0),(207,0),(213,45),(201,83),(213,113),(203,161),(214,199),(202,247),(180,252)])
patch("bank_e_middle","Bờ đông sát xóm Nam","river_verge","riparian_grass",
 [(180,305),(201,306),(213,340),(202,377),(215,405),(211,447),(205,493),(208,518),(180,520)])
patch("bank_e_lower","Bờ đông ruộng nước","river_verge","riparian_grass",
 [(180,568),(205,568),(222,606),(204,650),(217,704),(180,704)])
patch("north_wood_verge","Rìa vạt cây sau phố chợ","grove","meadow",
 [(432,0),(558,0),(590,30),(584,76),(556,111),(505,102),(462,118),(432,84)])
patch("north_wood_floor","Đất dưới cụm cây phố chợ","grove","forest_floor",
 [(446,8),(496,5),(542,13),(568,38),(562,82),(530,100),(484,94),(450,110),(440,76)])
patch("east_hill_meadow","Cỏ rìa đồi phía đông bắc","grove","meadow",
 [(668,0),(813,0),(840,40),(819,96),(786,137),(734,137),(698,110),(682,72)])
patch("east_hill_grove","Dưới cụm thông đầu đồi","grove","forest_floor",
 [(692,9),(752,1),(794,14),(814,48),(781,106),(730,123),(700,91)])
patch("ore_upper_outcrop","Bãi đá linh thiết bắc","habitat","rocky_ground",
 [(927,40),(961,31),(1008,56),(1005,116),(1004,162),(984,209),(948,210),(928,187),(919,153),(929,101)])
patch("ore_lower_outcrop","Bãi đá linh thiết nam","habitat","rocky_ground",
 [(941,599),(975,592),(1003,604),(1008,636),(1003,678),(958,701),(931,667),(931,628)])
patch("east_herb_grove","Dược thảo rìa rừng đông","habitat","forest_floor",
 [(928,352),(972,338),(1001,363),(1004,398),(976,425),(937,418),(920,390)])
patch("river_herb_wet","Dược thảo mọc tự nhiên bên suối","habitat","riparian_grass",
 [(52,422),(85,411),(94,442),(91,479),(76,503),(55,501),(48,475),(45,445)])
patch("south_agricultural_margin","Đất thấp quanh ruộng và vườn","field_margin","riparian_grass",
 [(205,549),(249,538),(313,552),(346,548),(394,565),(450,555),(460,609),(448,670),(410,691),(327,680),(277,697),(215,682),(200,641)])
patch("orchard_margin","Rìa tán vườn cây Nam Điền","field_margin","meadow",
 [(347,567),(405,563),(449,583),(459,617),(448,672),(404,688),(359,674),(342,630)])
patch("shrine_bamboo_margin","Thảm cỏ bao Tĩnh Viên","grove","meadow",
 [(458,415),(499,425),(533,442),(583,436),(625,427),(663,457),(670,527),(666,599),(638,655),(606,683),(543,682),(481,692),(458,646),(463,590),(450,528)])
patch("shrine_west_floor","Đất dưới trúc Tĩnh Viên","grove","forest_floor",
 [(463,422),(500,438),(501,475),(490,506),(477,545),(488,584),(475,633),(495,677),(469,686),(450,644),(456,585),(448,529)])
patch("shrine_east_floor","Rặng trúc phía đông điện thờ","grove","forest_floor",
 [(619,433),(657,439),(675,474),(669,521),(664,564),(647,605),(659,656),(632,680),(608,650),(619,597),(623,549),(610,507)])
patch("east_meadow","Đồng cỏ rìa làng","meadow","meadow",
 [(690,426),(735,417),(784,437),(845,422),(898,445),(916,495),(905,565),(919,617),(895,682),(821,700),(750,686),(713,660),(691,603),(681,532)])
patch("east_meadow_grove_n","Cụm cây trong đồng cỏ","grove","forest_floor",
 [(721,465),(774,463),(802,494),(801,537),(773,563),(728,550),(711,513)])
patch("east_meadow_grove_s","Cụm cây phía nam đồng cỏ","grove","forest_floor",
 [(807,574),(865,567),(895,600),(887,656),(857,687),(808,680),(792,642)])
patch("seam_soft_verge","Cỏ chuyển tiếp lối sang ngoại vực","seam_verge","meadow",
 [(904,220),(969,216),(1008,239),(1018,252),(1000,265),(948,261),(914,254)])
patch("seam_south_verge","Rìa cỏ dưới đường cổng đông","seam_verge","meadow",
 [(910,302),(952,300),(994,301),(1017,319),(1008,347),(969,338),(928,349),(903,333)])
# Worn courtyard ground follows actual door feet and shared lanes; no large
# rigid rectangles. NavGrid may prefer these worn surfaces but still checks
# the real building,fence,tree and river collider before movement.
patch("north_rear_court","Sân chung hai nhà sau","courtyard","packed_earth",
 [(218,103),(251,98),(291,105),(321,101),(355,96),(396,101),(438,106),(441,123),(415,134),(375,130),(334,138),(298,129),(258,136),(221,125)])
patch("north_front_court","Ngõ sân trước xóm Bắc","courtyard","packed_earth",
 [(216,231),(246,224),(272,229),(302,221),(331,229),(356,220),(388,218),(417,226),(435,240),(428,260),(402,265),(369,256),(336,264),(305,259),(270,268),(238,258),(217,251)])
patch("tea_worn_stones","Sân lát trước trà quán","door_yard","stone_wear",
 [(449,214),(479,209),(514,215),(548,214),(563,238),(555,266),(526,271),(489,264),(454,267),(440,242)])
patch("herb_worn_stones","Bậc đá trước Bách Thảo Đường","door_yard","stone_wear",
 [(584,220),(616,214),(652,217),(683,226),(699,247),(688,267),(657,273),(627,264),(592,271),(576,246)])
patch("market_west_ground","Đất giẫm quanh quầy Tây","market","packed_earth",
 [(430,302),(470,294),(510,302),(539,321),(535,349),(511,361),(465,362),(439,353),(419,329)])
patch("market_east_ground","Đất giẫm quanh quầy Đông","market","packed_earth",
 [(556,302),(596,294),(635,302),(670,325),(668,350),(641,362),(600,356),(568,363),(548,340)])
patch("well_court","Sân giếng làng","courtyard","packed_earth",
 [(529,359),(560,353),(584,362),(596,382),(582,401),(551,407),(527,395),(518,380)])
patch("forge_worn_yard","Đất nện sân lò rèn","workshop","packed_earth",
 [(784,195),(821,199),(854,192),(894,198),(920,215),(923,242),(897,258),(859,263),(812,258),(779,249),(770,222)])
patch("training_worn_ground","Đất giẫm võ trường","training","packed_earth",
 [(750,320),(784,310),(819,315),(846,321),(862,343),(859,377),(845,405),(799,410),(762,398),(740,380),(736,346)])
patch("south_front_court","Sân chung hai hộ Nam Điền","courtyard","packed_earth",
 [(232,483),(268,478),(307,482),(335,477),(373,479),(408,480),(443,488),(454,510),(443,535),(402,541),(368,534),(335,542),(302,536),(268,541),(234,530),(222,508)])
patch("shrine_stone_court","Sân đá tĩnh tu","shrine","stone_wear",
 [(531,467),(548,456),(573,457),(596,471),(603,492),(592,521),(570,533),(545,530),(526,517),(519,495)])
# Subtle packed soil at the entrances of rear houses, not a tiled city apron.
patch("north_rear_steps","Dấu lối đi trước hai nhà","door_yard","packed_earth",
 [(238,96),(288,93),(304,109),(295,121),(243,124),(228,112)])
patch("north_rear_steps_e","Dấu lối đi nhà Lý","door_yard","packed_earth",
 [(364,93),(413,92),(434,108),(419,122),(374,124),(352,111)])
d["ground_patches"]=patches
# Convert visual-only broad courtyard rectangular masks to actual irregular
# patches above. The centerline-generated 100 narrow road rectangles remain
# exactly the same; path connectivity/physics never inferred from textures.
broad={(218,106,220,26,"dirt"),(224,229,205,31,"dirt"),(446,225,114,36,"stone"),(582,230,111,35,"stone"),
 (448,300,86,54,"dirt"),(559,300,102,54,"dirt"),(530,364,54,34,"dirt"),(782,206,136,47,"dirt"),
 (748,323,105,76,"dirt"),(233,487,209,42,"dirt"),(528,464,64,64,"plaza")}
town["paths"]=[p for p in town["paths"] if tuple(p[k] for k in ("x","y","w","h","kind")) not in broad]
# Remove inaccurate painted rectangular beds at wild gathering sites and
# generic earth over rocky outcrops. Real cultivated farm tiles stay.
overlaid={"north_shared_yard","south_shared_yard","market_food_yard","forge_yard","shrine_front",
 "forge_ridge","east_ore_edge","east_herb_patch","west_herb_patch"}
for l in d["lots"]:
 if l["id"] in overlaid:l.pop("surface",None)
# Garden/ground props placed in clear visual clusters, not resource nodes.
# Existing tree/rock/fence positions retained; new real obstacles only away
# from doors, POIs and road centerlines (native collider route test verifies).
prefix="natural_"
town["props"]=[p for p in town["props"] if not p["id"].startswith(prefix)]
def prop(id,kind,x,y,radius,art_width):
 town["props"].append(dict(id=prefix+id,kind=kind,x=x,y=y,radius=radius,art_width=art_width))
flower_groups={
 "rear_c":[(235,107),(302,110)],"rear_f":[(350,104),(421,102)],
 "front_d":[(232,232),(309,235)],"front_a":[(342,215),(424,223)],
 "south_e":[(244,485),(321,487)],"south_b":[(365,483),(440,486)],
 "market_verge":[(549,367),(584,392)],"shrine_verge":[(515,470),(608,483)],
 "river_verge":[(67,414),(87,493)],"meadow":[(730,453),(806,477),(884,540),(762,645)]
}
for g,points in flower_groups.items():
 for i,(x,y) in enumerate(points):prop(f"flowers_{g}_{i}","meadow-flower-patch",x,y,0,20+4*(i%2))
# Existing generated bamboo as garden hedge; trunk is a real radius.
for i,(x,y) in enumerate([(217,140),(216,169),(215,199),(446,146),(446,181),
 (228,377),(244,378),(460,425),(464,447),(654,606),(665,613)]):
 prop(f"hedge_bamboo_{i}","bamboo",x,y,6,26)
# Ground roots and rock clusters contextualize actual forest edge and ore.
for i,(x,y) in enumerate([(478,83),(520,72),(744,110),(763,90),(755,511),(846,627)]):
 prop(f"root_edge_{i}","forest-root-edge",x,y,0,31)
for i,(x,y) in enumerate([(974,121),(989,184),(984,645)]):
 prop(f"outcrop_rock_{i}","forest-rock-cluster",x,y,6,27)
P.write_text(json.dumps(town,ensure_ascii=False,indent=2)+"\n")
