import {districts,services} from './site';
import {neighborhoods} from './neighborhoods';
const url='https://jlbwesajxfeeqvsstpmh.supabase.co';
const key=import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_a47InvNd5dgnA_GaBqN-iA_grPxyay2";
const headers={apikey:key};
export type RemoteCase={id:string;title:string;district:string;neighborhood:string;service:string;summary:string;before_path:string;after_path:string};
const validPath=(id:string,path:unknown,kind:string)=>typeof path==='string'&&(path===id+'/'+kind+'.webp'||(path.startsWith(id+'/'+kind+'-')&&/^[0-9a-f-]{36}\/(before|after)-[0-9a-f-]{36}\.webp$/.test(path)));
async function fetchPublishedCasePage(filters:{id?:string;district?:string;neighborhood?:string;service?:string;limit?:number;offset?:number}={}):Promise<{rows:RemoteCase[];rawCount:number}>{
 const params=new URLSearchParams({select:'id,title,district,neighborhood,service,summary,before_path,after_path',published:'eq.true',order:'created_at.desc,id.desc',limit:String(Math.min(100,Math.max(1,filters.limit??100)))});
 if(filters.offset!==undefined)params.set('offset',String(Math.max(0,Math.floor(filters.offset))));
 for(const field of ['id','district','neighborhood','service'] as const){if(filters[field])params.set(field,'eq.'+filters[field]);}
 const r=await fetch(url+'/rest/v1/waste_work_cases?'+params.toString(),{headers,signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Error('공개 작업 사례 조회 실패');
 const rows=await r.json();
 if(!Array.isArray(rows))throw new Error('잘못된 응답');
 return {rawCount:rows.length,rows:rows.filter(c=>c&&typeof c.id==='string'&&/^[0-9a-f-]{36}$/.test(c.id)&&typeof c.title==='string'&&c.title.trim()&&typeof c.summary==='string'&&c.summary.trim()&&districts.includes(c.district)&&neighborhoods[c.district]?.includes(c.neighborhood)&&services.some(s=>s.slug===c.service)&&validPath(c.id,c.before_path,'before')&&validPath(c.id,c.after_path,'after'))};
}
export async function getPhotoUrl(path:string):Promise<string>{
 if(!/^[0-9a-f-]{36}\/(before|after)(-[0-9a-f-]{36})?\.webp$/.test(path))throw new Error('잘못된 사진 경로');
 const r=await fetch(url+'/storage/v1/object/sign/waste-work-images/'+path,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:300}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Error('사진 조회 실패');
 const data=await r.json();
 if(typeof data.signedURL!=='string'||!data.signedURL.startsWith('/object/sign/waste-work-images/'))throw new Error('잘못된 사진 응답');
 return url+'/storage/v1'+data.signedURL;
}

export async function fetchPublishedCase(id:string):Promise<RemoteCase|null>{
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return null;
 const rows=await fetchPublishedCases({id,limit:1});return rows[0]??null;
}

export async function fetchPublishedCases(filters:Parameters<typeof fetchPublishedCasePage>[0]={}):Promise<RemoteCase[]>{return (await fetchPublishedCasePage(filters)).rows;}
export {fetchPublishedCasePage};
