"""Checks real generated content and deterministic exact-once ownership."""
import hashlib
import importlib.util
import json
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("chunks",ROOT/"world/build_chunks.py")
compiler=importlib.util.module_from_spec(spec);spec.loader.exec_module(compiler)

class Chunks(unittest.TestCase):
    def test_determinism_and_partition(self):
        generated=compiler.outputs()
        self.assertEqual(generated,compiler.outputs())
        for path,data in generated.items():
            self.assertEqual((compiler.OUTPUT/path).read_bytes(),data)
        index=json.loads(generated["index.json"])
        counts={z["zone_id"]:len(z["chunks"]) for z in index["zones"]}
        cat=compiler.read(ROOT/"content/world-catalog.json")
        self.assertEqual(set(counts),{z["id"] for z in cat["zones"] if z["status"]=="active"})
        self.assertEqual(counts["thanh_khe_thon"],4)
        self.assertEqual(counts["thanh_khe_ngoai_vuc"],6)
        for zone in index["zones"]:
            src=next(z for z in cat["zones"] if z["id"]==zone["zone_id"])
            world=compiler.read(ROOT/"content"/src["content_file"])
            self.assertEqual(zone["name"],world["name"])
            self.assertEqual(zone["river"],world["river"])
            if world.get("interior"):self.assertEqual(zone["interior"],world["interior"])
            if world.get("landscape"):
                self.assertEqual(zone["landscape"],{k:world["landscape"][k] for k in ("revision","status","river","resource_habitats","mob_habitats")})
            if world.get("design"):
                self.assertEqual(zone["design"],{k:world["design"][k] for k in ("status","layout_revision","terrain","economy_sites") if k in world["design"]})
            records={}
            owner_ids=[]
            area=0
            for c in zone["chunks"]:
                blob=generated[c["path"]]
                self.assertEqual(len(blob),c["bytes"])
                self.assertEqual(hashlib.sha256(blob).hexdigest(),c["sha256"])
                parsed=json.loads(blob)
                a,b,x,y=parsed["bounds_px"];area+=(x-a)*(y-b)
                self.assertEqual(parsed["source_revision"],zone["source_revision"])
                self.assertEqual(parsed["river"],world["river"])
                if world.get("interior"):self.assertEqual(parsed["interior"],world["interior"])
                for r in parsed["records"]:
                    self.assertEqual(r["data"],compiler.entries(world,r["category"])[r["source_ordinal"]])
                    if r["category"]=="props" and r["data"].get("block_size"):
                        p=r["data"];bx,by=p["block_size"];l,t,rgt,btm=r["bounds_px"]
                        self.assertLessEqual(l,p["x"]-bx/2-5)
                        self.assertGreaterEqual(rgt,p["x"]+bx/2+5)
                        self.assertLessEqual(t,p["y"]-by/2-5)
                        self.assertGreaterEqual(btm,p["y"]+by/2+5)
                    if r["id"] in records:self.assertEqual(records[r["id"]],r)
                    records[r["id"]]=r
                owner_ids+=parsed["owned_ids"]
                self.assertEqual({r["id"] for r in parsed["records"] if r["owner"]==[c["cx"],c["cy"]]},set(parsed["owned_ids"]))
                for nx,ny in c["neighbors"]:
                    neighbor=next(n for n in zone["chunks"] if n["cx"]==nx and n["cy"]==ny)
                    self.assertIn([c["cx"],c["cy"]],neighbor["neighbors"])
            self.assertEqual(area,world["width"]*world["height"])
            self.assertEqual(len(records),sum(len(compiler.entries(world,k)) for k in compiler.CATEGORIES))
            self.assertEqual(sorted(owner_ids),sorted(records))

if __name__=="__main__":unittest.main()
