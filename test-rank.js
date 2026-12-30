const {category,monthly}=require('./public/ranking')
const assert=require('node:assert/strict')
assert.deepEqual([undefined,0,1,24999,25000,499999,500000].map(category),[null,null,'rising','rising','talent','talent','established'])
const now=Date.now(),date=now-86400000
const video=id=>({id,channelId:id[0],channel:id[0],subscribers:{a:25000,b:30000,c:500000,d:12}[id[0]]})
const logs=(...ids)=>ids.map(id=>({id,time:date}))
const members=[{id:1,logs:logs('a1','a2','b1','b1','d1','c1','e1')},{id:2,logs:logs('a2','b1','c1','e1')},{id:3,logs:[...logs('a2','b1','c1','e1'),{id:'a4',time:now-30*86400000},{id:'a5',time:now+1000}]}]
const ranking=monthly(members,video,now)
assert.deepEqual(ranking.talent.map(x=>[x.video.id,x.count,x.members]),[['a2',4,3],['b1',3,3]])
assert.equal(ranking.rising.length,0)
assert.equal(ranking.established.length,1)
assert.equal(monthly(members.slice(0,2),video,now).talent.length,0)
console.log('Seuils, dédoublonnage, délai et ordre validés')
