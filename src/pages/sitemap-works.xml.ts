import type {APIRoute} from 'astro';
import {fetchPublishedCasePage} from '../data/remoteWorkCases';
import {publishedCases} from '../data/workCases';
export const prerender=false;
export const GET:APIRoute=async()=>{
 const headers={'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-store'};
 try{
 const ids=new Set<string>();
 // Bounded pagination; do not silently publish an incomplete sitemap.
 for(let offset=0;offset<50000;offset+=100){
 const {rows,rawCount}=await fetchPublishedCasePage({limit:100,offset});
 for(const row of rows)if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(row.id))ids.add(row.id);
 // Continue past filtered rows, even if fewer than 100 valid rows remain.
 if(rawCount<100){return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'+(ids.size||publishedCases.length?'<url><loc>https://www.xn--ok0bl1wxvbj3ep16a.com/works/</loc></url>':'')+[...ids].map(id=>'<url><loc>https://www.xn--ok0bl1wxvbj3ep16a.com/works/case/'+id+'</loc>'+['before','after'].map(kind=>'<image:image><image:loc>https://www.xn--ok0bl1wxvbj3ep16a.com/works/image/'+id+'/'+kind+'.webp</image:loc></image:image>').join('')+'</url>').join('')+'</urlset>',{headers});}
 }
 throw new Error('Sitemap limit reached');
 }catch{return new Response('Sitemap temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'60'}});}
};
