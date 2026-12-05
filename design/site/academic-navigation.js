(() => {
 const host=document.querySelector('#academic-content'),root=host?.shadowRoot||host;if(!root)return;
 const header=document.querySelector('main > .site-header');
 const hero=document.querySelector('.hero');
 let selectNavigationLink;
 if(header&&hero){
  header.classList.add('has-floating-nav');
  const nav=header.querySelector('nav');
  const links=[...header.querySelectorAll('a[href^="#"]')];
  const sections=links.map(link=>root.querySelector(link.hash));
  let frame=0, current=-1, needsResize=true, clicked=-1, settleTimer;
  function updateNavigation(){
   frame=0;
   const floating=scrollY>12;
   const navBottom=nav.getBoundingClientRect().bottom;
   header.classList.toggle('is-floating',floating);
   let active=-1;
   if(clicked>=0)active=clicked;
   else if(floating&&hero.getBoundingClientRect().bottom<=navBottom+8){
    const readingLine=navBottom+90;
    sections.forEach((section,index)=>{
     if(section?.getBoundingClientRect().top<=readingLine)active=index;
    });
    // The last section can be too short to reach the reading line.
    const last=sections.at(-1);
    const viewport=document.documentElement;
    if(last && last.getBoundingClientRect().top<viewport.clientHeight &&
       scrollY+viewport.clientHeight>=viewport.scrollHeight-2)active=sections.length-1;
   }
   if(active!==current||needsResize){
    const selected=links[active];
    const anchor=selected||links[0];
    if(anchor){
     const navRect=nav.getBoundingClientRect();
     const linkRect=anchor.getBoundingClientRect();
     nav.style.setProperty('--selection-left',`${linkRect.left-navRect.left}px`);
     nav.style.setProperty('--selection-width',`${linkRect.width}px`);
    }
    nav.classList.toggle('moves-selection',active>=0&&(current>=0||clicked>=0)&&active!==current&&!needsResize);
    nav.classList.toggle('has-selection',Boolean(selected));
    needsResize=false;
   }
   if(active===current)return;
   links[current]?.removeAttribute('aria-current');
   links[active]?.setAttribute('aria-current','location');
   current=active;
  }
  function scheduleNavigation(){
   if(!frame)frame=requestAnimationFrame(updateNavigation);
  }
  function endSelection(){
   clearTimeout(settleTimer);
   if(clicked<0)return;
   clicked=-1;
   nav.classList.remove('click-selection');
   scheduleNavigation();
  }
  selectNavigationLink=anchor=>{
   const index=links.indexOf(anchor);
   if(index<0){endSelection();return;}
   clicked=index;
   nav.classList.add('click-selection');
   if(frame)cancelAnimationFrame(frame);
   updateNavigation();
   clearTimeout(settleTimer);
   settleTimer=setTimeout(endSelection,300);
  };
  addEventListener('scroll',()=>{
   if(clicked>=0){
    clearTimeout(settleTimer);
    settleTimer=setTimeout(endSelection,220);
   }
   scheduleNavigation();
  },{passive:true});
  addEventListener('popstate',endSelection);
  function refreshSelection(){
   needsResize=true;
   scheduleNavigation();
  }
  addEventListener('resize',refreshSelection);
  document.fonts?.addEventListener('loadingdone',refreshSelection);
  addEventListener('pageshow',scheduleNavigation);
  scheduleNavigation();
 }
 const positions=new Map();let serial=0,activeEntry,restoring=false,restoreVersion=0;
 function entry(){
  const state=history.state&&typeof history.state==='object'?history.state:{};
  if(state.__mayuEntry)return state.__mayuEntry;
  const id=String(performance.timeOrigin)+'-'+(++serial);
  history.replaceState({...state,__mayuEntry:id},'');return id;
 }
 function cancelRestore(){restoreVersion++;restoring=false;}
 function remember(){if(root===host&&!restoring&&history.state?.__mayuEntry===activeEntry)positions.set(activeEntry,[scrollX,scrollY]);}
 if(root===host){
  activeEntry=entry();
  addEventListener('scroll',remember,{passive:true});
  addEventListener('popstate',()=>{
   const destination=entry();if(destination===activeEntry)return;
   cancelRestore();activeEntry=destination;const saved=positions.get(destination);if(!saved)return;
   restoring=true;const token=restoreVersion;requestAnimationFrame(()=>{
    if(token!==restoreVersion||activeEntry!==destination)return;
    scrollTo({left:saved[0],top:saved[1],behavior:'instant'});
    requestAnimationFrame(()=>{if(token===restoreVersion&&activeEntry===destination){restoring=false;remember();}});
   });
  });
  addEventListener('hashchange',()=>{const destination=entry();if(destination!==activeEntry){cancelRestore();activeEntry=destination;}});
 }
 function go(hash,behavior,moveFocus=false){
  let id;try{id=decodeURIComponent(hash.slice(1))}catch{return false}
  const section=root.querySelector('#'+CSS.escape(id));if(!section)return false;
  section.scrollIntoView({behavior,block:'start'});
  if(moveFocus){
   const target=section.querySelector('h2,h3')||section;
   if(!target.hasAttribute('tabindex')){
    target.setAttribute('tabindex','-1');
    target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true});
   }
   target.focus({preventScroll:true});
  }
  return true;
 }
 document.addEventListener('click',e=>{
  const anchor=e.composedPath().find(n=>n instanceof HTMLAnchorElement);
  if(!anchor||!anchor.getAttribute('href')?.startsWith('#')||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const hash=anchor.getAttribute('href');
  const keyboard=e.detail===0;
  let id;try{id=decodeURIComponent(hash.slice(1))}catch{return}
  if(root.querySelector('#'+CSS.escape(id))){
   e.preventDefault();cancelRestore();remember();
   history.pushState(null,'',hash);if(root===host)activeEntry=entry();
   selectNavigationLink?.(anchor);
   go(hash,matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',keyboard);
  }
 });
 // Native fragments locate sections; saved offsets refine same-document history.
 // Shadow prototypes need an explicit bridge to their internal section IDs.
 if(root!==host)addEventListener('hashchange',()=>go(location.hash,'instant'));
 const navigation=performance.getEntriesByType('navigation')[0];
 // Fresh links resolve sections; reload and cross-document return use browser restoration.
 if(location.hash&&navigation?.type==='navigate')requestAnimationFrame(()=>go(location.hash,'instant'));
})();
