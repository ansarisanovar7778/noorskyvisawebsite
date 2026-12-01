const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=x=>Response.json(x,{headers:{'Cache-Control':'no-store'}});
const page=(title,body)=>new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | NoorSky Visa</title><style>*{box-sizing:border-box}body{margin:0;background:#f3f7fc;color:#102440;font:16px system-ui}header{background:#071b3d;color:white;padding:20px}header a{color:white;margin-right:20px}main{max-width:1000px;margin:auto;padding:24px}article,form,.panel{background:white;border:1px solid #dfe8f2;border-radius:16px;padding:22px;margin:15px 0}h1,h2{color:#071b3d}a{color:#2466b4}input,textarea,select,button{font:inherit;padding:12px;border:1px solid #bac9da;border-radius:8px}input,textarea,select{width:100%;margin:6px 0 14px}button{background:#071b3d;color:white;cursor:pointer;margin:4px}label{display:block;font-weight:600}p{line-height:1.7}footer{padding:24px;text-align:center;font-size:12px} .body{white-space:pre-wrap;overflow-wrap:anywhere}</style><header><a href="/">NoorSky Visa</a><a href="/blog">Visa Blog</a></header><main>${body}</main><footer>Independent visa & passport consultancy. Not affiliated with any government authority. No approval or appointment guarantees. T&C Apply.</footer></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const cats=['USA','UK','Canada','Schengen','Dubai','Passport','Other'];
const names=['Fresh Passport','Tatkaal Passport','Child Passport','Police Clearance (PCC)','Lost / Damaged'];
function authorized(req,env){if(!env.ADMIN_PASSWORD)return false;const h=req.headers.get('Authorization')||'';try{return h.startsWith('Basic ')&&atob(h.slice(6))==='admin:'+env.ADMIN_PASSWORD}catch{return false}}
export default {async scheduled(event,env,ctx){ctx.waitUntil(dailyVisaUpdate(env));},async fetch(req,env){const u=new URL(req.url),path=u.pathname;try{
if(path==='/admin'||path.startsWith('/admin/')){if(!authorized(req,env))return new Response('Admin login required',{status:401,headers:{'WWW-Authenticate':'Basic realm="NoorSky Admin", charset="UTF-8"','Cache-Control':'no-store'}});if(req.method==='POST'&&req.headers.get('Origin')!==u.origin)return new Response('Invalid origin',{status:403});
if(path==='/admin/save'&&req.method==='POST'){const f=await req.formData();const slug=String(f.get('slug')||'').trim();const title=String(f.get('title')||'').trim(),body=String(f.get('body')||'').trim(),category=String(f.get('category')),summary=String(f.get('summary')||''),source=String(f.get('source')||'');if(!/^[a-z0-9-]{1,100}$/.test(slug)||!title||!body||!cats.includes(category)||title.length>200||body.length>30000||summary.length>500||(source&&!/^https:\/\//i.test(source)))return new Response('Invalid article fields',{status:400});await env.DB.prepare('INSERT INTO posts(slug,title,category,summary,body,source,published) VALUES(?,?,?,?,?,?,?) ON CONFLICT(slug) DO UPDATE SET title=excluded.title,category=excluded.category,summary=excluded.summary,body=excluded.body,source=excluded.source,published=excluded.published,updated=CURRENT_TIMESTAMP').bind(slug,title,category,summary,body,source,f.get('publish')==='yes'?1:0).run();return Response.redirect(u.origin+'/admin',303)}
if(path==='/admin/price'&&req.method==='POST'){const f=await req.formData(),name=String(f.get('name')),price=String(f.get('price')||'');if(!names.includes(name)||!price||price.length>100)return new Response('Invalid price',{status:400});await env.DB.prepare('INSERT INTO prices VALUES(?,?) ON CONFLICT(name) DO UPDATE SET price=excluded.price').bind(name,price).run();return Response.redirect(u.origin+'/admin',303)}
if(path==='/admin/ai'&&req.method==='POST'){const f=await req.formData(),topic=String(f.get('topic')||'').slice(0,300);const result=await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast',{messages:[{role:'system',content:'Draft a general visa guidance article for Indian travellers. Do not invent current rules, fees, eligibility or news. Mark facts requiring official verification. Plain text only.'},{role:'user',content:topic}],max_tokens:900});return json({draft:result.response||''})}
const {results:posts}=await env.DB.prepare('SELECT * FROM posts ORDER BY updated DESC').all();const p=posts.find(x=>x.slug===u.searchParams.get('edit'))||{};return page('Admin',`<h1>Mobile admin dashboard</h1><p>Draft, review and publish articles. Verify all visa information before publishing.</p><form id="ai"><label>AI draft topic</label><input name="topic" required><button>Generate draft</button><p id="aiStatus"></p></form><form method="post" action="/admin/save"><h2>Article editor</h2><label>URL slug (lowercase, hyphens)</label><input name="slug" pattern="[a-z0-9-]+" required value="${esc(p.slug)}"><label>Title</label><input name="title" required value="${esc(p.title)}"><label>Category</label><select name="category">${cats.map(c=>`<option ${p.category===c?'selected':''}>${c}</option>`).join('')}</select><label>Short summary</label><textarea name="summary" maxlength="500">${esc(p.summary)}</textarea><label>Article text</label><textarea id="body" name="body" rows="12" required>${esc(p.body)}</textarea><label>Official source URL</label><input name="source" type="url" value="${esc(p.source)}"><label>Status</label><select name="publish"><option value="no">Draft / unpublish</option><option value="yes" ${p.published?'selected':''}>Publish</option></select><button>Save article</button></form><div class="panel"><h2>Manage articles</h2><a href="/admin">New article</a>${posts.map(p=>`<p><a href="/admin?edit=${encodeURIComponent(p.slug)}">${esc(p.title)}</a> — ${p.published?'Published':'Draft'}</p>`).join('')}</div><form method="post" action="/admin/price"><h2>Change passport service fee / offer</h2><select name="name">${names.map(n=>`<option>${esc(n)}</option>`).join('')}</select><input name="price" required placeholder="Service fee: ₹3,000 (offer)"><button>Update price</button></form><script>document.getElementById('ai').onsubmit=async e=>{e.preventDefault();const status=document.getElementById('aiStatus');status.textContent='Generating…';try{const r=await fetch('/admin/ai',{method:'POST',body:new FormData(e.target)});if(!r.ok)throw Error();const j=await r.json();document.getElementById('body').value=j.draft;status.textContent='Draft ready. Verify and save manually.'}catch{status.textContent='AI unavailable. You can write manually.'}};</script>`)}
if(path==='/api/posts'){return json((await env.DB.prepare('SELECT slug,title,category,summary,updated FROM posts WHERE published=1 ORDER BY updated DESC').all()).results)}
if(path==='/api/prices')return json((await env.DB.prepare('SELECT * FROM prices').all()).results);
if(path==='/blog'||path==='/blog/'){const q=(u.searchParams.get('q')||'').slice(0,100),cat=u.searchParams.get('category')||'';const rows=(await env.DB.prepare('SELECT * FROM posts WHERE published=1 ORDER BY updated DESC').all()).results.filter(p=>(!cat||p.category===cat)&&(!q||(p.title+' '+p.summary).toLowerCase().includes(q.toLowerCase())));return page('Visa news and guides',`<h1>Visa news & travel updates</h1><form><input name="q" placeholder="Search articles" value="${esc(q)}"><select name="category"><option value="">All countries</option>${cats.map(c=>`<option ${cat===c?'selected':''}>${c}</option>`).join('')}</select><button>Search</button></form>${rows.map(p=>`<article><small>${esc(p.category)} · ${esc(p.updated.slice(0,10))}</small><h2><a href="/blog/${encodeURIComponent(p.slug)}">${esc(p.title)}</a></h2><p>${esc(p.summary)}</p></article>`).join('')||'<p>No articles found.</p>'}`)}
if(path.startsWith('/blog/')){const p=await env.DB.prepare('SELECT * FROM posts WHERE slug=? AND published=1').bind(path.slice(6)).first();if(!p)return new Response('Article not found',{status:404});return page(p.title,`<article><small>${esc(p.category)} · ${esc(p.updated.slice(0,10))}</small><h1>${esc(p.title)}</h1><p class="body">${esc(p.body)}</p>${/^https:\/\//i.test(p.source)?`<p><a href="${esc(p.source)}" rel="noopener noreferrer">Official source</a></p>`:''}<p><a href="https://wa.me/919227177735">Ask NoorSky on WhatsApp</a></p></article>`)}
return env.ASSETS.fetch(req)}catch(e){return new Response('Service unavailable. Check Cloudflare bindings and database setup.',{status:503})}}};
async function dailyVisaUpdate(env) {
  const topics = [
    ["USA", "USA tourist visa interview preparation", "https://travel.state.gov/"],
    ["UK", "UK visitor visa document preparation", "https://www.gov.uk/standard-visitor"],
    ["Canada", "Canada visitor visa application guidance", "https://www.canada.ca/"],
    ["Schengen", "Schengen tourist visa document preparation", "https://home-affairs.ec.europa.eu/"],
    ["Passport", "Indian passport application guidance", "https://www.passportindia.gov.in/"]
  ];

  const day = Math.floor(Date.now() / 86400000);
  const date = new Date().toISOString().slice(0, 10);
  const [category, title, source] = topics[day % topics.length];
  const slug = "daily-visa-guide-" + date;

  const result = await env.AI.run(
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    {
      messages: [
        {
          role: "system",
          content: "Write a professional visa guidance article for Indian travellers for NoorSky Visa. Do not invent fees, current rules, news or processing times. Plain text only."
        },
        {
          role: "user",
          content: title
        }
      ],
      max_tokens: 900
    }
  );

  const body = String(result.response || "").trim();
  if (!body) throw new Error("Empty AI draft");

  await env.DB.prepare(
    "INSERT INTO posts(slug,title,category,summary,body,source,published) VALUES(?,?,?,?,?,?,?) ON CONFLICT(slug) DO NOTHING"
  ).bind(
    slug,
    title,
    category,
    "Practical visa guidance for Indian travellers.",
    body,
    source,
    0
  ).run();
}
