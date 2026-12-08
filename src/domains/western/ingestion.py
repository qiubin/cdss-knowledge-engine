"""Domain-owned guideline ingestion orchestration."""
from typing import Any, Dict
from src.domains.ownership import require_owner

async def _run_western_statement_job(controller, *, services, parsed, file_path, doc_id, doc_title,
                                     graph_filename: str, template, auto_activate: bool,
                                     guard_tcm: bool = False) -> Dict[str, Any]:
    """西医指南作业体：两阶段临床陈述流水线（陈述 → 图谱/规则/开放术语）。

    单轮模板抽取无法达到同等结构化质量——曾导致整本指南只产出个别疾病、
    无实体无关系，因此西医导入统一走本流水线。仅在 auto 兜底（用户未显式
    选择领域/模板）时做 TCM 内容守卫，防止把中医指南误送西医链路白耗 LLM；
    显式选择西医链路则完全不做领域识别，按用户选择执行。
    """
    require_owner("western")
    from src.api.routes.pdf import _persist_doc, _now
    if guard_tcm:
        detected = services.detect_guideline_domain(parsed["chunks"], doc_title, "auto")
        if detected["domain"] == "tcm" and not detected["requires_confirmation"]:
            raise ValueError(
                "检测到中医指南，但这是西医指南导入链路；"
                "请改用「中医指南导入」面板并选择中医模板后重试"
            )
    graph_name = (
        services.resolve_upload_graph_filename(template, graph_filename or "")
        if template else (graph_filename or "")
    )
    _persist_doc({"doc_id": doc_id, "doc_title": doc_title, "parsed": parsed,
                  "file_path": str(file_path), "uploaded_at": _now()})
    result = await services.run_auto_pipeline(
        parsed["chunks"], doc_id, doc_title,
        services.ExtractionConfigRepository().load(),
        graph_filename=graph_name,
        auto_activate=auto_activate,
        controller=controller,
        require_import_quality=True,
    )
    services._persist_auto_document(
        doc_id, doc_title, parsed, file_path, result,
        template_id=template.template_id if template else "",
        template_name=template.name if template else "",
    )
    result.update(
        domain="western",
        template_id=template.template_id if template else services.AUTO_TEMPLATE_ID,
        domain_detection={"domain": "western", "source": "panel_selection"},
    )
    return result


