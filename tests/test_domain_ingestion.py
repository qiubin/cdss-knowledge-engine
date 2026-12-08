import asyncio
import pytest
from types import SimpleNamespace
from src.domains.ownership import DomainOwnershipError


def test_tcm_pipeline_rejects_western_worker(monkeypatch):
    from src.domains.tcm.ingestion import _run_tcm_template_job
    monkeypatch.setenv('CDSS_APP_DOMAIN', 'western')
    with pytest.raises(DomainOwnershipError):
        asyncio.run(_run_tcm_template_job(None, services=SimpleNamespace(), parsed={},
                    file_path=None, doc_id='D', doc_title='T', graph_filename='', template=None))


def test_western_pipeline_rejects_tcm_worker(monkeypatch):
    from src.domains.western.ingestion import _run_western_statement_job
    monkeypatch.setenv('CDSS_APP_DOMAIN', 'tcm')
    with pytest.raises(DomainOwnershipError):
        asyncio.run(_run_western_statement_job(None, services=SimpleNamespace(), parsed={},
                    file_path=None, doc_id='D', doc_title='T', graph_filename='',
                    template=None, auto_activate=False))
