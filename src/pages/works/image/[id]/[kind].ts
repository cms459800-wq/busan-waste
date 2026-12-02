import type { APIRoute } from 'astro';
import {fetchPublishedCase,getPhotoUrl} from '../../../../data/remoteWorkCases';
export const prerender=false;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export const GET:APIRoute=async({params})=>{
 const id=params.id||'',kind=params.kind;
 const missing=()=>new Response(null,{status:404,headers});
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)||!['before.webp','after.webp'].includes(kind||''))return missing();
 try{
 const c=await fetchPublishedCase(id);
 if(!c)return missing();
 const signed=await getPhotoUrl(kind==='before.webp'?c.before_path:c.after_path);
 const image=await fetch(signed,{signal:AbortSignal.timeout(10000),redirect:'error'});
 if(image.status===404)return missing();
 if(!image.ok||!image.body||image.headers.get('content-type')?.split(';')[0]!=='image/webp')throw new Error('Image unavailable');
 return new Response(image.body,{headers:{...headers,'Content-Type':'image/webp'}});
 }catch{return new Response(null,{status:503,headers:{...headers,'Retry-After':'60'}});}
};
