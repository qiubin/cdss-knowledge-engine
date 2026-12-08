"""One-click universal guideline import: PDF → graph + rules + treatment plans."""
from __future__ import annotations

from src.runtime import runtime_root

import json
import re
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from src.extraction.auto_pipeline import AUTO_TEMPLATE_ID, run_auto_pipeline
from src.extraction.repository import ExtractionConfigRepository
from .pdf import UPLOAD_DIR, _doc_store, _now, _persist_doc, parse_document

router = APIRouter(prefix="/api/auto", tags=["auto-import"])

ROOT = runtime_root()
config_repo = ExtractionConfigRepository()


@router.post("/import")
async def auto_import(
    file: UploadFile = File(...),
    graph_filename: Optional[str] = Form(None),
    auto_activate: Optional[str] = Form("false"),
    domain: Optional[str] = Form("western"),
):
    if not file.filename:
        raise HTTPException(400, "缺少文件名")
    upload_suffix = Path(file.filename).suffix.lower()
    if upload_suffix == ".doc":
        raise HTTPException(400, "旧版 .doc 格式不支持，请在 Word 中另存为 .docx 后重新上传")
    if upload_suffix not in {".pdf", ".docx"}:
        raise HTTPException(400, "仅支持 PDF 或 Word (.docx) 文件")
    doc_title = re.sub(r"\.(pdf|docx)$", "", file.filename, flags=re.IGNORECASE)
    doc_id = f"DOC-{uuid.uuid4().hex[:8]}"
    file_path = UPLOAD_DIR / f"{doc_id}{upload_suffix}"
    file_path.write_bytes(await file.read())
    try:
        parsed = parse_document(file_path, doc_id)
        config = config_repo.load()
        result = await run_auto_pipeline(
            parsed["chunks"],
            doc_id,
            doc_title,
            config,
            graph_filename=str(graph_filename or ""),
            auto_activate=str(auto_activate or "false").lower() not in {"false", "0", "no"},
            require_import_quality=True,
        )
    except Exception as error:
        from .pdf import _append_import_log
        _append_import_log({
            "doc_id": doc_id,
            "doc_title": doc_title,
            "filename": file.filename,
            "status": "failed",
            "mode": "auto",
            "stage": "pipeline",
            "error": str(error)[:300],
        })
        file_path.unlink(missing_ok=True)
        raise HTTPException(422, f"自动生成失败: {str(error)}") from error

    doc_record = {
        "doc_id": doc_id,
        "doc_title": doc_title,
        "file_path": str(file_path),
        "parsed": parsed,
        "entities": result["entities"],
        "suggested_relations": result["relations"],
        "suggested_rules": result["rules"],
        "extraction": {
            "mode": "auto",
            "domain": "western",
            "template_id": AUTO_TEMPLATE_ID,
            "template_name": "通用指南自动抽取模板",
            "graph_filename": result["graph_filename"],
            "warnings": result["warnings"],
            "metadata": result["metadata"],
            "terms": result["terms"],
        },
        "uploaded_at": _now(),
    }
    _doc_store[doc_id] = doc_record
    _persist_doc(doc_record)
    from .pdf import _append_import_log
    _append_import_log({
        "doc_id": doc_id,
        "doc_title": doc_title,
        "filename": file.filename,
        "status": "success",
        "mode": "auto",
        "template_id": AUTO_TEMPLATE_ID,
        "domain": "western",
        "graph_filename": result["graph_filename"],
        "package_id": result["package_id"],
        "page_count": parsed.get("total_pages", 0),
        "entity_count": len(result["entities"]),
        "relation_count": len(result["relations"]),
        "rule_count": len(result["rules"]),
        "active_rule_count": len([rule for rule in result["rules"] if rule.get("status") == "active"]),
        "warning_count": len(result["warnings"]),
        "duration_ms": result["metadata"].get("duration_ms"),
    })
    return {
        "doc_id": doc_id,
        "package_id": result["package_id"],
        "graph_filename": result["graph_filename"],
        "target_disease_code": result["target_disease_code"],
        "entity_count": len(result["entities"]),
        "relation_count": len(result["relations"]),
        "rule_count": len(result["rules"]),
        "active_rule_count": len([rule for rule in result["rules"] if rule.get("status") == "active"]),
        "local_term_count": len([
            term for term in result["terms"] if term.get("standard_system") == "LOCAL"
        ]),
        "checks": result["checks"],
        "coverage": result["metadata"].get("coverage"),
        "warnings": result["warnings"],
        "graph_result": result["graph_result"],
    }
