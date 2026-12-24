const $=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let sources=[],items=[];
function get(){return GKDFavorites.read()}
function save(ids){return GKDFavorites.write(ids)}
function action(x){
  const ok=x.status==="listed"&&x.verification_status==="verified";
  if(!ok)return "";
  if(x.resource_type==="module"){
    const url=(x.download_urls||[])[0]?.url||x.repository;
    return '<a class="btn primary" href="'+esc(url)+'" target="_blank" rel="noopener">下载模块</a>';
  }
  const url=(x.subscription_urls||[])[0]?.url;
  return url?'<button class="btn primary" data-copy="'+esc(url)+'">复制订阅</button>':"";
}
function render(){
  const q=$("q").value.trim().toLowerCase(),rows=items.filter(x=>[x.name,x.repository,x.notes,x.category,x.category_group].join(" ").toLowerCase().includes(q));
  $("count").textContent="显示 "+rows.length+" / "+items.length+" 项";
  $("list").innerHTML=rows.length?rows.map(x=>'<article class="fav-row"><div><h3>'+esc(x.name)+'</h3><p>'+esc(x.repository.replace("https://github.com/",""))+' · '+esc(x.category_group)+' · '+esc(x.category)+'</p><p>'+esc(x.notes||x.summary||"暂无补充说明")+'</p></div><div class="fav-actions"><a class="btn" href="./source.html?id='+encodeURIComponent(x.id)+'">查看详情</a>'+action(x)+'<button class="btn" data-remove="'+esc(x.id)+'">取消收藏</button></div></article>').join(""):'<div class="fav-empty">没有匹配的收藏项目。可以先到资源目录收藏感兴趣的项目。</div>'
}
$("q").addEventListener("input",render);
$("list").addEventListener("click",async e=>{const rm=e.target.closest("[data-remove]"),cp=e.target.closest("[data-copy]");if(rm){if(!save(get().filter(x=>x!==rm.dataset.remove))){$("count").textContent="保存失败：请检查浏览器存储";return}items=sources.filter(x=>get().includes(x.id));render()}if(cp){cp.textContent=await GKDCopy.writeText(cp.dataset.copy)?"已复制":"复制失败，请手动复制"}});
fetch("./data/sources.json").then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{sources=d;items=sources.filter(x=>get().includes(x.id));render()}).catch(()=>$("list").innerHTML='<div class="fav-empty">目录数据加载失败，暂时无法显示收藏。</div>');
