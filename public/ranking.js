function category(n){
 if(!Number.isFinite(n)||n<=0)return null
 return n<25000?'rising':n<500000?'talent':'established'
}
function monthly(people,video,now=Date.now()){
 const channels=new Map()
 for(const member of people){
  const seen=new Set()
  for(const entry of member.logs){
   if(!Number.isFinite(entry.time)||entry.time>now||now-entry.time>=30*86400000||seen.has(entry.id))continue
   const v=video(entry.id)
   if(!v||!category(v.subscribers))continue
   seen.add(entry.id)
   const row=channels.get(v.channelId)||{video:v,count:0,users:new Set(),plays:new Map()}
   row.count++;row.users.add(member.id)
   row.plays.set(v.id,(row.plays.get(v.id)||0)+1)
   if(row.plays.get(v.id)>row.plays.get(row.video.id))row.video=v
   channels.set(v.channelId,row)
  }
 }
 const result={rising:[],talent:[],established:[]}
 for(const row of channels.values()){
  if(row.users.size<3)continue
  result[category(row.video.subscribers)].push({video:row.video,count:row.count,members:row.users.size})
 }
 for(const rows of Object.values(result))rows.sort((a,b)=>b.count-a.count||b.members-a.members||a.video.channel.localeCompare(b.video.channel,'fr'))
 return result
}
if(typeof module!=='undefined')module.exports={category,monthly}
