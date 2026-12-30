const lib=new(require('node:sqlite').DatabaseSync)(process.env.VIDEOS_DB||'videos.db',{readOnly:true,timeout:5000})
const channelsMeta=require('./channels')
const spotlight=require('./spotlight')
const {category}=require('./public/ranking')
const cols='id,title,channel,channelId,dur'
const lookup=lib.prepare('SELECT '+cols+' FROM library WHERE id=?')
const find=id=>lookup.get(id)
const clean=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'')
const ftsWords=s=>(String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]+/g)||[]).slice(0,12)
const hasTerm=lib.prepare("SELECT 1 FROM pragma_table_info('library') WHERE name='term'").get()
let cached,cachedIds,themeCache=new Map(),version=-1
const dataVersion=lib.prepare('pragma data_version')
function indexedChannels(){
 const current=dataVersion.get().data_version
 if(cachedIds&&version===current)return cachedIds
 cachedIds=new Set(lib.prepare('SELECT DISTINCT channelId FROM library').all().map(r=>r.channelId))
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
function quickSearch(q){
 const term=clean(q).slice(0,80)
 if(term.length<2)return {channels:[],results:[]}
 const current=dataVersion.get().data_version
 if(!cached||version!==current){
  cached=lib.prepare('SELECT channel,count(*) n FROM library GROUP BY channel').all()
  themeCache.clear();version=current
 }
 const channels=cached.map(x=>x.channel).filter(c=>clean(c).includes(term)).slice(0,4)
 const mq=matchQuery(q)
 const results=mq
  ?lib.prepare('SELECT '+cols+' FROM library WHERE rowid IN (SELECT rowid FROM lookup WHERE lookup MATCH ? LIMIT 80) ORDER BY position, rowid LIMIT 6').all(mq)
  :(channels.length?lib.prepare('SELECT '+cols+' FROM library WHERE channel=? ORDER BY position LIMIT 5').all(channels[0]):[])
 return {channels,results}
}
function search({q,channel,filter,theme,page,sort,quick},me,users){
 if(quick)return quickSearch(q)
 const term=clean(q).slice(0,200), conditions=[], params=[]
 const add=(sql,arg)=>{conditions.push(sql);if(arg!==undefined)params.push(arg)}
 if(channel)add('channel=?',String(channel))
 if(theme){
  const ids=channelsMeta.channelsForTheme(String(theme))
  add('channelId IN (SELECT value FROM json_each(?))',JSON.stringify(ids))
 }
 const mq=matchQuery(q)
 if(mq)add('rowid IN (SELECT rowid FROM lookup WHERE lookup MATCH ?)', mq)
 else if(term&&hasTerm)add('instr(term,?)>0',term)
 else if(term)add('(lower(title) LIKE ? OR lower(channel) LIKE ?)',undefined)
 if(!mq&&term&&!hasTerm){const like='%'+term+'%';params.push(like,like)}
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
 if(filter==='subs')add('channel IN (SELECT value FROM json_each(?))',JSON.stringify(me.channels))
 if(filter==='new')add('id NOT IN (SELECT value FROM json_each(?))',JSON.stringify(me.seen))
 if(filter==='short')add('seconds BETWEEN 1 AND 1199')
 if(filter==='long')add('seconds>=3600')
 const where=conditions.length?' WHERE '+conditions.join(' AND '):''
 const current=dataVersion.get().data_version
 if(version!==current){cached=null;themeCache.clear();version=current}
 const cacheKey=!q&&!channel&&!filter?(theme||'__all__'):''
 let counts
 if(cacheKey==='__all__'&&cached)counts=cached
 else if(cacheKey&&themeCache.has(cacheKey))counts=themeCache.get(cacheKey)
 else{
  counts=lib.prepare('SELECT channel,count(*) n FROM library'+where+' GROUP BY channel').all(...params)
  if(cacheKey==='__all__')cached=counts
  else if(cacheKey)themeCache.set(cacheKey,counts)
 }
 const channels=[...new Set(counts.map(x=>x.channel))].sort((a,b)=>a.localeCompare(b,'fr'))
 const total=counts.reduce((s,x)=>s+x.n,0)
 const start=Math.max(0,parseInt(page)||0)*24
 const order=channel?(sort==='old'?'position DESC, rowid':'position, rowid'):'position, rowid'
 const sql='SELECT '+cols+' FROM library'+where+' ORDER BY '+order
 let results
 if(filter==='top')results=lib.prepare(sql).all(...params).sort((a,b)=>scores.get(b.id)-scores.get(a.id)).slice(start,start+24)
 else results=lib.prepare(sql+' LIMIT 24 OFFSET ?').all(...params,start)
 return {total,channels,results}
}
const chanAgg=lib.prepare('SELECT channelId,count(*) videoCount,coalesce(sum(seconds),0) totalSeconds FROM library WHERE channel=? GROUP BY channelId ORDER BY videoCount DESC LIMIT 1')
const chanSeen=lib.prepare('SELECT count(*) n FROM library WHERE channel=? AND id IN (SELECT value FROM json_each(?))')
function channelStats(name,me,users){
 const row=chanAgg.get(String(name||''))
 if(!row)return null
 const cid=row.channelId
 const sub=spotlight.load()[cid]
 const meta=channelsMeta.info(cid)
 const seenCount=me.seen.length?chanSeen.get(String(name),JSON.stringify(me.seen)).n:0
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
  channelId:cid,
  subscribers:sub?sub[0]:null,
  asOf:sub?sub[1]:null,
  tier:sub?category(sub[0]):null,
  themes:meta.themes,
  desc:meta.desc,
  handle:meta.handle,
  indep:meta.indep,
  videoCount:row.videoCount,
  totalSeconds:row.totalSeconds,
  seenCount,
  communityAvg:ratingCount?ratingSum/ratingCount:0,
  ratingCount,
  totalLogs,
  topRated
 }
}
const recent=lib.prepare('SELECT '+cols+' FROM library WHERE channel=? AND seconds>=180 ORDER BY position LIMIT 8')
const sample=name=>recent.all(name)
module.exports={find,search,sample,channelStats,indexedChannels}
