"""Rewrite VERSION and ASSETS in sw.js from the files on disk. Run before each deploy.

VERSION is a hash of every file the app serves, so any change makes installed copies update. Only the app
and the German books are precached; the English books, covers and recordings are cached when first opened.
"""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PATTERNS = ['index.html', 'manifest.webmanifest', 'css/*.css', 'js/*.js', 'icons/*.svg', 'icons/*.png',
            'fonts/*.woff2', 'data/library.json']
LATER = ['data/books/*.json', 'data/covers/*', 'data/img/*/*', 'data/audio/*/*']

german = [b['id'] for b in json.loads((ROOT / 'data/library.json').read_text(encoding='utf-8')) if b.get('kind') != 'plain']
files = sorted({p.relative_to(ROOT).as_posix() for pat in PATTERNS for p in ROOT.glob(pat)} |
               {f'data/books/{b}.json' for b in german})
served = sorted({p.relative_to(ROOT).as_posix() for pat in LATER for p in ROOT.glob(pat)} | set(files))
digest = hashlib.sha256()
for f in served:
    digest.update(f.encode() + b'\0' + (ROOT / f).read_bytes())
version = digest.hexdigest()[:10]

sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
sw = re.sub(r"const VERSION = '[^']*';", f"const VERSION = '{version}';", sw)
assets = ',\n'.join(f'  {json.dumps(f)}'.replace('"', "'") for f in ['./'] + files)
sw = re.sub(r'const ASSETS = \[.*?\];', f'const ASSETS = [\n{assets},\n];', sw, flags=re.S)
(ROOT / 'sw.js').write_text(sw, encoding='utf-8', newline='\n')
print(f'sw.js: version {version}, {len(files) + 1} assets')
