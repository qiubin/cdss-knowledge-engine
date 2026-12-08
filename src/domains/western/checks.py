"""Western diagnostic evidence and recommendation dependency validation."""
from __future__ import annotations
from typing import Any, Dict, List
from src.vocab.repository import ConceptVocabularyRepository

class GraphSemanticChecker:
    """Check rule conditions against the unified diagnostic-evidence graph."""

    def __init__(self, graph: Dict[str, Any]):
        self.graph = graph
        self.nodes = {
            str(item.get("id")): item for item in self._as_list(graph.get("nodes"))
            if isinstance(item, dict) and item.get("id")
        }
        self.relations = {
            (item.get("source_node_id"), item.get("relation_code"), item.get("target_node_id")): item
            for item in self._as_list(graph.get("relations"))
            if isinstance(item, dict)
        }
        self.node_ids = set(self.nodes)
        self.relation_keys = set(self.relations)
        self._references: List[Dict[str, Any]] = []
        self.diseases = {
            str(item.get("code")): item for item in self._as_list(graph.get("diseases"))
            if isinstance(item, dict) and item.get("code")
        }
        self.evidences = {
            str(item.get("id")): item for item in self._as_list(graph.get("evidences"))
            if isinstance(item, dict) and item.get("id")
        }
        self.links = [
            item for item in self._as_list(graph.get("disease_evidence"))
            if isinstance(item, dict)
        ]
        self.vocabulary = {
            str(item.code): item for item in ConceptVocabularyRepository().list()
        }

    @staticmethod
    def _as_list(value: Any) -> List[Any]:
        return value if isinstance(value, list) else list((value or {}).values())

    def _node_id(self, node_type: str, code: Any) -> str:
        return f"ENTITY:{node_type}:{code}"

    def _record_node(self, node_id: str) -> None:
        node = self.nodes.get(node_id)
        self._references.append({
            "kind": "node",
            "node_id": node_id,
            "status": str((node or {}).get("review_status") or "draft") if node else "missing",
        })

    def _record_relation(self, source: Any, relation_code: str, target: Any) -> None:
        relation = self.relations.get((source, relation_code, target))
        self._references.append({
            "kind": "relation",
            "source_node_id": source,
            "relation_code": relation_code,
            "target_node_id": target,
            "status": str((relation or {}).get("review_status") or "draft") if relation else "missing",
        })

    def _add_node_issue(self, issues: List[str], node_type: str, code: Any) -> bool:
        node_id = self._node_id(node_type, code)
        self._record_node(node_id)
        if node_id not in self.node_ids:
            issues.append(f"图谱缺少{node_type}节点 {code}")
            return False
        return True

    def _add_concept_issue(self, issues: List[str], concept_code: Any) -> bool:
        code = str(concept_code or "")
        if not code:
            issues.append("概念编码为空")
            return False
        if code not in self.vocabulary:
            issues.append(f"概念词汇未定义 {code}")
            return False
        return True

    def _add_relation_issue(
        self, issues: List[str], source: Any, relation_code: str, target: Any
    ) -> None:
        self._record_relation(source, relation_code, target)
        if (source, relation_code, target) not in self.relation_keys:
            issues.append(f"图谱缺少关系 {relation_code}: {source} -> {target}")

    def _unique_references(self) -> List[Dict[str, Any]]:
        seen: Dict[tuple, Dict[str, Any]] = {}
        for ref in self._references:
            key = (
                ref.get("kind"),
                ref.get("node_id"),
                ref.get("source_node_id"),
                ref.get("relation_code"),
                ref.get("target_node_id"),
            )
            seen[key] = ref
        return list(seen.values())

    @staticmethod
    def _reference_issue(ref: Dict[str, Any]) -> str:
        if ref.get("kind") == "node":
            return f"节点 {ref['node_id']} 当前状态为 {ref['status']}，需要 active"
        return (
            f"关系 {ref['source_node_id']} -{ref['relation_code']}-> "
            f"{ref['target_node_id']} 当前状态为 {ref['status']}，需要 active"
        )

    def _check_diagnostic_evidence(
        self,
        issues: List[str],
        concepts: List[str],
        disease_code: str,
        lab_code: str = "",
        concept_code: str = "",
        finding_code: str = "",
        exam_code: str = "",
    ) -> None:
        """Validate the disease -> lab/exam -> diagnostic-evidence path."""
        if lab_code:
            if self._add_concept_issue(issues, concept_code):
                concepts.append(concept_code)
            lab_id = self._node_id("lab", lab_code)
            evidence_id = self._node_id("diagnostic_evidence", f"{lab_code}:{concept_code}")
            self._add_node_issue(issues, "lab", lab_code)
            self._add_node_issue(issues, "diagnostic_evidence", f"{lab_code}:{concept_code}")
            self._add_relation_issue(
                issues, self._node_id("disease", disease_code), "DISEASE_HAS_LAB", lab_id
            )
            self._add_relation_issue(issues, lab_id, "LAB_HAS_DIAGNOSTIC_EVIDENCE", evidence_id)
            self._add_relation_issue(
                issues, self._node_id("disease", disease_code),
                "DISEASE_HAS_DIAGNOSTIC_EVIDENCE", evidence_id,
            )
            return

        if finding_code:
            evidence_id = self._node_id("diagnostic_evidence", finding_code)
            self._add_node_issue(issues, "diagnostic_evidence", finding_code)
            self._add_relation_issue(
                issues, self._node_id("disease", disease_code),
                "DISEASE_HAS_DIAGNOSTIC_EVIDENCE", evidence_id,
            )
            if exam_code:
                exam_id = self._node_id("exam", exam_code)
                self._add_node_issue(issues, "exam", exam_code)
                self._add_relation_issue(
                    issues, self._node_id("disease", disease_code), "DISEASE_HAS_EXAM", exam_id
                )
                self._add_relation_issue(issues, exam_id, "EXAM_HAS_DIAGNOSTIC_EVIDENCE", evidence_id)

    def check_rule(self, rule: Dict[str, Any]) -> Dict[str, Any]:
        issues: List[str] = []
        concepts: List[str] = []
        self._references = []
        disease_code = str(rule.get("disease_code") or "")

        if not disease_code:
            issues.append("目标疾病编码为空")
        else:
            self._add_node_issue(issues, "disease", disease_code)

        conditions = rule.get("conditions")
        empty_treatment_gate = (
            str(rule.get("rule_type") or "") == "treatment"
            and isinstance(conditions, dict)
            and conditions.get("type") == "group"
            and not conditions.get("children")
        )
        if not empty_treatment_gate:
            self._walk(conditions, disease_code, issues, concepts)
        from src.domains.western.recommendations import recommendation_issues
        issues.extend(recommendation_issues(rule))
        recommendation = (rule.get("clinical_context") or {}).get("western_recommendation") or {}
        plan_code = (rule.get("conclusion") or {}).get("treatment_plan_id")
        if recommendation and plan_code:
            self._add_node_issue(issues, "treatment_plan", plan_code)
            self._add_relation_issue(issues, self._node_id("disease", disease_code), "DISEASE_HAS_TREATMENT_PLAN", self._node_id("treatment_plan", plan_code))
        for action in recommendation.get("actions") or []:
            kind = {"differential":"disease", "monitoring":"monitoring_requirement", "referral":"intervention", "care":"intervention"}.get(action.get("kind"), action.get("kind"))
            if kind and action.get("code"):
                self._add_node_issue(issues, kind, action["code"])
            if action.get("conditions"): self._walk(action["conditions"], disease_code, issues, concepts)
            for condition in action.get("contraindications") or []: self._walk(condition, disease_code, issues, concepts)

        concepts = list(dict.fromkeys(concepts))
        references = self._unique_references()
        review_issues = [
            self._reference_issue(ref) for ref in references
            if ref.get("status") != "active"
        ]
        return {
            "rule_id": rule.get("rule_id", ""),
            "name": rule.get("name", ""),
            "status": rule.get("status", ""),
            "disease_code": disease_code,
            "concept_codes": concepts,
            "semantic_status": "inconsistent" if issues else "consistent",
            "issues": issues,
            "references": references,
            "dependency_status": "passed" if references and not review_issues else "blocked",
            "review_issues": review_issues,
        }

    def _walk(
        self,
        condition: Any,
        disease_code: str,
        issues: List[str],
        concepts: List[str],
    ) -> None:
        if not isinstance(condition, dict):
            if condition is not None:
                issues.append("规则条件结构无效")
            return

        condition_type = str(condition.get("type") or "")
        if condition_type in {"group", "count_group", "weighted_group"}:
            children = condition.get("children")
            if not isinstance(children, list) or not children:
                issues.append("逻辑组缺少子条件")
            for child in [*(children or []), *(condition.get("required_children") or [])]:
                self._walk(child, disease_code, issues, concepts)
            return

        if condition_type == "evidence":
            self._check_evidence(condition, disease_code, issues, concepts)
            return

        if condition_type == "lab_concept":
            lab_code = str(condition.get("lab_code") or "")
            concept_code = str(condition.get("concept_code") or "")
            if not lab_code:
                issues.append("检验条件缺少检验编码")
            if not concept_code:
                issues.append("检验条件缺少概念编码")
            if lab_code and concept_code:
                self._check_diagnostic_evidence(
                    issues, concepts, disease_code,
                    lab_code=lab_code, concept_code=concept_code,
                )
            return

        if condition_type == "exam_finding":
            finding_code = str(condition.get("finding_code") or "")
            exam_code = str(condition.get("exam_code") or "")
            if not finding_code:
                issues.append("检查发现条件缺少发现编码")
            else:
                code = str(condition.get("concept_code") or "PRESENT")
                concepts.append(code)
                self._add_concept_issue(issues, code)
                self._check_diagnostic_evidence(
                    issues, concepts, disease_code,
                    finding_code=finding_code, exam_code=exam_code,
                )
            return

        if condition_type == "symptom":
            symptom_code = str(condition.get("symptom_code") or "")
            concept_code = str(condition.get("concept_code") or "PRESENT")
            if not symptom_code:
                issues.append("症状条件缺少症状编码")
                return
            concepts.append(concept_code)
            symptom_id = self._node_id("symptom", symptom_code)
            self._add_node_issue(issues, "symptom", symptom_code)
            self._add_relation_issue(
                issues,
                self._node_id("disease", disease_code),
                "DISEASE_HAS_SYMPTOM",
                symptom_id,
            )
            return

        if condition_type == "exam":
            exam_code = str(condition.get("exam_code") or "")
            if not exam_code:
                issues.append("检查条件缺少检查编码")
                return
            exam_id = self._node_id("exam", exam_code)
            self._add_node_issue(issues, "exam", exam_code)
            self._add_relation_issue(
                issues,
                self._node_id("disease", disease_code),
                "DISEASE_HAS_EXAM",
                exam_id,
            )
            return

        if condition_type in {"attribute", "observation", "fact"}:
            # Attribute/observation/fact conditions are evaluated directly
            # against patient data or prior-stage facts, not graph paths.
            return

        issues.append(f"规则条件类型未接入图谱语义校验: {condition_type or '未知'}")

    def _check_evidence(
        self,
        condition: Dict[str, Any],
        disease_code: str,
        issues: List[str],
        concepts: List[str],
    ) -> None:
        evidence_id = str(condition.get("evidence_id") or "")
        if not evidence_id:
            issues.append("证据条件缺少证据 ID")
            return
        evidence = self.evidences.get(evidence_id)
        if evidence is None:
            issues.append(f"图谱缺少诊断证据 {evidence_id}")
            return
        if not any(link.get("disease_code") == disease_code and link.get("evidence_id") == evidence_id for link in self.links):
            issues.append(f"证据 {evidence_id} 未关联目标疾病 {disease_code}")

        evidence_type = str(evidence.get("data_type") or "")
        if evidence_type == "lab":
            lab_code = str(evidence.get("lab_code") or "")
            concept_code = str(evidence.get("concept_code") or "")
            if not lab_code or not concept_code:
                issues.append(f"检验证据 {evidence_id} 缺少检验或概念编码")
                return
            self._check_diagnostic_evidence(
                issues, concepts, disease_code,
                lab_code=lab_code, concept_code=concept_code,
            )
            return

        if evidence_type == "exam_finding":
            finding_code = str(evidence.get("finding_code") or "")
            exam_code = str(evidence.get("exam_code") or "")
            if not finding_code:
                issues.append(f"检查发现证据 {evidence_id} 缺少发现编码")
                return
            self._check_diagnostic_evidence(
                issues, concepts, disease_code,
                finding_code=finding_code, exam_code=exam_code,
            )
            return

        if evidence_type == "exam":
            exam_code = str(evidence.get("exam_code") or "")
            if not exam_code:
                issues.append(f"检查证据 {evidence_id} 缺少检查编码")
                return
            exam_id = self._node_id("exam", exam_code)
            self._add_node_issue(issues, "exam", exam_code)
            self._add_relation_issue(
                issues,
                self._node_id("disease", disease_code),
                "DISEASE_HAS_EXAM",
                exam_id,
            )
            return

        if evidence_type == "symptom":
            symptom_code = str(evidence.get("symptom_code") or "")
            concept_code = str(evidence.get("concept_code") or "PRESENT")
            if not symptom_code:
                issues.append(f"症状证据 {evidence_id} 缺少症状编码")
                return
            concepts.append(concept_code)
            symptom_id = self._node_id("symptom", symptom_code)
            self._add_node_issue(issues, "symptom", symptom_code)
            self._add_relation_issue(
                issues,
                self._node_id("disease", disease_code),
                "DISEASE_HAS_SYMPTOM",
                symptom_id,
            )
            return

        issues.append(f"证据 {evidence_id} 数据类型不支持图谱语义校验: {evidence_type or '未知'}")


