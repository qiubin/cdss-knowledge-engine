"""Configure application isolation before importing any business module."""

from src.runtime import PROJECT_ROOT
import os
import json
from pathlib import Path


def configure(domain: str) -> None:
    existing = os.environ.get('CDSS_APP_DOMAIN')
    if existing and existing != domain:
        raise RuntimeError('TCM and western applications must run in separate processes')
    if any(name in __import__('sys').modules for name in
           ('src.api.main', 'src.api.routes.inference', 'src.extraction.repository')):
        raise RuntimeError('Domain application must be imported before business repositories')
    os.environ['CDSS_APP_DOMAIN'] = domain
    default = PROJECT_ROOT / 'var' / domain
    os.environ.setdefault('CDSS_RUNTIME_ROOT', str(default))
    if not (Path(os.environ['CDSS_RUNTIME_ROOT']) / 'data').is_dir():
        raise RuntimeError('Initialize isolated data with scripts/init_domain_runtime.py first')

    manifest = Path(os.environ['CDSS_RUNTIME_ROOT']) / 'migration-report.json'
    if not manifest.is_file() or json.loads(manifest.read_text()).get('domain') != domain:
        raise RuntimeError('Runtime ownership manifest is missing or belongs to another domain')

    from .deployment import validate_deployment
    validate_deployment(domain)
