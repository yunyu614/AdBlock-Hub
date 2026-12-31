# AdBlock-Hub · 去广告规则与工具精选工作台

> 面向中文与全球用户的开源去广告规则、DNS 过滤器、代理规则集与 Android Root Hosts 精选索引及一键配单工作台。

在线访问：**[https://yunyu614.github.io/AdBlock-Hub/](https://yunyu614.github.io/AdBlock-Hub/)**

---

## V2 全面重构亮点

- **精选与筛减（163 → 97 条高活跃规则与工具）**：剔除失效、停更及与中文日常场景无关的小语种过滤表和废弃 Magisk-only 旧模块；新增收录 **AWAvenue Ads Rule（秋风广告规则）**、**bindhosts（通用 KernelSU / APatch / Magisk Hosts 模块）** 等 2026 主力项目。
- **场景一键配单**：内置 AdGuard Home 中文黄金组合、Android Root Hosts（Omnix / bindhosts / AdAway）、Mihomo / Sing-box、uBlock Origin 四套零冲突组合，一键复制全部链接或直接导入配置生成器。
- **多格式配置一键导出**：选中收藏即可即时生成并下载 **AdGuard Home (YAML)**、**Mihomo / Clash (YAML)**、**Sing-box (JSON)** 与 **Hosts 纯链接清单**。
- **实时镜像线路切换与测速**：全站支持一键切换原始直链 / jsDelivr CDN / GHProxy 加速镜像，并在详情弹窗内提供浏览器实时延迟测速。
- **极简原生架构**：废弃旧版 12 层历史 CSS 叠罗汉，重写为单一零依赖设计系统（`assets/hub.css` + `assets/hub.js`），支持深浅色主题切换、并排对比与本地收藏夹备份。

---

## 本地校验与运行

```bash
python3 scripts/validate_data.py
python3 scripts/build_feed.py
node --check assets/hub.js
python3 -m http.server 8080
```

## 许可证

[MIT License](LICENSE)
