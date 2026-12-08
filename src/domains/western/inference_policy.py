"""Western-specific recommendation selection and assessment policy."""
class WesternInferencePolicy:
    def select_rules(self, engine, all_rules, department, include_draft_rules):
        from src.domains.western.recommendations import get_recommendation, assess, resolve_conflicts
        structured_rules = [r for r in all_rules if engine.domain == "western" and r.domain == "western"
            and get_recommendation(r) and r.status in ({"active", "draft", "testing"} if include_draft_rules else {"active"})
            and (not department or not r.department or r.department == department)]
        legacy_chapter_rules = [r for r in all_rules if engine.domain == "western" and r.domain == "western"
            and r.rule_type == "treatment" and r not in structured_rules
            and r.status in ({"active", "draft", "testing"} if include_draft_rules else {"active"})
            and str(r.conclusion.message).startswith(("指南同章节推荐", "指南同章节医嘱组"))]
        all_rules = [r for r in all_rules if r not in structured_rules and r not in legacy_chapter_rules]

        return all_rules, structured_rules, legacy_chapter_rules

    def assess(self, engine, patient, conclusions, structured_rules, profile):
        from src.domains.western.recommendations import get_recommendation, assess, resolve_conflicts
        relevant_codes = {c.disease_code for c in conclusions if c.rule_type == "diagnosis" and c.clinical_intent in {"suspected_diagnosis", "diagnosis_confirmation"}}
        relevant_codes.update(d.code for d in patient.diagnoses if d.clinical_status == "active" and d.certainty in {"suspected", "confirmed"})
        for rule in structured_rules:
            if get_recommendation(rule).get("diagnosis_stage") != "independent" and rule.disease_code not in relevant_codes:
                continue
            engine._current_kg = engine.graph_client_factory(rule.graph_filename or profile.graph.legacy_graph_filename) if engine.graph_client_factory else engine.kg
            try:
                engine.recommendation_assessments.append(assess(engine, rule, patient, conclusions))
            except Exception as error:
                engine.recommendation_assessments.append({"rule_id":rule.rule_id, "name":rule.name,
                    "status":"needs_review", "reasons":["推荐条件无法执行：" + str(error)], "actions":[]})
            finally:
                engine._current_kg = engine.kg
        resolve_conflicts(engine.recommendation_assessments)

    def finalize(self, engine, patient, conclusions):
        return conclusions
