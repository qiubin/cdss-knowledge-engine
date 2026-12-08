/* Domain-owned business pages. Shared shell supplies UI dependencies. */
window.CDSSPages = window.CDSSPages || {};
window.CDSSPages.western = function (context) {
  const { $, CASE_STORAGE_KEY, api, applyCaseRecord, badge, buildPatientSnapshot, caseMatrix, caseRecordFromPatient, caseRowFields, collectCaseRecord, esc, loadBase, panel, saveCaseRecord, state, table, toast } = context;
  async function renderInference() {
    await loadBase();
    state.demoCases = await api("/api/inference/demo-patients?domain=western");
    if (!state.demoCaseId) {
      state.demoCaseId = state.demoCases.find((item) => item.default)?.case_id
        || state.demoCases[0]?.case_id
        || "";
    }
    if (!state.caseRecord) {
      try { state.caseRecord = JSON.parse(localStorage.getItem(CASE_STORAGE_KEY) || "null"); } catch (_) { state.caseRecord = null; }
    }
    if (!state.caseRecord) {
      const selectedCase = state.demoCases.find((item) => item.case_id === state.demoCaseId);
      const patient = selectedCase
        ? await api(`/api/inference/demo-patient?case_id=${encodeURIComponent(state.demoCaseId)}`)
        : await api("/api/inference/demo-patient");
      state.caseRecord = caseRecordFromPatient(patient);
    }
    const record = state.caseRecord;
    const basicFields = `
      <div class="form-grid">
        <div class="field"><label>患者 ID</label><input id="casePatientId" value="${esc(record.patient_id || "")}"></div>
        <div class="field"><label>执行医院</label><input id="caseHospital" list="hospitalOptions" value="${esc(record.hospital_id || "")}"><datalist id="hospitalOptions">${state.hospitals.map((h) => `<option value="${esc(h.hospital_id)}"></option>`).join("")}</datalist></div>
        <div class="field"><label>年龄</label><input id="caseAge" type="number" min="0" max="130" value="${esc(record.age ?? "")}"></div>
        <div class="field"><label>性别</label><select id="caseGender"><option value="M" ${record.gender === "M" ? "selected" : ""}>男</option><option value="F" ${record.gender === "F" ? "selected" : ""}>女</option><option value="U" ${record.gender === "U" ? "selected" : ""}>未知</option></select></div>
        <div class="field half"><label>就诊时间</label><input id="caseEncounter" type="datetime-local" value="${esc(record.encounter_time || "")}"></div>
        <div class="field half"><label>保存状态</label><div id="caseSavedAt" class="readonly-value">${state.caseSavedAt ? `已保存 ${esc(state.caseSavedAt)}` : "未保存"}</div></div>
      </div>`;
    const narrativeField = (id, label, value, rows = 3) => `<div class="field wide"><label>${esc(label)}</label><textarea id="${id}" class="narrative" rows="${rows}">${esc(value || "")}</textarea></div>`;
    const selectedCase = state.demoCases.find((item) => item.case_id === state.demoCaseId);
    context.pageEl.innerHTML = `
      ${panel("模拟病历测试", '<div class="readonly-value">结构化病历会转换为 PatientSnapshot；医院阈值只在执行层解析。</div>', `
        <span class="muted" id="caseSavedAtText">${state.caseSavedAt ? `保存于 ${esc(state.caseSavedAt)}` : "未保存"}</span>
        <button id="saveCase" class="btn">保存病历</button>
        <label><input type="checkbox" id="inferenceDraftMode"> 测试候选规则（包含草稿，仅供核对）</label>
        <button id="runInference" class="btn primary">保存并执行推荐</button>
      `)}
      ${panel("选择模拟病历", `
        <div class="inline-controls">
          <div class="field"><label>病例</label><select id="demoCaseSelect">${state.demoCases.map((item) => `<option value="${esc(item.case_id)}" ${item.case_id === state.demoCaseId ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select></div>
          <button id="loadCase" class="btn primary">载入病例</button>
          <span class="muted" id="demoCaseDesc">${esc(selectedCase ? `${selectedCase.category || ""} · ${selectedCase.description || ""}` : "选择病例后载入")}</span>
        </div>
      `, "", "切换病例会覆盖当前表单；可修改后再保存或执行推荐")}
      ${panel("1. 患者基本信息", basicFields)}
      ${panel("2. 主诉", `<div class="form-grid">${narrativeField("caseChief", "主诉", record.chief_complaint, 2)}</div><div class="section-title">结构化症状</div>${caseMatrix("symptoms", record.symptoms, caseRowFields.symptoms)}`)}
      ${panel("西医治疗决策资料", `<div class="form-grid"><div class="field"><label>体重（kg）</label><input id="caseWeight" type="number" step="any" value="${esc(record.clinical_attributes?.weight_kg ?? "")}"></div><div class="field"><label>eGFR（mL/min/1.73m²）</label><input id="caseEgfr" type="number" step="any" value="${esc(record.clinical_attributes?.egfr ?? "")}"></div><label><input id="caseMedicationsReviewed" type="checkbox" ${record.clinical_attributes?.medications_reviewed ? "checked" : ""}>已核实当前用药</label><label><input id="caseAllergiesReviewed" type="checkbox" ${record.clinical_attributes?.allergies_reviewed ? "checked" : ""}>已核实过敏史</label><div class="field"><label>既往治疗与反应</label><input id="casePriorResponse" value="${esc(record.clinical_attributes?.prior_treatment_response || "")}"></div><div class="field"><label>医生当前工作诊断编码（可留空由规则推断）</label><input id="caseWorkingDiagnosis" value="${esc(record.diagnoses?.[0]?.code || "")}"></div><div class="field"><label>诊断确定程度</label><select id="caseDiagnosisCertainty"><option value="suspected">疑似</option><option value="confirmed" ${record.diagnoses?.[0]?.certainty === "confirmed" ? "selected" : ""}>已确诊</option></select></div></div><p>未核实或未采集的信息不视为阴性；医生记录和规则推断分别保留来源。</p>`)}
      ${panel("3. 现病史", `<div class="form-grid">${narrativeField("caseHistoryPresent", "现病史", record.history_present, 4)}${narrativeField("caseMedications", "当前用药（编码，逗号分隔）", record.current_medications, 2)}${narrativeField("caseAllergies", "过敏史（编码，逗号分隔）", record.allergies, 2)}</div>`)}
      ${panel("4. 既往史", `<div class="form-grid">${narrativeField("caseHistoryPast", "既往史", record.history_past, 3)}${narrativeField("casePastCodes", "参与推理的疾病编码（逗号分隔）", record.past_history_codes, 3)}</div>`)}
      ${panel("5. 本次检验、检查数据", `
        <div class="section-title">检验</div>${caseMatrix("labs", record.labs, caseRowFields.labs)}
        <div class="section-title">检查发现</div>${caseMatrix("exam_findings", record.exam_findings, caseRowFields.exam_findings)}
        <div class="section-title">生命体征</div>${caseMatrix("vitals", record.vitals, caseRowFields.vitals)}
      `)}
      <details class="debug-panel"><summary>推理输入 JSON</summary><textarea id="patientJson" class="code" readonly></textarea></details>
      <div id="inferResult"></div>
    `;
    $("#caseSavedAtText").textContent = state.caseSavedAt ? `保存于 ${state.caseSavedAt}` : "未保存";
    applyCaseRecord(record);
    const updateCaseDescription = () => {
      const item = state.demoCases.find((entry) => entry.case_id === state.demoCaseId);
      const desc = $("#demoCaseDesc");
      if (desc) desc.textContent = item ? `${item.category || ""} · ${item.description || ""}` : "选择病例后载入";
    };
    $("#demoCaseSelect").onchange = (event) => {
      state.demoCaseId = event.target.value;
      updateCaseDescription();
    };
    $("#loadCase").onclick = () => loadDemoPatient($("#demoCaseSelect").value);
    $("#saveCase").onclick = () => { try { saveCaseRecord(); } catch (error) { toast(error.message, true); } };
    $("#runInference").onclick = runInference;
    updateCaseDescription();
    if (state.inferenceResult) renderInferenceResult();
  }

  async function loadDemoPatient(caseId = "", notice = true) {
    const query = caseId ? `?case_id=${encodeURIComponent(caseId)}` : "";
    const patient = await api(`/api/inference/demo-patient${query}`);
    patient.hospital_id = state.caseRecord ? state.caseRecord.hospital_id || state.hospitalId : state.hospitalId || patient.hospital_id;
    state.demoCaseId = caseId || state.demoCaseId;
    state.caseRecord = caseRecordFromPatient(patient);
    state.inferenceResult = null;
    applyCaseRecord(state.caseRecord);
    const resultBox = $("#inferResult"); if (resultBox) resultBox.innerHTML = "";
    if (notice) toast(`已载入病例：${patient.display_name || patient.patient_id}`);
  }

  function handleCaseClick(event) {
    const add = event.target.closest("[data-case-add]");
    if (add) {
      const kind = add.dataset.caseAdd;
      state.caseRecord = collectCaseRecord();
      const key = { symptoms: "symptoms", labs: "labs", exam_findings: "exam_findings", vitals: "vitals" }[kind];
      state.caseRecord[key].push(kind === "labs" ? { unit: "ng/mL" } : { present: true });
      applyCaseRecord(state.caseRecord);
      return;
    }
    const remove = event.target.closest("[data-case-delete]");
    if (remove) {
      const [kind, index] = remove.dataset.caseDelete.split(":");
      state.caseRecord = collectCaseRecord();
      state.caseRecord[{ symptoms: "symptoms", labs: "labs", exam_findings: "exam_findings", vitals: "vitals" }[kind]].splice(Number(index), 1);
      applyCaseRecord(state.caseRecord);
    }
  }

  async function runInference() {
    try {
      const record = saveCaseRecord(false);
      const patient = buildPatientSnapshot(record);
      $("#patientJson").value = JSON.stringify(patient, null, 2);
      const testMode = !!$("#inferenceDraftMode")?.checked;
      state.inferenceResult = await api("/api/inference/run", { json: { patient, test_mode: testMode } });
      if (testMode) toast("当前是候选规则测试，结果不代表已发布的诊疗建议");
      toast(`保存完成，疑似诊断推荐 ${state.inferenceResult.conclusion_count} 条`);
      renderInferenceResult();
    } catch (error) { toast(error.message, true); }
  }

  function renderInferenceResult() {
    const result = state.inferenceResult; const box = $("#inferResult"); if (!box || !result) return;
    box.dataset.testMode = String(!!result.test_mode);
    const diagnosisList = result.diagnosis_conclusions || result.conclusions.filter((c) => c.rule_type !== "treatment");
    const treatmentList = result.treatment_conclusions || result.conclusions.filter((c) => c.rule_type === "treatment");
    const diagnostics = result.diagnostics || {};
    const diagRows = [
      ["诊断规则", `启用 ${diagnostics.active_diagnosis_rules ?? "-"} / 草稿 ${diagnostics.draft_diagnosis_rules ?? "-"}`],
      ["治疗规则", `启用 ${diagnostics.active_treatment_rules ?? "-"} / 草稿 ${diagnostics.draft_treatment_rules ?? "-"}`],
      ["推理图谱", (diagnostics.graph_files || result.graph_files || []).join("、") || "未加载"],
    ];
    const reasons = diagnostics.reasons || [];
    const diagHtml = panel("规则诊断", table(["项目", "状态"], diagRows.map((row) => `<tr><td>${esc(row[0])}</td><td>${esc(row[1])}</td></tr>`)), `<button class="btn sm" data-quick="rules">去规则管理</button>`, reasons.length ? reasons.join("；") : "规则已加载") + (reasons.length ? `<div class="result-banner warning"><strong>未产生推荐的原因</strong><ul class="issue-list">${reasons.map((reason) => `<li>${esc(reason)}</li>`).join("")}</ul></div>` : "");
    const dxHtml = diagnosisList.length ? `<div class="entity-grid">${diagnosisList.map((c) => `
      <article class="evidence-card"><strong>${esc(c.disease_name)} / ${esc(c.disease_code)}</strong><div class="muted">${badge(c.confidence)} ${esc(c.rule_id)} 优先级 ${c.priority}</div><p>${esc(c.message)}</p>${c.suggested_action ? `<div class="mono">动作：${esc(c.suggested_action)}</div>` : ""}${c.guideline_source ? `<div class="trace">来源：${esc(c.guideline_source)}</div>` : ""}
      <div style="margin-top:10px">${c.evidence.map((e) => `<div class="evidence-card"><strong>${esc(e.description)}</strong><div class="trace">${esc(e.patient_value_display || "")}</div>${e.standard_used ? `<div class="trace">标准：${esc(e.standard_used)}</div>` : ""}${e.source_ref ? `<div class="trace">溯源：${esc(e.source_ref)}</div>` : ""}</div>`).join("")}</div></article>`).join("")}</div>` : '<div class="empty">当前患者数据未命中诊断规则</div>';
    const txHtml = treatmentList.length ? `<div class="entity-grid">${treatmentList.map((c) => `
      <article class="evidence-card"><strong>治疗方案：${esc(c.treatment_name || c.treatment_plan_id || "")}</strong><div class="muted">${badge(c.confidence)} ${esc(c.rule_id)}${c.priority_label ? ` · ${esc(c.priority_label)}` : ""}</div>${c.treatment_plan_id ? `<div class="mono">方案 ID：${esc(c.treatment_plan_id)}</div>` : ""}<p>${esc(c.message)}</p>${(c.treatment_items || []).length ? `<div class="trace">方案组成：${c.treatment_items.map((item) => `${esc(item.name || item.code)}（${esc(item.code)}）`).join("、")}</div>` : ""}${c.suggested_action ? `<div class="mono">动作：${esc(c.suggested_action)}</div>` : ""}${c.triggered_by && c.triggered_by.length ? `<div class="trace">由诊断触发：${esc(c.triggered_by.join("、"))}</div>` : ""}${c.guideline_source ? `<div class="trace">来源：${esc(c.guideline_source)}</div>` : ""}
      <div style="margin-top:10px">${c.evidence.map((e) => `<div class="evidence-card"><strong>${esc(e.description)}</strong><div class="trace">${esc(e.patient_value_display || "")}</div></div>`).join("")}</div></article>`).join("")}</div>` : '<div class="empty">无治疗方案推荐</div>';
    box.innerHTML = (window.WesternDecision?.resultHtml(result.recommendation_assessments) || "") + diagHtml + panel(`疑似诊断推荐：${diagnosisList.length} 条`, dxHtml) + panel(`传统治疗规则结果：${treatmentList.length} 条`, txHtml);
  }


  return { renderInference, loadDemoPatient, handleCaseClick, runInference, renderInferenceResult };
};
