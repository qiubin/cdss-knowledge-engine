"""TCM rule contract: explicit disease, pattern and element targets."""
from typing import Literal
from src.domains.contracts import RuleContract, TcmConclusion


class TcmRule(RuleContract):
    domain: Literal['tcm'] = 'tcm'
    target_type: Literal['disease', 'syndrome', 'syndrome_element'] = 'syndrome'
    rule_type: Literal['tcm_element', 'tcm_pattern', 'tcm_treatment', 'tcm_prescription', 'tcm_contraindication']
    conclusion: TcmConclusion
