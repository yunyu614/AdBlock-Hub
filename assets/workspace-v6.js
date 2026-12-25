(function(){
 const repo='https://github.com/yunyu614/AdBlock-Hub';
 const path=(location.pathname.split('/').pop()||'index.html').toLowerCase();
  // tone names map to the green / amber / coral icon tiles in site-v11.css.
  const groups=[
   {label:'工作台',tone:'green',items:[['index.html#catalog','资源目录','▦','home'],['source.html','资源详情','◫','source']]},
   {label:'数据管理',tone:'amber',items:[['compare.html','资源对比','⇄','compare'],['favorites.html','我的收藏','♡','favorites'],['export.html','数据导出','⤓','export']]},
   {label:'运行维护',tone:'green',items:[['status.html','运行状态','◉','status'],['history.html','维护历史','↻','history'],['feed.xml','RSS 维护动态','≋','feed']]},
   {label:'验证与说明',tone:'coral',items:[['candidates.html','验证记录','✓','candidates'],['guide.html','使用手册','▤','guide']]},
   {label:'项目与设置',tone:'',items:[['https://github.com/yunyu614/AdBlock-Hub#收录与验证原则','收录规则','✓','rules'],[repo,'GitHub 项目仓库','↗','github']]}
  ];
 const active=path==='index.html'?'home':(path==='feed.xml'?'feed':path.replace('.html',''));
 const pageTitles={home:'资源目录',source:'资源详情',compare:'资源对比',favorites:'我的收藏',export:'数据导出',status:'运行状态',history:'维护历史',candidates:'验证记录',guide:'使用手册'};
 const iconPaths={
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  source:'<path d="M5 3h14v18H5z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  candidates:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M8 10h5M10.5 7.5v5"/>',
  lineage:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 6H15.5M6 8.5v6a3.5 3.5 0 0 0 3.5 3.5H15.5"/>',
  compare:'<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>',
  favorites:'<path d="M20.8 8.8c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/>',
  status:'<path d="M3 12h4l2.2-6 4.6 12 2.2-6H21"/><circle cx="12" cy="12" r="9"/>',
  history:'<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
  feed:'<path d="M5 19h.01M5 12a7 7 0 0 1 7 7M5 5a14 14 0 0 1 14 14"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',
  guide:'<path d="M5 3h11l3 3v15H5z"/><path d="M15 3v4h4M8 11h8M8 15h8"/>',
  ecosystem:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M4.9 4.9l2.8 2.8m8.6 8.6 2.8 2.8m0-14.2-2.8 2.8m-8.6 8.6-2.8 2.8"/>',
  rules:'<path d="m5 12 4 4L19 6"/><circle cx="12" cy="12" r="9"/>',
  export:'<path d="M12 3v12m-5-5 5 5 5-5M4 21h16"/>',
  github:'<path d="M9 19c-4.5 1.5-4.5-2.5-6-3m12 6v-3.9a3.4 3.4 0 0 0-.9-2.7c3-.3 6.1-1.5 6.1-6.7a5.2 5.2 0 0 0-1.4-3.6 4.8 4.8 0 0 0-.1-3.6S17.5 1.2 15 3a13.2 13.2 0 0 0-6 0C6.5 1.2 4.3 2.5 4.3 2.5a4.8 4.8 0 0 0-.1 3.6A5.2 5.2 0 0 0 2.8 9.7c0 5.2 3.1 6.4 6.1 6.7A3.4 3.4 0 0 0 8 19v3"/>'
 };
 const iconSvg=key=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(iconPaths[key]||iconPaths.source)+'</svg>';
  // Shield with a crossbar: the hub blocks ads.
  const mark='<span class="workspace-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6l-7-3Z" stroke="currentColor"/><path d="m9 12 2 2 4-4" stroke="#cf5a34"/></svg></span>';
  const brand='<a class="workspace-brand" href="./">'+mark+'<span><span class="brand-name">去广告资源中心</span><small class="brand-subtitle">Root 模块与规则订阅索引</small></span></a>';
  // Outline star (Phosphor Icons, MIT) so the Star buttons stay quiet.
  const star='<svg viewBox="0 0 256 256" aria-hidden="true" focusable="false"><path d="M243,96a20.33,20.33,0,0,0-17.74-14l-56.59-4.57L146.83,24.62a20.36,20.36,0,0,0-37.66,0L87.35,77.44,30.76,82A20.45,20.45,0,0,0,19.1,117.88l43.18,37.24-13.2,55.7A20.37,20.37,0,0,0,79.57,233L128,203.19,176.43,233a20.39,20.39,0,0,0,30.49-22.15l-13.2-55.7,43.18-37.24A20.43,20.43,0,0,0,243,96ZM172.53,141.7a12,12,0,0,0-3.84,11.86L181.58,208l-47.29-29.08a12,12,0,0,0-12.58,0L74.42,208l12.89-54.4a12,12,0,0,0-3.84-11.86L41.2,105.24l55.4-4.47a12,12,0,0,0,10.13-7.38L128,41.89l21.27,51.5a12,12,0,0,0,10.13,7.38l55.4,4.47Z"/></svg>';
 const aside=document.createElement('aside');aside.className='workspace-sidebar';aside.id='workspace-sidebar';aside.setAttribute('aria-label','主导航');
  aside.innerHTML='<div class="workspace-sidebar-brand">'+brand+'</div><nav class="workspace-nav">'+groups.map(g=>'<section class="workspace-nav-group" data-tone="'+g.tone+'"><div class="workspace-nav-label">'+g.label+'</div>'+g.items.map(([href,label,icon,key])=>'<a href="'+href+'" '+(key===active?'aria-current="page"':'')+'><span class="nav-icon">'+iconSvg(key)+'</span><span>'+label+'</span></a>').join('')+'</section>').join('')+'</nav><div class="workspace-sidebar-foot">独立社区索引 · 与各上游作者无隶属关系<br>数据以公开仓库与作者声明为准</div>';
 const top=document.createElement('header');top.className='workspace-topbar';top.innerHTML='<button class="workspace-menu-button" type="button" aria-label="打开站点导航菜单" aria-expanded="false" aria-controls="workspace-sidebar"><span class="menu-glyph" aria-hidden="true"><i></i><i></i><i></i></span><span class="menu-label">导航菜单</span></button>'+brand+'<div class="workspace-top-actions"><a href="./">工作台</a><a class="workspace-github workspace-star-cta" data-star-cta href="'+repo+'" target="_blank" rel="noopener noreferrer" aria-label="在 GitHub 打开项目并点 Star">'+star+'<span class="workspace-star-full">给项目 Star</span><span class="workspace-star-short">Star</span><span class="star-cta-arrow" aria-hidden="true">↗</span></a></div>';
 top.insertAdjacentHTML('afterbegin','<div class="workspace-crumb" aria-current="page">'+(pageTitles[active]||'去广告资源中心')+'</div>');
 const overlay=document.createElement('div');overlay.className='workspace-overlay';overlay.setAttribute('aria-hidden','true');
 document.body.insertBefore(aside,document.body.firstChild);document.body.insertBefore(top,document.body.firstChild);document.body.appendChild(overlay);
 const button=top.querySelector('button');
 aside.setAttribute('aria-hidden',String(window.innerWidth<=720));
 aside.inert=window.innerWidth<=720;
 function close(){document.body.classList.remove('workspace-menu-open');button.setAttribute('aria-expanded','false');const mobile=window.innerWidth<=720;aside.setAttribute('aria-hidden',String(mobile));aside.inert=mobile;document.body.style.overflow='';if(aside.contains(document.activeElement))button.focus();}
 button.addEventListener('click',()=>{const open=!document.body.classList.contains('workspace-menu-open');if(open){document.body.classList.add('workspace-menu-open');document.body.style.overflow='hidden';aside.setAttribute('aria-hidden','false');aside.inert=false;button.setAttribute('aria-expanded','true');const first=aside.querySelector('a');if(first)first.focus()}else close()});
 overlay.addEventListener('click',close);
 document.addEventListener('keydown',e=>{
  const isOpen=document.body.classList.contains('workspace-menu-open');
  if(e.key==='Escape'&&isOpen){close();return}
  if(e.key!=='Tab'||!isOpen)return;
  const focusable=[...aside.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length);
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 });
 aside.addEventListener('click',e=>{if(e.target.closest('a')&&innerWidth<=720){close();button.focus()}});
 window.addEventListener('resize',()=>{if(innerWidth>720){close()}else if(!document.body.classList.contains('workspace-menu-open')){aside.setAttribute('aria-hidden','true');aside.inert=true}});

 // Homepage feature card: visible until the visitor dismisses it.
 if(path==='index.html'){
  let dismissed=false;
  try{dismissed=localStorage.getItem('adblock-hub-star-guide-dismissed-v1')==='1'}catch(_){}
  const stats=document.querySelector('.dashboard-stats');
  if(stats&&!dismissed){
   const card=document.createElement('section');
   card.className='star-guide-card';
   card.setAttribute('aria-labelledby','star-guide-title');
    card.innerHTML='<div class="star-guide-icon" aria-hidden="true">'+star+'</div><div class="star-guide-copy"><span class="star-guide-eyebrow">支持项目</span><h2 id="star-guide-title">觉得这个去广告索引有帮助？</h2><p>点亮一颗 GitHub Star，支持项目持续维护，也方便以后从 GitHub 找回来。</p><small>Star 操作会在 GitHub 页面完成，不会自动替你操作。</small></div><div class="star-guide-actions"><a class="star-guide-button" data-star-cta href="'+repo+'" target="_blank" rel="noopener noreferrer">去 GitHub 点 Star <span aria-hidden="true">↗</span></a><button class="star-guide-dismiss" type="button" aria-label="关闭 Star 引导">稍后再说</button></div>';
   stats.insertAdjacentElement('afterend',card);
   card.querySelector('.star-guide-dismiss').addEventListener('click',()=>{
    card.remove();
    try{localStorage.setItem('adblock-hub-star-guide-dismissed-v1','1')}catch(_){}
   });
  }
 }
})();
