import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
const clientRoot=resolve('dist/client');
const root=(await stat(resolve(clientRoot,'index.html')).catch(()=>null))?.isFile()?clientRoot:resolve('dist');
const origin='https://www.xn--ok0bl1wxvbj3ep16a.com';
const errors=[], warnings=[], titles=new Map(), descriptions=new Map(), pages=new Map();
async function walk(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,e.name);if(e.isDirectory())out.push(...await walk(p));else out.push(p);}return out;}
const decode=s=>s.replace(/&(?:amp|#38|#x26);/gi,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const attrs=tag=>Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m=>[m[1].toLowerCase(),decode(m[2]??m[3])]));
const route=p=>'/'+relative(root,p).split(sep).join('/').replace(/(^|\/)index\.html$/,'$1');
const key=p=>decodeURIComponent(p).replace(/\/$/,'')||'/';
const files=await walk(root);
for(const file of files.filter(p=>p.endsWith('.html')&&!p.endsWith('/404.html'))){
 const html=(await readFile(file,'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<!--[^]*?-->/g,'');
 const path=route(file), id=key(path);
 pages.set(id,{html,path});
 const title=decode(html.match(/<title[^>]*>([^]*?)<\/title>/i)?.[1]?.trim()??'');
 const metas=[...html.matchAll(/<meta\b[^>]*>/gi)].map(m=>attrs(m[0]));
 const desc=metas.filter(m=>m.name==='description');
 const canon=[...html.matchAll(/<link\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(m=>m.rel==='canonical');
 for(const [label,value,map] of [['title',title,titles],['description',desc[0]?.content,descriptions]]){
  if(!value)errors.push(path+' missing '+label);else if(map.has(value))errors.push(path+' duplicate '+label+' with '+map.get(value));else map.set(value,path);
 }
 if(desc.length!==1)errors.push(path+' description count '+desc.length);
 if(canon.length!==1)errors.push(path+' canonical count '+canon.length);
 else {try{const u=new URL(canon[0].href);if(u.origin!==origin||key(u.pathname)!==id||u.search||u.hash)errors.push(path+' canonical mismatch '+u.href);}catch{errors.push(path+' invalid canonical');}}
 const h1=(html.match(/<h1\b/gi)??[]).length;if(h1!==1)errors.push(path+' H1 count '+h1);
}
for(const {html,path} of pages.values()){
 for(const m of html.matchAll(/<a\b[^>]*>/gi)){
  const href=attrs(m[0]).href;if(!href)continue;
  let u;try{u=new URL(href,origin+path);}catch{errors.push(path+' invalid href '+href);continue;}
  if(u.origin!==origin)continue;
  const target=pages.get(key(u.pathname));
  if(!target){if(key(u.pathname)==='/works'&&!u.hash)continue;const f=resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+sep)||!(await stat(f).catch(()=>null))?.isFile())errors.push(path+' broken link '+href);continue;}
  if(u.hash){const fragment=decodeURIComponent(u.hash.slice(1));const ids=[...target.html.matchAll(/\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(x=>decode(x[1]??x[2]));if(!ids.includes(fragment))errors.push(path+' missing anchor '+href);}
 }
}
const robots=await readFile(resolve(root,'robots.txt'),'utf8').catch(()=>null);
if(!robots)errors.push('Missing robots.txt');
else {
 if(!robots.split(/\r?\n/).some(line=>line.trim()==='Sitemap: '+origin+'/sitemap-index.xml'))errors.push('robots.txt sitemap declaration mismatch');
 if(!/^User-agent:\s*\*\s*$/mi.test(robots)||!/^Allow:\s*\/\s*$/mi.test(robots))errors.push('robots.txt missing expected crawl policy');
 if(/^Disallow:\s*\/\s*$/mi.test(robots))errors.push('robots.txt contains full crawl block');
}
const index=await readFile(resolve(root,'sitemap-index.xml'),'utf8').catch(()=>null);
if(!index)errors.push('Missing sitemap-index.xml');
else {
 const locs=[...index.matchAll(/<loc>([^]*?)<\/loc>/g)].map(m=>decode(m[1]));
 if(!locs.length)errors.push('Empty sitemap index');
 for(const loc of locs){try{const u=new URL(loc);if(u.origin!==origin||!/^\/sitemap-\d+\.xml$/.test(u.pathname)||!(await stat(resolve(root,'.'+u.pathname)).catch(()=>null))?.isFile())errors.push('Invalid sitemap index entry '+loc);}catch{errors.push('Invalid sitemap index URL '+loc);}}
 for(const file of files.filter(p=>/sitemap-\d+\.xml$/.test(p)))if(!locs.includes(origin+route(file)))errors.push('Unlisted sitemap file '+route(file));
}
const expected=[...pages.keys()].filter(p=>p==='/'||/^\/services\/[^/]+$/.test(p)||/^\/busan\/[^/]+(?:\/[^/]+)?$/.test(p));
const coreCount=expected.length;
// Diagnostic only: compare main prose after masking each page's own region names.
const regional=expected.filter(p=>p.startsWith('/busan/'));
const samples=regional.map(id=>{
 const main=pages.get(id).html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]??'';
 let prose=[...main.matchAll(/<(p|h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m=>decode(m[2].replace(/<[^>]+>/g,' '))).join(' ');
 for(const name of id.split('/').slice(2).sort((a,b)=>b.length-a.length))prose=prose.replaceAll(name,'지역');
 const normalized=prose.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');
 const grams=new Set();for(let i=0;i+5<=normalized.length;i++)grams.add(normalized.slice(i,i+5));
 return {id,grams,characters:normalized.length};
});
const pairs=[];
for(let i=0;i<samples.length;i++)for(let j=i+1;j<samples.length;j++){
 const a=samples[i],b=samples[j];
 if(a.id.split('/').length!==b.id.split('/').length)continue;
 let common=0;for(const g of a.grams)if(b.grams.has(g))common++;
 const union=a.grams.size+b.grams.size-common;
 const similarity=union?common/union:0;
 if(similarity>=0.8)pairs.push({a:a.id,b:b.id,similarity:Number(similarity.toFixed(3))});
}
pairs.sort((a,b)=>b.similarity-a.similarity);
const overlapCounts=new Map();
for(const pair of pairs){for(const id of [pair.a,pair.b]){const row=overlapCounts.get(id)??{id,pairs:0,maxSimilarity:0};row.pairs++;row.maxSimilarity=Math.max(row.maxSimilarity,pair.similarity);overlapCounts.set(id,row);}}
const priorityPages=[...overlapCounts.values()].sort((a,b)=>b.pairs-a.pairs||b.maxSimilarity-a.maxSimilarity||a.id.localeCompare(b.id,'ko')).slice(0,20);
const contentSimilarity={regionalPages:samples.length,highSimilarityPairs:pairs.length,threshold:0.8,topPairs:pairs.slice(0,15),priorityPages,shortestProse:samples.sort((a,b)=>a.characters-b.characters).slice(0,5).map(({id,characters})=>({id,characters}))};

// Measure crawl paths using HTML links, excluding hidden search indexes.
const coreSet=new Set(expected);
const graph=new Map();
for(const id of expected){
 const {html,path}=pages.get(id);
 const visible=html.replace(/<div\b[^>]*\bid=["']region-index["'][^>]*>[\s\S]*?<\/div>/gi,'');
 const links=new Set();
 for(const m of visible.matchAll(/<a\b[^>]*>/gi)){
  const href=attrs(m[0]).href;if(!href)continue;
  try{const u=new URL(href,origin+path);const target=key(u.pathname);if(u.origin===origin&&coreSet.has(target)&&target!==id)links.add(target);}catch{}
 }
 graph.set(id,links);
}
const depths=new Map([['/',0]]),queue=['/'];
for(let i=0;i<queue.length;i++){const from=queue[i];for(const to of graph.get(from)??[]){if(!depths.has(to)){depths.set(to,depths.get(from)+1);queue.push(to);}}}
for(const id of expected){
 if(!depths.has(id))errors.push('Unreachable core page '+id);
 else if(depths.get(id)>3)errors.push('Core page more than three clicks from home '+id);
 if(/^\/busan\/[^/]+\/[^/]+$/.test(id)){
  const parent=id.slice(0,id.lastIndexOf('/'));
  if(!graph.get(parent)?.has(id))errors.push('District missing neighborhood link '+id);
  if(!graph.get(id)?.has(parent))errors.push('Neighborhood missing district link '+id);
 }
}
// Verify contextual service links separately from shared navigation.
const servicePages=expected.filter(p=>p.startsWith('/services/'));
let contextualServiceLinks=0;
for(const id of servicePages){
 const {html,path}=pages.get(id);
 const links=new Set();
 for(const m of html.matchAll(/<a\b[^>]*>/gi)){
  if(!/\bdata-related-service(?:\s|=|>)/i.test(m[0]))continue;
  const href=attrs(m[0]).href;
  try{const u=new URL(href,origin+path);const target=key(u.pathname);
   if(u.origin!==origin||!servicePages.includes(target)||target===id||u.search||u.hash)errors.push(id+' invalid related service link '+href);
   else links.add(target);
  }catch{errors.push(id+' invalid related service URL');}
 }
 if(links.size!==2)errors.push(id+' expected two distinct related services, found '+links.size);
 contextualServiceLinks+=links.size;
}
const crawlDepths=Object.fromEntries([0,1,2,3].map(d=>[d,[...depths.values()].filter(v=>v===d).length]));

if(pages.has('/works'))errors.push('Work directory must be a runtime route');
const admin=pages.get('/admin');
if(!admin)errors.push('Missing admin page');
else {
 const robotsMeta=[...admin.html.matchAll(/<meta\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(m=>m.name==='robots');
 if(robotsMeta.length!==1||!robotsMeta[0].content?.split(',').map(x=>x.trim()).includes('noindex'))errors.push('Admin page must be noindex');
 const login=[...admin.html.matchAll(/<form\b[^>]*>/gi)].map(m=>attrs(m[0])).find(m=>m.id==='admin-login');
 if(!login||login.method?.toLowerCase()!=='post')errors.push('Admin login must use POST');
}
if(pages.has('/works/detail'))errors.push('Legacy detail must be a runtime redirect, not a static page');
if(robots&&!robots.split(/\r?\n/).some(line=>line.trim()==='Sitemap: '+origin+'/sitemap-works.xml'))errors.push('Missing dynamic works sitemap declaration');
const sitemap=new Set();
for(const file of files.filter(p=>/sitemap-\d+\.xml$/.test(p))){const xml=await readFile(file,'utf8');for(const m of xml.matchAll(/<loc>([^]*?)<\/loc>/g)){const u=new URL(decode(m[1]));if(u.origin!==origin)errors.push('Sitemap wrong origin '+u.href);sitemap.add(key(u.pathname));}}
if(sitemap.has('/works/detail'))errors.push('Client-only detail viewer must not appear in sitemap');
if(sitemap.has('/works'))errors.push('Runtime work directory belongs in dynamic sitemap');
if(sitemap.has('/admin'))errors.push('Admin page must not appear in sitemap');
for(const p of expected)if(!sitemap.has(p))errors.push('Sitemap missing '+p);
for(const p of sitemap)if(!expected.includes(p))errors.push('Sitemap unexpected '+p);
if(coreCount!==129)errors.push('Expected 129 core pages at current scope; found '+coreCount);
console.log(JSON.stringify({htmlPages:pages.size,corePages:coreCount,indexablePages:expected.length,sitemapUrls:sitemap.size,contentSimilarity,contextualServiceLinks,crawlDepths,reachableCorePages:depths.size,errors:[...new Set(errors)],warnings},null,2));
if(errors.length)process.exitCode=1;
