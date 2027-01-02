const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog')
let me,people,vids,hero=0,mode='',filter='',theme='',sort='',listSort='recent',q='',limit=24,stars=0,timer,themesList=[],pendingProposals=0,authInfo={enabled:false,cloud:false,google:false,stripe:false,email:''}
const guestProfile=()=>({id:'',name:'',bio:'',seen:[],later:[],likes:[],fav:[],follow:[],logs:[],lists:[],hearts:[],comments:[],channels:[]})
const isGuest=()=>Boolean(authInfo.cloud&&!authInfo.email)
function requireAuth(msg='Connecte-toi ou crée un compte gratuit pour noter, journaliser et créer des listes.'){
 if(!isGuest())return false
 act('auth/signup')
 notify(msg)
 return true
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const icon=n=>'<i data-lucide="'+n+'"></i>', icons=()=>lucide.createIcons()
const b=(act,label,cls='',title='')=>'<button class="'+cls+'" data-act="'+esc(act)+'" title="'+esc(title)+'">'+label+'</button>'
const btn=(a,n,l='',c='',t='')=>b(a,icon(n)+esc(l),c,t||l)
const uid=()=>crypto.randomUUID(),today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
const index=new Map()
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'')
function addIndex(v){
 v.search=norm(v.channel+' '+v.title)
 v.minutes=mins(v)
 index.set(v.id,v)
}
const V=id=>index.get(id),P=id=>people.find(p=>p.id===id),flat=k=>people.flatMap(p=>p[k].map(x=>({...x,user:p}))).sort((a,b)=>b.time-a.time)
const average=id=>{let a=people.map(p=>p.logs.find(l=>l.id===id&&l.rating)?.rating).filter(Boolean);return a.length?a.reduce((s,n)=>s+n,0)/a.length:0}
const thumb=(id,big=false)=>'https://i.ytimg.com/vi/'+id+'/'+(big?'maxresdefault':'mqdefault')+'.jpg'
const img=(v,big=false)=>'<img src="'+thumb(v.id,big)+'" alt="" '+(big?'onerror="this.onerror=null;this.src=\''+thumb(v.id)+'\'"':'loading="lazy"')+'>'
const title=(t,extra='')=>'<section><div class="row"><h2>'+esc(t)+'</h2>'+extra+'</div>'
const empty=t=>'<p class="empty">'+esc(t)+'</p>'
const plusTag=p=>p?.plus?'<span class="plus-tag" title="Membre Revuu+">REVUU+</span>':''
const PRESET_AVATARS=[
 ['/avatars/beret.jpg','Béret bleu'],
 ['/avatars/popcorn.jpg','Popcorn'],
 ['/avatars/gamer.jpg','Gamer'],
 ['/avatars/curious.jpg','Curieux'],
 ['/avatars/cool.jpg','Cool'],
 ['/avatars/crown.jpg','Couronne'],
 ['/avatars/cine.jpg','Clap ciné'],
 ['/avatars/chef.jpg','Chef cuistot'],
 ['/avatars/pirate.jpg','Pirate'],
 ['/avatars/astro.jpg','Astronaute'],
 ['/avatars/ninja.jpg','Ninja']
]
const avatarContent=p=>p?.avatar?'<img src="'+esc(p.avatar)+'" alt="">':esc((p?.name||'?').slice(0,1).toUpperCase())
const avatar=p=>b('profile/'+p.id,avatarContent(p),'avatar'+(p?.plus?' plus-ring':''),p.name)
const person=p=>avatar(p)+b('profile/'+p.id,esc(p.name))+plusTag(p)
const chip=(a,l,on)=>b(a,esc(l),on?'chip active':'chip')
const channel=v=>b('channel/'+v.channel,esc(v.channel),'muted')
const later=v=>btn('later/'+v.id,me.later.includes(v.id)?'bookmark-check':'bookmark','','square '+(me.later.includes(v.id)?'lime':''),'À voir')
const mins=v=>v.dur.split(':').reduce((s,n)=>60*s+Number(n),0)/60
function card(v){
 let avg=average(v.id),inLater=me.later.includes(v.id)
 return '<article><div class="card-wrap">'+b('video/'+v.id,img(v)+(v.dur?'<small>'+esc(v.dur)+'</small>':'')+(me.seen.includes(v.id)?'<em>'+icon('check')+'</em>':''),'thumb')+'<div class="card-quick">'+btn('later/'+v.id,inLater?'bookmark-check':'bookmark','',inLater?'lime':'','À voir')+btn('log/'+v.id,'star','','','Noter')+'</div></div><div class="row">'+channel(v)+(avg?'<strong>★ '+avg.toFixed(1)+'</strong>':'')+'</div>'+b('video/'+v.id,esc(v.title),'name')+'</article>'
}
const skeletonGrid=(n=10)=>'<div class="skeleton-grid">'+Array.from({length:n},()=>'<div class="skel-card"><div class="skel-box"></div><div class="skel-line short"></div><div class="skel-line"></div></div>').join('')+'</div>'
const grid=a=>a.length?'<div class="grid">'+a.map(card).join('')+'</div>':empty('Aucune vidéo pour le moment.')
const from=ids=>ids.map(V).filter(Boolean)
const features=['Ss6vLmLcCbU','j3VzaBcoDAI','kxFk5ubDTXw','qVZhwYupcg4']
const picks=['CnMLdZ_ql0U','kxFk5ubDTXw','vc0Zh1ksKc0','BwDhv2C8vH4','ioqIa5sTcUg','UgptF8QkDPs','8c_wsHwZeyw','AxpyNjD31qI','tqlO9KrD8vc','C6x8hMTs2g8']
let discovery={},offsets={rising:0,talent:0,established:0}
const segments={
 rising:['Stars montantes','Moins de 25 000 abonnés','trending-up'],
 talent:['Talents à suivre','De 25 000 à moins de 500 000 abonnés','sparkles'],
 established:['Les incontournables','500 000 abonnés et plus','trophy']
}
const numberFR=n=>n.toLocaleString('fr-FR')
function showcase(k,ranking){
 const [heading,range,symbol]=segments[k]
 const ranked=ranking[k]
 const picks=ranked.length?ranked:discovery[k].map(video=>({video}))
 if(!picks.length)return ''
 const pages=Math.ceil(picks.length/5)
 const offset=offsets[k]%pages
 const jump=pages>1?btn('turn/'+k,'arrow-right','','square','Autres chaînes'):''
 return '<section class="showcase '+k+'"><div class="row"><div><h2>'+icon(symbol)+heading+'</h2><p>'+range+'</p></div><div class="tools">'+btn('explain','info',ranked.length?'Top sur 30 jours':'Découverte','info')+jump+'</div></div><div class="grid">'+
 picks.slice(5*offset,5*offset+5).map(({video:v,count},i)=>{
 const detail=numberFR(v.subscribers)+' abonnés'
 const meta='<div class="creator-meta" title="Relevé du '+esc(v.asOf)+'">'+detail+(count?' · '+count+' entrées':'')+'</div>'
 const rank=count?'<b class="place">'+(5*offset+i+1)+'</b>':''
 return card(v).replace('<article>','<article>'+rank).replace('</article>',meta+'</article>')
 }).join('')+'</div></section>'
}
function weeklyTopSection(){
 const cutoff=Date.now()-7*86400000
 const weekMap=new Map(),allMap=new Map()
 for(const p of people){
  const seenWeek=new Set(),seenAll=new Set()
  for(const l of p.logs||[]){
   const v=V(l.id);if(!v)continue
   const t=l.time||(l.date?Date.parse(l.date+'T12:00:00'):0)
   if(!seenAll.has(l.id)){
    seenAll.add(l.id)
    const a=allMap.get(l.id)||{video:v,count:0,sum:0,n:0}
    a.count++;if(l.rating){a.sum+=l.rating;a.n++}
    allMap.set(l.id,a)
   }
   if(t>=cutoff&&!seenWeek.has(l.id)){
    seenWeek.add(l.id)
    const w=weekMap.get(l.id)||{video:v,count:0,sum:0,n:0}
    w.count++;if(l.rating){w.sum+=l.rating;w.n++}
    weekMap.set(l.id,w)
   }
  }
 }
 const sortFn=(a,b)=>b.count-a.count||(b.n?b.sum/b.n:0)-(a.n?a.sum/a.n:0)
 const weekList=[...weekMap.values()].sort(sortFn)
 const chosen=[...weekList.slice(0,5)]
 const used=new Set(chosen.map(x=>x.video.id))
 if(chosen.length<5){
  for(const x of [...allMap.values()].sort(sortFn)){
   if(chosen.length>=5)break
   if(!used.has(x.video.id)){used.add(x.video.id);chosen.push({...x,fallback:true})}
  }
 }
 if(chosen.length<5){
  for(const v of from(picks)){
   if(chosen.length>=5)break
   if(!used.has(v.id)){used.add(v.id);chosen.push({video:v,count:0,fallback:true})}
  }
 }
 if(!chosen.length)return ''
 const sub=weekList.length?'Classement en direct sur les 7 derniers jours':'Les vidéos les plus suivies par la communauté'
 return '<section class="showcase weekly"><div class="row"><div><h2>'+icon('flame')+'Les plus loggées cette semaine</h2><p>'+sub+'</p></div>'+btn('explore','arrow-up-right','Voir le classement','link')+'</div><div class="grid">'+
  chosen.map(({video:v,count,fallback},i)=>{
   const meta=count&&!fallback?'<div class="creator-meta">'+count+' entrée'+(count>1?'s':'')+' cette semaine</div>':(count?'<div class="creator-meta">'+count+' entrée'+(count>1?'s':'')+' au total</div>':'')
   const rank=count?'<b class="place">'+(i+1)+'</b>':''
   return card(v).replace('<article>','<article>'+rank).replace('</article>',meta+'</article>')
  }).join('')+
 '</div></section>'
}
function themeStrip(){
 if(!themesList.length)return ''
 return '<section class="themes-section"><div class="theme-grid">'+
 themesList.filter(t=>t.count>0).map(t=>'<button class="theme-card" data-act="theme/'+esc(t.id)+'" data-theme="'+esc(t.id)+'"><i class="tc-ico">'+icon(t.icon)+'</i><div><b>'+esc(t.label)+'</b><span>'+numberFR(t.count)+'</span></div></button>').join('')+
 '</div></section>'
}
function home(){
 const ranking=monthly(people,V)
 const heroList=features.map(V).filter(Boolean)
 const activeHero=heroList.length?heroList:vids.slice(0,4)
 let v=activeHero[hero%activeHero.length]
 const onboard=!isGuest()&&me.seen.length<5?'<div class="onboard-bar"><div><b>Qu’as-tu pensé de ces vidéos ?</b><span>Note quelques vidéos cultes en 1 clic pour lancer ton profil et tes stats.</span></div>'+btn('quickrate','zap','Notation rapide','primary')+'</div>':(isGuest()?'<div class="onboard-bar"><div><b>Rejoins la bêta Revuu</b><span>Crée un compte gratuit pour noter tes vidéos, tenir ton journal et générer ton Rewind.</span></div>'+btn('auth/signup','user-plus','Créer un compte','primary')+'</div>':'')
 const myLater=!isGuest()&&me.later.length?title('Ta liste À voir',btn('profile/'+me.id+'/later','arrow-up-right','Tout voir ('+me.later.length+')','link'))+grid(from(me.later.slice(0,5)))+'</section>':''
 const friendLogs=!isGuest()?flat('logs').filter(l=>l.user!==me&&(me.follow.includes(l.user.id)||me.channels.includes(V(l.id)?.channel))).slice(0,4):[]
 const friendsBlock=friendLogs.length?title('Vu récemment par tes abonnements',btn('feed/follow','arrow-up-right','Voir l’activité','link'))+reviews(friendLogs)+'</section>':''
 const longList=(discovery.longEvening&&discovery.longEvening.length?discovery.longEvening:vids.filter(v=>mins(v)>=60&&!features.includes(v.id)&&!picks.slice(0,5).includes(v.id))).slice(0,5)
 const rwBanner=!isGuest()&&window.RevuuRewind?RevuuRewind.eventBanner(me,{icon,btn}):''
 return (v?'<div class="hero">'+img(v,true)+'<div class="copy"><label>'+icon('sparkles')+' À LA UNE</label><h1>'+esc(v.title.split(' (ok')[0])+'</h1><div class="line">'+channel(v)+' · '+icon('clock-3')+v.dur+'</div><div class="line">'+btn('video/'+v.id,'play','Voir la fiche','primary')+btn('log/'+v.id,'star','Noter','glass')+later(v)+'</div></div><div class="slider">'+activeHero.map((hv,i)=>b('slide/'+i,'<img src="https://i.ytimg.com/vi/'+esc(hv.id)+'/mqdefault.jpg" alt="">',hero%activeHero.length===i?'dot current':'dot','Sélection '+(i+1)+' : '+hv.title)).join('')+'</div></div>':'')+
 rwBanner+onboard+myLater+friendsBlock+
 '<section class="pop-sec sec-picks"><div class="row"><h2><i class="sec-ico">'+icon('sparkles')+'</i>La sélection Revuu</h2><div class="line">'+btn('surprise','dices','Quoi regarder ?','chip')+btn('explore','arrow-up-right','Tout explorer','link')+'</div></div>'+grid(from(picks.slice(0,5)))+'</section>'+
 showcase('rising',ranking)+showcase('talent',ranking)+
 '<section class="pop-sec sec-long"><div class="row"><h2><i class="sec-ico">'+icon('moon')+'</i>Pour une longue soirée</h2>'+chip('explore/long','Plus d’une heure',false)+'</div>'+grid(longList)+'</section>'+
 weeklyTopSection()+
 '<section class="pop-sec sec-reviews"><div class="row"><h2><i class="sec-ico">'+icon('message-circle')+'</i>Dernières critiques</h2></div>'+reviews(flat('logs').filter(l=>l.value).slice(0,4))+'</section>'
}
let requestNumber=0
const exploreCache=new Map()
const themeLabel=id=>themesList.find(t=>t.id===id)?.label||id
function channelHeader(c,info){
 const subBtn=btn('channels/'+c,'heart',me.channels.includes(c)?'Créateur favori':'Ajouter en favori',me.channels.includes(c)?'primary':'glass')
 if(!info)return title(c,subBtn)
 const tierInfo=info.tier?segments[info.tier]:null
 const pct=info.videoCount?Math.min(100,Math.round(info.seenCount*100/info.videoCount)):0
 const hours=Math.round((info.totalSeconds||0)/3600)
 return '<section class="channel-page"><div class="channel-hero'+(info.tier?' '+info.tier:'')+'"><div class="channel-top"><div class="channel-avatar"><span>'+esc(c.slice(0,1).toUpperCase())+'</span><img src="/api/channel-avatar/'+esc(info.channelId)+'" alt="" onerror="this.remove()"></div><div class="channel-id"><h2>'+esc(c)+'</h2><div class="line wrap channel-sub">'+
 (info.handle?'<span>'+esc(info.handle)+'</span>':'')+
 (info.subscribers?'<span title="Relevé du '+esc(info.asOf||'')+'">'+numberFR(info.subscribers)+' abonnés</span>':'')+
 (tierInfo?'<span class="tier-badge '+info.tier+'">'+icon(tierInfo[2])+tierInfo[0]+'</span>':'')+
 '<a class="yt-link" href="https://www.youtube.com/channel/'+esc(info.channelId)+'" target="_blank" rel="noopener">'+icon('external-link')+'YouTube</a></div></div>'+
 '<div class="channel-actions line">'+subBtn+btn('share/channel/'+c,'share-2','','square','Partager cette chaîne')+'</div></div>'+
 (info.desc?'<p class="channel-desc">'+esc(info.desc)+'</p>':'')+
 (info.themes.length?'<div class="line wrap channel-themes">'+info.themes.map(id=>b('theme/'+id,esc(themeLabel(id)),'chip')).join('')+'</div>':'')+
 '<div class="channel-stats">'+
 '<div class="stat"><b>'+numberFR(info.videoCount)+'</b><span>vidéos hors Shorts'+(hours?' · '+numberFR(hours)+' h':'')+'</span></div>'+
 '<div class="stat"><b>'+(info.communityAvg?'★ '+info.communityAvg.toFixed(1)+'/5':'—')+'</b><span>'+(info.ratingCount?info.ratingCount+' note'+(info.ratingCount>1?'s':''):'Pas encore notée')+'</span></div>'+
 '<div class="stat stat-progress"><b>'+numberFR(info.seenCount)+' / '+numberFR(info.videoCount)+'</b><span>vues ('+pct+'%)</span><div class="progress"><i style="width:'+pct+'%"></i></div></div>'+
 '</div></div>'+
 (info.topRated.length?'<div class="channel-top-rated"><h3>Mieux notées sur Revuu</h3>'+grid(info.topRated.map(x=>x.video))+'</div>':'')
}
const chanDirCache=new Map()
async function explore(c,request){
 const term=norm(q)
 const dirKey=c+'|'+q+'|'+filter+'|'+(c?'':theme)
 const cachedChans=chanDirCache.get(dirKey)
 const params=new URLSearchParams({channel:c,q,filter,theme:c?'':theme,sort,page:limit/24-1,...(cachedChans?{nochan:'1'}:{})})
 const cacheKey=c+'|'+params.toString()
 let data,info
 const hit=exploreCache.get(cacheKey)
 if(hit&&Date.now()-hit.at<45000){
  data=hit.data;info=hit.info
 }else{
  const [response,chInfo]=await Promise.all([
   fetch('/api/search?'+params),
   c?fetch('/api/channel?'+new URLSearchParams({name:c})).then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null)
  ])
  if(!response.ok)throw Error('Recherche indisponible')
  data=await response.json();info=chInfo
  if(cachedChans)data.channels=cachedChans
  else if(data.channels?.length){if(chanDirCache.size>16)chanDirCache.clear();chanDirCache.set(dirKey,data.channels)}
  if(exploreCache.size>12)exploreCache.delete(exploreCache.keys().next().value)
  exploreCache.set(cacheKey,{data,info,at:Date.now()})
 }
 const {total,channels,results:a}=data
 if(request!==requestNumber)return
 a.forEach(addIndex)
 if(info?.topRated)info.topRated.forEach(x=>addIndex(x.video))
 const count=n=>n.toLocaleString('fr-FR')
 if(filter==='top')a.sort((x,y)=>average(y.id)-average(x.id))
 const heading=c?channelHeader(c,info):title(q?'Résultats pour « '+q+' »':(theme?themeLabel(theme):'Explorer'),'<div class="line">'+btn('surprise','dices','Surprends-moi','glass')+btn('pick','book-plus','Journaliser','primary')+'</div>')
 const themeBar=!c&&themesList.length?'<div class="line wrap theme-filters">'+chip('settheme/','Tous les thèmes',!theme)+themesList.filter(t=>t.count>0).map(t=>chip('settheme/'+t.id,t.label,theme===t.id)).join('')+'</div>':''
 main.innerHTML=heading+
 '<div class="line wrap">'+Object.entries({'':'Toutes',new:'Non vues',top:'Mieux notées',short:'Moins de 20 min',long:'1 h et plus',...(!c?{subs:'Mes chaînes'}:{})}).map(([k,l])=>chip('filter/'+k,l,k===filter)).join('')+(c&&filter!=='top'?btn('order','arrow-down-up',sort==='old'?'Plus anciennes':'Plus récentes','chip'):'')+'</div>'+
 themeBar+
 '<p class="counts">'+count(total)+' vidéo'+(total>1?'s':'')+(!c?' · '+count(channels.length)+' chaîne'+(channels.length>1?'s':''):'')+'</p>'+
 (!c&&channels.length?'<details class="directory" '+(term&&channels.length<=8?'open':'')+'><summary>Parcourir les chaînes</summary><input type="search" aria-label="Filtrer les chaînes" placeholder="Filtrer les chaînes par nom"><output></output><div></div></details>':'')+
 (q?people.filter(p=>norm(p.name).includes(norm(q))).map(p=>'<p>'+person(p)+'</p>').join(''):'')+grid(a)+'<div class="line">'+(limit>24?btn('prev','arrow-left','Précédent','glass'):'')+
 (total>24?'<form id=jump>Page <input name=page type=number min=1 max='+Math.ceil(total/24)+' value='+limit/24+' required> sur '+Math.ceil(total/24)+' <button>Aller</button></form>':'')+
 (total>limit?btn('more','arrow-right','Suivant','glass'):'')+'</div>'+(!c?'<div class="line wrap">'+btn('propose','message-square-plus','Suggérer une chaîne','chip')+(!authInfo.cloud?btn('moderation','shield-check','Modération'+(pendingProposals?' ('+pendingProposals+')':''),'chip'):'')+'</div>':'')+'</section>'+credit
 const dir=$('.directory')
 if(dir){
  const field=dir.querySelector('input'),list=dir.querySelector('div'),status=dir.querySelector('output')
  const entries=channels.map(name=>({name,key:norm(name)}))
  function showChannels(){
   if(!dir.open)return
   const word=norm(field.value)
   const visible=word?entries.filter(e=>e.key.includes(word)):entries
   status.textContent=visible.length?count(visible.length)+' chaîne'+(visible.length===1?'':'s'):'Aucune chaîne trouvée'
   list.innerHTML=visible.map(e=>channel({channel:e.name})).join('')
   list.scrollTop=0
  }
  dir.ontoggle=showChannels
  field.oninput=showChannels
  if(dir.open)showChannels()
 }
 icons()
}
function countThread(parentKey,allC){
 const kids=allC.filter(c=>c.id===parentKey)
 return kids.reduce((s,c)=>s+1+countThread(c.key,allC),0)
}
function renderThread(parentKey,allC,depth=0){
 const kids=allC.filter(c=>c.id===parentKey).reverse()
 if(!kids.length)return ''
 return '<div class="thread-list'+(depth?' is-nested':'')+(depth>=4?' max-depth':'')+'">'+kids.map(c=>{
  const hearts=people.filter(p=>p.hearts.includes(c.key)).length
  const children=renderThread(c.key,allC,depth+1)
  return '<div class="thread-item">'+
   '<div class="thread-head">'+b('profile/'+c.user.id,'<div class="avatar sm">'+avatarContent(c.user)+'</div><b>'+esc(c.user.name)+'</b>'+plusTag(c.user),'thread-author')+(c.time?'<span class="thread-time">'+new Date(c.time).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+'</span>':'')+'</div>'+
   '<div class="thread-body"><p>'+esc(c.value)+'</p>'+
   '<div class="thread-acts">'+
    btn('heart/'+c.key,'heart',hearts?String(hearts):'',me.hearts.includes(c.key)?'lime':'','J’aime')+
    btn('reply/'+c.key,'corner-down-right','Répondre','','Répondre à ce commentaire')+
    (c.user===me?btn('remove/comments/'+c.key,'trash-2','','','Supprimer'):btn('report/comment/'+c.key,'flag','','report-btn','Signaler'))+
   '</div>'+children+'</div></div>'
 }).join('')+'</div>'
}
function social(x){
 const allC=flat('comments')
 const totalReplies=countThread(x.key,allC)
 const hearts=people.filter(p=>p.hearts.includes(x.key)).length
 return '<div class="rev-actions">'+
  btn('heart/'+x.key,'heart',String(hearts),me.hearts.includes(x.key)?'lime':'','J’aime')+
  btn('reply/'+x.key,'message-circle',totalReplies?totalReplies+' réponse'+(totalReplies>1?'s':''):'Répondre','','Répondre')+
  (x.rating||x.value?btn('share-review/'+x.key,'image','','','Partager en image'):'')+
  (x.user===me&&x.id?btn('pinlog/'+x.key,'pin',me.pinnedLog===x.key?'Épinglée':'',me.pinnedLog===x.key?'lime':'','Épingler sur mon profil')+btn('log/'+x.id+'/'+x.key,'pencil','','','Modifier')+btn('remove/logs/'+x.key,'trash-2','','','Supprimer'):'')+
  (x.user!==me?btn('report/review/'+x.key,'flag','','report-btn','Signaler'):'')+
 '</div>'+renderThread(x.key,allC,0)
}
function reviews(a){
 return a.length?a.map(l=>{
  const v=V(l.id)
  const thumbHtml=v?b('video/'+v.id,'<img src="https://i.ytimg.com/vi/'+esc(v.id)+'/mqdefault.jpg" alt="" loading="lazy">'+(v.dur?'<small>'+esc(v.dur)+'</small>':''),'rev-thumb'):''
  const tagHtml=l.tags?'<div class="rev-tags">'+l.tags.split(',').map(t=>t.trim()).filter(Boolean).map(t=>'<span>#'+esc(t)+'</span>').join('')+'</div>':''
  const bodyHtml=l.value?(l.spoiler?'<details class="rev-spoiler"><summary>Afficher le spoiler</summary><p class="rev-text">'+esc(l.value)+'</p></details>':'<p class="rev-text">'+esc(l.value)+'</p>'):''
  return '<div class="review rev-card">'+
   '<div class="rev-main">'+thumbHtml+'<div class="rev-content">'+
    '<div class="rev-head">'+person(l.user)+(l.rating?'<strong class="rev-rate">★ '+l.rating+'/5</strong>':'')+'<span class="rev-date">'+esc(l.date)+'</span></div>'+
    (v?'<div class="rev-vid">'+b('video/'+v.id,esc(v.title),'name')+channel(v)+'</div>':'')+
    bodyHtml+tagHtml+
   '</div></div>'+
   social(l)+
  '</div>'
 }).join(''):empty('Aucune entrée pour le moment.')
}
function lists(a){
 return a.length?a.map(l=>'<div class="review">'+person(l.user)+b('list/'+l.key,esc(l.value)+' · '+l.ids.length,'name')+grid(from(l.ids.slice(0,5)))+'</div>').join(''):empty('Aucune liste pour le moment.')
}
function formatHours(totalMins){
 const h=Math.floor(totalMins/60),m=Math.round(totalMins%60)
 if(!h)return m+' min'
 return h.toLocaleString('fr-FR')+' h'+(m?' '+String(m).padStart(2,'0'):'')
}
function heatmapHtml(p){
 const counts=new Map()
 for(const l of p.logs||[]){const k=(l.date||'').slice(0,10);if(k)counts.set(k,(counts.get(k)||0)+1)}
 const now=new Date(),cells=[]
 let curStreak=0,bestStreak=0,run=0
 for(let i=364;i>=0;i--){
  const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i)
  const k=d.toISOString().slice(0,10)
  const n=counts.get(k)||0
  if(n){run++;if(run>bestStreak)bestStreak=run}else run=0
  if(i===0)curStreak=run
  const lv=n>=4?4:n>=2?3:n===1?2:0
  cells.push('<i class="hm-c lv'+lv+'" title="'+k+(n?' : '+n+' vidéo'+(n>1?'s':''):' : aucune vidéo')+'"></i>')
 }
 const locked=authInfo.cloud&&!p.plus&&p===me
 return '<div class="stats-panel hm-panel"><div class="row" style="margin:0 0 12px"><h3>Activité sur 365 jours</h3><div class="hm-streaks"><span>🔥 Série : <b>'+curStreak+' j</b></span><span>🏆 Record : <b>'+bestStreak+' j</b></span></div></div>'+
  '<div class="hm-wrap'+(locked?' is-locked':'')+'"><div class="hm-grid">'+cells.join('')+'</div>'+(locked?'<div class="hm-lock-ov">'+btn('plusinfo','crown','Débloquer le calendrier 365j · Revuu+','primary')+'</div>':'')+'</div></div>'
}
function statsView(p,logs,ratings){
 const allIds=[...new Set([...p.seen,...logs.map(l=>l.id)])]
 const videos=allIds.map(V).filter(Boolean)
 const totalMins=logs.length?logs.reduce((s,l)=>s+(V(l.id)?mins(V(l.id)):0),0):videos.reduce((s,v)=>s+mins(v),0)
 const avgRating=ratings.length?ratings.reduce((s,l)=>s+l.rating,0)/ratings.length:0
 const durVideos=videos.filter(v=>mins(v)>0)
 const avgMins=durVideos.length?Math.round(durVideos.reduce((s,v)=>s+mins(v),0)/durVideos.length):0
 const byCreator=new Map(),byTheme=new Map(),byTier={rising:0,talent:0,established:0}
 for(const v of videos){
  const cur=byCreator.get(v.channel)||{name:v.channel,count:0,mins:0,ratings:[]}
  cur.count++;cur.mins+=mins(v)
  byCreator.set(v.channel,cur)
  for(const t of v.themes||[]){
   const th=byTheme.get(t)||{id:t,count:0,mins:0}
   th.count++;th.mins+=mins(v)
   byTheme.set(t,th)
  }
  const tier=category(v.subscribers)
  if(tier)byTier[tier]++
 }
 for(const l of ratings){
  const v=V(l.id)
  if(v&&byCreator.has(v.channel))byCreator.get(v.channel).ratings.push(l.rating)
 }
 const topCreators=[...byCreator.values()].sort((a,b)=>b.count-a.count||b.mins-a.mins).slice(0,6)
 const topRatedCreators=[...byCreator.values()].filter(c=>c.ratings.length).map(c=>({...c,avg:c.ratings.reduce((x,y)=>x+y,0)/c.ratings.length})).sort((a,b)=>b.avg-a.avg||b.ratings.length-a.ratings.length).slice(0,6)
 const filmsEq=totalMins>=60?(totalMins>=2880?(totalMins/1440).toFixed(1).replace('.',',')+' j non-stop':'comme '+numberFR(Math.max(1,Math.round(totalMins/120)))+' film'+(Math.round(totalMins/120)>1?'s':'')):''
 const fives=ratings.filter(l=>l.rating===5).length
 const raterProfile=ratings.length?(avgRating>=4.3?['Public enthousiaste','Généreux et passionné']:avgRating>=3.7?['Bienveillant curieux','Apprécie la qualité']:avgRating>=3.0?['Critique équilibré','Juste et nuancé']:['Critique exigeant','Difficile à convaincre']):null
 const topThemes=[...byTheme.values()].sort((a,b)=>b.count-a.count||b.mins-a.mins)
 const maxTheme=topThemes[0]?.count||1
 const months=[]
 const now=new Date()
 for(let i=5;i>=0;i--){
  const d=new Date(now.getFullYear(),now.getMonth()-i,1)
  const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')
  const label=d.toLocaleDateString('fr-FR',{month:'short'}).replace('.','')
  months.push({key,label,count:0})
 }
 for(const l of logs){
  const k=(l.date||'').slice(0,7)
  const m=months.find(x=>x.key===k)
  if(m)m.count++
 }
 const maxMonth=Math.max(1,...months.map(m=>m.count))
 const dist=Array.from({length:10},(_,i)=>{
  const r=(i+1)/2
  return {r,n:ratings.filter(l=>l.rating===r).length}
 })
 const maxDist=Math.max(1,...dist.map(d=>d.n))
 const tierTotal=byTier.rising+byTier.talent+byTier.established
 return '<div class="stats-kpis">'+
 '<div class="stat-card"><b>'+formatHours(totalMins)+'</b><span>Temps regardé'+(filmsEq?' · '+filmsEq:'')+'</span></div>'+
 '<div class="stat-card"><b>'+numberFR(videos.length)+'</b><span>Vidéos · '+numberFR(byCreator.size)+' créateurs</span></div>'+
 '<div class="stat-card"><b>'+(avgRating?'★ '+avgRating.toFixed(2)+'/5':'—')+'</b><span>'+(ratings.length?ratings.length+' note'+(ratings.length>1?'s':''):'Aucune note')+'</span></div>'+
 '<div class="stat-card"><b>'+(avgMins?avgMins+' min':'—')+'</b><span>Durée moyenne</span></div>'+
 '</div>'+
 '<div class="stats-grid">'+
 '<div class="stats-panel"><div class="row" style="margin:0 0 10px"><h3>Répartition des notes</h3>'+(raterProfile?'<span class="rater-pill" title="'+esc(raterProfile[1])+'">'+esc(raterProfile[0])+(fives?' · '+Math.round(fives*100/ratings.length)+'% de 5★':'')+'</span>':'')+'</div>'+(ratings.length?'<div class="hist">'+dist.map(d=>'<div class="hist-col" title="★ '+d.r+' : '+d.n+'"><span class="hist-n">'+(d.n||'')+'</span><div class="hist-bar"><i style="height:'+Math.round(d.n*100/maxDist)+'%"></i></div><span class="hist-lbl">'+(d.r%1===0?d.r:'')+'</span></div>').join('')+'</div>':empty('Note des vidéos pour voir ton profil de notation.'))+'</div>'+
 '<div class="stats-panel"><h3>Activité sur 6 mois</h3><div class="hist">'+months.map(m=>'<div class="hist-col" title="'+m.label+' : '+m.count+' visionnage(s)"><span class="hist-n">'+(m.count||'')+'</span><div class="hist-bar violet"><i style="height:'+Math.round(m.count*100/maxMonth)+'%"></i></div><span class="hist-lbl">'+esc(m.label)+'</span></div>').join('')+'</div></div>'+
 '<div class="stats-panel"><h3>Top créateurs regardés</h3>'+(topCreators.length?'<div class="bar-list">'+topCreators.map(c=>{
  const cAvg=c.ratings.length?c.ratings.reduce((x,y)=>x+y,0)/c.ratings.length:0
  return '<div class="creator-stat-row">'+b('channel/'+c.name,esc(c.name),'creator-stat-name')+'<span class="creator-stat-meta">'+c.count+' vidéo'+(c.count>1?'s':'')+(c.mins?' · '+formatHours(c.mins):'')+(cAvg?' · <strong>★ '+cAvg.toFixed(1)+'</strong>':'')+'</span></div>'
 }).join('')+'</div>':empty('Regarde ou journalise quelques vidéos pour voir tes créateurs favoris.'))+'</div>'+
 '<div class="stats-panel"><h3>Créateurs les mieux notés</h3>'+(topRatedCreators.length?'<div class="bar-list">'+topRatedCreators.map(c=>'<div class="creator-stat-row">'+b('channel/'+c.name,esc(c.name),'creator-stat-name')+'<span class="creator-stat-meta"><strong>★ '+c.avg.toFixed(2)+'/5</strong> · '+c.ratings.length+' note'+(c.ratings.length>1?'s':'')+'</span></div>').join('')+'</div>':empty('Note quelques vidéos pour découvrir tes créateurs coups de cœur.'))+'</div>'+
 '<div class="stats-panel"><h3>Temps par thème</h3>'+(topThemes.length?'<div class="bar-list">'+topThemes.map(t=>'<div class="theme-stat-row"><div class="row">'+b('theme/'+t.id,esc(themeLabel(t.id)),'theme-stat-link')+'<span>'+t.count+' vidéo'+(t.count>1?'s':'')+(t.mins?' · '+formatHours(t.mins):'')+'</span></div><div class="progress"><i style="width:'+Math.round(t.count*100/maxTheme)+'%"></i></div></div>').join('')+'</div>':empty('Tes thématiques préférées apparaîtront ici dès tes premiers visionnages.'))+'</div>'+
 '</div>'+
 '<div class="stats-panel tiers-panel"><h3>Taille des créateurs découverts</h3>'+(tierTotal?'<div class="tier-bars">'+Object.entries(segments).map(([k,[label,,sym]])=>{
  const n=byTier[k],pct=Math.round(n*100/tierTotal)
  return '<div class="tier-stat"><div class="row"><span class="tier-badge '+k+'">'+icon(sym)+label+'</span><b>'+n+' ('+pct+'%)</b></div><div class="progress '+k+'"><i style="width:'+pct+'%"></i></div></div>'
 }).join('')+'</div>':empty('Aucune donnée d’abonnés associée à tes visionnages pour le moment.'))+'</div>'+
 heatmapHtml(p)+
 '<div class="plus-banner"><div><span class="plus-pill">'+icon('sparkles')+' Revuu+ · dès 1,25 €/mois</span><h3>Soutiens Revuu & personnalise tout</h3><p>Bannière & couleur de profil, Top 8 favoris, Rewind illimité, calendrier 365 jours, notes privées, photo perso et badge Revuu+. <strong>-37 % avec l’abonnement annuel (14,99 €/an).</strong></p></div><div class="line wrap">'+
 btn('rewind/'+p.id+'/month/0','sparkles','Voir le Rewind','primary')+
 (p===me?(authInfo.stripe?(me.plus?btn('stripe-portal','credit-card','Gérer mon abonnement','glass'):btn('plusinfo','crown','Passer à Revuu+','primary')):(!authInfo.cloud?btn('toggleplus','crown',me.plus?'Revuu+ actif (test)':'Tester Revuu+','chip'+(me.plus?' active':'')):''))+btn('export','download','Exporter (JSON)','glass'):'')+
 (!authInfo.stripe||me.plus?btn('plusinfo','info','Offres','chip'):'')+'</div></div>'
}
let rewindState={uid:'',mode:'month',shift:0,slide:0,preview:false,data:null,slides:[]}
function rewindHelpers(){
 return {V,mins,themeLabel,tierOf:v=>v&&v.tier||'',esc,numberFR,formatHours,icon,btn,b,wrapText,notify,authInfo,me}
}
function drawRewindStage(){
 const st=rewindState
 const r=st.data
 const slides=st.slides
 if(!r||!slides.length)return
 const idx=Math.max(0,Math.min(st.slide,slides.length-1))
 st.slide=idx
 const sl=slides[idx]
 const ws=RevuuRewind.windowStatus(st.mode)
 const livePill=ws.open?'<span class="rw-pill-live">Ouvert · J-'+ws.daysLeft+'</span>':(st.preview?'<span class="rw-pill-live">Aperçu</span>':'')
 const progress='<div class="rw-progress">'+slides.map((_,i)=>'<button class="rw-prog-seg'+(i<idx?' done':i===idx?' now':'')+'" data-act="rewind-goto/'+i+'" title="Slide '+(i+1)+'"><i></i></button>').join('')+'</div>'
 const canNext=st.shift<0
 const periodNav='<div class="rw-per-nav">'+btn('rewind-shift/-1','chevron-left','','square','Période précédente')+'<span>'+esc(r.label)+'</span>'+(canNext?btn('rewind-shift/1','chevron-right','','square','Période suivante'):'<span class="square disabled">'+icon('chevron-right')+'</span>')+'</div>'
 const topbar='<div class="rw-topbar"><div class="rw-top-meta"><span class="rewind-brand">revuu</span>'+livePill+'</div><div class="rw-mode-switch">'+
  btn('rewind-switch/month','calendar','Mensuel',st.mode==='month'?'chip active':'chip')+
  btn('rewind-switch/year','sparkles','Annuel',st.mode==='year'?'chip active':'chip')+
  periodNav+
 '</div>'+btn('rewind-close','x','','square rw-close','Fermer')+'</div>'
 const nav=slides.length>1?'<div class="rw-nav">'+
  (idx>0?btn('rewind-prev','arrow-left','Précédent','glass'):'<span></span>')+
  '<span class="rw-nav-count">'+(idx+1)+' / '+slides.length+'</span>'+
  (idx<slides.length-1?btn('rewind-next','arrow-right','Suivant','primary'):btn('rewind-replay','rotate-ccw','Rejouer','glass'))+
 '</div>':''
 main.innerHTML='<div class="rw-stage theme-'+sl.theme+'">'+progress+topbar+'<div class="rw-viewport">'+sl.html+'</div>'+nav+'</div>'
 icons()
 const vp=main.querySelector('.rw-viewport')
 if(vp){
  let sx=0
  vp.addEventListener('touchstart',e=>{sx=e.touches[0].clientX},{passive:true})
  vp.addEventListener('touchend',e=>{
   const dx=e.changedTouches[0].clientX-sx
   if(Math.abs(dx)>45){if(dx<0&&st.slide<slides.length-1){st.slide++;drawRewindStage()}else if(dx>0&&st.slide>0){st.slide--;drawRewindStage()}}
  },{passive:true})
 }
}
function renderRewindRoute(uidParam,mode='month',shift=0,forcePreview=false){
 const p=P(uidParam)||me
 if(!p||!p.id){go('home');return}
 const m=mode==='year'?'year':'month'
 const ws=RevuuRewind.windowStatus(m)
 const hasPlus=!authInfo.cloud||Boolean(p.plus)
 const allowed=hasPlus
 rewindState={uid:p.id,mode:m,shift,slide:0,preview:!ws.open,data:null,slides:[]}
 if(!allowed){
  main.innerHTML=RevuuRewind.renderLockedHtml(p,ws,rewindHelpers())
  icons()
  return
 }
 const h=rewindHelpers()
 const data=RevuuRewind.computeData(p,m,shift,h)
 rewindState.data=data
 rewindState.slides=RevuuRewind.buildSlides(data,h)
 drawRewindStage()
}
addEventListener('keydown',e=>{
 if(!document.body.classList.contains('rewind-mode'))return
 if(e.key==='Escape')return act('rewind-close')
 if(e.key==='ArrowRight'||e.key===' '){if(rewindState.slide<rewindState.slides.length-1){e.preventDefault();rewindState.slide++;drawRewindStage()}}
 if(e.key==='ArrowLeft'){if(rewindState.slide>0){e.preventDefault();rewindState.slide--;drawRewindStage()}}
})
function wrapText(ctx,text,x,y,maxW,lineH,maxLines=2){
 const words=String(text||'').split(/\s+/),lines=[]
 let cur=''
 for(const w of words){
  const test=cur?cur+' '+w:w
  if(ctx.measureText(test).width>maxW&&cur){lines.push(cur);cur=w}else cur=test
 }
 if(cur)lines.push(cur)
 lines.slice(0,maxLines).forEach((ln,i)=>{
  const out=i===maxLines-1&&lines.length>maxLines?ln.slice(0,-1)+'…':ln
  ctx.fillText(out,x,y+i*lineH)
 })
}
function loadImg(src){
 return new Promise(resolve=>{
  if(!src)return resolve(null)
  const im=new Image()
  im.crossOrigin='anonymous'
  im.onload=()=>resolve(im)
  im.onerror=()=>resolve(null)
  im.src=src
 })
}
async function downloadTop4PNG(uidParam){
 const p=P(uidParam)||me
 const maxN=p.plus&&p.fav.length>4?8:4
 const list=from(p.fav).slice(0,maxN)
 if(!list.length)return notify('Ajoute d’abord au moins une vidéo dans tes favoris.')
 notify('Génération de la carte Top '+maxN+'…')
 const imgs=await Promise.all(list.map(v=>loadImg('/api/thumb/'+v.id)))
 const is8=list.length>4
 const W=1080,H=is8?1680:1350,cv=document.createElement('canvas')
 cv.width=W;cv.height=H
 const ctx=cv.getContext('2d')
 const acc=p.accent||'#d2fe50'
 const bg=ctx.createLinearGradient(0,0,W,H)
 bg.addColorStop(0,'#171b26');bg.addColorStop(0.55,'#101116');bg.addColorStop(1,'#191f13')
 ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
 const g1=ctx.createRadialGradient(W*0.86,H*0.1,20,W*0.86,H*0.1,520)
 g1.addColorStop(0,acc+'38');g1.addColorStop(1,acc+'00')
 ctx.fillStyle=g1;ctx.fillRect(0,0,W,H)
 ctx.strokeStyle='rgba(255,255,255,0.12)';ctx.lineWidth=3
 ctx.beginPath();ctx.roundRect(44,44,W-88,H-88,42);ctx.stroke()
 ctx.fillStyle='#fafafa';ctx.font='800 54px Manrope,sans-serif';ctx.fillText('rev',92,136)
 const rw=ctx.measureText('rev').width
 ctx.fillStyle=acc;ctx.fillText('uu',92+rw,136)
 ctx.fillStyle='rgba(255,255,255,0.72)';ctx.font='700 26px Manrope,sans-serif';ctx.textAlign='right'
 ctx.fillText('MON TOP '+maxN+' YOUTUBE'+(p.plus?' · REVUU+':''),W-92,130)
 ctx.textAlign='left'
 ctx.fillStyle='#ffffff';ctx.font='800 44px Manrope,sans-serif';ctx.fillText(p.name,92,226)
 ctx.fillStyle='#a3a4ac';ctx.font='600 26px Manrope,sans-serif'
 ctx.fillText(numberFR(p.seen.length)+' vidéos vues · '+numberFR(p.logs.length)+' critiques',92,268)
 const cardW=432,cardH=is8?290:390,imgH=is8?168:228
 list.forEach((v,i)=>{
  const x=92+(i%2)*(cardW+32),y=320+Math.floor(i/2)*(cardH+(is8?22:32))
  ctx.fillStyle='rgba(255,255,255,0.05)';ctx.beginPath();ctx.roundRect(x,y,cardW,cardH,24);ctx.fill()
  ctx.strokeStyle='rgba(255,255,255,0.12)';ctx.lineWidth=2;ctx.stroke()
  const im=imgs[i]
  if(im){
   ctx.save();ctx.beginPath();ctx.roundRect(x+14,y+14,cardW-28,imgH,16);ctx.clip()
   ctx.drawImage(im,x+14,y+14,cardW-28,imgH);ctx.restore()
  }
  ctx.fillStyle=acc;ctx.beginPath();ctx.roundRect(x+26,y+26,46,38,10);ctx.fill()
  ctx.fillStyle='#101113';ctx.font='800 24px Manrope,sans-serif';ctx.fillText('#'+(i+1),x+36,y+53)
  ctx.fillStyle='#a3a4ac';ctx.font='700 '+(is8?19:22)+'px Manrope,sans-serif';ctx.fillText(v.channel.slice(0,32),x+18,y+imgH+42)
  ctx.fillStyle='#ffffff';ctx.font='800 '+(is8?21:26)+'px Manrope,sans-serif';wrapText(ctx,v.title,x+18,y+imgH+(is8?70:86),cardW-36,is8?26:33,2)
 })
 ctx.fillStyle='#a3a4ac';ctx.font='700 24px Manrope,sans-serif'
 ctx.fillText('revuu.onrender.com',92,H-92)
 const a=Object.assign(document.createElement('a'),{href:cv.toDataURL('image/png'),download:'revuu-top'+maxN+'-'+p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.png'})
 a.click();notify('Carte Top '+maxN+' téléchargée !')
}
async function downloadReviewPNG(key){
 const l=flat('logs').find(x=>x.key===key)
 const v=l&&V(l.id)
 if(!l||!v)return
 notify('Génération de la carte critique…')
 const im=await loadImg('/api/thumb/'+v.id)
 const W=1080,H=1080,cv=document.createElement('canvas')
 cv.width=W;cv.height=H
 const ctx=cv.getContext('2d')
 const bg=ctx.createLinearGradient(0,0,W,H)
 bg.addColorStop(0,'#171a24');bg.addColorStop(1,'#101116')
 ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
 ctx.strokeStyle='rgba(255,255,255,0.14)';ctx.lineWidth=3
 ctx.beginPath();ctx.roundRect(44,44,W-88,H-88,42);ctx.stroke()
 if(im){
  ctx.save();ctx.beginPath();ctx.roundRect(88,88,W-176,440,26);ctx.clip()
  ctx.drawImage(im,88,88,W-176,440);ctx.restore()
 }
 ctx.fillStyle='#a3a4ac';ctx.font='700 28px Manrope,sans-serif';ctx.fillText(v.channel,88,582)
 ctx.fillStyle='#ffffff';ctx.font='800 38px Manrope,sans-serif';wrapText(ctx,v.title,88,632,W-176,48,2)
 const acc=l.user?.accent||'#d2fe50'
 if(l.rating){
  ctx.fillStyle=acc;ctx.font='800 44px Manrope,sans-serif'
  ctx.fillText('★ '+l.rating+'/5'+(STAR_WORDS[l.rating]?' · '+STAR_WORDS[l.rating]:''),88,754)
 }
 if(l.value){
  ctx.fillStyle='#e2e3ea';ctx.font='600 30px Manrope,sans-serif'
  wrapText(ctx,'« '+l.value+' »',88,l.rating?820:768,W-176,42,3)
 }
 ctx.fillStyle='#a3a4ac';ctx.font='700 26px Manrope,sans-serif';ctx.fillText('Par '+l.user.name+' · '+l.date,88,990)
 ctx.textAlign='right';ctx.fillStyle=acc;ctx.font='800 34px Manrope,sans-serif';ctx.fillText('revuu',W-88,992)
 const a=Object.assign(document.createElement('a'),{href:cv.toDataURL('image/png'),download:'revuu-critique-'+v.id+'.png'})
 a.click();notify('Carte critique téléchargée !')
}
function affinityBetween(a,b){
 if(!a||!b||a===b||!a.seen.length||!b.seen.length)return null
 const bSeen=new Set(b.seen)
 const shared=a.seen.filter(id=>bSeen.has(id))
 if(!shared.length)return null
 const aRate=new Map(),bRate=new Map()
 for(const l of a.logs)if(l.rating&&!aRate.has(l.id))aRate.set(l.id,l.rating)
 for(const l of b.logs)if(l.rating&&!bRate.has(l.id))bRate.set(l.id,l.rating)
 const ratedBoth=[...aRate.keys()].filter(id=>bRate.has(id))
 let pct
 if(ratedBoth.length){
  const diff=ratedBoth.reduce((s,id)=>s+Math.abs(aRate.get(id)-bRate.get(id)),0)/ratedBoth.length
  pct=Math.max(15,Math.round((1-diff/4.5)*100))
 }else{
  const union=new Set([...a.seen,...b.seen]).size
  pct=Math.min(96,Math.max(25,Math.round((shared.length/Math.min(a.seen.length,b.seen.length))*75+(shared.length/union)*25)))
 }
 return {pct,shared:shared.length}
}
function openTasteDuel(other){
 if(!other||other===me)return
 const aff=affinityBetween(me,other)
 const verdict=!aff?'Regardez encore quelques vidéos en commun pour calculer votre duel !':aff.pct>=80?'Âmes sœurs YouTube — même algorithme, même passion.':aff.pct>=60?'Très bonne entente — quelques débats sains en perspective.':aff.pct>=40?'Goûts complémentaires — parfait pour se recommander des pépites.':'Opposés magnétiques — vos soirées débats doivent être épiques.'
 const head='<div class="duel-head"><div class="duel-u"><div class="avatar'+(me.plus?' plus-ring':'')+'">'+avatarContent(me)+'</div><b>'+esc(me.name)+'</b></div>'+
  '<div class="duel-score"><strong>'+(aff?aff.pct+'%':'—')+'</strong><span>'+(aff?aff.shared+' en commun':'Peu en commun')+'</span></div>'+
  '<div class="duel-u"><div class="avatar'+(other.plus?' plus-ring':'')+'">'+avatarContent(other)+'</div><b>'+esc(other.name)+'</b></div></div>'+
  '<p class="duel-verdict">'+esc(verdict)+'</p>'
 if(authInfo.cloud&&!me.plus){
  return modal('<h2>Duel de goûts</h2>'+head+
   '<div class="duel-teaser"><div class="duel-blur" aria-hidden="true"><h3 class="duel-sub">Coups de cœur en commun</h3><div class="duel-row"><b>Vidéo culte partagée</b><span>★ 5 vs ★ 4.5</span></div><h3 class="duel-sub">Plus gros désaccord</h3><div class="duel-row"><b>Débat ciné YouTube</b><span>Toi : ★ 4.5 · '+esc(other.name)+' : ★ 2</span></div></div>'+
   '<div class="duel-ov">'+btn('plusinfo','crown','Débloquer le duel complet · Revuu+','primary')+'<p class="duel-note">Dès 1,25 €/mois · -37 % en annuel</p></div></div>')
 }
 const aMap=new Map(),bMap=new Map()
 for(const l of me.logs)if(l.rating&&!aMap.has(l.id))aMap.set(l.id,l.rating)
 for(const l of other.logs)if(l.rating&&!bMap.has(l.id))bMap.set(l.id,l.rating)
 const bothRated=[...aMap.keys()].filter(id=>bMap.has(id)).map(id=>({v:V(id),a:aMap.get(id),b:bMap.get(id),diff:Math.abs(aMap.get(id)-bMap.get(id))})).filter(x=>x.v)
 const loves=bothRated.filter(x=>x.a>=4&&x.b>=4).sort((x,y)=>(y.a+y.b)-(x.a+x.b)).slice(0,3)
 const clash=[...bothRated].sort((x,y)=>y.diff-x.diff)[0]||null
 const aCh=new Set(me.seen.map(V).filter(Boolean).map(v=>v.channel))
 const sharedCh=[...new Set(other.seen.map(V).filter(Boolean).map(v=>v.channel).filter(c=>aCh.has(c)))].slice(0,6)
 modal('<h2>Duel de goûts</h2>'+head+
  (loves.length?'<h3 class="duel-sub">Coups de cœur en commun</h3><div class="duel-list">'+loves.map(x=>b('video/'+x.v.id,'<b>'+esc(x.v.title)+'</b><span>★ '+x.a+' vs ★ '+x.b+'</span>','duel-row')).join('')+'</div>':'')+
  (clash&&clash.diff>=1?'<h3 class="duel-sub">Plus gros désaccord</h3><div class="duel-clash">'+b('video/'+clash.v.id,'<b>'+esc(clash.v.title)+'</b><span>Toi : ★ '+clash.a+' · '+esc(other.name)+' : ★ '+clash.b+'</span>','duel-row')+'</div>':'')+
  (sharedCh.length?'<h3 class="duel-sub">Créateurs en commun</h3><div class="line wrap">'+sharedCh.map(c=>b('channel/'+c,esc(c),'chip')).join('')+'</div>':''))
}
function computeBadges(p){
 const logs=p.logs||[],seen=p.seen||[]
 const allIds=[...new Set([...seen,...logs.map(l=>l.id)])]
 const vidsAll=allIds.map(V).filter(Boolean)
 const totalMins=logs.length?logs.reduce((s,l)=>s+(V(l.id)?mins(V(l.id)):0),0):vidsAll.reduce((s,v)=>s+mins(v),0)
 const reviews=logs.filter(l=>l.value&&l.value.trim()).length
 const ratings=logs.filter(l=>l.rating).length
 const creators=new Set(vidsAll.map(v=>v.channel)).size
 const disc=vidsAll.filter(v=>v.tier==='rising'||v.tier==='talent').length
 const follows=(p.follow?.length||0)+(p.channels?.length||0)
 const list=[
  {id:'first',name:'Premier Clap',desc:'Journalise ta 1re vidéo',ico:'clapperboard',color:'#d2fe50',cur:logs.length,max:1},
  {id:'cine',name:'Cinéphile YT',desc:'Regarde 10 vidéos',ico:'film',color:'#38e8ff',cur:allIds.length,max:10},
  {id:'binge',name:'Binge-Watcher',desc:'Regarde 50 vidéos',ico:'flame',color:'#ff6b9d',cur:allIds.length,max:50},
  {id:'marathon',name:'Marathonien',desc:'Cumule 24h de visionnage',ico:'clock',color:'#bdabff',cur:Math.floor(totalMins/60),max:24,unit:'h'},
  {id:'plume',name:'Plume d’Or',desc:'Écris 5 critiques',ico:'feather',color:'#ffd578',cur:reviews,max:5},
  {id:'curateur',name:'Curateur',desc:'Crée ta 1re liste',ico:'list-checks',color:'#3ef0a5',cur:(p.lists||[]).length,max:1},
  {id:'top4',name:'Top 4 Complet',desc:'Épingle 4 vidéos favorites',ico:'pin',color:'#ff5e9c',cur:(p.fav||[]).length,max:4},
  {id:'explo',name:'Explorateur',desc:'Découvre 10 créateurs',ico:'compass',color:'#638cff',cur:creators,max:10},
  {id:'pepite',name:'Chasseur de Pépites',desc:'Regarde 3 Stars montantes / Talents',ico:'trending-up',color:'#d2fe50',cur:disc,max:3},
  {id:'social',name:'Sociable',desc:'Suis 3 membres ou chaînes',ico:'users',color:'#c09bff',cur:follows,max:3},
  {id:'critic',name:'Critique Assidu',desc:'Note 15 vidéos',ico:'star',color:'#ffb83d',cur:ratings,max:15},
  {id:'plus',name:'Fondateur Revuu+',desc:'Soutient le projet avec Revuu+',ico:'crown',color:'#ffd578',cur:p.plus?1:0,max:1}
 ]
 return list.map(x=>({...x,done:x.cur>=x.max,pct:Math.min(100,Math.round(x.cur*100/x.max))}))
}
function badgesShowcase(p){
 const all=computeBadges(p)
 const unlocked=all.filter(x=>x.done).length
 return '<div class="badges-section"><div class="row" style="margin:22px 0 12px"><h3><i class="sec-ico">'+icon('award')+'</i>Badges & Succès</h3><span class="badges-count">'+unlocked+' / '+all.length+' débloqués</span></div><div class="badges-grid">'+
  all.map(x=>'<div class="badge-card'+(x.done?' unlocked':'')+'" style="--bc:'+x.color+'"><div class="badge-ico">'+icon(x.ico)+'</div><div class="badge-body"><b>'+esc(x.name)+'</b><span>'+esc(x.desc)+'</span>'+(x.done?'<em class="badge-done">'+icon('check')+' Débloqué</em>':'<div class="badge-prog"><div class="badge-bar"><i style="width:'+x.pct+'%"></i></div><small>'+Math.min(x.cur,x.max)+(x.unit||'')+' / '+x.max+(x.unit||'')+'</small></div>')+'</div></div>').join('')+
 '</div></div>'
}
function memberCard(u){
 return '<div class="member-card">'+b('profile/'+u.id,'<div class="avatar">'+avatarContent(u)+'</div><div class="mc-info"><b>'+esc(u.name)+plusTag(u)+'</b><span>'+u.logs.length+' entrée'+(u.logs.length>1?'s':'')+' · '+u.seen.length+' vue'+(u.seen.length>1?'s':'')+'</span></div>','mc-link')+(u!==me?btn('follow/'+u.id,me.follow.includes(u.id)?'check':'user-plus',me.follow.includes(u.id)?'Suivi':'Suivre',me.follow.includes(u.id)?'chip':'primary'):'')+'</div>'
}
function profile(p,tab=''){
 const own=p===me,logs=flat('logs').filter(l=>l.user===p),ratings=logs.filter(l=>l.rating)
 const allIds=[...new Set([...p.seen,...logs.map(l=>l.id)])]
 const totalMins=logs.length?logs.reduce((s,l)=>s+(V(l.id)?mins(V(l.id)):0),0):allIds.map(V).filter(Boolean).reduce((s,v)=>s+mins(v),0)
 const avg=ratings.length?ratings.reduce((s,l)=>s+l.rating,0)/ratings.length:0
 const followersList=people.filter(u=>u.id&&u.follow.includes(p.id))
 const followingUsers=p.follow.map(P).filter(Boolean)
 const followers=followersList.length
 const aff=!own&&!isGuest()?affinityBetween(me,p):null
 const plusAction=authInfo.stripe?(me.plus?btn('stripe-portal','crown','Revuu+','plus-btn active','Gérer mon abonnement'):btn('plusinfo','crown','Revuu+','plus-btn','Découvrir Revuu+ (1,99 €/mois)')):''
 const actions=own
  ?btn('edit','pencil','Modifier','glass')+btn('rewind/'+p.id+'/month/0','sparkles','Rewind','chip')+plusAction+btn('share/profile/'+p.id,'share-2','','square','Partager ce profil')+(authInfo.enabled&&authInfo.email?btn('logout','log-out','','square','Déconnexion'):'')
  :btn('follow/'+p.id,me.follow.includes(p.id)?'check':'user-plus',me.follow.includes(p.id)?'Suivi':'Suivre',me.follow.includes(p.id)?'glass':'primary')+(!isGuest()?btn('duel/'+p.id,'swords','Comparer','chip','Duel de goûts'):'')+btn('share/profile/'+p.id,'share-2','','square','Partager ce profil')+btn('report/profile/'+p.id,'flag','','square report-btn','Signaler ce profil')
 const tabs=[
  ['','Favoris',p.fav.length],
  ['logs','Journal',logs.length],
  ['seen','Vues',p.seen.length],
  ['later','À voir',p.later.length],
  ['likes','J’aime',p.likes.length],
  ['lists','Listes',p.lists.length],
  ['stats','Stats',0],
  ['creators','Créateurs',p.channels.length],
  ['follow','Abonnements',followingUsers.length],
  ['followers','Abonnés',followers]
 ]
 let favBlock=''
 if(!tab){
  const maxFav=p.plus?8:4
  const favVids=from(p.fav).slice(0,maxFav)
  const slots=favVids.map(card)
  if(own&&slots.length<maxFav){
   for(let i=slots.length;i<maxFav;i++)slots.push(b('explore','<span>'+icon('plus')+'<b>Ajouter un favori</b></span>','fav-slot','Explorer pour épingler'))
  }
  const pinnedEntry=p.pinnedLog?logs.find(l=>l.key===p.pinnedLog):null
  const pinnedBlock=pinnedEntry?'<div class="pinned-wrap"><div class="row" style="margin:18px 0 10px"><h3>'+icon('pin')+' Critique épinglée</h3></div>'+reviews([pinnedEntry])+'</div>':''
  favBlock='<div class="row" style="margin:18px 0 12px"><h3>Top '+maxFav+' favoris</h3><div class="line" style="margin:0">'+(own&&!p.plus?btn('plusinfo','crown','Passer au Top 8','chip'):'')+(favVids.length?btn('share-top4/'+p.id,'image','Partager (PNG)','chip'):'')+'</div></div>'+
   (slots.length?'<div class="grid fav-grid">'+slots.join('')+'</div>':empty('Aucun favori épinglé pour le moment.'))+
   pinnedBlock+
   badgesShowcase(p)+
   title('Activité récente')+(logs.length?reviews(logs.slice(0,5)):(own?'<div class="empty-cta"><p>Ton journal est encore vide.</p><div class="line wrap">'+btn('quickrate','zap','Notation rapide','primary')+btn('explore','compass','Explorer','glass')+'</div></div>':empty('Aucune entrée pour le moment.')))
 }
 const followBlock=()=>{
  const suggestions=own&&!followingUsers.length?people.filter(u=>u.id&&u!==me).sort((a,b)=>b.logs.length-a.logs.length||b.seen.length-a.seen.length).slice(0,6):[]
  return (followingUsers.length?'<div class="top-members">'+followingUsers.map(memberCard).join('')+'</div>':empty('Aucun membre suivi pour le moment.'))+
   (suggestions.length?'<h3 style="margin:22px 0 12px;font-size:15px;color:var(--muted)">Membres à découvrir</h3><div class="top-members">'+suggestions.map(memberCard).join('')+'</div>':'')
 }
 const creatorsBlock=()=>p.channels.length?'<div class="line wrap">'+p.channels.map(ch=>b('channel/'+ch,icon('heart')+esc(ch),'chip')).join('')+'</div>':empty('Aucun créateur favori pour le moment.')
 const followersBlock=()=>followersList.length?'<div class="top-members">'+followersList.map(memberCard).join('')+'</div>':empty('Aucun abonné pour le moment.')
 const content=tab==='logs'?reviews(logs)
  :tab==='lists'?lists(flat('lists').filter(l=>l.user===p))
  :tab==='creators'?creatorsBlock()
  :tab==='follow'?followBlock()
  :tab==='followers'?followersBlock()
  :tab==='stats'?statsView(p,logs,ratings)
  :tab?grid(from(p[tab]||[]))
  :favBlock
 const rwBanner=own&&window.RevuuRewind?RevuuRewind.eventBanner(p,{icon,btn}):''
 const pStyle=p.accent?' style="--p-accent:'+esc(p.accent)+'"':''
 const pBanner=p.banner?'<div class="profile-banner-bg"><img src="https://i.ytimg.com/vi/'+esc(p.banner)+'/hqdefault.jpg" alt=""></div>':''
 const pMood=p.mood?' mood-'+esc(p.mood):''
 const yr=String(new Date().getFullYear())
 const yrLogs=logs.filter(l=>(l.date||'').startsWith(yr)).length
 const goalCur=yrLogs||allIds.length
 const goalBar=p.goal>0?'<div class="goal-bar"><div class="row"><span>'+icon('target')+'Objectif '+yr+'</span><b>'+numberFR(goalCur)+' / '+numberFR(p.goal)+' vidéos ('+Math.min(100,Math.round(goalCur*100/p.goal))+'%)</b></div><div class="progress"><i style="width:'+Math.min(100,Math.round(goalCur*100/p.goal))+'%"></i></div></div>':''
 const socialRow='<div class="profile-social-row">'+b('profile/'+p.id+'/followers','<b>'+numberFR(followers)+'</b> abonné'+(followers>1?'s':''),'p-soc-link')+'<span>·</span>'+b('profile/'+p.id+'/follow','<b>'+numberFR(followingUsers.length)+'</b> abonnement'+(followingUsers.length>1?'s':''),'p-soc-link')+'</div>'
 const uniqueCreators=new Set(allIds.map(V).filter(Boolean).map(v=>v.channel)).size
 return '<section class="profile-page"'+pStyle+'>'+rwBanner+'<div class="profile-hero'+(p.banner?' has-banner':'')+pMood+'">'+pBanner+'<div class="profile-top"><div class="profile-avatar'+(p.plus?' plus-ring':'')+'">'+avatarContent(p)+'</div><div class="profile-id"><div class="profile-name-row"><h2>'+esc(p.name)+'</h2>'+plusTag(p)+'</div>'+(p.bio?'<p class="profile-bio">'+esc(p.bio)+'</p>':'')+socialRow+(aff?'<div class="profile-badges">'+b('duel/'+p.id,icon('sparkles')+aff.pct+'% d’affinité · '+aff.shared+' en commun','affinity-pill','Lancer le duel de goûts')+'</div>':'')+'</div><div class="profile-actions">'+actions+'</div></div>'+
 goalBar+
 '<div class="profile-kpis"><div><b>'+numberFR(allIds.length)+'</b><span>Vues</span></div><div><b>'+numberFR(uniqueCreators)+'</b><span>Créateurs</span></div><div><b>'+formatHours(totalMins)+'</b><span>Regardé</span></div><div><b>'+(avg?'★ '+avg.toFixed(1):numberFR(p.lists.length))+'</b><span>'+(avg?'Moyenne':'Liste'+(p.lists.length>1?'s':''))+'</span></div></div></div>'+
 '<div class="profile-tabs">'+tabs.map(([k,l,n])=>b('profile/'+p.id+'/'+k,esc(l)+(n?'<small>'+n+'</small>':''),k===tab?'ptab active':'ptab')).join('')+'</div>'+
 content+'</section>'
}

const credit='<footer><div>Répertoires utilisés pour identifier les chaînes · <a href="https://stephanedebove.net/annuaire" target="_blank" rel="noopener">Stéphane Debove</a> · <a href="https://www.data.gouv.fr/datasets/medias-francophones-sur-youtube" target="_blank" rel="noopener">Médias francophones sur YouTube, Olivier Duprez</a> (sélection du 22 décembre 2026, CC BY-SA) · <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>.</div><div class="legal-links">'+b('legal/mentions','Mentions légales')+b('legal/privacy','Confidentialité')+b('legal/cgu','CGU')+b('quickrate','Notation rapide')+b('plusinfo','Revuu+')+'</div></footer>'
function myNotifications(){
 if(isGuest()||!me?.id)return []
 const items=[]
 const myLogKeys=new Map(me.logs.map(l=>[l.key,l]))
 const myListKeys=new Map(me.lists.map(l=>[l.key,l]))
 for(const p of people){
  if(p===me)continue
  if(p.follow.includes(me.id))items.push({time:0,kind:'follow',user:p,text:'s’est abonné à ton profil',act:'profile/'+p.id})
  for(const c of p.comments){
   const lg=myLogKeys.get(c.id),ls=myListKeys.get(c.id)
   if(lg)items.push({time:c.time||0,kind:'comment',user:p,text:'a commenté ta critique de « '+(V(lg.id)?.title||'une vidéo')+' » : « '+c.value.slice(0,60)+' »',act:'video/'+lg.id})
   else if(ls)items.push({time:c.time||0,kind:'comment',user:p,text:'a commenté ta liste « '+ls.value+' » : « '+c.value.slice(0,60)+' »',act:'list/'+ls.key})
  }
  for(const hk of p.hearts){
   const lg=myLogKeys.get(hk),ls=myListKeys.get(hk)
   if(lg)items.push({time:lg.time||0,kind:'heart',user:p,text:'a aimé ta critique de « '+(V(lg.id)?.title||'une vidéo')+' »',act:'video/'+lg.id})
   else if(ls)items.push({time:ls.time||0,kind:'heart',user:p,text:'a aimé ta liste « '+ls.value+' »',act:'list/'+ls.key})
  }
 }
 return items.sort((a,b)=>b.time-a.time).slice(0,30)
}
function openNotifications(){
 const items=myNotifications()
 try{localStorage.setItem('revuu_notif_seen',String(items.length))}catch{}
 render()
 modal('<h2>Notifications</h2>'+(items.length?'<div class="notif-list">'+items.map(n=>b(n.act,'<div class="avatar">'+avatarContent(n.user)+'</div><div class="notif-txt"><b>'+esc(n.user.name)+'</b> '+esc(n.text)+'</div>','notif-item')).join('')+'</div>':empty('Aucune notification pour le moment. Publie une critique ou une liste pour recevoir des réactions !')))
}
let surpriseState={mode:'prefs',dur:'meal',theme:'',video:null}
async function openSurprise(roll=true){
 const durOpts=[['','Toute durée'],['meal','Pause repas (10–25 min)'],['medium','25–60 min'],['long','Longue soirée (1h+)']]
 const modeBar='<div class="auth-tabs" style="margin:8px 0 12px">'+
  b('surprise-mode/prefs',icon('sparkles')+' Selon mes goûts',surpriseState.mode==='prefs'?'active':'')+
  b('surprise-mode/random',icon('dices')+' Aléatoire complet',surpriseState.mode==='random'?'active':'')+
 '</div>'
 const draw=(v,loading=false)=>{
  const whyBadge=v?._why?'<div class="rater-pill" style="align-self:flex-start;margin-bottom:2px">'+icon('sparkles')+' '+esc(v._why)+'</div>':''
  const body=loading?'<div class="skel-box" style="margin:12px 0"></div>':(v?'<div class="qr-card">'+whyBadge+'<div class="qr-poster">'+img(v,true)+(v.dur?'<small>'+esc(v.dur)+'</small>':'')+'</div><div><div class="muted">'+esc(v.channel)+(v.subscribers?' · '+numberFR(v.subscribers)+' abonnés':'')+'</div><div class="qr-title">'+esc(v.title)+'</div></div><div class="line wrap">'+btn('video/'+v.id,'play','Voir la fiche','primary')+btn('later/'+v.id,me.later.includes(v.id)?'bookmark-check':'bookmark',me.later.includes(v.id)?'Dans À voir':'À voir','glass')+btn('surprise-roll','dices','Une autre !','chip')+'</div></div>':empty('Aucune vidéo trouvée pour ces critères. Essaie une autre durée ou un autre thème !'))
  modal('<h2>Quoi regarder ?</h2>'+modeBar+'<div class="line wrap">'+durOpts.map(([k,l])=>chip('surprise-dur/'+k,l,surpriseState.dur===k)).join('')+'</div><div class="line wrap" style="margin-top:-6px">'+chip('surprise-theme/','Tous thèmes',!surpriseState.theme)+themesList.filter(t=>t.count>0).map(t=>chip('surprise-theme/'+t.id,t.label,surpriseState.theme===t.id)).join('')+'</div>'+body)
 }
 if(!roll&&surpriseState.video)return draw(surpriseState.video)
 draw(null,true)
 try{
  const r=await fetch('/api/surprise?'+new URLSearchParams({mode:surpriseState.mode,dur:surpriseState.dur,theme:surpriseState.theme}))
  if(!r.ok){surpriseState.video=null;return draw(null)}
  const v=await r.json()
  addIndex(v);surpriseState.video=v
  draw(v)
 }catch{draw(null)}
}
function render(){
 const request=++requestNumber
 let route=decodeURIComponent(location.hash.slice(1)),[page,id,tab,extra,extra2]=route.split('/')
 if(page==='channel')id=route.slice(8)
 document.body.classList.toggle('rewind-mode',page==='rewind')
 if(page==='rewind'&&window.RevuuRewind){
  clearInterval(heroTimer)
  renderRewindRoute(id,tab||'month',Number(extra||0),extra2==='preview')
  return
 }
 const notifs=myNotifications()
 const seenNotifs=Number(localStorage.getItem('revuu_notif_seen')||0)
 const hasUnread=!isGuest()&&notifs.length>seenNotifs
 $('header').innerHTML='<div class="bar">'+b('home','rev<i>uu</i>','logo')+'<nav>'+[['explore','Explorer','compass'],['lists','Listes','list'],['feed','Activité','activity']].map(([k,l,ic])=>b(k,icon(ic)+esc(l),page===k?'selected':'')).join('')+'</nav><form id="search" autocomplete="off">'+icon('search')+'<input placeholder="Rechercher…" name="query" value="'+esc(q)+'"><div id="quick-search" class="quick-search"></div></form>'+btn('pick','plus','Journaliser','primary add')+(!isGuest()?btn('notifs','bell','','square notif-btn'+(hasUnread?' has-unread':''),'Notifications'):'')+(authInfo.enabled&&!authInfo.email?btn('auth/login','log-in','Connexion','chip'):'')+(!isGuest()?avatar(me):'')+'</div>'
 const mnav=$('#mnav')
 if(mnav)mnav.innerHTML=
  b('home',icon('home')+'<span>Accueil</span>',!page||page==='home'?'selected':'')+
  b('explore',icon('compass')+'<span>Explorer</span>',page==='explore'||page==='channel'?'selected':'')+
  b('pick',icon('plus'),'mnav-add','Journaliser')+
  b('lists',icon('list')+'<span>Listes</span>',page==='lists'||page==='list'?'selected':'')+
  b('feed',icon('activity')+'<span>Activité</span>',page==='feed'?'selected':'')
 bindQuickSearch()
 clearInterval(heroTimer)
 if(page==='explore'||page==='channel'){
 const cacheKey=(page==='channel'?id:'')+'|'+new URLSearchParams({channel:page==='channel'?id:'',q,filter,theme:page==='channel'?'':theme,sort,page:limit/24-1}).toString()
 if(!exploreCache.has(cacheKey))main.innerHTML=skeletonGrid(10)
 explore(page==='channel'?id:'',request).catch(()=>{if(request===requestNumber)main.innerHTML=empty('Recherche indisponible. Actualise la page.')})
 }
 else if(page==='profile'){
  const target=id?P(id):(isGuest()?null:me)
  main.innerHTML=target?profile(target,tab):'<section class="onboard-bar"><div><b>Connexion requise</b><span>Connecte-toi ou crée un compte gratuit pour accéder à ton profil, ton journal et tes statistiques.</span></div><div class="line">'+btn('auth/login','log-in','Se connecter','glass')+btn('auth/signup','user-plus','Créer un compte','primary')+'</div></section>'
 }
 else if(page==='lists'){
  const allLists=flat('lists')
  const heartsOf=k=>people.filter(p=>p.hearts.includes(k)).length
  if(listSort==='top')allLists.sort((a,b)=>heartsOf(b.key)-heartsOf(a.key)||b.time-a.time)
  main.innerHTML=title('Listes','<div class="line">'+chip('listsort/recent','Récentes',listSort==='recent')+chip('listsort/top','Populaires',listSort==='top')+btn('create','plus','Créer une liste','primary')+'</div>')+lists(allLists)+'</section>'
 }
 else if(page==='list'){
 let l=flat('lists').find(x=>x.key===id)
 main.innerHTML=l?title(l.value,'<div class="line">'+btn('share/list/'+id,'share-2','','square','Partager cette liste')+(l.user===me?btn('remove/lists/'+id,'trash-2','Supprimer'):'')+'</div>')+person(l.user)+social(l)+from(l.ids).map((v,i)=>'<div class="line review">'+(i+1)+'. '+b('video/'+v.id,esc(v.title))+(l.user===me?(i?btn('up/'+v.id+'/'+id,'arrow-up','','','Monter'):'')+btn('item/'+v.id+'/'+id,'x','','','Retirer'):'')+'</div>').join('')+btn('explore','search','Explorer les vidéos','glass')+'</section>':empty('Liste introuvable.')
 }else if(page==='feed'){
  const heartsOf=k=>people.filter(p=>p.hearts.includes(k)).length
  const topMembers=[...people].filter(p=>p.id).sort((a,b)=>b.logs.length-a.logs.length||b.seen.length-a.seen.length).slice(0,6)
  const memberCards=topMembers.length?'<div class="top-members">'+topMembers.map(p=>'<div class="member-card">'+b('profile/'+p.id,'<div class="avatar">'+avatarContent(p)+'</div><div class="mc-info"><b>'+esc(p.name)+plusTag(p)+'</b><span>'+p.logs.length+' entrées · '+p.seen.length+' vues</span></div>','mc-link')+(p!==me?btn('follow/'+p.id,me.follow.includes(p.id)?'check':'user-plus',me.follow.includes(p.id)?'Suivi':'Suivre','chip'):'')+'</div>').join('')+'</div>':''
  let feedLogs=flat('logs').filter(l=>id!=='follow'||me.follow.includes(l.user.id)||me.channels.includes(V(l.id)?.channel))
  if(id==='top')feedLogs.sort((a,b)=>heartsOf(b.key)-heartsOf(a.key)||b.time-a.time)
  main.innerHTML=title('Activité','<div class="line">'+chip('feed','Récentes',!id)+chip('feed/top','Populaires',id==='top')+chip('feed/follow','Abonnements',id==='follow')+'</div>')+(topMembers.length?'<h3 style="margin:0 0 12px;font-size:15px;color:var(--muted)">Membres actifs</h3>'+memberCards:'')+reviews(feedLogs)+'</section>'
 }
 else if(page==='video'&&id){
  renderVideoPage(id,request)
 }
 else{
  main.innerHTML=home()
  startHeroAuto()
 }
 main.insertAdjacentHTML('beforeend',credit)
 const vfSlider=$('#vf-slider')
 if(vfSlider){
  vfSlider.oninput=()=>{
   const r=Number(vfSlider.value)
   paintSvgStars($('#vf-stars'),r)
   if($('#vf-val'))$('#vf-val').textContent='★ '+r+'/5'+(STAR_WORDS[r]?' · '+STAR_WORDS[r]:'')
   const goBtn=$('#vf-go')
   if(goBtn){goBtn.dataset.act='fastrate/'+v.id+'/'+r;goBtn.textContent='Valider ★ '+r+'/5'}
  }
 }
 icons()
}
function modal(html){
 dlg.innerHTML=btn('close','x','','close','Fermer')+html
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0;icons()
}
let heroTimer
function startHeroAuto(){
 clearInterval(heroTimer)
 heroTimer=setInterval(()=>{
  if(dlg.open||document.hidden||$('.hero:hover'))return
  hero=(hero+1)%features.length
  const el=$('.hero')
  if(!el)return
  const active=features.map(V).filter(Boolean)
  if(active.length<2)return
  const v=active[hero%active.length]
  el.outerHTML='<div class="hero">'+img(v,true)+'<div class="copy"><label>'+icon('sparkles')+' À LA UNE</label><h1>'+esc(v.title.split(' (ok')[0])+'</h1><div class="line">'+channel(v)+' · '+icon('clock-3')+v.dur+'</div><div class="line">'+btn('video/'+v.id,'play','Voir la fiche','primary')+btn('log/'+v.id,'star','Noter','glass')+later(v)+'</div></div><div class="slider">'+active.map((hv,i)=>b('slide/'+i,'<img src="https://i.ytimg.com/vi/'+esc(hv.id)+'/mqdefault.jpg" alt="">',hero%active.length===i?'dot current':'dot','Sélection '+(i+1)+' : '+hv.title)).join('')+'</div></div>'
  icons()
 },7000)
}
function drawVideoPage(v,related=[]){
 const avg=average(v.id)
 const heartsOf=k=>people.filter(p=>p.hearts.includes(k)).length
 const vidLogs=flat('logs').filter(l=>l.id===v.id).sort((a,b)=>heartsOf(b.key)-heartsOf(a.key)||b.time-a.time)
 const ratings=people.map(p=>p.logs.find(l=>l.id===v.id&&l.rating)?.rating).filter(Boolean)
 const dist=Array.from({length:10},(_,i)=>ratings.filter(r=>r===(i+1)/2).length)
 const maxD=Math.max(1,...dist)
 const myLog=me.logs.find(l=>l.id===v.id)
 const myRate=myLog?.rating||0
 const vfInit=myRate||2.5
 const quickStars='<div class="fast-rate"><span class="muted" style="font-size:12px">Note rapide</span>'+
  '<div class="fast-stars rate-desktop">'+Array.from({length:10},(_,i)=>{const r=(i+1)/2;return b('fastrate/'+v.id+'/'+r,'<span>★</span>',myRate>=r?'lime':'','Noter '+r+'/5')}).join('')+'</div>'+
  '<div class="rate-mobile m-rate-box" data-vid="'+esc(v.id)+'"><div class="m-stars-row"><div class="m-stars-disp" id="vf-stars">'+svgStarsRow(vfInit)+'</div><strong class="m-rate-val" id="vf-val">★ '+vfInit+'/5'+(STAR_WORDS[vfInit]?' · '+STAR_WORDS[vfInit]:'')+'</strong></div><input type="range" class="m-slider" id="vf-slider" min="0.5" max="5" step="0.5" value="'+vfInit+'" aria-label="Note de 0.5 à 5"><button type="button" class="glass full m-rate-go" id="vf-go" data-act="fastrate/'+v.id+'/'+vfInit+'">'+(myRate?'Mettre ★ '+vfInit+'/5':'Valider ★ '+vfInit+'/5')+'</button></div>'+
 '</div>'
 const logCta=myLog?btn('log/'+v.id+'/'+myLog.key,'pencil','Modifier ma note'+(myLog.rating?' (★ '+myLog.rating+')':''),'primary full')+btn('log/'+v.id,'plus','+ Nouveau visionnage','chip full'):btn('log/'+v.id,'star','Noter / écrire une critique','primary full')
 main.innerHTML='<section class="video-page"><div class="video-backdrop">'+img(v,true)+'</div><div class="video-layout"><div class="video-main">'+
 '<div class="poster">'+img(v,true)+'<a href="https://youtu.be/'+v.id+'" target="_blank" rel="noopener">'+icon('play')+' Regarder sur YouTube</a></div>'+
 '<h1>'+esc(v.title)+'</h1>'+
 '<div class="video-meta-bar">'+channel(v)+(v.dur?'<span>· '+esc(v.dur)+'</span>':'')+(v.subscribers?'<span>· '+numberFR(v.subscribers)+' abonnés</span>':'')+'</div>'+
 '<h3>Journal et critiques ('+vidLogs.length+')</h3>'+reviews(vidLogs)+
 '<div id="related-vids">'+(related.length?'<h3 class="related-title">Autres vidéos de '+esc(v.channel)+'</h3><div class="related-grid">'+related.map(x=>b('video/'+x.id,img(x)+'<div><b>'+esc(x.title)+'</b><small>'+esc(x.dur)+'</small></div>','related-item')).join('')+'</div>':'')+'</div>'+
 '</div><div class="video-panel">'+
 '<div class="panel-rating"><div><strong>'+(avg?'★ '+avg.toFixed(2):'—')+'</strong><span>'+(avg?'/ 5':'Pas encore notée')+'</span></div><span>'+ratings.length+' note'+(ratings.length>1?'s':'')+'</span></div>'+
 (ratings.length?'<div class="mini-hist">'+dist.map((n,i)=>'<i title="★ '+((i+1)/2)+' : '+n+'" style="height:'+Math.max(6,Math.round(n*100/maxD))+'%"></i>').join('')+'</div>':'')+
 quickStars+logCta+
 '<div class="panel-grid">'+[['seen','eye','Vu'],['later','bookmark','À voir'],['likes','heart','J’aime'],['fav','pin',me.plus?'Top 8':'Top 4']].map(([k,n,t])=>btn(k+'/'+v.id,n,t,me[k].includes(v.id)?'active':'')).join('')+'</div>'+
 '<div class="line">'+btn('choose/'+v.id,'list-plus','Liste','glass full')+btn('share/video/'+v.id,'share-2','','square','Partager cette vidéo')+'</div>'+
 (!isGuest()?((!authInfo.cloud||me.plus)?'<form id="privnote" class="priv-note-box"><input type="hidden" name="video" value="'+v.id+'"><label>'+icon('lock')+' Note privée (timestamps, mémo…)</label><textarea name="value" maxlength="500" placeholder="Visible uniquement par toi…">'+esc(me.notes?.[v.id]||'')+'</textarea><button type="submit" class="chip full">Enregistrer la note</button></form>':btn('plusinfo','lock','Ajouter une note privée · Revuu+','chip full')):'')+
 '</div></div></section>'+credit
 icons()
}
async function renderVideoPage(id,reqId){
 const cached=V(id)
 if(cached)drawVideoPage(cached)
 else main.innerHTML=skeletonGrid(4)
 try{
  const r=await fetch('/api/video/'+encodeURIComponent(id))
  if(reqId!==requestNumber)return
  if(!r.ok){if(!cached)main.innerHTML=empty('Vidéo introuvable.')+credit;return}
  const d=await r.json()
  addIndex(d.video);d.related?.forEach(addIndex)
  if(!cached)drawVideoPage(d.video,d.related||[])
  else if(d.related?.length){
   const box=$('#related-vids')
   if(box)box.innerHTML='<h3 class="related-title">Autres vidéos de '+esc(d.video.channel)+'</h3><div class="related-grid">'+d.related.map(x=>b('video/'+x.id,img(x)+'<div><b>'+esc(x.title)+'</b><small>'+esc(x.dur)+'</small></div>','related-item')).join('')+'</div>'
  }
 }catch{if(!cached&&reqId===requestNumber)main.innerHTML=empty('Vidéo indisponible.')+credit}
}
function video(v){go('video/'+v.id)}
function form(name,label,html,action='Enregistrer'){
 modal('<form id="'+name+'"><h2>'+esc(label)+'</h2>'+html+'<button type="submit" class="primary">'+action+'</button></form>')
}
const STAR_WORDS={0.5:'À oublier',1:'Très faible',1.5:'Faible',2:'Moyen',2.5:'Sympa',3:'Pas mal',3.5:'Bon',4:'Très bon',4.5:'Incroyable',5:'Chef-d’œuvre'}
function svgStarsRow(val){
 return Array.from({length:5},(_,i)=>{
  const n=i+1,cls=val>=n?' is-full':(val>=n-0.5?' is-half':'')
  return '<div class="qr-star sm'+cls+'" data-idx="'+n+'"><span class="qr-s-bg">'+qrStarSvg()+'</span><span class="qr-s-fg">'+qrStarSvg()+'</span></div>'
 }).join('')
}
function paintSvgStars(el,val){
 if(!el)return
 el.querySelectorAll('.qr-star').forEach(s=>{
  const idx=Number(s.dataset.idx)
  s.classList.toggle('is-full',val>=idx)
  s.classList.toggle('is-half',val>=idx-0.5&&val<idx)
 })
}
function rate(){
 const box=$('#stars')
 if(!box)return
 box.innerHTML='<div class="rate-desktop">'+Array.from({length:10},(_,i)=>b('rate/'+(i+1)/2,'<span>★</span>',stars>=(i+1)/2?'lime':'',((i+1)/2)+'/5')).join('')+' '+(stars||'–')+'/5'+(STAR_WORDS[stars]?'<span class="star-word">'+STAR_WORDS[stars]+'</span>':'')+'</div>'+
  '<div class="rate-mobile m-rate-box"><div class="m-stars-row"><div class="m-stars-disp" id="log-m-stars">'+svgStarsRow(stars)+'</div><strong class="m-rate-val" id="log-m-val">'+(stars?'★ '+stars+'/5'+(STAR_WORDS[stars]?' · '+STAR_WORDS[stars]:''):'Non notée')+'</strong></div><input type="range" class="m-slider" id="log-m-slider" min="0.5" max="5" step="0.5" value="'+(stars||2.5)+'" aria-label="Note de 0.5 à 5">'+(stars?b('rate/'+stars,'Retirer la note','chip'):'')+'</div>'
 const sl=$('#log-m-slider')
 if(sl)sl.oninput=()=>{
  stars=Number(sl.value)
  paintSvgStars($('#log-m-stars'),stars)
  if($('#log-m-val'))$('#log-m-val').textContent='★ '+stars+'/5'+(STAR_WORDS[stars]?' · '+STAR_WORDS[stars]:'')
 }
}
function log(v,key){
 const l=me.logs.find(l=>l.key===key)
 stars=l?.rating||0
 form('log',v.title,'<p>'+esc(v.channel)+' · '+esc(v.dur)+'</p>'+'<input type="hidden" name="video" value="'+v.id+'"><input type="hidden" name="key" value="'+(key||'')+'"><div id="stars"></div><label>Date de visionnage<input type="date" name="date" required max="'+today()+'" value="'+(l?.date||today())+'"></label><textarea name="value" maxlength="4000" placeholder="Ta critique (facultative)">'+esc(l?.value)+'</textarea><label><input name="spoiler" type="checkbox" '+(l?.spoiler?'checked':'')+'> Contient des spoilers</label><input name="tags" placeholder="Tags, séparés par des virgules" value="'+esc(l?.tags)+'">')
 rate()
}
function notify(s){clearTimeout(timer);let el=$('aside');(dlg.open?dlg:document.body).append(el||document.createElement('aside'));$('aside').textContent=s;timer=setTimeout(()=>{$('aside')?.remove()},3000)}
const post=async(path,data)=>{let r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(r.status===401){act('auth/login');throw Error('Connexion requise')}if(!r.ok){const err=await r.json().catch(()=>null);throw Error(err?.error||'Échec de la requête')}return r.json()}
async function save(){
 people=await post('save',me);me=P(me.id);render()
}
function go(path){
 dlg.close();limit=24;sort=''
 if(path!=='explore'){q='';theme=''}
 filter=''
 if(path==='explore/long'){filter='long';path='explore'}
 location.hash=encodeURIComponent(path).replaceAll('%2F','/')
 render();scrollTo(0,0)
}
async function openModeration(){
 const list=await (await fetch('/api/proposals')).json()
 pendingProposals=list.filter(x=>x.state==='pending').length
 const labels={pending:'En attente',approved:'Approuvée',rejected:'Refusée'}
 const body=list.length?list.map(x=>'<div class="proposal-row"><div><a href="https://www.youtube.com/@'+esc(x.handle)+'" target="_blank" rel="noopener">@'+esc(x.handle)+'</a><span class="state-pill '+esc(x.state)+'">'+esc(labels[x.state]||x.state)+'</span></div><div class="line">'+
 (x.state!=='approved'?btn('review/approved/'+x.handle,'check','Approuver','chip'):'')+
 (x.state!=='rejected'?btn('review/rejected/'+x.handle,'x','Refuser','chip'):'')+
 '</div></div>').join(''):empty('Aucune suggestion de chaîne pour le moment.')
 modal('<h2>Modération des suggestions</h2><p>Examine les chaînes proposées avant leur intégration au catalogue.</p><div class="proposal-list">'+body+'</div>')
}
function toggle(a,x){if(a.includes(x))a.splice(a.indexOf(x),1);else a.unshift(x)}
function choose(id){modal('<h2>Ajouter à une liste</h2>'+me.lists.map(l=>btn('item/'+id+'/'+l.key,l.ids.includes(id)?'check':'plus',l.value,'chip')).join('')+btn('create/'+id,'plus','Nouvelle liste','primary'))}
async function act(path){
 let [op,id,key]=path.split('/'),v=V(id)
 if(op==='channels')id=path.slice(9)
 if(op==='turn'){offsets[id]++;return render()}
 if(op==='explain')return modal('<h2>Comment les chaînes sont choisies</h2><p>Le classement compte les vidéos journalisées sur Revuu ces 30 derniers jours. Revoir la même vidéo plusieurs fois ne compte qu’une fois par membre.</p><p>Une chaîne entre au classement dès que trois membres différents ont enregistré au moins une de ses vidéos. Sa vidéo la plus journalisée la représente.</p><p>En attendant, Découverte présente une sélection quotidienne de chaînes indépendantes. La flèche permet de découvrir les suivantes.</p><p>Les seuils utilisent les derniers relevés disponibles. Les compteurs peuvent être arrondis ou avoir évolué. Les chaînes sans relevé restent dans Explorer.</p>')
 if(op==='close')return dlg.close()
 if(op==='video'&&id)return go('video/'+id)
 if(op==='listsort'){listSort=id||'recent';return render()}
 if(op==='share'){
  const target=path.slice(6)
  let url=location.origin+'/#'+encodeURIComponent(target).replaceAll('%2F','/')
  if(target.startsWith('video/'))url=location.origin+'/v/'+encodeURIComponent(target.slice(6))
  else if(target.startsWith('profile/'))url=location.origin+'/u/'+encodeURIComponent(target.slice(8))
  if(navigator.share){navigator.share({title:'Revuu',url}).catch(()=>{})}
  else{navigator.clipboard?.writeText(url).catch(()=>{});notify('Lien copié !')}
  return
 }
 if(op==='notifs')return openNotifications()
 if(op==='surprise'||op==='surprise-roll')return openSurprise(true)
 if(op==='surprise-mode'){surpriseState.mode=id==='random'?'random':'prefs';return openSurprise(true)}
 if(op==='surprise-dur'){surpriseState.dur=id||'';return openSurprise(true)}
 if(op==='surprise-theme'){surpriseState.theme=id||'';return openSurprise(true)}
 if(op==='share-top4')return downloadTop4PNG(id)
 if(op==='share-review')return downloadReviewPNG(id)
 if(op==='fastrate'){
  if(requireAuth('Connecte-toi pour noter cette vidéo.'))return
  const r=Number(key)
  let prev=me.logs.find(l=>l.id===id)
  if(prev)prev.rating=r
  else me.logs=[{key:uid(),time:Date.now(),id,date:today(),value:'',tags:'',rating:r,spoiler:false},...me.logs]
  if(!me.seen.includes(id))me.seen.unshift(id)
  me.later=me.later.filter(x=>x!==id)
  await save()
  return notify('Notée ★ '+r+'/5'+(STAR_WORDS[r]?' · '+STAR_WORDS[r]:''))
 }
 if(op==='log'){if(requireAuth('Connecte-toi pour noter ou écrire une critique.'))return;return log(v,key)}
 if(op==='rate'){stars=stars===+id?0:+id;return rate()}
 if(op==='slide'){hero=+id;return render()}
 if(op==='order'){sort=sort==='old'?'':'old';limit=24;return render()}
 if(op==='filter'){filter=id;limit=24;return render()}
 if(op==='theme'){theme=id;q='';filter='';limit=24;dlg.close();location.hash='explore';return render()}
 if(op==='settheme'){theme=id;limit=24;return render()}
 if(op==='moderation')return openModeration()
 if(op==='auth'){
  const isSignup=id==='signup',isReset=id==='reset'
  if(isReset)return modal('<h2>Mot de passe oublié</h2><p>Entre ton adresse email pour recevoir un lien de réinitialisation.</p><form id="resetform"><input name="email" type="email" required placeholder="Ton email"><button type="submit" class="primary full">Envoyer le lien</button></form><p class="auth-foot">'+b('auth/login','Retour à la connexion','link')+'</p>')
  const gIcon='<svg class="g-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.1Z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.27 6.61l4.01 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"/></svg>'
  const gBtn=authInfo.google?'<a class="google-btn" href="/api/auth/google">'+gIcon+'<span>Continuer avec Google</span></a><div class="auth-sep"><span>ou par email</span></div>':''
  return modal('<div class="auth-box"><h2>'+(isSignup?'Rejoindre Revuu':'Content de te revoir')+'</h2><div class="auth-tabs">'+b('auth/login','Se connecter',!isSignup?'active':'')+b('auth/signup','Créer un compte',isSignup?'active':'')+'</div>'+gBtn+'<form id="authform"><input type="hidden" name="mode" value="'+(isSignup?'signup':'login')+'">'+(isSignup?'<input name="name" required maxlength="30" placeholder="Ton pseudo">':'')+'<input name="email" type="email" required placeholder="Adresse email"><input name="password" type="password" required minlength="6" placeholder="Mot de passe (6 car. min)">'+(!isSignup?'<div class="auth-forgot">'+b('auth/reset','Mot de passe oublié ?','muted')+'</div>':'')+'<button type="submit" class="primary full">'+(isSignup?'Créer mon compte':'Se connecter')+'</button></form></div>')
 }
 if(op==='stripe-checkout'){
  if(requireAuth('Connecte-toi pour passer à Revuu+.'))return
  const r=await post('stripe/checkout',{plan:id==='year'?'year':'month'})
  if(r.url)location.href=r.url
  return
 }
 if(op==='stripe-portal'){
  if(requireAuth())return
  const r=await post('stripe/portal',{})
  if(r.url)location.href=r.url
  return
 }
 if(op==='legal'){
  const pages={
   mentions:'<h2>Mentions légales</h2><p><strong>Revuu</strong> est un projet indépendant non commercial en phase de bêta, dédié au journal et à la critique de vidéos YouTube francophones.</p><p>Revuu n’héberge aucune vidéo : tous les liens renvoient directement vers YouTube. Les métadonnées de chaînes proviennent de répertoires ouverts (Stéphane Debove, data.gouv.fr CC BY-SA, Wikidata CC0).</p>',
   privacy:'<h2>Confidentialité</h2><p>Revuu n’affiche <strong>aucune publicité</strong> et ne revend aucune donnée personnelle.</p><p>Lors de la création d’un compte, seul ton email (pour la connexion) et ton activité Revuu (profil, notes, critiques, listes) sont enregistrés sur Supabase (hébergement Europe, Irlande). Tu peux exporter ton journal en JSON à tout moment depuis ton profil.</p>',
   cgu:'<h2>Conditions d’utilisation (Bêta)</h2><p>En publiant des critiques ou commentaires sur Revuu, tu t’engages à rester respectueux envers les créateurs et les autres membres (pas d’insultes, de harcèlement ni de spam).</p><p>Tout contenu abusif peut être signalé via l’icône drapeau et supprimé par la modération.</p>'
  }
  return modal(pages[id]||pages.mentions)
 }
 if(op==='report'){
  if(requireAuth('Connecte-toi pour signaler un contenu.'))return
  const isProf=id==='profile'
  const motifs=isProf
   ?['Photo de profil choquante ou inappropriée','Pseudo ou bio offensante / haineuse','Commentaire ou message offensant','Harcèlement ou intimidation','Usurpation d’identité','Spam ou faux compte']
   :['Commentaire offensant','Message insultant, haineux ou harcèlement','Spoiler non masqué','Spam ou publicité','Contenu choquant ou hors-sujet','Fausse information ou usurpation']
  return form('report',isProf?'Signaler ce profil':'Signaler ce contenu',
   '<input type="hidden" name="type" value="'+esc(id)+'"><input type="hidden" name="key" value="'+esc(key)+'">'+
   '<p style="margin:0 0 12px">Sélectionne un ou plusieurs motifs :</p>'+
   '<div class="report-list">'+motifs.map(m=>'<label class="report-opt"><input type="checkbox" name="motifs" value="'+esc(m)+'"><span>'+esc(m)+'</span></label>').join('')+'</div>'+
   '<input name="details" maxlength="240" placeholder="Précision (facultatif)">',
   'Envoyer le signalement')
 }
 if(op==='quickrate'){if(requireAuth('Connecte-toi pour utiliser la notation rapide.'))return;return openQuickRate(true)}
 if(op==='qrate'){if(requireAuth())return;return handleQuickRate(id,key)}
 if(op==='logout'){
  await post('auth/logout',{})
  await init()
  return notify('Déconnecté.')
 }
 if(op==='plusinfo'){
  const showYearly=!authInfo.stripe||authInfo.stripeYearly
  const yearlyBtn=authInfo.stripe
   ?btn('stripe-checkout/year','sparkles','Choisir l’annuel','primary full')
   :(!authInfo.cloud?btn('toggleplus','crown',me.plus?'Désactiver Revuu+ (test)':'Tester Revuu+ (local)','primary full'):'')
  const monthlyBtn=authInfo.stripe
   ?btn('stripe-checkout/month','crown','Choisir le mensuel','glass full')
   :''
  const prevVid=me.banner||me.fav[0]||me.seen[0]||vids[0]?.id||''
  const livePrev='<div class="plus-live-prev">'+(prevVid?'<img class="plp-bg" src="https://i.ytimg.com/vi/'+esc(prevVid)+'/hqdefault.jpg" alt="">':'')+'<div class="plp-in"><div class="avatar plus-ring">'+avatarContent(me)+'</div><div class="plp-meta"><div class="plp-name"><b>'+esc(me.name)+'</b><span class="plus-tag">REVUU+</span></div><p class="plp-sub">Ton profil avec anneau prestige, bannière & ambiance</p></div></div></div>'
  const plans=me.plus&&authInfo.stripe
   ?btn('stripe-portal','credit-card','Gérer mon abonnement','glass full')
   :'<div class="plus-plans'+(showYearly?'':' single')+'">'+
    (showYearly?'<div class="plan-card featured"><div class="plan-top"><span class="plan-badge">'+icon('sparkles')+' 4 mois offerts</span><span class="plan-save">-37 %</span></div><div class="plan-head"><strong>Annuel</strong></div><div class="plan-price"><b>1,25 €</b><span>/mois</span></div><div class="plan-sub"><s>23,88 €</s> <strong>14,99 €/an</strong> · économise 8,89 €/an</div>'+yearlyBtn+'</div>':'')+
    '<div class="plan-card"><div class="plan-top"><span class="plan-tag-muted">Flexible</span></div><div class="plan-head"><strong>Mensuel</strong></div><div class="plan-price"><b>1,99 €</b><span>/mois</span></div><div class="plan-sub">Facturé chaque mois · sans engagement</div>'+(monthlyBtn||(!authInfo.cloud?btn('toggleplus','crown',me.plus?'Désactiver (test)':'Tester en local','glass full'):''))+'</div>'+
   '</div><p class="plan-foot">Résiliable en 1 clic · Sans publicité'+(authInfo.stripe?' · Paiement sécurisé Stripe':'')+'</p>'
  const perks=[
   ['sparkles','Rewind & Archives','Récaps mensuels et annuels illimités toute l’année, exportables en PNG.'],
   ['palette','Ambiances & Bannière','Cinéma 35mm, Obsidienne & Or, Néon, couleur signature et bannière vidéo.'],
   ['swords','Duel de goûts complet','Compare tes coups de cœur et tes plus gros désaccords avec tes amis.'],
   ['pin','Top 8 & Export PNG','8 favoris, critique épinglée et cartes PNG stylisées à tes couleurs.'],
   ['target','Objectif & Calendrier 365j','Jauge d’objectif annuel, heatmap 365 jours et notes privées par vidéo.'],
   ['crown','Photo perso & Badge','Importe ta propre photo, anneau animé et badge Fondateur Revuu+.']
  ]
  return modal('<div class="plus-modal"><span class="plus-pill">'+icon('crown')+' Revuu+</span><h2 style="margin:10px 0 6px">Soutiens un projet 100 % indépendant</h2><p class="muted" style="margin:0 0 12px">Revuu reste gratuit et sans pub pour tout le monde. Passe à Revuu+ pour personnaliser ton profil et tout débloquer :</p>'+livePrev+plans+'<div class="plus-perks">'+perks.map(([ic,t,d])=>'<div class="perk-card">'+icon(ic)+'<div><b>'+t+'</b><span>'+d+'</span></div></div>').join('')+'</div></div>')
 }
 if(op==='export'){
  if(requireAuth())return
  const blob=new Blob([JSON.stringify(me,null,2)],{type:'application/json'})
  const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(blob),download:'revuu-journal-'+today()+'.json'})
  a.click();URL.revokeObjectURL(a.href)
  return notify('Journal exporté en JSON.')
 }
 if(op==='toggleplus'){
  if(requireAuth())return
  me.plus=!me.plus
  await save()
  return notify(me.plus?'Aperçu Revuu+ activé sur ton profil !':'Aperçu Revuu+ désactivé.')
 }
 if(op==='rewind'){
  const parts=path.split('/')
  if(dlg.open)dlg.close()
  return go('rewind/'+(parts[1]||me.id)+'/'+(parts[2]||'month')+'/'+(parts[3]||0)+(parts[4]?'/'+parts[4]:''))
 }
 if(op==='rewind-next'){if(rewindState.slide<rewindState.slides.length-1){rewindState.slide++;drawRewindStage()}return}
 if(op==='rewind-prev'){if(rewindState.slide>0){rewindState.slide--;drawRewindStage()}return}
 if(op==='rewind-goto'){rewindState.slide=Number(id||0);drawRewindStage();return}
 if(op==='rewind-replay'){rewindState.slide=0;drawRewindStage();return}
 if(op==='rewind-switch'){
  const newMode=id==='year'?'year':'month'
  return go('rewind/'+(rewindState.uid||me.id)+'/'+newMode+'/0'+(rewindState.preview?'/preview':''))
 }
 if(op==='rewind-shift'){
  const nextShift=Math.min(0,(rewindState.shift||0)+Number(id||0))
  return go('rewind/'+(rewindState.uid||me.id)+'/'+(rewindState.mode||'month')+'/'+nextShift+(rewindState.preview?'/preview':''))
 }
 if(op==='duel'){return openTasteDuel(P(id))}
 if(op==='pinlog'){
  if(requireAuth())return
  if(authInfo.cloud&&!me.plus)return act('plusinfo')
  me.pinnedLog=me.pinnedLog===id?'':id
  await save()
  return notify(me.pinnedLog?'Critique épinglée sur ton profil !':'Critique désépinglée.')
 }
 if(op==='rewind-preview'){
  return go('rewind/'+(rewindState.uid||me.id)+'/'+(rewindState.mode||'month')+'/0/preview')
 }
 if(op==='rewind-close'){
  return go('profile/'+(rewindState.uid||me.id))
 }
 if(op==='rewind-png')return window.RevuuRewind&&RevuuRewind.downloadPNG(rewindState.data,rewindHelpers())
 if(op==='rewind-copy'&&rewindState.data){
  const r=rewindState.data
  const txt='Mon Rewind Revuu '+(r.isYear?'Annuel ':'')+'('+r.label+') : '+r.count+' vidéo'+(r.count>1?'s':'')+' ('+formatHours(r.totalMins)+') · Archétype : '+r.archetype.name+(r.topCreator?' · Créateur #1 : '+r.topCreator.name:'')+(r.topTheme?' · Thème : '+r.topTheme.label:'')+(r.favEntry?' · Coup de cœur : « '+r.favEntry.v.title+' »':'')
  await navigator.clipboard?.writeText(txt).catch(()=>{})
  return notify('Résumé Rewind copié !')
 }
 if(op==='review'){
  await post('proposals/review',{state:id,handle:key})
  await openModeration()
  return render()
 }
 if(op==='more'||op==='prev'){limit=Math.max(24,limit+(op==='more'?24:-24));scrollTo(0,0);return render()}
 if(op==='choose'){if(requireAuth('Connecte-toi pour ajouter des vidéos à une liste.'))return;return choose(id)}
 if(op==='propose'){if(requireAuth('Connecte-toi pour suggérer une chaîne.'))return;return form('propose','Suggérer une chaîne','<p>Indique son identifiant YouTube. La suggestion sera examinée avant toute inclusion au catalogue.</p><input name="value" maxlength="41" placeholder="@nomdelachaine" required>','Proposer')}
 if(op==='pick'){if(requireAuth('Connecte-toi pour journaliser une vidéo.'))return;return picker()}
 if(op==='pickpage')return suggest(Number(id))
 if(op==='reply'){if(requireAuth('Connecte-toi pour commenter.'))return;return form('reply','Commenter','<input type="hidden" name="key" value="'+id+'"><textarea required name="value" placeholder="Ton commentaire"></textarea>','Publier')}
 if(op==='create'){if(requireAuth('Connecte-toi pour créer une liste.'))return;return form('create','Nouvelle liste','<input type="hidden" name="video" value="'+(id||'')+'"><input name="value" required maxlength="80" placeholder="Nom de ta liste">')}
 if(op==='edit'){
  if(requireAuth())return
  const canCustom=!authInfo.cloud||me.plus
  const customCtrl=canCustom?'<label class="glass file-btn">'+icon('camera')+'Photo perso<input type="file" id="avatar-file" accept="image/*" hidden></label>':btn('plusinfo','lock','Photo perso · Revuu+','chip')
  const gallery='<div class="avatar-gallery">'+PRESET_AVATARS.map(([src,lbl])=>b('pick-avatar/'+src,'<img src="'+src+'" alt="'+esc(lbl)+'">','avatar-opt'+(me.avatar===src?' chosen':''),lbl)).join('')+'</div>'
  const accents=[['','Défaut'],['#ffd578','Or'],['#ff5e9c','Rose'],['#38e8ff','Cyan'],['#bdabff','Violet'],['#3ef0a5','Menthe']]
  const moods=[['','Défaut'],['cinema','Cinéma 35mm'],['gold','Obsidienne & Or'],['neon','Néon']]
  const bannerVids=from([...new Set([...me.fav,...me.seen.slice(0,6),...me.logs.slice(0,6).map(l=>l.id)])]).slice(0,6)
  const lockTag=canCustom?'':' <span class="plus-mini-tag">REVUU+ · Aperçu libre</span>'
  const editPreview='<div class="edit-live-prev'+(me.mood?' mood-'+esc(me.mood):'')+'" id="edit-live-prev"'+(me.accent?' style="--p-accent:'+esc(me.accent)+'"':'')+'>'+(me.banner?'<img class="plp-bg" id="edit-banner-img" src="https://i.ytimg.com/vi/'+esc(me.banner)+'/hqdefault.jpg" alt="">':'<img class="plp-bg" id="edit-banner-img" style="display:none" alt="">')+'<div class="plp-in"><div class="profile-avatar'+(me.plus?' plus-ring':'')+'" id="avatar-prev">'+avatarContent(me)+'</div><div class="line wrap">'+customCtrl+btn('clear-avatar','trash-2','Initiale','chip')+'</div></div></div>'
  const plusCustom='<p class="muted" style="margin:10px 0 8px;font-size:12px">Couleur signature :'+lockTag+'</p><div class="accent-picks">'+accents.map(([c,l])=>'<button type="button" class="accent-dot'+((me.accent||'')===c?' chosen':'')+'" data-act="pick-accent/'+c+'" style="--c:'+(c||'#d2fe50')+'" title="'+l+'"></button>').join('')+'</div><input type="hidden" name="accent" id="accent-val" value="'+esc(me.accent||'')+'">'+
   '<p class="muted" style="margin:12px 0 8px;font-size:12px">Ambiance du profil :'+lockTag+'</p><div class="line wrap" style="margin:0 0 4px">'+moods.map(([k,l])=>'<button type="button" class="chip mood-opt'+((me.mood||'')===k?' active':'')+'" data-act="pick-mood/'+k+'">'+l+'</button>').join('')+'</div><input type="hidden" name="mood" id="mood-val" value="'+esc(me.mood||'')+'">'+
   '<p class="muted" style="margin:12px 0 8px;font-size:12px">Bannière de profil (depuis tes vidéos) :'+lockTag+'</p><div class="banner-picks"><button type="button" class="banner-opt'+(!me.banner?' chosen':'')+'" data-act="pick-banner/">Aucune</button>'+bannerVids.map(v=>'<button type="button" class="banner-opt'+(me.banner===v.id?' chosen':'')+'" data-act="pick-banner/'+v.id+'" title="'+esc(v.title)+'"><img src="https://i.ytimg.com/vi/'+esc(v.id)+'/mqdefault.jpg" alt=""></button>').join('')+'</div><input type="hidden" name="banner" id="banner-val" value="'+esc(me.banner||'')+'">'+
   '<label>Objectif annuel '+new Date().getFullYear()+' (nombre de vidéos, 0 = désactivé)'+lockTag+'<input type="number" name="goal" min="0" max="5000" value="'+(me.goal||0)+'"></label>'
  form('edit','Mon profil',editPreview+'<input type="hidden" name="avatar" id="avatar-val" value="'+esc(me.avatar||'')+'"><p class="muted" style="margin:10px 0 8px;font-size:12px">Choisis une mascotte Revuu :</p>'+gallery+plusCustom+'<label>Pseudo<input name="value" required maxlength="30" value="'+esc(me.name)+'"></label><label>Bio<textarea name="bio" maxlength="180" placeholder="Parle un peu de tes goûts YouTube…">'+esc(me.bio)+'</textarea></label>')
  const fileInput=$('#avatar-file')
  if(fileInput)fileInput.onchange=e=>{
   const file=e.target.files?.[0]
   if(!file)return
   const reader=new FileReader()
   reader.onload=()=>{
    const im=new Image()
    im.onload=()=>{
     const s=Math.min(im.width,im.height),cv=document.createElement('canvas')
     cv.width=160;cv.height=160
     cv.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,160,160)
     const url=cv.toDataURL('image/jpeg',0.82)
     $('#avatar-val').value=url
     $('#avatar-prev').innerHTML='<img src="'+url+'" alt="">'
     dlg.querySelectorAll('.avatar-opt').forEach(el=>el.classList.remove('chosen'))
    }
    im.src=reader.result
   }
   reader.readAsDataURL(file)
  }
  return
 }
 if(op==='pick-avatar'){
  const src=path.slice(12)
  if($('#avatar-val'))$('#avatar-val').value=src
  if($('#avatar-prev'))$('#avatar-prev').innerHTML='<img src="'+esc(src)+'" alt="">'
  dlg.querySelectorAll('.avatar-opt').forEach(el=>el.classList.toggle('chosen',el.dataset.act==='pick-avatar/'+src))
  return
 }
 if(op==='pick-accent'){
  const c=path.slice(12)
  if($('#accent-val'))$('#accent-val').value=c
  if($('#edit-live-prev'))$('#edit-live-prev').style.setProperty('--p-accent',c||'#d2fe50')
  dlg.querySelectorAll('.accent-dot').forEach(el=>el.classList.toggle('chosen',el.dataset.act==='pick-accent/'+c))
  return
 }
 if(op==='pick-mood'){
  const m=path.slice(10)
  if($('#mood-val'))$('#mood-val').value=m
  const pv=$('#edit-live-prev')
  if(pv){pv.classList.remove('mood-cinema','mood-gold','mood-neon');if(m)pv.classList.add('mood-'+m)}
  dlg.querySelectorAll('.mood-opt').forEach(el=>el.classList.toggle('active',el.dataset.act==='pick-mood/'+m))
  return
 }
 if(op==='pick-banner'){
  const bId=path.slice(12)
  if($('#banner-val'))$('#banner-val').value=bId
  const im=$('#edit-banner-img')
  if(im){if(bId){im.src='https://i.ytimg.com/vi/'+bId+'/hqdefault.jpg';im.style.display=''}else{im.style.display='none'}}
  dlg.querySelectorAll('.banner-opt').forEach(el=>el.classList.toggle('chosen',el.dataset.act==='pick-banner/'+bId))
  return
 }
 if(op==='clear-avatar'){
  if($('#avatar-val'))$('#avatar-val').value=''
  if($('#avatar-prev'))$('#avatar-prev').textContent=(me.name||'?').slice(0,1).toUpperCase()
  dlg.querySelectorAll('.avatar-opt').forEach(el=>el.classList.remove('chosen'))
  return
 }
 if(['later','seen','likes','fav','channels','follow','heart'].includes(op)){
 if(requireAuth())return
 if(op==='fav'&&me.fav.length>=(me.plus?8:4)&&!me.fav.includes(id))return notify(me.plus?'Retire d’abord un de tes huit favoris.':'Limite de 4 favoris atteinte (passe à Revuu+ pour le Top 8 !)')
 toggle(me[op==='heart'?'hearts':op],id)
 if(op==='seen'&&me.seen.includes(id))me.later=me.later.filter(x=>x!==id)
 }else if(op==='remove'){
 if(!confirm('Supprimer définitivement cette entrée ?'))return
 me[id]=me[id].filter(l=>l.key!==key)
 }else if(op==='item'||op==='up'){
 let a=me.lists.find(l=>l.key===key).ids,i=a.indexOf(id)
 if(op==='item')toggle(a,id);else if(i>0)[a[i-1],a[i]]=[a[i],a[i-1]]
 }else{q='';return go(path)}
 let open=dlg.dataset.video
 await save()
 if(dlg.open&&op==='item')choose(id)
 else if(dlg.open&&open)video(V(open))
}
let quickQueue=[],quickDone=0
let quickBusy=false
function qrStarSvg(){
 return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z"/></svg>'
}
function openQuickRate(reset=false){
 quickBusy=false
 if(reset){
  const seen=new Set([...me.seen,...me.later,...me.logs.map(l=>l.id)])
  const pool=[...new Set([...picks,...features,...Object.values(discovery).flat().map(v=>v.id),...vids.map(v=>v.id)])]
  quickQueue=pool.filter(id=>!seen.has(id)&&V(id))
  quickDone=0
 }
 const id=quickQueue[0],v=id&&V(id)
 if(!v)return modal('<h2>Notation rapide terminée !</h2><p>Tu as parcouru toute la sélection ('+quickDone+' vidéo'+(quickDone>1?'s':'')+' enregistrée'+(quickDone>1?'s':'')+').</p><div class="line">'+btn('profile/'+me.id+'/stats','bar-chart-3','Voir mes stats','primary')+btn('explore','search','Explorer le catalogue','glass')+'</div>')
 const starsHtml=Array.from({length:5},(_,i)=>{
  const n=i+1,half=n-0.5
  return '<div class="qr-star" data-idx="'+n+'">'+
   '<span class="qr-s-bg">'+qrStarSvg()+'</span>'+
   '<span class="qr-s-fg">'+qrStarSvg()+'</span>'+
   '<button type="button" class="qr-hit left" data-act="qrate/rate/'+id+':'+half+'" data-r="'+half+'" aria-label="Noter '+half+' sur 5"></button>'+
   '<button type="button" class="qr-hit right" data-act="qrate/rate/'+id+':'+n+'" data-r="'+n+'" aria-label="Noter '+n+' sur 5"></button>'+
  '</div>'
 }).join('')
 modal('<div class="qr-stage"><div class="qr-top"><span class="plus-pill">'+icon('zap')+' Notation rapide</span><span class="qr-progress">'+(quickDone?quickDone+' notée'+(quickDone>1?'s':''):'Note de 0.5 à 5')+'</span></div>'+
 '<div class="qr-card" id="qr-card">'+
  '<div class="qr-poster">'+img(v,true)+(v.dur?'<small>'+esc(v.dur)+'</small>':'')+'<div class="qr-stamp" id="qr-stamp"></div></div>'+
  '<div class="qr-info"><div class="qr-chan">'+esc(v.channel)+'</div><div class="qr-title">'+esc(v.title)+'</div></div>'+
  '<div class="qr-rate-box">'+
   '<div class="rate-desktop qr-desk-wrap">'+
    '<div class="qr-star-bar" id="qr-star-bar">'+
     starsHtml+
    '</div>'+
    '<div class="qr-hint" id="qr-hint">Clique une étoile · <span class="qr-dir-l">← &lt;2.5</span> · <span class="qr-dir-u">↑ 2.5</span> · <span class="qr-dir-r">→ &gt;2.5</span></div>'+
   '</div>'+
   '<div class="rate-mobile m-rate-box" style="width:100%;padding:0;background:none;border:0">'+
    '<div class="m-stars-disp" id="qr-m-stars" style="justify-content:center">'+svgStarsRow(2.5)+'</div>'+
    '<div class="qr-hint" id="qr-m-hint"><strong class="qr-dir-u">★ 2.5/5 · Sympa</strong> <span class="muted">(↑ Moyen)</span></div>'+
    '<input type="range" class="m-slider" id="qr-m-slider" min="0.5" max="5" step="0.5" value="2.5" aria-label="Note de 0.5 à 5">'+
    '<button type="button" class="primary full m-rate-go" id="qr-m-go" data-act="qrate/rate/'+id+':2.5">Valider ★ 2.5/5</button>'+
   '</div>'+
  '</div>'+
  '<div class="qr-acts">'+btn('qrate/seen/'+id,'check','Déjà vu','glass')+btn('qrate/later/'+id,'bookmark','À voir','glass')+btn('qrate/skip/'+id,'skip-forward','Passer','chip')+'</div>'+
 '</div></div>')
 const bar=$('#qr-star-bar'),hint=$('#qr-hint')
 if(bar&&hint){
  const defaultHint=hint.innerHTML
  const paint=val=>{
   bar.querySelectorAll('.qr-star').forEach(el=>{
    const idx=Number(el.dataset.idx)
    el.classList.toggle('is-full',val>=idx)
    el.classList.toggle('is-half',val>=idx-0.5&&val<idx)
   })
   if(val===null){hint.innerHTML=defaultHint;return}
   const dir=val===2.5?'↑ Moyen':val<2.5?'← Bof':'→ Validé'
   const cls=val===2.5?'u':val<2.5?'l':'r'
   hint.innerHTML='<strong class="qr-dir-'+cls+'">★ '+val+'/5'+(STAR_WORDS[val]?' · '+STAR_WORDS[val]:'')+'</strong> <span class="muted">('+dir+')</span>'
  }
  bar.onpointerover=e=>{const b=e.target.closest('[data-r]');if(b)paint(Number(b.dataset.r))}
  bar.onpointerleave=()=>paint(null)
 }
 const mSlider=$('#qr-m-slider'),mHint=$('#qr-m-hint'),mGo=$('#qr-m-go')
 if(mSlider){
  mSlider.oninput=()=>{
   const val=Number(mSlider.value)
   paintSvgStars($('#qr-m-stars'),val)
   const dir=val===2.5?'↑ Moyen':val<2.5?'← Bof':'→ Validé'
   const cls=val===2.5?'u':val<2.5?'l':'r'
   if(mHint)mHint.innerHTML='<strong class="qr-dir-'+cls+'">★ '+val+'/5'+(STAR_WORDS[val]?' · '+STAR_WORDS[val]:'')+'</strong> <span class="muted">('+dir+')</span>'
   if(mGo){mGo.dataset.act='qrate/rate/'+id+':'+val;mGo.textContent='Valider ★ '+val+'/5'}
  }
 }
}
async function handleQuickRate(action,payload){
 if(quickBusy)return
 quickBusy=true
 const cardEl=$('#qr-card'),stamp=$('#qr-stamp')
 let dir='swipe-left',stampTxt='',stampCls=''
 if(action==='rate'){
  const [vid,rateStr]=payload.split(':')
  const rating=Number(rateStr)
  if(rating===2.5){dir='swipe-up';stampTxt='★ 2.5';stampCls='is-mid'}
  else if(rating<2.5){dir='swipe-left';stampTxt='★ '+rating;stampCls='is-low'}
  else{dir='swipe-right';stampTxt='★ '+rating;stampCls='is-high'}
  me.logs=[{key:uid(),time:Date.now(),id:vid,date:today(),value:'',tags:'',rating,spoiler:false},...me.logs]
  if(!me.seen.includes(vid))me.seen.unshift(vid)
  me.later=me.later.filter(x=>x!==vid)
  quickDone++
 }else if(action==='seen'){
  const vid=payload.split(':')[0]
  dir='swipe-up';stampTxt='DÉJÀ VU';stampCls='is-mid'
  if(!me.seen.includes(vid))me.seen.unshift(vid)
  me.later=me.later.filter(x=>x!==vid)
  quickDone++
 }else if(action==='later'){
  const vid=payload.split(':')[0]
  dir='swipe-up';stampTxt='À VOIR';stampCls='is-high'
  if(!me.later.includes(vid))me.later.unshift(vid)
  quickDone++
 }else{
  dir='swipe-left';stampTxt='PASSÉ';stampCls='is-low'
 }
 if(stamp&&stampTxt){stamp.textContent=stampTxt;stamp.className='qr-stamp show '+stampCls}
 if(cardEl)cardEl.classList.add(dir)
 const wait=new Promise(r=>setTimeout(r,310))
 try{
  if(action!=='skip')await Promise.all([save(),wait])
  else await wait
 }finally{
  quickQueue.shift()
  quickBusy=false
  openQuickRate(false)
 }
}
let suggestionTimer,sequence=0
function picker(){
 dlg.dataset.video=''
 modal('<h2>Journaliser une vidéo</h2><form id="picker"><input type="search" autocomplete="off" placeholder="Titre ou nom de la chaîne" aria-label="Rechercher dans Revuu"></form><div id="suggestions" aria-live="polite"></div>')
 $('#picker input').focus()
 $('#picker input').oninput=()=>{clearTimeout(suggestionTimer);sequence++;suggestionTimer=setTimeout(()=>suggest(0),220)}
 suggest(0)
}
async function suggest(page){
 const field=$('#picker input'),area=$('#suggestions')
 if(!area)return
 const query=field.value.trim(),current=++sequence
 let results=from(me.later.slice(0,8)),total=0
 let info='À voir'
 if(!query&&!results.length){results=from(picks.slice(0,6));info='La sélection Revuu'}
 if(query){
  area.innerHTML='<p>Recherche…</p>'
  try{
   const response=await fetch('/api/search?'+new URLSearchParams({q:query,page}))
   const data=await response.json()
   if(current!==sequence)return
   results=data.results;total=data.total;results.forEach(addIndex)
   info=total?total.toLocaleString('fr-FR')+' résultat'+(total>1?'s':''):'Aucune vidéo trouvée. Essaie un autre titre ou une chaîne.'
  }catch{area.textContent='Recherche indisponible.';return}
 }
 area.innerHTML='<p>'+info+'</p>'+results.map(v=>b('log/'+v.id,img(v)+'<div>'+esc(v.title)+'<small>'+esc(v.channel)+' · '+esc(v.dur)+'</small></div>'+icon('plus'),'result')).join('')+
 (page?b('pickpage/'+(page-1),'Précédent','chip'):'')+((page+1)*24<total?b('pickpage/'+(page+1),'Suivant','chip'):'')
 icons();dlg.scrollTop=0
}
async function submit(f){
 let d=Object.fromEntries(new FormData(f)),value=d.value?.trim()
 if(f.id==='jump'){limit=24*Number(d.page);scrollTo(0,0);return render()}
 if(f.id==='picker')return suggest(0)
 if(f.id==='search'){q=d.query.trim();return go('explore')}
 if(f.id==='authform'){
  const path=d.mode==='signup'?'auth/signup':'auth/login'
  const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
  const res=await r.json().catch(()=>({}))
  if(!r.ok)return notify(res.error||'Erreur de connexion.')
  dlg.close()
  if(res.confirmRequired)return notify('Compte créé ! Vérifie ton email pour confirmer.')
  await init()
  return notify('Connecté en tant que '+res.email)
 }
 if(f.id==='resetform'){
  const r=await fetch('/api/auth/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:d.email})})
  if(!r.ok)return notify('Adresse email invalide.')
  dlg.close()
  return notify('Si un compte existe, un email de réinitialisation a été envoyé.')
 }
 if(f.id==='report'){
  const checked=[...f.querySelectorAll('input[name="motifs"]:checked')].map(el=>el.value)
  const extra=(d.details||'').trim()
  if(!checked.length&&!extra)return notify('Coche au moins un motif.')
  const reason=[...checked,...(extra?['Précision : '+extra]:[])].join(' · ').slice(0,500)
  await post('report',{type:d.type,key:d.key,reason})
  dlg.close()
  return notify('Signalement transmis à la modération. Merci !')
 }
 if(!value&&f.id!=='log')return notify('Ce champ est obligatoire.')
 if(f.id==='propose'){
  const r=await post('proposals',{handle:value}).catch(()=>null)
  if(!r)return notify('Indique uniquement le @pseudo de la chaîne.')
  if(r.added)pendingProposals++
  dlg.close()
  render()
  return notify(r.added?'Suggestion enregistrée pour examen.':'Cette chaîne a déjà été proposée.')
 }
 let key=uid(),time=Date.now()
 const pseudoTaken=n=>people.some(p=>p.id!==me.id&&p.name.trim().normalize('NFKC').toLowerCase()===n.trim().normalize('NFKC').toLowerCase())
 if(f.id==='choosepseudo'){
  if(value.length<2)return notify('Ton pseudo doit faire au moins 2 caractères.')
  if(pseudoTaken(value))return notify('Ce pseudo est déjà pris.')
  const prev={name:me.name,avatar:me.avatar,needsPseudo:me.needsPseudo}
  me.name=value.slice(0,30)
  me.avatar=d.avatar||me.avatar||''
  me.needsPseudo=false
  try{await save();dlg.close();return notify('Bienvenue, '+me.name+' !')}catch(err){Object.assign(me,prev);return notify(err?.message||'Enregistrement impossible.')}
 }
 if(f.id==='edit'){
  if(value.toLowerCase()!==me.name.toLowerCase()&&pseudoTaken(value))return notify('Ce pseudo est déjà pris.')
  const canCustom=!authInfo.cloud||me.plus
  const goalVal=Math.max(0,Math.min(5000,Math.floor(Number(d.goal||0))||0))
  const wantsPlus=!canCustom&&((d.accent||'')!==(me.accent||'')||(d.banner||'')!==(me.banner||'')||(d.mood||'')!==(me.mood||'')||goalVal!==(me.goal||0))
  const prev={name:me.name,bio:me.bio,avatar:me.avatar,needsPseudo:me.needsPseudo,accent:me.accent,banner:me.banner,mood:me.mood,goal:me.goal}
  me.name=value;me.bio=d.bio;me.avatar=d.avatar||'';me.needsPseudo=false
  if(canCustom){
   if(d.accent!==undefined)me.accent=d.accent||''
   if(d.banner!==undefined)me.banner=d.banner||''
   if(d.mood!==undefined)me.mood=d.mood||''
   if(d.goal!==undefined)me.goal=goalVal
  }
  try{
   await save();dlg.close()
   if(wantsPlus){act('plusinfo');return notify('Passe à Revuu+ pour enregistrer ta personnalisation !')}
   return
  }catch(err){Object.assign(me,prev);return notify(err?.message||'Enregistrement impossible.')}
 }
 if(f.id==='privnote'){me.notes=me.notes||{};if(value)me.notes[d.video]=value;else delete me.notes[d.video];await save();return notify('Note privée enregistrée.')}
 if(f.id==='log'){
 let prev=me.logs.find(l=>l.key===d.key)
 me.logs=[{key:d.key||key,time:prev?.time||time,id:d.video,date:d.date,value,tags:d.tags,rating:stars,spoiler:!!d.spoiler},...me.logs.filter(l=>l!==prev)]
 if(!me.seen.includes(d.video))me.seen.unshift(d.video)
 me.later=me.later.filter(i=>i!==d.video)
 }
 if(f.id==='create')me.lists.unshift({key,time,value,ids:d.video?[d.video]:[]})
 if(f.id==='reply')me.comments.push({key,time,value,id:d.key})
 await save();dlg.close()
 if(f.id==='create')go('list/'+key)
 else if(f.id==='log')notify('Ajouté au journal')
 else if(f.id==='reply'&&dlg.dataset.video)video(V(dlg.dataset.video))
}
let qsTimer,qsSeq=0,qsAbort=null
const qsClientCache=new Map()
function bindQuickSearch(){
 const inp=$('#search input'),box=$('#quick-search')
 if(!inp||!box)return
 const showIdle=()=>{
  if(inp.value.trim().length>=2)return
  const topThemes=themesList.filter(t=>t.count>0).slice(0,6)
  box.innerHTML='<div class="qs-group"><label>Explorer par thème</label><div class="qs-pills">'+
   topThemes.map(t=>b('theme/'+t.id,icon(t.icon)+'<span>'+esc(t.label)+'</span>','qs-pill')).join('')+
   '</div></div><div class="qs-group"><label>Raccourcis</label>'+
   b('surprise',icon('dices')+'<span>Quoi regarder ? (aléatoire)</span>','qs-item')+
   b('explore/long',icon('moon')+'<span>Vidéos longues (+1h)</span>','qs-item')+
   b('quickrate',icon('zap')+'<span>Notation rapide</span>','qs-item')+
   '</div>'
  box.classList.add('open');icons()
 }
 const drawQs=(val,d)=>{
  const users=people.filter(p=>norm(p.name).includes(norm(val))).slice(0,2)
  const chans=(d.channels||[]).slice(0,3)
  const vs=(d.results||[]).slice(0,5)
  if(!users.length&&!chans.length&&!vs.length){
   box.innerHTML='<p class="qs-empty">Aucun résultat pour « '+esc(val)+' »</p>'
  }else{
   box.innerHTML=
    (users.length?'<div class="qs-group"><label>Membres</label>'+users.map(p=>b('profile/'+p.id,avatarContent(p)+'<span>'+esc(p.name)+'</span>','qs-item qs-user')).join('')+'</div>':'')+
    (chans.length?'<div class="qs-group"><label>Chaînes</label>'+chans.map(c=>b('channel/'+c,icon('tv')+'<span>'+esc(c)+'</span>','qs-item')).join('')+'</div>':'')+
    (vs.length?'<div class="qs-group"><label>Vidéos</label>'+vs.map(v=>b('video/'+v.id,img(v)+'<div><b>'+esc(v.title)+'</b><small>'+esc(v.channel)+(v.dur?' · '+esc(v.dur):'')+'</small></div>','qs-item qs-vid')).join('')+'</div>':'')+
    b('qs-all/'+val,'Voir tous les résultats pour « '+esc(val)+' » →','qs-more')
  }
  box.classList.add('open');icons()
 }
 inp.onfocus=showIdle
 inp.onkeydown=e=>{
  if(e.key==='Enter'){
   e.preventDefault()
   clearTimeout(qsTimer)
   if(qsAbort){qsAbort.abort();qsAbort=null}
   box.classList.remove('open')
   inp.blur()
   submit(inp.form).catch(()=>notify('Enregistrement impossible.'))
  }
 }
 inp.oninput=()=>{
  clearTimeout(qsTimer)
  const val=inp.value.trim()
  if(val.length<2){showIdle();return}
  const nval=norm(val)
  const cachedQs=qsClientCache.get(nval)
  if(cachedQs){drawQs(val,cachedQs);return}
  const localChans=(chanDirCache.get('|||')||[]).filter(c=>norm(c).includes(nval)).slice(0,3)
  const localVids=vids.filter(v=>norm(v.title).includes(nval)||norm(v.channel).includes(nval)).slice(0,4)
  if(localChans.length||localVids.length)drawQs(val,{channels:localChans,results:localVids})
  const cur=++qsSeq
  qsTimer=setTimeout(async()=>{
   try{
    if(qsAbort)qsAbort.abort()
    qsAbort=new AbortController()
    const d=await (await fetch('/api/search?'+new URLSearchParams({q:val,quick:1}),{signal:qsAbort.signal})).json()
    if(cur!==qsSeq)return
    d.results.forEach(addIndex)
    if(qsClientCache.size>60)qsClientCache.clear()
    qsClientCache.set(nval,d)
    drawQs(val,d)
   }catch{}
  },90)
 }
}
document.onclick=e=>{
 if(!e.target.closest('#search'))$('#quick-search')?.classList.remove('open')
 let a=e.target.closest('[data-act]')?.dataset.act
 if(!a)return
 e.preventDefault()
 if(a.startsWith('qs-all/')){q=a.slice(7);$('#quick-search')?.classList.remove('open');return go('explore')}
 $('#quick-search')?.classList.remove('open')
 if(!dlg.open)dlg.dataset.video=''
 if(a.startsWith('video/'))dlg.dataset.video=a.split('/')[1]
 act(a).catch(()=>notify('Action impossible, recharge la page.'))
}
document.onsubmit=e=>{e.preventDefault();$('#quick-search')?.classList.remove('open');submit(e.target).catch(err=>notify(err?.message||'Enregistrement impossible.'))}
onhashchange=()=>{dlg.close();render()}
document.onkeydown=e=>{
 if(e.key==='Escape'){dlg.close();$('#quick-search')?.classList.remove('open')}
 if(e.key==='/'&&!dlg.open&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||'')){
  e.preventDefault();$('#search input')?.focus()
 }
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
function openChoosePseudo(){
 const gallery='<div class="avatar-gallery">'+PRESET_AVATARS.map(([src,lbl])=>b('pick-avatar/'+src,'<img src="'+src+'" alt="'+esc(lbl)+'">','avatar-opt'+(me.avatar===src?' chosen':''),lbl)).join('')+'</div>'
 form('choosepseudo','Bienvenue sur Revuu !','<p class="muted" style="margin:0 0 12px">Choisis ton pseudo et ta mascotte (ton nom Google n’est jamais affiché).</p><div class="avatar-edit"><div class="profile-avatar" id="avatar-prev">'+avatarContent(me)+'</div><input type="hidden" name="avatar" id="avatar-val" value="'+esc(me.avatar||'')+'"></div>'+gallery+'<label>Ton pseudo<input name="value" required minlength="2" maxlength="30" placeholder="Ex. CineFan, Léo42…" autofocus></label>','C’est parti')
}
let lastInitAt=0
async function init(){
 lastInitAt=Date.now()
 if(!me&&!main.innerHTML)main.innerHTML=skeletonGrid(10)
 if(location.hash.includes('access_token=')){
  const hp=new URLSearchParams(location.hash.slice(1))
  const at=hp.get('access_token'),rt=hp.get('refresh_token')||''
  if(at){
   await fetch('/api/auth/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({access_token:at,refresh_token:rt})}).catch(()=>{})
   history.replaceState(null,'','/')
  }
 }
 const s=await (await fetch('/api/state?local=1')).json()
 discovery=s.discovery
 themesList=s.themes||[]
 pendingProposals=s.pendingProposals||0
 authInfo=s.auth||{enabled:false,email:''}
 Object.values(discovery).flat().forEach(addIndex)
 vids=s.videos
 vids.forEach(addIndex)
 people=s.people;me=P(s.id)||guestProfile()
 me.channels=me.channels.map(n=>n==='Le Grand JD'?'LE GRAND JD':n)
 render()
 if(me.needsPseudo&&!isGuest()&&!dlg.open)openChoosePseudo()
 if(!chanDirCache.has('|||'))setTimeout(()=>{
  if(chanDirCache.has('|||'))return
  fetch('/api/search?channel=&q=&filter=&theme=&sort=&page=0').then(r=>r.ok?r.json():null).then(d=>{
   if(!d)return
   if(d.channels?.length)chanDirCache.set('|||',d.channels)
   exploreCache.set('|channel=&q=&filter=&theme=&sort=&page=0',{data:d,info:null,at:Date.now()})
  }).catch(()=>{})
 },1200)
}
init().catch(()=>main.innerHTML=empty('Chargement impossible. Actualise la page.'))
onfocus=()=>{if(me&&!dlg.open&&document.activeElement.tagName!=='INPUT'&&Date.now()-lastInitAt>120000)init()}
