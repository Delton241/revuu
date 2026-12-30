const fs=require('node:fs')
const {category}=require('./public/ranking')
const channelsMeta=require('./channels')
const independent=new Set(require('./independent.json'))
let stamp='',cache={}
function load(){
 const file='creators.json'
 if(!fs.existsSync(file))return cache
 const time=fs.statSync(file).mtimeMs
 if(time!==stamp){cache=JSON.parse(fs.readFileSync(file,'utf8'));stamp=time}
 return cache
}
function decorate(v){
 const a=cache[v.channelId]
 if(a){v.subscribers=a[0];v.asOf=a[1]}
 const m=channelsMeta.info(v.channelId)
 if(m.themes.length)v.themes=m.themes
 return v
}
function mix(id,seed){
 let h=seed
 for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)
 return h>>>0
}
function parisDayKey(){
 const str=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris'}).format(new Date())
 let h=2166136261
 for(const c of str)h=Math.imul(h^c.charCodeAt(0),16777619)
 return {key:str,seed:h>>>0}
}
let cachedDay='',cachedSel=null
function selection(sample,sampleLong){
 const {key:dayKey,seed:day}=parisDayKey()
 if(cachedSel&&cachedDay===dayKey)return cachedSel
 const pools={rising:[],talent:[],established:[]}
 for(const [id,[count,,name]] of Object.entries(load()))if(independent.has(id)&&category(count))pools[category(count)].push([id,name])
 const result={}
 const isFrClean=v=>!/\b(vod|livestream|rediffusion|replay|live)\b/i.test(v.title)&&/[éèàçêôùî]|\b(la|le|du|un|une|les|de|ce|je|des|et|dans|pour|sur|avec|mon|comment|nous|en|son|aux|est|ma|qui|pas|mes|vous|par|plus)\b/i.test(v.title)
 for(const [key,pool] of Object.entries(pools)){
  const videos=[]
  pool.sort(([a],[b])=>mix(a,day)-mix(b,day))
  for(let i=0;i<pool.length&&videos.length<20;i++){
   const [id,name]=pool[i]
   const list=sample(name).filter(v=>v.channelId===id&&isFrClean(v))
   if(list.length)videos.push(decorate(list[(day+i)%list.length]))
  }
  result[key]=videos
 }
 if(sampleLong){
  const seenChan=new Set()
  const longs=sampleLong().filter(v=>isFrClean(v))
  longs.sort((a,b)=>mix(a.id,day)-mix(b.id,day))
  const picked=[]
  for(const v of longs){
   if(seenChan.has(v.channelId))continue
   seenChan.add(v.channelId)
   picked.push(decorate(v))
   if(picked.length>=15)break
  }
  result.longEvening=picked
 }
 cachedDay=dayKey;cachedSel=result
 return result
}
module.exports={load,selection,decorate}
