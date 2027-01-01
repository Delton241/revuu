const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')
const db = new DatabaseSync('videos.db', {readOnly:true, timeout:5000})
const profiles = new DatabaseSync('revuu.db', {readOnly:true, timeout:5000})
const format=n=>Number(n).toLocaleString('fr-FR')

const isNorm=Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='channels'").get())
const videos=db.prepare('select count(*) n from library').get().n
const indexed=new Set(isNorm
 ? db.prepare('select channelId from channels').all().map(r=>r.channelId)
 : db.prepare('select distinct channelId from library').all().map(r=>r.channelId))
const channels=indexed.size
console.log(format(channels)+' chaînes et '+format(videos)+' vidéos dans Revuu')
if(fs.existsSync('creators.json')){
 const creators=JSON.parse(fs.readFileSync('creators.json','utf8'))
 const withSubs=[...indexed].filter(id=>creators[id]?.[0]>0).length
 console.log(format(withSubs)+' / '+format(indexed.size)+' chaînes avec relevé d’abonnés ('+Math.round(withSubs*100/Math.max(1,indexed.size))+'%)')
}
if(fs.existsSync('channels.json')){
 const meta=JSON.parse(fs.readFileSync('channels.json','utf8'))
 const withThemes=[...indexed].filter(id=>meta[id]?.t?.length>0).length
 console.log(format(withThemes)+' / '+format(indexed.size)+' chaînes classées par thème ('+Math.round(withThemes*100/Math.max(1,indexed.size))+'%)')
}

const pending = profiles.prepare("select handle from proposals where state='pending' order by created").all()
const approved = profiles.prepare("select count(*) n from proposals where state='approved'").get().n
const rejected = profiles.prepare("select count(*) n from proposals where state='rejected'").get().n
console.log(format(pending.length)+' suggestion(s) en attente · '+format(approved)+' approuvée(s) · '+format(rejected)+' refusée(s)')
for (const {handle} of pending) console.log('  @'+handle)

db.close()
profiles.close()
