import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec=importlib.util.spec_from_file_location("adapter",Path(__file__).resolve().parents[1]/"tools"/"import_aleph_osm.py")
adapter=importlib.util.module_from_spec(spec);spec.loader.exec_module(adapter)
XML="""<?xml version="1.0" encoding="UTF-8"?>
<osm version="0.6" generator="Aleph" attribution="https://www.openstreetmap.org/copyright" license="https://opendatacommons.org/licenses/odbl/1-0/">
<bounds minlat="25.071" minlon="121.485" maxlat="25.074" maxlon="121.489"/>
<node id="1" lat="25.072" lon="121.486"/><node id="2" lat="25.073" lon="121.486"/>
<node id="3" lat="25.072" lon="121.486"/><node id="4" lat="25.072" lon="121.487"/>
<node id="5" lat="25.073" lon="121.487"/>
<way id="10"><nd ref="1"/><nd ref="2"/><tag k="highway" v="primary"/><tag k="bridge" v="yes"/><tag k="layer" v="1"/></way>
<way id="11"><nd ref="3"/><nd ref="4"/><tag k="highway" v="residential"/><tag k="access" v="private"/></way>
<way id="12"><nd ref="2"/><nd ref="5"/><tag k="highway" v="primary_link"/><tag k="oneway" v="yes"/></way>
<way id="20"><nd ref="1"/><nd ref="2"/><nd ref="5"/><nd ref="4"/><nd ref="1"/><tag k="building" v="yes"/><tag k="name" v="測試建築"/></way>
<way id="21"><nd ref="1"/><nd ref="2"/><nd ref="5"/><nd ref="1"/></way>
<relation id="30"><member type="way" ref="21" role="outer"/><tag k="type" v="multipolygon"/><tag k="building" v="yes"/></relation>
</osm>"""
class ImportTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.folder=Path(self.tmp.name)
        self.manifest={"format":"aleph-python","options":{"include":["osm"]},"stages":[{"mode":"osm","results":[{"filename":"map.osm","source_url":"https://download.geofabrik.de/asia/taiwan-latest.osm.pbf","captured_at":"2026-12-15T00:00:00Z","osm_data_at":None}]}]}
        self.write()
    def write(self,xml=XML):
        (self.folder/"map.osm").write_text(xml,encoding="utf-8")
        (self.folder/"manifest.json").write_text(json.dumps(self.manifest),encoding="utf-8")
    def test_geometry_and_provenance(self):
        a=adapter.convert(self.folder);self.assertEqual(a,adapter.convert(self.folder))
        self.assertEqual(a["nodes"]["1"],a["nodes"]["3"])
        self.assertNotEqual(a["roads"]["10"]["nodes"][0],a["roads"]["11"]["nodes"][0])
        self.assertEqual(a["roads"]["10"]["tags"]["layer"],"1")
        self.assertEqual(a["roads"]["10"]["tags"]["bridge"],"yes")
        self.assertEqual(a["roads"]["11"]["tags"]["access"],"private")
        self.assertEqual(a["roads"]["12"]["tags"]["oneway"],"yes")
        self.assertNotIn("height",a["footprints"]["20"]["tags"])
        self.assertEqual(a["buildingRelations"]["30"]["members"][0]["ref"],"21")
        self.assertIn("21",a["relationWays"]);self.assertEqual(a["license"],"ODbL-1.0")
        self.assertEqual(len(a["source"]["xmlSHA256"]),64)
    def test_reject_mixed_capture(self):
        self.manifest["options"]["include"]=["osm","streetview"];self.write()
        with self.assertRaisesRegex(ValueError,"only OSM"):adapter.convert(self.folder)
    def test_reject_missing_node(self):
        self.write(XML.replace('ref="5"','ref="999"'))
        with self.assertRaisesRegex(ValueError,"incomplete way"):adapter.convert(self.folder)
    def test_reject_missing_attribution(self):
        self.write(XML.replace('attribution="https://www.openstreetmap.org/copyright"',''))
        with self.assertRaisesRegex(ValueError,"attribution"):adapter.convert(self.folder)
    def test_reject_outside_area(self):
        self.write(XML.replace('minlat="25.071"','minlat="24"'))
        with self.assertRaisesRegex(ValueError,"outside Sanlu"):adapter.convert(self.folder)
    def test_reject_entities(self):
        self.write(XML.replace("<osm ",'<!DOCTYPE osm [<!ENTITY x "bad">]><osm ',1))
        with self.assertRaisesRegex(ValueError,"entities"):adapter.convert(self.folder)
if __name__=="__main__":unittest.main()
