import importlib.util,json,unittest,copy,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
s=importlib.util.spec_from_file_location("builder",ROOT/"tools/build_aleph_scene.py");b=importlib.util.module_from_spec(s);s.loader.exec_module(b)
class SceneTest(unittest.TestCase):
    def setUp(self):
        self.loop=json.loads((ROOT/"data/sanlu/sanchong-loop-osm.json").read_text())
        self.data={"schema":"car-sanlu-osm-v1","license":"ODbL-1.0","attribution":"OSM","attributionUrl":"https://www.openstreetmap.org/copyright","source":{},"nodes":copy.deepcopy(self.loop["nodes"]),"roads":{w["id"]:{"nodes":w["nodes"],"tags":{"highway":w["kind"]}} for w in self.loop["ways"]},"footprints":{},"buildingRelations":{}}
        lat,lon=self.loop["nodes"][self.loop["anchor"]]
        def add(id,ring,tags):
            refs=[]
            for i,(x,z) in enumerate(ring):
                n=str(id)+"-"+str(i);refs.append(n);self.data["nodes"][n]=[lat-math.degrees(z/b.R),lon+math.degrees(x/(b.R*math.cos(math.radians(lat))))]
            self.data["footprints"][str(id)]={"nodes":refs+[refs[0]],"tags":tags}
        add(1,[(-45,-17),(-40,-17),(-40,-12),(-45,-12)],{"building":"yes","building:levels":"4"})
        add(2,[(-1,-1),(1,-1),(1,1),(-1,1)],{"building":"yes"})
        add(3,[(1000,1000),(1005,1000),(1005,1005),(1000,1005)],{"building":"yes"})
    def test_filter_and_height(self):
        result=b.build(self.data,self.loop);self.assertEqual([v["id"] for v in result["buildings"]],["1"])
        self.assertEqual(result["buildings"][0]["height"],12);self.assertEqual(result["stats"]["skipped"]["roadClearance"],1);self.assertEqual(result["stats"]["skipped"]["outside"],1)
    def test_route_drift(self):
        self.data["nodes"][self.loop["anchor"]][0]+=.001
        with self.assertRaisesRegex(ValueError,"moved"):b.build(self.data,self.loop)
    def test_bridge_conflict(self):
        self.data["roads"][self.loop["ways"][0]["id"]]["tags"]["bridge"]="yes"
        with self.assertRaisesRegex(ValueError,"no longer flat"):b.build(self.data,self.loop)
if __name__=="__main__":unittest.main()
