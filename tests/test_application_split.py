"""Application surfaces must not advertise the other clinical domain."""
import pytest
from src.apps.factory import build_index, create_app


@pytest.mark.parametrize('domain,allowed,forbidden', [
    ('western', 'inference', 'tcmInference'),
    ('tcm', 'tcmInference', 'inference'),
])
def test_frontend_navigation(domain, allowed, forbidden):
    html = build_index(domain)
    assert f'data-route="{allowed}"' in html
    assert f'data-route="{forbidden}"' not in html
    assert f'window.CDSS_APP_DOMAIN="{domain}"' in html


def test_tcm_excludes_western_workflows():
    app = create_app('tcm')
    paths = [r.path for r in app.routes]
    assert not any('cardiomyopathy' in path for path in paths)
    assert not any('scenarios' in path for path in paths)


def test_western_excludes_tcm_parser():
    app = create_app('western')
    assert not any(r.path.endswith('/tcm/parse-record') for r in app.routes)


def test_nested_domain_rejected():
    from fastapi import HTTPException
    from src.apps.domain_boundary import validate_domain
    with pytest.raises(HTTPException):
        validate_domain({'items': [{'domain': 'tcm'}]}, 'western')
    validate_domain({'items': [{'domain': 'shared'}]}, 'western')


def test_http_domain_boundary():
    from fastapi.testclient import TestClient
    client = TestClient(create_app('western'))
    assert client.get('/api/profiles/tcm').status_code == 404
    assert client.get('/api/profiles?domain=tcm').status_code == 422
    assert client.post('/api/inference/run', json={'patient': {'domain': 'tcm'}}).status_code == 422
    assert client.get('/api/health').json()['domain'] == 'western'


def test_migration_is_non_destructive_and_filters_owned_assets(tmp_path):
    import json
    from scripts.init_domain_runtime import initialize
    source = tmp_path / 'source'
    (source / 'rules').mkdir(parents=True)
    original = [{'rule_id': 'W', 'domain': 'western'}, {'rule_id': 'T', 'domain': 'tcm'}]
    (source / 'rules' / 'rules.json').write_text(json.dumps(original))
    target = initialize('tcm', tmp_path / 'runtime', source)
    assert json.loads((target / 'rules' / 'rules.json').read_text()) == [original[1]]
    assert json.loads((source / 'rules' / 'rules.json').read_text()) == original
    with pytest.raises(ValueError):
        initialize('tcm', tmp_path / 'runtime', source)
