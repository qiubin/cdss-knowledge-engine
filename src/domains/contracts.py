"""Explicit domain rule contracts with a legacy engine adapter."""
from __future__ import annotations
from typing import Any, Literal, Optional, Dict, List
from pydantic import BaseModel, ConfigDict, Field
from src.models.rule import RuleCondition, RuleSource


class RuleContract(BaseModel):
    model_config = ConfigDict(extra='forbid')
    rule_id: str
    version: int = 1
    name: str = ''
    target_code: str
    target_name: str = ''
    status: str = 'draft'
    legacy_metadata: Dict[str, Any] = Field(default_factory=dict)
    conditions: RuleCondition
    source: Optional[RuleSource] = None
    graph_filename: Optional[str] = None
    clinical_intent: str = ''
    diagnosis_prerequisite: Optional[Literal['confirmed', 'suspected']] = None
    clinical_context: Dict[str, Any] = Field(default_factory=dict)
    clinical_statement_id: str = ''
    priority: int = 0
    department: Optional[str] = None
    condition_text: str = ''
    exclusions: List[str] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)
    created_by: str = ''
    created_at: str = ''
    updated_at: str = ''


class WesternConclusion(BaseModel):
    model_config = ConfigDict(extra='forbid')
    confidence: str = 'medium'
    message: str = ''
    action: Optional[str] = None
    conclusion_type: Optional[str] = None
    treatment_plan_id: Optional[str] = None
    treatment_name: Optional[str] = None
    priority: Optional[str] = None
    treatment_items: List[Dict[str, Any]] = Field(default_factory=list)
    order_set_ids: List[str] = Field(default_factory=list)
    monitoring: List[Dict[str, Any]] = Field(default_factory=list)
    safety_level: Optional[str] = None
    blocked_targets: List[str] = Field(default_factory=list)

class TcmConclusion(BaseModel):
    model_config = ConfigDict(extra='forbid')
    confidence: str = 'medium'
    message: str = ''
    action: Optional[str] = None
    conclusion_type: Optional[str] = None
    treatment_method_code: Optional[str] = None
    formula_code: Optional[str] = None
    formula_name: Optional[str] = None
    herbs: List[Dict[str, Any]] = Field(default_factory=list)
    regimen: Dict[str, Any] = Field(default_factory=dict)
    monitoring: List[Dict[str, Any]] = Field(default_factory=list)
    safety_level: Optional[str] = None
    blocked_targets: List[str] = Field(default_factory=list)
    modification_rules: List[Dict[str, Any]] = Field(default_factory=list)
    modifications: List[str] = Field(default_factory=list)
    course: Optional[str] = None
    score_threshold: Optional[float] = None

def to_legacy(contract):
    """Compatibility is confined to this adapter; target stays explicit upstream."""
    payload = contract.model_dump()
    metadata = payload.pop('legacy_metadata', {})
    payload['disease_code'] = payload.pop('target_code')
    payload['disease_name'] = payload.pop('target_name')
    payload['anchor_type'] = payload.pop('target_type')
    payload['conclusion']['diagnosis'] = payload['disease_code']
    from src.models.rule import Rule
    from pydantic import ConfigDict
    class AdaptedRule(Rule):
        model_config = ConfigDict(extra='allow')
    # Reserved contract fields cannot be overridden through legacy metadata.
    return AdaptedRule(**{**metadata, **payload})


def parse_rule(payload):
    """Read explicit domain contracts while retaining legacy JSON compatibility."""
    from src.models.rule import Rule
    if 'target_code' not in payload:
        return Rule(**payload)
    if payload.get('domain') == 'tcm':
        from src.domains.tcm.models import TcmRule
        return to_legacy(TcmRule(**payload))
    from src.domains.western.models import WesternRule
    return to_legacy(WesternRule(**payload))


def from_legacy(payload):
    """Project a legacy rule into its explicit contract without dropping values."""
    from src.models.rule import Rule
    old = Rule(**payload).model_dump()
    if old['domain'] == 'tcm':
        from src.domains.tcm.models import TcmRule as Contract
    else:
        from src.domains.western.models import WesternRule as Contract
    result = dict(old)
    result['legacy_metadata'] = {key: value for key, value in payload.items() if key not in Rule.model_fields}
    result['target_code'] = result.pop('disease_code')
    result['target_name'] = result.pop('disease_name')
    result['target_type'] = result.pop('anchor_type')
    conclusion_model = Contract.model_fields['conclusion'].annotation
    conclusion = dict(result['conclusion'])
    conclusion.pop('diagnosis', None)
    for key in list(conclusion):
        if key not in conclusion_model.model_fields:
            if conclusion[key] not in (None, '', [], {}):
                raise ValueError(f'Cross-domain conclusion field has a value: {key}')
            conclusion.pop(key)
    result['conclusion'] = conclusion
    return Contract(**result)
