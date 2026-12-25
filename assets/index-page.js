const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc=encodeURIComponent;
let all=[],states=[],live=new Map(),usableCount=0;

const favs=()=>GKDFavorites.read();
function toggleFav(id){return GKDFavorites.toggle(id).ok}
const TYPE_FILTERS=[['','全部'],['module','Root 模块与应用'],['subscription','规则订阅']];
const TYPE_LABEL={module:'Root 模块 / 应用',subscription:'规则订阅'};
const ACTIVITY={active:['持续维护','ok'],low:['更新较少','warn'],stale:['已停更','bad'],unknown:['维护状态未知','']};
const GROUP_ORDER=['Root 去广告模块','去广告应用与 Xposed 模块','通用去广告规则','浏览器过滤规则','代理与路由器规则','专项规则'];
const ui={q:'',type:'',group:'',sort:'stars',hideRegional:false,onlyUsable:false};

function liveOf(x){return live.get(x.id)||{rank:x.rank,stars:Number(x.stars||0),pushedAt:x.pushed_at||'',state:null}}
function stateOf(x){return liveOf(x).state}
function canUse(x){return ABH.isUsable(x)}
function isModule(x){return x.resource_type==='module'}
function daysSince(iso){if(!iso)return null;const t=Date.parse(iso);return Number.isNaN(t)?null:Math.floor((Date.now()-t)/86400000)}
function rel(days){if(days===null)return '推送时间未知';if(days<=0)return '今天';if(days<30)return days+' 天前';if(days<345)return Math.round(days/30)+' 个月前';return (Math.round(days/36.5)/10)+' 年前'}
function health(x){return ABH.health(x,stateOf(x))}
function routeState(x,url){const c=((stateOf(x)||{}).checks||[]).find(v=>v.url===url)||{};return c.ok===true?'ok':c.ok===false?'bad':'none'}
function pushText(x){const days=daysSince(liveOf(x).pushedAt);return days===null?'推送时间未知':rel(days)+'推送'}
function tag(text,tone){return '<span class="tag'+(tone?' '+tone:'')+'">'+esc(text)+'</span>'}
function tags(x){
  const out=[],review=x.review||{};
  const act=ACTIVITY[x.activity]||ACTIVITY.unknown;
  if(canUse(x))out.push(tag('可用入口','ok'));
  else if(x.status==='needs_review')out.push(tag('仅档案展示','warn'));
  if(x.activity&&x.activity!=='unknown')out.push(tag(act[0],act[1]));
  const pending=!review.license_status||review.license_status==='unknown';
  out.push(tag(pending?'许可证待核验':'许可证 '+String(review.license_label).split(/[（(]/)[0].trim(),pending?'':'ok'));
  (x.special_badges||[]).filter(b=>!['持续维护','更新较少','已停更','许可证待核验'].includes(b)).slice(0,3).forEach(b=>out.push(tag(b,b.includes('地区')?'warn':'blue')));
  return out.join('');
}
function fmt(n){return n>=1000000?(n/1000000).toFixed(1)+'M':n>=10000?(n/10000).toFixed(1)+'万':String(n)}
function actions(x){
  if(!canUse(x))return '<span class="lock-note">'+(x.status==='needs_review'?'许可证待核验，暂不提供入口':'暂不提供入口')+'</span>';
  if(isModule(x)){
    const d=x.download_urls||[];
    if(d.length===1)return '<a class="btn primary" href="'+esc(d[0].url)+'" target="_blank" rel="noopener">下载 '+esc((x.release||{}).tag||'模块')+' ↗</a>';
    return '<span class="copy-label">下载</span>'+d.map(u=>'<a class="btn route-btn" href="'+esc(u.url)+'" target="_blank" rel="noopener" title="'+esc(u.label)+'">'+esc(u.label.replace(/\.zip$/,''))+'</a>').join('');
  }
  const urls=x.subscription_urls||[];
  if(urls.length===1)return '<button class="btn primary" type="button" data-copy="'+esc(urls[0].url)+'">复制订阅地址</button>';
  return '<span class="copy-label">复制</span>'+urls.slice(0,4).map(u=>'<button class="btn route-btn" type="button" data-copy="'+esc(u.url)+'" title="'+esc(u.format_label)+' · 约 '+fmt(u.rule_count||0)+' 条"><i class="dot '+routeState(x,u.url)+'"></i>'+esc(u.label)+'</button>').join('')+(urls.length>4?'<span class="copy-label">等 '+urls.length+' 个</span>':'');
}
function metaLine(x){
  const item=liveOf(x);
  const parts=['<span class="star-count" title="GitHub Stars">★ '+fmt(item.stars)+'</span>'+(x.region==='regional'?'<span class="tag warn" title="仅面向特定语种地区，排序权重 ×'+esc(x.sort_weight)+'">排序降权</span>':''),esc((x.repository||'').replace('https://github.com/','')),esc(x.subcategory),esc(pushText(x))];
  return parts.join(' · ');
}
function card(x){
  const item=liveOf(x),active=favs().includes(x.id),subs=x.subscription_urls||[];
  const line=canUse(x)?health(x):{key:'unknown',text:x.status==='needs_review'?'待核验 · 不提供入口':'不提供入口'};
  const download=(x.download_urls||[])[0];
  const count=isModule(x)?'版本 '+esc((x.release||{}).tag||'—')+(download&&Number.isFinite(Number(download.size))?' · '+esc((Number(download.size)/1048576).toFixed(1))+' MB':''):'规则地址 '+subs.length+' 个 · 最多约 '+fmt(x.max_rules||0)+' 条 · '+esc(subs.map(u=>u.format_label).filter((v,i,a)=>a.indexOf(v)===i).join(' / '));
  return '<article class="source-item ranked" data-id="'+esc(x.id)+'" data-verification="'+esc(x.verification_status||'')+'" data-copy-eligible="'+String(canUse(x))+'">'+
    '<span class="rank-badge" title="按 Star × 地区权重实时排序">#'+esc(item.rank)+'</span>'+
    '<div class="source-top"><div class="source-heading"><h3><a href="./source.html?id='+enc(x.id)+'">'+esc(x.name)+'</a></h3><div class="subline">'+metaLine(x)+'</div></div>'+
    '<span class="source-health '+line.key+'"><i class="dot"></i>'+esc(line.text)+'</span></div>'+
    '<p class="source-summary">'+esc(x.summary||x.category||'暂无补充说明')+'</p>'+
    '<p class="source-meta-note"><b>适合：</b>'+esc(x.use_case||'—')+(x.tools&&x.tools.length?'<br><b>可用于：</b>'+esc(x.tools.join('、')):'')+'</p>'+
    '<div class="source-tags">'+tag(TYPE_LABEL[x.resource_type]||x.resource_type,isModule(x)?'blue':'')+tags(x)+'</div>'+
    '<div class="source-meta-note">'+count+'</div>'+
    '<div class="source-actions">'+actions(x)+'<a class="btn" href="./source.html?id='+enc(x.id)+'">详情</a>'+
    '<button class="btn fav-btn" type="button" data-fav="'+esc(x.id)+'" aria-pressed="'+String(active)+'" aria-label="'+(active?'取消收藏 '+esc(x.name):'收藏 '+esc(x.name))+'">'+(active?'已收藏':'收藏')+'</button></div></article>';
}
const countBy=(items,keyOf)=>items.reduce((counts,x)=>{const k=keyOf(x);counts[k]=(counts[k]||0)+1;return counts},{});
function chip(label,count,active,attrs){return '<button type="button" class="chip" aria-pressed="'+String(active)+'"'+attrs+'>'+esc(label)+'<span class="n">'+count+'</span></button>'}
function matchQuery(x,q){if(!q)return true;return [x.name,x.summary,x.use_case,(x.tools||[]).join(' '),x.subcategory,x.region_label,x.repository,x.category,x.notes,x.review?.license_label].join(' ').toLowerCase().includes(q)}
function baseFilter(){
  const q=ui.q.trim().toLowerCase();
  return all.filter(x=>matchQuery(x,q)&&(!ui.hideRegional||x.region!=='regional')&&(!ui.onlyUsable||canUse(x)));
}
function renderChips(){
  const base=baseFilter();
  const typePool=ui.group?base.filter(x=>(x.category_group||x.category)===ui.group):base;
  const groupPool=ui.type?base.filter(x=>x.resource_type===ui.type):base;
  $('typeChips').innerHTML=TYPE_FILTERS.map(([key,label])=>chip(label,key?typePool.filter(x=>x.resource_type===key).length:typePool.length,ui.type===key,' data-type="'+key+'"')).join('');
  const groups=countBy(groupPool,x=>x.category_group||x.category);
  const ordered=GROUP_ORDER.filter(k=>groups[k]).concat(Object.keys(groups).filter(k=>!GROUP_ORDER.includes(k)));
  $('categoryChips').innerHTML=[['','全部']].concat(ordered.map(k=>[k,k])).map(([key,label])=>chip(label,key?groups[key]:groupPool.length,ui.group===key,' data-group="'+esc(key)+'"')).join('');
}
function filtered(){
  const q=ui.q.trim().toLowerCase();
  const items=all.filter(x=>matchQuery(x,q)&&(!ui.hideRegional||x.region!=='regional')&&(!ui.onlyUsable||canUse(x))&&(!ui.type||x.resource_type===ui.type)&&(!ui.group||(x.category_group||x.category)===ui.group));
  if(ui.sort==='pushed')return items.sort((a,b)=>String(liveOf(b).pushedAt||'').localeCompare(String(liveOf(a).pushedAt||'')));
  if(ui.sort==='name')return items.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  return items.sort((a,b)=>liveOf(a).rank-liveOf(b).rank);
}
function render(){
  const items=filtered(),filtering=Boolean(ui.q.trim())||Boolean(ui.type)||Boolean(ui.group)||ui.hideRegional||ui.onlyUsable;
  renderChips();
  const clear=$('clearFilters');
  if(clear)clear.hidden=!filtering;
  $('resultCount').textContent=filtering?'符合条件 '+items.length+' 条':'共 '+all.length+' 条 · '+usableCount+' 个可用入口';
  $('catalogRows').innerHTML=items.length?items.map(card).join(''):'<div class="empty">没有找到匹配项目，试试更短的关键词或清空筛选。</div>';
}
function renderTop(){
  const host=$('topList');
  if(!host)return;
  host.innerHTML=all.slice(0,10).map(x=>'<a class="top-row" href="./source.html?id='+enc(x.id)+'"><b>'+String(liveOf(x).rank).padStart(2,'0')+'</b><span>'+esc(x.name)+'</span><em>★ '+fmt(liveOf(x).stars)+'</em></a>').join('');
}
function resetFilters(){
  Object.assign(ui,{q:'',type:'',group:'',sort:'stars',hideRegional:false,onlyUsable:false});
  $('search').value='';$('sort').value='stars';
  $('hideRegional').checked=false;$('onlyUsable').checked=false;
  render();
}
$('typeChips').addEventListener('click',e=>{const b=e.target.closest('[data-type]');if(!b)return;ui.type=b.dataset.type;render()});
$('categoryChips').addEventListener('click',e=>{const b=e.target.closest('[data-group]');if(!b)return;ui.group=b.dataset.group;render()});
$('hideRegional').addEventListener('change',e=>{ui.hideRegional=e.target.checked;render()});
$('onlyUsable').addEventListener('change',e=>{ui.onlyUsable=e.target.checked;render()});
$('clearFilters').addEventListener('click',resetFilters);
$('sort').addEventListener('change',e=>{ui.sort=e.target.value;render()});
$('search').addEventListener('input',e=>{ui.q=e.target.value;render()});
$('quickSearch').addEventListener('submit',e=>{e.preventDefault();render();document.getElementById('catalog').scrollIntoView({behavior:'smooth'})});
$('catalogRows').addEventListener('click',async e=>{
  const fav=e.target.closest('[data-fav]');
  if(fav){const id=fav.dataset.fav,ok=toggleFav(id);render();if(!ok){const target=[...document.querySelectorAll('[data-fav]')].find(x=>x.dataset.fav===id);if(target)target.textContent='保存失败：请检查浏览器存储'}return}
  const b=e.target.closest('[data-copy]');if(!b)return;
  const original=b.innerHTML,ok=await GKDCopy.writeText(b.dataset.copy);
  b.classList.toggle('is-done',ok);b.textContent=ok?'已复制':'复制失败，请手动复制';
  if(ok)setTimeout(()=>{if(b.isConnected){b.classList.remove('is-done');b.innerHTML=original}},1600);
});
$('today').textContent=new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'});
Promise.all([
  fetch('./data/sources.json').then(r=>{if(!r.ok)throw Error();return r.json()}),
  fetch('./status/status.json').then(r=>r.ok?r.json():{results:[]}).catch(()=>({results:[]}))
]).then(([d,s])=>{
  all=d;states=s.results||[];
  live=ABH.rankCatalog(all,states);
  all.sort((a,b)=>live.get(a.id).rank-live.get(b.id).rank);
  usableCount=all.filter(canUse).length;
  const pending=all.filter(x=>x.status==='needs_review').length;
  const modules=all.filter(isModule),subs=all.filter(x=>!isModule(x));
  const entries=all.filter(canUse).reduce((n,x)=>n+(x.subscription_urls||[]).length+(x.download_urls||[]).length,0);
  $('moduleCount').textContent=modules.length;
  $('subCount').textContent=subs.length;
  $('entryCount').textContent=entries;
  $('failedCount').textContent=all.filter(x=>ABH.health(x,live.get(x.id).state).key==='bad').length;
  $('catalogSummary').textContent=all.length+' 个条目 · '+usableCount+' 个可用入口 · '+pending+' 个待核验 · '+modules.length+' 个 Root 模块与应用 · '+subs.length+' 个规则订阅';
  renderTop();render();
}).catch(()=>{$('catalogRows').innerHTML='<div class="empty">目录加载失败，请稍后重试。</div>';$('catalogSummary').textContent='目录数据加载失败';});
