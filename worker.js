const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=x=>Response.json(x,{headers:{'Cache-Control':'no-store'}});
const page=(title,body)=>new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | NoorSky Visa</title><style>*{box-sizing:border-box}body{margin:0;background:#f3f7fc;color:#102440;font:16px system-ui}header{background:#071b3d;color:white;padding:20px}header a{color:white;margin-right:20px}main{max-width:1000px;margin:auto;padding:24px}article,form,.panel{background:white;border:1px solid #dfe8f2;border-radius:16px;padding:22px;margin:15px 0}h1,h2{color:#071b3d}a{color:#2466b4}input,textarea,select,button{font:inherit;padding:12px;border:1px solid #bac9da;border-radius:8px}input,textarea,select{width:100%;margin:6px 0 14px}button{background:#071b3d;color:white;cursor:pointer;margin:4px}label{display:block;font-weight:600}p{line-height:1.7}footer{padding:24px;text-align:center;font-size:12px} .body{white-space:pre-wrap;overflow-wrap:anywhere}</style><header><a href="/">NoorSky Visa</a><a href="/blog">Visa Blog</a><a href="/visa-updates">Visa Updates</a></header><main>${body}</main><footer>Independent visa & passport consultancy. Not affiliated with any government authority. No approval or appointment guarantees. T&C Apply.</footer></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const cats=['USA','UK','Canada','Schengen','Dubai','Passport','Other'];
const names=['Fresh Passport','Tatkaal Passport','Child Passport','Police Clearance (PCC)','Lost / Damaged'];
function authorized(req,env){if(!env.ADMIN_PASSWORD)return false;const h=req.headers.get('Authorization')||'';try{return h.startsWith('Basic ')&&atob(h.slice(6))==='admin:'+env.ADMIN_PASSWORD}catch{return false}}
export default {async scheduled(event,env,ctx){ctx.waitUntil(runDaily(env));},async fetch(req,env){const u=new URL(req.url),path=u.pathname;try{
if(path==='/admin'||path.startsWith('/admin/')){if(!authorized(req,env))return new Response('Admin login required',{status:401,headers:{'WWW-Authenticate':'Basic realm="NoorSky Admin", charset="UTF-8"','Cache-Control':'no-store'}});if(req.method==='POST'&&req.headers.get('Origin')!==u.origin)return new Response('Invalid origin',{status:403});
if(path==='/admin/refresh-visas'&&req.method==='POST'){await runDaily(env);return Response.redirect(u.origin+'/visa-updates',303)}
if(path==='/admin/save'&&req.method==='POST'){const f=await req.formData();const slug=String(f.get('slug')||'').trim();const title=String(f.get('title')||'').trim(),body=String(f.get('body')||'').trim(),category=String(f.get('category')),summary=String(f.get('summary')||''),source=String(f.get('source')||'');if(!/^[a-z0-9-]{1,100}$/.test(slug)||!title||!body||!cats.includes(category)||title.length>200||body.length>30000||summary.length>500||(source&&!/^https:\/\//i.test(source)))return new Response('Invalid article fields',{status:400});await env.DB.prepare('INSERT INTO posts(slug,title,category,summary,body,source,published) VALUES(?,?,?,?,?,?,?) ON CONFLICT(slug) DO UPDATE SET title=excluded.title,category=excluded.category,summary=excluded.summary,body=excluded.body,source=excluded.source,published=excluded.published,updated=CURRENT_TIMESTAMP').bind(slug,title,category,summary,body,source,f.get('publish')==='yes'?1:0).run();return Response.redirect(u.origin+'/admin',303)}
if(path==='/admin/price'&&req.method==='POST'){const f=await req.formData(),name=String(f.get('name')),price=String(f.get('price')||'');if(!names.includes(name)||!price||price.length>100)return new Response('Invalid price',{status:400});await env.DB.prepare('INSERT INTO prices VALUES(?,?) ON CONFLICT(name) DO UPDATE SET price=excluded.price').bind(name,price).run();return Response.redirect(u.origin+'/admin',303)}
if(path==='/admin/ai'&&req.method==='POST'){const f=await req.formData(),topic=String(f.get('topic')||'').slice(0,300);const result=await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast',{messages:[{role:'system',content:'Draft a general visa guidance article for Indian travellers. Do not invent current rules, fees, eligibility or news. Mark facts requiring official verification. Plain text only.'},{role:'user',content:topic}],max_tokens:900});return json({draft:result.response||''})}
const {results:posts}=await env.DB.prepare('SELECT * FROM posts ORDER BY updated DESC').all();const p=posts.find(x=>x.slug===u.searchParams.get('edit'))||{};return page('Admin',`<h1>Mobile admin dashboard</h1><form method="post" action="/admin/refresh-visas"><button>Refresh visa sources now</button></form><p>Draft, review and publish articles. Verify all visa information before publishing.</p><form id="ai"><label>AI draft topic</label><input name="topic" required><button>Generate draft</button><p id="aiStatus"></p></form><form method="post" action="/admin/save"><h2>Article editor</h2><label>URL slug (lowercase, hyphens)</label><input name="slug" pattern="[a-z0-9-]+" required value="${esc(p.slug)}"><label>Title</label><input name="title" required value="${esc(p.title)}"><label>Category</label><select name="category">${cats.map(c=>`<option ${p.category===c?'selected':''}>${c}</option>`).join('')}</select><label>Short summary</label><textarea name="summary" maxlength="500">${esc(p.summary)}</textarea><label>Article text</label><textarea id="body" name="body" rows="12" required>${esc(p.body)}</textarea><label>Official source URL</label><input name="source" type="url" value="${esc(p.source)}"><label>Status</label><select name="publish"><option value="no">Draft / unpublish</option><option value="yes" ${p.published?'selected':''}>Publish</option></select><button>Save article</button></form><div class="panel"><h2>Manage articles</h2><a href="/admin">New article</a>${posts.map(p=>`<p><a href="/admin?edit=${encodeURIComponent(p.slug)}">${esc(p.title)}</a> — ${p.published?'Published':'Draft'}</p>`).join('')}</div><form method="post" action="/admin/price"><h2>Change passport service fee / offer</h2><select name="name">${names.map(n=>`<option>${esc(n)}</option>`).join('')}</select><input name="price" required placeholder="Service fee: ₹3,000 (offer)"><button>Update price</button></form><script>document.getElementById('ai').onsubmit=async e=>{e.preventDefault();const status=document.getElementById('aiStatus');status.textContent='Generating…';try{const r=await fetch('/admin/ai',{method:'POST',body:new FormData(e.target)});if(!r.ok)throw Error();const j=await r.json();document.getElementById('body').value=j.draft;status.textContent='Draft ready. Verify and save manually.'}catch{status.textContent='AI unavailable. You can write manually.'}};</script>`)}
if(path==='/visa-updates'){await ensureUpdates(env);const rows=(await env.DB.prepare("SELECT * FROM visa_monitor ORDER BY category,kind").all()).results;return page("Official visa updates",`<h1>Official visa fees, processing times and appointments</h1><p>Daily source checks. Government charges are separate from our service fees. Live appointment slots are not verified by this service.</p>${monitorSources.map(([category,kind,url])=>{const r=rows.find(x=>x.url===url);return `<article><h2>${esc(category)} — ${esc(kind)}</h2><p>${esc(r?.status||"Awaiting first check")}</p><small>${esc(r?.checked||"")}</small><p class="body">${esc(r?.excerpt||"")}</p><a href="${esc(url)}" rel="noopener noreferrer">Check official information</a></article>`}).join("")}`)}
if(path==='/api/visa-updates'){await ensureUpdates(env);return json((await env.DB.prepare('SELECT * FROM visa_monitor').all()).results)}
if(path==='/api/posts'){return json((await env.DB.prepare('SELECT slug,title,category,summary,updated FROM posts WHERE published=1 ORDER BY updated DESC').all()).results)}
if(path==='/api/prices')return json((await env.DB.prepare('SELECT * FROM prices').all()).results);
if(path==='/blog'||path==='/blog/'){const q=(u.searchParams.get('q')||'').slice(0,100),cat=u.searchParams.get('category')||'';const rows=(await env.DB.prepare('SELECT * FROM posts WHERE published=1 ORDER BY updated DESC').all()).results.filter(p=>(!cat||p.category===cat)&&(!q||(p.title+' '+p.summary).toLowerCase().includes(q.toLowerCase())));return page('Visa news and guides',`<h1>Visa news & travel updates</h1><form><input name="q" placeholder="Search articles" value="${esc(q)}"><select name="category"><option value="">All countries</option>${cats.map(c=>`<option ${cat===c?'selected':''}>${c}</option>`).join('')}</select><button>Search</button></form>${rows.map(p=>`<article><small>${esc(p.category)} · ${esc(p.updated.slice(0,10))}</small><h2><a href="/blog/${encodeURIComponent(p.slug)}">${esc(p.title)}</a></h2><p>${esc(p.summary)}</p></article>`).join('')||'<p>No articles found.</p>'}`)}
if(path.startsWith('/blog/')){const p=await env.DB.prepare('SELECT * FROM posts WHERE slug=? AND published=1').bind(path.slice(6)).first();if(!p)return new Response('Article not found',{status:404});return page(p.title,`<article><small>${esc(p.category)} · ${esc(p.updated.slice(0,10))}</small><h1>${esc(p.title)}</h1><p class="body">${esc(p.body)}</p>${/^https:\/\//i.test(p.source)?`<p><a href="${esc(p.source)}" rel="noopener noreferrer">Official source</a></p>`:''}<p><a href="https://wa.me/919227177735">Ask NoorSky on WhatsApp</a></p></article>`)}
return env.ASSETS.fetch(req)}catch(e){return new Response('Service unavailable. Check Cloudflare bindings and database setup.',{status:503})}}};
async function dailyVisaUpdate(env) {
  const sources = [
    ["UK", "UK visitor visa updates", "https://www.gov.uk/standard-visitor", "https://www.gov.uk/standard-visitor"],
    ["UK", "UK official visa fee updates", "https://www.gov.uk/government/publications/visa-regulations-revised-table", "https://www.gov.uk/government/publications/visa-regulations-revised-table"],
    ["Canada", "Canada immigration news", "https://www.canada.ca/en/immigration-refugees-citizenship/news.html", "https://www.canada.ca/en/immigration-refugees-citizenship/news.html"],
    ["Canada", "Canada official application fees", "https://ircc.canada.ca/english/information/fees/fees.asp", "https://ircc.canada.ca/english/information/fees/fees.asp"],
    ["USA", "USA official visa fees", "https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/fees/fees-visa-services.html", "https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/fees/fees-visa-services.html"],
    ["Schengen", "Schengen visa guidance", "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy/applying-schengen-visa_en", "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy/applying-schengen-visa_en"]
  ];
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS source_checks (url TEXT PRIMARY KEY, hash TEXT NOT NULL)").run();
  const date = new Date(Date.now()+19800000).toISOString().slice(0,10);
  for (const [category,title,url,source] of sources) {
    try {
      const r = await fetch(url,{redirect:"follow",signal:AbortSignal.timeout(20000)});
      if (!r.ok || !r.headers.get("content-type")?.includes("text/html")) throw Error("Source unavailable");
      let content = "";
      const handler = {text(t){if(content.length<150000) content+=t.text;}};
      await new HTMLRewriter().on("main",handler).transform(r).arrayBuffer();
      content=content.replace(/\s+/g," ").trim();
      if(content.length<300) throw Error("Source text unavailable");
      const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(content));
      const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
      const old=await env.DB.prepare("SELECT hash FROM source_checks WHERE url=?").bind(url).first();
      if(old?.hash===hash) continue;
      if(old){
        const slug="official-source-"+hash.slice(0,24)+"-"+category.toLowerCase();
        const body="The official information page has changed since our previous automated check. This does not necessarily mean visa rules or fees have changed. Visit the official source below for the latest applicable information, currency and fee conditions. Checked on "+date+". NoorSky Visa service fees are separate from government fees.";
        await env.DB.prepare("INSERT INTO posts(slug,title,category,summary,body,source,published) VALUES(?,?,?,?,?,?,1) ON CONFLICT(slug) DO NOTHING").bind(slug,title+" — official page update",category,"Official source page change detected; confirm details directly.",body,source).run();
      }
      await env.DB.prepare("INSERT INTO source_checks(url,hash) VALUES(?,?) ON CONFLICT(url) DO UPDATE SET hash=excluded.hash").bind(url,hash).run();
    } catch(e){console.error("Source check failed",url,String(e));}
  }
  await publishGuide(env,date);
}
const monitorSources=[
["USA","Government fees","https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/fees/fees-visa-services.html"],
["USA","Appointment wait estimates","https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/global-visa-wait-times.html"],
["UK","Government fees","https://www.gov.uk/standard-visitor"],
["UK","Processing times","https://www.gov.uk/guidance/visa-processing-times-applications-outside-the-uk"],
["Canada","Government fees","https://ircc.canada.ca/english/information/fees/fees.asp"],
["Canada","Processing times","https://www.canada.ca/en/immigration-refugees-citizenship/services/application/check-processing-times.html"],
["Schengen","Government fees and processing","https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy/applying-schengen-visa_en"]
];
async function ensureUpdates(env){await env.DB.prepare("CREATE TABLE IF NOT EXISTS visa_monitor (url TEXT PRIMARY KEY, category TEXT, kind TEXT, status TEXT, excerpt TEXT, checked TEXT)").run()}
// Only category-specific figures are published; never retain legacy raw excerpts.
function extractFigures(category,kind,text){
 const out=[];
 const add=(label,pattern,format)=>{const m=text.match(pattern);if(m)out.push(label+': '+format(m[1]));};
 if(category==='Schengen'){
 add('Adult short-stay visa fee',/(?:€\s*([0-9]+)\s*(?:for\s+)?adults|(?!)x)/i,n=>'€'+n);
 if(!out.length)add('Adult short-stay visa fee',/([0-9]+)\s*(?:EUR|euros?|€)\s*(?:for\s+)?adults/i,n=>'€'+n);
 if(!out.length)add('Adult short-stay visa fee',/adults\s*[:–-]?\s*(?:pay\s+)?(?:EUR|€)\s*([0-9]+)/i,n=>'€'+n);
 add('Normal processing time',/normal processing time for a visa application is\s+(\d+)\s+days/i,n=>n+' days');
 }else if(category==='UK'&&kind==='Government fees'){
 add('Standard Visitor visa (6 months)',/Standard Visitor visa\s+£\s*([\d,]+)\s+6 months/i,n=>'£'+n);
 if(!out.length)add('Standard Visitor visa (6 months)',/Standard Visitor visa costs\s+£\s*([\d,]+)\s+for up to 6 months/i,n=>'£'+n);
 }else if(category==='UK'&&kind==='Processing times'){
 add('Standard Visitor processing estimate',/Standard Visitor\s+(\d+\s+(?:working days|weeks))/i,n=>n);
 }else if(category==='Canada'&&kind==='Government fees'){
 add('Visitor visa per person',/Visitor visa\s*[-–]\s*per person\s+Single or multiple[- ]entry[^$\d]{0,160}\$?\s*([\d,]+\.\d{2})/i,n=>'CAD '+n);
 }else if(category==='USA'&&kind==='Government fees'){
 add('Non-petition-based application fee (includes B visas)',/Non-petition-based[^$]{0,200}\$\s*([\d,]+(?:\.\d{2})?)/i,n=>'USD '+n);
 }
 return out.join('\n');
}
async function ensureVerified(env){await env.DB.prepare('CREATE TABLE IF NOT EXISTS visa_verified (url TEXT PRIMARY KEY, excerpt TEXT NOT NULL, verified TEXT NOT NULL)').run()}
async function runDaily(env){
 await ensureUpdates(env);await ensureVerified(env);
 try{await dailyVisaUpdate(env)}catch(e){console.error('Blog update failed',String(e))}
 for(const [category,kind,url] of monitorSources){
 let excerpt='',status='Source unavailable; verify directly';
 const checked=new Date().toISOString();
 try{
 const r=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(15000),headers:{Accept:'text/html,application/xhtml+xml','Accept-Language':'en'}});
 if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error('HTTP '+r.status);
 let content='';
 await new HTMLRewriter().on('script,style,noscript,template',{element(e){e.remove()}}).on('body',{text(t){if(content.length<250000)content+=t.text+(t.lastInTextNode?' ':'')}}).transform(r).arrayBuffer();
 content=content.replace(/&nbsp;|&#160;|\u00a0/g,' ').replace(/&euro;|&#8364;/g,'€').replace(/&pound;|&#163;/g,'£').replace(/\s+/g,' ').trim();
 excerpt=extractFigures(category,kind,content);
 status=excerpt?'Official figures extracted; confirm applicability':'No reliable figure extracted; check official link';
 if(excerpt)await env.DB.prepare('INSERT INTO visa_verified VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET excerpt=excluded.excerpt,verified=excluded.verified').bind(url,excerpt,checked).run();
 }catch(e){console.error('Monitor',url,String(e));}
 if(!excerpt){const old=await env.DB.prepare('SELECT * FROM visa_verified WHERE url=?').bind(url).first();if(old){excerpt=old.excerpt;status+=' — last extracted '+old.verified.slice(0,10)+'; not reverified';}}
 await env.DB.prepare('INSERT INTO visa_monitor(url,category,kind,status,excerpt,checked) VALUES(?,?,?,?,?,?) ON CONFLICT(url) DO UPDATE SET status=excluded.status,excerpt=excluded.excerpt,checked=excluded.checked').bind(url,category,kind,status,excerpt,checked).run();
 }
}
const guideTopics=[
["USA","How to review your DS-160 before submission","https://travel.state.gov/","Review names, passport details, travel purpose and employment information against your records. Correct errors using official instructions. Never invent details."],
["UK","Organising financial evidence for a UK visitor visa","https://www.gov.uk/standard-visitor","Organise genuine financial records and explain the funding of your trip. Ensure your travel budget is consistent with your circumstances."],
["Canada","Explaining your purpose of visit to Canada","https://www.canada.ca/","Prepare a clear description of your actual visit, accommodation and funding. Keep supporting records consistent."],
["Schengen","Planning a consistent Schengen travel itinerary","https://home-affairs.ec.europa.eu/","Organise your intended dates, accommodation and transport. Check which consulate is responsible for your application using official guidance."],
["USA","Preparing truthful answers for a US visa interview","https://travel.state.gov/","Review your actual travel plans and application. Answer questions clearly and truthfully without memorising fabricated responses."],
["UK","Preparing a family visit to the United Kingdom","https://www.gov.uk/standard-visitor","Explain your relationship to your host, intended stay and funding. Consult official guidance for applicable evidence."],
["Canada","Reviewing documents before a Canada visitor application","https://www.canada.ca/","Check document readability, consistency and validity. Follow the current official checklist for your circumstances."],
["Schengen","Organising travel insurance for a Schengen trip","https://home-affairs.ec.europa.eu/","Review the applicable official insurance requirements and compare them with your policy before submission."]
];
async function publishGuide(env,date){const existing=await env.DB.prepare("SELECT slug FROM posts WHERE slug=?").bind("daily-visa-guide-"+date).first();if(existing)return;for(const [category,title,source,body] of guideTopics){if(await env.DB.prepare("SELECT slug FROM posts WHERE title=?").bind(title).first())continue;await env.DB.prepare("INSERT INTO posts(slug,title,category,summary,body,source,published) VALUES(?,?,?,?,?,?,1) ON CONFLICT(slug) DO NOTHING").bind("daily-visa-guide-"+date,title,category,"General visa preparation guidance for Indian travellers.",body,source).run();return}console.log("Unique guide topics exhausted; add reviewed topics before publishing more.")}
