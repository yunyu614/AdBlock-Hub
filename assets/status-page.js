const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc=encodeURIComponent;
let sources=[],states=[],filter='';
const FILTERS=[['','全部'],['healthy','入口正常'],['failed','入口异常'],['unknown','未检测 / 无登记入口'],['archived','上游归档'],['stale','180 天未推送']];
function calc(x){
  const r=states.find(v=>v.id===x.id)||{},repo=r.repo_metadata||{};
  const entries=(r.checks||[]).filter(c=>c.type==='subscription'||c.type==='download');
  const fails=entries.filter(c=>!c.ok&&c.availability!=='unknown').length;
  const unknowns=entries.filter(c=>!c.ok&&c.availability==='unknown').length;
  const lineState=entries.length?(fails?'failed':unknowns?'unknown':'healthy'):'unknown';
  const days=repo.pushed_at?Math.floor((Date.now()-new Date(repo.pushed_at))/86400000):null;
  return {r,repo,entries,fails,unknowns,lineState,state:lineState,days};
}
const matches={
  '':()=>true,
  healthy:o=>o.lineState==='healthy',
  failed:o=>o.lineState==='failed',
  unknown:o=>o.lineState==='unknown',
  archived:o=>Boolean(o.repo.archived),
  stale:o=>o.days!==null&&o.days>=180
};
function rel(days){if(days===null)return '未知';if(days<=0)return '今天';if(days<30)return days+' 天前';if(days<345)return Math.round(days/30)+' 个月前';return (Math.round(days/36.5)/10)+' 年前'}
function chip(label,count,active,attrs){return '<button type="button" class="chip" aria-pressed="'+String(active)+'"'+attrs+'>'+esc(label)+'<span class="n">'+count+'</span></button>'}
function render(){
  const q=$('q').value.toLowerCase().trim(),s=$('sort').value;
  const rows=sources.map(x=>({x,...calc(x)}));
  const searched=rows.filter(o=>!q||[o.x.name,o.x.repository,o.x.notes,o.x.category,o.x.category_group,o.x.subcategory,o.x.review?.license_label].join(' ').toLowerCase().includes(q));
  const match=matches[filter]||matches[''];
  const shown=searched.filter(match);
  $('filterChips').innerHTML=FILTERS.map(([key,label])=>chip(label,searched.filter(matches[key]).length,filter===key,' data-line="'+key+'"')).join('');
  if(s==='failed')shown.sort((a,b)=>b.fails-a.fails||b.unknowns-a.unknowns||a.x.name.localeCompare(b.x.name,'zh-CN'));
  else if(s==='checked')shown.sort((a,b)=>String(b.r.checked_at||'').localeCompare(a.r.checked_at||''));
  else if(s==='pushed')shown.sort((a,b)=>String(b.repo.pushed_at||'').localeCompare(a.repo.pushed_at||''));
  else shown.sort((a,b)=>a.x.name.localeCompare(b.x.name,'zh-CN'));
  $('count').textContent=shown.length+' / '+sources.length+' 个项目';
  $('rows').innerHTML=shown.length?shown.map(o=>{
    const archived=Boolean(o.repo.archived);
    const label=o.lineState==='healthy'?'入口正常':o.lineState==='failed'?'入口异常':'未检测 / 无登记入口';
    const tone=o.lineState==='healthy'?'ok':o.lineState==='failed'?'bad':'muted';
    const push=archived?'<span class="stale">上游仓库已归档</span>':o.days===null?'推送时间未知':o.days>=180?'<span class="stale">超过 180 天未推送</span>':esc(rel(o.days))+'推送';
    return '<a class="listing-row" href="./source.html?id='+enc(o.x.id)+'"><div class="row-main"><b>'+esc(o.x.name)+'</b><span class="listing-meta">'+esc((o.x.repository||'不提供仓库链接').replace('https://github.com/',''))+' · '+esc(o.x.category_group||o.x.category)+'</span><span class="listing-note">'+o.entries.length+' 条入口，'+o.fails+' 条异常，'+o.unknowns+' 条未知 · '+push+'</span></div><span class="tag '+tone+'">'+label+'</span></a>';
  }).join(''):'<div class="empty">没有匹配的项目。</div>';
}
$('filterChips').addEventListener('click',e=>{const b=e.target.closest('[data-line]');if(!b)return;filter=b.dataset.line;render()});
['q','sort'].forEach(id=>$(id).addEventListener(id==='q'?'input':'change',render));
Promise.all([fetch('./data/sources.json').then(r=>{if(!r.ok)throw Error();return r.json()}),fetch('./status/status.json').then(r=>{if(!r.ok)throw Error();return r.json()})]).then(([a,b])=>{
  sources=a;states=b.results||[];
  const rows=a.map(x=>calc(x));
  $('total').textContent=a.length;
  $('healthy').textContent=rows.filter(x=>x.state==='healthy').length;
  $('failed').textContent=rows.filter(x=>x.state==='failed').length;
  $('archived').textContent=rows.filter(x=>x.repo.archived).length;
  $('checked').textContent='数据更新时间：'+(b.checked_at?new Date(b.checked_at).toLocaleString('zh-CN',{hour12:false}):'未知');
  render();
}).catch(()=>$('rows').innerHTML='<div class="empty">状态数据加载失败，请稍后重试。</div>');
