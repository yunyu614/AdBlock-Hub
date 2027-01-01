# AdBlock-Hub · 去广告规则与工具精选工作台

> 面向中文与全球用户的开源去广告规则、DNS 过滤器、代理规则集与 Android Root Hosts 精选索引及一键配单工作台。

在线访问：**[https://yunyu614.github.io/AdBlock-Hub/](https://yunyu614.github.io/AdBlock-Hub/)**

---

## 当前收录（2027-01-02）

正式目录共 **159 个项目**：**38 个模块 / 应用**（Root 模块、免 Root 应用、浏览器扩展、DNS 服务）与 **121 个规则订阅**（222 个订阅地址、48 个安装包直链）。其中 **148 个已核验可用（listed）**，**11 个许可证待核验（needs_review）**；待核验条目只作档案记录，前端不提供复制 / 下载入口，也不计入可用数。另有 **26 条验证记录**（已检查但未收录的项目及原因）。

| 分类 | 总数 | 可用 | 待核验 | 说明 |
|---|---:|---:|---:|---|
| Root 去广告模块 | 21 | 20 | 1 | KernelSU / Magisk / APatch 模块、AdGuard Home 核心 |
| 去广告应用与 Xposed 模块 | 17 | 17 | 0 | 免 Root 应用、LSPosed 模块、浏览器扩展 |
| 通用去广告规则 | 47 | 43 | 4 | AdGuard / hosts / 域名 / dnsmasq 等综合规则 |
| 浏览器过滤规则 | 45 | 42 | 3 | EasyList 系列、各国语言过滤表与 uBlock 规则 |
| 代理与路由器规则 | 16 | 13 | 3 | Clash / mihomo、Sing-box、Shadowrocket、Surge 等 |
| 专项规则 | 13 | 13 | 0 | 恶意软件、钓鱼、隐私追踪等专项拦截 |

本次扩展从 97 条增加到 159 条：恢复并复核了此前筛除的活跃地区清单与模块，新增 uBlock Origin、uBlock Origin Lite、AdGuard 浏览器扩展、NetGuard、personalDNSfilter、Blocky、RethinkDNS、ADBlocker、Hufilter、List-KR、URLhaus / Phishing / Tracking Filter、EasyList Hebrew 等项目，并补录了 ADgk、Adblock Iran、PrivacyShield、Quarklist、FuckShake、AdBlock Pro、AdAway KernelSU Helper、AdGuardDNS4Magisk；同时把 8 个许可证证据已确认的待核验条目转为可用，并修正了 bindhosts 的许可证与版本信息。

## 排序规则

目录默认按 **GitHub Star 数 × 地区权重** 从高到低排列，分数相同时最近推送的在前；卡片上的 `#编号` 即全站名次。国际通用和中文项目权重为 1；只面向某一语种地区的规则权重为 0.2，排在后面，Star 数本身不变。页面支持按地区筛选、勾选「只看可用」、按收录排名 / 最近更新排序。

## 每个项目是怎么验证的

- **模块 / 应用**：确认仓库存在且未归档，找到最新 Release 中与架构匹配的安装包，实测该文件可以下载；发布包直指上游 GitHub Release。
- **订阅**：实测每个规则地址返回 HTTP 200，并确认文件内容确实是规则而不是错误页面，同时记录当天的近似规则条数。
- **未通过验证的不提供入口**：地址失效、无法确认内容、许可证或传播限制未确认的项目只记录在「验证记录」或 `needs_review` 档案中。
- 验证只说明入口此刻可用，**不代表**规则安全、有效或兼容。

## 页面功能

| 模块 | 功能 |
|---|---|
| 发现目录 | 按 Star / 排名 / 更新 / 名称排序；分类、地区、工具筛选；搜索；收藏与对比 |
| 场景配单 | AdGuard Home 中文黄金组合、Android Root Hosts、Mihomo / Sing-box、uBlock Origin 四套组合 |
| 配置导出 | 从收藏或主力推荐生成 AdGuard Home (YAML)、Mihomo / Clash (YAML)、Sing-box (JSON) 与纯链接清单，只导出格式兼容且可用的订阅 |
| 详情弹窗 | 许可证与依据、风险提示、验证日期、入口格式与条数、镜像测速、模块安装包下载 |
| 收藏 / 对比 | 收藏保存在当前浏览器，可备份为 JSON；最多并排对比 4 项 |
| 健康巡检 | 展示每个入口的 HEAD 检测与上游仓库维护状态、活跃时间 |
| 选型指南 | 规则与扩展区别、中文搭配、Root 方案、镜像线路、待核验与地区清单说明 |
| RSS 动态 | 公开维护事件订阅（`feed.xml`，部署时生成） |

镜像线路支持原始直链、jsDelivr CDN 与 GHProxy 加速；复制与导出会自动替换为所选线路地址。

## 数据与自动化

- `data/sources.json`：正式目录，含每个项目的入口地址、格式、验证日期与许可证信息。
- `status/status.json`：最近一次仓库与入口检测结果。
- `status/history.json`：维护变化事件。
- `status/candidates.json`：验证记录（未收录项目及原因）。

GitHub Actions 每天用 HTTP HEAD 检查全部入口，记录变化并部署网站；同时通过 GitHub 仓库元数据刷新目录中的 Star、最近推送、维护状态、特殊标记和排名并写回 `data/sources.json`。日常自动检测只做可用性与响应头监测，不重新下载或解析规则正文；规则内容核验发生在收录时。检测不下载、不保存任何第三方规则文件。

## 本地检查

```bash
python3 scripts/validate_data.py
python3 scripts/check_links.py
python3 scripts/check_sources.py   # 需要 GITHUB_TOKEN 以提高 API 限额
python3 scripts/build_feed.py
node --check assets/hub.js
node tests/test_catalog_model.js
python3 -m unittest discover -s tests -v
python3 -m http.server 8080
```

## 收录与验证原则

- 只整理公开项目元数据和作者公开发布的入口，不下载、修改或托管第三方规则文件或模块安装包。
- 入口通过核验才提供可用入口；许可证或传播限制尚未确认的条目标为 `needs_review`，只作档案记录且不提供入口。入口不可用或无法核验的项目记录原因，不进入目录。
- 仓库许可证不自动覆盖其整合的第三方规则，再分发前请分别核对各上游。
- HTTP 可访问、Star 数高或最近有更新，都不能单独作为推荐依据。
- 同一项目的镜像地址、CDN 地址不登记为多个独立项目；同一仓库可分别作为「模块」和「规则订阅」各收录一次。

## 反馈与贡献

欢迎提交新的去广告模块或规则订阅线索、修正失效入口或补充许可证信息。请提供上游仓库地址、作者公开发布的入口及出处。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 项目声明

本项目是独立社区索引，与各上游作者及 AdGuard、Magisk、KernelSU 等项目没有隶属或背书关系。各模块与规则订阅的版权、许可和维护责任归其各自权利人。本站不保证任何第三方资源的安全性、准确性、有效性或兼容性。

## 许可证

[MIT License](LICENSE)
