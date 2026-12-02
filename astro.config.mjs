import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import {publishedCases} from './src/data/workCases.ts';
export default defineConfig({output:'static',adapter:vercel(),site:'https://www.xn--ok0bl1wxvbj3ep16a.com',integrations:[sitemap({filter:(page)=>{const pathname=new URL(page).pathname;return (publishedCases.length>0&&/^\/works\/?$/.test(pathname))||pathname==='/'||/^\/services\/[a-z-]+\/?$/.test(pathname)||/^\/busan\/[^/]+(?:\/[^/]+)?\/?$/.test(pathname)}})]});
