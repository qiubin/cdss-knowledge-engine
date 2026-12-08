import pytest
from pydantic import ValidationError
from src.domains.tcm.models import TcmRule
from src.domains.western.models import WesternRule
from src.domains.contracts import to_legacy


def test_tcm_target_has_no_disease_field():
    rule = TcmRule(rule_id='T', target_code='S', rule_type='tcm_pattern',
                   conditions={'type': 'observation', 'code': 'X', 'observation_type': 'tongue'},
                   conclusion={'formula_code': 'F'})
    assert 'disease_code' not in rule.model_dump()
    legacy = to_legacy(rule)
    assert legacy.anchor_type == 'syndrome'
    assert legacy.disease_code == 'S'


def test_western_rejects_prescription_fields():
    with pytest.raises(ValidationError):
        WesternRule(rule_id='W', target_code='D', conditions={'type': 'symptom'},
                    conclusion={'formula_code': 'F'})


def test_tcm_rejects_western_rule_kind():
    with pytest.raises(ValidationError):
        TcmRule(rule_id='T', target_code='S', rule_type='diagnosis',
                conditions={'type': 'symptom'}, conclusion={})


def test_explicit_contract_loads_through_rule_repository(tmp_path):
    import json
    from src.rules.repository import JsonRuleRepository
    payload = {'rule_id': 'T', 'domain': 'tcm', 'target_code': 'S',
               'rule_type': 'tcm_pattern', 'conditions': {'type': 'observation', 'code': 'X'},
               'conclusion': {}}
    (tmp_path / 'managed_rules.json').write_text(json.dumps([payload]))
    rule = JsonRuleRepository(str(tmp_path)).get_rule('T')
    assert rule.anchor_type == 'syndrome'
    assert rule.disease_code == 'S'


def test_contract_roundtrip_preserves_rule_metadata():
    from src.domains.contracts import from_legacy
    payload = {'rule_id': 'T', 'domain': 'tcm', 'anchor_type': 'syndrome',
               'disease_code': 'S', 'rule_type': 'tcm_pattern', 'priority': 7,
               'clinical_context': {'schema_version': 3}, 'tags': ['clinical-basis:B'],
               'conditions': {'type': 'observation', 'code': 'X'},
               'conclusion': {'diagnosis': 'S', 'formula_code': 'F', 'regimen': {'days': 7}}}
    contract = from_legacy(payload)
    restored = to_legacy(contract)
    assert restored.priority == 7
    assert restored.tags == payload['tags']
    assert restored.clinical_context == payload['clinical_context']
    assert restored.conclusion.regimen == {'days': 7}


def test_domain_storage_uses_explicit_target(monkeypatch, tmp_path):
    import json
    from src.api.routes.rules import _save_all_rules, _load_all_rules
    monkeypatch.setenv('CDSS_APP_DOMAIN', 'tcm')
    path = tmp_path / 'managed_rules.json'
    payload = {'rule_id': 'T', 'domain': 'tcm', 'anchor_type': 'syndrome',
               'disease_code': 'S', 'rule_type': 'tcm_pattern',
               'conditions': {'type': 'observation', 'code': 'X'},
               'conclusion': {'diagnosis': 'S'}}
    _save_all_rules([payload], path)
    saved = json.loads(path.read_text())[0]
    assert saved['target_code'] == 'S'
    assert 'disease_code' not in saved
    assert _load_all_rules(path)[0]['disease_code'] == 'S'


def test_review_metadata_survives_contract_roundtrip():
    from src.domains.contracts import from_legacy
    payload = {'rule_id': 'T', 'domain': 'tcm', 'anchor_type': 'syndrome',
               'disease_code': 'S', 'rule_type': 'tcm_pattern',
               'conditions': {'type': 'observation', 'code': 'X'},
               'conclusion': {'diagnosis': 'S'}, 'reviewed_by': 'reviewer',
               'review_note': 'approved', 'condition_source': 'graph_completion'}
    restored = to_legacy(from_legacy(payload)).model_dump()
    for key in ['reviewed_by', 'review_note', 'condition_source']:
        assert restored[key] == payload[key]
