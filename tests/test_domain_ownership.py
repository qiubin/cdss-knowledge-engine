import json
import pytest
from src.domains.ownership import DomainOwnershipError, require_owner
from src.kg.client import JsonGraphClient
from src.rules.repository import JsonRuleRepository


def test_owner_aliases_and_missing_metadata(monkeypatch):
    monkeypatch.setenv('CDSS_APP_DOMAIN', 'tcm')
    require_owner({'domain': '中医'})
    with pytest.raises(DomainOwnershipError):
        require_owner({})
    with pytest.raises(DomainOwnershipError):
        require_owner({'domain': 'western'})


def test_foreign_graph_rejected_below_api(monkeypatch, tmp_path):
    monkeypatch.setenv('CDSS_APP_DOMAIN', 'western')
    path = tmp_path / 'graph.json'
    path.write_text(json.dumps({'domain': 'tcm'}))
    with pytest.raises(DomainOwnershipError):
        JsonGraphClient(str(path))


def test_foreign_rule_rejected_below_api(monkeypatch, tmp_path):
    monkeypatch.setenv('CDSS_APP_DOMAIN', 'western')
    (tmp_path / 'managed_rules.json').write_text(json.dumps([{'domain': 'tcm'}]))
    with pytest.raises(DomainOwnershipError):
        JsonRuleRepository(str(tmp_path))
