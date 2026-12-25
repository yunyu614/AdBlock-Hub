# 去广告资源中心（AdBlock Hub）

**逐项验证过的 Android Root 去广告模块与去广告规则订阅索引。**

- **[打开去广告资源中心](https://yunyu614.github.io/AdBlock-Hub/)**
- **[使用手册](https://yunyu614.github.io/AdBlock-Hub/guide.html)**
- **[验证记录](https://yunyu614.github.io/AdBlock-Hub/candidates.html)**

## 收录内容

正式目录共 **163 个项目**，其中 **114 个已核验可用**（listed），另有 **49 个许可证待核验**（needs_review，暂不提供下载/复制入口，不计入可用数）；作者明确禁止传播的项目按 restricted 档案处理（特殊标注、无入口无直链），目前无此类条目：

| 类型 | 数量 | 可用入口 | 说明 |
|---|---|---|---|
| Root 去广告模块与应用 | 28（另 9 个待核验） | 29 个下载直链 | KernelSU / Magisk / APatch 模块、AdGuard Home 核心、免 Root 应用与 LSPosed 模块，下载直指上游 GitHub Release |
| 去广告规则订阅 | 86（另 40 个待核验） | 159 个规则地址 | Hosts、DNS 域名、AdGuard / Adblock、dnsmasq、Clash 等格式 |

另有 **30 条验证记录**：已检查但未收录的项目及原因（订阅地址 404、仓库地址不存在、上游已归档等）。

## 排序规则

目录默认按 **GitHub Star 数 × 地区权重**从高到低排列，分数相同时最近推送的在前；卡片上的 `#编号` 即全站名次。首页另有「热度前十」。国际通用和中文项目权重为 1；只面向某一语种地区的规则（如越南语、土耳其语站点）权重为 0.2，对大陆用户实用性低，因此排在后面，Star 数本身不变。首页可勾选「隐藏特定地区规则」。

资源分为六类：Root 去广告模块、去广告应用与 Xposed 模块、通用去广告规则、浏览器过滤规则、代理与路由器规则、专项规则。维护状态（持续维护 / 更新较少 / 已停更）、许可证和适用工具在卡片和详情页单独标出，方便结合自身设备选择。

## 每个项目是怎么验证的

- **模块**：确认仓库存在且未归档，找到最新 Release 中与架构匹配的安装包，实测该文件可以下载。
- **订阅**：实测每个规则地址返回 HTTP 200，并确认文件内容确实是规则而不是错误页面，同时记录当天的近似规则条数。
- **未通过验证的不提供入口**：地址失效、无法确认内容或上游已停止维护的项目只记录在「验证记录」中。
- 验证只说明入口此刻可用，**不代表**规则安全、有效或兼容。

## 快速开始

1. 打开[资源目录](https://yunyu614.github.io/AdBlock-Hub/)，默认按 Star 数排序；可按「Root 模块与应用」或「规则订阅」筛选。
2. 点击项目进入详情页，查看许可证、最近推送、入口状态和注意事项。
3. 模块：点击下载跳转到作者的 GitHub Release；订阅：复制地址后粘贴到 AdGuard Home、AdGuard、Clash 等工具。
4. 详细步骤和规则格式说明见[使用手册](https://yunyu614.github.io/AdBlock-Hub/guide.html)。

## 页面导航

| 模块 | 页面 | 功能 |
|---|---|---|
| 工作台 | [资源目录](https://yunyu614.github.io/AdBlock-Hub/) | 热度前十；按 Star 排序的完整目录；按类型、分类筛选和搜索 |
| 工作台 | [资源详情](https://yunyu614.github.io/AdBlock-Hub/source.html?id=anti-ad) | 订阅 / 下载入口、许可证、风险提示、入口检测与维护历史 |
| 数据管理 | [资源对比](https://yunyu614.github.io/AdBlock-Hub/compare.html) | 最多选择三个项目并排比较 |
| 数据管理 | [我的收藏](https://yunyu614.github.io/AdBlock-Hub/favorites.html) | 收藏只保存在当前浏览器 |
| 数据管理 | [数据导出](https://yunyu614.github.io/AdBlock-Hub/export.html) | 下载 JSON / CSV，备份或恢复收藏 |
| 运行维护 | [运行状态](https://yunyu614.github.io/AdBlock-Hub/status.html) | 查看每个入口的 HTTP 检测与上游仓库维护状态 |
| 运行维护 | [维护历史](https://yunyu614.github.io/AdBlock-Hub/history.html) | 入口可用性、响应头与仓库推送的变化事件 |
| 运行维护 | [RSS 维护动态](https://yunyu614.github.io/AdBlock-Hub/feed.xml) | 订阅公开维护事件 |
| 验证与说明 | [验证记录](https://yunyu614.github.io/AdBlock-Hub/candidates.html) | 已检查但未收录的项目及原因 |
| 验证与说明 | [使用手册](https://yunyu614.github.io/AdBlock-Hub/guide.html) | 模块与订阅的区别、导入步骤、格式说明、验证原则 |

## 数据与自动化

- `data/sources.json`：正式目录，含每个项目的入口地址、格式、验证日期与许可证信息。
- `status/status.json`：最近一次仓库与入口检测结果。
- `status/history.json`：维护变化事件。
- `status/candidates.json`：验证记录（未收录项目及原因）。

GitHub Actions 每天用 HTTP HEAD 检查全部入口，记录变化并部署网站；同时通过 GitHub 仓库元数据刷新目录中的 Star、最近推送、维护状态、特殊标记和排名并写回 `data/sources.json`。日常自动检测只做可用性与响应头监测，不重新下载或解析规则正文；规则内容核验发生在收录时。检测不下载、不保存任何第三方规则文件。

## 本地检查

```bash
python scripts/validate_data.py
python scripts/check_links.py
python scripts/check_sources.py   # 需要 GITHUB_TOKEN 以提高 API 限额
python scripts/build_feed.py
node tests/test_catalog_model.js
python -m unittest discover -s tests -v
```

## 收录与验证原则

详见[使用手册](https://yunyu614.github.io/AdBlock-Hub/guide.html#review)。要点：

- 只整理公开项目元数据和作者公开发布的入口，不下载、修改或托管第三方规则文件或模块安装包。
- 入口通过核验才提供可用入口；许可证或传播限制尚未确认的条目标为 `needs_review`，只作档案记录且不提供入口。入口不可用或无法核验的项目记录原因，不进入目录。
- 仓库许可证不自动覆盖其整合的第三方规则，再分发前请分别核对各上游。
- HTTP 可访问、Star 数高或最近有更新，都不能单独作为推荐依据。

## 反馈与贡献

欢迎提交新的去广告模块或规则订阅线索、修正失效入口或补充许可证信息。请提供上游仓库地址、作者公开发布的入口及出处。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 项目声明

本项目是独立社区索引，与各上游作者及 AdGuard、Magisk、KernelSU 等项目没有隶属或背书关系。各模块与规则订阅的版权、许可和维护责任归其各自权利人。本站不保证任何第三方资源的安全性、准确性、有效性或兼容性。
