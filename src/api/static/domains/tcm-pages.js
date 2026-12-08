/* Domain-owned business pages. Shared shell supplies UI dependencies. */
window.CDSSPages = window.CDSSPages || {};
window.CDSSPages.tcm = function (context) {
  const { $, api, approvedKnowledgeGraph, badge, bindKnowledgeGraphSelector, bindPagedTable, esc, knowledgeGraphOptions, navigate, normalizeDomainClient, pagedPanel, panel, relationLabel, reload, resetPagedTables, state, table, toast } = context;
  async function renderTcmGraph() {
    resetPagedTables();
    const graphs = await api("/api/kg/graphs");
    const tcmGraphs = graphs.filter((item) => normalizeDomainClient(item.domain) === "tcm");
    if (!tcmGraphs.length) {
      context.pageEl.innerHTML = panel("中医图谱", '<div class="empty">尚未导入中医知识图谱。请在「指南导入」选择中医模板，或在「知识包」导入。</div>')
        + (graphs.length ? panel("图谱选择", `<select id="tcmGraphSelector" aria-label="知识图谱"><option value="">选择已有图谱</option>${knowledgeGraphOptions(graphs)}</select>`) : "");
      if (graphs.length) bindKnowledgeGraphSelector("#tcmGraphSelector", graphs, "tcmGraph");
      return;
    }
    if (!tcmGraphs.some((item) => item.graph_filename === state.tcmGraphFilename)) {
      state.tcmGraphFilename = (tcmGraphs.find((item) => item.semantic_nodes > 0) || tcmGraphs[0]).graph_filename;
    }
    const filename = state.tcmGraphFilename;
    const graph = approvedKnowledgeGraph(await api(`/api/kg/graph?graph_filename=${encodeURIComponent(filename)}`));
    if (state.route !== "tcmGraph" || state.tcmGraphFilename !== filename) return;
    const {nodes, relations} = graph;
    const index = Object.fromEntries(nodes.map((node) => [node.id, node]));
    const profile = graph.profile || {};
    const nodeMeta = profile.node_meta || {};
    const typeLabel = (type) => nodeMeta[type]?.label || type;
    const label = (id) => index[id]
      ? `<strong>${esc(index[id].name)}</strong><div class="mono muted">${esc(index[id].code || "")}</div>`
      : `<span class="mono">${esc(id || "-")}</span>`;
    const count = (type) => nodes.filter((node) => node.node_type === type).length;
    const byRelation = (code) => relations.filter((relation) => relation.relation_code === code);
    const refs = (relation) => esc((relation.source_refs || []).join(" / ") || "-");

    const observationRelations = relations.filter((relation) => [
      "SYNDROME_HAS_SYMPTOM", "SYNDROME_HAS_TONGUE", "SYNDROME_HAS_PULSE",
      "SYNDROME_HAS_SIGN", "SYNDROME_HAS_PATHOGENESIS",
    ].includes(relation.relation_code));
    const syndromeMethods = byRelation("SYNDROME_TREATED_BY_METHOD");
    const methodFormulas = byRelation("METHOD_HAS_FORMULA");
    const formulaHerbs = byRelation("FORMULA_CONTAINS_HERB");
    const herbsByFormula = {};
    formulaHerbs.forEach((relation) => {
      (herbsByFormula[relation.source_node_id] = herbsByFormula[relation.source_node_id] || [])
        .push(index[relation.target_node_id]);
    });
    const formulaRows = [];
    syndromeMethods.forEach((sm) => {
      methodFormulas.filter((mf) => mf.source_node_id === sm.target_node_id).forEach((mf) => {
        const herbs = herbsByFormula[mf.target_node_id] || [];
        formulaRows.push({
          text: [sm.source_node_id, sm.target_node_id, mf.target_node_id].map((id) => index[id]?.name)
            .concat(herbs.map((herb) => herb?.name)).join(" "),
          html: `<tr>
          <td>${label(sm.source_node_id)}</td>
          <td>${label(sm.target_node_id)}</td>
          <td>${label(mf.target_node_id)}</td>
          <td>${herbs.map((herb) => `${esc(herb?.name || "")}${herb?.attributes?.HERB_DOSE ? ` ${esc(herb.attributes.HERB_DOSE)}` : ""}${herb?.attributes?.HERB_ROLE ? `（${esc(herb.attributes.HERB_ROLE)}）` : ""}`).join("、") || "-"}</td>
          <td class="mono">${refs(mf)}</td>
        </tr>`,
        });
      });
    });
    const relationRows = (edges) => edges.map((relation) => {
      const name = relationLabel(relation);
      return {
        text: `${index[relation.source_node_id]?.name} ${name} ${relation.relation_code} ${index[relation.target_node_id]?.name} ${refs(relation)}`,
        values: {relation: relation.relation_code},
        html: `<tr><td>${label(relation.source_node_id)}</td><td><strong>${esc(name)}</strong><div class="mono muted">${esc(relation.relation_code)}</div></td>
          <td>${label(relation.target_node_id)}</td><td class="mono">${refs(relation)}</td></tr>`,
      };
    });
    const relationFilter = (edges) => [{key: "relation", label: "关系类型",
      options: [...new Map(edges.map((edge) => [edge.relation_code, {
        value: edge.relation_code, label: relationLabel(edge),
      }])).values()]}];

    context.pageEl.innerHTML = `<div class="actions"><button id="openTcmGraphVisual" class="btn">打开图谱可视</button><button id="openTcmGraphClear" class="btn">图谱清除</button></div>
      ${panel("图谱选择", `
        <div class="inline-controls">
          <div class="field"><label for="tcmGraphSelector">知识图谱</label><select id="tcmGraphSelector">${knowledgeGraphOptions(graphs, filename)}</select></div>
        </div>
      `, "", "仅展示审核通过的实体，以及关系和两端实体均已通过的连线。")}
      ${nodes.length ? "" : '<div class="empty">当前图谱暂无审核通过的实体。</div>'}
      <div class="grid c4">
        <div class="kpi"><span>证候</span><strong>${count("syndrome")}</strong></div>
        <div class="kpi"><span>症状</span><strong>${count("symptom")}</strong></div>
        <div class="kpi"><span>舌象</span><strong>${count("tongue")}</strong></div>
        <div class="kpi"><span>脉象</span><strong>${count("pulse")}</strong></div>
        <div class="kpi"><span>治法</span><strong>${count("treatment_method")}</strong></div>
        <div class="kpi"><span>方剂</span><strong>${count("formula")}</strong></div>
        <div class="kpi"><span>中药</span><strong>${count("herb")}</strong></div>
        <div class="kpi"><span>语义关系</span><strong>${relations.length}</strong></div>
      </div>

      ${pagedPanel({key: "tcmObservations", title: "辨证链路",
        headers: ["证候", "关系", "症状 / 舌象 / 脉象 / 病机", "指南溯源"],
        items: relationRows(observationRelations), filters: relationFilter(observationRelations),
        placeholder: "搜索证候、观察项、出处…"})}
      ${pagedPanel({key: "tcmFormulas", title: "治法方药链路",
        headers: ["证候", "治法", "方剂", "组成（剂量/君臣佐使）", "指南溯源"],
        items: formulaRows, placeholder: "搜索证候、治法、方剂、中药…"})}
      ${pagedPanel({key: "tcmNodes", title: "语义实体", headers: ["类型", "名称", "编码", "属性", "来源"],
        filters: [{key: "type", label: "实体类型", options: [...new Set(nodes.map((node) => node.node_type))]
          .map((type) => ({value: type, label: typeLabel(type)}))}],
        placeholder: "搜索实体名称、类型、编码…",
        items: nodes.map((node) => ({
          text: `${node.name} ${typeLabel(node.node_type)} ${node.code || ""}`,
          values: {type: node.node_type},
          html: `<tr>
          <td>${esc(typeLabel(node.node_type))}</td>
          <td><strong>${esc(node.name)}</strong></td>
          <td class="mono">${esc(node.code || "编码缺失，需补充")}</td>
          <td class="mono">${esc(Object.entries(node.attributes || {}).map(([key, value]) => `${key}=${value}`).join("；") || "-")}</td>
          <td class="mono">${esc((node.source_refs || []).join(" / ") || "-")}</td>
        </tr>`,
        })),
      })}
      ${pagedPanel({key: "tcmRelations", title: "语义关系",
        headers: ["源节点", "关系", "目标节点", "溯源"], items: relationRows(relations),
        filters: relationFilter(relations), placeholder: "搜索关系、实体、出处…"})}
      ${pagedPanel({key: "tcmSources", title: "指南出处", headers: ["文档 / 章节", "页行", "引文"],
        placeholder: "搜索指南、章节、引文…", items: graph.sources.map((source) => ({
          text: `${source.doc_title} ${source.section} ${source.quote}`,
          html: `<tr><td><strong>${esc(source.doc_title)}</strong><div class="muted">${esc(source.section)}</div></td><td class="mono nowrap">p${source.page_start}:l${source.line_start}-${source.line_end}</td><td><div class="quote">${esc(source.quote)}</div></td></tr>`,
        })),
      })}
    `;
    $("#openTcmGraphVisual").onclick = () => { state.visualGraphFilename = state.tcmGraphFilename; navigate("graphVisual", { reload: true }); };
    $("#openTcmGraphClear").onclick = () => { state.clearGraphFilename = state.tcmGraphFilename; navigate("graphClear", { reload: true }); };
    ["tcmObservations", "tcmFormulas", "tcmNodes", "tcmRelations", "tcmSources"].forEach(bindPagedTable);
    bindKnowledgeGraphSelector("#tcmGraphSelector", graphs, "tcmGraph");
  }

  async function renderTcmInference() {
    const [symptoms, tongues, pulses, signs, constitutions, pathogenesis] = await Promise.all([
      api("/api/vocab/entities/symptom"),
      api("/api/vocab/entities/tongue"),
      api("/api/vocab/entities/pulse"),
      api("/api/vocab/entities/sign"),
      api("/api/vocab/entities/constitution"),
      api("/api/vocab/entities/pathogenesis"),
    ]);
    state.tcmTestCases = await api("/api/inference/demo-patients?domain=tcm");
    const optionGroup = (title, type, items, description) => panel(
      title,
      `<div class="tcm-options">${items.map((item) => `
        <label class="tcm-option">
          <input type="checkbox" data-obs-type="${esc(type)}" data-obs-code="${esc(item.code)}" data-obs-key="${esc(type)}:${esc(item.code)}" data-obs-name="${esc(item.name)}">
          <span>${esc(item.name)}</span><small class="mono">${esc(item.code)}</small>
        </label>`).join("")}</div>`,
      "",
      description,
    );
    context.pageEl.innerHTML = `
      ${panel("中医病历文本", `<div class="field"><label>病历内容</label><textarea id="tcmRecordText" rows="5" placeholder="输入症状、舌象、脉象等病历内容"></textarea></div><button id="tcmParseRecord" class="btn primary">解析并核对观察项</button><div id="tcmParseSummary" class="muted">解析后核对下方勾选项，再运行辨证。</div>`)}
      ${panel("中医辨证运行", `
        <div class="inline-controls">
          <button id="tcmRunBtn" class="btn primary">运行辨证</button>
          <button id="tcmDemoBtn" class="btn secondary">载入示例病历</button>
          <button id="tcmTestBtn" class="btn secondary">运行用例测试</button>
          <div class="field"><label>中医测试用例</label><select id="tcmTestCaseSelector">
            <option value="">选择用例</option>
            ${state.tcmTestCases.map((item) => `<option value="${esc(item.case_id)}" ${item.case_id === state.tcmTestCaseId ? "selected" : ""}>${esc(item.name || item.case_id)}</option>`).join("")}
          </select></div>
          <span class="muted">示例病历：气阴两虚证（胸闷、气短、乏力、自汗，舌淡红、苔薄白，脉细弱）</span>
        </div>`, "", "用例测试只在本次请求中评估草稿辨证规则，不会改写规则状态")}
      <div id="tcmForm">
        ${optionGroup("症状（主症/次症）", "symptom", symptoms, "勾选病历中记录的症状")}
        ${optionGroup("舌象", "tongue", tongues, "舌质与舌苔分别勾选")}
        ${optionGroup("脉象", "pulse", pulses, "可多选复合脉象")}
        ${optionGroup("已记录的病机", "pathogenesis", pathogenesis, "勾选病历中已独立判断并明确记录的病机")}
      </div>
      <div id="tcmInferenceResult">${state.tcmInferenceResult ? "" : '<div class="empty">选择观察项后运行辨证</div>'}</div>
      <div id="tcmTestResult">${state.tcmTestResult ? "" : '<div class="empty">选择测试用例后运行断言比对</div>'}</div>
    `;
    $("#tcmRunBtn").onclick = runTcmInference;
    $("#tcmParseRecord").onclick = async () => {
      try {
        const parsed = await api("/api/inference/tcm/parse-record", {json: {text: $("#tcmRecordText").value}});
        const selected = new Set(parsed.observations.map((item) => `${item.observation_type}:${item.code}`));
        document.querySelectorAll("#tcmForm input[data-obs-key]").forEach((input) => { input.checked = selected.has(input.dataset.obsKey); });
        $("#tcmParseSummary").textContent = `识别到 ${parsed.observations.length} 项肯定表现、${parsed.negated.length} 项否定表现。请核对勾选项；未勾选的内容不会参与推理。`;
      } catch (error) { toast(error.message, true); }
    };
    $("#tcmDemoBtn").onclick = async () => {
      try {
        const demo = await api("/api/inference/demo-patient?domain=tcm");
        const selected = new Set((demo.observations || []).map((item) => `${item.observation_type}:${item.code}`));
        document.querySelectorAll("#tcmForm input[data-obs-key]").forEach((input) => {
          input.checked = selected.has(input.dataset.obsKey);
        });
        toast("已载入中医示例病历");
      } catch (error) { toast(error.message, true); }
    };
    $("#tcmTestBtn").onclick = runTcmTestCase;
    $("#tcmTestCaseSelector").onchange = async (event) => {
      state.tcmTestCaseId = event.target.value;
      await loadTcmTestCase();
    };
    if (state.tcmInferenceResult) renderTcmInferenceResult();
    if (state.tcmTestResult) renderTcmTestResult();
  }

  async function loadTcmTestCase() {
    if (!state.tcmTestCaseId) {
      state.tcmExpected = null;
      return;
    }
    try {
      const payload = await api(`/api/inference/demo-case?case_id=${encodeURIComponent(state.tcmTestCaseId)}`);
      const selected = new Set((payload.patient.observations || []).map((item) => `${item.observation_type}:${item.code}`));
      document.querySelectorAll("#tcmForm input[data-obs-key]").forEach((input) => {
        input.checked = selected.has(input.dataset.obsKey);
      });
      state.tcmExpected = payload.case.expected || null;
      toast(`已载入用例：${payload.case.name || payload.case.case_id}`);
    } catch (error) { toast(error.message, true); }
  }

  async function runTcmInference() {
    const observations = [...document.querySelectorAll("#tcmForm input[data-obs-key]:checked")].map((input) => ({
      observation_type: input.dataset.obsType,
      code: input.dataset.obsCode,
      name: input.dataset.obsName,
      present: true,
    }));
    if (!observations.length) { toast("请至少选择一个观察项", true); return; }
    const patient = {
      patient_id: "TCM-WEB-DEMO",
      hospital_id: "TCM_DEMO",
      age: 60,
      gender: "U",
      observations,
      labs: [],
      exam_findings: [],
      symptoms: [],
      vitals: [],
      past_history: [],
      current_medications: [],
      allergies: [],
    };
    try {
      state.tcmInferenceResult = await api("/api/inference/run", {
        json: { patient, domain: "tcm" },
      });
      renderTcmInferenceResult();
    } catch (error) { toast(error.message, true); }
  }

  async function runTcmTestCase() {
    if (!state.tcmTestCaseId) { toast("请先选择中医测试用例", true); return; }
    if (!state.tcmExpected) await loadTcmTestCase();
    const observations = collectTcmObservations();
    if (!observations.length) { toast("请至少选择一个观察项", true); return; }
    const patient = {
      patient_id: `TCM-TEST-${state.tcmTestCaseId}`,
      hospital_id: "TCM_DEMO",
      age: 60,
      gender: "U",
      observations,
      labs: [],
      exam_findings: [],
      symptoms: [],
      vitals: [],
      past_history: [],
      current_medications: [],
      allergies: [],
    };
    try {
      state.tcmTestResult = await api("/api/inference/test-case", {
        json: {
          patient,
          domain: "tcm",
          case_id: state.tcmTestCaseId,
          expected: state.tcmExpected,
          include_draft_patterns: true,
        },
      });
      renderTcmTestResult();
    } catch (error) { toast(error.message, true); }
  }

  function collectTcmObservations() {
    return [...document.querySelectorAll("#tcmForm input[data-obs-key]:checked")].map((input) => ({
      observation_type: input.dataset.obsType,
      code: input.dataset.obsCode,
      name: input.dataset.obsName,
      present: true,
    }));
  }

  function renderTcmInferenceResult() {
    const result = state.tcmInferenceResult;
    const mount = $("#tcmInferenceResult");
    if (!mount || !result) return;
    const conclusions = result.conclusions || [];
    const patterns = conclusions.filter((item) => item.rule_type === "tcm_pattern");
    const treatments = conclusions.filter((item) => item.rule_type === "tcm_treatment");
    const prescriptions = conclusions.filter((item) => item.rule_type === "tcm_prescription");
    const contra = conclusions.filter((item) => item.rule_type === "tcm_contraindication");

    const patternRows = patterns.map((item) => `
      <tr>
        <td>${item.anchor_type === "disease" && item.suspected_disease_name ? "—" : `${item.clinical_intent === "suspected_diagnosis" ? "疑似 " : ""}<strong>${esc(item.anchor_name || item.disease_name)}</strong><div class="mono muted">${esc(item.anchor_code || item.disease_code)}</div>`}</td>
        <td>${item.suspected_disease_name ? `疑似 ${esc(item.suspected_disease_name)}` : "—"}</td>
        <td>${item.score != null ? `${(item.score * 100).toFixed(1)}%` : "-"}<div class="muted">${item.matched_conditions}/${item.total_conditions}</div></td>
        <td>${badge(item.confidence || "medium")}</td>
        <td>${(item.evidence || []).map((trace) => `<div>${esc(trace.description)}${trace.source_ref ? `<div class="mono muted">${esc(trace.source_ref)}</div>` : ""}</div>`).join("") || "-"}</td>
        <td class="mono">${esc(item.guideline_source || "-")}</td>
      </tr>`);
    const treatmentRows = treatments.map((item) => `
      <tr>
        <td>${esc(item.anchor_name || item.disease_name)}</td>
        <td><strong>${esc(item.treatment_name || item.treatment_method_code || "-")}</strong></td>
        <td class="mono">${esc((item.triggered_by || []).join(", ") || "-")}</td>
        <td class="mono">${esc(item.guideline_source || "-")}</td>
      </tr>`);
    const prescriptionRows = prescriptions.map((item) => `
      <tr>
        <td>${esc(item.anchor_name || item.disease_name)}</td>
        <td><strong>${esc(item.formula_name || item.formula_code || "-")}</strong></td>
        <td>${(item.herbs || []).map((herb) => `${esc(herb.name || herb.code)}${herb.dose ? ` ${esc(herb.dose)}` : ""}${herb.role ? `（${esc(herb.role)}）` : ""}`).join("、") || "-"}</td>
        <td class="mono">${esc(item.guideline_source || "-")}</td>
      </tr>`);

    mount.innerHTML = `
      <div class="result-banner ${conclusions.length ? "ok" : "warning"}">共 ${conclusions.length} 条结论：证候 ${patterns.length} / 治法 ${treatments.length} / 方药 ${prescriptions.length} / 禁忌 ${contra.length}</div>
      ${panel("辨病辨证结果", table(["证候", "病名", "评分", "置信度", "证据链", "指南溯源"], patternRows), "", "评分 = 命中的主症/次症/舌脉条目 ÷ 规则中的全部条目")}
      ${panel("治法建议", table(["证候", "治法", "触发证候规则", "指南溯源"], treatmentRows))}
      ${panel("方药建议", table(["证候", "方剂", "组成（剂量/君臣佐使）", "指南溯源"], prescriptionRows))}
      ${contra.length ? panel("禁忌", table(["证候", "禁忌", "指南溯源"], contra.map((item) => `<tr><td>${esc(item.anchor_name)}</td><td>${esc(item.message)}</td><td class="mono">${esc(item.guideline_source || "-")}</td></tr>`))) : ""}
      ${!conclusions.length ? '<div class="result-banner warning">未匹配到证候规则：请确认规则已启用，且观察项覆盖主症/舌脉条件。</div>' : ""}
    `;
  }

  function renderTcmTestResult() {
    const result = state.tcmTestResult;
    const mount = $("#tcmTestResult");
    if (!mount || !result) return;
    const checks = result.checks || [];
    const candidates = result.ranked_syndromes || [];
    const dependencies = result.dependencies || [];
    const categoryText = (item) => Object.entries((item.score_breakdown || {}).categories || {})
      .map(([type, value]) => `${type}:${Math.round((value.score || 0) * 100)}%`).join("、") || "-";
    const checkRows = checks.map((item) => `
      <tr>
        <td>${badge(item.passed ? "high" : "low")} ${esc(item.label)}</td>
        <td><div class="mono">${esc(JSON.stringify(item.expected))}</div></td>
        <td><div class="mono">${esc(JSON.stringify(item.actual))}</div></td>
        <td>${esc(item.reason || "-")}</td>
      </tr>`);
    const candidateRows = candidates.map((item) => {
      const conclusion = item.conclusion || {};
      return `
        <tr>
          <td>${badge(item.matched ? "high" : "low")} ${esc(conclusion.anchor_name || conclusion.disease_name || "-")}<div class="mono muted">${esc(conclusion.anchor_code || "-")}</div>${conclusion.suspected_disease_name && conclusion.anchor_type === "syndrome" ? `<div>候选病名 ${esc(conclusion.suspected_disease_name)}</div>` : ""}</td>
          <td>${conclusion.score != null ? `${(conclusion.score * 100).toFixed(1)}%` : "-"}<div class="muted">阈值 ${esc(((conclusion.score_breakdown || {}).threshold ?? "-"))}</div></td>
          <td>${esc(categoryText(conclusion))}</td>
          <td>${(conclusion.matched_items || []).map((x) => `<div>${esc(x.code)}</div>`).join("") || "-"}</td>
          <td>${(conclusion.missing_items || []).map((x) => `<div>${esc(x.code)}</div>`).join("") || "-"}</td>
          <td><div>${esc(item.condition_text || "-")}</div><div class="mono muted">${esc(item.graph_filename || "-")}</div></td>
        </tr>`;
    });
    mount.innerHTML = `
      <div class="result-banner ${result.passed ? "ok" : "warning"}">
        ${result.passed ? "用例通过" : "用例未通过"}：${checks.filter((item) => item.passed).length}/${checks.length} 项断言通过；候选证候 ${candidates.length} 条。
      </div>
      ${panel("预期与实际", table(["断言", "预期", "实际", "原因"], checkRows), "", "断言覆盖首选证候、最低评分、代表方剂和禁止触发证候")}
      ${panel("候选证候排序", table(["证候", "加权评分", "分类覆盖", "命中证据", "缺失证据", "规则与图谱"], candidateRows), "", "候选包含 active/testing/draft 规则；缺失表示病历未采集，未采集证据不进入评分分子")}
      ${dependencies.length ? panel("测试依赖", table(["规则", "类型", "状态", "图谱", "指南溯源"], dependencies.map((item) => `
        <tr>
          <td>${esc(item.rule_name || item.rule_id)}<div class="mono muted">${esc(item.rule_id)}</div></td>
          <td class="mono">${esc(item.rule_type)}</td>
          <td>${badge(item.status)}</td>
          <td class="mono">${esc(item.graph_filename || "-")}</td>
          <td class="mono">${esc((item.source || {}).guideline_title || "-")}</td>
        </tr>`))) : ""}
    `;
  }


  return { renderTcmGraph, renderTcmInference, loadTcmTestCase, runTcmInference, runTcmTestCase, collectTcmObservations, renderTcmInferenceResult, renderTcmTestResult };
};
