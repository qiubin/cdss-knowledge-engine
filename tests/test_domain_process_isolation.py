"""Exercise each app in a fresh interpreter with independently migrated assets."""
import os
import subprocess
import sys

from scripts.init_domain_runtime import initialize
from scripts.build_domain_frontend import build


def test_independent_processes(tmp_path):
    for domain, other in [('western', 'tcm'), ('tcm', 'western')]:
        runtime = tmp_path / domain
        initialize(domain, runtime)
        frontend = build(domain, tmp_path / f'{domain}-web')
        env = dict(os.environ, CDSS_RUNTIME_ROOT=str(runtime), CDSS_FRONTEND_ROOT=str(frontend))
        env.pop('CDSS_APP_DOMAIN', None)
        env.pop('NEO4J_URI', None)
        env.pop('CDSS_WORKFLOW_DB', None)
        code = f'''
from fastapi.testclient import TestClient
from src.apps.{domain} import app
with TestClient(app) as client:
    assert client.get('/api/health').json()['domain'] == '{domain}'
    assert client.get('/api/profiles/{other}').status_code == 404
    assert client.get('/api/profiles?domain={other}').status_code == 422
    assert client.get('/').status_code == 200
    assert client.get('/static/app.js').status_code == 200
    response = client.post('/api/inference/run', json={{'domain': '{other}', 'patient': {{}}}})
    assert response.status_code == 422
'''
        result = subprocess.run([sys.executable, '-c', code], env=env, capture_output=True, text=True, timeout=45)
        assert result.returncode == 0, result.stdout + result.stderr
