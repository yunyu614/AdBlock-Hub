const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),id=params.get("id");
function favorites(){return GKDFavorites.read()}
function updateFavoriteButton(sourceId){const active=favorites().includes(sourceId),b=$("favoriteToggle");b.textContent=active?"已收藏 · 取消收藏":"收藏";b.setAttribute("aria-pressed",String(active))}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=v=>v?String(v).replace("T"," ").replace("Z"," UTC").slice(0,16):"未知";
const day=v=>v?String(v).slice(0,10):"未记录";
const fmt=n=>n>=1000000?(n/1000000).toFixed(2)+"M":n>=10000?(n/1000).toFixed(1)+"万":String(n??"");
const size=b=>b>=1048576?(b/1048576).toFixed(2)+" MB":b>=1024?(b/1024).toFixed(1)+" KB":b+" B";
const TYPE={module:"Root 模块 / 应用",subscription:"规则订阅"};
const ACTIVITY={active:["持续维护","ok"],low:["更新较少","warn"],stale:["已停更","bad"],unknown:["维护状态未知",""]};
const authorLabels={restricted:"作者明确限制传播",not_stated:"未发现明确传播限制",unknown:"传播限制待核验"};
const STATUS_LABEL={listed:"已收录可用",needs_review:"许可证待核验",archived:"已归档",restricted:"限制传播",broken:"入口异常"};
function activityOf(iso){
  if(!iso)return "unknown";
  const days=Math.floor((Date.now()-Date.parse(iso))/86400000);
  if(Number.isNaN(days))return "unknown";
  if(days<180)return "active";
  if(days<730)return "low";
  return "stale";
}
function branchPath(branch){return String(branch||"HEAD").split("/").map(encodeURIComponent).join("/")}
function kv(k,v){return '<div class="kv-row"><dt>'+k+'</dt><dd>'+v+'</dd></div>'}
function link(url,text){return '<a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(text)+' ↗</a>'}
function render(source,status,history){
  const r=source.review||{},rawMeta=(status&&status.repo_metadata)||{},meta=rawMeta.ok?rawMeta:{},flags=r.risk_flags||[];
  const isMod=source.resource_type==="module";
  const urls=source.subscription_urls||[],downloads=source.download_urls||[];
  const entryVerified=source.status==="listed"&&source.verification_status==="verified"&&(urls.length+downloads.length)>0;
  const liveMeta=meta.ok?meta:(rawMeta.previous||{});
  const livePushed=liveMeta.pushed_at||source.pushed_at;
  const liveStars=liveMeta.stars!==undefined&&Number.isFinite(Number(liveMeta.stars))?Number(liveMeta.stars):Number(source.stars||0);
  const activity=activityOf(livePushed);
  const statusLabel=STATUS_LABEL[source.status]||source.status;
  const statusTone=source.status==="listed"?"ok":source.status==="needs_review"?"caution":"";
  const specialBadges=(source.special_badges||[]).filter(x=>x!==statusLabel).map(x=>'<span class="pill">'+esc(x)+'</span>').join("");
  $("name").textContent=source.name;
  $("description").textContent=[TYPE[source.resource_type]||source.resource_type,source.category,source.repository].filter(Boolean).join(" · ");
  $("badges").innerHTML='<span class="pill '+statusTone+'">'+esc(statusLabel)+'</span>'+specialBadges+(source.rank?'<span class="pill">全站第 '+esc(source.rank)+' 名</span>':'');
  let out='<section class="panel"><h2>项目概览</h2><p>'+esc(source.summary||"")+'</p><dl class="kv">'+kv("全站名次","#"+esc(source.rank||"—")+"（GitHub ★ "+esc(liveStars.toLocaleString())+"）")+kv("维护状态",esc((ACTIVITY[activity]||ACTIVITY.unknown)[0])+" · "+esc(day(livePushed))+" 推送")+kv("适合",esc(source.use_case||"—"))+kv("可用于",esc((source.tools||[]).join("、")||"—"))+kv("分类",esc(source.category)+(source.subcategory&&source.subcategory!==source.category?" · "+esc(source.subcategory):""))+kv("适用地区",esc(source.region_label||"—")+(source.region==="regional"?"（排序权重 ×"+esc(source.sort_weight)+"）":""))+'</dl></section>';
  // Entry panel
  out+='<section class="panel"><h2>'+(isMod?"下载入口":"订阅入口")+'</h2>';
  if(entryVerified){
    const checks=(status&&status.checks)||[];
    if(isMod){
      out+=(source.release&&source.release.tag)?'<p class="hint">最新发布版本：<b>'+esc(source.release.tag)+'</b> · '+esc(day(source.release.published_at))+'。下载直指上游 GitHub Release，本站不重新打包或托管。</p>':'';
      out+=downloads.map(u=>{
        const c=checks.find(x=>x.url===u.url)||{},tone=c.ok===false?"bad":"ok";
        return '<div class="route-row"><div><div class="route-name"><b>'+esc(u.label)+'</b><span class="route-state '+tone+'"><i class="dot"></i>'+(c.ok===false?"异常":"可下载")+(u.size?' · '+esc(size(u.size)):'')+'</span></div><code>'+esc(u.url)+'</code></div><a class="btn primary" href="'+esc(u.url)+'" target="_blank" rel="noopener">下载</a></div>';
      }).join("");
      out+='<p class="hint">安装前请核对文件名与架构是否匹配你的设备；上游提供 sha256 时请自行校验。</p>';
    }else{
      out+=urls.map(u=>{
        const c=checks.find(x=>x.url===u.url)||{},tone=c.ok===true?"ok":c.ok===false?"bad":"";
        const label=c.ok===true?"正常":c.ok===false?"异常":"未检测";
        return '<div class="route-row"><div><div class="route-name"><b>'+esc(u.label)+'</b><span class="tag">'+esc(u.format_label||u.format||'')+'</span><span class="route-state '+tone+'"><i class="dot"></i>'+label+(c.http_status?' · HTTP '+esc(c.http_status):'')+'</span></div><code>'+esc(u.url)+'</code><div class="hint">验证时约 '+esc(fmt(u.rule_count))+' 条规则 · '+esc(size(u.bytes||0))+'</div></div><button class="btn primary" data-url="'+esc(u.url)+'" type="button">复制地址</button></div>';
      }).join("");
      out+='<p class="hint">规则条数为验证当日的近似统计（按有效行计数），会随上游更新变化。本站只链接作者托管的入口，不复制或镜像规则文件。</p>';
    }
  }else{
    out+='<p class="notice">'+(source.status==="needs_review"?"该条目许可证或传播限制尚待核验，当前只作档案展示，不提供站内入口。":"该条目当前不提供站内入口；未通过验证的项目不会提供订阅地址或下载链接。")+'</p>';
  }
  out+='</section>';
  out+='<div class="grid detail-grid"><section class="panel"><h2>使用前请留意</h2>';
  out+=flags.length?flags.map(x=>'<div class="flag">'+esc(x)+'</div>').join(""):'<p class="hint hint-first">当前目录没有记录额外风险提示；这不代表已通过安全检测。</p>';
  if(isMod)out+='<div class="flag">Root 模块会修改系统网络 / hosts 行为，请先阅读上游安装说明并做好备份</div>';
  out+='<p class="hint">风险提示来自公开说明和人工整理记录，不是代码或规则内容审计。未找到许可证不等于违法，也不代表允许转载或再分发。</p></section>';
  out+='<section class="panel"><h2>许可证与来源</h2><dl class="kv">'+kv("许可证",esc(r.license_label||"待核验"))+kv("作者传播限制",esc(authorLabels[r.author_restriction]||"待核验"))+kv("核验说明",esc(r.evidence_note||"暂无具体说明"))+'</dl><p class="links">';
  const links=[link(source.repository,"打开上游仓库"),link(source.repository+"/blob/"+branchPath(liveMeta.default_branch)+"/LICENSE","查看许可证文件（若存在）")];
  out+=links.join("")+'</p></section></div>';
  out+='<section class="panel"><h2>目录信息</h2><dl class="kv">'+kv("资源类型",esc(TYPE[source.resource_type]||source.resource_type))+kv("分类",esc(source.category)+(source.subcategory&&source.subcategory!==source.category?" · "+esc(source.subcategory):""))+kv("适用地区",esc(source.region_label||"—")+(source.region==="regional"?"（排序权重 ×"+esc(source.sort_weight)+"）":""))+kv("目录核验来源",esc(source.verified_from||"未记录"))+kv("目录核验日期",esc(day(source.verified_at)))+kv("目录说明",esc(source.notes||"暂无说明"));
  if(source.verification_note)out+=kv("入口核验说明",esc(source.verification_note));
  out+='</dl></section>';
  out+='<section class="panel"><h2>入口检测与上游维护</h2><dl class="kv">';
  if(status){
    const checks=status.checks||[],repoCheck=checks.find(x=>x.type==="repository");
    out+=kv("最近检测时间",esc(date(status.checked_at)))+kv("仓库页面",repoCheck&&repoCheck.ok?"可访问":"暂无仓库检测");
    if(meta.ok||rawMeta.previous){const m=liveMeta;out+=kv("最近推送",esc(day(m.pushed_at||livePushed)))+kv("GitHub Star",esc(Number(m.stars!==undefined?m.stars:liveStars).toLocaleString()))+kv("GitHub 归档状态",m.archived?"已归档":"未归档")}
    else out+=kv("仓库元数据","暂不可用");
  }
  out+='</dl><p class="hint">HTTP 检测只观察入口可访问性，不构成安全审计。</p></section>';
  out+='<section class="panel"><h2>该项目的维护历史</h2>';
  const events=(history&&history.events||[]).filter(e=>e.source_id===source.id);
  out+=events.length?events.slice(0,30).map(e=>'<div class="event"><strong>'+esc(e.summary||e.type)+'</strong><small>'+esc(date(e.at))+' · '+esc(e.type)+'</small></div>').join("")+'<p class="links"><a href="./history.html">查看完整维护历史 →</a></p>':'<p class="hint hint-first">当前没有该项目的历史变化事件。首次检测建立基线不会生成事件。</p>';
  out+='</section>';
  $("content").innerHTML=out;
}
$("content").addEventListener("click",async e=>{const b=e.target.closest("button[data-url]");if(!b)return;const url=b.dataset.url;const old=b.textContent;if(await GKDCopy.writeText(url)){b.textContent="✓ 已复制";setTimeout(()=>b.textContent=old,1600)}else b.textContent="复制失败，请手动复制"});
async function init(){
  if(!id){$("name").textContent="未指定项目";$("content").innerHTML='<div class="empty">请从资源目录打开具体项目详情。</div>';return}
  try{
    const [a,b,c]=await Promise.all([fetch("./data/sources.json"),fetch("./status/status.json").catch(()=>null),fetch("./status/history.json").catch(()=>null)]);
    if(!a.ok)throw Error("资源索引加载失败");
    const sources=await a.json(),source=sources.find(x=>x.id===id);
    if(!source)throw Error("未找到该项目");
    const st=b&&b.ok?await b.json():null,h=c&&c.ok?await c.json():null;
    render(source,(st&&st.results||[]).find(x=>x.id===id),h);
    $("favoriteToggle").hidden=false;updateFavoriteButton(id);
  }catch(e){$("name").textContent="详情加载失败";$("content").innerHTML='<div class="empty">'+esc(e.message)+'</div>'}
}
init();
$("favoriteToggle").addEventListener("click",()=>{const result=GKDFavorites.toggle(id);if(!result.ok){$("favoriteToggle").textContent="保存失败：请检查浏览器存储";return}updateFavoriteButton(id)});
