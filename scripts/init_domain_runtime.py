"""Create an isolated domain snapshot and an explicit migration inventory."""
import argparse
import json
import shutil
import tempfile
from pathlib import Path

TCM_TYPES = {'syndrome', 'syndrome_element', 'tongue', 'pulse', 'formula', 'herb', 'treatment_method', 'constitution'}


def initialize(domain, destination, source=None):
    if domain not in {'western', 'tcm'}:
        raise ValueError('Unsupported domain')
    source = Path(source or Path(__file__).resolve().parents[1] / 'data')
    destination = Path(destination).resolve()
    target = destination / 'data'
    if target.exists():
        raise ValueError(f'Refusing to overwrite existing runtime: {target}')
    destination.mkdir(parents=True, exist_ok=True)
    inventory = {'domain': domain, 'included': [], 'excluded': [], 'review_required': []}
    def belongs(item, default=None):
        owner = item.get('domain', default)
        return owner in {domain, 'shared'}
    with tempfile.TemporaryDirectory(dir=destination) as staging:
        stage = Path(staging) / 'data'
        stage.mkdir()
        for path in source.rglob('*'):
            if not path.is_file():
                continue
            rel = path.relative_to(source)
            group = rel.parts[0]
            if any(part.startswith('_') for part in rel.parts) or '.bak' in path.name or group in {'review', 'imports', 'workflows'} or path.suffix in {'.sqlite3', '.jsonl'} or path.name == 'config.json':
                inventory['excluded'].append(str(rel)); continue
            payload = None
            if path.suffix == '.json':
                try:
                    payload = json.loads(path.read_text())
                except (ValueError, UnicodeDecodeError):
                    inventory['review_required'].append(str(rel)); continue
            if group in {'kg', 'guide_packages'}:
                if not isinstance(payload, dict) or not belongs(payload):
                    inventory['review_required'].append(str(rel)); continue
            elif group in {'rules', 'templates'}:
                if isinstance(payload, list):
                    payload = [item for item in payload if belongs(item, 'western')]
                else:
                    inventory['review_required'].append(str(rel)); continue
            elif group == 'vocab' and isinstance(payload, list):
                implied = 'tcm' if path.stem in TCM_TYPES else None
                payload = [item for item in payload if belongs(item, implied or 'shared')]
            elif group == 'patients':
                if path.name == 'cases.json' and isinstance(payload, dict):
                    payload['cases'] = [item for item in payload.get('cases', []) if belongs(item, 'western')]
                else:
                    cases_path = source / 'patients' / 'cases.json'
                    cases = json.loads(cases_path.read_text()).get('cases', []) if cases_path.exists() else []
                    owned = {item.get('file') for item in cases if belongs(item, 'western')}
                    if path.name not in owned:
                        inventory['review_required'].append(str(rel)); continue
            elif group in {'uploads', 'extraction'} and path.name != 'config.example.json':
                inventory['review_required'].append(str(rel)); continue
            out = stage / rel
            out.parent.mkdir(parents=True, exist_ok=True)
            if payload is not None:
                out.write_text(json.dumps(payload, ensure_ascii=False, indent=2))
            else:
                shutil.copy2(path, out)
            inventory['included'].append(str(rel))
        # Legacy engine constructor requires this empty graph even for TCM.
        fallback = stage / 'kg' / 'stemi_graph.json'
        if not fallback.exists():
            fallback.parent.mkdir(parents=True, exist_ok=True)
            fallback.write_text(json.dumps({'domain': domain, 'nodes': [], 'relations': [], 'diseases': [], 'evidences': [], 'sources': []}))
        for name in ['uploads', 'review', 'imports', 'rules', 'standards', 'patients', 'guide_packages', 'extraction']:
            (stage / name).mkdir(exist_ok=True)
        stage.rename(target)
    (destination / 'migration-report.json').write_text(json.dumps(inventory, ensure_ascii=False, indent=2))
    return target

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('domain', choices=['western', 'tcm'])
    parser.add_argument('--destination', required=True)
    args = parser.parse_args()
    print(initialize(args.domain, args.destination))
