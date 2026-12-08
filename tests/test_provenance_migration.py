import json
from scripts.migrate_domain_provenance import migrate


def test_only_linked_sources_and_audit_are_migrated(tmp_path):
    source, runtime = tmp_path / 'source', tmp_path / 'runtime'
    (source / 'uploads').mkdir(parents=True)
    (source / 'review').mkdir()
    (runtime / 'data' / 'kg').mkdir(parents=True)
    (runtime / 'migration-report.json').write_text(json.dumps({'domain': 'tcm'}))
    (runtime / 'data' / 'kg' / 'tcm.json').write_text(json.dumps({'source': {'doc_id': 'DOC-owned'}}))
    (source / 'uploads' / 'DOC-owned.pdf').write_bytes(b'owned')
    (source / 'uploads' / 'DOC-other.pdf').write_bytes(b'foreign')
    (source / 'review' / 'review_log.jsonl').write_text('\n'.join([
        json.dumps({'graph_filename': 'tcm.json', 'action': 'approve'}),
        json.dumps({'graph_filename': 'other.json', 'action': 'approve'}),
    ]))
    report = migrate(source, runtime)
    assert 'uploads/DOC-owned.pdf' in report['copied']
    assert not (runtime / 'data' / 'uploads' / 'DOC-other.pdf').exists()
    rows = (runtime / 'data' / 'review' / 'review_log.jsonl').read_text().splitlines()
    assert len(rows) == 1
    assert json.loads(rows[0])['graph_filename'] == 'tcm.json'
    assert (source / 'uploads' / 'DOC-owned.pdf').read_bytes() == b'owned'


def test_owned_extraction_checkpoints_follow_document(tmp_path):
    source, runtime = tmp_path / 'source', tmp_path / 'runtime'
    checkpoint = source / 'extraction' / 'checkpoints' / 'DOC-owned'
    checkpoint.mkdir(parents=True)
    (checkpoint / 'chunk.json').write_text('{"answer": "test"}')
    (runtime / 'data' / 'kg').mkdir(parents=True)
    (runtime / 'migration-report.json').write_text('{"domain":"tcm"}')
    (runtime / 'data' / 'kg' / 'tcm.json').write_text('{"doc_id":"DOC-owned"}')
    migrate(source, runtime)
    assert (runtime / 'data' / 'extraction' / 'checkpoints' / 'DOC-owned' / 'chunk.json').is_file()


def test_explicit_upload_owner_restores_unlinked_document(tmp_path):
    source, runtime = tmp_path / 'source', tmp_path / 'runtime'
    (source / 'uploads').mkdir(parents=True)
    (runtime / 'data').mkdir(parents=True)
    (runtime / 'migration-report.json').write_text('{"domain":"tcm"}')
    (source / 'uploads' / 'DOC-new.parsed.json').write_text('{"doc_id":"DOC-new","extraction":{"domain":"tcm"}}')
    (source / 'uploads' / 'DOC-new.pdf').write_bytes(b'owned')
    (source / 'uploads' / 'DOC-other.parsed.json').write_text('{"doc_id":"DOC-other","extraction":{"domain":"western"}}')
    result = migrate(source, runtime)
    assert 'DOC-new' in result['documents']
    assert (runtime / 'data' / 'uploads' / 'DOC-new.pdf').exists()
    assert not (runtime / 'data' / 'uploads' / 'DOC-other.parsed.json').exists()


def test_conflicting_upload_owner_is_quarantined(tmp_path):
    source, runtime = tmp_path / 'source', tmp_path / 'runtime'
    (source / 'uploads').mkdir(parents=True)
    (runtime / 'data' / 'kg').mkdir(parents=True)
    (runtime / 'migration-report.json').write_text('{"domain":"tcm"}')
    (runtime / 'data' / 'kg' / 'tcm.json').write_text('{"doc_id":"DOC-conflict"}')
    (source / 'uploads' / 'DOC-conflict.parsed.json').write_text('{"doc_id":"DOC-conflict","extraction":{"domain":"western"}}')
    report = migrate(source, runtime)
    assert report['ownership_conflicts'] == ['DOC-conflict']
    assert not (runtime / 'data' / 'uploads' / 'DOC-conflict.parsed.json').exists()
