import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const pages = new Map([['/','home'],['/inquiry','inquiry'],['/talks-events','events'],['/book-preview','book-preview']]);
const redirects = new Map([['/Main.dc.html','/'],['/Inquiry.dc.html','/inquiry'],['/Events.dc.html','/talks-events'],['/Substack.dc.html','/book-preview']]);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png'};
const emailValid = (value) => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const messages = {
  pending:'Please check your email to confirm your subscription.',
  existing:'If this address can be subscribed, please check your inbox or manage your preferences through a previous email.'
};
function reply(res, status, message) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify({message}));
}
async function body(req) {
  let size=0; const chunks=[];
  for await (const chunk of req) { size+=chunk.length; if(size>100000) throw Object.assign(new Error('Request too large.'),{status:413}); chunks.push(chunk); }
  const raw=Buffer.concat(chunks).toString('utf8');
  const type=(req.headers['content-type']||'').split(';')[0];
  if(type==='application/json') { try { return JSON.parse(raw); } catch { throw Object.assign(new Error('Invalid request.'),{status:400}); } }
  if(type==='application/x-www-form-urlencoded') return Object.fromEntries(new URLSearchParams(raw));
  throw Object.assign(new Error('Unsupported request format.'),{status:415});
}
function httpsUrl(value) { try { const u=new URL(value); return u.protocol==='https:' && !u.username && !u.password ? u.href : null; } catch {return null;} }
export function createServer({env=process.env, fetcher=globalThis.fetch}={}) {
  const limits=new Map();
  function limited(req) {
    const key=req.socket.remoteAddress||'unknown'; const now=Date.now();
    for (const [k,v] of limits) if(v.until<=now) limits.delete(k);
    const item=limits.get(key)||{count:0,until:now+60000}; item.count++; limits.set(key,item); return item.count>12;
  }
  return http.createServer(async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
    try {
      const pathname=new URL(req.url,'http://localhost').pathname.replace(/\/$/,'')||'/';
      if(req.method==='POST' && ['/api/subscribe','/api/inquiry'].includes(pathname)) {
        // Reject cross-site form submissions; only the actual website is allowed to submit.
        if(req.headers['sec-fetch-site']==='cross-site') return reply(res,403,'This request is not permitted.');
        if(limited(req)) return reply(res,429,'Too many attempts. Please try again shortly.');
        const data=await body(req);
        if(!data || typeof data!=='object' || Array.isArray(data)) return reply(res,400,'Invalid request.');
        if(pathname==='/api/subscribe') {
          const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
          if(!emailValid(email)) return reply(res,400,'Please enter a valid email address.');
          const key=env.MAILCHIMP_API_KEY, dc=env.MAILCHIMP_SERVER_PREFIX||key?.split('-').at(-1), list=env.MAILCHIMP_AUDIENCE_ID;
          if(!key||!/^us\d+$/.test(dc||'')||!list) return reply(res,503,'Subscriptions are not available yet. Please try again later.');
          const result=await fetcher(`https://${dc}.api.mailchimp.com/3.0/lists/${encodeURIComponent(list)}/members`,{
            method:'POST',headers:{'Authorization':`Basic ${Buffer.from('website:'+key).toString('base64')}`,'Content-Type':'application/json'},
            body:JSON.stringify({email_address:email,status:'pending'}),signal:AbortSignal.timeout(12000)
          });
          if(result.ok) return reply(res,200,messages.pending);
          const error=await result.json().catch(()=>({}));
          // Do not silently re-subscribe unsubscribed contacts or reveal list membership.
          if(error.title==='Member Exists') return reply(res,200,messages.existing);
          if(result.status===429) return reply(res,429,'Please try again shortly.');
          return reply(res,502,'We could not process your subscription. Please try again later.');
        }
        const endpoint=httpsUrl(env.INQUIRY_WEBHOOK_URL);
        if(!endpoint||!env.INQUIRY_WEBHOOK_TOKEN) return reply(res,503,'The inquiry is not accepting online responses yet. Please try again later.');
        if(data.consent!=='yes') return reply(res,400,'Please confirm the age and research consent statement.');
        const fields=['name','email','role','sensations','feelings','thoughts','images','fear','ai_use','vulnerability','opening_closing','response'];
        const clean={};
        for(const field of fields) {
          const value=data[field]??''; const max=field==='email'?254:['name','role'].includes(field)?200:6000;
          if(typeof value!=='string'||value.length>max) return reply(res,400,'Please shorten your response.'); clean[field]=value.trim();
        }
        if(clean.email&&!emailValid(clean.email)) return reply(res,400,'Please enter a valid email address or leave it blank.');
        if(!fields.slice(3).some(f=>clean[f])) return reply(res,400,'Please answer at least one question.');
        const result=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${env.INQUIRY_WEBHOOK_TOKEN}`},body:JSON.stringify({...clean,consent:true,submitted_at:new Date().toISOString()}),signal:AbortSignal.timeout(12000),redirect:'error'});
        if(!result.ok) return reply(res,502,'Your response could not be submitted. Please try again later.');
        return reply(res,200,'Thank you for sharing your response.');
      }
      if(!['GET','HEAD'].includes(req.method)) return reply(res,405,'Method not allowed.');
      if(redirects.has(pathname)){res.writeHead(302,{Location:redirects.get(pathname)});return res.end();}
      if(pathname==='/register-webinar') {
        const url=httpsUrl(env.WEBINAR_REGISTRATION_URL);
        if(url){res.writeHead(302,{Location:url});return res.end();}
        return reply(res,503,'Webinar registration is not available yet. Please check back later.');
      }
      let file;
      if(pages.has(pathname)) file=path.join(root,'pages',pages.get(pathname)+'.html');
      else if(/^\/assets\/image-\d{2}\.(png|jpg)$/.test(pathname)||['/forms.js','/site.css'].includes(pathname)) file=path.join(root,'public',pathname);
      else return reply(res,404,'Page not found.');
      const bytes=await readFile(file);
      res.writeHead(200,{'Content-Type':types[path.extname(file)],'Content-Length':bytes.length,'Cache-Control':pathname.startsWith('/assets/')?'public, max-age=86400':'no-cache'});
      res.end(req.method==='HEAD'?undefined:bytes);
    } catch(error) {
      if(!res.headersSent) reply(res,error.status||502,error.status?error.message:'Something went wrong. Please try again later.');
      else res.end();
    }
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const port=Number(process.env.PORT||3000);createServer().listen(port,'0.0.0.0',()=>console.log(`MajiaLee website: http://localhost:${port}`));
}
