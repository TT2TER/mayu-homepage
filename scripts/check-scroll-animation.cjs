const {chromium}=require('/Users/ma/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const pageURL=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;

async function check(browser,mobile){
 const width=mobile?390:1440;
 const page=await browser.newPage({viewport:{width,height:mobile?844:1000},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pageURL);
 await page.waitForFunction(()=>document.querySelector('#scene').dataset.rendered==='true');
 await page.evaluate(()=>{
  const scene=document.querySelector('#scene'),header=document.querySelector('.site-header');
  window.scrollSamples=[];
  addEventListener('scroll',()=>{
   if(scrollY>16&&header.classList.contains('is-floating')){
    scrollSamples.push({y:scrollY,time:scene.dataset.idleTime,x:scene.dataset.idleX});
   }
  },{passive:true});
 });
 const session=await page.context().newCDPSession(page);
 const touch=(type,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:160,y}]:[]});
 for(const direction of [1,-1]){
  // Use a native pan so pointer cancellation and scroll events both run.
  await page.waitForFunction(()=>{
   const d=document.querySelector('#scene').dataset;
   return d.idleState==='sweeping'&&d.idleGroup==='main-skyline'&&Number(d.idleX)>300&&Number(d.idleX)<3000;
  });
  await page.evaluate(()=>scrollSamples.length=0);
  const start=direction===1?260:120;
  if(mobile)await touch('touchStart',start);
  for(let i=1;i<=22;i++){
   if(mobile)await touch('touchMove',start-direction*4*i);
   else await page.mouse.wheel(0,direction*4);
  }
  if(mobile)await touch('touchEnd');
  const rows=await page.evaluate(()=>scrollSamples);
  assert.ok(rows.length>=3&&direction*(rows.at(-1).y-rows[0].y)>0,'page scrolls with floating navigation');
  const frames=new Set(rows.map(r=>r.time)).size;
  const positions=new Set(rows.map(r=>r.x).filter(Boolean)).size;
  assert.ok(frames>=3&&positions>=3,'mountain sweep advances during scroll');
  console.log({width,direction,frames,positions});
 }
 if(mobile){
  await page.touchscreen.tap(160,180);
  await page.waitForFunction(()=>document.querySelector('#scene').dataset.idleState==='waiting');
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>document.querySelector('#scene').dataset.idleState==='disabled');
 await page.locator('nav a[href="#publications"]').click();
 await page.waitForFunction(()=>document.querySelector('nav [aria-current]')?.hash==='#publications'&&document.querySelector('.hero').getBoundingClientRect().bottom<0);
 // A geometry read can precede delivery of the scene's visibility change.
 await page.evaluate(()=>new Promise(resolve=>{
  const observer=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting){observer.disconnect();resolve();}
  });
  observer.observe(document.querySelector('.hero'));
 }));
 await page.emulateMedia({reducedMotion:'no-preference'});
 const paused=await page.evaluate(()=>document.querySelector('#scene').dataset.idleTime);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.equal(await page.evaluate(()=>document.querySelector('#scene').dataset.idleTime),paused);
 await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
 await page.waitForFunction(t=>document.querySelector('#scene').dataset.idleTime!==t,paused);
 assert.deepEqual(errors,[]);
 await page.close();
}

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{for(const mobile of [false,true])await check(browser,mobile);}
 finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
