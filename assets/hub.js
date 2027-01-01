(() => {
  "use strict";

  const STORAGE_FAVS = "adblock_hub_favs_v2";
  const STORAGE_COMPARE = "adblock_hub_compare_v2";
  const STORAGE_THEME = "adblock_hub_theme_v2";
  const ACTIVE_WINDOW_DAYS = 180;

  const MIRRORS = [
    { id: "origin", label: "原始直链", transform: (u) => u },
    {
      id: "jsdelivr",
      label: "jsDelivr CDN",
      transform: (u) => {
        const refs = u.match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/refs\/heads\/([^/]+)\/(.+)$/);
        if (refs) return `https://cdn.jsdelivr.net/gh/${refs[1]}/${refs[2]}@${refs[3]}/${refs[4]}`;
        const m = u.match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
        return m ? `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}` : u;
      }
    },
    {
      id: "ghproxy",
      label: "GHProxy 加速",
      transform: (u) => (u.startsWith("https://raw.githubusercontent.com/") || u.startsWith("https://github.com/"))
        ? `https://ghfast.top/${u}` : u
    }
  ];

  const FORMAT_COMPAT = {
    agh: new Set(["adguard", "hosts", "domains"]),
    mihomo: new Set(["clash", "domains"]),
    singbox: new Set(["singbox"])
  };

  const SCENARIO_PRESETS = [
    {
      id: "agh-cn",
      title: "AdGuard Home 中文黄金组合",
      badge: "DNS 首选",
      desc: "轻量低误杀中文规则 + 全球综合拦截，兼顾国内 App 开屏与海外广告，规则数适中不卡路由器。",
      ids: ["awavenue", "anti-ad", "adrules", "hagezi", "adguard-sdns-filter"],
      format: "agh"
    },
    {
      id: "android-root",
      title: "Android Root Hosts（bindhosts / AdAway / Systemless Hosts）",
      badge: "Root 推荐",
      desc: "专为手机系统级 Hosts 精选的轻量高命中规则，搭配 bindhosts、AdAway 或 Systemless Hosts（KernelSU 版）即装即用。",
      ids: ["bindhosts", "awavenue", "anti-ad", "stevenblack-hosts", "adaway"],
      format: "urls"
    },
    {
      id: "mihomo-singbox",
      title: "Mihomo / Clash & Sing-box 代理去广告",
      badge: "代理分流",
      desc: "适合在 Mihomo / Sing-box 中配置为 REJECT 规则集，不破坏正常国内业务与微信/支付宝。",
      ids: ["awavenue", "anti-ad", "adrules", "oisd"],
      format: "mihomo"
    },
    {
      id: "browser-ubo",
      title: "浏览器 uBlock Origin / AdGuard 扩展",
      badge: "网页净化",
      desc: "专注网页横幅、弹窗、跟踪器与中文站点广告清理，页面加载更快。",
      ids: ["easylist-china", "uassets", "adguard-filters", "antiadblockfilters"],
      format: "urls"
    }
  ];

  const state = {
    sources: [],
    statusMap: new Map(),
    checkedAt: "",
    view: "discover",
    query: "",
    category: "ALL",
    tool: "ALL",
    region: "ALL",
    onlyUsable: false,
    sort: "stars",
    mirror: "origin",
    exportFormat: "agh",
    favs: new Set(loadJson(STORAGE_FAVS, [])),
    compare: new Set(loadJson(STORAGE_COMPARE, []))
  };

  function loadJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
  }
  function saveSet(key, set) {
    try { localStorage.setItem(key, JSON.stringify([...set])); } catch {}
  }

  function applyMirror(url) {
    const m = MIRRORS.find((x) => x.id === state.mirror) || MIRRORS[0];
    return m.transform(url);
  }

  function isUsable(s) {
    return !!s && s.status === "listed" && s.verification_status === "verified";
  }

  function sourceUrls(s) {
    return isUsable(s) ? (s.subscription_urls || []) : [];
  }

  function downloadUrls(s) {
    return isUsable(s) && s.resource_type === "module" ? (s.download_urls || []) : [];
  }

  function primaryUrl(s) {
    const urls = sourceUrls(s);
    if (urls.length > 0 && urls[0].url) return urls[0].url;
    return s.repository || "";
  }

  function primaryDownloadUrl(s) {
    const urls = downloadUrls(s);
    return urls.length > 0 && urls[0].url ? urls[0].url : "";
  }

  function getMeta(id) {
    return state.statusMap.get(id)?.repo_metadata || {};
  }

  function getChecks(id) {
    return state.statusMap.get(id)?.checks || [];
  }

  function licenseLabel(s) {
    return (s.review || {}).license_label || "许可证待核验";
  }

  function statusLabel(s) {
    if (s.status === "listed") return "可用";
    if (s.status === "needs_review") return "待核验";
    if (s.status === "archived") return "已归档";
    if (s.status === "broken") return "入口失效";
    if (s.status === "restricted") return "禁止传播";
    return s.status || "未知";
  }

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  async function copyText(text, label = "已复制到剪贴板") {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast(label);
    }
  }

  function downloadFile(filename, content, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_THEME); } catch {}
    const dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    const btn = document.getElementById("theme-toggle");
    if (btn) btn.textContent = dark ? "浅色" : "深色";
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(STORAGE_THEME, next); } catch {}
    const btn = document.getElementById("theme-toggle");
    if (btn) btn.textContent = next === "dark" ? "浅色" : "深色";
  }

  function validView(view) {
    return ["discover", "presets", "export", "compare", "favorites", "status", "guide"].includes(view);
  }

  function setView(view) {
    if (!validView(view)) view = "discover";
    state.view = view;
    if (location.hash !== `#${view}`) history.replaceState(null, "", `#${view}`);
    document.querySelectorAll(".nav-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === view);
    });
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("hidden", sec.id !== `view-${view}`);
    });
    renderCurrentView();
  }

  function updateBadges() {
    const favBadge = document.getElementById("badge-favs");
    const cmpBadge = document.getElementById("badge-compare");
    if (favBadge) favBadge.textContent = state.favs.size ? String(state.favs.size) : "";
    if (cmpBadge) cmpBadge.textContent = state.compare.size ? String(state.compare.size) : "";
    if (favBadge) favBadge.classList.toggle("hidden", state.favs.size === 0);
    if (cmpBadge) cmpBadge.classList.toggle("hidden", state.compare.size === 0);
  }

  function filteredSources() {
    const q = state.query.trim().toLowerCase();
    return state.sources
      .filter((s) => {
        if (state.category !== "ALL" && s.category !== state.category) return false;
        if (state.region !== "ALL" && s.region !== state.region) return false;
        if (state.onlyUsable && !isUsable(s)) return false;
        if (state.tool !== "ALL" && !(s.tools || []).some((t) => t.toLowerCase().includes(state.tool.toLowerCase()))) return false;
        if (!q) return true;
        const hay = `${s.name} ${s.id} ${s.summary || ""} ${s.use_case || ""} ${s.category || ""} ${s.subcategory || ""} ${s.notes || ""} ${licenseLabel(s)} ${(s.tools || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (state.sort === "name") return (a.name || "").localeCompare(b.name || "");
        if (state.sort === "rank") return (a.rank || 99999) - (b.rank || 99999);
        if (state.sort === "updated") {
          return (getMeta(b.id).pushed_at || b.pushed_at || "").localeCompare(getMeta(a.id).pushed_at || a.pushed_at || "");
        }
        return (getMeta(b.id).stars || b.stars || 0) - (getMeta(a.id).stars || a.stars || 0);
      });
  }

  function renderSourceCard(s) {
    const meta = getMeta(s.id);
    const stars = (meta.stars || s.stars) ? `★ ${(meta.stars || s.stars).toLocaleString()}` : "";
    const pushed = (meta.pushed_at || s.pushed_at || "").slice(0, 10) || "已收录";
    const usable = isUsable(s);
    const isModule = s.resource_type === "module";
    const rawPrimary = isModule ? primaryDownloadUrl(s) : primaryUrl(s);
    const url = rawPrimary ? applyMirror(rawPrimary) : "";
    const isFav = state.favs.has(s.id);
    const isCmp = state.compare.has(s.id);
    const isRec = s.recommendation_status === "recommended";
    const badges = (s.special_badges || []).filter((b) => b !== "特定地区规则" || s.region === "regional").slice(0, 3);

    const entryButton = usable && url
      ? (isModule
          ? `<button class="btn btn-primary btn-sm" data-act="download" data-url="${esc(url)}">下载</button>`
          : `<button class="btn btn-primary btn-sm" data-act="copy" data-url="${esc(url)}">复制订阅</button>`)
      : `<button class="btn btn-sm" type="button" disabled title="许可证或传播限制待核验，暂不提供入口">暂不提供入口</button>`;

    return `
      <article class="card" data-id="${esc(s.id)}">
        <div class="card-head">
          <h3 class="card-title">${esc(s.name)}</h3>
          ${isRec ? '<span class="tag tag-accent">主力推荐</span>' : `<span class="tag">${esc(s.category || "规则")}</span>`}
        </div>
        <p class="card-desc">${esc(s.summary || s.use_case || "高质量去广告规则与工具资源。")}</p>
        <div class="meta-row">
          ${s.rank ? `<span class="tag">#${esc(s.rank)}</span>` : ""}
          ${!usable ? `<span class="tag tag-warn">${esc(statusLabel(s))}</span>` : ""}
          ${stars ? `<span class="tag">${stars}</span>` : ""}
          <span class="tag">更新 ${esc(pushed)}</span>
          ${badges.map((b) => `<span class="tag">${esc(b)}</span>`).join("")}
          ${(s.tools || []).slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}
        </div>
        <div class="card-actions">
          ${entryButton}
          <button class="btn btn-sm" data-act="detail" data-id="${esc(s.id)}">详情 / 测速</button>
          <button class="btn btn-sm ${isFav ? "btn-soft" : ""}" data-act="fav" data-id="${esc(s.id)}">${isFav ? "已收藏" : "收藏"}</button>
          <button class="btn btn-sm ${isCmp ? "btn-soft" : ""}" data-act="cmp" data-id="${esc(s.id)}">${isCmp ? "已选对比" : "对比"}</button>
        </div>
      </article>
    `;
  }

  function renderDiscover() {
    const list = filteredSources();
    const countEl = document.getElementById("result-count");
    const usableCount = state.sources.filter(isUsable).length;
    if (countEl) countEl.textContent = `显示 ${list.length} / ${state.sources.length} 条资源（可用 ${usableCount} 条）`;
    const grid = document.getElementById("discover-grid");
    if (!grid) return;
    if (!list.length) {
      grid.innerHTML = `<div class="panel" style="grid-column:1/-1">没有找到匹配项，试试清空搜索词或切换分类。</div>`;
      return;
    }
    grid.innerHTML = list.map(renderSourceCard).join("");
  }

  function presetMatches(p) {
    const matched = p.ids.map((id) => state.sources.find((s) => s.id === id)).filter(Boolean);
    const usableSubs = matched.filter((s) => isUsable(s) && s.resource_type === "subscription" && (s.subscription_urls || []).length);
    const modules = matched.filter((s) => isUsable(s) && s.resource_type === "module");
    return { matched, usableSubs, modules };
  }

  function renderPresets() {
    const wrap = document.getElementById("presets-grid");
    if (!wrap) return;
    wrap.innerHTML = SCENARIO_PRESETS.map((p) => {
      const { matched, usableSubs, modules } = presetMatches(p);
      const urls = usableSubs.map((s) => applyMirror(primaryUrl(s))).filter(Boolean);
      const missing = p.ids.filter((id) => !matched.some((s) => s.id === id));
      return `
        <article class="card">
          <div class="card-head">
            <h3 class="card-title">${esc(p.title)}</h3>
            <span class="tag tag-accent">${esc(p.badge)}</span>
          </div>
          <p class="card-desc">${esc(p.desc)}</p>
          <div class="meta-row">
            ${matched.map((m) => `<span class="tag">${esc(m.name)}</span>`).join("")}
          </div>
          ${missing.length ? `<p class="card-desc" style="color:var(--warn)">以下条目缺失或不可用：${esc(missing.join("、"))}</p>` : ""}
          ${modules.length ? `<p class="card-desc">含 ${modules.length} 个模块 / 应用，请到详情页下载安装包。</p>` : ""}
          <div class="card-actions">
            <button class="btn btn-primary btn-sm" data-preset-copy="${esc(p.id)}" ${urls.length ? "" : "disabled"}>复制规则链接 (${urls.length})</button>
            <button class="btn btn-soft btn-sm" data-preset-export="${esc(p.id)}" ${usableSubs.length ? "" : "disabled"}>一键生成配置</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function collectExportUrls(items, format) {
    const out = [];
    for (const s of items) {
      if (!isUsable(s) || s.resource_type !== "subscription") continue;
      (s.subscription_urls || []).forEach((u, idx) => {
        const compat = format === "urls" || !FORMAT_COMPAT[format] || FORMAT_COMPAT[format].has(u.format);
        if (compat) {
          out.push({
            source: s,
            label: u.label || `线路 ${idx + 1}`,
            url: applyMirror(u.url),
            format: u.format,
            index: idx
          });
        }
      });
    }
    return out;
  }

  function buildExportText(items, format) {
    const entries = collectExportUrls(items, format);
    if (format === "agh") {
      if (!entries.length) {
        return ["# AdGuard Home filters (Generated by AdBlock-Hub)", "# 当前选择没有可用于 AdGuard Home 的订阅地址。", "filters: []"].join("\n") + "\n";
      }
      return [
        "# AdGuard Home filters (Generated by AdBlock-Hub)",
        "# 仅包含可用且格式兼容的订阅地址；请在 AdGuard Home 中按需启用。",
        "filters:",
        ...entries.map((u, idx) => `  - enabled: true\n    url: ${u.url}\n    name: "${(u.source.name + " - " + u.label).replace(/"/g, "'")}"\n    id: ${idx + 1}`)
      ].join("\n") + "\n";
    }
    if (format === "mihomo") {
      if (!entries.length) {
        return ["# Mihomo / Clash Meta rule-providers (Generated by AdBlock-Hub)", "# 当前选择没有可用于 Mihomo / Clash 的订阅地址。", "rule-providers: {}", "rules: []"].join("\n") + "\n";
      }
      const lines = [
        "# Mihomo / Clash Meta rule-providers (Generated by AdBlock-Hub)",
        "# 将 rule-providers 合并到 config.yaml，rules 中按需保留 RULE-SET 行。",
        "rule-providers:"
      ];
      const ruleNames = [];
      entries.forEach((u, idx) => {
        const key = `adblock_${u.source.id.replace(/[^a-zA-Z0-9_]/g, "_")}_${idx + 1}`;
        const isClash = u.format === "clash";
        ruleNames.push(key);
        lines.push(`  ${key}:`);
        lines.push("    type: http");
        lines.push(`    behavior: ${isClash ? "classical" : "domain"}`);
        lines.push(`    format: ${isClash ? "yaml" : "text"}`);
        lines.push(`    url: "${u.url}"`);
        lines.push(`    path: ./ruleset/${key}.${isClash ? "yaml" : "txt"}`);
        lines.push("    interval: 86400");
      });
      lines.push("", "rules:");
      ruleNames.forEach((key) => lines.push(`  - RULE-SET,${key},REJECT`));
      return lines.join("\n") + "\n";
    }
    if (format === "singbox") {
      if (!entries.length) {
        return JSON.stringify({ _note: "当前选择没有可用于 Sing-box 的规则集（仅支持 singbox 格式的订阅）。" }, null, 2) + "\n";
      }
      const tags = entries.map((u, idx) => `adblock-${u.source.id}-${idx + 1}`);
      return JSON.stringify({
        route: {
          rule_set: entries.map((u, idx) => ({
            tag: tags[idx],
            type: "remote",
            format: "source",
            url: u.url
          })),
          rules: [{ rule_set: tags, action: "reject" }]
        }
      }, null, 2) + "\n";
    }
    if (!entries.length) return "# 当前选择没有可用订阅地址。\n";
    return entries.map((u) => `# ${u.source.name} - ${u.label}\n${u.url}`).join("\n\n") + "\n";
  }

  function renderExport() {
    const favList = state.sources.filter((s) => state.favs.has(s.id));
    const recommended = state.sources.filter((s) => s.recommendation_status === "recommended" && isUsable(s) && s.resource_type === "subscription");
    const fallback = state.sources.filter((s) => isUsable(s) && s.resource_type === "subscription").slice(0, 8);
    const selected = favList.length ? favList : (recommended.length ? recommended : fallback);
    const compatible = collectExportUrls(selected, state.exportFormat);
    const skipped = selected.filter((s) => !isUsable(s) || s.resource_type !== "subscription").length;
    const hint = document.getElementById("export-hint");
    if (hint) {
      const mirrorLabel = MIRRORS.find((m) => m.id === state.mirror)?.label;
      let text = favList.length
        ? `当前基于你的 ${selected.length} 条收藏生成配置（当前线路：${mirrorLabel}）。`
        : `你尚未收藏规则，默认展示 ${selected.length} 条主力推荐订阅（收藏任意规则后会自动切换为你的专属清单）。`;
      text += ` 当前格式兼容 ${compatible.length} 条地址。`;
      if (skipped) text += ` 已跳过 ${skipped} 条模块 / 待核验项。`;
      if (state.exportFormat === "singbox" && compatible.length === 0) text += " 当前选择没有 Sing-box 规则集，可收藏 REIJI007 的 Sing-box 规则。";
      hint.textContent = text;
    }
    const ta = document.getElementById("export-output");
    if (ta) ta.value = buildExportText(selected, state.exportFormat);
  }

  function renderCompare() {
    const wrap = document.getElementById("compare-container");
    if (!wrap) return;
    const list = state.sources.filter((s) => state.compare.has(s.id));
    if (!list.length) {
      wrap.innerHTML = `<div class="panel">还没有选择对比项。请在「发现目录」中点击卡片上的「对比」按钮（最多 4 项）。</div>`;
      return;
    }
    const entryCell = (s) => {
      if (!isUsable(s)) return `<span class="tag tag-warn">${esc(statusLabel(s))}</span>`;
      if (s.resource_type === "module") {
        const u = primaryDownloadUrl(s);
        return u ? `<button class="btn btn-primary btn-sm" data-act="download" data-url="${esc(applyMirror(u))}">下载</button>` : "—";
      }
      const u = primaryUrl(s);
      return u ? `<button class="btn btn-primary btn-sm" data-act="copy" data-url="${esc(applyMirror(u))}">复制链接</button>` : "—";
    };
    wrap.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>维度</th>
              ${list.map((s) => `<th>${esc(s.name)} <button class="btn btn-sm" data-act="cmp" data-id="${esc(s.id)}">移除</button></th>`).join("")}
            </tr>
          </thead>
          <tbody>
            <tr><td>状态</td>${list.map((s) => `<td><span class="tag ${isUsable(s) ? "tag-accent" : "tag-warn"}">${esc(statusLabel(s))}</span></td>`).join("")}</tr>
            <tr><td>类型</td>${list.map((s) => `<td>${s.resource_type === "module" ? "模块 / 应用" : "规则订阅"}</td>`).join("")}</tr>
            <tr><td>分类</td>${list.map((s) => `<td>${esc(s.category)}</td>`).join("")}</tr>
            <tr><td>许可证</td>${list.map((s) => `<td>${esc(licenseLabel(s))}</td>`).join("")}</tr>
            <tr><td>GitHub Stars</td>${list.map((s) => `<td>${(getMeta(s.id).stars || s.stars || 0).toLocaleString()}</td>`).join("")}</tr>
            <tr><td>最近更新</td>${list.map((s) => `<td>${esc((getMeta(s.id).pushed_at || s.pushed_at || "-").slice(0, 10))}</td>`).join("")}</tr>
            <tr><td>适用工具</td>${list.map((s) => `<td>${esc((s.tools || []).join(" / "))}</td>`).join("")}</tr>
            <tr><td>适用场景</td>${list.map((s) => `<td>${esc(s.use_case || s.summary || "-")}</td>`).join("")}</tr>
            <tr><td>可用入口</td>${list.map((s) => `<td>${entryCell(s)}</td>`).join("")}</tr>
          </tbody>
        </table>
      </div>
    `;
  }

  function renderFavorites() {
    const grid = document.getElementById("favorites-grid");
    if (!grid) return;
    const list = state.sources.filter((s) => state.favs.has(s.id));
    if (!list.length) {
      grid.innerHTML = `<div class="panel" style="grid-column:1/-1">收藏夹为空。在「发现目录」点击任意卡片的「收藏」，即可加入你的专属规则篮并一键导出配置。</div>`;
      return;
    }
    grid.innerHTML = list.map(renderSourceCard).join("");
  }

  function renderStatus() {
    const tbody = document.getElementById("status-tbody");
    const summary = document.getElementById("status-summary");
    if (!tbody) return;
    const cutoff = new Date(Date.now() - ACTIVE_WINDOW_DAYS * 864e5).toISOString().slice(0, 10);
    const activeRecent = state.sources.filter((s) => (getMeta(s.id).pushed_at || s.pushed_at || "") >= cutoff).length;
    const usableCount = state.sources.filter(isUsable).length;
    if (summary) {
      summary.textContent = `最近自动巡检时间：${(state.checkedAt || "-").replace("T", " ").slice(0, 19)} UTC · 收录 ${state.sources.length} 条（可用 ${usableCount} 条）· 近 ${ACTIVE_WINDOW_DAYS} 天活跃 ${activeRecent} 条`;
    }
    tbody.innerHTML = state.sources.map((s) => {
      const m = getMeta(s.id);
      const checks = getChecks(s.id).filter((c) => c.type !== "repository");
      const okCount = checks.filter((c) => c.ok).length;
      const entryStatus = checks.length ? `${okCount}/${checks.length}` : "—";
      const checksOk = checks.length === 0 || okCount === checks.length;
      const ok = m.ok !== false && !m.archived && isUsable(s) && checksOk;
      const stateLabel = ok ? "正常" : (m.archived ? "已归档" : (!isUsable(s) ? statusLabel(s) : "入口异常"));
      return `
        <tr>
          <td><strong>${esc(s.name)}</strong></td>
          <td>${esc(s.category)}</td>
          <td><span class="tag ${ok ? "tag-accent" : "tag-warn"}">${esc(stateLabel)}</span></td>
          <td>${esc(entryStatus)}</td>
          <td>${(m.stars || s.stars || 0).toLocaleString()}</td>
          <td>${esc((m.pushed_at || s.pushed_at || "-").slice(0, 10))}</td>
          <td><a href="${esc(s.repository || "")}" target="_blank" rel="noopener">仓库 ↗</a></td>
        </tr>
      `;
    }).join("");
  }

  function openDetail(id) {
    const s = state.sources.find((x) => x.id === id);
    if (!s) return;
    const meta = getMeta(id);
    const modal = document.getElementById("detail-modal");
    const body = document.getElementById("detail-body");
    const review = s.review || {};
    const notes = Array.isArray(s.notes) ? s.notes : (s.notes ? [s.notes] : []);
    const usable = isUsable(s);
    const isModule = s.resource_type === "module";
    const urls = isModule ? [] : (s.subscription_urls || []);
    const downloads = isModule ? (s.download_urls || []) : [];
    const mirrorLabel = MIRRORS.find((m) => m.id === state.mirror)?.label;

    const urlBlock = !usable
      ? `<div class="panel" style="margin:8px 0 14px"><strong>暂不提供复制 / 下载入口</strong><p class="card-desc" style="margin-top:6px">该条目许可证或传播限制待核验，按本站收录原则只保留档案信息，核验通过后再开放入口。</p></div>`
      : isModule
        ? `<h4 style="margin:12px 0 8px">可用安装包（已应用当前线路：${esc(mirrorLabel)}）</h4>
           ${downloads.map((d, idx) => {
             const finalUrl = applyMirror(d.url);
             return `
               <div class="url-item">
                 <div style="flex:1;min-width:0">
                   <div style="font-size:12.5px;font-weight:600">${esc(d.label || `安装包 ${idx + 1}`)}${d.size ? ` · ${(d.size / 1048576).toFixed(2)} MB` : ""}</div>
                   <div class="url-text">${esc(finalUrl)}</div>
                 </div>
                 <div style="display:flex;gap:6px;flex-shrink:0">
                   <button class="btn btn-sm" data-ping="${esc(finalUrl)}">测速</button>
                   <button class="btn btn-primary btn-sm" data-act="download" data-url="${esc(finalUrl)}">下载</button>
                   <button class="btn btn-sm" data-act="copy" data-url="${esc(finalUrl)}">复制</button>
                 </div>
               </div>
             `;
           }).join("")}`
        : `<h4 style="margin:12px 0 8px">可用订阅地址（已应用当前线路：${esc(mirrorLabel)}）</h4>
           ${urls.map((u, idx) => {
             const finalUrl = applyMirror(u.url);
             return `
               <div class="url-item">
                 <div style="flex:1;min-width:0">
                   <div style="font-size:12.5px;font-weight:600">${esc(u.label || `线路 ${idx + 1}`)}${u.format_label ? ` · ${esc(u.format_label)}` : ""}${u.rule_count ? ` · 约 ${esc(u.rule_count)} 条` : ""}</div>
                   <div class="url-text">${esc(finalUrl)}</div>
                 </div>
                 <div style="display:flex;gap:6px;flex-shrink:0">
                   <button class="btn btn-sm" data-ping="${esc(finalUrl)}">测速</button>
                   <button class="btn btn-primary btn-sm" data-act="copy" data-url="${esc(finalUrl)}">复制</button>
                 </div>
               </div>
             `;
           }).join("")}`;

    body.innerHTML = `
      <div class="card-head" style="margin-bottom:10px">
        <div>
          <h2 style="margin:0 0 4px">${esc(s.name)}</h2>
          <div class="meta-row">
            <span class="tag tag-accent">${esc(s.category)}</span>
            <span class="tag ${usable ? "tag-accent" : "tag-warn"}">${esc(statusLabel(s))}</span>
            <span class="tag">${esc(licenseLabel(s))}</span>
            ${meta.stars || s.stars ? `<span class="tag">★ ${(meta.stars || s.stars).toLocaleString()}</span>` : ""}
            ${(meta.pushed_at || s.pushed_at) ? `<span class="tag">更新 ${esc((meta.pushed_at || s.pushed_at).slice(0, 10))}</span>` : ""}
          </div>
        </div>
        <button class="btn btn-sm" id="close-modal">关闭</button>
      </div>
      <p style="margin:8px 0 12px;color:var(--text-muted)">${esc(s.summary || "")}</p>
      ${s.use_case ? `<p style="margin:0 0 12px;font-size:13.5px"><strong>适用人群：</strong>${esc(s.use_case)}</p>` : ""}
      ${notes.length ? `<p style="margin:0 0 14px;font-size:13.5px"><strong>注意事项：</strong>${esc(notes.join("；"))}</p>` : ""}
      ${review.evidence_note ? `<p style="margin:0 0 8px;font-size:12.5px;color:var(--text-muted)"><strong>许可证依据：</strong>${esc(review.evidence_note)}</p>` : ""}
      ${(review.risk_flags || []).length ? `<p style="margin:0 0 8px;font-size:12.5px;color:var(--warn)"><strong>风险提示：</strong>${esc(review.risk_flags.join("；"))}</p>` : ""}
      ${s.verified_at ? `<p style="margin:0 0 8px;font-size:12.5px;color:var(--text-muted)"><strong>验证日期：</strong>${esc(s.verified_at)}${s.verification_note ? ` · ${esc(s.verification_note)}` : ""}</p>` : ""}
      ${s.release?.tag ? `<p style="margin:0 0 8px;font-size:12.5px;color:var(--text-muted)"><strong>最新 Release：</strong>${esc(s.release.tag)}${s.release.published_at ? ` · ${esc(s.release.published_at.slice(0, 10))}` : ""}</p>` : ""}
      ${urlBlock}
      <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
        ${s.repository ? `<a class="btn btn-sm" href="${esc(s.repository)}" target="_blank" rel="noopener">访问 GitHub 仓库 ↗</a>` : ""}
      </div>
    `;
    modal.classList.add("open");
    document.getElementById("close-modal")?.addEventListener("click", () => modal.classList.remove("open"));
  }

  async function pingUrl(url, btn) {
    btn.textContent = "测速中…";
    const t0 = performance.now();
    try {
      await fetch(url, { method: "HEAD", mode: "no-cors", cache: "no-store" });
      const ms = Math.round(performance.now() - t0);
      btn.textContent = `${ms} ms`;
    } catch {
      btn.textContent = "超时";
    }
  }

  function renderCurrentView() {
    updateBadges();
    if (state.view === "discover") renderDiscover();
    else if (state.view === "presets") renderPresets();
    else if (state.view === "export") renderExport();
    else if (state.view === "compare") renderCompare();
    else if (state.view === "favorites") renderFavorites();
    else if (state.view === "status") renderStatus();
  }

  function buildFilterChips() {
    const counts = new Map();
    state.sources.forEach((s) => counts.set(s.category, (counts.get(s.category) || 0) + 1));
    const cats = ["ALL", ...new Set(state.sources.map((s) => s.category).filter(Boolean))];
    const catWrap = document.getElementById("cat-chips");
    if (catWrap) {
      catWrap.innerHTML = cats.map((c) => `
        <button class="chip ${state.category === c ? "active" : ""}" data-cat="${esc(c)}">
          ${c === "ALL" ? `全部分类 (${state.sources.length})` : `${esc(c)} (${counts.get(c) || 0})`}
        </button>
      `).join("");
    }
    const mirrorSel = document.getElementById("mirror-select");
    if (mirrorSel) {
      mirrorSel.innerHTML = MIRRORS.map((m) => `<option value="${m.id}">${m.label}</option>`).join("");
      mirrorSel.value = state.mirror;
    }
  }

  function bindEvents() {
    document.getElementById("theme-toggle")?.addEventListener("click", toggleTheme);
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.dataset.view));
    });
    document.getElementById("search-input")?.addEventListener("input", (e) => {
      state.query = e.target.value;
      renderDiscover();
    });
    document.getElementById("sort-select")?.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderDiscover();
    });
    document.getElementById("tool-select")?.addEventListener("change", (e) => {
      state.tool = e.target.value;
      renderDiscover();
    });
    document.getElementById("region-select")?.addEventListener("change", (e) => {
      state.region = e.target.value;
      renderDiscover();
    });
    document.getElementById("only-usable")?.addEventListener("change", (e) => {
      state.onlyUsable = e.target.checked;
      renderDiscover();
    });
    document.getElementById("mirror-select")?.addEventListener("change", (e) => {
      state.mirror = e.target.value;
      showToast(`已切换镜像线路：${MIRRORS.find((m) => m.id === state.mirror)?.label}`);
      renderCurrentView();
    });
    document.getElementById("cat-chips")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.category = btn.dataset.cat;
      buildFilterChips();
      renderDiscover();
    });

    document.querySelectorAll("[data-export-fmt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.exportFormat = btn.dataset.exportFmt;
        document.querySelectorAll("[data-export-fmt]").forEach((b) => b.classList.toggle("active", b === btn));
        renderExport();
      });
    });

    document.getElementById("btn-copy-export")?.addEventListener("click", () => {
      const ta = document.getElementById("export-output");
      if (ta) copyText(ta.value, "已复制导出配置");
    });

    document.getElementById("btn-dl-export")?.addEventListener("click", () => {
      const ta = document.getElementById("export-output");
      const ext = state.exportFormat === "singbox" ? "json" : state.exportFormat === "urls" ? "txt" : "yaml";
      if (ta) downloadFile(`adblock-hub-${state.exportFormat}.${ext}`, ta.value);
    });

    document.getElementById("btn-export-favs-json")?.addEventListener("click", () => {
      downloadFile("adblock-hub-favorites.json", JSON.stringify([...state.favs], null, 2), "application/json");
      showToast("已导出收藏夹备份");
    });

    document.getElementById("btn-clear-favs")?.addEventListener("click", () => {
      state.favs.clear();
      saveSet(STORAGE_FAVS, state.favs);
      renderCurrentView();
      showToast("已清空收藏夹");
    });

    document.body.addEventListener("click", (e) => {
      const pingBtn = e.target.closest("[data-ping]");
      if (pingBtn) {
        pingUrl(pingBtn.dataset.ping, pingBtn);
        return;
      }
      const presetCopy = e.target.closest("[data-preset-copy]");
      if (presetCopy) {
        const p = SCENARIO_PRESETS.find((x) => x.id === presetCopy.dataset.presetCopy);
        if (p) {
          const { usableSubs } = presetMatches(p);
          const urls = usableSubs.map((s) => applyMirror(primaryUrl(s))).filter(Boolean);
          copyText(urls.join("\n"), `已复制「${p.title}」全部 ${urls.length} 条规则链接`);
        }
        return;
      }
      const presetExport = e.target.closest("[data-preset-export]");
      if (presetExport) {
        const p = SCENARIO_PRESETS.find((x) => x.id === presetExport.dataset.presetExport);
        if (p) {
          const { usableSubs, modules } = presetMatches(p);
          usableSubs.forEach((s) => state.favs.add(s.id));
          saveSet(STORAGE_FAVS, state.favs);
          state.exportFormat = p.format;
          document.querySelectorAll("[data-export-fmt]").forEach((b) => b.classList.toggle("active", b.dataset.exportFmt === p.format));
          setView("export");
          showToast(`已载入「${p.title}」${usableSubs.length} 条规则${modules.length ? `（另有 ${modules.length} 个模块需手动下载）` : ""}`);
        }
        return;
      }
      const actBtn = e.target.closest("[data-act]");
      if (!actBtn) return;
      const act = actBtn.dataset.act;
      if (act === "copy") {
        copyText(actBtn.dataset.url, "订阅链接已复制");
      } else if (act === "download") {
        window.open(actBtn.dataset.url, "_blank", "noopener");
      } else if (act === "detail") {
        openDetail(actBtn.dataset.id);
      } else if (act === "fav") {
        const id = actBtn.dataset.id;
        if (state.favs.has(id)) state.favs.delete(id);
        else state.favs.add(id);
        saveSet(STORAGE_FAVS, state.favs);
        renderCurrentView();
      } else if (act === "cmp") {
        const id = actBtn.dataset.id;
        if (state.compare.has(id)) state.compare.delete(id);
        else if (state.compare.size >= 4) { showToast("最多同时对比 4 个规则源"); return; }
        else state.compare.add(id);
        saveSet(STORAGE_COMPARE, state.compare);
        renderCurrentView();
      }
    });

    const modal = document.getElementById("detail-modal");
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") modal?.classList.remove("open");
    });
    window.addEventListener("hashchange", () => {
      const view = (location.hash || "#discover").replace("#", "");
      if (validView(view) && view !== state.view) setView(view);
    });
  }

  async function boot() {
    initTheme();
    bindEvents();
    try {
      const [srcRes, stRes] = await Promise.all([
        fetch("data/sources.json"),
        fetch("status/status.json")
      ]);
      if (!srcRes.ok || !stRes.ok) throw new Error("data request failed");
      state.sources = await srcRes.json();
      const st = await stRes.json();
      state.checkedAt = st.checked_at || "";
      (st.results || []).forEach((r) => state.statusMap.set(r.id, r));

      document.getElementById("metric-total").textContent = String(state.sources.length);
      const cats = new Set(state.sources.map((s) => s.category));
      document.getElementById("metric-cats").textContent = String(cats.size);
      const cutoff = new Date(Date.now() - ACTIVE_WINDOW_DAYS * 864e5).toISOString().slice(0, 10);
      const active = state.sources.filter((s) => (getMeta(s.id).pushed_at || s.pushed_at || "") >= cutoff).length;
      document.getElementById("metric-active").textContent = `${Math.round((active * 100) / Math.max(1, state.sources.length))}%`;

      buildFilterChips();
      const initial = (location.hash || "#discover").replace("#", "");
      setView(validView(initial) ? initial : "discover");
    } catch (err) {
      showToast("数据加载失败，请刷新重试");
      console.error(err);
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
