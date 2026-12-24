const $=id=>document.getElementById(id);
let all=[],states=[];
const favs=()=>GKDFavorites.read();
function toggleFav(id){return GKDFavorites.toggle(id).ok}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc=encodeURIComponent;

const TYPE_FILTERS=[['','全部'],['module','Root 模块'],['subscription','规则订阅']];
const TYPE_LABEL={module:'Root 模块',subscription:'规则订阅',app:'Root 应用'};
const ui={q:'',type:'',group:'',sort:'default'};

const snapshot=id=>states.find(v=>v.id===id)||{};
function canUse(x){return x.status==='listed'&&x.verification_status==='verified'&&(x.subscription_urls||[]).length+(x.download_urls||[]).length>0}
function isModule(x){return x.resource_type==='module'}
function daysSince(iso){if(!iso)return null;const t=Date.parse(iso);return Number.isNaN(t)?null:Math.floor((Date.now()-t)/86400000)}
function rel(days){if(days===null)return '推送时间未知';if(days<=0)return '今天';if(days<30)return days+' 天前';if(days<345)return Math.round(days/30)+' 个月前';return (Math.round(days/36.5)/10)+' 年前'}
function routeState(x,url){const c=(snapshot(x.id).checks||[]).find(v=>v.url===url)||{};return c.ok===true?'ok':c.ok===false?'bad':'none'}
function health(x){
  const routes=[...(x.subscription_urls||[]),...(x.download_urls||[])];
  if(!routes.length)return {key:'none',text:'无登记入口',total:0,bad:0};
  const bad=routes.filter(u=>routeState(x,u.url)==='bad').length;
  const unknown=routes.filter(u=>routeState(x,u.url)==='none').length;
  if(bad)return {key:'bad',text:bad+' 条入口异常',total:routes.length,bad};
  if(unknown)return {key:'unknown',text:unknown+' 条入口未确认',total:routes.length,bad:0};
  return {key:'ok',text:routes.length+' 条入口正常',total:routes.length,bad:0};
}
function pushNote(x){
  const meta=snapshot(x.id).repo_metadata||{};
  if(meta.archived)return '仓库已归档';
  const days=daysSince(meta.pushed_at);
  if(days===null)return '推送时间未知';
  if(days>=180)return '<span class="stale">超过半年未推送</span>';
  return rel(days)+'推送';
}
function tag(text,tone){return '<span class="tag'+(tone?' '+tone:'')+'">'+esc(text)+'</span>'}
function tags(x){
  const out=[],review=x.review||{};
  if(x.recommendation_status==='recommended')out.push(tag('推荐','ok'));
  else if(x.recommendation_status==='caution')out.push(tag('需谨慎','warn'));
  if(x.status!=='listed')out.push(tag(x.status==='archived'?'已归档':'待核验','warn'));
  const pending=!review.license_status||review.license_status==='unknown';
  out.push(tag(pending?'许可证待核验':'许可证 '+String(review.license_label).split(/[（(]/)[0].trim(),pending?'':'ok'));
  (x.special_badges||[]).filter(b=>b!=='许可证待核验').slice(0,2).forEach(b=>out.push(tag(b)));
  return out.join('');
}
function fmt(n){return n>=1000000?(n/1000000).toFixed(1)+'M':n>=10000?(n/1000).toFixed(1)+'万':String(n)}
function actions(x){
  if(!canUse(x))return '<span class="lock-note">仍在核验，暂不提供入口</span>';
  if(isModule(x)){
    const d=x.download_urls||[];
    if(d.length===1)return '<a class="btn primary" href="'+esc(d[0].url)+'" target="_blank" rel="noopener">下载 '+esc(x.release?.tag||'模块')+' ↗</a>';
    return '<span class="copy-label">下载</span>'+d.map(u=>'<a class="btn route-btn" href="'+esc(u.url)+'" target="_blank" rel="noopener" title="'+esc(u.label)+'">'+esc(u.label.replace(/\.zip$/,''))+'</a>').join('');
  }
  const urls=x.subscription_urls||[];
  if(urls.length===1)return '<button class="btn primary" type="button" data-copy="'+esc(urls[0].url)+'">复制订阅地址</button>';
  return '<span class="copy-label">复制</span>'+urls.map(u=>'<button class="btn route-btn" type="button" data-copy="'+esc(u.url)+'" title="'+esc(u.format_label)+' · 约 '+fmt(u.rule_count||0)+' 条"><i class="dot '+routeState(x,u.url)+'"></i>'+esc(u.label)+'</button>').join('');
}
function card(x){
  const line=health(x),active=favs().includes(x.id),subs=x.subscription_urls||[];
  const meta=esc((x.repository||'').replace('https://github.com/',''))+' · '+esc(x.category)+' · ★ '+fmt(x.stars||0)+' · '+pushNote(x);
  const count=isModule(x)?'发布包 '+((x.release||{}).tag||'')+' · '+(x.download_urls||[]).length+' 个下载入口':subs.length+' 个规则地址 · 最大约 '+fmt(Math.max(0,...subs.map(u=>u.rule_count||0)))+' 条';
  return '<article class="source-item" data-id="'+esc(x.id)+'" data-verification="'+esc(x.verification_status||'')+'" data-copy-eligible="'+String(canUse(x))+'">'+
    '<div class="source-top"><div class="source-heading"><h3><a href="./source.html?id='+enc(x.id)+'">'+esc(x.name)+'</a></h3><div class="subline">'+meta+'</div></div>'+
    (x.status==='listed'?'<span class="source-health '+line.key+'"><i class="dot"></i>'+esc(line.text)+'</span>':'')+'</div>'+
    '<p class="source-summary">'+esc(x.summary||x.category||'暂无补充说明')+'</p>'+
    '<div class="source-tags">'+tag(TYPE_LABEL[x.resource_type]||x.resource_type,isModule(x)?'blue':'')+tags(x)+'</div>'+
    '<div class="source-meta-note">'+esc(count)+'</div>'+
    '<div class="source-actions">'+actions(x)+'<a class="btn" href="./source.html?id='+enc(x.id)+'">详情</a>'+
    '<button class="btn fav-btn" type="button" data-fav="'+esc(x.id)+'" aria-pressed="'+String(active)+'" aria-label="'+(active?'取消收藏 '+esc(x.name):'收藏 '+esc(x.name))+'">'+(active?'已收藏':'收藏')+'</button></div></article>';
}
const countBy=(items,keyOf)=>items.reduce((counts,x)=>{const k=keyOf(x);counts[k]=(counts[k]||0)+1;return counts},{});
function chip(label,count,active,attrs){return '<button type="button" class="chip" aria-pressed="'+String(active)+'"'+attrs+'>'+esc(label)+'<span class="n">'+count+'</span></button>'}
function renderChips(){
  const byType=all.filter(x=>!ui.group),byGroup=all.filter(x=>!ui.type);
  $('typeChips').innerHTML=TYPE_FILTERS.map(([key,label])=>chip(label,key?byType.filter(x=>x.resource_type===key).length:byType.length,ui.type===key,' data-type="'+key+'"')).join('');
  const groups=countBy(byGroup,x=>x.category_group||x.category);
  $('categoryChips').innerHTML=[['','全部']].concat(Object.entries(groups).sort((a,b)=>b[1]-a[1]).map(([k])=>[k,k])).map(([key,label])=>chip(label,key?groups[key]:byGroup.length,ui.group===key,' data-group="'+esc(key)+'"')).join('');
}
function filtered(){
  const q=ui.q.trim().toLowerCase();
  const items=all.filter(x=>(!ui.type||x.resource_type===ui.type)&&(!ui.group||(x.category_group||x.category)===ui.group)&&(!q||[x.name,x.summary,x.repository,x.notes,x.category,x.review?.license_label].join(' ').toLowerCase().includes(q)));
  if(ui.sort==='stars')return items.sort((a,b)=>(b.stars||0)-(a.stars||0));
  if(ui.sort==='pushed')return items.sort((a,b)=>String((snapshot(b.id).repo_metadata||{}).pushed_at||'').localeCompare(String((snapshot(a.id).repo_metadata||{}).pushed_at||'')));
  if(ui.sort==='name')return items.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  return items.sort((a,b)=>(b.recommendation_status==='recommended')-(a.recommendation_status==='recommended')||(b.stars||0)-(a.stars||0));
}
function render(){
  const items=filtered(),filtering=Boolean(ui.q.trim())||Boolean(ui.type)||Boolean(ui.group);
  renderChips();
  $('resultCount').textContent=filtering?'符合条件 '+items.length+' 条':'共 '+items.length+' 个已验证项目，推荐项排在前面';
  $('catalogRows').innerHTML=items.length?items.map(card).join(''):'<div class="empty">没有找到匹配项目，试试更短的关键词。</div>';
}
$('typeChips').addEventListener('click',e=>{const b=e.target.closest('[data-type]');if(!b)return;ui.type=b.dataset.type;render()});
$('categoryChips').addEventListener('click',e=>{const b=e.target.closest('[data-group]');if(!b)return;ui.group=b.dataset.group;render()});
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
  fetch('./data/sources.json').then(r=>r.json()),
  fetch('./status/status.json').then(r=>r.json()).catch(()=>({results:[]}))
]).then(([d,s])=>{
  all=d;states=s.results||[];
  const modules=d.filter(isModule),subs=d.filter(x=>!isModule(x));
  const entries=d.filter(canUse).reduce((n,x)=>n+(x.subscription_urls||[]).length+(x.download_urls||[]).length,0);
  $('moduleCount').textContent=modules.length;
  $('subCount').textContent=subs.length;
  $('entryCount').textContent=entries;
  $('failedCount').textContent=d.filter(x=>health(x).key==='bad').length;
  $('catalogSummary').textContent=d.length+' 个已验证项目 · '+modules.length+' 个 Root 模块 · '+subs.length+' 个规则订阅 · '+entries+' 条可用入口';
  render();
}).catch(()=>$('catalogRows').innerHTML='<div class="empty">目录加载失败，请稍后重试。</div>');
