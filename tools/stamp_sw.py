"""Rewrite VERSION and ASSETS in sw.js from the files on disk. Run before each deploy.

VERSION is a hash of every precached file, so any change makes installed copies update.
"""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PATTERNS = ['index.html', 'manifest.webmanifest', 'css/*.css', 'js/*.js', 'icons/*.svg', 'icons/*.png',
            'fonts/*.woff2', 'data/library.json', 'data/books/*.json']

files = sorted({p.relative_to(ROOT).as_posix() for pat in PATTERNS for p in ROOT.glob(pat)})
digest = hashlib.sha256()
for f in files:
    digest.update(f.encode() + b'\0' + (ROOT / f).read_bytes())
version = digest.hexdigest()[:10]

sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
sw = re.sub(r"const VERSION = '[^']*';", f"const VERSION = '{version}';", sw)
assets = ',\n'.join(f'  {json.dumps(f)}'.replace('"', "'") for f in ['./'] + files)
sw = re.sub(r'const ASSETS = \[.*?\];', f'const ASSETS = [\n{assets},\n];', sw, flags=re.S)
(ROOT / 'sw.js').write_text(sw, encoding='utf-8', newline='\n')
print(f'sw.js: version {version}, {len(files) + 1} assets')
