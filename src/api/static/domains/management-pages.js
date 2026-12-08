/* Reusable management UI; all data and mutations use the current app API. */
window.CDSSManagementPages = function (context) {
  const { $, CLINICAL_INTENT_OPTIONS, RELATION_LABELS, REVIEW_LABELS, REVIEW_TABS, REVIEW_TYPE_LABELS, api, availableTcmTargetGraphs, badge, bindDupeMerge, bindEntityDictionaryPicker, bindPagedTable, bindReviewTabs, bulkReview, clinicalIntentLabel, collectStandardForm, conceptName, conditionText, defaultClinicalIntent, entityDictionaryPicker, esc, flagChipsHtml, formatTime, generationCellHtml, importGuidePackage, loadBase, loadExtractionSettings, loadReviewDetail, markStale, navigate, normalizeDomainClient, openEntityEntryEditor, openHospitalMappings, openIcd10Importer, openReasonDialog, openReferenceImporter, openRuleEditor, openRuleHistory, openRuleWizard, openTemplateEditor, openTerminologyCandidates, pagedPanel, pagedTableData, panel, quickReview, relationMatrixHtml, relationSemHtml, reload, renderByDisease, renderClinicalBases, renderEngineChip, renderPendingRevisions, renderStandardReview, renderTableBody, renderTemplateStructure, renderVocab, reviewBadge, reviewCategoriesHtml, reviewItemKey, reviewItemTitle, reviewProgressHtml, reviewQueueItemType, ruleConceptChips, ruleSyncBadge, saveExtractionConfig, saveStandard, shortTime, state, table, templateRow, toast, typeName } = context;
  async function renderTemplates() {
    await loadExtractionSettings(true);
    if (state.templateStructureId) return renderTemplateStructure();
    const config = state.extractionConfig;
    state.lastLlmProvider = config.llm.provider || "openai_compatible";
    context.pageEl.innerHTML = `
      ${panel("解析服务", `
        <div class="form-grid">
          <div class="field"><label>默认解析方式</label><select id="defaultMode"><option value="local" ${config.default_mode === "local" ? "selected" : ""}>本地模板解析</option><option value="llm" ${config.default_mode === "llm" ? "selected" : ""}>大模型解析</option></select></div>
          <div class="field"><label>默认模板</label><select id="defaultTemplate">${state.templates.map((t) => `<option value="${esc(t.template_id)}" ${t.template_id === config.default_template_id ? "selected" : ""} ${t.status === "retired" ? "disabled" : ""}>${esc(t.name)}${t.status === "retired" ? "（已停用）" : ""}</option>`).join("")}</select></div>
          <div class="field"><label>Provider</label><select id="llmProvider">
            <option value="zhipu" ${(config.llm.provider || "") === "zhipu" ? "selected" : ""}>智谱 Coding Plan · OpenAI</option>
            <option value="zhipu_anthropic" ${config.llm.provider === "zhipu_anthropic" ? "selected" : ""}>智谱 Coding Plan · Anthropic</option>
            <option value="anthropic" ${config.llm.provider === "anthropic" ? "selected" : ""}>Anthropic 官方</option>
            <option value="cc_switch" ${config.llm.provider === "cc_switch" ? "selected" : ""}>CC-SWITCH 本地代理 · 公司网关</option>
            <option value="openai_compatible" ${(config.llm.provider || "openai_compatible") === "openai_compatible" ? "selected" : ""}>OpenAI Compatible</option>
          </select></div>
          <div class="field"><label>API 格式</label><select id="llmApiFormat">
            <option value="openai_chat" ${(config.llm.api_format || "openai_chat") === "openai_chat" ? "selected" : ""}>OpenAI Chat Completions</option>
            <option value="anthropic_messages" ${config.llm.api_format === "anthropic_messages" ? "selected" : ""}>Anthropic Messages</option>
          </select></div>
          <div class="field"><label>Anthropic 鉴权头</label><select id="llmAnthropicAuth">
            <option value="x-api-key" ${(config.llm.anthropic_auth || "x-api-key") === "x-api-key" ? "selected" : ""}>x-api-key</option>
            <option value="bearer" ${config.llm.anthropic_auth === "bearer" ? "selected" : ""}>Authorization Bearer</option>
            <option value="both" ${config.llm.anthropic_auth === "both" ? "selected" : ""}>两者都发送</option>
          </select></div>
          <div class="field"><label>服务地址</label><input id="llmBaseUrl" value="${esc(config.llm.base_url)}" placeholder="智谱 OpenAI：https://open.bigmodel.cn/api/coding/paas/v4；Anthropic：https://open.bigmodel.cn/api/anthropic"></div>
          <div class="field"><label>模型</label><input id="llmModel" value="${esc(config.llm.model)}" placeholder="智谱：glm-5.3-flash；公司网关：deepseek-flash；Anthropic：claude-sonnet-5"></div>
          <div class="field"><label>Host 头（反代需要时）</label><input id="llmHostHeader" value="${esc(config.llm.host_header || "")}" placeholder="例如 localhost"></div>
          <div class="field"><label>API Key</label><input id="llmApiKey" type="password" placeholder="${config.llm.api_key_configured ? `已配置 ${esc(config.llm.api_key_masked || "")}，留空保持不变` : "输入 API Key"}"></div>
          <div class="field"><label>Key 状态</label><input value="${config.llm.api_key_configured ? `已配置（${esc(config.llm.api_key_source || "")}）` : "未配置"}" readonly></div>
          <div class="field"><label>API Key 环境变量（可选回退）</label><input id="llmKeyEnv" value="${esc(config.llm.api_key_env)}"></div>
          <div class="field"><label>温度</label><input id="llmTemperature" type="number" step="0.1" min="0" max="2" value="${config.llm.temperature}"></div>
          <div class="field"><label>超时秒数</label><input id="llmTimeout" type="number" min="5" value="${config.llm.timeout_seconds}"></div>
          <div class="field"><label>单次字符上限（自动管线上限 6000）</label><input id="llmMaxChars" type="number" min="1000" value="${config.llm.max_chunk_chars}"></div>
          <div class="field"><label>单批最大片段数（全量分批）</label><input id="llmMaxChunks" type="number" min="1" value="${config.llm.max_chunks}"></div>
          <div class="field"><label>抽取并发数（1-8）</label><input id="llmConcurrency" type="number" min="1" max="8" value="${config.llm.extraction_concurrency || 4}"></div>
          <div class="field"><label>阶段二编译批量（条/批）</label><input id="llmCompileBatch" type="number" min="1" max="8" value="${config.llm.western_compile_batch_size || 4}"></div>
        </div>
        <div class="actions"><button id="saveExtraction" class="btn primary">保存解析配置</button><button id="testLlm" class="btn">测试连接</button><button id="clearLlmKey" class="btn ghost">清除 API Key</button></div>
      `, "", "API Key 可保存在本地配置中，也可回退到环境变量；不会回显完整 Key")}
      ${panel("模板列表", table(["模板", "范围", "目标图谱", "结构规模", "状态", "操作"], state.templates.map(templateRow)), '<button id="newTemplate" class="btn primary">新建模板</button>', "本地解析读取别名/正则；大模型解析读取同一结构、提示指令和输出契约")}
    `;
    $("#newTemplate").onclick = () => openTemplateEditor(null);
    context.pageEl.querySelectorAll("[data-template-structure]").forEach((b) => b.onclick = () => {
      state.templateStructureId = b.dataset.templateStructure;
      reload();
    });
    $("#saveExtraction").onclick = saveExtractionConfig;
    $("#llmProvider").onchange = (event) => {
      const provider = event.target.value;
      const preset = (config.llm_presets || {})[provider] || {};
      const currentBase = $("#llmBaseUrl").value.trim();
      if (provider === "zhipu") {
        if (!currentBase || (!currentBase.includes("bigmodel.cn") && !currentBase.includes("z.ai"))) {
          $("#llmBaseUrl").value = preset.base_url || "https://open.bigmodel.cn/api/coding/paas/v4";
        }
        $("#llmApiFormat").value = "openai_chat";
        $("#llmHostHeader").value = "";
      }
      if (provider === "zhipu_anthropic") {
        if (!currentBase || (!currentBase.includes("bigmodel.cn") && !currentBase.includes("z.ai"))) {
          $("#llmBaseUrl").value = preset.base_url || "https://open.bigmodel.cn/api/anthropic";
        }
        $("#llmApiFormat").value = "anthropic_messages";
        $("#llmHostHeader").value = "";
      }
      if (provider === "anthropic") {
        if (!currentBase || currentBase.includes("bigmodel.cn") || currentBase.includes("z.ai")) {
          $("#llmBaseUrl").value = preset.base_url || "https://api.anthropic.com";
        }
        $("#llmApiFormat").value = "anthropic_messages";
        $("#llmHostHeader").value = "";
      }
      if (provider === "cc_switch") {
        $("#llmBaseUrl").value = preset.base_url || "http://127.0.0.1:15721";
        $("#llmApiFormat").value = "anthropic_messages";
        $("#llmAnthropicAuth").value = "bearer";
        $("#llmKeyEnv").value = preset.api_key_env || "ANTHROPIC_AUTH_TOKEN";
        $("#llmHostHeader").value = "";
      }
      if (provider === "openai_compatible") {
        $("#llmApiFormat").value = "openai_chat";
        $("#llmHostHeader").value = "";
      }
      const currentModel = $("#llmModel").value.trim();
      const previousProvider = state.lastLlmProvider || config.llm.provider || "openai_compatible";
      const previousPreset = (config.llm_presets || {})[previousProvider] || {};
      const previousDefault = String(previousPreset.model || "").trim().toLowerCase();
      // If the field still holds the previous provider's default (or is empty),
      // switch to this provider's default. Custom user models are preserved.
      if (preset.model && (!currentModel || (previousDefault && currentModel.toLowerCase() === previousDefault))) {
        $("#llmModel").value = preset.model;
      }
      state.lastLlmProvider = provider;
    };
    $("#llmApiFormat").onchange = (event) => {
      const format = event.target.value;
      const base = $("#llmBaseUrl").value.trim();
      if (format === "anthropic_messages") {
        if (base.includes("/api/coding/paas/v4")) {
          $("#llmBaseUrl").value = base.replace("/api/coding/paas/v4", "/api/anthropic");
        } else if (base.endsWith("/v1")) {
          $("#llmBaseUrl").value = base.slice(0, -3);
        }
      } else if (format === "openai_chat") {
        if (base.includes("/api/anthropic")) {
          $("#llmBaseUrl").value = base.replace("/api/anthropic", "/api/coding/paas/v4");
        }
      }
    };
    $("#testLlm").onclick = async () => {
      try {
        const result = await api("/api/extraction/test-llm", { method: "POST" });
        const actual = result.response_model || result.model || "未知";
        const configured = result.configured_model || result.model || "";
        toast(configured && configured !== actual
          ? `连接成功：实际模型 ${actual}（配置 ${configured}）`
          : `连接成功：${actual}`);
      } catch (error) { toast(error.message, true); }
    };
    $("#clearLlmKey").onclick = async () => {
      if (!confirm("确认清除本地保存的 API Key？环境变量回退仍然有效。")) return;
      state.extractionConfig = await api("/api/extraction/config", {
        method: "PUT",
        json: { config: { default_mode: $("#defaultMode").value, default_template_id: $("#defaultTemplate").value, llm: { api_key: "__CLEAR__" } } },
      });
      toast("API Key 已清除");
      renderTemplates();
    };
    context.pageEl.querySelectorAll("[data-template-edit]").forEach((b) => b.onclick = () => openTemplateEditor(state.templates.find((t) => t.template_id === b.dataset.templateEdit)));
    context.pageEl.querySelectorAll("[data-template-copy]").forEach((b) => b.onclick = () => {
      const source = state.templates.find((t) => t.template_id === b.dataset.templateCopy);
      const copied = JSON.parse(JSON.stringify(source));
      copied.template_id = `${source.template_id}_COPY_${Date.now().toString(36).toUpperCase()}`;
      copied.name = `${source.name} 副本`;
      copied.is_default = false;
      copied.version = 1;
      openTemplateEditor(copied, true);
    });
    context.pageEl.querySelectorAll("[data-template-default]").forEach((b) => b.onclick = async () => {
      await api(`/api/templates/${b.dataset.templateDefault}/default`, { method: "POST" });
      await loadExtractionSettings(true);
      const template = state.templates.find((item) => item.template_id === b.dataset.templateDefault);
      if (normalizeDomainClient(template?.domain) === "tcm") {
        state.extractionConfig.domain_defaults = { ...(state.extractionConfig.domain_defaults || {}), tcm: b.dataset.templateDefault };
      } else {
        state.extractionConfig.default_template_id = b.dataset.templateDefault;
      }
      toast("默认模板已更新");
      renderTemplates();
    });
    context.pageEl.querySelectorAll("[data-template-delete]").forEach((b) => b.onclick = async () => {
      if (!confirm("确认删除该解析模板？")) return;
      await api(`/api/templates/${b.dataset.templateDelete}`, { method: "DELETE" });
      toast("模板已删除");
      renderTemplates();
    });
  }

  async function renderEntityVocab() {
    await loadBase();
    const dictionaries = await api("/api/vocab/entities");
    const terminologySummary = await api("/api/vocab/terminology/summary");
    if (!state.entityVocabType || !dictionaries.some((d) => d.entity_type === state.entityVocabType)) {
      state.entityVocabType = dictionaries.find((d) => d.entity_type === "disease")?.entity_type
        || dictionaries[0]?.entity_type
        || "";
    }
    const selected = dictionaries.find((d) => d.entity_type === state.entityVocabType) || null;
    if (selected?.entity_type === "concept") { await renderVocab(dictionaries); return; }
    const entries = selected ? await api(`/api/vocab/entities/${encodeURIComponent(selected.entity_type)}`) : [];
    const totalEntries = dictionaries.reduce((sum, d) => sum + d.entry_count, 0);
    const templateCount = new Set(dictionaries.flatMap((d) => d.referencing_templates.map((t) => t.template_id))).size;
    const dictLabel = (type) => dictionaries.find((item) => item.entity_type === type)?.label || typeName[type] || type;
    const specialtiesOf = (item) => (item.specialties?.length ? item.specialties : [item.specialty || "未分类"]);
    const diseasesOf = (item) => (item.diseases?.length ? item.diseases : (item.disease_tags?.length ? item.disease_tags : ["未分类"]));
    const uniqueSorted = (values) => [...new Set(values.filter(Boolean).map(String))].sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
    const countBy = (values) => values.reduce((counts, value) => counts.set(value, (counts.get(value) || 0) + 1), new Map());
    const specialtyOptions = uniqueSorted(entries.flatMap(specialtiesOf));
    const diseaseOptions = uniqueSorted(entries.flatMap(diseasesOf));
    const domainOptions = uniqueSorted(entries.map((item) => item.domain === "tcm" ? "tcm" : item.domain === "western" ? "western" : "shared"));
    const specialtyCounts = countBy(entries.flatMap(specialtiesOf));
    const diseaseCounts = countBy(entries.flatMap(diseasesOf));
    const domainCounts = countBy(entries.map((item) => item.domain === "tcm" ? "tcm" : item.domain === "western" ? "western" : "shared"));
    const domainLabels = { western: "西医", tcm: "中医", shared: "共享" };
    const classifiedCount = entries.filter((item) => specialtiesOf(item).some((value) => value !== "未分类") || diseasesOf(item).some((value) => value !== "未分类")).length;
    const tableKey = `entity-vocab-${selected?.entity_type || "none"}`;
    const tagList = (values, limit = 2) => {
      const visible = values.slice(0, limit);
      const more = values.length - visible.length;
      return `${visible.map((value) => `<span class="badge">${esc(value)}</span>`).join(" ")}${more > 0 ? ` <span class="muted">+${more}</span>` : ""}`;
    };
    const entryItems = entries.map((item) => {
      const specialties = specialtiesOf(item);
      const diseases = diseasesOf(item);
      const domain = item.domain === "tcm" ? "tcm" : item.domain === "western" ? "western" : "shared";
      return {
        text: [item.code, item.name, ...(item.aliases || []), ...specialties, ...diseases, item.standard_system, item.standard_code].join(" "),
        values: { domain, specialty: specialties, disease: diseases },
        html: `<tr>
          <td class="mono">${esc(item.code)}</td>
          <td><strong>${esc(item.name)}</strong></td>
          <td>${badge(domain)}</td>
          <td>${tagList(specialties)}</td>
          <td>${tagList(diseases)}</td>
          <td>${esc(item.standard_system || "-")}${item.standard_code ? `<div class="mono muted">${esc(item.standard_code)}</div>` : ""}</td>
          <td><div class="quote">${esc((item.aliases || []).join(" / "))}</div></td>
          <td><div class="actions"><button class="btn sm" data-entry-edit="${esc(item.code)}">编辑</button><button class="btn sm danger" data-entry-delete="${esc(item.code)}">删除</button></div></td>
        </tr>`,
      };
    });
    const filters = [
      { key: "domain", label: "领域", options: domainOptions.map((value) => ({ value, label: `${domainLabels[value] || value}（${domainCounts.get(value) || 0}）` })) },
      { key: "specialty", label: "专科", options: specialtyOptions.map((value) => ({ value, label: `${value}（${specialtyCounts.get(value) || 0}）` })) },
    ];
    if (selected && selected.entity_type !== "disease") {
      filters.push({ key: "disease", label: "关联疾病", options: diseaseOptions.map((value) => ({ value, label: `${value}（${diseaseCounts.get(value) || 0}）` })) });
    }
    const activeFilters = filters.filter((filter) => filter.options.length > 1);
    context.pageEl.innerHTML = `
      ${panel("三层架构", `<div class="pipeline">
        <div class="step done"><strong>Schema 层 · 解析模板</strong><span>实体类型、关系、属性契约</span></div>
        <div class="step done"><strong>术语层 · 实体词典（本页）</strong><span>共享实体字典 data/vocab/entities</span></div>
        <div class="step done"><strong>实例层 · 知识图谱</strong><span>文档导入后生成的节点与证据</span></div>
      </div>`, "", "模板只定义“有哪些类型和关系”（Schema 层）；具体实体统一存放在共享词典（术语层）；图谱节点按导入文档生成（实例层）")}
      ${entityDictionaryPicker(dictionaries, state.entityVocabType)}
      <div class="grid c4">
        ${selected?.entity_type === "disease" ? `
          <div class="kpi"><span>启用疾病实体</span><strong>${terminologySummary.active_entities}</strong><small>参与解析与规则生成</small></div>
          <div class="kpi"><span>标准参考术语</span><strong>${terminologySummary.reference_terms}</strong><small>只读参考库，审核后启用</small></div>
          <div class="kpi"><span>待确认术语</span><strong>${terminologySummary.pending_candidates}</strong><small>抽取发现、尚未入库</small></div>
          <div class="kpi"><span>已审核院内映射</span><strong>${terminologySummary.approved_mappings}</strong><small>院内码 → 标准实体</small></div>
        ` : `
          <div class="kpi"><span>词典数</span><strong>${dictionaries.length}</strong><small>按实体类型分文件</small></div>
          <div class="kpi"><span>实体总数</span><strong>${totalEntries}</strong><small>共享术语条目</small></div>
          <div class="kpi"><span>引用模板数</span><strong>${templateCount}</strong><small>通过共享词表引用词典</small></div>
          <div class="kpi"><span>当前词典</span><strong>${selected ? entries.length : 0}</strong><small>${esc(selected ? dictLabel(selected.entity_type) : "-")} 条目 · 已分类 ${classifiedCount}</small></div>
        `}
      </div>
      ${selected ? pagedPanel({
        key: tableKey,
        title: `${dictLabel(selected.entity_type)}词典（${entries.length}）`,
        description: `按专科、关联疾病筛选；已分类 ${classifiedCount}/${entries.length} 条。专科和疾病默认从图谱关联自动推断，可在编辑中手工覆盖。`,
        headers: ["编码", "名称", "领域", "专科", "关联疾病", "标准", "别名 / 正则", "操作"],
        items: entryItems,
        filters: activeFilters,
        placeholder: "搜索编码、名称、别名、专科或疾病…",
        emptyText: "没有匹配的实体",
        actions: `${selected.entity_type === "disease" ? '<button id="termCandidates" class="btn ghost">待确认术语</button><button id="hospitalMappings" class="btn ghost">院内映射</button>' : ''}${["disease", "exam", "lab", "medication", "intervention"].includes(selected.entity_type) ? '<button id="importIcd10" class="btn ghost">标准术语库</button>' : ''}<button id="newEntityEntry" class="btn primary">新增实体</button>`,
      }) : '<div class="empty">暂无词典；在解析模板中将实体类型设为共享词表后自动创建</div>'}
      ${selected && selected.referencing_templates.length ? panel("引用该词典的模板", table(["模板", "ID", "状态"], selected.referencing_templates.map((t) => `
        <tr><td><strong>${esc(t.name)}</strong></td><td class="mono">${esc(t.template_id)}</td><td>${badge(t.status)}</td></tr>`
      )), "", "这些模板的实体类型勾选了“共享词表”，词典修改后无需逐模板维护") : ""}
    `;
    bindEntityDictionaryPicker();
    const newButton = $("#newEntityEntry");
    if (newButton && selected) newButton.onclick = () => openEntityEntryEditor(selected.entity_type, null);
    const importButton = $("#importIcd10");
    if (importButton && selected) importButton.onclick = async () => {
      try {
        if (selected.entity_type === "disease") await openIcd10Importer(selected.entity_type);
        else await openReferenceImporter(selected.entity_type);
      } catch (error) { toast(error.message, true); }
    };
    const candidatesButton = $("#termCandidates");
    if (candidatesButton) candidatesButton.onclick = () => openTerminologyCandidates();
    const mappingsButton = $("#hospitalMappings");
    if (mappingsButton) mappingsButton.onclick = () => openHospitalMappings(entries);
    bindPagedTable(tableKey);
    const tableBody = document.querySelector(`[data-table-body="${tableKey}"]`);
    if (tableBody && selected) {
      tableBody.addEventListener("click", async (event) => {
        const editButton = event.target.closest("[data-entry-edit]");
        if (editButton) {
          const item = entries.find((row) => row.code === editButton.dataset.entryEdit);
          if (item) openEntityEntryEditor(selected.entity_type, item);
          return;
        }
        const deleteButton = event.target.closest("[data-entry-delete]");
        if (!deleteButton) return;
        const code = deleteButton.dataset.entryDelete;
        if (!confirm(`确认从共享词典删除 ${code}？`)) return;
        try {
          await api(`/api/vocab/entities/${encodeURIComponent(selected.entity_type)}/${encodeURIComponent(code)}`, { method: "DELETE" });
          toast("共享实体已删除"); renderEntityVocab();
        } catch (error) { toast(error.message, true); }
      });
    }
  }

  async function renderGuidePackages() {
    state.guidePackages = await api("/api/guide-packages");
    if (!state.guidePackageId && state.guidePackages.length) state.guidePackageId = state.guidePackages[0].package_id;
    let selected = null;
    if (state.guidePackageId) {
      try { selected = await api(`/api/guide-packages/${state.guidePackageId}`); }
      catch (_) { state.guidePackageId = ""; }
    }
    let packageItems = null;
    if (selected) {
      try { packageItems = await api(`/api/guide-packages/${selected.package_id}/items`); }
      catch (_) { packageItems = null; }
    }
    const checkBadge = (status) => `<span class="badge ${status === "passed" ? "active" : status === "warning" ? "draft" : "danger"}">${status === "passed" ? "通过" : status === "warning" ? "提醒" : "失败"}</span>`;
    const importStatuses = ["imported", "ready_for_test", "published"];
    const isImported = (item) => Boolean(item?.imported) || Boolean(item?.import_result?.success);
    const importedGraph = selected?.import_result?.graph?.graph_filename || selected?.graph_filename || "";
    const graphAvailable = isImported(selected) && importedGraph
      && (await api("/api/kg/graphs")).some((item) => item.graph_filename === importedGraph);
    const hasImportStateMismatch = (item) => Boolean(
      item && importStatuses.includes(item.status) && !isImported(item)
    );
    const packageStatusLabel = (item) => {
      const status = typeof item === "string" ? item : item?.status;
      if (typeof item === "object" && hasImportStateMismatch(item)) return "待导入（状态不一致）";
      return ({
      generated: "待审核",
      reviewed: "已审核",
      imported: "已导入（待修正）",
      ready_for_test: "已导入（可测试）",
      published: "已发布",
      failed: "导入失败",
      }[status] || status);
    };
    const packageConfirmed = selected && (isImported(selected) || selected.status === "reviewed");
    context.pageEl.innerHTML = `
      <div class="pipeline">
        <div class="step done"><strong>1 审核预检</strong><span>查看自动检查与问题明细</span></div>
        <div class="step ${packageConfirmed ? "done" : ""}"><strong>2 确认知识包</strong><span>核对目标、模板和候选内容</span></div>
        <div class="step ${isImported(selected) ? "done" : "pending"}"><strong>3 导入图谱与草稿规则</strong><span>一次性入库，不自动启用</span></div>
        <div class="step pending"><strong>4 诊疗依据及规则审核</strong><span>人工审核后逐条启用</span></div>
      </div>
      ${panel("指南知识包", table(["知识包 / 指南", "目标证候/诊断", "候选内容", "预检", "状态", "更新时间", "操作"], state.guidePackages.map((item) => {
        const check = item.check_summary || {};
        return `<tr class="package-row ${state.guidePackageId === item.package_id ? "selected" : ""}" data-package-row="${esc(item.package_id)}"><td><strong>${esc(item.package_id)}</strong><div class="muted">${esc(item.doc_title)}</div><div>${badge(normalizeDomainClient(item.domain))}</div></td><td class="mono">${esc(item.target_disease_code)}</td><td>${item.entity_count} 实体${item.syndrome_count ? `（证候 ${item.syndrome_count}）` : ""}<br>${item.relation_count} 关系 / ${item.rule_count} 规则</td><td>${check.passed || 0} 通过 / ${check.warning || 0} 提醒 / ${check.failed || 0} 失败</td><td><span class="badge ${esc(item.status)}">${esc(packageStatusLabel(item))}</span></td><td class="nowrap">${esc(formatTime(item.updated_at))}</td><td><div class="actions"><button class="btn sm ${state.guidePackageId === item.package_id ? "primary" : ""}" data-package-detail="${esc(item.package_id)}">${state.guidePackageId === item.package_id ? "正在审核 ✓" : "查看 / 审核"}</button><button class="btn sm danger" data-package-delete="${esc(item.package_id)}" title="删除知识包文件；已导入的图谱与规则不受影响">删除</button></div></td></tr>`;
      })), '<button id="refreshPackages" class="btn primary">刷新列表</button>', "预检后导入图谱及待审诊疗依据；在审核台通过依据审核后，才能生成规则草稿")}
      ${selected ? `
        <div class="result-banner ${isImported(selected) ? "ok" : selected.status === "failed" ? "error" : "warning"}">
          <strong>${esc(selected.doc_title)}</strong> / ${esc(selected.package_id)} 状态：${esc(packageStatusLabel(selected))} ${badge(normalizeDomainClient(selected.domain))}
          <div class="muted">目标 ${esc(selected.target_anchor_type || "疾病")} ${esc(selected.target_disease_code)}；模板 ${esc(selected.template_id || "-")}；目标图谱 ${esc(selected.graph_filename || "stemi_graph.json")}。${normalizeDomainClient(selected.domain) === "tcm" ? "中医知识包不检查医院检验标准，重点检查证候构成、方剂组成和配伍禁忌。" : "图谱只保存抽象证据语义，医院阈值仍在标准管理中维护。"}</div>
        </div>
        ${normalizeDomainClient(selected.domain) === "tcm" ? panel("目标图谱配置", `
          <div class="inline-controls">
            <div class="field"><label>模式</label><select id="packageGraphMode">
              <option value="new" ${(!selected.graph_target?.mode || selected.graph_target?.mode === "new") ? "selected" : ""}>新建</option>
              <option value="existing" ${selected.graph_target?.mode === "existing" ? "selected" : ""}>追加既有</option>
            </select></div>
            <div class="field ${selected.graph_target?.mode === "existing" ? "" : "hidden"}" id="packageGraphExistingField">
              <label>既有图谱</label><select id="packageGraphFilename"><option value="">加载中</option></select>
            </div>
            <div class="field ${(!selected.graph_target?.mode || selected.graph_target?.mode === "new") ? "" : "hidden"}" id="packageGraphNewField">
              <label>新图谱文件名</label><input id="packageGraphNewName" value="${selected.graph_target?.mode !== "existing" ? esc(selected.graph_filename || "") : ""}" placeholder="留空自动生成">
            </div>
            <button id="saveGraphTarget" class="btn sm">保存目标图谱</button>
          </div>
        `, "", "导入前可自由变更；已导入的知识包变更目标后，需重新导入才会写入新图谱，原图谱内容不变") : ""}
        ${hasImportStateMismatch(selected) ? `
          <div class="result-banner warning"><strong>知识包尚未真正入库</strong><div>当前流程状态显示为已导入，但没有任何导入记录。请使用下方“导入图谱和草稿规则”完成入库；导入后 ${(selected.suggested_rules || []).length} 条候选规则会以 draft 状态出现。</div></div>
        ` : ""}
        ${isImported(selected) ? `
          <div class="result-banner ok"><strong>该知识包已导入</strong><div>${graphAvailable ? `已写入 ${esc(importedGraph)}。请在审核工作台核对实体、关系和诊疗依据。` : "当前没有可打开的已导入图谱。"}</div><div class="actions">${graphAvailable ? '<button id="reviewPackageGraph" class="btn primary">在审核工作台打开图谱</button>' : ""}<button id="genTestCase" class="btn">生成测试病历</button><span class="muted" id="genTestCaseHint">${(selected.import_result?.test_case?.case?.name) ? `已自动生成：${esc(selected.import_result.test_case.case.name)}` : (selected.import_result?.test_case?.error ? `自动生成失败：${esc(selected.import_result.test_case.error)}` : "")}</span></div></div>
          <details class="debug-panel"><summary>高级：重新导入</summary><div class="actions"><button id="reimportPackage" class="btn danger">重新导入图谱和草稿规则</button></div></details>
        ` : `
          ${panel("下一步", `
            <div class="inline-controls">
              ${selected.status === "generated"
                ? '<button id="approvePackage" class="btn primary">确认审核通过</button><span class="muted">请先核对下方自动预检与候选内容；确认后才能进入导入。</span>'
                : '<button id="importSelectedPackage" class="btn primary">导入图谱和草稿规则</button><span class="muted">图谱将更新，规则保存为草稿，不会自动启用。</span>'}
              <div class="field"><label>导入模式</label><select id="packageImportMode">
                <option value="draft">全部导入为草稿</option>
                <option value="approved_only">仅导入已通过项</option>
              </select></div>
            </div>
          `, "", "知识包只在审核通过后入库一次；规则启用请到规则管理操作")}
        `}
        <details class="debug-panel"><summary>高级：手动修改流程状态</summary>
          <div class="inline-controls">
            <div class="field"><label>流程状态</label><select id="packageStatus">${!(["generated", "reviewed", "failed", ...(isImported(selected) ? importStatuses : [])]).includes(selected.status) ? `<option value="${esc(selected.status)}" selected disabled>${esc(packageStatusLabel(selected))}</option>` : ""}${["generated", "reviewed", "failed", ...(isImported(selected) ? importStatuses : [])].map((s) => `<option value="${s}" ${selected.status === s ? "selected" : ""}>${packageStatusLabel(s)}</option>`).join("")}</select></div>
            <button id="savePackageStatus" class="btn" ${(["generated", "reviewed", "failed", ...(isImported(selected) ? importStatuses : [])]).includes(selected.status) ? "" : "disabled"}>保存状态</button>
          </div>
        </details>
        ${panel("自动预检", table(["检查项", "结论", "问题明细"], (selected.checks || []).map((item) => `<tr><td><strong>${esc(item.title)}</strong><div class="mono muted">${esc(item.code)}</div></td><td>${checkBadge(item.status)}</td><td>${item.issues?.length ? `<ul class="issue-list">${item.issues.map((issue) => `<li>${esc(issue)}</li>`).join("")}</ul>` : '<span class="muted">未发现问题</span>'}</td></tr>`)))}
        ${panel("候选内容", table(["类别", "数量", "摘要"], [
          ...(normalizeDomainClient(selected.domain) === "tcm" ? [
            ["中医疾病", (selected.entities || []).filter((item) => item.entity_type === "disease").length, (selected.entities || []).filter((item) => item.entity_type === "disease").map((item) => `${item.name} (${item.code})${item.candidate_status === "pending" ? " · 待登记" : ""}`).join("；") || "-"],
            ["证候", (selected.entities || []).filter((item) => item.entity_type === "syndrome").length, (selected.entities || []).filter((item) => item.entity_type === "syndrome").map((item) => `${item.name} (${item.code})`).join("；") || "-"],
            ["症状 / 舌象 / 脉象 / 体征", (selected.entities || []).filter((item) => ["symptom", "tongue", "pulse", "sign"].includes(item.entity_type)).length, (selected.entities || []).filter((item) => ["symptom", "tongue", "pulse", "sign"].includes(item.entity_type)).map((item) => `${typeName[item.entity_type]}:${item.name}`).join("；") || "-"],
            ["治法 / 方剂 / 中药", (selected.entities || []).filter((item) => ["treatment_method", "formula", "herb"].includes(item.entity_type)).length, (selected.entities || []).filter((item) => ["treatment_method", "formula", "herb"].includes(item.entity_type)).map((item) => `${typeName[item.entity_type]}:${item.name}`).join("；") || "-"],
          ] : [
            ["疾病", (selected.entities || []).filter((item) => item.entity_type === "disease").length, (selected.entities || []).filter((item) => item.entity_type === "disease").map((item) => `${item.name} (${item.code})`).join("；") || "-"],
            ["检验 / 检查 / 发现 / 症状", (selected.entities || []).filter((item) => ["lab", "exam", "exam_finding", "symptom", "diagnostic_evidence"].includes(item.entity_type)).length, (selected.entities || []).filter((item) => ["lab", "exam", "exam_finding", "symptom", "diagnostic_evidence"].includes(item.entity_type)).map((item) => `${typeName[item.entity_type]}:${item.name} (${item.code})`).join("；") || "-"],
          ]),
          ["候选关系", (selected.suggested_relations || []).length, (selected.suggested_relations || []).map((item) => `${item.source_code} → ${item.relation_code} → ${item.target_code || item.target_concept_code}`).join("；") || "导入时按同片段结构兜底生成"],
          ["候选规则", (selected.suggested_rules || []).length, (selected.suggested_rules || []).map((item) => `${item.rule_id} → ${clinicalIntentLabel(item.clinical_intent, item.rule_type)} → ${item.disease_code}`).join("；") || "-"],
        ].map((row) => `<tr><td>${esc(row[0])}</td><td>${row[1]}</td><td><div class="quote">${esc(row[2])}</div></td></tr>`)))}
        ${packageItems ? panel("包内预审", `
          <div class="review-toolbar">
            <div class="field"><label>审核人</label><input id="packageReviewer" value="${esc(localStorage.getItem("cdssReviewer") || "")}" placeholder="姓名"></div>
            <div class="field"><label>筛选</label><select id="packageItemStatus">
              <option value="">全部</option>
              <option value="draft">待预审</option>
              <option value="approved">预审通过</option>
              <option value="rejected">预审拒绝</option>
            </select></div>
            <input id="packageItemSearch" type="search" placeholder="搜索名称 / 编码 / 条目 ID…">
            <button id="packageBatchApprove" class="btn sm primary">批量通过当前筛选</button>
            <span class="muted">通过 ${packageItems.summary.approved} / 待审 ${packageItems.summary.draft} / 拒绝 ${packageItems.summary.rejected}；表格最多展示前 200 条。</span>
          </div>
          <div id="packageItemTable"></div>
        `, "", "只有预审通过的条目才会在「仅导入已通过项」模式下入库；未预审条目视为草稿") : ""}
        ${selected.import_result ? (() => {
          const imported = selected.import_result;
          const graph = imported.graph || {};
          const rules = imported.rules || {};
          const sync = rules.sync_check || {};
          const inconsistent = (sync.rules || []).filter((item) => item.semantic_status !== "consistent");
          return panel("导入结果", table(["范围", "结果", "说明"], [
            ["图谱", imported.graph ? "已入库" : "失败", `${esc(graph.graph_filename || selected.graph_filename || "-")}：${graph.diseases_added || 0} 疾病 / ${graph.syndromes_added || 0} 证候 / ${graph.evidences_added || 0} 证据 / ${graph.links_added || 0} 关联 / ${graph.nodes_added || 0} 语义节点 / ${graph.relations_added || 0} 语义关系 / ${graph.rule_semantics_added || 0} 规则补链`],
            ["规则", rules.errors?.length ? "部分失败" : "草稿已入库", `${rules.imported || 0} 新增 / ${rules.replaced || 0} 更新 / ${rules.errors?.length || 0} 失败；未自动启用`],
            ["图谱同步", sync.inconsistent_count ? `${sync.inconsistent_count} 条待修正` : "一致", `${sync.consistent_count || 0} / ${sync.total || 0} 条草稿规则可解析到图谱诊断链路`],
          ].map((row) => `<tr><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td>${esc(row[2])}</td></tr>`)) + (inconsistent.length ? `<div class="section-title">待修正规则</div>${table(["规则", "状态", "图谱问题"], inconsistent.slice(0, 10).map((item) => `<tr><td class="mono">${esc(item.rule_id)}</td><td>${badge("draft")}</td><td><ul class="issue-list">${item.issues.map((issue) => `<li>${esc(issue)}</li>`).join("")}</ul></td></tr>`))}` : "") + `<details class="debug-panel"><summary>原始导入 JSON</summary><pre class="mono">${esc(JSON.stringify(imported, null, 2))}</pre></details>`);
        })() : ""}
      ` : '<div class="empty">暂无选中知识包；请先在指南导入页上传并生成。</div>'}
    `;
    const renderPackageItemTable = () => {
      const mount = $("#packageItemTable");
      if (!mount || !packageItems) return;
      const status = $("#packageItemStatus")?.value || "";
      const query = ($("#packageItemSearch")?.value || "").trim().toLowerCase();
      const items = (packageItems.items || []).filter((item) => {
        if (status && item.status !== status) return false;
        return !query || `${item.name || ""} ${item.code || ""} ${item.item_id}`.toLowerCase().includes(query);
      }).slice(0, 200);
      mount.innerHTML = table(["", "类型", "条目", "状态", "操作"], items.map((item) => `
        <tr>
          <td><input type="checkbox" data-package-select="${esc(item.item_id)}"></td>
          <td>${esc(item.item_type)}${item.entity_type ? ` / ${esc(item.entity_type)}` : ""}${item.item_type === "rule" ? ` / ${esc(clinicalIntentLabel(item.clinical_intent, item.rule_type))}` : ""}</td>
          <td><strong>${esc(item.name || item.rule_id || item.item_id)}</strong><div class="mono muted">${esc(item.code || item.item_id)}</div></td>
          <td>${reviewBadge(item.status)}</td>
          <td><div class="actions">
            <button class="btn sm primary" data-package-item="${esc(item.item_id)}" data-package-action="approve">通过</button>
            <button class="btn sm danger" data-package-item="${esc(item.item_id)}" data-package-action="reject">拒绝</button>
            <button class="btn sm" data-package-item="${esc(item.item_id)}" data-package-action="restore">恢复</button>
          </div></td>
        </tr>`));
      mount.querySelectorAll("[data-package-item]").forEach((button) => button.onclick = async () => {
        try {
          await api(`/api/guide-packages/${selected.package_id}/items/review`, { json: {
            items: [button.dataset.packageItem],
            action: button.dataset.packageAction,
            reviewer: ($("#packageReviewer")?.value || "").trim() || "未署名",
          }});
          localStorage.setItem("cdssReviewer", ($("#packageReviewer")?.value || "").trim());
          toast("预审状态已更新");
          renderGuidePackages();
        } catch (error) { toast(error.message, true); }
      });
    };
    renderPackageItemTable();
    $("#packageItemStatus")?.addEventListener("change", renderPackageItemTable);
    $("#packageItemSearch")?.addEventListener("input", renderPackageItemTable);
    $("#packageReviewer")?.addEventListener("change", (event) => {
      localStorage.setItem("cdssReviewer", event.target.value.trim());
    });
    $("#packageBatchApprove")?.addEventListener("click", async () => {
      const status = $("#packageItemStatus")?.value || "";
      const query = ($("#packageItemSearch")?.value || "").trim().toLowerCase();
      const ids = (packageItems.items || []).filter((item) => {
        if (status && item.status !== status) return false;
        return !query || `${item.name || ""} ${item.code || ""} ${item.item_id}`.toLowerCase().includes(query);
      }).map((item) => item.item_id);
      if (!ids.length) { toast("没有可预审的条目", true); return; }
      if (!confirm(`将通过当前筛选的 ${ids.length} 条条目？`)) return;
      try {
        await api(`/api/guide-packages/${selected.package_id}/items/review`, { json: {
          items: ids,
          action: "approve",
          reviewer: ($("#packageReviewer")?.value || "").trim() || "未署名",
        }});
        toast(`已通过 ${ids.length} 条`);
        renderGuidePackages();
      } catch (error) { toast(error.message, true); }
    });
    $("#refreshPackages").onclick = renderGuidePackages;
    context.pageEl.querySelectorAll("[data-package-detail]").forEach((button) => button.onclick = () => {
      state.guidePackageId = button.dataset.packageDetail;
      renderGuidePackages();
      // 重渲染后把选中的知识包行滚入视野，明确联动到正在审核的包。
      requestAnimationFrame(() => {
        context.pageEl.querySelector(`[data-package-row="${CSS.escape(state.guidePackageId)}"]`)
          ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    });
    context.pageEl.querySelectorAll("[data-package-delete]").forEach((button) => button.onclick = async () => {
      const packageId = button.dataset.packageDelete;
      const item = state.guidePackages.find((entry) => entry.package_id === packageId);
      const imported = Boolean(item?.imported) || Boolean(item?.import_result?.success);
      const message = imported
        ? `「${item?.doc_title || packageId}」已导入图谱${item?.graph_filename ? `（${item.graph_filename}）` : ""}。\n\n删除只会移除知识包文件本身，已导入的图谱、规则和诊疗依据不受影响，但导入前的候选记录将无法找回。\n\n确认删除？`
        : `确认删除知识包「${item?.doc_title || packageId}」？\n\n删除后不可恢复。`;
      if (!confirm(message)) return;
      button.disabled = true;
      try {
        await api(`/api/guide-packages/${encodeURIComponent(packageId)}?confirm=true`, { method: "DELETE" });
        toast("知识包已删除");
        if (state.guidePackageId === packageId) state.guidePackageId = "";
        renderGuidePackages();
      } catch (error) {
        button.disabled = false;
        toast(error.message, true);
      }
    });
    if (!selected) return;
    const renderPackageGraphFields = () => {
      const mode = $("#packageGraphMode")?.value || "new";
      $("#packageGraphNewField")?.classList.toggle("hidden", mode !== "new");
      $("#packageGraphExistingField")?.classList.toggle("hidden", mode !== "existing");
    };
    const loadPackageGraphs = async () => {
      const selector = $("#packageGraphFilename");
      if (!selector) return;
      selector.innerHTML = '<option value="">加载中</option>';
      try {
        const graphs = availableTcmTargetGraphs(await api("/api/kg/graphs?domain=tcm"));
        state.targetGraphs = graphs;
        if (!graphs.length) {
          selector.innerHTML = '<option value="">暂无可用中医图谱</option>';
          return;
        }
        const current = selected.graph_target?.mode === "existing" ? selected.graph_filename : "";
        selector.innerHTML = graphs.map((item) => `<option value="${esc(item.graph_filename)}" ${item.graph_filename === current ? "selected" : ""}>${esc(item.graph_filename)}（证候 ${item.syndromes || 0}）</option>`).join("");
      } catch (error) {
        selector.innerHTML = '<option value="">加载失败</option>';
        toast(error.message, true);
      }
    };
    $("#packageGraphMode")?.addEventListener("change", () => {
      renderPackageGraphFields();
      if ($("#packageGraphMode").value === "existing") loadPackageGraphs();
    });
    $("#saveGraphTarget")?.addEventListener("click", async () => {
      const mode = $("#packageGraphMode")?.value || "new";
      const filename = mode === "existing"
        ? ($("#packageGraphFilename")?.value || "").trim()
        : ($("#packageGraphNewName")?.value || "").trim();
      if (mode === "existing" && !filename) { toast("请选择要追加的中医图谱", true); return; }
      const imported = Boolean(selected.import_result?.success);
      const changed = mode !== (selected.graph_target?.mode || "new") || (Boolean(filename) && filename !== selected.graph_filename);
      let reimportConfirmed = false;
      if (imported && changed) {
        const message = `该知识包已导入。确认将目标图谱改为「${filename || "自动生成"}」？保存后还需重新导入，才会写入新图谱。`;
        if (!confirm(message)) return;
        reimportConfirmed = true;
      }
      try {
        await api(`/api/guide-packages/${selected.package_id}`, {
          method: "PUT",
          json: { graph_target: { mode, filename }, reimport_confirmed: reimportConfirmed },
        });
        toast(reimportConfirmed ? "目标图谱已变更；请重新导入以写入新图谱" : "目标图谱已保存");
        renderGuidePackages();
      } catch (error) { toast(error.message, true); }
    });
    renderPackageGraphFields();
    if ($("#packageGraphMode")?.value === "existing") loadPackageGraphs();
    $("#savePackageStatus")?.addEventListener("click", async () => {
      await api(`/api/guide-packages/${selected.package_id}`, { method: "PUT", json: { status: $("#packageStatus").value } });
      toast("知识包状态已保存");
      renderGuidePackages();
    });
    $("#approvePackage")?.addEventListener("click", async () => {
      await api(`/api/guide-packages/${selected.package_id}`, { method: "PUT", json: { status: "reviewed" } });
      toast("已确认审核通过，可以导入图谱和草稿规则");
      renderGuidePackages();
    });
    $("#importSelectedPackage")?.addEventListener("click", () => importGuidePackage(selected.package_id));
    $("#reimportPackage")?.addEventListener("click", () => importGuidePackage(selected.package_id, true));
    $("#reviewPackageGraph")?.addEventListener("click", () => {
      state.reviewGraphOptions = null;
      state.reviewTab = "bydisease";
      state.reviewFilters.graph = importedGraph;
      state.byDisease = { subject: "", search: "", composing: false, targetCode: selected.target_disease_code };
      navigate("review", { reload: true });
    });
    $("#genTestCase")?.addEventListener("click", async () => {
      try {
        const result = await api(`/api/guide-packages/${selected.package_id}/generate-test-case`, { json: {} });
        toast(`测试病历已生成：${result.case.name}；请到「病历测试」页选择该病例（规则启用后即可看到疑似诊断）`);
        renderGuidePackages();
      } catch (error) { toast(error.message, true); }
    });
  }

  async function renderReviewCenter() {
    // 节点/关系详情的属性表依赖模板契约渲染中文名，直接进入审核台时也需加载模板数据。
    await loadExtractionSettings();
    const tab = state.reviewTab === "stale" ? "graph" : (state.reviewTab || "bydisease");
    if (tab === "revisions") { await renderPendingRevisions(); return; }
    if (tab === "standards") { await renderStandardReview(); return; }
    if (tab === "bases") { await renderClinicalBases(); return; }
    if (tab === "bydisease") { await renderByDisease(); return; }
    const reviewer = localStorage.getItem("cdssReviewer") || "";
    const query = (state.reviewQuery || "").trim();
    const filters = state.reviewFilters || { graph: "", sourceDoc: "", nodeType: "", relationCode: "", itemType: "", clinicalIntent: "" };
    if (state.reviewGraphOptions === null) state.reviewGraphOptions = await api("/api/kg/graphs");
    if (filters.graph && !state.reviewGraphOptions.some((graph) => graph.graph_filename === filters.graph)) filters.graph = "";
    const queueItemType = reviewQueueItemType(tab, filters);
    const showClinicalIntentFilter = ["rules", "blocked"].includes(tab)
      || (tab === "active" && (!filters.itemType || filters.itemType === "rule"));
    const filterParams = [
      filters.graph ? `&graph_filename=${encodeURIComponent(filters.graph)}` : "",
      filters.sourceDoc ? `&source_doc=${encodeURIComponent(filters.sourceDoc)}` : "",
      filters.nodeType ? `&node_type=${encodeURIComponent(filters.nodeType)}` : "",
      filters.relationCode ? `&relation_code=${encodeURIComponent(filters.relationCode)}` : "",
      showClinicalIntentFilter && filters.clinicalIntent ? `&clinical_intent=${encodeURIComponent(filters.clinicalIntent)}` : "",
    ].join("");
    const queueUrl = `/api/review/queue?limit=300${queueItemType ? `&item_type=${queueItemType}` : ""}${filterParams}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
    const [queue, audit] = await Promise.all([
      api(queueUrl),
      tab === "audit" ? api("/api/review/audit?limit=300") : Promise.resolve({ items: [] }),
      state.reviewDocOptions === null
        ? api("/api/pdf/documents").then((items) => { state.reviewDocOptions = items; }).catch(() => { state.reviewDocOptions = []; })
        : Promise.resolve(),
    ]);
    const dupesData = tab === "dupes" && filters.graph
      ? await api(`/api/kg/duplicates?graph_filename=${encodeURIComponent(filters.graph)}`).catch(() => ({ groups: [] }))
      : { groups: [] };
    const allItems = queue.items || [];
    if (!filters.nodeType) {
      const types = new Set();
      allItems.forEach((item) => {
        if (item.item_type === "graph_relation") {
          if (item.source_node_type) types.add(item.source_node_type);
          if (item.target_node_type) types.add(item.target_node_type);
        } else if (item.item_type === "graph_node" && item.node_type) {
          types.add(item.node_type);
        }
      });
      state.reviewNodeTypeOptions = [...types].sort();
    }
    if (!filters.relationCode) {
      const counts = new Map();
      allItems.filter((item) => item.item_type === "graph_relation").forEach((item) => {
        const code = item.relation_code || "";
        if (!code) return;
        const entry = counts.get(code) || { value: code, label: RELATION_LABELS[code] || item.name || code, count: 0 };
        entry.count += 1;
        counts.set(code, entry);
      });
      state.reviewRelationCodeOptions = [...counts.values()].sort((a, b) => b.count - a.count);
    }
    const items = allItems.filter((item) => {
      if (tab === "graph") return item.item_type === "graph_node" && ["draft", "stale"].includes(item.status);
      if (tab === "relations") return item.item_type === "graph_relation" && ["draft", "stale"].includes(item.status);
      if (tab === "rules") return item.item_type === "rule" && ["draft", "testing"].includes(item.status);
      if (tab === "blocked") return item.item_type === "rule" && item.status === "blocked";
      if (tab === "stale") return item.status === "stale";
      if (tab === "active") return item.status === "active" && ["graph_node", "graph_relation", "rule"].includes(item.item_type);
      if (tab === "orphan") return Boolean(item.orphaned_from && item.orphaned_from.length);
      return false;
    }).filter((item) => {
      if (tab === "relations" && state.reviewSuspectOnly && !(item.flags || []).length) return false;
      if (!query) return true;
      const haystack = `${reviewItemTitle(item)} ${item.code || ""} ${item.rule_id || ""} ${item.graph_filename || ""}`.toLowerCase();
      return haystack.includes(query.toLowerCase());
    });
    state.reviewItems = items;
    if (state.reviewSelectedKey && !items.some((item) => reviewItemKey(item) === state.reviewSelectedKey)) {
      state.reviewSelectedKey = "";
    }
    const relationPending = Number(queue.summary?.graph_relations?.draft || 0)
      + Number(queue.summary?.graph_relations?.stale || 0);
    const dupesBadge = (tab === "dupes" && dupesData.groups?.length) ? ` ${dupesData.groups.length}` : "";
    const tabHtml = REVIEW_TABS.map(([key, label]) => `<button class="review-tab ${tab === key ? "active" : ""}" data-review-tab="${key}">${label}${key === "relations" && relationPending ? `（${relationPending}）` : ""}${key === "dupes" ? dupesBadge : ""}</button>`).join("");
    const trunc = queue.truncated || {};
    const truncParts = [];
    if (trunc.graph_nodes || trunc.graph_relations) truncParts.push("图谱条目");
    if (trunc.rules) truncParts.push("规则");
    if (trunc.packages) truncParts.push("知识包");
    const truncated = truncParts.length
      ? `<div class="muted trunc-note">${esc(truncParts.join("、"))}超出展示上限，请用搜索缩小范围。</div>`
      : "";

    if (tab === "audit") {
      const statusBadge = (value) => value ? reviewBadge(value) : '<span class="muted">-</span>';
      // 日志 entity_type 与队列 item_type 键不同（node/relation/rule/clinical_basis/graph_node）。
      const auditTypeLabel = { node: "实体", relation: "关系", rule: "规则", clinical_basis: "诊疗依据", graph_node: "实体" };
      // 列顺序：意见放中间（条目之后）；条目列可开关隐藏。
      const showSubject = state.auditShowSubject !== false;
      const auditHeaders = ["时间", "类型", ...(showSubject ? ["条目"] : []), "意见", "动作", "状态变化", "审核人"];
      const buildAuditItems = (withSubject) => (audit.items || []).map((row) => {
        const typeLabel = row.entity_label || auditTypeLabel[row.entity_type] || row.entity_type || "-";
        const subjectHtml = row.entity_name
          ? `<strong>${esc(row.entity_name)}</strong>${row.entity_code ? `<span class="mono muted"> ${esc(row.entity_code)}</span>` : ""}<div class="mono muted" style="font-size:11px">${esc(row.entity_id || "-")}</div>`
          : `<span class="mono">${esc(row.entity_id || "-")}</span>`;
        const cells = [
          `<td class="nowrap">${esc(formatTime(row.ts))}</td>`,
          `<td><span class="type-chip">${esc(typeLabel)}</span></td>`,
          ...(withSubject ? [`<td>${subjectHtml}</td>`] : []),
          `<td>${esc(row.note || "-")}</td>`,
          `<td>${esc(row.action || "-")}</td>`,
          `<td>${statusBadge(row.before_status)} → ${statusBadge(row.after_status)}</td>`,
          `<td>${esc(row.reviewer || "-")}</td>`,
        ];
        return {
          text: [typeLabel, row.entity_name, row.entity_code, row.entity_id, row.action, row.note, row.reviewer].filter(Boolean).join(" "),
          html: `<tr>${cells.join("")}</tr>`,
        };
      });
      context.pageEl.innerHTML = `<div class="review-tabs">${tabHtml}</div>${reviewCategoriesHtml()}
        ${pagedPanel({
          key: "reviewAudit",
          title: "审核记录",
          description: "全量审核动作的追加式日志；条目显示实体类型与名称（名称下为原始 ID），拒绝原因码记录在意见前缀 [原因码] 中",
          headers: auditHeaders,
          items: buildAuditItems(showSubject),
          actions: `<label class="muted"><input type="checkbox" id="auditShowSubject" ${showSubject ? "checked" : ""}> 显示条目</label>`,
        })}`;
      bindReviewTabs();
      bindPagedTable("reviewAudit");
      $("#auditShowSubject")?.addEventListener("change", (event) => {
        state.auditShowSubject = event.target.checked;
        const withSubject = Boolean(event.target.checked);
        pagedTableData.reviewAudit.headers = ["时间", "类型", ...(withSubject ? ["条目"] : []), "意见", "动作", "状态变化", "审核人"];
        pagedTableData.reviewAudit.items = buildAuditItems(withSubject);
        renderTableBody("reviewAudit");
      });
      return;
    }

    if (tab === "dupes") {
      const graphFilename = filters.graph;
      const groups = dupesData.groups || [];
      const dupeCards = !graphFilename
        ? '<div class="empty">请先在下方选择目的图谱</div>'
        : (groups.map((group, groupIndex) => `
          <div class="dupe-group">
            <div class="dupe-head">
              <span class="type-chip">${esc(typeName[group.node_type] || group.node_type)}</span>
              <strong>${esc(group.name)}</strong>
              <span class="muted">${group.nodes.length} 个同名节点</span>
            </div>
            <div class="dupe-nodes">${group.nodes.map((n) => `
              <label class="dupe-node">
                <input type="radio" name="dupe-group-${groupIndex}" value="${esc(n.node_id)}" ${n.node_id === group.recommended_survivor ? "checked" : ""}>
                <strong>${esc(n.name || group.name)}</strong><span class="type-chip">${esc(typeName[group.node_type] || group.node_type)}</span><span class="mono">${esc(n.code)}</span>
                ${n.is_standard_code ? '<span class="badge active">标准码</span>' : '<span class="badge">候选码</span>'}
                ${reviewBadge(n.review_status)}
                <span class="muted">关系 ${n.relation_count} · 引用 ${n.source_ref_count}</span>
              </label>`).join("")}</div>
            <div class="actions"><button class="btn sm primary" data-dupe-merge>合并为一</button></div>
          </div>`).join("") || '<div class="empty">未检测到同类型同名的重复实体</div>');
      context.pageEl.innerHTML = `<div class="review-tabs">${tabHtml}</div>${reviewCategoriesHtml()}
        <div class="review-list" style="max-width:none">
          <div class="review-toolbar compact review-filterbar">
            <select id="reviewFilterGraph" title="按目的图谱筛选">
              <option value="">请选择图谱</option>
              ${(state.reviewGraphOptions || []).map((g) => `<option value="${esc(g.graph_filename)}" ${filters.graph === g.graph_filename ? "selected" : ""}>${esc(g.graph_filename)}</option>`).join("")}
            </select>
            <span class="muted">这里检查实体重复：同一图谱内、同类型、同中文名称的多个实体；不是关系重复。同名不一定同义，请核对后合并。默认勾选推荐保留节点（标准码优先），「合并为一」吸收其余节点并自动改写规则引用（合并前自动备份）。</span>
          </div>
          ${dupeCards}
        </div>`;
      bindReviewTabs();
      $("#reviewFilterGraph")?.addEventListener("change", (event) => {
        state.reviewFilters.graph = event.target.value;
        renderReviewCenter();
      });
      bindDupeMerge(graphFilename);
      return;
    }

    const dependencyCount = (item) => item.dependent_rule_count ?? item.dependency_summary?.total ?? "-";
    const rows = items.map((item) => {
      const key = reviewItemKey(item);
      const subParts = item.item_type === "rule"
        ? [item.rule_id, clinicalIntentLabel(item.clinical_intent, item.rule_type), item.graph_filename || ""]
        : item.item_type === "graph_relation"
          ? [item.relation_code, item.graph_filename || ""]
          : [item.code || item.node_id, typeName[item.node_type] || item.node_type || "", item.graph_filename || ""];
      const issues = item.item_type === "rule" ? (item.issues || []) : [];
      return `<tr class="review-row ${key === state.reviewSelectedKey ? "selected" : ""}" data-review-key="${esc(key)}">
        <td class="col-check"><input type="checkbox" data-review-select="${esc(key)}"></td>
        <td class="review-item-cell">
          <div class="review-item-title"><span class="type-chip">${esc(REVIEW_TYPE_LABELS[item.item_type] || item.item_type)}</span>
            ${item.item_type === "graph_relation" ? relationSemHtml(item) : `<strong>${esc(reviewItemTitle(item))}</strong>`}
          </div>
          <div class="review-item-sub mono">${esc(subParts.filter(Boolean).join(" · "))}</div>
          ${item.flags?.length ? `<div class="flag-line">${flagChipsHtml(item)}</div>` : ""}
          ${item.orphaned_from?.length ? `<div class="muted">孤儿来源：${esc(item.orphaned_from.join("、"))}</div>` : ""}
          ${issues.length ? `<div class="issue-inline" title="${esc(issues.join("\n"))}">${esc(issues[0])}</div>` : ""}
        </td>
        <td>${reviewBadge(item.status)}</td>
        <td class="nowrap">${esc(String(dependencyCount(item)))}</td>
        ${generationCellHtml(item)}
        <td class="nowrap muted">${esc(shortTime(item.updated_at))}</td>
      </tr>`;
    });
    context.pageEl.innerHTML = `
      <div class="review-tabs">${tabHtml}</div>${reviewCategoriesHtml()}
      ${reviewProgressHtml(queue.summary)}
      ${truncated}
      ${tab === "relations" ? relationMatrixHtml(items) : ""}
      <div class="review-layout">
        <div class="review-list">
          <div class="review-toolbar compact">
            <input id="reviewCenterReviewer" value="${esc(reviewer)}" placeholder="审核人（可署名）" title="审核人署名，写入审计记录">
            <input id="reviewSearch" type="search" value="${esc(state.reviewQuery || "")}" placeholder="搜索名称 / 编码 / 规则 ID…">
          </div>
          <div class="review-toolbar compact review-filterbar">
            <select id="reviewFilterGraph" title="按目的图谱筛选当前页签的条目">
              <option value="">全部图谱</option>
              ${(state.reviewGraphOptions || []).map((g) => `<option value="${esc(g.graph_filename)}" ${filters.graph === g.graph_filename ? "selected" : ""}>${esc(g.graph_filename)}</option>`).join("")}
            </select>
            <select id="reviewFilterSourceDoc" title="按来源指南筛选：图谱条目按溯源、规则按 guideline_id">
              <option value="">全部指南</option>
              ${(state.reviewDocOptions || []).map((d) => `<option value="${esc(d.doc_id)}" ${filters.sourceDoc === d.doc_id ? "selected" : ""}>${esc(d.doc_title || d.doc_id)}</option>`).join("")}
            </select>
            ${tab === "active" ? `<select id="reviewFilterItemType" title="按已通过资产类型筛选">
              <option value="">全部资产类型</option>
              <option value="graph_node" ${filters.itemType === "graph_node" ? "selected" : ""}>实体节点</option>
              <option value="graph_relation" ${filters.itemType === "graph_relation" ? "selected" : ""}>图谱关系</option>
              <option value="rule" ${filters.itemType === "rule" ? "selected" : ""}>规则</option>
            </select>` : ""}
            ${showClinicalIntentFilter ? `<select id="reviewFilterClinicalIntent" title="按规则临床用途筛选">
              <option value="">全部规则用途</option>
              ${CLINICAL_INTENT_OPTIONS.map(([value, label]) => `<option value="${esc(value)}" ${filters.clinicalIntent === value ? "selected" : ""}>${esc(label)}</option>`).join("")}
            </select>` : ""}
            <select id="reviewFilterNodeType" title="按实体类型筛选图谱条目（配合全选可批量审核同一类型）">
              <option value="">全部类型</option>
              ${state.reviewNodeTypeOptions.map((t) => `<option value="${esc(t)}" ${filters.nodeType === t ? "selected" : ""}>${esc(typeName[t] || t)}</option>`).join("")}
            </select>
            ${tab === "relations" ? `<select id="reviewFilterRelationCode" title="按关系语义类型筛选（配合全选可批量审核同一语义的关系）">
              <option value="">全部关系类型</option>
              ${(state.reviewRelationCodeOptions || []).map((option) => `<option value="${esc(option.value)}" ${filters.relationCode === option.value ? "selected" : ""}>${esc(option.label)}（${option.count}）</option>`).join("")}
            </select>` : ""}
            ${tab === "relations" ? `<label class="suspect-toggle" title="只显示系统预检标记了可疑项的关系">
              <input type="checkbox" id="reviewSuspectOnly" ${state.reviewSuspectOnly ? "checked" : ""}> 只看可疑（${allItems.filter((item) => item.item_type === "graph_relation" && ["draft", "stale"].includes(item.status) && (item.flags || []).length).length}）
            </label>` : ""}
            ${(filterParams || (tab === "active" && filters.itemType)) ? '<button class="btn sm" id="reviewFilterClear">清除筛选</button>' : ""}
          </div>
          <div class="review-bulkbar">
            <label class="nowrap"><input type="checkbox" id="reviewSelectAll"> 全选</label>
            <span class="muted" id="reviewSelectionCount">已选 0 条</span>
            <div class="actions">
              <button class="btn sm primary" data-review-bulk="approve">通过</button>
              <button class="btn sm danger" data-review-bulk="reject">拒绝</button>
              <button class="btn sm" data-review-bulk="retire">失效</button>
              <button class="btn sm" data-review-bulk="restore">恢复</button>
            </div>
            <span class="kbd-hint">J/K 切换 · X 勾选 · A 通过 · R 拒绝</span>
          </div>
          <div class="review-table-wrap"><table>
            <thead><tr><th class="col-check"></th><th>条目</th><th>状态</th><th>依赖</th><th>生成</th><th>更新</th></tr></thead>
            <tbody>${rows.join("") || '<tr><td colspan="6"><div class="empty">当前页签没有待办条目</div></td></tr>'}</tbody>
          </table></div>
        </div>
        <div class="review-detail" id="reviewDetail">
          <div class="empty">在左侧选择条目查看详情<br><span class="muted">类型、属性、依赖规则与审核记录会在这里展示</span></div>
        </div>
      </div>`;

    const reviewerInput = $("#reviewCenterReviewer");
    if (reviewerInput) {
      reviewerInput.onchange = (event) => localStorage.setItem("cdssReviewer", event.target.value.trim());
    }
    let reviewSearchTimer = null;
    const searchInput = $("#reviewSearch");
    if (searchInput) {
      searchInput.oninput = (event) => {
        clearTimeout(reviewSearchTimer);
        reviewSearchTimer = setTimeout(() => {
          state.reviewQuery = event.target.value;
          renderReviewCenter();
        }, 250);
      };
    }
    const bindReviewFilter = (id, key) => {
      $(id)?.addEventListener("change", (event) => {
        state.reviewFilters[key] = event.target.value;
        renderReviewCenter();
      });
    };
    bindReviewFilter("#reviewFilterGraph", "graph");
    bindReviewFilter("#reviewFilterSourceDoc", "sourceDoc");
    $("#reviewFilterItemType")?.addEventListener("change", (event) => {
      state.reviewFilters.itemType = event.target.value;
      if (event.target.value && event.target.value !== "rule") state.reviewFilters.clinicalIntent = "";
      renderReviewCenter();
    });
    bindReviewFilter("#reviewFilterClinicalIntent", "clinicalIntent");
    bindReviewFilter("#reviewFilterNodeType", "nodeType");
    bindReviewFilter("#reviewFilterRelationCode", "relationCode");
    $("#reviewFilterClear")?.addEventListener("click", () => {
      state.reviewFilters = { graph: "", sourceDoc: "", nodeType: "", relationCode: "", itemType: "", clinicalIntent: "" };
      renderReviewCenter();
    });
    $("#reviewSuspectOnly")?.addEventListener("change", (event) => {
      state.reviewSuspectOnly = event.target.checked;
      renderReviewCenter();
    });
    const selectionCount = () => {
      const count = context.pageEl.querySelectorAll("[data-review-select]:checked").length;
      const el = $("#reviewSelectionCount");
      if (el) el.textContent = `已选 ${count} 条`;
    };
    $("#reviewSelectAll")?.addEventListener("change", (event) => {
      context.pageEl.querySelectorAll("[data-review-select]").forEach((input) => { input.checked = event.target.checked; });
      selectionCount();
    });
    context.pageEl.querySelectorAll("[data-review-select]").forEach((input) => input.addEventListener("change", selectionCount));
    context.pageEl.onclick = (event) => {
      const actionButton = event.target.closest("[data-detail-action]");
      if (actionButton) {
        const item = state.reviewItems.find((entry) => reviewItemKey(entry) === state.reviewSelectedKey);
        if (!item) return;
        const action = actionButton.dataset.detailAction;
        if (action === "reject" || action === "retire") openReasonDialog(item, action);
        else quickReview(item, action);
        return;
      }
      if (event.target.closest("input[type=checkbox]")) return;
      const row = event.target.closest(".review-row");
      if (row) {
        const item = state.reviewItems.find((entry) => reviewItemKey(entry) === row.dataset.reviewKey);
        if (item) loadReviewDetail(item);
      }
    };
    context.pageEl.querySelectorAll("[data-review-bulk]").forEach((button) => button.onclick = () => bulkReview(button.dataset.reviewBulk));
    bindReviewTabs();
    const selected = items.find((item) => reviewItemKey(item) === state.reviewSelectedKey);
    if (selected) loadReviewDetail(selected);
  }

  // ==== 按疾病分组：知识卡片视图（单图谱）====
  async function renderRules() {
    await loadBase();
    const [graph, sync] = await Promise.all([api("/api/kg/graph"), api("/api/rules/sync-check")]);
    state.graph = graph; state.ruleSync = sync;
    const domainRules = state.ruleDomain
      ? state.rules.filter((rule) => normalizeDomainClient(rule.domain) === state.ruleDomain)
      : state.rules;
    const purposeRules = state.ruleClinicalIntent
      ? domainRules.filter((rule) => (rule.clinical_intent || defaultClinicalIntent(rule.rule_type)) === state.ruleClinicalIntent)
      : domainRules;
    const diseaseMap = new Map();
    purposeRules.forEach((rule) => {
      if (rule.disease_code) diseaseMap.set(rule.disease_code, rule.disease_name || rule.disease_code);
    });
    if (state.ruleDisease && !diseaseMap.has(state.ruleDisease)) state.ruleDisease = "";
    const visibleRules = state.ruleDisease
      ? purposeRules.filter((rule) => rule.disease_code === state.ruleDisease)
      : purposeRules;
    const syncStatus = `<span class="badge ${sync.inconsistent_count ? "danger" : "active"}" title="${esc(`一致 ${sync.consistent_count} 条；不一致 ${sync.inconsistent_count} 条`)}">图谱语义同步 ${sync.consistent_count}/${sync.total}</span>`;
    const domainFilter = `<select id="ruleDomainFilter">
      <option value="" ${state.ruleDomain === "" ? "selected" : ""}>全部领域</option>
      <option value="western" ${state.ruleDomain === "western" ? "selected" : ""}>西医</option>
      <option value="tcm" ${state.ruleDomain === "tcm" ? "selected" : ""}>中医</option>
    </select>`;
    const diseaseFilter = `<select id="ruleDiseaseFilter">
      <option value="">全部疾病 / 证候</option>
      ${[...diseaseMap.entries()].sort((a, b) => a[1].localeCompare(b[1], "zh-Hans-CN")).map(([code, name]) => `<option value="${esc(code)}" ${state.ruleDisease === code ? "selected" : ""}>${esc(name)}（${esc(code)}）</option>`).join("")}
    </select>`;
    const clinicalIntentFilter = `<select id="ruleClinicalIntentFilter">
      <option value="">全部规则用途</option>
      ${CLINICAL_INTENT_OPTIONS.map(([value, label]) => `<option value="${esc(value)}" ${state.ruleClinicalIntent === value ? "selected" : ""}>${esc(label)}</option>`).join("")}
    </select>`;
    const inconsistentIds = new Set(
      (state.ruleSync?.rules || []).filter((item) => item.semantic_status !== "consistent").map((item) => item.rule_id)
    );
    context.pageEl.innerHTML = panel("规则列表", table(["规则 / 结论", "目标证候/诊断", "条件逻辑", "关联概念", "图谱语义", "图谱依赖", "所属图谱", "优先级", "状态", "操作"], visibleRules.map((r) => {
      const disease = graph.diseases.find((d) => d.code === r.disease_code);
      const dependency = r.dependency_summary || {};
      const dependencyTone = dependency.blocked ? "danger" : (dependency.total && dependency.active === dependency.total ? "active" : "draft");
      const dependencyLabel = dependency.blocked
        ? `${dependency.total - dependency.active} 项未通过`
        : `${dependency.active || 0}/${dependency.total || 0} 已审核`;
      const dependencyCell = dependency.total
        ? `<button class="btn sm ${dependencyTone}" data-rule-deps="${esc(r.rule_id)}">${dependencyLabel}</button>`
        : (dependency.blocked ? '<span class="badge danger">图谱无效</span>' : '<span class="muted">无依赖</span>');
      const ruleAction = r.status === "active"
        ? { action: "retire", label: "停用" }
        : (r.status === "rejected" || r.status === "retired"
          ? { action: "restore", label: "恢复" }
          : { action: "approve", label: "启用" });
      const completeButton = inconsistentIds.has(r.rule_id)
        ? `<button class="btn sm" data-rule-complete="${esc(r.rule_id)}">补全条件</button>`
        : "";
      const approveDepsButton = dependency.blocked
        ? `<button class="btn sm primary" data-rule-approve-deps="${esc(r.rule_id)}">补审依赖</button>`
        : "";
      return `<tr><td><strong>${esc(r.name)}</strong><div class="mono muted">${esc(r.rule_id)} v${r.version}</div><div>${badge(r.rule_type || "diagnosis")} ${badge(clinicalIntentLabel(r.clinical_intent, r.rule_type))} ${badge(normalizeDomainClient(r.domain))}</div></td><td>${esc(disease ? disease.name_cn : r.disease_name || r.disease_code)}</td><td><div class="quote">${esc(conditionText(r.conditions))}</div></td><td>${ruleConceptChips(r)}</td><td>${ruleSyncBadge(r.rule_id)}</td><td>${dependencyCell}</td><td class="mono muted">${esc(r.graph_filename || "stemi_graph.json")}</td><td>${r.priority}</td><td>${reviewBadge(r.status)}</td><td><div class="actions">${completeButton}${approveDepsButton}<button class="btn sm" data-rule-edit="${esc(r.rule_id)}">编辑补充后再审核</button><button class="btn sm" data-rule-history="${esc(r.rule_id)}">历史</button><button class="btn sm" data-rule-status="${esc(r.rule_id)}" data-rule-action="${ruleAction.action}">${ruleAction.label}</button><button class="btn sm danger" data-rule-delete="${esc(r.rule_id)}">删除</button></div></td></tr>`;
    })), `<span class="nowrap">${domainFilter}${clinicalIntentFilter}${diseaseFilter}${syncStatus}<span id="engineChip" class="nowrap"></span><button id="ruleWizard" class="btn primary">规则向导</button><button id="completeConditions" class="btn">批量补全条件</button><button id="activateConsistent" class="btn">批量启用一致规则</button><button id="newRule" class="btn primary">新建规则</button></span>`);
    $("#newRule").onclick = () => openRuleEditor(null);
    $("#ruleWizard").onclick = () => openRuleWizard();
    renderEngineChip(context.pageEl.querySelector("#engineChip"));
    $("#activateConsistent").onclick = async () => {
      if (!confirm("将启用当前筛选范围内图谱语义一致且通过质量检查的草稿规则，确认继续？")) return;
      try {
        const result = await api("/api/rules/activate-consistent", { json: {
          domain: state.ruleDomain || undefined,
          rule_ids: state.ruleDisease ? visibleRules.map((rule) => rule.rule_id) : undefined,
          quality_only: true,
        } });
        toast(`已启用 ${result.activated} 条，跳过 ${result.skipped} 条`);
        renderRules();
      } catch (error) { toast(error.message, true); }
    };
    $("#completeConditions").onclick = async () => {
      const ids = visibleRules.filter((rule) => inconsistentIds.has(rule.rule_id)).map((rule) => rule.rule_id);
      if (!ids.length) { toast("当前筛选范围内没有图谱不一致的规则", true); return; }
      if (!confirm(`将按图谱证据为 ${ids.length} 条不一致规则自动补全概念条件（写入草稿条件，可再编辑）。确认继续？`)) return;
      try {
        const result = await api("/api/rules/complete-conditions", { json: {
          rule_ids: ids,
          reviewer: localStorage.getItem("cdssReviewer") || "未署名",
        }});
        toast(`补全 ${result.succeeded} 条，跳过 ${result.failed} 条`, result.failed > 0);
        renderRules();
      } catch (error) { toast(error.message, true); }
    };
    context.pageEl.querySelectorAll("[data-rule-complete]").forEach((button) => button.onclick = async () => {
      try {
        const result = await api(`/api/rules/${encodeURIComponent(button.dataset.ruleComplete)}/complete-conditions`, {
          json: { reviewer: localStorage.getItem("cdssReviewer") || "未署名" },
        });
        toast(`条件已按图谱补全（语义${result.semantic_status === "consistent" ? "已一致" : "仍不一致"}，依赖${result.dependency_status === "passed" ? "已通过" : "待审核"}）`, result.semantic_status !== "consistent");
        renderRules();
      } catch (error) { toast(error.message, true); }
    });
    $("#ruleDiseaseFilter").onchange = (event) => {
      state.ruleDisease = event.target.value;
      renderRules();
    };
    $("#ruleClinicalIntentFilter").onchange = (event) => {
      state.ruleClinicalIntent = event.target.value;
      state.ruleDisease = "";
      renderRules();
    };
    $("#ruleDomainFilter").onchange = (event) => {
      state.ruleDomain = event.target.value;
      state.ruleDisease = "";
      renderRules();
    };
    context.pageEl.querySelectorAll("[data-rule-edit]").forEach((b) => b.onclick = () => openRuleEditor(state.rules.find((r) => r.rule_id === b.dataset.ruleEdit), { reviewRevision: true }));
    context.pageEl.querySelectorAll("[data-rule-status]").forEach((b) => b.onclick = async () => {
      try {
        await api(`/api/rules/${encodeURIComponent(b.dataset.ruleStatus)}/review`, {
          json: {
            action: b.dataset.ruleAction,
            reviewer: localStorage.getItem("cdssReviewer") || "未署名",
          },
        });
        toast("状态已更新");
        markStale("dashboard", "review");
        reload();
      } catch (error) { toast(error.message, true); }
    });
    const approveRuleDependencies = async (ruleId) => {
      try {
        const result = await api(`/api/rules/${encodeURIComponent(ruleId)}/approve-dependencies`, {
          json: { reviewer: localStorage.getItem("cdssReviewer") || "未署名" },
        });
        const parts = [`节点 ${result.approved_nodes} 个`, `关系 ${result.approved_relations} 条`];
        if (result.skipped?.length) parts.push(`跳过 ${result.skipped.length}（曾拒绝/失效需人工）`);
        if (result.missing?.length) parts.push(`缺失 ${result.missing.length}（需先补概念）`);
        const blocked = result.rule_status === "blocked" || result.gate_error;
        toast(
          `依赖补审完成：${parts.join("，")}；规则状态：${REVIEW_LABELS[result.rule_status] || result.rule_status}`
          + (result.gate_error ? `；${String(result.gate_error).slice(0, 120)}` : ""),
          blocked || Boolean(result.missing?.length),
        );
        renderRules();
      } catch (error) { toast(error.message, true); }
    };
    context.pageEl.querySelectorAll("[data-rule-approve-deps]").forEach((button) => button.onclick = () => {
      if (!confirm("将自动通过该规则的全部待审依赖（先节点后关系；被拒绝/失效/缺失项会跳过并提示），并恢复被阻断的规则。确认继续？")) return;
      approveRuleDependencies(button.dataset.ruleApproveDeps);
    });
    context.pageEl.querySelectorAll("[data-rule-deps]").forEach((button) => {
      button.onclick = async () => {
        try {
          const result = await api(`/api/rules/${encodeURIComponent(button.dataset.ruleDeps)}/graph-dependencies`);
          const refs = result.references || [];
          const missingCount = refs.filter((ref) => ref.status === "missing").length;
          const manualCount = refs.filter((ref) => ["rejected", "retired"].includes(ref.status)).length;
          $("#editorBody").innerHTML = `
            <h3>图谱依赖 <span class="mono muted">${esc(result.rule_id)}</span></h3>
            <p>依赖状态：${result.dependency_status === "passed" ? reviewBadge("active") : reviewBadge("blocked")}</p>
            ${table(["类型", "条目", "状态"], refs.map((ref) => `<tr>
              <td>${ref.kind === "node" ? "节点" : "关系"}</td>
              <td class="mono">${esc(ref.node_id || `${ref.source_node_id} -${ref.relation_code}-> ${ref.target_node_id}`)}</td>
              <td>${reviewBadge(ref.status === "active" ? "active" : "draft")} <span class="muted">${esc(ref.status)}</span></td>
            </tr>`))}
            ${(result.issues || []).length ? `<div class="result-banner error"><strong>图谱语义问题</strong>${result.issues.map((issue) => `<div>${esc(issue)}</div>`).join("")}</div>` : ""}
            ${(result.review_issues || []).length ? `<div class="result-banner warning">${result.review_issues.map((issue) => `<div>${esc(issue)}</div>`).join("")}</div>` : ""}
            ${missingCount ? `<div class="result-banner error">有 ${missingCount} 个依赖在图谱中不存在，无法自动通过；请先补全概念或修正规则条件。</div>` : ""}
            ${manualCount ? `<div class="result-banner warning">有 ${manualCount} 个依赖曾被拒绝/失效，需要人工处理，一键补审会跳过它们。</div>` : ""}
            ${result.dependency_status !== "passed" && !missingCount ? `<div class="actions"><button class="btn sm primary" data-deps-approve="${esc(result.rule_id)}">一键通过待审依赖${result.status === "blocked" ? "并恢复启用" : ""}</button></div>` : ""}
          `;
          const dialog = $("#editorDialog");
          const save = $("#editorSave");
          save.hidden = true;
          dialog.onclose = () => { save.hidden = false; dialog.onclose = null; };
          $("#editorCancel").onclick = () => dialog.close();
          $("#editorBody").querySelector("[data-deps-approve]")?.addEventListener("click", async () => {
            dialog.close();
            await approveRuleDependencies(result.rule_id);
          });
          dialog.showModal();
        } catch (error) { toast(error.message, true); }
      };
    });
    context.pageEl.querySelectorAll("[data-rule-delete]").forEach((b) => b.onclick = async () => {
      if (!confirm("确认删除该规则？")) return;
      await api(`/api/rules/${b.dataset.ruleDelete}`, { method: "DELETE" }); toast("规则已删除"); markStale("dashboard", "review"); reload();
    });
    context.pageEl.querySelectorAll("[data-rule-history]").forEach((button) => {
      button.onclick = () => openRuleHistory(button.dataset.ruleHistory);
    });
  }

  // 条件树编辑器的字典（跨弹窗缓存一次）
  async function renderStandards() {
    await loadBase();
    const hospital = state.hospitalId || state.hospitals[0]?.hospital_id || "";
    state.hospitalId = hospital;
    const [rows, coverage] = hospital ? await Promise.all([api(`/api/standards/${encodeURIComponent(hospital)}`), api(`/api/standards/${encodeURIComponent(hospital)}/coverage`)]) : [[], { items: [] }];
    const hcmTemplates = await api("/api/standards/templates/hcm");
    state.standards = rows;
    const editing = state.standardEditIndex >= 0 ? rows[state.standardEditIndex] : null;
    const form = state.pendingStandard || editing || { item_type: "lab", interpretation_type: "auto", concept_code: "ELEVATED" };
    const exam = form.item_type === "exam";
    const mode = form.interpretation_type || (exam ? "presence" : "auto");
    const concept = state.vocab.find((item) => item.code === form.concept_code);
    const numeric = mode === "numeric" || (mode === "auto" && ["static_threshold", "uln_multiplier"].includes(concept?.evaluator_type));
    const concepts = state.vocab.filter((item) => item.is_active !== false && (exam
      ? ["finding_exists", "static_threshold", "qualitative"].includes(item.evaluator_type) || item.category === "severity"
      : item.category === "lab_concept"));
    if (form.concept_code && !concepts.some((item) => item.code === form.concept_code)) {
      concepts.unshift({ code: form.concept_code, name_cn: "当前概念（请核对字典）" });
    }
    const field = (key, fallback = "") => esc(form[key] ?? fallback);
    const statusLabels = { missing: "缺失", inactive: "待启用", incomplete: "参数不完整 / 已失效", limited: "适用范围有限", available: "存在可用配置", structured: "按输入形式判定", guideline: "指南明确条件" };
    const readiness = coverage.items || [];
    const examItems = new Map(Object.values(state.terms.exam).map((item) => [item.code, item]));
    const findingItems = new Map(Object.values(state.terms.exam_finding).map((item) => [item.code, item]));
    readiness.filter((item) => item.item_type === "exam").forEach((item) => {
      if (!examItems.has(item.exam_code)) examItems.set(item.exam_code, { code: item.exam_code, name: item.exam_code });
      if (!findingItems.has(item.finding_code)) findingItems.set(item.finding_code, { code: item.finding_code, name: item.finding_code });
    });
    const standardDescription = (row) => row.interpretation_type === "categorical" ? `满足值：${(row.accepted_values || []).join("、")}`
      : row.interpretation_type === "presence" ? "使用明确的存在 / 不存在结果"
      : row.uln_multiplier ? `参考上限 × ${row.uln_multiplier}` : row.threshold_value != null ? `${row.operator} ${row.threshold_value}${row.threshold_upper != null ? ` ～ ${row.threshold_upper}` : ""} ${row.threshold_unit || ""}` : "按概念执行器判定";
    context.pageEl.innerHTML = `
      ${panel("医院与判定范围", `<div class="inline-controls"><div class="field"><label>当前医院</label><select id="hospitalSelect">${state.hospitals.map((item) => `<option value="${esc(item.hospital_id)}" ${item.hospital_id === hospital ? "selected" : ""}>${esc(item.hospital_id)}</option>`).join("")}${hospital && !state.hospitals.some((item) => item.hospital_id === hospital) ? `<option selected>${esc(hospital)}</option>` : ""}</select></div><div class="field"><label>新医院 ID</label><input id="newHospital"></div><button id="loadNewHospital" class="btn">切换 / 创建</button></div><p>上方检查规则和待审依据需要哪些判定；下方维护本院如何判定。指南明确的条件优先保留在规则中，不用医院参考范围替换。</p>`)}
      ${pagedPanel({ key: "standard-requirements", title: "规则所需判定标准", headers: ["对象", "项目 / 发现", "判定概念", "配置状态", "关联规则 / 依据", "操作"],
        description: "包含直接条件、图谱证据和必要子条件；区分已启用规则、草稿及待审诊疗依据。存在配置不代表全部患者均适用。",
        items: readiness.map((item, index) => ({ text: `${item.lab_code || item.exam_code} ${item.finding_code || ""} ${conceptName(item.concept_code)} ${item.references.map((ref) => ref.name).join(" ")}`, values: { type: item.item_type },
          html: `<tr><td>${item.item_type === "exam" ? "检查" : "检验"}</td><td class="mono">${esc(item.lab_code || item.exam_code)}${item.finding_code ? `<div>${esc(item.finding_code)}</div>` : ""}</td><td>${esc(conceptName(item.concept_code))}</td><td><strong>${esc(statusLabels[item.status])}</strong><div class="muted">${esc(item.message)}</div></td><td>${item.references.map((ref) => `<div>${esc(ref.category)} · ${esc(ref.name)}</div>`).join("")}</td><td><button class="btn sm" data-standard-requirement="${index}">${item.standard_indices.length ? "查看配置" : "配置标准"}</button></td></tr>` })),
        filters: [{ key: "type", label: "对象", options: [{ value: "lab", label: "检验" }, { value: "exam", label: "检查" }] }], emptyText: "尚无规则或待审依据引用检查、检验条件" })}
      ${panel("HCM检查数值标准", `<p>成人标准：梗阻判断用30 mmHg；50 mmHg用于结合症状评估进一步治疗。壁厚阈值需结合病因、家族及遗传证据。载入后保存为草稿，不自动启用或修改诊断规则。</p><div class="inline-controls"><select id="stdHcmTemplate">${hcmTemplates.map((item, index) => `<option value="${index}">${esc(item.exam_name)} · ${esc(item.finding_name)} · ${esc(item.operator)} ${item.threshold_value} ${esc(item.threshold_unit)}</option>`).join("")}</select><button id="loadHcmStandard" class="btn">载入数值标准</button></div>`)}
      <div class="actions"><button id="newExamStandard" class="btn primary">新增检查标准</button><button id="newLabStandard" class="btn">新增检验标准</button><button id="reviewStandards" class="btn">去审核台统一审核</button></div>
      ${panel(editing ? "编辑本院判定标准（保存后重新启用）" : "新增本院判定标准", `<div class="form-grid" id="standardForm">
        <div class="field"><label>对象类型</label><select id="stdType"><option value="lab" ${exam ? "" : "selected"}>检验</option><option value="exam" ${exam ? "selected" : ""}>检查</option></select></div>
        ${exam ? `<div class="field"><label>选择检查项目</label><select id="stdExamPicker"><option value="">请选择检查项目…</option>${[...examItems.values()].map((item) => `<option value="${esc(item.code)}" ${form.exam_code === item.code ? "selected" : ""}>${esc(item.name || item.code)} (${esc(item.code)})</option>`).join("")}</select></div><div class="field"><label>选择检查发现 / 测量指标</label><select id="stdFindingPicker"><option value="">请选择指标…</option>${[...findingItems.values()].map((item) => `<option value="${esc(item.code)}" ${form.finding_code === item.code ? "selected" : ""}>${esc(item.name || item.code)} (${esc(item.code)})</option>`).join("")}</select><small>来自实体词典及规则引用；需确认该指标属于所选检查。未收录的指标可在下方手工填写编码和名称。</small></div>` : ""}
        <div class="field"><label>${exam ? "检查" : "检验"}项目编码</label><input id="stdLabCode" value="${field(exam ? "exam_code" : "lab_code")}"></div><div class="field"><label>项目名称</label><input id="stdLabName" value="${field(exam ? "exam_name" : "lab_name")}"></div>
        ${exam ? `<div class="field"><label>检查发现编码</label><input id="stdFindingCode" value="${field("finding_code")}"></div><div class="field"><label>检查发现名称</label><input id="stdFindingName" value="${field("finding_name")}"></div>` : ""}
        <div class="field"><label>判定概念</label><select id="stdConcept">${concepts.map((item) => `<option value="${esc(item.code)}" ${form.concept_code === item.code ? "selected" : ""}>${esc(item.name_cn)} / ${esc(item.code)}</option>`).join("")}</select></div>
        <div class="field"><label>判定方式</label><select id="stdMode">${(exam ? [["numeric", "数值比较"], ["categorical", "分级 / 定性结果"], ["presence", "明确存在 / 不存在"]] : [["auto", "按检验概念执行器"]]).map(([key, label]) => `<option value="${key}" ${mode === key ? "selected" : ""}>${label}</option>`).join("")}</select></div>
        ${numeric ? `<div class="field"><label>比较方式</label><select id="stdOperator">${[">", ">=", "<", "<=", "=", "BETWEEN", "OUTSIDE"].map((op) => `<option value="${op}" ${(form.operator || ">") === op ? "selected" : ""}>${({ BETWEEN: "在闭区间内", OUTSIDE: "在区间外" })[op] || esc(op)}</option>`).join("")}</select></div><div class="field"><label>阈值 / 下界</label><input id="stdThreshold" type="number" step="any" value="${field("threshold_value")}"></div><div class="field"><label>上界（范围比较时）</label><input id="stdUpper" type="number" step="any" value="${field("threshold_upper")}"></div><div class="field"><label>单位（无量纲填写 1）</label><input id="stdUnit" value="${field("threshold_unit")}"></div>` : ""}
        ${!exam && concept?.evaluator_type === "uln_multiplier" ? `<div class="field"><label>正常上限倍数</label><input id="stdUln" type="number" step="any" value="${field("uln_multiplier")}"></div>` : ""}
        ${mode === "categorical" ? `<div class="field wide"><label>满足该概念的结果编码 / 等级（逗号分隔，精确匹配）</label><input id="stdAccepted" value="${esc((form.accepted_values || []).join(","))}"></div>` : ""}
        <div class="field"><label>适用方法（留空不限）</label><input id="stdMethod" value="${field("method")}" ${exam ? "" : "disabled"}></div><div class="field"><label>参考来源</label><select id="stdRefSource"><option value="STATIC" ${form.ref_source !== "LIS_REALTIME" ? "selected" : ""}>固定配置</option><option value="LIS_REALTIME" ${form.ref_source === "LIS_REALTIME" ? "selected" : ""}>患者检验参考范围</option></select></div>
        <div class="field"><label>适用性别</label><select id="stdGender">${[["", "不限"], ["M", "男"], ["F", "女"]].map(([key, label]) => `<option value="${key}" ${(form.context_gender || "") === key ? "selected" : ""}>${label}</option>`).join("")}</select></div>
        <div class="field"><label>年龄下限</label><input id="stdAgeMin" type="number" value="${field("context_age_min")}"></div><div class="field"><label>年龄上限</label><input id="stdAgeMax" type="number" value="${field("context_age_max")}"></div><div class="field"><label>生效日期</label><input id="stdFrom" type="date" value="${field("effective_from")}"></div><div class="field"><label>失效日期</label><input id="stdTo" type="date" value="${field("effective_to")}"></div>
        <div class="field wide"><label>来源与判定依据</label><input id="stdNote" value="${field("source_note")}" placeholder="维护来源、适用范围或引用依据"></div></div>
        <p class="muted">保存为草稿，启用前校验参数。分级须提供结构化结果；原始报告文字不会自动判为阳性。单位不一致时不自动换算。</p><div class="actions"><button id="stdSave" class="btn primary">保存草稿</button><button id="stdCancel" class="btn">取消编辑</button></div>`)}
      ${panel(`${hospital || "未选择医院"} · 本院判定标准配置`, table(["对象", "项目 / 发现", "概念", "判定方式与参数", "适用范围", "版本 / 状态", "操作"], rows.map((row, index) => `<tr><td>${row.item_type === "exam" ? "检查" : "检验"}</td><td>${esc(row.lab_name || row.exam_name || row.lab_code || row.exam_code)}${row.finding_code ? `<div>${esc(row.finding_name || row.finding_code)}</div>` : ""}</td><td>${esc(conceptName(row.concept_code))}</td><td>${esc(standardDescription(row))}</td><td>${esc(row.context_gender || "不限性别")} · 年龄 ${esc(row.context_age_min ?? "不限")}～${esc(row.context_age_max ?? "不限")}<div>${esc(row.method || "不限方法")}</div></td><td>v${row.version || 1} ${badge(row.status)}</td><td><div class="actions"><button class="btn sm" data-std-edit="${index}">编辑</button><button class="btn sm" data-std-active="${index}">校验并启用</button><button class="btn sm danger" data-std-delete="${index}">删除</button></div></td></tr>`)))}
    `;
    bindPagedTable("standard-requirements");
    const reset = () => { state.pendingStandard = null; state.standardEditIndex = -1; };
    const openNewStandard = async (type) => {
      reset();
      state.pendingStandard = { item_type: type, interpretation_type: type === "exam" ? "presence" : "auto", concept_code: type === "exam" ? "PRESENT" : "ELEVATED" };
      await renderStandards();
      $("#standardForm")?.closest(".panel")?.scrollIntoView({ block: "start" });
    };
    $("#loadHcmStandard").onclick = async () => {
      reset();
      state.pendingStandard = { ...hcmTemplates[Number($("#stdHcmTemplate").value)], hospital_id: hospital };
      await renderStandards();
      $("#standardForm")?.closest(".panel")?.scrollIntoView({ block: "start" });
    };
    $("#newExamStandard").onclick = () => openNewStandard("exam").catch((error) => toast(error.message, true));
    $("#newLabStandard").onclick = () => openNewStandard("lab").catch((error) => toast(error.message, true));
    $("#reviewStandards").onclick = () => { state.reviewTab = "standards"; navigate("review"); };
    if (exam) {
      $("#stdExamPicker").onchange = (event) => {
        const item = examItems.get(event.target.value);
        if (item) { $("#stdLabCode").value = item.code; $("#stdLabName").value = item.name || item.code; }
      };
      $("#stdFindingPicker").onchange = (event) => {
        const item = findingItems.get(event.target.value);
        if (item) { $("#stdFindingCode").value = item.code; $("#stdFindingName").value = item.name || item.code; }
      };
    }
    $("#hospitalSelect").onchange = (event) => { state.hospitalId = event.target.value; reset(); renderStandards(); };
    $("#loadNewHospital").onclick = () => { const id = $("#newHospital").value.trim().toUpperCase(); if (!id) return; state.hospitalId = id; reset(); renderStandards(); };
    $("#stdType").onchange = (event) => { const type = event.target.value; state.pendingStandard = { item_type: type, interpretation_type: type === "exam" ? "presence" : "auto", concept_code: type === "exam" ? "PRESENT" : "ELEVATED" }; state.standardEditIndex = -1; renderStandards(); };
    $("#stdMode").onchange = () => { state.pendingStandard = collectStandardForm(); renderStandards(); };
    $("#stdConcept").onchange = () => {
      const next = collectStandardForm();
      const selected = state.vocab.find((item) => item.code === next.concept_code);
      if (next.item_type === "exam") {
        if (selected?.evaluator_type === "static_threshold") next.interpretation_type = "numeric";
        else if (selected?.evaluator_type === "finding_exists") next.interpretation_type = "presence";
      }
      state.pendingStandard = next;
      renderStandards();
    };
    $("#stdSave").onclick = () => saveStandard().catch((error) => toast(error.message, true));
    $("#stdCancel").onclick = () => { reset(); renderStandards(); };
    // Delegate to the page: filtering and pagination replace requirement buttons.
    context.pageEl.onclick = async (event) => {
      const button = event.target.closest("[data-std-edit], [data-standard-requirement]");
      if (!button) return;
      try {
        if (button.hasAttribute("data-std-edit")) {
          state.pendingStandard = null;
          state.standardEditIndex = Number(button.dataset.stdEdit);
        } else {
          const requirement = readiness[Number(button.dataset.standardRequirement)];
          state.standardEditIndex = requirement.standard_indices[0] ?? -1;
          state.pendingStandard = state.standardEditIndex >= 0 ? null : { ...requirement,
            ...(requirement.parameter?.interpretation || {}),
            interpretation_type: requirement.parameter?.interpretation?.interpretation_type || (requirement.item_type === "exam"
              ? (state.vocab.find((item) => item.code === requirement.concept_code)?.evaluator_type === "static_threshold" ? "numeric" : "presence") : "auto") };
        }
        await renderStandards();
        const form = $("#standardForm");
        form?.closest(".panel")?.scrollIntoView({ block: "start", behavior: "instant" });
        $("#stdLabCode")?.focus({ preventScroll: true });
        toast(state.standardEditIndex >= 0 ? "已打开配置，可编辑后保存草稿" : "已打开标准配置，请补充判定参数");
      } catch (error) { toast(error.message, true); }
    };
    context.pageEl.querySelectorAll("[data-std-active]").forEach((button) => {
      button.textContent = "启用";
      const validate = document.createElement("button");
      validate.className = "btn sm";
      validate.textContent = "校验（含AI）";
      button.before(validate);
      validate.onclick = async () => {
        const dialog = document.createElement("dialog");
        dialog.className = "dialog";
        dialog.innerHTML = '<div class="dialog-topbar"><strong>本院判定标准校验</strong><button type="button" class="btn ghost" data-close aria-label="关闭校验窗口">× 关闭</button></div><div style="padding:18px;max-height:min(75vh,calc(100dvh - 200px));overflow:auto"><div data-validation>正在进行参数检查与AI校验…</div><button type="button" class="btn" data-close>关闭</button></div>';
        document.body.append(dialog);
        dialog.querySelectorAll("[data-close]").forEach((el) => (el.onclick = () => dialog.close()));
        dialog.addEventListener("close", () => dialog.remove(), {once: true});
        dialog.showModal();
        validate.disabled = true;
        try {
          const result = await api(`/api/standards/${hospital}/${button.dataset.stdActive}/validate`, {method: "POST"});
          const advice = result.advice || {};
          const list = (items) => (Array.isArray(items) ? items : []).map((item) => `<li>${esc(typeof item === "string" ? item : JSON.stringify(item))}</li>`).join("");
          dialog.querySelector("[data-validation]").innerHTML = `<h4>参数检查：${result.passed ? "通过" : "需修正"}</h4><ul>${list(result.issues)}</ul><h4>AI校验建议</h4><p>${esc(result.ai_error || advice.summary || "暂无建议")}</p><ul>${list(advice.findings)}</ul><h4>修改建议</h4><ul>${list(advice.suggestions)}</ul><p class="muted">共用解析模板中的模型配置。校验不会启用标准；请核对建议，通过“编辑”修正并保存后重新校验，确认后单独点击“启用”。</p>`;
        } catch (error) { dialog.querySelector("[data-validation]").textContent = error.message; }
        finally { validate.disabled = false; }
      };
      button.onclick = async () => { try { await api(`/api/standards/${hospital}/${button.dataset.stdActive}/activate`, { method: "POST" }); toast("标准已启用"); markStale("dashboard"); renderStandards(); } catch (error) { toast(error.message, true); } };
    });
    context.pageEl.querySelectorAll("[data-std-delete]").forEach((button) => button.onclick = async () => { if (!confirm("确认删除此标准？")) return; try { await api(`/api/standards/${hospital}/${button.dataset.stdDelete}`, { method: "DELETE" }); reset(); markStale("dashboard"); renderStandards(); } catch (error) { toast(error.message, true); } });
  }


  return { renderTemplates, renderEntityVocab, renderGuidePackages, renderReviewCenter, renderRules, renderStandards };
};
