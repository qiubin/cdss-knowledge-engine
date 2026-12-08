"""TCM-specific prescription modifications and contraindication handling."""
import copy
from src.models.rule import RuleCondition

class TcmInferencePolicy:
    def select_rules(self, engine, all_rules, department, include_draft_rules):
        return all_rules, [], []

    def assess(self, engine, patient, conclusions, structured_rules, profile):
        return None

    def finalize(self, engine, patient, conclusions):
        # Materialize conditional prescription recommendations only after all
        # diagnostic facts are available; these are proposals, never orders.
        for item in conclusions:
            if item.rule_type != "tcm_prescription":
                continue
            for modification in item.modification_rules:
                matched, _ = engine._evaluate_condition(RuleCondition(**modification["condition"]), patient)
                if matched is not True:
                    continue
                target = modification["target_code"]
                action = modification["action"]
                present = any(herb.get("code") == target for herb in item.herbs)
                if action in {"remove", "replace", "adjust_dose"} and not present:
                    continue
                if action != "add":
                    item.herbs = [herb for herb in item.herbs if herb.get("code") != target]
                component = modification.get("component")
                if component and not any(herb.get("code") == component.get("code") for herb in item.herbs):
                    item.herbs.append(copy.deepcopy(component))
        blocked = {code for item in conclusions if item.rule_type == "tcm_contraindication"
                   and item.safety_level != "caution" for code in item.blocked_targets}
        if blocked:
            def targets(item):
                return {code for code in [item.formula_code, item.treatment_method_code,
                        *[h.get("code") for h in item.herbs],
                        *[m.get("code") for m in item.treatment_items]] if code}
            conclusions = [item for item in conclusions if item.rule_type not in {"tcm_treatment", "tcm_prescription"}
                           or not targets(item).intersection(blocked)]
        return conclusions

