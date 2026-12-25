(function(global){
  "use strict";

  function snapshot(states,id){
    return (states||[]).find(item=>item&&item.id===id)||null;
  }

  function repoMeta(state){
    const meta=state&&state.repo_metadata;
    return meta&&meta.ok?meta:null;
  }

  function stars(source,state){
    const meta=repoMeta(state);
    const value=meta&&Number.isFinite(Number(meta.stars))?Number(meta.stars):Number(source.stars||0);
    return Math.max(0,value);
  }

  function pushedAt(source,state){
    const meta=repoMeta(state);
    return (meta&&meta.pushed_at)||source.pushed_at||"";
  }

  function routes(source){
    return [
      ...(source.subscription_urls||[]).map(item=>({type:"subscription",entry:item})),
      ...(source.download_urls||[]).map(item=>({type:"download",entry:item}))
    ];
  }

  function isUsable(source){
    return source.status==="listed"&&source.verification_status==="verified"&&routes(source).length>0;
  }

  function health(source,state){
    const list=routes(source);
    if(!list.length)return {key:"none",text:"无登记入口",total:0,bad:0,unknown:0};
    const checks=(state&&state.checks)||[];
    const byUrl=new Map(checks.map(item=>[item.url,item]));
    let bad=0,unknown=0;
    for(const route of list){
      const check=byUrl.get(route.entry.url);
      if(!check||(check.ok!==true&&check.ok!==false)||(check.ok===false&&check.availability==="unknown"))unknown+=1;
      else if(check.ok===false)bad+=1;
    }
    if(bad)return {key:"bad",text:bad+" 条入口异常",total:list.length,bad,unknown};
    if(unknown)return {key:"unknown",text:unknown+" 条入口未确认",total:list.length,bad:0,unknown};
    return {key:"ok",text:list.length+" 条入口正常",total:list.length,bad:0,unknown:0};
  }

  function rankCatalog(sources,states){
    const stateById=new Map((states||[]).map(item=>[item.id,item]));
    const rows=(sources||[]).map(source=>{
      const state=stateById.get(source.id)||null;
      const liveStars=stars(source,state);
      const weight=Number.isFinite(Number(source.sort_weight))&&Number(source.sort_weight)>0?Number(source.sort_weight):1;
      return {
        source,
        state,
        stars:liveStars,
        pushedAt:pushedAt(source,state),
        score:Math.round(liveStars*weight*1000)/1000
      };
    });
    rows.sort((a,b)=>{
      if(b.score!==a.score)return b.score-a.score;
      const byPush=String(b.pushedAt||"").localeCompare(String(a.pushedAt||""));
      if(byPush)return byPush;
      return String(a.source.id||"").localeCompare(String(b.source.id||""));
    });
    const result=new Map();
    rows.forEach((row,index)=>result.set(row.source.id,{rank:index+1,stars:row.stars,pushedAt:row.pushedAt,score:row.score,state:row.state}));
    return result;
  }

  global.ABH=Object.freeze({
    snapshot,
    repoMeta,
    stars,
    pushedAt,
    routes,
    isUsable,
    health,
    rankCatalog
  });
})(window);
