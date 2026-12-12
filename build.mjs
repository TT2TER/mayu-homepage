import {mkdir,readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {pageWithScene,sceneSource} from './design/site/build-single.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.dirname(fileURLToPath(import.meta.url));
// Deliver the original preview with the first document bytes. Keep the AVIF
// preload, but let the renderer request its depth texture when it starts.
let html=pageWithScene('assets/scene.js')
 .replace('<link rel="preload" as="image" href="assets/hero-preview.webp" fetchpriority="high">','')
 .replace('<link rel="preload" as="image" href="assets/scene-depth.png">','');
const seo=await readFile(path.join(root,'seo-head.html'),'utf8');
html=html.replace(/<title>[\s\S]*?<\/title>/,'').replace('</head>',()=>seo+'\n</head>');
// Scope the previously isolated academic styles while making its text available
// directly in the HTML to crawlers and browsers with scripting disabled.
function scopeCSS(css){
 css=css.replace(/\/\*[\s\S]*?\*\//g,'');
 let result='',cursor=0;
 while(cursor<css.length){
  const open=css.indexOf('{',cursor);if(open<0){if(css.slice(cursor).trim())throw Error('Unexpected CSS tail');break;}
  const header=css.slice(cursor,open).trim();let close=open+1,depth=1;
  for(;close<css.length&&depth;close++){if(css[close]==='{')depth++;else if(css[close]==='}')depth--;}
  if(depth)throw Error('Unbalanced academic CSS');
  const body=css.slice(open+1,close-1);
  if(header.startsWith('@media'))result+=header+'{'+scopeCSS(body)+'}\n';
  else{
   if(header.startsWith('@'))throw Error('Unsupported academic CSS rule '+header);
   const selectors=header.split(',').map(s=>s.trim()).map(s=>s.includes(':host')?s.replace(/:host\b/g,'#academic-content'):s==='html'?'#academic-content':'#academic-content '+s.replace(/\bmain\b/g,'.academic-sections'));
   result+=selectors.join(',')+'{'+body+'}\n';
  }
  cursor=close;
 }
 return result;
}
const template=/<template shadowrootmode="open"><style>([\s\S]*?)<\/style>([\s\S]*?)<\/template>/;
if(!template.test(html))throw Error('Academic content template missing');
html=html.replace(template,(_,css,body)=>'<style>#academic-content,#academic-content *{all:revert;box-sizing:border-box}\n'+scopeCSS(css)+'</style>'+body.replace('<main>','<div class="academic-sections">').replace('</main>','</div>'));
if(html.includes('shadowrootmode'))throw Error('Shadow content remained in production HTML');
const dist=path.join(root,'dist');await rm(dist,{recursive:true,force:true});await mkdir(path.join(dist,'assets','fonts'),{recursive:true});
const assets={};
for(const relativePath of ['mountain-display.avif','mountain-progressive.jpg','scene-depth.png','hero-preview.webp','fonts/URWClassico-Bold-subset.woff2','scene.js']){
 const name=path.posix.basename(relativePath);
 const bytes=name==='scene.js'?Buffer.from(sceneSource):await readFile(path.join(root,'design/site/assets',relativePath));
 const ext=path.extname(name),stem=path.basename(name,ext),hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
 const target=path.posix.join('assets',path.posix.dirname(relativePath),`${stem}.${hash}${ext}`);
 assets[name]={url:target,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
 await writeFile(path.join(dist,target),bytes);
 // Retain the hashed preview URL for previously cached pages.
 const url=name==='hero-preview.webp'?'data:image/webp;base64,'+bytes.toString('base64'):target;
 html=html.replaceAll('assets/'+relativePath,url);
}
await writeFile(path.join(root,'index.html'),html);await writeFile(path.join(dist,'index.html'),html);
for(const name of ['style.css','robots.txt','sitemap.xml','sitemap-baidu.xml','_redirects'])await copyFile(path.join(root,name),path.join(dist,name));
// Keep the published JPEG URL available for external references and old documents.
await copyFile(path.join(root,'design/site/assets/mountain-display.jpg'),path.join(dist,'assets/mountain-display.jpg'));
await copyFile(path.join(root,'design/site/assets/scene-depth.png'),path.join(dist,'assets/scene-depth.png'));
for(const name of ['URWClassico-Bold.ttf','URWClassico-LICENSE.txt','URWClassico-NOTICE.txt','URWClassico-subset.py']){
 await copyFile(path.join(root,'design/site/assets/fonts',name),path.join(dist,'assets','fonts',name));
}
await writeFile(path.join(dist,'asset-manifest.json'),JSON.stringify(assets,null,2));
const preview=process.env.DEPLOY_TARGET==='preview';
let headers=Object.values(assets).map(a=>`/${a.url}\n  Cache-Control: public, max-age=31536000, immutable\n`).join('\n');
headers+='\n/assets/mountain-display.jpg\n  Cache-Control: public, max-age=14400, must-revalidate\n\n/assets/scene-depth.png\n  Cache-Control: public, max-age=14400, must-revalidate\n\n/\n  Cache-Control: public, max-age=0, must-revalidate\n\n/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n';
if(preview){
 headers+='\n/*\n  X-Robots-Tag: noindex, nofollow\n';
 const redirects=await readFile(path.join(dist,'_redirects'),'utf8');
 await writeFile(path.join(dist,'_redirects'),redirects.replace('/index.html https://mayu.my/','/index.html /'));
}
await writeFile(path.join(dist,'_headers'),headers);
console.log(JSON.stringify({built:'dist',preview,academicContent:'light DOM',canonical:'https://mayu.my/'}));
