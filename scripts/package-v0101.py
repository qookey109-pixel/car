import hashlib, json, shutil
from pathlib import Path
root=Path('candidate-package')
root.mkdir()
shutil.copytree('candidate/dist',root/'site')
(root/'site/PREVIEW_SHA.txt').write_text('75560a29ccc34520e4f49f606f04f90605358397\n')
shutil.copy('candidate/test-results/asset-size.json',root/'asset-size.json')
files=[{'path':p.relative_to(root/'site').as_posix(),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted((root/'site').rglob('*')) if p.is_file()]
assert sum(p['bytes'] for p in files)<=2000000
assert any(p['path']=='models/vehicles/player_car.glb' for p in files)
(root/'SHA256_MANIFEST.json').write_text(json.dumps({'source_sha':'75560a29ccc34520e4f49f606f04f90605358397','files':files,'site_bytes':sum(p['bytes'] for p in files)},indent=2)+'\n')
(root/'README.txt').write_text('SANLU NIGHT RUN V0.10.1 Driving Polish\nServe site/ over HTTP(S). Optional GLB: ?assets=glb. Local performance monitor: ?perf=1. T or ?tune=1 for tuning. Practice results excluded from PBs; older physics PBs not directly comparable. No real-device FPS certification.\nExact SHA: 75560a29ccc34520e4f49f606f04f90605358397\n')
