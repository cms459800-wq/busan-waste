import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
const root=resolve('dist');
const origin='https://www.xn--ok0bl1wxvbj3ep16a.com';
const errors=[], warnings=[], titles=new Map(), descriptions=new Map(), pages=new Map();
async function walk(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,e.name);if(e.isDirectory())out.push(...await walk(p));else out.push(p);}return out;}
const decode=s=>s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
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
  if(!target){const f=resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+sep)||!(await stat(f).catch(()=>null))?.isFile())errors.push(path+' broken link '+href);continue;}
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
const works=pages.get('/works');
if(!works)errors.push('Missing work directory');
else {const robotsMeta=[...works.html.matchAll(/<meta\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(m=>m.name==='robots');const hasCases=/<article\b[^>]*\bdata-work-case(?:\s|=|>)/i.test(works.html);const noindex=robotsMeta.some(m=>m.content?.split(',').map(x=>x.trim()).includes('noindex'));if(robotsMeta.length!==1||noindex===hasCases)errors.push('Work directory robots policy mismatch');if(hasCases)expected.push('/works');}
const admin=pages.get('/admin');
if(!admin)errors.push('Missing admin page');
else {
 const robotsMeta=[...admin.html.matchAll(/<meta\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(m=>m.name==='robots');
 if(robotsMeta.length!==1||!robotsMeta[0].content?.split(',').map(x=>x.trim()).includes('noindex'))errors.push('Admin page must be noindex');
 const login=[...admin.html.matchAll(/<form\b[^>]*>/gi)].map(m=>attrs(m[0])).find(m=>m.id==='admin-login');
 if(!login||login.method?.toLowerCase()!=='post')errors.push('Admin login must use POST');
}
const detail=pages.get('/works/detail');
if(!detail)errors.push('Missing work detail viewer');
else {
 const meta=[...detail.html.matchAll(/<meta\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(m=>m.name==='robots');
 if(meta.length!==1||!meta[0].content?.split(',').map(x=>x.trim()).includes('noindex'))errors.push('Client-only work detail viewer must be noindex');
 if(!/\bid=["']case-detail["']/.test(detail.html))errors.push('Missing detail content container');
}
const sitemap=new Set();
for(const file of files.filter(p=>/sitemap-\d+\.xml$/.test(p))){const xml=await readFile(file,'utf8');for(const m of xml.matchAll(/<loc>([^]*?)<\/loc>/g)){const u=new URL(decode(m[1]));if(u.origin!==origin)errors.push('Sitemap wrong origin '+u.href);sitemap.add(key(u.pathname));}}
if(sitemap.has('/works/detail'))errors.push('Client-only detail viewer must not appear in sitemap');
if(sitemap.has('/admin'))errors.push('Admin page must not appear in sitemap');
for(const p of expected)if(!sitemap.has(p))errors.push('Sitemap missing '+p);
for(const p of sitemap)if(!expected.includes(p))errors.push('Sitemap unexpected '+p);
if(coreCount!==129)errors.push('Expected 129 core pages at current scope; found '+coreCount);
console.log(JSON.stringify({htmlPages:pages.size,corePages:coreCount,indexablePages:expected.length,sitemapUrls:sitemap.size,errors:[...new Set(errors)],warnings},null,2));
if(errors.length)process.exitCode=1;
