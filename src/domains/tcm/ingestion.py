"""Domain-owned guideline ingestion orchestration."""
from typing import Any, Dict
from src.domains.ownership import require_owner

async def _run_tcm_template_job(controller, *, services, parsed, file_path, doc_id, doc_title,
                                graph_filename: str, template) -> Dict[str, Any]:
    """中医指南作业体：中医专用模板抽取 → 知识包生成与入库。

    辨病辨证结果与西医图谱分开维护；relation 门禁为 0 时中止入库但保留审核区数据。
    """
    require_owner("tcm")
    template = template or services.extraction_templates.get("TCM_GUIDELINE_V3")
    # 与西医一致：跟随模板时解析到模板绑定图（KG-TCM_GUIDELINE_V3.json），
    # 多份中医指南合并进同一份图谱；不再按 doc_id 每次新建独立图谱。
    graph_name = services.resolve_upload_graph_filename(template, graph_filename or "")
    result = await services._run_template_job(
        controller, file_path=file_path, doc_id=doc_id, doc_title=doc_title,
        mode="template-llm", template_id=template.template_id,
        graph_name=graph_name,
    )
    coverage = result.get("coverage") or {}
    if coverage.get("complete") is False:
        raise ValueError(
            "中医指南解析覆盖不完整，已停止自动入库："
            f"片段共 {coverage.get('total', 0)} 个，模型响应 {coverage.get('processed', 0)} 个，"
            f"失败 {coverage.get('failed', 0)} 个，未安排 {coverage.get('not_scheduled', 0)} 个。"
            "解析结果已保留，请稍后重试失败片段"
        )
    if not result.get("relation_count"):
        raise ValueError(
            "中医专用模板未生成任何关系，已停止自动入库；解析结果已保留在审核区，"
            "可人工补全实体关系后手动生成知识包，或检查抽取告警后重试"
        )
    from src.api.routes.guide_packages import (
        GuidePackageGenerateRequest, GuidePackageImportRequest,
        generate_package, import_package,
    )
    from src.api.routes.kg import KG_DIR
    graph_mode = "existing" if (KG_DIR / graph_name).exists() else "new"
    generated = await generate_package(GuidePackageGenerateRequest(
        doc_id=doc_id, domain="tcm", template_id=template.template_id,
        graph_target={"mode": graph_mode, "filename": graph_name},
    ))
    package_id = generated["package"]["package_id"]
    imported = await import_package(package_id, GuidePackageImportRequest())
    result.update(
        domain="tcm",
        template_id=template.template_id,
        package_id=package_id,
        graph_result=imported["graph"],
        domain_detection={"domain": "tcm", "source": "panel_selection"},
    )
    return result


