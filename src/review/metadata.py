"""Content fingerprint and review metadata for graph import."""
from __future__ import annotations

from src.runtime import runtime_root

import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

_DOC_RE = re.compile(r"^(DOC-[A-Za-z0-9]+)")

HISTORY_DIR = runtime_root() / "data" / "review" / "entity_history"


def derive_doc_ids(source_refs) -> List[str]:
    docs: List[str] = []
    for ref in source_refs or []:
        match = _DOC_RE.match(str(ref))
        if match and match.group(1) not in docs:
            docs.append(match.group(1))
    return docs


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _hash(payload: Dict[str, Any]) -> str:
    text = json.dumps(payload, ensure_ascii=False, sort_keys=True, default=str)
    return "sha256:" + hashlib.sha256(text.encode("utf-8")).hexdigest()


def node_content_hash(node: Dict[str, Any]) -> str:
    """Fingerprint of the *clinical content* of a node.

    ``source_refs`` is deliberately excluded: importing another guideline that
    shares this entity appends provenance refs, which must NOT flip an
    approved node back to stale.  Only real content changes (name / code /
    attributes) mark a node stale on reimport.
    """
    return _hash({
        "node_type": node.get("node_type"),
        "code": node.get("code"),
        "name": node.get("name"),
        "attributes": node.get("attributes") or {},
    })


def relation_content_hash(relation: Dict[str, Any]) -> str:
    return _hash({
        "source_node_id": relation.get("source_node_id"),
        "relation_code": relation.get("relation_code"),
        "target_node_id": relation.get("target_node_id"),
        "attributes": relation.get("attributes") or {},
    })


def node_snapshot_content(node: Dict[str, Any]) -> Dict[str, Any]:
    """Diff-relevant content fields of a node (mirrors ``node_content_hash``)."""
    return {
        "node_type": node.get("node_type"),
        "code": node.get("code"),
        "name": node.get("name"),
        "attributes": node.get("attributes") or {},
    }


def relation_snapshot_content(relation: Dict[str, Any]) -> Dict[str, Any]:
    """Diff-relevant content fields of a relation (mirrors ``relation_content_hash``)."""
    return {
        "source_node_id": relation.get("source_node_id"),
        "relation_code": relation.get("relation_code"),
        "relation_name": relation.get("relation_name"),
        "target_node_id": relation.get("target_node_id"),
        "attributes": relation.get("attributes") or {},
    }


def capture_previous_contents(graph: Dict[str, Any]) -> Dict[str, Dict[str, Any]]:
    """Capture per-entity content snapshots of a graph BEFORE it is mutated by an import.

    Callers take this alongside ``snapshot_hashes`` so that
    ``apply_import_review_metadata`` can archive the old version when content changes.
    """
    nodes = {
        str(node.get("id")): node_snapshot_content(node)
        for node in _node_items(graph)
    }
    relations = {
        "|".join(str(part) for part in key): relation_snapshot_content(item)
        for key, item in _relation_items(graph)
    }
    return {"nodes": nodes, "relations": relations}


def _history_slug(value: str) -> str:
    return re.sub(r"[^A-Za-z0-9_.\-]", "_", str(value))


def history_path(graph_filename: str, entity_type: str, entity_id: str) -> Path:
    return (
        HISTORY_DIR
        / _history_slug(graph_filename)
        / f"{_history_slug(entity_type)}-{_history_slug(entity_id)}.jsonl"
    )


def append_entity_snapshot(
    graph_filename: str,
    entity_type: str,
    entity_id: str,
    content: Dict[str, Any],
    reason: str = "import_change",
    now: Optional[str] = None,
) -> Dict[str, Any]:
    """Archive one historical content version for an entity (append-only JSONL)."""
    target = history_path(graph_filename, entity_type, entity_id)
    target.parent.mkdir(parents=True, exist_ok=True)
    seq = 0
    if target.exists():
        with target.open(encoding="utf-8") as handle:
            for line in handle:
                if line.strip():
                    seq += 1
    record = {
        "seq": seq + 1,
        "timestamp": now or _now(),
        "reason": reason,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "content": content,
    }
    with target.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(record, ensure_ascii=False, default=str) + "\n")
    return record


def read_entity_history(
    graph_filename: str,
    entity_type: str,
    entity_id: str,
    limit: int = 50,
) -> List[Dict[str, Any]]:
    target = history_path(graph_filename, entity_type, entity_id)
    if not target.exists():
        return []
    rows: List[Dict[str, Any]] = []
    with target.open(encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return rows[-max(1, int(limit)):][::-1]


def _node_items(graph: Dict[str, Any]):
    nodes = graph.get("nodes") or {}
    return nodes.values() if isinstance(nodes, dict) else nodes


def _relation_items(graph: Dict[str, Any]):
    relations = graph.get("relations") or {}
    if isinstance(relations, dict):
        return list(relations.items())
    return [
        ((item.get("source_node_id"), item.get("relation_code"), item.get("target_node_id")), item)
        for item in relations
    ]


def snapshot_hashes(graph: Dict[str, Any]) -> Dict[str, Dict[str, str]]:
    return {
        "nodes": {str(node.get("id")): node_content_hash(node) for node in _node_items(graph)},
        "node_source_docs": {
            str(node.get("id")): sorted(set(
                node.get("source_doc_ids") or derive_doc_ids(node.get("source_refs"))
            ))
            for node in _node_items(graph)
        },
        "relations": {
            "|".join(str(part) for part in key): relation_content_hash(item)
            for key, item in _relation_items(graph)
        },
        "relation_source_docs": {
            "|".join(str(part) for part in key): sorted(set(
                item.get("source_doc_ids") or derive_doc_ids(item.get("source_refs"))
            ))
            for key, item in _relation_items(graph)
        },
    }


def _reopen_rejected_for_new_source(
    item: Dict[str, Any],
    previous_source_docs: List[str],
    doc_id: str,
    now: str,
) -> bool:
    """Reopen a rejected item only when a distinct guideline supports it."""
    if str(item.get("review_status") or "draft") != "rejected":
        return False
    if not doc_id or doc_id in set(previous_source_docs or []):
        return False
    if doc_id not in derive_doc_ids(item.get("source_refs")):
        return False
    item.setdefault("review_history", []).append({
        "status": "rejected",
        "reviewer": str(item.get("reviewed_by") or ""),
        "reviewed_at": str(item.get("reviewed_at") or ""),
        "note": str(item.get("review_note") or ""),
        "reopened_at": now,
        "reopened_by_source_doc_id": doc_id,
    })
    item["review_status"] = "draft"
    item["review_note"] = ""
    item["reviewed_by"] = ""
    item["reviewed_at"] = ""
    item["reopened_from_rejection"] = {"at": now, "source_doc_id": doc_id}
    return True


def ensure_metadata(graph: Dict[str, Any], now: Optional[str] = None) -> None:
    now = now or _now()
    for node in _node_items(graph):
        node.setdefault("review_status", "draft")
        node.setdefault("review_note", "")
        node.setdefault("reviewed_by", "")
        node.setdefault("reviewed_at", "")
        node.setdefault("version", 1)
        node["content_hash"] = node_content_hash(node)
        if not node.get("source_doc_ids"):
            node["source_doc_ids"] = derive_doc_ids(node.get("source_refs"))
        node.setdefault("orphaned_from", [])
    for key, relation in _relation_items(graph):
        relation.setdefault("review_status", "draft")
        relation.setdefault("review_note", "")
        relation.setdefault("reviewed_by", "")
        relation.setdefault("reviewed_at", "")
        relation.setdefault("version", 1)
        relation["content_hash"] = relation_content_hash(relation)
        if not relation.get("source_doc_ids"):
            relation["source_doc_ids"] = derive_doc_ids(relation.get("source_refs"))
        relation.setdefault("orphaned_from", [])


def _update_orphan(
    item: Dict[str, Any],
    doc_id: str,
    current_chunk_ids: Optional[Set[str]],
) -> None:
    """Track guideline sources that no longer reference this item."""
    if current_chunk_ids is None:
        return
    refs = set(item.get("source_refs") or [])
    seen = bool(refs & current_chunk_ids)
    contributed = (
        doc_id in set(item.get("source_doc_ids") or [])
        or doc_id in derive_doc_ids(item.get("source_refs"))
    )
    orphaned = set(item.get("orphaned_from") or [])
    if seen:
        orphaned.discard(doc_id)
    elif contributed:
        orphaned.add(doc_id)
    item["orphaned_from"] = sorted(orphaned)


def apply_import_review_metadata(
    graph: Dict[str, Any],
    previous_hashes: Dict[str, Dict[str, str]],
    doc_id: str,
    now: Optional[str] = None,
    current_chunk_ids: Optional[Set[str]] = None,
    previous_contents: Optional[Dict[str, Dict[str, Any]]] = None,
    graph_filename: str = "",
) -> None:
    now = now or _now()
    for node in _node_items(graph):
        node_id = str(node.get("id"))
        old = previous_hashes.get("nodes", {}).get(node_id)
        new = node_content_hash(node)
        _reopen_rejected_for_new_source(
            node,
            previous_hashes.get("node_source_docs", {}).get(node_id, []),
            doc_id,
            now,
        )
        current = str(node.get("review_status") or "draft")
        if old is not None and old != new and current == "active" and previous_contents:
            archived = previous_contents.get("nodes", {}).get(node_id)
            if archived is not None:
                node["pending_revision"] = {"content": node_snapshot_content(node), "created_at": now,
                                            "source_doc_id": doc_id, "base_hash": old}
                node.update(archived)
                node["content_hash"] = old
                continue
        if old is not None and old != new and current == "active" and not previous_contents:
            node["review_status"] = "draft"
        if old is None:
            node["version"] = int(node.get("version") or 1)
        elif old != new:
            node["version"] = int(node.get("version") or 1) + 1
            if graph_filename and previous_contents:
                archived = previous_contents.get("nodes", {}).get(node_id)
                if archived is not None:
                    append_entity_snapshot(
                        graph_filename, "node", node_id, archived, now=now
                    )
        node["content_hash"] = new
        if old is None or old != new:
            node["last_imported_at"] = now
        # 溯源增长（即使临床内容未变）也要记录贡献来源，供孤儿检测使用
        if doc_id in derive_doc_ids(node.get("source_refs")):
            docs = set(node.get("source_doc_ids") or [])
            docs.add(doc_id)
            node["source_doc_ids"] = sorted(docs)
        node.setdefault("review_status", "draft")
        _update_orphan(node, doc_id, current_chunk_ids)
    node_status = {
        str(node.get("id")): str(node.get("review_status") or "draft")
        for node in _node_items(graph)
    }
    for key, relation in _relation_items(graph):
        key_text = "|".join(str(part) for part in key)
        old = previous_hashes.get("relations", {}).get(key_text)
        new = relation_content_hash(relation)
        _reopen_rejected_for_new_source(
            relation,
            previous_hashes.get("relation_source_docs", {}).get(key_text, []),
            doc_id,
            now,
        )
        current = str(relation.get("review_status") or "draft")
        if old is not None and old != new and current == "active" and previous_contents:
            archived = previous_contents.get("relations", {}).get(key_text)
            if archived is not None:
                relation["pending_revision"] = {"content": relation_snapshot_content(relation), "created_at": now,
                                                "source_doc_id": doc_id, "base_hash": old}
                relation.update(archived)
                relation["content_hash"] = old
                continue
        if old is not None and old != new and current == "active" and not previous_contents:
            relation["review_status"] = "draft"
        if old is None:
            relation["version"] = int(relation.get("version") or 1)
        elif old != new:
            relation["version"] = int(relation.get("version") or 1) + 1
            if graph_filename and previous_contents:
                archived = previous_contents.get("relations", {}).get(key_text)
                if archived is not None:
                    append_entity_snapshot(
                        graph_filename, "relation", key_text, archived, now=now
                    )
        relation["content_hash"] = new
        if old is None or old != new:
            relation["last_imported_at"] = now
        if doc_id in derive_doc_ids(relation.get("source_refs")):
            docs = set(relation.get("source_doc_ids") or [])
            docs.add(doc_id)
            relation["source_doc_ids"] = sorted(docs)
        relation.setdefault("review_status", "draft")
        # A relation is only usable when both endpoints are active.
        endpoint_active = (
            node_status.get(str(relation.get("source_node_id"))) == "active"
            and node_status.get(str(relation.get("target_node_id"))) == "active"
        )
        # Approval history is retained; dependency checks independently gate use.
        relation["dependency_changed"] = not endpoint_active
        _update_orphan(relation, doc_id, current_chunk_ids)
