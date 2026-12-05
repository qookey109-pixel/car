import hashlib, json, shutil
from pathlib import Path
root=Path('candidate-package')
root.mkdir()
assert Path('accepted-build/dist/index.html').is_file()
budget=json.loads(Path('accepted-build/test-results/asset-size.json').read_text())
assert budget['totalBytes']<=1_000_000 and budget['initialGzipBytes']<=220_000
shutil.copytree('accepted-build/dist',root/'site')
(root/'site/PREVIEW_SHA.txt').write_text('df1c9dc0a954c06024e30b29ecf4a6bf34d4163f\n')
shutil.copy('accepted-build/test-results/asset-size.json',root/'asset-size.json')
files=[{'path':p.relative_to(root/'site').as_posix(),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted((root/'site').rglob('*')) if p.is_file()]
assert sum(p['bytes'] for p in files if p['path']!='PREVIEW_SHA.txt')==budget['totalBytes']
assert any(p['path']=='models/vehicles/player_car.glb' for p in files)
(root/'SHA256_MANIFEST.json').write_text(json.dumps({'source_sha':'df1c9dc0a954c06024e30b29ecf4a6bf34d4163f','files':files,'site_bytes':sum(p['bytes'] for p in files)},indent=2)+'\n')
(root/'README.txt').write_text('SANLU NIGHT RUN Design Pilot\nServe site/ over HTTP(S). Optional GLB: ?assets=glb. Local performance monitor: ?perf=1. T or ?tune=1 for tuning. Practice results excluded from PBs; older physics PBs not directly comparable. No real-device FPS certification.\nExact SHA: df1c9dc0a954c06024e30b29ecf4a6bf34d4163f\n')
