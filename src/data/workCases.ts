import {districts,services} from './site';
import {neighborhoods} from './neighborhoods';
export type WorkCase={title:string;district:string;neighborhood:string;service:string;before:string;after:string;summary:string};
// Add only real completed work with permission to publish both photos.
const workCases:WorkCase[]=[];
export const publishedCases=workCases.filter(c=>districts.includes(c.district)&&neighborhoods[c.district]?.includes(c.neighborhood)&&services.some(s=>s.slug===c.service)&&c.before.startsWith('/images/works/')&&c.after.startsWith('/images/works/')&&c.before!==c.after&&c.title.trim()&&c.summary.trim());
export const casesForRegion=(district:string,neighborhood?:string)=>publishedCases.filter(c=>c.district===district&&(!neighborhood||c.neighborhood===neighborhood));
export const casesForService=(slug:string)=>publishedCases.filter(c=>c.service===slug);
