"""Build ten original clothed player meshes without changing legacy crowd or landmark files."""
import json
import subprocess
from pathlib import Path
from people import make
if __name__=='__main__':
    import sys
    if '--replace-with-legacy' not in sys.argv:
        raise SystemExit('Legacy v0.6.5 builder would overwrite the rigged residents. Use tools/atelier/pack.py instead.')
    subprocess.run(['node','tools/draw-faces.mjs'],check=True)
    for a in json.loads(Path('public/content/avatars.json').read_text(encoding='utf8')):
        make(a['gender']=='女',a)
