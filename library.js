const lib=new(require('node:sqlite').DatabaseSync)(process.env.VIDEOS_DB||'videos.db',{readOnly:true,timeout:5000})
const channelsMeta=require('./channels')
const spotlight=require('./spotlight')
const {category}=require('./public/ranking')

const isNorm=Boolean(lib.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='channels'").get())
const hasTerm=!isNorm&&Boolean(lib.prepare("SELECT 1 FROM pragma_table_info('library') WHERE name='term'").get())
const clean=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'')
const ftsWords=s=>(String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]+/g)||[]).slice(0,12)
function fmtDur(sec){
 sec=Number(sec)||0
 if(sec<=0)return ''
 const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60
 return h?h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):m+':'+String(s).padStart(2,'0')
}

let chanByCid=new Map(),cidByName=new Map(),cidByChannelId=new Map(),chanList=[]
function loadChans(){
 if(!isNorm)return
 chanByCid=new Map();cidByName=new Map();cidByChannelId=new Map();chanList=[]
 for(const r of lib.prepare('SELECT cid,channelId,name FROM channels').all()){
  const entry={cid:r.cid,channelId:r.channelId,name:r.name,clean:clean(r.name)}
  chanByCid.set(r.cid,entry)
  cidByName.set(r.name,r.cid)
  cidByChannelId.set(r.channelId,r.cid)
  chanList.push(entry)
 }
}
loadChans()

function hydrate(r){
 if(!r)return undefined
 if(!isNorm)return r
 const ch=chanByCid.get(r.cid)||{name:'',channelId:''}
 return {id:r.id,title:r.title,channel:ch.name,channelId:ch.channelId,dur:fmtDur(r.seconds)}
}

const cols=isNorm?'id,title,cid,seconds':'id,title,channel,channelId,dur'
const lookup=lib.prepare('SELECT '+cols+' FROM library WHERE id=?')
const liveById=new Map(),liveByChan=new Map(),rssCheckedAt=new Map()
const find=id=>hydrate(lookup.get(id))||liveById.get(id)

function decodeXml(s){
 return String(s||'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
}
async function refreshChannelRSS(name){
 if(!name)return 0
 checkVersion()
 let channelId
 if(isNorm){
  const cid=cidByName.get(String(name))
  if(cid===undefined)return 0
  channelId=chanByCid.get(cid)?.channelId
 }else{
  const row=lib.prepare('SELECT channelId FROM library WHERE channel=? LIMIT 1').get(String(name))
  channelId=row?.channelId
 }
 if(!channelId)return 0
 const last=rssCheckedAt.get(channelId)||0
 if(Date.now()-last<1800000)return 0
 rssCheckedAt.set(channelId,Date.now())
 try{
  const r=await fetch('https://www.youtube.com/feeds/videos.xml?channel_id='+channelId,{
   headers:{'User-Agent':'Revuu/1.0'},
   signal:AbortSignal.timeout(3000)
  })
  if(!r.ok)return 0
  const xml=await r.text()
  const entries=xml.match(/<entry>[\s\S]*?<\/entry>/g)||[]
  const fresh=[]
  for(const block of entries){
   if(/\/shorts\//.test(block))continue
   const vid=block.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1]
   const titleRaw=block.match(/<title>([\s\S]*?)<\/title>/)?.[1]
   if(!vid||!titleRaw)continue
   if(lookup.get(vid))continue
   const v={id:vid,title:decodeXml(titleRaw.trim()),channel:String(name),channelId,dur:''}
   liveById.set(vid,v)
   fresh.push(v)
  }
  if(fresh.length)liveByChan.set(String(name),fresh)
  return fresh.length
 }catch{return 0}
}

let cached,cachedIds,themeCache=new Map(),version=-1
const dataVersion=lib.prepare('pragma data_version')
function checkVersion(){
 const current=dataVersion.get().data_version
 if(version!==current){cached=null;cachedIds=null;themeCache.clear();loadChans();version=current}
}
function indexedChannels(){
 checkVersion()
 if(cachedIds)return cachedIds
 cachedIds=isNorm?new Set(chanList.map(c=>c.channelId)):new Set(lib.prepare('SELECT DISTINCT channelId FROM library').all().map(r=>r.channelId))
 return cachedIds
}
function matchQuery(q){
 if(hasTerm){
  const term=clean(q).slice(0,200)
  return term.length>=3?'"'+term+'"':''
 }
 const words=ftsWords(q)
 return words.length?words.map(w=>'"'+w+'"*').join(' '):''
}
const qsCache=new Map(),searchResCache=new Map()
function quickSearch(q){
 const term=clean(q).slice(0,80)
 if(term.length<2)return {channels:[],results:[]}
 checkVersion()
 const hit=qsCache.get(term)
 if(hit&&Date.now()-hit.at<300000)return hit.data
 let channels,matchedCids=[]
 if(isNorm){
  const m=chanList.filter(c=>c.clean.includes(term))
  channels=m.slice(0,4).map(c=>c.name)
  matchedCids=m.slice(0,6).map(c=>c.cid)
 }else{
  if(!cached)cached=lib.prepare('SELECT channel,count(*) n FROM library GROUP BY channel').all()
  channels=cached.map(x=>x.channel).filter(c=>clean(c).includes(term)).slice(0,4)
 }
 const mq=matchQuery(q)
 let results=[]
 if(mq){
  const rows=lib.prepare('SELECT '+cols+' FROM library WHERE rowid IN (SELECT rowid FROM lookup WHERE lookup MATCH ? LIMIT 80) ORDER BY position, rowid LIMIT 6').all(mq)
  results=rows.map(hydrate)
 }
 if(results.length<6&&matchedCids.length){
  const seen=new Set(results.map(r=>r.id))
  const extra=lib.prepare('SELECT '+cols+' FROM library WHERE cid IN (SELECT value FROM json_each(?)) ORDER BY position, rowid LIMIT 6').all(JSON.stringify(matchedCids)).map(hydrate)
  for(const v of extra)if(!seen.has(v.id)&&results.length<6){results.push(v);seen.add(v.id)}
 }else if(!results.length&&channels.length&&!isNorm){
  results=lib.prepare('SELECT '+cols+' FROM library WHERE channel=? ORDER BY position LIMIT 5').all(channels[0])
 }
 const out={channels,results}
 if(qsCache.size>120)qsCache.clear()
 qsCache.set(term,{data:out,at:Date.now()})
 return out
}
function search({q,channel,filter,theme,page,sort,quick,nochan},me,users){
 if(quick)return quickSearch(q)
 checkVersion()
 const canCache=!filter||filter==='short'||filter==='long'
 const resKey=canCache?[q||'',channel||'',filter||'',theme||'',page||0,sort||'',nochan||''].join('|'):''
 if(resKey){
  const hit=searchResCache.get(resKey)
  if(hit&&Date.now()-hit.at<300000)return hit.data
 }
 const term=clean(q).slice(0,200), conditions=[], params=[]
 const add=(sql,arg)=>{conditions.push(sql);if(arg!==undefined)params.push(arg)}
 if(channel){
  if(isNorm){
   const cid=cidByName.get(String(channel))
   if(cid===undefined)return {total:0,channels:[],results:[]}
   add('cid=?',cid)
  }else add('channel=?',String(channel))
 }
 if(theme){
  const ids=channelsMeta.channelsForTheme(String(theme))
  if(isNorm){
   const cids=ids.map(id=>cidByChannelId.get(id)).filter(x=>x!==undefined)
   add('cid IN (SELECT value FROM json_each(?))',JSON.stringify(cids))
  }else add('channelId IN (SELECT value FROM json_each(?))',JSON.stringify(ids))
 }
 const mq=matchQuery(q)
 if(isNorm&&term){
  const matchedCids=chanList.filter(c=>c.clean.includes(term)).map(c=>c.cid)
  if(mq&&matchedCids.length){
   conditions.push('(cid IN (SELECT value FROM json_each(?)) OR rowid IN (SELECT rowid FROM lookup WHERE lookup MATCH ?))')
   params.push(JSON.stringify(matchedCids),mq)
  }else if(mq){
   add('rowid IN (SELECT rowid FROM lookup WHERE lookup MATCH ?)',mq)
  }else if(matchedCids.length){
   add('cid IN (SELECT value FROM json_each(?))',JSON.stringify(matchedCids))
  }else{
   add('lower(title) LIKE ?','%'+term+'%')
  }
 }else if(!isNorm){
  if(mq)add('rowid IN (SELECT rowid FROM lookup WHERE lookup MATCH ?)',mq)
  else if(term&&hasTerm)add('instr(term,?)>0',term)
  else if(term){conditions.push('(lower(title) LIKE ? OR lower(channel) LIKE ?)');params.push('%'+term+'%','%'+term+'%')}
 }
 let scores=new Map()
 if(filter==='top'){
  for(const p of users){
   const used=new Set()
   for(const l of p.logs)if(l.rating&&!used.has(l.id)){
    used.add(l.id)
    const a=scores.get(l.id)||[]
    a.push(l.rating);scores.set(l.id,a)
   }
  }
  for(const [id,a] of scores)scores.set(id,a.reduce((x,y)=>x+y,0)/a.length)
  add('id IN (SELECT value FROM json_each(?))',JSON.stringify([...scores.keys()]))
 }
 if(filter==='subs'){
  if(isNorm){
   const cids=me.channels.map(n=>cidByName.get(n)).filter(x=>x!==undefined)
   add('cid IN (SELECT value FROM json_each(?))',JSON.stringify(cids))
  }else add('channel IN (SELECT value FROM json_each(?))',JSON.stringify(me.channels))
 }
 if(filter==='new')add('id NOT IN (SELECT value FROM json_each(?))',JSON.stringify(me.seen))
 if(filter==='short')add('seconds BETWEEN 1 AND 1199')
 if(filter==='long')add('seconds>=3600')
 const where=conditions.length?' WHERE '+conditions.join(' AND '):''
 const cacheKey=!q&&!channel&&!filter?(theme||'__all__'):''
 let counts
 if(cacheKey==='__all__'&&cached)counts=cached
 else if(cacheKey&&themeCache.has(cacheKey))counts=themeCache.get(cacheKey)
 else{
  counts=isNorm
   ?lib.prepare('SELECT cid,count(*) n FROM library'+where+' GROUP BY cid').all(...params).map(r=>({channel:chanByCid.get(r.cid)?.name||'',n:r.n}))
   :lib.prepare('SELECT channel,count(*) n FROM library'+where+' GROUP BY channel').all(...params)
  if(cacheKey==='__all__')cached=counts
  else if(cacheKey)themeCache.set(cacheKey,counts)
 }
 let channels=[]
 const channelCount=counts.length
 if(nochan!=='1'){
  if(cacheKey==='__all__'&&cached._sorted)channels=cached._sorted
  else{
   channels=[...new Set(counts.map(x=>x.channel).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'))
   if(cacheKey==='__all__')cached._sorted=channels
  }
 }
 const liveExtra=channel&&!q&&!filter?(liveByChan.get(String(channel))||[]):[]
 const total=counts.reduce((s,x)=>s+x.n,0)+liveExtra.length
 const start=Math.max(0,parseInt(page)||0)*24
 const order=channel?(sort==='old'?'position DESC, rowid':'position, rowid'):'position, rowid'
 const sql='SELECT '+cols+' FROM library'+where+' ORDER BY '+order
 let results
 if(filter==='top')results=lib.prepare(sql).all(...params).map(hydrate).sort((a,b)=>scores.get(b.id)-scores.get(a.id)).slice(start,start+24)
 else if(liveExtra.length&&sort!=='old'){
  if(start<liveExtra.length){
   const fromLive=liveExtra.slice(start,start+24)
   const need=24-fromLive.length
   const fromDb=need>0?lib.prepare(sql+' LIMIT ? OFFSET 0').all(...params,need).map(hydrate):[]
   results=[...fromLive,...fromDb]
  }else{
   results=lib.prepare(sql+' LIMIT 24 OFFSET ?').all(...params,start-liveExtra.length).map(hydrate)
  }
 }else results=lib.prepare(sql+' LIMIT 24 OFFSET ?').all(...params,start).map(hydrate)
 const out={total,channels,channelCount,results}
 if(resKey){
  if(searchResCache.size>80)searchResCache.clear()
  searchResCache.set(resKey,{data:out,at:Date.now()})
 }
 return out
}
const chanAgg=isNorm
 ?lib.prepare('SELECT cid,count(*) videoCount,coalesce(sum(seconds),0) totalSeconds FROM library WHERE cid=?')
 :lib.prepare('SELECT channelId,count(*) videoCount,coalesce(sum(seconds),0) totalSeconds FROM library WHERE channel=? GROUP BY channelId ORDER BY videoCount DESC LIMIT 1')
const chanSeen=isNorm
 ?lib.prepare('SELECT count(*) n FROM library WHERE cid=? AND id IN (SELECT value FROM json_each(?))')
 :lib.prepare('SELECT count(*) n FROM library WHERE channel=? AND id IN (SELECT value FROM json_each(?))')
function channelStats(name,me,users){
 checkVersion()
 let row,channelId,seenCount
 if(isNorm){
  const cid=cidByName.get(String(name||''))
  if(cid===undefined)return null
  row=chanAgg.get(cid)
  if(!row||!row.videoCount)return null
  channelId=chanByCid.get(cid).channelId
  seenCount=me.seen.length?chanSeen.get(cid,JSON.stringify(me.seen)).n:0
 }else{
  row=chanAgg.get(String(name||''))
  if(!row)return null
  channelId=row.channelId
  seenCount=me.seen.length?chanSeen.get(String(name),JSON.stringify(me.seen)).n:0
 }
 const sub=spotlight.load()[channelId]
 const meta=channelsMeta.info(channelId)
 const byVideo=new Map()
 let totalLogs=0,ratingSum=0,ratingCount=0
 for(const p of users){
  const rated=new Set()
  for(const l of p.logs){
   const v=find(l.id)
   if(!v||v.channel!==name)continue
   totalLogs++
   if(l.rating&&!rated.has(l.id)){
    rated.add(l.id)
    ratingSum+=l.rating;ratingCount++
    const list=byVideo.get(l.id)||[]
    list.push(l.rating);byVideo.set(l.id,list)
   }
  }
 }
 const topRated=[...byVideo.entries()]
  .map(([id,a])=>({video:spotlight.decorate(find(id)),avg:a.reduce((x,y)=>x+y,0)/a.length,count:a.length}))
  .sort((a,b)=>b.avg-a.avg||b.count-a.count)
  .slice(0,5)
 return {
  name:String(name),
  channelId,
  subscribers:sub?sub[0]:null,
  asOf:sub?sub[1]:null,
  tier:sub?category(sub[0]):null,
  themes:meta.themes,
  desc:meta.desc,
  handle:meta.handle,
  indep:meta.indep,
  videoCount:row.videoCount+(liveByChan.get(String(name))?.length||0),
  totalSeconds:row.totalSeconds,
  seenCount,
  communityAvg:ratingCount?ratingSum/ratingCount:0,
  ratingCount,
  totalLogs,
  topRated
 }
}
const recent=isNorm
 ?lib.prepare('SELECT '+cols+' FROM library WHERE cid=? AND seconds>=180 ORDER BY position LIMIT 8')
 :lib.prepare('SELECT '+cols+' FROM library WHERE channel=? AND seconds>=180 ORDER BY position LIMIT 8')
const sample=name=>{
 if(!isNorm)return recent.all(name)
 const cid=cidByName.get(name)
 return cid===undefined?[]:recent.all(cid).map(hydrate)
}
const longPool=isNorm
 ?lib.prepare('SELECT '+cols+' FROM library WHERE seconds>=3600 AND position<5 ORDER BY position, rowid LIMIT 400')
 :lib.prepare('SELECT '+cols+' FROM library WHERE seconds>=3600 AND position<5 ORDER BY position, rowid LIMIT 400')
const sampleLong=()=>longPool.all().map(hydrate)
function buildTasteProfile(user){
 checkVersion()
 const themes={},chans={},durBuckets={meal:0,medium:0,long:0}
 let ratedCount=0
 const add=(v,w)=>{
  if(!v||!w)return
  if(v.channelId)chans[v.channelId]=(chans[v.channelId]||0)+w
  const inf=channelsMeta.info(v.channelId)
  for(const t of inf.themes||[])themes[t]=(themes[t]||0)+w
  if(w>0&&v.dur){
   const sec=v.dur.split(':').reduce((s,n)=>60*s+Number(n),0)
   if(sec>=600&&sec<=1500)durBuckets.meal+=w
   else if(sec>1500&&sec<3600)durBuckets.medium+=w
   else if(sec>=3600)durBuckets.long+=w
  }
 }
 for(const l of user?.logs||[]){
  if(l&&l.id&&l.rating!==undefined&&l.rating!==null&&l.rating!==''){
   const r=Number(l.rating)
   if(!Number.isNaN(r)){
    ratedCount++
    const v=find(l.id)
    if(v)add(v,r-2.5)
   }
  }
 }
 for(const id of user?.fav||[]){const v=find(id);if(v)add(v,1.5)}
 for(const id of user?.likes||[]){const v=find(id);if(v)add(v,1.0)}
 const topThemes=Object.fromEntries(Object.entries(themes).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,12).map(([k,v])=>[k,Math.round(v*10)/10]))
 const chEntries=Object.entries(chans)
 const posCh=chEntries.filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,20)
 const negCh=chEntries.filter(([,v])=>v<0).sort((a,b)=>a[1]-b[1]).slice(0,10)
 const topChans=Object.fromEntries([...posCh,...negCh].map(([k,v])=>[k,Math.round(v*10)/10]))
 const bestDur=Object.entries(durBuckets).sort((a,b)=>b[1]-a[1])[0]
 return {themes:topThemes,channels:topChans,dur:bestDur&&bestDur[1]>0?bestDur[0]:'',ratedCount,updatedAt:Date.now()}
}
function surprise({theme,dur,mode},me){
 checkVersion()
 const usePrefs=mode==='prefs'
 const taste=usePrefs?(me?.taste&&me.taste.updatedAt?me.taste:buildTasteProfile(me)):null
 const hasTaste=Boolean(taste&&(Object.keys(taste.themes||{}).length||Object.keys(taste.channels||{}).length))
 const conditions=['seconds>=300','position<15'],params=[]
 if(dur==='meal')conditions.push('seconds BETWEEN 600 AND 1500')
 else if(dur==='medium')conditions.push('seconds BETWEEN 1500 AND 3600')
 else if(dur==='long')conditions.push('seconds>=3600')
 let targetTheme=theme||''
 let prefChIds=[]
 if(targetTheme){
  prefChIds=channelsMeta.channelsForTheme(String(targetTheme))
 }else if(usePrefs&&hasTaste){
  const posThemes=Object.entries(taste.themes||{}).filter(([,s])=>s>0).sort((a,b)=>b[1]-a[1]).slice(0,3)
  const posChans=Object.entries(taste.channels||{}).filter(([,s])=>s>0).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([cid])=>cid)
  const poolSet=new Set(posChans)
  for(const [tid] of posThemes)for(const cid of channelsMeta.channelsForTheme(tid))poolSet.add(cid)
  prefChIds=[...poolSet]
 }
 if(prefChIds.length){
  if(isNorm){
   const cids=prefChIds.map(id=>cidByChannelId.get(id)).filter(x=>x!==undefined)
   if(cids.length){conditions.push('cid IN (SELECT value FROM json_each(?))');params.push(JSON.stringify(cids))}
  }else{
   conditions.push('channelId IN (SELECT value FROM json_each(?))');params.push(JSON.stringify(prefChIds))
  }
 }
 const seen=new Set(me?.seen||[])
 const lim=usePrefs&&hasTaste?60:24
 const rows=lib.prepare('SELECT '+cols+' FROM library WHERE '+conditions.join(' AND ')+' ORDER BY RANDOM() LIMIT '+lim).all(...params).map(hydrate)
 const cleanList=rows.filter(v=>v&&!seen.has(v.id)&&!/\b(vod|livestream|rediffusion|replay|live)\b/i.test(v.title))
 let pick=null,why=''
 if(usePrefs&&hasTaste&&cleanList.length){
  const scored=cleanList.map(v=>{
   const chScore=taste.channels?.[v.channelId]||0
   if(chScore<=-1.5)return {v,score:-999,topTheme:''}
   const inf=channelsMeta.info(v.channelId)
   let tScore=0,bestT='',bestTS=0
   for(const t of inf.themes||[]){
    const s=taste.themes?.[t]||0
    tScore+=s
    if(s>bestTS){bestTS=s;bestT=t}
   }
   let durBonus=0
   if(!dur&&taste.dur&&v.dur){
    const sec=v.dur.split(':').reduce((s,n)=>60*s+Number(n),0)
    if((taste.dur==='meal'&&sec>=600&&sec<=1500)||(taste.dur==='medium'&&sec>1500&&sec<3600)||(taste.dur==='long'&&sec>=3600))durBonus=0.8
   }
   return {v,score:chScore*1.4+tScore+durBonus+Math.random()*2.5,topTheme:bestT,chScore}
  }).filter(x=>x.score>-500).sort((a,b)=>b.score-a.score)
  const top=scored.slice(0,Math.min(5,scored.length))
  const chosen=top[Math.floor(Math.random()*top.length)]||null
  if(chosen){
   pick=chosen.v
   const thLbl=channelsMeta.THEMES.find(t=>t.id===chosen.topTheme)?.label
   why=chosen.chScore>1?'Parce que tu aimes '+pick.channel:(thLbl?'Selon tes goûts · '+thLbl:'Selon tes goûts')
  }
 }
 if(!pick)pick=cleanList[0]||rows[0]||null
 if(!pick)return null
 const out=spotlight.decorate(pick)
 if(usePrefs)out._why=why||(hasTaste?'Selon tes goûts':'Note quelques vidéos pour affiner tes préférences')
 return out
}
module.exports={find,search,sample,sampleLong,channelStats,indexedChannels,refreshChannelRSS,surprise,buildTasteProfile}
