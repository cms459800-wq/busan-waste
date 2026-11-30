import type { APIRoute } from 'astro';
import { deflateSync } from 'node:zlib';
export const GET: APIRoute = () => {
 const w=1200,h=630;
 const raw=Buffer.alloc((w*3+1)*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const p=y*(w*3+1)+1+x*3;
 const truck=(x>=260&&x<690&&y>=170&&y<410)||(x>=690&&x<870&&y>=260&&y<410&&x<690+(y-260)*2);
 const wheel=[370,755].some(cx=>(x-cx)**2+(y-425)**2<55**2);
 const window=x>720&&x<790&&y>290&&y<345;
 const c=wheel?[9,43,89]:truck&&!window?[255,255,255]:[7,89,213];
 raw[p]=c[0];raw[p+1]=c[1];raw[p+2]=c[2];
 }
 function chunk(type:string,data:Buffer){const t=Buffer.from(type);let crc=0xffffffff;for(const b of Buffer.concat([t,data])){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([head,t,data,tail]);}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
 return new Response(new Uint8Array(png),{headers:{'Content-Type':'image/png'}});
};