const express=require('express'),app=express(),crypto=require('node:crypto'),zlib=require('node:zlib'),fs=require('node:fs')
try{process.loadEnvFile?.()}catch{}
const SB_URL=(process.env.SUPABASE_URL||'').replace(/\/$/,'')
const SB_KEY=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||''
const SB_SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY||''
const SB_ON=Boolean(SB_URL&&SB_KEY)
const CLOUD=SB_ON&&process.env.CLOUD_PERSIST==='1'
const STRIPE_KEY=process.env.STRIPE_SECRET_KEY||''
const STRIPE_WEBHOOK=process.env.STRIPE_WEBHOOK_SECRET||''
const STRIPE_PRICE=process.env.STRIPE_PRICE_ID_MONTHLY||''
const STRIPE_PRICE_YEARLY=process.env.STRIPE_PRICE_ID_YEARLY||''
const STRIPE_ON=Boolean(STRIPE_KEY&&STRIPE_PRICE)
const GOOGLE_ON=SB_ON&&process.env.GOOGLE_AUTH==='1'
app.set('trust proxy',1)
const db=new (require('node:sqlite').DatabaseSync)(process.env.DB||'revuu.db')
db.exec('CREATE TABLE IF NOT EXISTS profiles(token TEXT PRIMARY KEY,data TEXT)')
const rows=t=>db.prepare('SELECT data FROM '+t+' ORDER BY rowid DESC').all().map(r=>JSON.parse(r.data))
const library=require('./library'),spotlight=require('./spotlight'),channelsMeta=require('./channels')
const catalog=require('./public/catalog.json')
const token=()=>crypto.randomBytes(24).toString('hex')
app.post('/api/stripe/webhook',express.raw({type:'application/json'}),async(req,res)=>{
 if(!STRIPE_WEBHOOK||!SB_SERVICE)return res.sendStatus(503)
 const sig=req.get('stripe-signature')||''
 const parts=Object.fromEntries(sig.split(',').map(p=>p.split('=')))
 if(!parts.t||!parts.v1)return res.sendStatus(400)
 const expected=crypto.createHmac('sha256',STRIPE_WEBHOOK).update(parts.t+'.'+req.body.toString('utf8')).digest('hex')
 if(!crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(parts.v1)))return res.sendStatus(400)
 const ev=JSON.parse(req.body.toString('utf8'))
 const obj=ev.data?.object||{}
 const setPlus=async(userId,val,custId)=>{
  if(!userId)return
  const r=await fetch(SB_URL+'/rest/v1/member_state?id=eq.'+userId+'&select=data',{headers:{apikey:SB_SERVICE,Authorization:'Bearer '+SB_SERVICE}})
  const rowsData=await r.json().catch(()=>[])
  const cur=rowsData?.[0]?.data
  if(!cur)return
  cur.plus=Boolean(val)
  if(custId)cur.stripeCustomer=custId
  await fetch(SB_URL+'/rest/v1/member_state?id=eq.'+userId,{method:'PATCH',headers:{apikey:SB_SERVICE,Authorization:'Bearer '+SB_SERVICE,'Content-Type':'application/json'},body:JSON.stringify({data:cur})})
  invalidateCloudPeople()
 }
 if(ev.type==='checkout.session.completed')await setPlus(obj.client_reference_id,true,obj.customer)
 if(ev.type==='customer.subscription.deleted'&&obj.metadata?.user_id)await setPlus(obj.metadata.user_id,false,obj.customer)
 res.json({received:true})
})
app.use(express.json({limit:'2mb'}))
app.use((req,res,next)=>{
 if(!/\bgzip\b/.test(req.headers['accept-encoding']||''))return next()
 const send=res.send.bind(res)
 res.send=body=>{
  if(body&&typeof body==='string'&&body.length>1024&&!res.getHeader('Content-Encoding')){
   res.set('Content-Encoding','gzip');res.set('Vary','Accept-Encoding')
   return send(zlib.gzipSync(body,{level:6}))
  }
  return send(body)
 }
 next()
})
app.get('/health',(req,res)=>res.json({ok:true}))
function parseCookie(req,name){
 const m=req.headers.cookie?.match(new RegExp('(?:^|; )'+name+'=([^;]+)'))
 return m?decodeURIComponent(m[1]):''
}
function setAuthCookies(res,session){
 const opts={httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:31536000000}
 if(session?.access_token)res.cookie('revuu_jwt',session.access_token,opts)
 if(session?.refresh_token)res.cookie('revuu_ref',session.refresh_token,opts)
}
async function sbRest(path,opts={}){
 const headers={apikey:SB_KEY,'Content-Type':'application/json',...(opts.jwt?{Authorization:'Bearer '+opts.jwt}:{}),...(opts.headers||{})}
 const r=await fetch(SB_URL+'/rest/v1'+path,{method:opts.method||'GET',headers,body:opts.body?JSON.stringify(opts.body):undefined})
 const data=await r.json().catch(()=>null)
 return {ok:r.ok,status:r.status,data}
}
async function sbUserFromReq(req,res){
 let jwt=parseCookie(req,'revuu_jwt')
 const ref=parseCookie(req,'revuu_ref')
 if(!jwt&&!ref)return null
 if(jwt){
  const r=await fetch(SB_URL+'/auth/v1/user',{headers:{apikey:SB_KEY,Authorization:'Bearer '+jwt}})
  if(r.ok){const u=await r.json();return {user:u,jwt}}
 }
 if(ref){
  const r=await sbAuth('/token?grant_type=refresh_token',{refresh_token:ref})
  if(r.ok&&r.data?.access_token&&r.data?.user){
   setAuthCookies(res,r.data)
   return {user:r.data.user,jwt:r.data.access_token}
  }
 }
 return null
}
const AVATARS=['/avatars/beret.jpg','/avatars/popcorn.jpg','/avatars/gamer.jpg','/avatars/curious.jpg','/avatars/cool.jpg','/avatars/crown.jpg','/avatars/cine.jpg','/avatars/chef.jpg','/avatars/pirate.jpg','/avatars/astro.jpg','/avatars/ninja.jpg']
const defaultHandle=id=>'Cinéphile '+String(id||'').slice(0,4)
const normName=s=>String(s||'').trim().normalize('NFKC').toLowerCase()
const sanitizePeople=(list,selfId)=>list.map(p=>{
 const {stripeCustomer,taste,...pub}=p
 return p.id===selfId?pub:{...pub,email:undefined,notes:undefined,needsPseudo:undefined}
})
function makeProfile(id,name,email='',avatar='',needsPseudo=false){
 const pick=avatar||AVATARS[crypto.randomInt(AVATARS.length)]
 return {id,name:String(name||'Cinéphile').slice(0,30),bio:'',avatar:String(pick),email,plus:false,...(needsPseudo?{needsPseudo:true}:{}),seen:[],later:[],likes:[],fav:[],follow:[],logs:[],lists:[],hearts:[],comments:[],channels:[]}
}
let cloudPeopleCache=null,cloudPeopleAt=0,cloudPeoplePending=null
function invalidateCloudPeople(){cloudPeopleCache=null;cloudPeopleAt=0}
async function cloudPeople(force=false){
 if(!force&&cloudPeopleCache&&Date.now()-cloudPeopleAt<20000)return cloudPeopleCache
 if(!force&&cloudPeoplePending)return cloudPeoplePending
 cloudPeoplePending=sbRest('/member_state?select=data&order=updated_at.desc').then(r=>{
  const list=Array.isArray(r.data)?r.data.map(x=>x.data).filter(x=>x&&x.id):[]
  cloudPeopleCache=list;cloudPeopleAt=Date.now();cloudPeoplePending=null
  return list
 }).catch(e=>{cloudPeoplePending=null;if(cloudPeopleCache)return cloudPeopleCache;throw e})
 return cloudPeoplePending
}
app.use('/api',async(req,res,next)=>{
 res.set('Cache-Control','no-store')
 const origin=req.get('origin')
 const expected=req.protocol+'://'+req.get('host')
 if(req.method==='POST'&&(!req.is('application/json')||(origin!==expected&&origin!=='http://'+req.get('host')&&origin!=='https://'+req.get('host'))))return res.sendStatus(403)
 if(CLOUD){
  const sess=await sbUserFromReq(req,res)
  if(sess){
   req.sb=sess
   const r=await sbRest('/member_state?id=eq.'+sess.user.id+'&select=data',{jwt:sess.jwt})
   let data=r.data?.[0]?.data
   if(!data){
    const chosenName=sess.user.app_metadata?.provider==='email'?String(sess.user.user_metadata?.name||'').trim():''
    data=makeProfile(sess.user.id.slice(0,12),chosenName||defaultHandle(sess.user.id),sess.user.email,'',!chosenName)
    await sbRest('/member_state',{method:'POST',jwt:sess.jwt,headers:{Prefer:'resolution=merge-duplicates'},body:{id:sess.user.id,data}})
    invalidateCloudPeople()
   }
   req.user={...makeProfile(sess.user.id.slice(0,12),defaultHandle(sess.user.id)),...data,email:sess.user.email}
  }else{
   req.user=makeProfile('guest','Invité')
  }
  return next()
 }
 let key=req.headers.cookie?.match(/(?:^|; )revuu=([a-f0-9_]+)/)?.[1]
 let row=db.prepare('SELECT data FROM profiles WHERE token=?').get(key||'')
 if(!row){
  key=token()
  let id=token().slice(0,12)
  req.user=makeProfile(id,'Cinéphile '+id.slice(0,4))
  db.prepare('INSERT INTO profiles VALUES(?,?)').run(key,JSON.stringify(req.user))
  res.cookie('revuu',key,{httpOnly:true,sameSite:'strict',maxAge:31536000000})
 }else req.user=JSON.parse(row.data)
 req.key=key
 next()
})
db.exec("CREATE TABLE IF NOT EXISTS proposals(handle TEXT PRIMARY KEY, created INTEGER NOT NULL, state TEXT DEFAULT 'pending')")
db.exec("CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY AUTOINCREMENT, reporter TEXT, target_type TEXT NOT NULL, target_key TEXT NOT NULL, reason TEXT, created INTEGER NOT NULL)")
app.post('/api/proposals',async(req,res)=>{
 if(CLOUD&&!req.sb)return res.status(401).json({error:'Connexion requise'})
 const handle=String(req.body?.handle||'').trim().normalize('NFC').replace(/^@/,'').toLowerCase()
 if(!/^[\p{L}\p{N}][\p{L}\p{N}_.-]{1,39}$/u.test(handle)||/^(youtube\.com|youtu\.be|www\.)/.test(handle))return res.sendStatus(400)
 if(CLOUD){
  const r=await sbRest('/proposals',{method:'POST',jwt:req.sb.jwt,body:{handle,proposed_by:req.sb.user.id,state:'pending'}})
  return res.json({added:r.ok})
 }
 const added=db.prepare('INSERT OR IGNORE INTO proposals(handle,created) VALUES(?,?)').run(handle,Date.now()).changes
 res.json({added:!!added})
})
app.get('/api/proposals',(req,res)=>{
 res.json(db.prepare('SELECT handle,created,state FROM proposals ORDER BY created DESC').all())
})
app.post('/api/proposals/review',(req,res)=>{
 if(CLOUD)return res.status(403).json({error:'Modération réservée au tableau Supabase'})
 const handle=String(req.body?.handle||'').trim().toLowerCase()
 const state=String(req.body?.state||'')
 if(!handle||!['pending','approved','rejected'].includes(state))return res.sendStatus(400)
 const changed=db.prepare('UPDATE proposals SET state=? WHERE handle=?').run(state,handle).changes
 if(!changed)return res.sendStatus(404)
 res.json(db.prepare('SELECT handle,created,state FROM proposals ORDER BY created DESC').all())
})
app.get('/api/surprise',(req,res)=>{
 spotlight.load()
 const v=library.surprise(req.query,req.user)
 if(!v)return res.sendStatus(404)
 res.json(v)
})
app.get('/api/video/:id',(req,res)=>{
 spotlight.load()
 const v=library.find(req.params.id)
 if(!v)return res.sendStatus(404)
 const related=library.sample(v.channel).filter(x=>x.id!==v.id).slice(0,4).map(spotlight.decorate)
 res.json({video:spotlight.decorate(v),related})
})
app.get('/api/channel',async(req,res)=>{
 await library.refreshChannelRSS(req.query.name)
 const info=library.channelStats(req.query.name,req.user,CLOUD?await cloudPeople():rows('profiles'))
 if(!info)return res.sendStatus(404)
 res.json(info)
})
async function sbAuth(path,body){
 const r=await fetch(SB_URL+'/auth/v1'+path,{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await r.json().catch(()=>({}))
 return {ok:r.ok,status:r.status,data}
}
function attachAccount(res,sbUser,fallbackName,needsPseudo=false){
 const tok='sb_'+sbUser.id.replace(/-/g,'')
 const row=db.prepare('SELECT data FROM profiles WHERE token=?').get(tok)
 if(!row){
  const u=makeProfile(sbUser.id.slice(0,12),fallbackName||defaultHandle(sbUser.id),sbUser.email,'',needsPseudo)
  db.prepare('INSERT INTO profiles VALUES(?,?)').run(tok,JSON.stringify(u))
 }
 res.cookie('revuu',tok,{httpOnly:true,sameSite:'strict',maxAge:31536000000})
}
app.post('/api/auth/signup',async(req,res)=>{
 if(!SB_ON)return res.status(503).json({error:'Supabase non configuré'})
 const email=String(req.body?.email||'').trim().toLowerCase()
 const password=String(req.body?.password||'')
 const name=String(req.body?.name||'').trim().slice(0,30)
 if(!email.includes('@')||password.length<6)return res.status(400).json({error:'Email valide et mot de passe (6 car. min) requis.'})
 if(name){
  const existing=CLOUD?await cloudPeople():rows('profiles')
  if(existing.some(p=>normName(p.name)===normName(name)))return res.status(409).json({error:'Ce pseudo est déjà pris.'})
 }
 const r=await sbAuth('/signup',{email,password,data:{name}})
 if(!r.ok)return res.status(r.status).json({error:r.data?.msg||r.data?.error_description||'Inscription impossible.'})
 const user=r.data?.user||r.data
 if(user?.id&&r.data?.access_token){
  if(CLOUD){
   setAuthCookies(res,r.data)
   const u=makeProfile(user.id.slice(0,12),name||user.email.split('@')[0],user.email)
   await sbRest('/member_state',{method:'POST',jwt:r.data.access_token,headers:{Prefer:'resolution=merge-duplicates'},body:{id:user.id,data:u}})
   invalidateCloudPeople()
  }else attachAccount(res,user,name)
  return res.json({ok:true,email:user.email,confirmRequired:false})
 }
 res.json({ok:true,email,confirmRequired:true})
})
app.post('/api/auth/login',async(req,res)=>{
 if(!SB_ON)return res.status(503).json({error:'Supabase non configuré'})
 const email=String(req.body?.email||'').trim().toLowerCase()
 const password=String(req.body?.password||'')
 const r=await sbAuth('/token?grant_type=password',{email,password})
 if(!r.ok||!r.data?.user)return res.status(401).json({error:'Email ou mot de passe incorrect.'})
 if(CLOUD)setAuthCookies(res,r.data)
 else attachAccount(res,r.data.user)
 res.json({ok:true,email:r.data.user.email})
})
app.post('/api/auth/session',async(req,res)=>{
 if(!SB_ON)return res.status(503).json({error:'Supabase non configuré'})
 const access_token=String(req.body?.access_token||'')
 const refresh_token=String(req.body?.refresh_token||'')
 if(!access_token)return res.sendStatus(400)
 const r=await fetch(SB_URL+'/auth/v1/user',{headers:{apikey:SB_KEY,Authorization:'Bearer '+access_token}})
 if(!r.ok)return res.status(401).json({error:'Session invalide'})
 const user=await r.json()
 if(CLOUD){
  setAuthCookies(res,{access_token,refresh_token})
  const cur=await sbRest('/member_state?id=eq.'+user.id+'&select=data',{jwt:access_token})
  if(!cur.data?.[0]){
   const u=makeProfile(user.id.slice(0,12),defaultHandle(user.id),user.email,'',true)
   await sbRest('/member_state',{method:'POST',jwt:access_token,headers:{Prefer:'resolution=merge-duplicates'},body:{id:user.id,data:u}})
   invalidateCloudPeople()
  }
 }else attachAccount(res,user,defaultHandle(user.id),true)
 res.json({ok:true,email:user.email})
})
app.get('/api/auth/google',(req,res)=>{
 if(!GOOGLE_ON)return res.status(503).send('Connexion Google non activée')
 const origin=req.protocol+'://'+req.get('host')
 res.redirect(SB_URL+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(origin+'/'))
})
app.post('/api/stripe/checkout',async(req,res)=>{
 if(!STRIPE_ON)return res.status(503).json({error:'Stripe non configuré'})
 if(CLOUD&&!req.sb)return res.status(401).json({error:'Connexion requise'})
 const origin=req.protocol+'://'+req.get('host')
 const priceId=req.body?.plan==='year'&&STRIPE_PRICE_YEARLY?STRIPE_PRICE_YEARLY:STRIPE_PRICE
 const body=new URLSearchParams({
  mode:'subscription',
  'line_items[0][price]':priceId,
  'line_items[0][quantity]':'1',
  success_url:origin+'/#profile/'+(req.user.id||'')+'/stats',
  cancel_url:origin+'/#profile/'+(req.user.id||'')+'/stats',
  client_reference_id:req.sb?.user?.id||req.user.id,
  'subscription_data[metadata][user_id]':req.sb?.user?.id||req.user.id,
  ...(req.user.email?{customer_email:req.user.email}:{})
 })
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+STRIPE_KEY,'Content-Type':'application/x-www-form-urlencoded'},body})
 const data=await r.json().catch(()=>({}))
 if(!r.ok||!data.url)return res.status(500).json({error:data.error?.message||'Paiement indisponible'})
 res.json({url:data.url})
})
app.post('/api/stripe/portal',async(req,res)=>{
 if(!STRIPE_ON||!req.user.stripeCustomer)return res.status(400).json({error:'Aucun abonnement Stripe trouvé'})
 const origin=req.protocol+'://'+req.get('host')
 const body=new URLSearchParams({customer:req.user.stripeCustomer,return_url:origin+'/#profile/'+req.user.id+'/stats'})
 const r=await fetch('https://api.stripe.com/v1/billing_portal/sessions',{method:'POST',headers:{Authorization:'Bearer '+STRIPE_KEY,'Content-Type':'application/x-www-form-urlencoded'},body})
 const data=await r.json().catch(()=>({}))
 if(!r.ok||!data.url)return res.status(500).json({error:'Portail indisponible'})
 res.json({url:data.url})
})
app.post('/api/auth/logout',(req,res)=>{
 res.clearCookie('revuu');res.clearCookie('revuu_jwt');res.clearCookie('revuu_ref')
 res.json({ok:true})
})
app.post('/api/auth/reset',async(req,res)=>{
 if(!SB_ON)return res.status(503).json({error:'Supabase non configuré'})
 const email=String(req.body?.email||'').trim().toLowerCase()
 if(!email.includes('@'))return res.status(400).json({error:'Adresse email invalide.'})
 await sbAuth('/recover',{email})
 res.json({ok:true})
})
app.post('/api/report',async(req,res)=>{
 const targetType=String(req.body?.type||'')
 const targetKey=String(req.body?.key||'').trim().slice(0,80)
 const reason=String(req.body?.reason||'').trim().slice(0,500)
 if(!['review','comment','profile'].includes(targetType)||!targetKey)return res.sendStatus(400)
 if(CLOUD){
  if(!req.sb)return res.status(401).json({error:'Connexion requise'})
  const r=await sbRest('/reports',{method:'POST',jwt:req.sb.jwt,body:{reporter:req.sb.user.id,target_type:targetType,target_key:targetKey,reason}})
  if(!r.ok)return res.sendStatus(500)
  return res.json({ok:true})
 }
 db.prepare('INSERT INTO reports(reporter,target_type,target_key,reason,created) VALUES(?,?,?,?,?)').run(req.user.id,targetType,targetKey,reason,Date.now())
 res.json({ok:true})
})
const featuredIds=['Ss6vLmLcCbU','j3VzaBcoDAI','kxFk5ubDTXw','qVZhwYupcg4','CnMLdZ_ql0U','vc0Zh1ksKc0','BwDhv2C8vH4','ioqIa5sTcUg','UgptF8QkDPs','8c_wsHwZeyw','AxpyNjD31qI','tqlO9KrD8vc','C6x8hMTs2g8']
const baseVideoIds=new Set([...featuredIds,...catalog.slice(0,120).map(v=>v.id)])
let cachedBaseState=null,cachedBaseAt=0
function getBaseState(){
 if(cachedBaseState&&Date.now()-cachedBaseAt<300000)return cachedBaseState
 const discovery=spotlight.selection(library.sample,library.sampleLong)
 const themes=channelsMeta.summary(library.indexedChannels())
 const baseVideos=[...baseVideoIds].map(library.find).filter(Boolean).map(spotlight.decorate)
 cachedBaseState={discovery,themes,baseVideos}
 cachedBaseAt=Date.now()
 return cachedBaseState
}
app.get('/api/state',async(req,res)=>{
 const people=CLOUD?[...(await cloudPeople())]:rows('profiles')
 if(CLOUD&&req.sb&&!people.some(p=>p.id===req.user.id))people.unshift(req.user)
 const {discovery,themes,baseVideos}=getBaseState()
 const extraIds=new Set()
 for(const p of people){
  for(const id of [...p.seen,...p.later,...p.fav,...p.likes,...p.logs.map(l=>l.id),...p.lists.flatMap(l=>l.ids)]){
   if(!baseVideoIds.has(id))extraIds.add(id)
  }
 }
 const extraVideos=[...extraIds].map(library.find).filter(Boolean).map(spotlight.decorate)
 const pendingProposals=CLOUD?0:db.prepare("SELECT count(*) n FROM proposals WHERE state='pending'").get().n
 const safePeople=sanitizePeople(people,req.user.id)
 res.json({id:CLOUD&&!req.sb?'':req.user.id,auth:{enabled:SB_ON,cloud:CLOUD,google:GOOGLE_ON,stripe:STRIPE_ON,stripeYearly:Boolean(STRIPE_KEY&&STRIPE_PRICE_YEARLY),email:req.user.email||''},people:safePeople,discovery,themes,pendingProposals,videos:[...baseVideos,...extraVideos]})
})
app.get('/api/search',async(req,res)=>{
 spotlight.load()
 if(req.query.channel&&(!req.query.page||req.query.page==='0'))await library.refreshChannelRSS(req.query.channel)
 const users=req.query.filter==='top'?(CLOUD?await cloudPeople():rows('profiles')):[]
 const page=library.search(req.query,req.user,users)
 page.results.forEach(spotlight.decorate)
 res.json(page)
})
app.post('/api/save',async(req,res)=>{
 if(CLOUD&&!req.sb)return res.status(401).json({error:'Connecte-toi pour enregistrer ton journal.'})
 let u=req.body
 if(u.id!==req.user.id||Object.keys(req.user).some(k=>(k==='stripeCustomer'||k==='taste')?false:(k==='plus'||k==='needsPseudo')?(u[k]!==undefined&&typeof u[k]!=='boolean'):(k==='goal')?(u.goal!==undefined&&typeof u.goal!=='number'):(k==='notes')?(u.notes!==undefined&&(typeof u.notes!=='object'||Array.isArray(u.notes))):(k==='email'||k==='avatar'||k==='banner'||k==='accent'||k==='pinnedLog'||k==='mood')?(u[k]!==undefined&&typeof u[k]!=='string'):Array.isArray(req.user[k])?!Array.isArray(u[k]):typeof u[k]!=='string'))return res.sendStatus(400)
 if(u.plus!==undefined&&typeof u.plus!=='boolean')return res.sendStatus(400)
 if(u.needsPseudo!==undefined&&typeof u.needsPseudo!=='boolean')return res.sendStatus(400)
 u.name=String(u.name||'').trim().slice(0,30)
 if(!u.name)return res.sendStatus(400)
 if(u.pinnedLog!==undefined&&(typeof u.pinnedLog!=='string'||u.pinnedLog.length>64))return res.sendStatus(400)
 if(u.accent!==undefined&&(typeof u.accent!=='string'||(u.accent&&!/^#[0-9a-fA-F]{6}$/.test(u.accent))))return res.sendStatus(400)
 if(u.banner!==undefined&&(typeof u.banner!=='string'||u.banner.length>32))return res.sendStatus(400)
 if(u.mood!==undefined&&(typeof u.mood!=='string'||!['','cinema','gold','neon'].includes(u.mood)))return res.sendStatus(400)
 if(u.goal!==undefined&&(!Number.isInteger(u.goal)||u.goal<0||u.goal>5000))return res.sendStatus(400)
 if(CLOUD&&!req.user.plus){
  u.accent=req.user.accent||''
  u.banner=req.user.banner||''
  u.mood=req.user.mood||''
  u.goal=req.user.goal||0
 }
 if(u.notes!==undefined){
  if(!u.notes||typeof u.notes!=='object'||Array.isArray(u.notes))return res.sendStatus(400)
  for(const [nk,nv] of Object.entries(u.notes))if(typeof nv!=='string'||nv.length>500)u.notes[nk]=String(nv||'').slice(0,500)
 }
 const isPreset=!u.avatar||/^\/avatars\/[a-z0-9_-]+\.jpg$/.test(u.avatar)
 const isCustom=typeof u.avatar==='string'&&u.avatar.length<=60000&&/^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/.test(u.avatar)
 const unchangedAvatar=u.avatar===req.user.avatar
 if(u.avatar!==undefined&&!isPreset&&!unchangedAvatar&&!(isCustom&&(!CLOUD||req.user.plus)))return res.status(403).send('Photo personnalisée réservée à Revuu+')
 if(req.user.email)u.email=req.user.email
 if(req.user.stripeCustomer)u.stripeCustomer=req.user.stripeCustomer
 else delete u.stripeCustomer
 if(CLOUD)u.plus=Boolean(req.user.plus)
 if(u.logs.some(l=>!l||typeof l!=='object'||!l.id)||u.lists.some(l=>!Array.isArray(l?.ids)))return res.sendStatus(400)
 const referenced=new Set([...u.seen,...u.later,...u.likes,...u.fav,...u.logs.map(l=>l.id),...u.lists.flatMap(l=>l.ids)])
 for(const id of referenced)if(typeof id!=='string'||!library.find(id))return res.status(400).send('Vidéo absente du catalogue')
 if(normName(u.name)!==normName(req.user.name)){
  const existing=CLOUD?await cloudPeople():rows('profiles')
  if(existing.some(p=>p.id!==req.user.id&&normName(p.name)===normName(u.name)))return res.status(409).json({error:'Ce pseudo est déjà pris.'})
 }
 u.taste=library.buildTasteProfile(u)
 if(CLOUD){
  const r=await sbRest('/member_state',{method:'POST',jwt:req.sb.jwt,headers:{Prefer:'resolution=merge-duplicates'},body:{id:req.sb.user.id,data:u}})
  if(!r.ok)return res.status(500).send('Erreur sauvegarde Supabase')
  invalidateCloudPeople()
  return res.json(sanitizePeople(await cloudPeople(true),req.user.id))
 }
 db.prepare('UPDATE profiles SET data=? WHERE token=?').run(JSON.stringify(u),req.key)
 res.json(sanitizePeople(rows('profiles'),req.user.id))
})
const chanAvatarCache=new Map()
function setChanAvatar(cid,url){
 if(chanAvatarCache.size>=1000)chanAvatarCache.delete(chanAvatarCache.keys().next().value)
 chanAvatarCache.set(cid,{url,at:Date.now()})
}
app.get('/api/channel-avatar/:cid',async(req,res)=>{
 const cid=String(req.params.cid||'')
 if(!/^UC[\w-]{22}$/.test(cid))return res.sendStatus(400)
 const hit=chanAvatarCache.get(cid)
 if(hit&&Date.now()-hit.at<86400000){
  if(!hit.url)return res.sendStatus(404)
  res.set('Cache-Control','public, max-age=86400')
  return res.redirect(hit.url)
 }
 try{
  const r=await fetch('https://www.youtube.com/channel/'+cid,{headers:{'User-Agent':'Mozilla/5.0','Cookie':'SOCS=CAISHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmZyIAEaBgiAo_CmBg'},signal:AbortSignal.timeout(4000)})
  if(!r.ok){setChanAvatar(cid,'');return res.sendStatus(404)}
  const html=await r.text()
  const url=html.match(/<meta property="og:image" content="(https:\/\/yt3\.[^"]+)"/)?.[1]||''
  setChanAvatar(cid,url)
  if(!url)return res.sendStatus(404)
  res.set('Cache-Control','public, max-age=86400')
  return res.redirect(url)
 }catch{return res.sendStatus(502)}
})
app.get('/api/thumb/:id',async(req,res)=>{
 const id=String(req.params.id||'')
 if(!/^[\w-]{11}$/.test(id))return res.sendStatus(400)
 try{
  const r=await fetch('https://i.ytimg.com/vi/'+id+'/mqdefault.jpg')
  if(!r.ok)return res.sendStatus(404)
  res.set('Content-Type','image/jpeg')
  res.set('Cache-Control','public, max-age=86400')
  res.send(Buffer.from(await r.arrayBuffer()))
 }catch{res.sendStatus(502)}
})
const baseHtml=fs.readFileSync('public/index.html','utf8')
const escHtml=s=>String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function ogPage(title,desc,image,hashTarget){
 const safeHash=JSON.stringify('/#'+hashTarget).replaceAll('<','\\u003c')
 let html=baseHtml
  .replace(/<title>.*?<\/title>/,()=>'<title>'+escHtml(title)+'</title>')
  .replace(/<meta property="og:title" content="[^"]*">/,()=>'<meta property="og:title" content="'+escHtml(title)+'">')
  .replace(/<meta property="og:description" content="[^"]*">/,()=>'<meta property="og:description" content="'+escHtml(desc)+'">')
 if(image){
  html=html
   .replace(/<meta property="og:image" content="[^"]*">/,()=>'<meta property="og:image" content="'+escHtml(image)+'">')
   .replace(/<meta name="twitter:image" content="[^"]*">/,()=>'<meta name="twitter:image" content="'+escHtml(image)+'">')
 }
 return html.replace(/<\/head>|<body>/,()=>'<script>location.replace('+safeHash+')</script><body>')
}
app.get('/v/:id',(req,res)=>{
 const id=String(req.params.id||'')
 const v=/^[\w-]{11}$/.test(id)?library.find(id):null
 if(!v)return res.redirect('/#video/'+encodeURIComponent(id))
 res.type('html').send(ogPage(v.title+' — '+v.channel+' · Revuu','Regardée et notée sur Revuu — Le journal du YouTube francophone.','https://i.ytimg.com/vi/'+v.id+'/hqdefault.jpg','video/'+v.id))
})
app.get('/u/:id',async(req,res)=>{
 const id=String(req.params.id||'')
 const people=CLOUD?[...(await cloudPeople())]:rows('profiles')
 const p=people.find(x=>x.id===id)
 if(!p)return res.redirect('/#profile/'+encodeURIComponent(id))
 const desc=p.seen.length+' vidéos vues · '+p.logs.length+' visionnages sur Revuu'+(p.bio?' — '+p.bio:'')
 res.type('html').send(ogPage(p.name+' sur Revuu',desc,'','profile/'+encodeURIComponent(p.id)))
})
const path=require('node:path')
const gzAssetCache=new Map()
const MIME={'.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'}
function sendGzipStatic(rootDir,mountPrefix=''){
 return (req,res,next)=>{
  if(req.method!=='GET'||!/\bgzip\b/.test(req.headers['accept-encoding']||''))return next()
  const rel=mountPrefix?(req.path.startsWith(mountPrefix)?req.path.slice(mountPrefix.length):null):req.path
  if(!rel)return next()
  const ext=path.extname(rel).toLowerCase()
  if(!MIME[ext])return next()
  const full=path.resolve(rootDir,rel.replace(/^\/+/,''))
  if(!full.startsWith(path.resolve(rootDir)+path.sep))return next()
  try{
   const st=fs.statSync(full)
   if(!st.isFile())return next()
   const hit=gzAssetCache.get(full)
   let buf
   if(hit&&hit.m===st.mtimeMs)buf=hit.b
   else{
    buf=zlib.gzipSync(fs.readFileSync(full),{level:6})
    if(gzAssetCache.size>64)gzAssetCache.clear()
    gzAssetCache.set(full,{m:st.mtimeMs,b:buf})
   }
   res.set('Content-Type',MIME[ext])
   res.set('Content-Encoding','gzip')
   res.set('Vary','Accept-Encoding')
   res.set('Cache-Control',req.query.v||mountPrefix?'public, max-age=604800':'public, max-age=300')
   return res.send(buf)
  }catch{return next()}
 }
}
app.use(sendGzipStatic('node_modules/lucide/dist/umd','/icons'))
app.use(sendGzipStatic('public'))
app.use('/icons',express.static('node_modules/lucide/dist/umd',{maxAge:'30d'}))
app.use('/fonts',express.static('node_modules/@fontsource-variable/manrope/files',{maxAge:'30d'}))
app.use(express.static('public',{maxAge:'5m'}))
app.listen(+process.env.PORT||3789,process.env.HOST||'127.0.0.1',()=>{
 setTimeout(()=>{
  try{getBaseState();library.search({page:'0'},{seen:[],channels:[]},[])}catch{}
 },100)
})
