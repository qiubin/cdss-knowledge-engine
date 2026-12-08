"""Restore owned source documents and history into an initialized runtime.

Only files linked by explicit document, graph or rule identifiers are copied.
Unknown ownership remains in the report; source data is never changed.
"""
import argparse
import json
import re
import shutil
from pathlib import Path


def migrate(source, runtime):
    source, runtime = Path(source), Path(runtime)
    manifest = json.loads((runtime / 'migration-report.json').read_text())
    target = runtime / 'data'
    graphs = {p.name for p in (target / 'kg').glob('*.json')}
    docs, rules = set(), set()
    def scan(value):
        if isinstance(value, dict):
            for key, child in value.items():
                if key in {'doc_id', 'guideline_id'} and isinstance(child, str) and child.startswith('DOC-'):
                    docs.add(child)
                if key == 'rule_id' and isinstance(child, str):
                    rules.add(child)
                scan(child)
        elif isinstance(value, list):
            for child in value: scan(child)
        elif isinstance(value, str):
            docs.update(re.findall(r'DOC-[A-Za-z0-9]+', value))
    for folder in ['kg', 'rules', 'guide_packages']:
        for path in (target / folder).glob('*.json'):
            scan(json.loads(path.read_text()))
    # Parsed upload records provide explicit ownership even when no graph was
    # produced (failed or interrupted extraction). Preserve those documents too.
    conflicts = set()
    for path in (source / 'uploads').glob('*.parsed.json'):
        try:
            record = json.loads(path.read_text())
        except (ValueError, UnicodeDecodeError):
            continue
        owner = (record.get('extraction') or {}).get('domain') or record.get('domain')
        doc_id = record.get('doc_id')
        if not isinstance(doc_id, str):
            continue
        if owner == manifest['domain']:
            docs.add(doc_id)
        elif owner in {'western', 'tcm'} and doc_id in docs:
            conflicts.add(doc_id)
    docs.difference_update(conflicts)
    report = {'domain': manifest['domain'], 'copied': [], 'already_present': [], 'extended_logs': [], 'unresolved': [], 'documents': sorted(docs), 'ownership_conflicts': sorted(conflicts)}
    for path in source.rglob('*'):
        if not path.is_file(): continue
        rel = path.relative_to(source)
        if rel.parts[0] not in {'uploads', 'review', 'imports', 'rules', 'extraction'}: continue
        if '.bak' in path.name: continue
        owned_doc = any(part == doc or part.startswith(doc + '.') or part.startswith(doc + '_')
                        for part in rel.parts for doc in docs)
        owned_rule = path.suffix == '.jsonl' and path.stem in rules
        rows = None
        if path.suffix == '.jsonl' and not owned_rule:
            rows = []
            for line in path.read_text().splitlines():
                try: row = json.loads(line)
                except ValueError:
                    report['unresolved'].append(str(rel)); continue
                if row.get('graph_filename') in graphs or row.get('rule_id') in rules or row.get('doc_id') in docs:
                    rows.append(line)
            if not rows: continue
        elif not (owned_doc or owned_rule):
            continue
        out = target / rel
        if out.exists():
            expected = ('\n'.join(rows) + '\n').encode() if rows is not None else path.read_bytes()
            if rows is not None and set(out.read_text().splitlines()).issubset(set(rows)):
                existing = set(out.read_text().splitlines())
                missing = [line for line in rows if line not in existing]
                if missing:
                    with out.open('a') as handle:
                        handle.write('\n'.join(missing) + '\n')
                    report['extended_logs'].append(str(rel))
                else:
                    report['already_present'].append(str(rel))
            else:
                key = 'already_present' if out.read_bytes() == expected else 'unresolved'
                report[key].append(str(rel))
            continue
        out.parent.mkdir(parents=True, exist_ok=True)
        if rows is not None: out.write_text('\n'.join(rows) + '\n')
        else: shutil.copy2(path, out)
        report['copied'].append(str(rel))
    (runtime / 'provenance-migration-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
    return report

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', required=True)
    parser.add_argument('--runtime', required=True)
    args = parser.parse_args()
    print(json.dumps(migrate(args.source, args.runtime), ensure_ascii=False, indent=2))
