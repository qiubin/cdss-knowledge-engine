"""Build a standalone static application directory for one domain."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from src.apps.factory import STATIC_DIR, build_index


def build(domain, output):
    if domain not in {'western', 'tcm'}:
        raise ValueError('Unsupported domain')
    output = Path(output)
    if output.exists():
        raise ValueError('Build output must not already exist')
    shutil.copytree(STATIC_DIR, output / 'static')
    (output / 'index.html').write_text(build_index(domain))
    (output / 'static' / 'index.html').unlink(missing_ok=True)
    other = 'western' if domain == 'tcm' else 'tcm'
    (output / 'static' / 'domains' / f'{other}-pages.js').unlink(missing_ok=True)
    if domain == 'tcm':
        for name in ['cardiomyopathy.html', 'cardiomyopathy.js']:
            (output / 'static' / name).unlink(missing_ok=True)
    files = {str(path.relative_to(output)): hashlib.sha256(path.read_bytes()).hexdigest()
             for path in sorted(output.rglob('*')) if path.is_file()}
    (output / 'release.json').write_text(json.dumps({'domain': domain, 'files': files}, indent=2))
    return output

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('domain', choices=['western', 'tcm'])
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    print(build(args.domain, args.output))
