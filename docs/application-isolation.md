# 中西医独立应用运行

两套应用必须在独立进程启动。原 `src.api.main:app` 保留兼容用途。

```sh
python3 scripts/init_domain_runtime.py western --destination var/western
python3 scripts/init_domain_runtime.py tcm --destination var/tcm
./deploy/run-domain.sh western
./deploy/run-domain.sh tcm
```

初始化不覆盖现有目录、不修改源数据、不迁移密钥。每套运行目录有独立的
`migration-report.json`，列出纳入、排除及需人工确定归属的文件。
历史审核、导入日志、无法确定领域的图谱及上传资料不会自动纳入；这意味着旧知识
可能需要恢复其来源资料并重新审核，不能把初始化快照视为可发布的临床知识库。

可分别构建静态产物：

```sh
python3 scripts/build_domain_frontend.py western --output var/western-web
python3 scripts/build_domain_frontend.py tcm --output var/tcm-web
```

各进程通过 `CDSS_FRONTEND_ROOT` 指向对应构建目录。通过 `CDSS_RUNTIME_ROOT`
指定数据根目录。使用 Neo4j 时分别配置 `NEO4J_URI`、`NEO4J_DATABASE` 和凭证；
不配置独立数据库时不要让两套应用连接同一 Neo4j 数据库。

## 当前边界

进程、数据根目录、入口、Profile、部分领域专属路由已分开。
查询参数、JSON 嵌套对象及表单中的显式领域冲突会被拒绝。
共享路由、领域模型、推理核心及前端业务脚本尚未完成物理拆分；
没有显式领域字段的资源访问还依靠迁移后的数据目录隔离。
因此当前实现尚不满足完全独立业务体系的最终验收条件。

仓库级隔离补充：图谱客户端、图谱读写、规则仓库、模板仓库和引擎创建均校验
进程领域；发现外域数据时拒绝访问，而非静默执行。西医自动编译器不向中医应用
注册，后台直接调用也会被拒绝。启动时验证迁移报告的领域归属，防止两个服务
误用同一个运行目录。上述措施不代表领域业务代码已完成物理拆分。

## 独立发布与回滚

1. 初始化各自运行目录，检查 `migration-report.json`，完成来源与审核迁移。
2. 用 `build_domain_frontend.py` 在新的目录构建每个前端版本，禁止覆盖现有产物。
3. 从 `deploy/western.env.example` 或 `deploy/tcm.env.example` 复制配置为对应 `.env`，分别设置运行目录、前端版本、端口与 Neo4j 数据库。
4. 运行 `deploy/run-domain.sh western` 或 `deploy/run-domain.sh tcm`。脚本从任意工作目录启动均使用仓库根目录。
5. 检查 `/api/health` 的领域，再检查前端和关键业务接口。
6. 前端回滚：停止对应进程，将 `CDSS_FRONTEND_ROOT` 指回之前构建目录，重新启动。
   后端回滚需使用对应代码版本；数据结构发生变化时必须使用匹配的数据备份，不能仅回滚前端。

两套服务的 LLM 配置各自保存在运行目录的 `data/extraction/config.json`，密钥不随初始化复制。
审核记录、规则历史、导入产物、任务及文件日志也应留在各自运行目录。
`release.json` 记录前端所属领域及文件 SHA256；启动校验领域和目录完整性，当前不验证所有哈希。

## 验证与已知失败

```sh
python3 -m pytest -q tests/test_domain_deployment.py tests/test_domain_process_isolation.py tests/test_domain_ownership.py tests/test_application_split.py
python3 -m pytest -q
node --test tests/js/graph_view_fallback.test.js
```

现有基线的 5 项失败已在改造前 HEAD 的独立副本复现，其中：

- `test_demo_cases.py`：4 项曾依赖现有演示规则和图谱；现改为复制合成知识夹具到临时运行目录，保留原有结论与证据断言。
- `test_rule_dependencies.py::TcmDependencyTest::test_observation_rule_reports_syndrome_and_symptom`：已为测试夹具补充已审核的证候—症状关系，保留生产审核门禁。

不能通过恢复已清除的医学知识或放宽审核门禁来消除这些失败。演示病例 API 测试现已使用隔离夹具通过；它验证程序链路，不证明真实临床知识的有效性。P0 的业务拆分和数据迁移未完成前，P1 全链路与完全隔离验收不能标记通过。

## 领域代码拆分进展

- 规则 CRUD 已接入领域契约；独立应用写入 target_type/target_code，读取时通过适配器兼容旧引擎。
- 审核人、审核备注、条件来源等旧元数据通过 legacy_metadata 往返保留。
- 中医图谱/辨证与西医病历推理分别位于 static/domains/tcm-pages.js、western-pages.js。独立构建不包含另一领域页面模块；共享 app.js 保留导航和通用管理页面。
- 临床推理策略位于各领域 inference_policy.py；中医方药加减/禁忌与西医推荐评估分别实现。
- 西医语义审核检查器移入 domains/western/checks.py，中医仍使用自己的检查器，装配时按领域懒加载。

尚需拆分共享管理页面和部分导入、审核服务，并完成真实旧数据的迁移验收；上述变更不表示完整体系拆分已经完成。

## 2026-12-08 进展

- 模板、词典、知识包、审核台、规则、标准六类管理页面已移入 management-pages.js，由当前应用 API 提供数据与写入。它是共享 UI 组件，尚不能称为两套管理业务完全独立。
- 中医关系联动审核与词典命名约束移入 tcm/review_policy.py，西医使用自己的审核策略。
- 来源迁移新增解析记录显式领域归属索引，保留没有生成图谱的中断或失败文档；已有日志只追加缺失记录。
- 本地前端已构建到 var/releases/20261208-<domain>-web，var/<domain>-web 指向新版本；旧构建保存在 previous-<domain>-web。
- 无法可靠确定领域的历史资产仍保留在原数据目录，不自动猜测归属，不作为独立应用可执行知识。
