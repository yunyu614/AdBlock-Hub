# 贡献指南

欢迎提交新的去广告模块、规则订阅线索，修正失效入口或补充项目资料。

## 新增来源前请确认

1. 仓库确实与去广告有关：Android Root 去广告模块，或可被 AdGuard、hosts、dnsmasq、Clash 等工具加载的规则订阅。
2. 入口地址来自作者 README、Release 或公开发布页面，不猜测路径。
3. 已实测入口可用：模块发布包可以下载；订阅地址返回 HTTP 200 且文件内容是规则。
4. 已查看上游 LICENSE 文件中的转载与再分发限制。
5. 同一项目的镜像地址、CDN 地址不要登记成多个独立项目。

## 数据字段

请编辑 `data/sources.json`，每条记录使用唯一 `id`，并填写以下字段：

| 字段 | 说明 |
|---|---|
| `resource_type` | `module`（Root 模块）或 `subscription`（规则订阅） |
| `subscription_urls` | 订阅地址列表，每项含 `label`、`url`、`format`、`rule_count` |
| `download_urls` | 模块下载地址列表，指向上游 GitHub Release |
| `verification_status` | `verified` 或 `needs_review` |
| `verified_at` | 验证日期，格式 `YYYY-MM-DD` |
| `review` | 许可证状态与风险提示 |

状态允许值：`listed`、`needs_review`、`archived`、`restricted`、`broken`。

未通过验证的项目请登记到 `status/candidates.json` 并写明原因，不要添加可直接使用的入口。

## 提交前检查

```bash
python scripts/validate_data.py
python scripts/check_links.py
python -m unittest discover -s tests -v
```

## 作者移除请求

如果你是某个上游项目的作者，希望本站移除相关条目，请提交 Issue 并注明仓库地址，我们会及时处理。
