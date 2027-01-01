# 贡献指南

欢迎提交新的去广告模块、规则订阅线索，修正失效入口或补充项目资料。

## 新增来源前请确认

1. 仓库确实与去广告有关：Android Root 去广告模块，或可被 AdGuard、hosts、dnsmasq、Clash 等工具加载的规则订阅。
2. 入口地址来自作者 README、Release 或公开发布页面，不猜测路径。
3. 已实测入口可用：模块发布包可以下载；订阅地址返回 HTTP 200 且文件内容是规则。
4. 已查看上游 LICENSE 文件中的转载与再分发限制。
5. 同一项目的镜像地址、CDN 地址不要登记成多个独立项目。
6. 同一仓库可以分别作为“模块”和“规则订阅”各收录一次，但同一资源类型下不得重复登记；`stars`、`pushed_at`、`activity`、`special_badges`、`sort_score` 和 `rank` 由每日检查脚本按最新快照刷新，手工提交时需保证这些字段与排序规则一致并通过 `validate_data.py`。

## 数据字段

请编辑 `data/sources.json`，每条记录使用唯一 `id`，并填写以下字段：

| 字段 | 说明 |
|---|---|
| `resource_type` | `module`（Root 模块）或 `subscription`（规则订阅） |
| `subscription_urls` | 订阅地址列表，每项含 `label`、`url`、`format`、`rule_count` |
| `download_urls` | 模块下载地址列表，指向上游 GitHub Release |
| `verification_status` | `verified` 或 `needs_review` |
| `verified_at` | 验证日期，格式 `YYYY-MM-DD` |
| `category` / `subcategory` | 六类分类之一及子分类 |
| `region` / `sort_weight` | `cn`、`global` 权重 1.0；`regional` 权重 0.2 |
| `tools` | 适用工具列表 |
| `notes` | 注意事项，字符串或字符串列表 |
| `review` | 许可证状态、标签、风险提示与依据 |
| `recommendation_status` | 可选，仅主力推荐条目填写 `recommended` |

状态允许值：`listed`、`needs_review`、`archived`、`restricted`、`broken`。

传播限制分层（与 GKD-Subscription-Hub 同政策）：

- `listed`：许可证与传播限制已核验，入口来自作者公开发布页面，可提供下载/复制入口并计入可用数。
- `needs_review`：许可证或传播限制未核验清楚（如上游未声明许可证），只作档案记录，前端不提供下载/复制入口，不计入可用数；核验通过后再转 `listed`。
- `restricted`：作者明确禁止传播的高质量项目，只作特殊标注档案，无可导入/下载入口、无仓库直链（如作者连公开展示都禁止），不计入可用数。
- 不以未核验、镜像或重复来源凑数。

未通过验证的项目请登记到 `status/candidates.json` 并写明原因，不要添加可直接使用的入口。

## 提交前检查

```bash
python scripts/validate_data.py
python scripts/check_links.py
python -m unittest discover -s tests -v
node tests/test_catalog_model.js
node --check assets/hub.js
```

新增或修改条目后，请运行 `python scripts/check_sources.py`（需要 `GITHUB_TOKEN`）刷新 `status/status.json`、`status/history.json` 以及目录中的 Star、最近推送、活跃度与排名。

## 作者移除请求

如果你是某个上游项目的作者，希望本站移除相关条目，请提交 Issue 并注明仓库地址，我们会及时处理。
