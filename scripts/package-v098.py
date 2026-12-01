import hashlib, json, shutil
from pathlib import Path
root=Path('candidate-package')
root.mkdir()
shutil.copytree('candidate/dist',root/'site')
(root/'site/PREVIEW_SHA.txt').write_text('1099a9dd5a80e4941778952abf15f10157c6c5b3\n')
shutil.copy('candidate/test-results/asset-size.json',root/'asset-size.json')
files=[{'path':p.relative_to(root/'site').as_posix(),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted((root/'site').rglob('*')) if p.is_file()]
assert sum(p['bytes'] for p in files)<=2000000
assert any(p['path']=='models/vehicles/player_car.glb' for p in files)
(root/'SHA256_MANIFEST.json').write_text(json.dumps({'source_sha':'1099a9dd5a80e4941778952abf15f10157c6c5b3','files':files,'site_bytes':sum(p['bytes'] for p in files)},indent=2)+'\n')
(root/'README.txt').write_text('SANLU NIGHT RUN V0.9.8 Adaptive Performance\nServe site/ over HTTP(S). Optional GLB: ?assets=glb. Local performance monitor: ?perf=1. No real-device FPS certification.\nExact SHA: 1099a9dd5a80e4941778952abf15f10157c6c5b3\n')
