"""Validate release and external storage boundaries before app imports."""
import json
import os
from pathlib import Path


def validate_deployment(domain):
    frontend = os.getenv('CDSS_FRONTEND_ROOT')
    if frontend:
        path = Path(frontend).resolve()
        manifest = path / 'release.json'
        if not manifest.is_file() or json.loads(manifest.read_text()).get('domain') != domain:
            raise RuntimeError('Frontend release belongs to another domain or has no manifest')
        if not (path / 'index.html').is_file() or not (path / 'static').is_dir():
            raise RuntimeError('Incomplete frontend release')
    if os.getenv('NEO4J_URI') and not os.getenv('NEO4J_DATABASE'):
        raise RuntimeError('Explicit NEO4J_DATABASE is required for a domain deployment')
    workflow = os.getenv('CDSS_WORKFLOW_DB')
    if workflow:
        root = Path(os.environ['CDSS_RUNTIME_ROOT']).resolve()
        path = Path(workflow).resolve()
        if root not in path.parents:
            raise RuntimeError('Workflow database must be inside the domain runtime')
