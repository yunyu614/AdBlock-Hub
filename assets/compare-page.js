const $=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let sources=[],statesById=new Map(),live=new Map();
const val=v=>v===undefined||v===null||v===""?"未知":String(v);
const STATUS={listed:"已收录可用",needs_review:"许可证待核验",archived:"已归档",restricted:"限制传播",broken:"入口异常"};
const VERIFY={verified:"入口已验证",needs_review:"待核验"};
const AUTHOR={restricted:"作者明确限制传播",not_stated:"未发现明确传播限制",unknown:"传播限制待核验"};
const day=v=>v?String(v).slice(0,10):"未记录";
const liveOf=x=>live.get(x.id)||{rank:x.rank,stars:Number(x.stars||0),pushedAt:x.pushed_at||""};
function entryStatus(x){
  const state=statesById.get(x.id)||null;
  if(state&&state.repo_metadata&&state.repo_metadata.archived)return "上游已归档";
  const health=ABH.health(x,state);
  if(!health.total)return "未检测 / 无登记入口";
  if(health.key==="bad")return health.bad+" 条入口异常";
  if(health.key==="unknown")return health.unknown+" 条入口未确认";
  return "登记入口正常";
}
function draw(){
  const selected=["a","b","c"].map(id=>$(id).value),ids=selected.filter(Boolean);
  if(new Set(ids).size!==ids.length){$("result").innerHTML='<div class="hub-note">请不要重复选择同一个项目。</div>';return}
  if(ids.length<2){$("result").innerHTML='<div class="hub-empty">请选择至少两个项目开始对比。</div>';syncUrl(selected);return}
  const picked=ids.map(id=>sources.find(x=>x.id===id)).filter(Boolean);
  const rows=[
    ["资源类型",x=>x.resource_type==="module"?"Root 模块 / 应用":"规则订阅"],
    ["分类",x=>[x.category_group,x.category].filter((v,i,a)=>v&&a.indexOf(v)===i).join(" · ")],
    ["入口状态",x=>STATUS[x.status]||x.status],
    ["入口核验",x=>VERIFY[x.verification_status]||x.verification_status],
    ["许可证",x=>x.review?.license_label||x.review?.license_status],
    ["作者传播限制",x=>AUTHOR[x.review?.author_restriction]||x.review?.author_restriction],
    ["风险提示",x=>(x.review?.risk_flags||[]).join("；")||"未记录"],
    ["全站名次",x=>"#"+liveOf(x).rank],
    ["GitHub Star",x=>Number(liveOf(x).stars).toLocaleString()],
    ["最近推送",x=>day(liveOf(x).pushedAt)],
    ["订阅地址数量",x=>(x.subscription_urls||[]).length],
    ["下载入口数量",x=>(x.download_urls||[]).length],
    ["入口检测",entryStatus],
    ["项目说明",x=>x.notes||x.summary||"未记录"]
  ];
  const table='<div class="hub-tablewrap compare-table"><table class="hub-table"><thead><tr><th>比较项目</th>'+picked.map(x=>'<th>'+esc(x.name)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(([label,fn])=>'<tr><th>'+label+'</th>'+picked.map(x=>'<td>'+esc(val(fn(x)))+'</td>').join("")+'</tr>').join("")+'<tr><th>上游仓库</th>'+picked.map(x=>'<td>'+(x.repository?'<a href="'+esc(x.repository)+'" target="_blank" rel="noopener">打开仓库 ↗</a>':'作者禁止传播 · 不提供直链')+'</td>').join("")+'</tr></tbody></table></div>';
  const cards='<div class="compare-cards">'+picked.map(x=>'<article class="compare-card"><h3>'+esc(x.name)+'</h3>'+rows.map(([label,fn])=>'<div class="compare-field"><strong>'+esc(label)+'</strong><span>'+esc(val(fn(x)))+'</span></div>').join("")+'<div class="compare-field"><strong>上游仓库</strong><span>'+(x.repository?'<a href="'+esc(x.repository)+'" target="_blank" rel="noopener">打开仓库 ↗</a>':'作者禁止传播 · 不提供直链')+'</span></div></article>').join("")+'</div>';
  $("result").innerHTML=table+cards;
  syncUrl(selected);
}
function syncUrl(ids){
  try{
    const url=new URL(location.href);
    ["a","b","c"].forEach((key,index)=>{const value=(ids||[])[index];if(value)url.searchParams.set(key,value);else url.searchParams.delete(key)});
    history.replaceState(null,"",url.pathname+url.search+url.hash);
  }catch(error){}
}
async function init(){
  try{
    const [a,b]=await Promise.all([fetch("./data/sources.json"),fetch("./status/status.json")]);
    if(!a.ok||!b.ok)throw Error();
    sources=await a.json();
    const st=await b.json();
    const results=st.results||[];
    statesById=new Map(results.map(x=>[x.id,x]));
    live=ABH.rankCatalog(sources,results);
    for(const id of ["a","b","c"])for(const x of sources){const o=document.createElement("option");o.value=x.id;o.textContent=x.name;$(id).appendChild(o)}
    const params=new URLSearchParams(location.search);
    for(const id of ["a","b","c"]){const value=params.get(id);if(value&&sources.some(x=>x.id===value))$(id).value=value}
    if(["a","b","c"].some(id=>$(id).value))draw();
  }catch(e){$("result").innerHTML='<div class="hub-empty">项目数据加载失败，请稍后重试。</div>'}
}
$("compare").addEventListener("click",draw);
["a","b","c"].forEach(id=>$(id).addEventListener("change",draw));
$("reset").addEventListener("click",()=>{["a","b","c"].forEach(id=>$(id).value="");$("result").innerHTML='<div class="hub-empty">请选择至少两个项目开始对比。</div>';syncUrl(["","",""])});
init();
