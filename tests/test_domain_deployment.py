import json
import pytest
from scripts.build_domain_frontend import build
from src.apps.deployment import validate_deployment


def test_wrong_frontend_rejected(monkeypatch, tmp_path):
    release = build('tcm', tmp_path / 'web')
    monkeypatch.setenv('CDSS_FRONTEND_ROOT', str(release))
    validate_deployment('tcm')
    with pytest.raises(RuntimeError, match='Frontend'):
        validate_deployment('western')
    manifest = json.loads((release / 'release.json').read_text())
    assert 'index.html' in manifest['files']


def test_neo4j_requires_database(monkeypatch):
    monkeypatch.setenv('NEO4J_URI', 'bolt://example:7687')
    monkeypatch.delenv('NEO4J_DATABASE', raising=False)
    with pytest.raises(RuntimeError, match='NEO4J_DATABASE'):
        validate_deployment('western')


def test_workflow_database_cannot_escape_runtime(monkeypatch, tmp_path):
    monkeypatch.setenv('CDSS_RUNTIME_ROOT', str(tmp_path / 'western'))
    monkeypatch.setenv('CDSS_WORKFLOW_DB', str(tmp_path / 'tcm' / 'workflow.sqlite3'))
    with pytest.raises(RuntimeError, match='Workflow'):
        validate_deployment('western')


def test_built_frontend_contains_only_owned_business_module(tmp_path):
    for domain, other in [('tcm', 'western'), ('western', 'tcm')]:
        release = build(domain, tmp_path / domain)
        assert (release / 'static' / 'domains' / f'{domain}-pages.js').is_file()
        assert not (release / 'static' / 'domains' / f'{other}-pages.js').exists()
        html = (release / 'index.html').read_text()
        assert f'{domain}-pages.js' in html
        assert f'{other}-pages.js' not in html
