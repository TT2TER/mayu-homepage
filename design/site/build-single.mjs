import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const base=path.dirname(fileURLToPath(import.meta.url));
const read=file=>readFile(path.join(base,file),'utf8');
let html=await read('printed-left.html');
for(const match of [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)]){
 const css=await read(match[1]);
 html=html.replace(match[0],()=>`<style>\n${css}\n</style>`);
}
const scripts=[];
for(const match of [...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)]){
 const source=await read(match[1]);
 scripts.push({name:match[1],source});
 html=html.replace(match[0],'');
}
const inline=source=>`<script>\n${source.replace(/<\/script/gi,'<\\/script')}\n</script>`;
const pageWith=tags=>html.replace('</body>',()=>tags.join('\n')+'\n</body>');
// Keep navigation independent of the interactive scene download.
const navigation=scripts.pop();
if(navigation?.name!=='academic-navigation.js')throw Error('Expected navigation after scene scripts');
export const sceneSource=scripts.map(s=>s.source).join('\n;\n');
export const pageWithScene=url=>pageWith([`<script defer src="${url}"></script>`,inline(navigation.source)]);
const standalone=pageWith([...scripts,navigation].map(s=>inline(s.source)));
await writeFile(path.join(base,'interactive.html'),standalone);
await writeFile(path.join(base,'index.html'),standalone);
console.log('Built standalone design homepage with embedded styles and scripts.');
