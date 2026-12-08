"""Western rule contract: disease targets and clinical recommendations."""
from typing import Literal
from src.domains.contracts import RuleContract, WesternConclusion


class WesternRule(RuleContract):
    domain: Literal['western'] = 'western'
    target_type: Literal['disease'] = 'disease'
    rule_type: Literal['diagnosis', 'treatment', 'contraindication', 'monitoring'] = 'diagnosis'
    conclusion: WesternConclusion
