"""Build dependency-free standalone index.html from the editable source files."""
from pathlib import Path
import argparse
root=Path(__file__).resolve().parent
src=root/'src'
parser=argparse.ArgumentParser()
parser.add_argument('--check',action='store_true',help='verify committed index.html matches sources')
args=parser.parse_args()
html=(src/'index.html').read_text(encoding='utf-8')
for marker,name,tag in [('<link rel="stylesheet" href="style.css">','style.css','style'),('<script src="game.js" defer></script>','game.js','script')]:
    if html.count(marker)!=1:raise SystemExit(f'Missing/duplicate build marker: {marker}')
    html=html.replace(marker,f'<{tag}>\n'+(src/name).read_text(encoding='utf-8')+f'\n</{tag}>')
out=root/'index.html'
if args.check:
    if not out.exists() or out.read_text(encoding='utf-8')!=html:raise SystemExit('index.html is stale; run python build.py and commit it.')
    print('OK: index.html matches src/')
else:
    out.write_text(html,encoding='utf-8')
    print('Built index.html')
