// Revuu Rewind — Full-screen Mensuel (1er–5) & Annuel (1er–14 janvier) story experience
window.RevuuRewind=(function(){
 const MONTHS_FR=['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre']
 const MONTHS_SHORT=['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc']

 function windowStatus(mode,now=new Date()){
  const y=now.getFullYear(),m=now.getMonth(),d=now.getDate()
  if(mode==='year'){
   const open=m===0&&d>=1&&d<=14
   const targetYear=open?y-1:y
   const closeDate=new Date(y,0,15,0,0,0)
   const nextOpen=new Date(y+1,0,1,0,0,0)
   const daysLeft=open?Math.max(1,Math.ceil((closeDate-now)/86400000)):0
   const daysUntil=open?0:Math.max(1,Math.ceil((nextOpen-now)/86400000))
   return {
    mode:'year',open,windowDays:14,daysLeft,daysUntil,
    targetKey:String(targetYear),targetLabel:String(targetYear),
    nextOpenLabel:'1er janvier '+(y+1),
    windowRule:'Ouvert du 1er au 14 janvier (14 jours seulement)'
   }
  }
  const open=d>=1&&d<=5
  const prev=new Date(y,m-1,1)
  const targetDate=open?prev:new Date(y,m,1)
  const targetKey=targetDate.getFullYear()+'-'+String(targetDate.getMonth()+1).padStart(2,'0')
  const targetLabel=MONTHS_FR[targetDate.getMonth()]+' '+targetDate.getFullYear()
  const closeDate=new Date(y,m,6,0,0,0)
  const nextOpen=new Date(y,m+1,1,0,0,0)
  const daysLeft=open?Math.max(1,Math.ceil((closeDate-now)/86400000)):0
  const daysUntil=open?0:Math.max(1,Math.ceil((nextOpen-now)/86400000))
  return {
   mode:'month',open,windowDays:5,daysLeft,daysUntil,
   targetKey,targetLabel,
   nextOpenLabel:'1er '+MONTHS_FR[nextOpen.getMonth()].toLowerCase()+' '+nextOpen.getFullYear(),
   windowRule:'Ouvert du 1er au 5 de chaque mois (5 jours seulement)'
  }
 }

 function periodFor(mode,shift=0,now=new Date()){
  const ws=windowStatus(mode,now)
  if(mode==='year'){
   const baseY=ws.open?now.getFullYear()-1:now.getFullYear()
   const y=baseY+shift
   return {key:String(y),label:String(y),year:y}
  }
  const base=ws.open?new Date(now.getFullYear(),now.getMonth()-1,1):new Date(now.getFullYear(),now.getMonth(),1)
  const d=new Date(base.getFullYear(),base.getMonth()+shift,1)
  return {
   key:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),
   label:MONTHS_FR[d.getMonth()]+' '+d.getFullYear(),
   year:d.getFullYear(),month:d.getMonth()
  }
 }

 function funTimeComparison(totalMins){
  if(totalMins<25)return 'À peine le temps de faire cuire des pâtes al dente.'
  if(totalMins<90)return 'Soit '+Math.max(1,Math.round(totalMins/2))+' épisodes de Bref. d’affilée.'
  if(totalMins<240)return 'Soit '+(totalMins/90).toFixed(1).replace('.',',')+' matchs de foot (sans les prolongations).'
  if(totalMins<600)return 'Soit '+(totalMins/228).toFixed(1).replace('.',',')+' fois Le Seigneur des Anneaux version longue.'
  if(totalMins<1440)return 'Soit un vol aller-retour Paris–New York, plateau-repas inclus.'
  const days=(totalMins/1440).toFixed(1).replace('.',',')
  return 'Soit '+days+' jours non-stop sans dormir (et '+Math.round(totalMins/180)+' films de 3h).'
 }

 function volumeRoast(count,isYear){
  if(isYear){
   if(count<10)return 'Année très zen. Tu as touché de l’herbe, respect.'
   if(count<40)return 'Sélection chirurgicale : que de la qualité, zéro remplissage.'
   if(count<120)return 'Solide année de culture YouTube. Ton historique mérite un musée.'
   if(count<300)return 'L’algorithme YouTube te demande conseil le matin.'
   return 'Légende absolue. YouTube devrait te verser un loyer.'
  }
  if(count<=3)return 'Un mois très sage. Tu es vraiment sorti dehors ?'
  if(count<=12)return 'Rythme de croisière, zéro culpabilité.'
  if(count<=30)return 'L’algorithme te tutoie officiellement.'
  return 'Ton canapé a définitivement pris la forme de ton dos.'
 }

 function creatorRoast(sharePct,count,isYear){
  if(sharePct>=40)return 'À ce stade, vous êtes officiellement colocataires.'
  if(count>=(isYear?20:6))return 'La cloche a à peine le temps de sonner que t’es déjà là.'
  if(sharePct>=20)return 'Fidélité niveau abonnement Canal+ en 1998.'
  return 'Ton repère sûr quand tu ne sais pas quoi lancer.'
 }

 function themeHumor(id){
  const map={
   sciences:'Prix Nobel du canapé.',
   histoire:'Tu connais mieux 1789 que ton code Wi-Fi.',
   tech:'Tu sais probablement monter un PC les yeux fermés.',
   gaming:'100 % speedrun, 0 % vie sociale.',
   culture:'Bac L mention YouTube avec félicitations.',
   societe:'Tu gagnes tous les débats aux repas de famille.',
   medias:'Toujours au courant avant même le JT de 20h.',
   sport:'Cardio visuel validé à 100 %.',
   cuisine:'Chef étoilé… par procuration.',
   voyage:'Tour du monde en 4K sans payer de billet d’avion.',
   humour:'Thérapie par le rire certifiée.',
   musique:'Oreille absolue (ou presque).',
   auto:'Bruit de moteur en ASMR.'
  }
  return map[id]||'Un goût éclectique impossible à mettre dans une case.'
 }

 function criticProfile(avg,ratingsCount,reviewsCount){
  if(!ratingsCount)return {title:'L’Observateur Silencieux',roast:'Tu regardes tout, tu ne juges rien. Moine shaolin de YouTube.'}
  if(avg>=4.6)return {title:'Bisounours d’Or',roast:'Tu mets 5★ même aux placements de produit NordVPN.'}
  if(avg>=4.0)return {title:'Public en Or',roast:'Exigeant mais généreux : les créateurs t’adorent.'}
  if(avg>=3.2)return {title:'Critique Télérama',roast:'Pas facile de t’arracher un 5★, il faut vraiment le mériter.'}
  return {title:'Gordon Ramsay de YouTube',roast:'Personne n’est épargné. « C’est cru ! »'}
 }

 function computeArchetype(r){
  const avgMin=r.count?r.totalMins/r.count:0
  if(r.discoveryPct>=45)return {name:'Le Chasseur de Pépites',sub:'Tu découvres les créateurs avant qu’ils ne percent.',traits:['Avant-gardiste','Curieux','Radar à talents'],rarity:'Top 8 % des membres'}
  if(avgMin>=35)return {name:'Le Marathonien du Long Format',sub:'Moins de 30 minutes ? C’est un apéritif, pas une vidéo.',traits:['Endurant','Anti-Shorts','Cinéphile YouTube'],rarity:'Top 12 % des membres'}
  if(r.ratingsCount>=3&&r.avg<3.3)return {name:'Le Critique Impitoyable',sub:'Ton clavier tranche plus vite que le montage.',traits:['Exigeant','Lucide','Sans filtre'],rarity:'Top 15 % des membres'}
  if(r.creatorsCount>=Math.max(8,r.count*0.65))return {name:'L’Explorateur Compulsif',sub:'Jamais deux fois la même chaîne : tu ratisses tout YouTube FR.',traits:['Éclectique','Curieux','Infatigable'],rarity:'Top 18 % des membres'}
  if(r.ratingsCount>=3&&r.avg>=4.5)return {name:'L’Esthète Bienveillant',sub:'Tu ne gardes que les chefs-d’œuvre dans ton journal.',traits:['Sélectif','Positif','Enthousiaste'],rarity:'Top 14 % des membres'}
  if(r.reviewsCount>=Math.max(3,r.count*0.4))return {name:'L’Écrivain de l’Ombre',sub:'Tes critiques méritent presque leur propre chaîne.',traits:['Bavard','Analytique','Passionné'],rarity:'Top 10 % des membres'}
  return {name:'L’Insomniaque Cultivé',sub:'« Encore une petite vidéo et je dors. » Spoiler : non.',traits:['Noctambule','Curieux','Fidèle'],rarity:'Top 20 % des membres'}
 }

 function computeData(p,mode,shift,helpers){
  const {V,mins,themeLabel,tierOf}=helpers
  const per=periodFor(mode,shift)
  const logs=(p.logs||[]).filter(l=>(l.date||'').startsWith(per.key))
  const vidsList=logs.map(l=>({l,v:V(l.id)})).filter(x=>x.v)
  const totalMins=vidsList.reduce((s,x)=>s+mins(x.v),0)
  const avgMins=vidsList.length?Math.round(totalMins/vidsList.length):0
  const ratings=logs.filter(l=>l.rating)
  const avg=ratings.length?ratings.reduce((s,l)=>s+l.rating,0)/ratings.length:0
  const dist=[1,2,3,4,5].map(n=>ratings.filter(l=>Math.round(l.rating)===n).length)
  const reviews=logs.filter(l=>l.value&&l.value.trim())
  const wordsCount=reviews.reduce((s,l)=>s+l.value.trim().split(/\s+/).length,0)

  const creators=new Map(),themes=new Map(),byDay=new Map()
  const byMonth=Array(12).fill(0)
  let fmtShort=0,fmtMed=0,fmtLong=0

  for(const {l,v} of vidsList){
   const c=creators.get(v.channel)||{name:v.channel,channelId:v.channelId||'',count:0,mins:0}
   const vm=mins(v)
   c.count++;c.mins+=vm;if(!c.channelId&&v.channelId)c.channelId=v.channelId
   creators.set(v.channel,c)
   for(const t of v.themes||[]){
    const th=themes.get(t)||{id:t,label:themeLabel(t),count:0}
    th.count++;themes.set(t,th)
   }
   const dKey=(l.date||'').slice(0,10)
   if(dKey)byDay.set(dKey,(byDay.get(dKey)||0)+1)
   const mIdx=Number((l.date||'').slice(5,7))-1
   if(mIdx>=0&&mIdx<12)byMonth[mIdx]++
   if(vm>=45)fmtLong++;else if(vm>=15)fmtMed++;else fmtShort++
  }

  const topCreators=[...creators.values()].sort((a,b)=>b.count-a.count||b.mins-a.mins).slice(0,5)
  const topThemes=[...themes.values()].sort((a,b)=>b.count-a.count).slice(0,4)
  const hallOfFame=[...vidsList].sort((a,b)=>(b.l.rating||0)-(a.l.rating||0)||((b.l.value||'').length-(a.l.value||'').length)||mins(b.v)-mins(a.v)).slice(0,3)
  const longest=[...vidsList].sort((a,b)=>mins(b.v)-mins(a.v))[0]||null
  const peakDayEntry=[...byDay.entries()].sort((a,b)=>b[1]-a[1])[0]||null
  const peakMonthIdx=byMonth.reduce((best,n,i)=>n>byMonth[best]?i:best,0)
  const peakMonthCount=byMonth[peakMonthIdx]||0
  const nTot=vidsList.length||1
  const fmt={
   short:Math.round(fmtShort*100/nTot),
   med:Math.round(fmtMed*100/nTot),
   long:Math.round(fmtLong*100/nTot),
   shortN:fmtShort,medN:fmtMed,longN:fmtLong
  }

  const data={
   p,mode,shift,isYear:mode==='year',key:per.key,label:per.label,
   count:vidsList.length,totalMins,avgMins,creatorsCount:creators.size,
   avg,ratingsCount:ratings.length,dist,reviewsCount:reviews.length,wordsCount,
   topCreator:topCreators[0]||null,topCreators,
   topTheme:topThemes[0]||null,topThemes,
   favEntry:hallOfFame[0]||null,hallOfFame,
   longest,activeDays:byDay.size,
   peakDay:peakDayEntry?{date:peakDayEntry[0],count:peakDayEntry[1]}:null,
   byMonth,peakMonth:{idx:peakMonthIdx,name:MONTHS_FR[peakMonthIdx],count:peakMonthCount},
   fmt
  }
  data.critic=criticProfile(avg,ratings.length,reviews.length)
  data.archetype=computeArchetype(data)
  return data
 }

 function channelAvatarHtml(c,esc){
  const init=esc((c.name||'?')[0].toUpperCase())
  const img=c.channelId?'<img src="/api/channel-avatar/'+encodeURIComponent(c.channelId)+'" alt="" onerror="this.remove()">':''
  return '<div class="rw-ch-av"><span>'+init+'</span>'+img+'</div>'
 }

 function buildSlides(r,h){
  const {esc,numberFR,formatHours,icon,btn,b}=h
  const slides=[]

  if(!r.count){
   slides.push({
    theme:r.isYear?'gold':'lime',
    html:'<div class="rw-slide-inner rw-center">'+
     '<span class="rw-kicker">'+(r.isYear?'REWIND ANNUEL · ':'REWIND MENSUEL · ')+esc(r.label.toUpperCase())+'</span>'+
     '<h1 class="rw-big">C’est un peu calme par ici…</h1>'+
     '<p class="rw-punch">Aucune vidéo journalisée sur <b>'+esc(r.label)+'</b>. Note tes vidéos pour débloquer tes stats, tes vannes et ta carte collector !</p>'+
     '<div class="line wrap" style="justify-content:center;margin-top:22px">'+
      (r.p===h.me?btn('pick','plus','Journaliser une vidéo','primary')+btn('quickrate','zap','Notation rapide','glass'):'')+
      btn('rewind-switch/'+(r.isYear?'month':'year'),'sparkles',r.isYear?'Voir le Rewind mensuel':'Voir le Rewind annuel','chip')+
     '</div></div>'
   })
   return slides
  }

  // 1. INTRO
  slides.push({
   theme:r.isYear?'gold':'lime',
   html:'<div class="rw-slide-inner rw-center">'+
    '<span class="rw-kicker">'+(r.isYear?'ÉDITION COLLECTOR · REWIND ANNUEL':'REWIND MENSUEL')+'</span>'+
    '<div class="rw-avatar-ring">'+(r.p.avatar?'<img src="'+esc(r.p.avatar)+'" alt="">':'<span>'+esc((r.p.name||'?')[0].toUpperCase())+'</span>')+'</div>'+
    '<h1 class="rw-mega">'+(r.isYear?'TON ANNÉE<br><span>'+esc(r.label)+'</span>':'TON MOIS DE<br><span>'+esc(r.label)+'</span>')+'</h1>'+
    '<p class="rw-punch">'+esc(volumeRoast(r.count,r.isYear))+'</p>'+
    '<div class="rw-tap-hint">Glisse ou clique pour lancer '+icon('arrow-right')+'</div>'+
    '</div>'
  })

  // 2. VOLUME & TEMPS (+ graphique 12 mois si annuel)
  const maxM=Math.max(1,...r.byMonth)
  const yearChart=r.isYear?'<div class="rw-months">'+r.byMonth.map((n,i)=>'<div class="rw-mcol'+(i===r.peakMonth.idx&&n?' is-peak':'')+'"><div class="rw-mbar"><i style="height:'+Math.max(6,Math.round(n*100/maxM))+'%"></i></div><span>'+MONTHS_SHORT[i]+'</span></div>').join('')+'</div>'+
   (r.peakMonth.count?'<p class="rw-sub-roast">Pic de folie en <b>'+esc(r.peakMonth.name)+'</b> avec <b>'+r.peakMonth.count+' vidéo'+(r.peakMonth.count>1?'s':'')+'</b>.</p>':''):''
  const formatBadge=r.avgMins>=30?'Team Longue Soirée':r.avgMins>=15?'Team Pause Repas':'Team Format Express'
  slides.push({
   theme:'cyan',
   html:'<div class="rw-slide-inner">'+
    '<span class="rw-kicker">TEMPS DE VISIONNAGE</span>'+
    '<div class="rw-stat-hero"><strong>'+numberFR(r.count)+'</strong><span>vidéo'+(r.count>1?'s':'')+' journalisée'+(r.count>1?'s':'')+'</span></div>'+
    '<div class="rw-pill-row"><span>'+icon('clock')+formatHours(r.totalMins)+' au total</span><span>'+icon('tv')+'Moy. '+r.avgMins+' min · '+formatBadge+'</span></div>'+
    '<p class="rw-punch">'+esc(funTimeComparison(r.totalMins))+'</p>'+
    yearChart+
    '</div>'
  })

  // 3. TOP CREATEUR(S)
  if(r.topCreator){
   const pct=Math.round(r.topCreator.count*100/r.count)
   const podium=r.topCreators.slice(0,r.isYear?5:3).map((c,i)=>'<div class="rw-rank-row"><span class="rw-rank-n">#'+(i+1)+'</span>'+channelAvatarHtml(c,esc)+'<div class="rw-rank-info"><b>'+esc(c.name)+'</b><span>'+c.count+' vidéo'+(c.count>1?'s':'')+' · '+formatHours(c.mins)+'</span></div></div>').join('')
   slides.push({
    theme:'violet',
    html:'<div class="rw-slide-inner">'+
     '<span class="rw-kicker">'+(r.isYear?'TON PANTHÉON DES CRÉATEURS':'TON OBSESSION DU MOIS')+'</span>'+
     '<div class="rw-top-creator">'+channelAvatarHtml(r.topCreator,esc)+'<div><div class="rw-tag-mini">#1 · '+pct+'% de tes vues</div><h2>'+esc(r.topCreator.name)+'</h2><p class="rw-sub-roast">'+esc(creatorRoast(pct,r.topCreator.count,r.isYear))+'</p></div></div>'+
     (r.topCreators.length>1?'<div class="rw-rank-list">'+podium+'</div>':'')+
     '</div>'
   })
  }

  // 4. TES FORMATS & ENDURANCE (ANNUEL ONLY)
  if(r.isYear){
   const fmtRoast=r.fmt.long>=35
    ?'Anti-Shorts officiel. Si une vidéo fait moins de 40 minutes, tu te demandes si ça vaut le coup de t’asseoir.'
    :r.fmt.short>=50
    ?'Mode rafale : tu enchaînes les formats courts plus vite que ton ombre.'
    :'Équilibre parfait entre vidéos du midi et gros documentaires de minuit.'
   slides.push({
    theme:'emerald',
    html:'<div class="rw-slide-inner">'+
     '<span class="rw-kicker">TES HABITUDES DE FORMAT</span>'+
     '<div class="rw-stat-hero"><strong>'+numberFR(r.creatorsCount)+'</strong><span>chaîne'+(r.creatorsCount>1?'s':'')+' · moy. '+r.avgMins+' min / vidéo</span></div>'+
     '<div class="rw-fmt-bar">'+
      (r.fmt.short?'<i class="f-short" style="width:'+r.fmt.short+'%"></i>':'')+
      (r.fmt.med?'<i class="f-med" style="width:'+r.fmt.med+'%"></i>':'')+
      (r.fmt.long?'<i class="f-long" style="width:'+r.fmt.long+'%"></i>':'')+
     '</div>'+
     '<div class="rw-fmt-legend">'+
      '<span><b class="f-short"></b> Express (&lt;15m) · <strong>'+r.fmt.short+'%</strong></span>'+
      '<span><b class="f-med"></b> Pause repas (15–45m) · <strong>'+r.fmt.med+'%</strong></span>'+
      '<span><b class="f-long"></b> Longue soirée (45m+) · <strong>'+r.fmt.long+'%</strong></span>'+
     '</div>'+
     '<p class="rw-punch">'+esc(fmtRoast)+'</p>'+
     '</div>'
   })
  }

  // 5. THEMES & UNIVERS
  if(r.topTheme){
   const bars=r.topThemes.map(t=>{
    const pct=Math.max(6,Math.round(t.count*100/r.count))
    return '<div class="rw-theme-row"><div class="rw-theme-head"><b>'+esc(t.label)+'</b><span>'+pct+'%</span></div><div class="rw-theme-track"><i style="width:'+pct+'%"></i></div></div>'
   }).join('')
   slides.push({
    theme:'coral',
    html:'<div class="rw-slide-inner">'+
     '<span class="rw-kicker">TON UNIVERS</span>'+
     '<h2 class="rw-big">'+esc(r.topTheme.label)+'</h2>'+
     '<p class="rw-punch">'+esc(themeHumor(r.topTheme.id))+'</p>'+
     '<div class="rw-theme-bars">'+bars+'</div>'+
     '</div>'
   })
  }

  // 6. PROFIL DE CRITIQUE & NOTES
  const maxD=Math.max(1,...r.dist)
  const histHtml=r.ratingsCount?'<div class="rw-dist">'+r.dist.map((n,i)=>'<div class="rw-dcol"><span class="rw-dn">'+(n||'')+'</span><div class="rw-dbar"><i style="height:'+(n?Math.max(10,Math.round(n*100/maxD)):3)+'%"></i></div><span>'+(i+1)+'★</span></div>').join('')+'</div>':''
  const wordsNote=r.wordsCount>200?' · '+numberFR(r.wordsCount)+' mots écrits (un petit essai !)':r.reviewsCount?' · '+r.reviewsCount+' critique'+(r.reviewsCount>1?'s':'')+' publiée'+(r.reviewsCount>1?'s':''):''
  slides.push({
   theme:'lime',
   html:'<div class="rw-slide-inner">'+
    '<span class="rw-kicker">TON STYLE DE CRITIQUE</span>'+
    '<h2 class="rw-big">'+esc(r.critic.title)+'</h2>'+
    '<p class="rw-punch">'+esc(r.critic.roast)+'</p>'+
    '<div class="rw-pill-row"><span>'+icon('star')+(r.avg?'Moyenne '+r.avg.toFixed(1)+' / 5':'Pas encore de note')+'</span>'+(wordsNote?'<span>'+icon('feather')+esc(wordsNote.slice(3))+'</span>':'')+'</div>'+
    histHtml+
    '</div>'
  })

  // 7. RECORDS DE L'ANNEE (ANNUEL ONLY)
  if(r.isYear){
   const dFmt=r.peakDay?new Date(r.peakDay.date+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long'}):'—'
   slides.push({
    theme:'gold',
    html:'<div class="rw-slide-inner">'+
     '<span class="rw-kicker">LES RECORDS DE '+esc(r.label)+'</span>'+
     '<h2 class="rw-big">Tes exploits officiels</h2>'+
     '<div class="rw-records">'+
      (r.longest?'<div class="rw-rec-card"><label>'+icon('flame')+' Le Marathon</label><b>'+esc(r.longest.v.title)+'</b><span>'+esc(r.longest.v.channel)+' · '+formatHours(h.mins(r.longest.v))+'</span></div>':'')+
      (r.peakDay?'<div class="rw-rec-card"><label>'+icon('zap')+' Journée la plus intense</label><b>'+esc(dFmt)+'</b><span>'+r.peakDay.count+' vidéo'+(r.peakDay.count>1?'s':'')+' en une seule journée</span></div>':'')+
      '<div class="rw-rec-card"><label>'+icon('calendar')+' Jours actifs</label><b>'+numberFR(r.activeDays)+' jour'+(r.activeDays>1?'s':'')+'</b><span>Rythme moyen : '+(r.count/52).toFixed(1).replace('.',',')+' vidéos / semaine</span></div>'+
     '</div></div>'
   })
  }

  // 8. COUP DE COEUR / HALL OF FAME
  const hofList=r.isYear?r.hallOfFame:r.hallOfFame.slice(0,1)
  slides.push({
   theme:'violet',
   html:'<div class="rw-slide-inner">'+
    '<span class="rw-kicker">'+(r.isYear?'TON HALL OF FAME '+esc(r.label):'TON COUP DE CŒUR DU MOIS')+'</span>'+
    '<div class="rw-hof'+(hofList.length>1?' multi':'')+'">'+hofList.map((x,i)=>
     '<div class="rw-hof-card">'+
      '<div class="rw-hof-thumb"><img src="/api/thumb/'+encodeURIComponent(x.v.id)+'" alt="">'+(x.l.rating?'<b>★ '+x.l.rating+'</b>':'')+'</div>'+
      '<div class="rw-hof-meta"><span class="rw-hof-rank">'+(hofList.length>1?'#'+(i+1)+' · ':'')+esc(x.v.channel)+'</span><h3>'+esc(x.v.title)+'</h3>'+(x.l.value?'<blockquote>« '+esc(x.l.value.slice(0,120))+(x.l.value.length>120?'…':'')+' »</blockquote>':'')+'</div>'+
     '</div>'
    ).join('')+'</div>'+
    (!r.isYear&&r.longest&&r.longest.v.id!==r.favEntry?.v.id?'<div class="rw-marathon-mini">'+icon('flame')+'<span>Marathon du mois : <b>'+esc(r.longest.v.title)+'</b> ('+formatHours(h.mins(r.longest.v))+')</span></div>':'')+
    '</div>'
  })

  // 9. ARCHETYPE REVEAL (ANNUEL ONLY)
  if(r.isYear){
   slides.push({
    theme:'gold',
    html:'<div class="rw-slide-inner rw-center">'+
     '<span class="rw-kicker">TON ARCHÉTYPE YOUTUBE '+esc(r.label)+'</span>'+
     '<div class="rw-rarity">'+icon('sparkles')+esc(r.archetype.rarity)+'</div>'+
     '<h1 class="rw-mega rw-arch-name">'+esc(r.archetype.name)+'</h1>'+
     '<p class="rw-punch">'+esc(r.archetype.sub)+'</p>'+
     '<div class="rw-traits">'+r.archetype.traits.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>'+
     '</div>'
   })
  }

  // 10. CARTE FINALE PARTAGEABLE
  slides.push({
   theme:r.isYear?'gold':'lime',
   html:'<div class="rw-slide-inner">'+
    '<div class="rw-final-card'+(r.isYear?' is-annual':'')+'">'+
     '<div class="rewind-head"><span class="rewind-brand">revuu</span><span class="rewind-period">'+(r.isYear?'REWIND ANNUEL · ':'REWIND · ')+esc(r.label.toUpperCase())+'</span></div>'+
     '<div class="rewind-user"><b>'+esc(r.p.name)+'</b>'+(r.p.plus?'<span class="plus-tag">REVUU+</span>':'')+'<span class="rw-arch-chip">'+esc(r.archetype.name)+'</span></div>'+
     '<div class="rewind-hero-num"><strong>'+numberFR(r.count)+'</strong><span>vidéo'+(r.count>1?'s':'')+' · '+formatHours(r.totalMins)+'</span></div>'+
     '<div class="rewind-grid">'+
      '<div class="rw-box"><label>Créateur #1</label><b>'+esc(r.topCreator?r.topCreator.name:'—')+'</b><span>'+(r.topCreator?r.topCreator.count+' vidéo'+(r.topCreator.count>1?'s':'')+' · '+formatHours(r.topCreator.mins):'')+'</span></div>'+
      '<div class="rw-box"><label>Thème phare</label><b>'+esc(r.topTheme?r.topTheme.label:'Varié')+'</b><span>'+(r.topTheme?Math.round(r.topTheme.count*100/r.count)+'% des visionnages':'')+'</span></div>'+
     '</div>'+
     (r.favEntry?'<div class="rw-fav"><label>'+(r.favEntry.l.rating?'Coup de cœur · ★ '+r.favEntry.l.rating+'/5':'Vidéo marquante')+'</label><b>'+esc(r.favEntry.v.title)+'</b><span>'+esc(r.favEntry.v.channel)+'</span></div>':'')+
     '<div class="rewind-foot"><span>'+numberFR(r.creatorsCount)+' créateur'+(r.creatorsCount>1?'s':'')+'</span><span>'+(r.avg?'★ '+r.avg.toFixed(1)+'/5':'—')+'</span><span>'+esc(r.critic.title)+'</span></div>'+
    '</div>'+
    '<div class="rw-final-actions">'+
     btn('rewind-png','download','Télécharger (PNG)','primary')+
     btn('rewind-copy','copy','Copier le texte','glass')+
     btn('rewind-replay','rotate-ccw','Rejouer','chip')+
     btn('rewind-switch/'+(r.isYear?'month':'year'),'sparkles',r.isYear?'Mensuel':'Annuel','chip')+
    '</div></div>'
  })

  return slides
 }

 function renderLockedHtml(p,ws,h){
  const {esc,icon,btn,authInfo,me}=h
  const isYear=ws.mode==='year'
  const needsPlus=authInfo.cloud&&!p.plus
  if(needsPlus){
   const ctas=p===me&&authInfo.stripe
    ?btn('stripe-checkout/month','crown','1,99 € / mois','glass')+(authInfo.stripeYearly?btn('stripe-checkout/year','sparkles','17,99 € / an (2 mois offerts)','primary'):'')
    :''
   return '<div class="rw-stage theme-'+(isYear?'gold':'lime')+'">'+
    '<div class="rw-topbar"><span class="rewind-brand">revuu</span><div class="rw-mode-switch">'+
     btn('rewind-switch/month','calendar','Mensuel',!isYear?'chip active':'chip')+
     btn('rewind-switch/year','sparkles','Annuel',isYear?'chip active':'chip')+
    '</div>'+btn('rewind-close','x','','square rw-close','Fermer')+'</div>'+
    '<div class="rw-locked-wrap">'+
     '<div class="rw-lock-icon">'+icon('crown')+'</div>'+
     '<span class="rw-kicker">EXCLUSIF REVUU+ · '+(isYear?'REWIND ANNUEL':'REWIND MENSUEL')+'</span>'+
     '<h1 class="rw-big">Débloque ton Rewind '+(isYear?'Annuel':'Mensuel')+'</h1>'+
     '<p class="rw-punch">Tes stats animées, ton classement de créateurs, tes habitudes de format, ton archétype YouTube et ta carte collector PNG sont réservés aux membres <b>Revuu+</b>.</p>'+
     '<div class="line wrap" style="justify-content:center;margin-top:24px">'+
      ctas+
      btn('rewind-close','arrow-left','Retour au profil','chip')+
     '</div>'+
    '</div></div>'
  }
  const canPreview=!authInfo.cloud
  return '<div class="rw-stage theme-'+(isYear?'gold':'violet')+'">'+
   '<div class="rw-topbar"><span class="rewind-brand">revuu</span><div class="rw-mode-switch">'+
    btn('rewind-switch/month','calendar','Mensuel',!isYear?'chip active':'chip')+
    btn('rewind-switch/year','sparkles','Annuel',isYear?'chip active':'chip')+
   '</div>'+btn('rewind-close','x','','square rw-close','Fermer')+'</div>'+
   '<div class="rw-locked-wrap">'+
    '<div class="rw-lock-icon">'+icon(isYear?'trophy':'clock')+'</div>'+
    '<span class="rw-kicker">'+(isYear?'REWIND ANNUEL · ÉDITION COLLECTOR':'REWIND MENSUEL')+'</span>'+
    '<h1 class="rw-big">'+(isYear?'Le grand bilan annuel arrive…':'Rendez-vous le '+esc(ws.nextOpenLabel))+'</h1>'+
    '<div class="rw-countdown"><strong>J-'+ws.daysUntil+'</strong><span>avant l’ouverture</span></div>'+
    '<p class="rw-punch">'+esc(ws.windowRule)+'. En attendant, continue de journaliser tes vidéos pour un Rewind encore plus complet !</p>'+
    '<div class="line wrap" style="justify-content:center;margin-top:20px">'+
     (canPreview?btn('rewind-preview','play','Aperçu test (local)','primary'):'')+
     btn('rewind-close','arrow-left','Retour au profil','glass')+
    '</div>'+
   '</div></div>'
 }

 function downloadPNG(r,h){
  if(!r||!r.count)return
  const {numberFR,formatHours,wrapText,notify}=h
  const W=1080,H=1350,cv=document.createElement('canvas')
  cv.width=W;cv.height=H
  const ctx=cv.getContext('2d')
  const bg=ctx.createLinearGradient(0,0,W,H)
  if(r.isYear){
   bg.addColorStop(0,'#221b10');bg.addColorStop(0.5,'#111017');bg.addColorStop(1,'#181e12')
  }else{
   bg.addColorStop(0,'#171b26');bg.addColorStop(0.55,'#101116');bg.addColorStop(1,'#181e12')
  }
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
  const accent=r.isYear?'#ffd578':'#d2fe50'
  const glow=ctx.createRadialGradient(W*0.85,H*0.12,20,W*0.85,H*0.12,560)
  glow.addColorStop(0,r.isYear?'rgba(255,213,120,0.28)':'rgba(210,254,80,0.24)');glow.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle=glow;ctx.fillRect(0,0,W,H)
  const glow2=ctx.createRadialGradient(W*0.15,H*0.88,20,W*0.15,H*0.88,500)
  glow2.addColorStop(0,'rgba(189,171,255,0.22)');glow2.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle=glow2;ctx.fillRect(0,0,W,H)
  ctx.strokeStyle=r.isYear?'rgba(255,213,120,0.3)':'rgba(255,255,255,0.14)';ctx.lineWidth=3
  ctx.beginPath();ctx.roundRect(44,44,W-88,H-88,42);ctx.stroke()
  ctx.fillStyle='#d2fe50';ctx.font='800 54px Manrope,sans-serif';ctx.fillText('revuu',96,136)
  ctx.fillStyle=accent;ctx.font='800 24px Manrope,sans-serif';ctx.textAlign='right'
  ctx.fillText((r.isYear?'REWIND ANNUEL · ':'REWIND · ')+r.label.toUpperCase(),W-96,130)
  ctx.textAlign='left'
  ctx.fillStyle='#ffffff';ctx.font='800 44px Manrope,sans-serif';ctx.fillText(r.p.name,96,222)
  ctx.fillStyle=accent;ctx.font='800 26px Manrope,sans-serif';ctx.fillText(r.archetype.name.toUpperCase(),96,266)
  ctx.fillStyle=accent;ctx.font='800 152px Manrope,sans-serif';ctx.fillText(numberFR(r.count),96,445)
  ctx.fillStyle='#d2d3dc';ctx.font='700 38px Manrope,sans-serif'
  ctx.fillText('vidéo'+(r.count>1?'s':'')+' · '+formatHours(r.totalMins)+' regardées',96,506)
  const box=(x,y,w,hBox,lbl,val,sub)=>{
   ctx.fillStyle='rgba(255,255,255,0.06)';ctx.beginPath();ctx.roundRect(x,y,w,hBox,26);ctx.fill()
   ctx.strokeStyle='rgba(255,255,255,0.13)';ctx.lineWidth=2;ctx.stroke()
   ctx.fillStyle='#a3a4ac';ctx.font='700 22px Manrope,sans-serif';ctx.fillText(lbl.toUpperCase(),x+32,y+52)
   ctx.fillStyle='#ffffff';ctx.font='800 34px Manrope,sans-serif';wrapText(ctx,val,x+32,y+108,w-64,42,2)
   if(sub){ctx.fillStyle=accent;ctx.font='700 24px Manrope,sans-serif';ctx.fillText(sub,x+32,y+hBox-32)}
  }
  box(96,574,428,244,'Créateur #1',r.topCreator?r.topCreator.name:'—',r.topCreator?r.topCreator.count+' vidéos · '+formatHours(r.topCreator.mins):'')
  box(556,574,428,244,'Thème phare',r.topTheme?r.topTheme.label:'Varié',r.topTheme?Math.round(r.topTheme.count*100/r.count)+'% des visionnages':'')
  if(r.favEntry){
   box(96,850,888,238,r.favEntry.l.rating?'Coup de cœur · ★ '+r.favEntry.l.rating+'/5':'Vidéo marquante',r.favEntry.v.title,r.favEntry.v.channel)
  }
  ctx.strokeStyle='rgba(255,255,255,0.12)';ctx.beginPath();ctx.moveTo(96,1150);ctx.lineTo(W-96,1150);ctx.stroke()
  ctx.fillStyle='#d2d3dc';ctx.font='700 26px Manrope,sans-serif'
  ctx.fillText(numberFR(r.creatorsCount)+' créateurs  ·  '+(r.avg?'★ '+r.avg.toFixed(1)+'/5':'Sans note')+'  ·  '+r.critic.title,96,1218)
  ctx.fillStyle='#a3a4ac';ctx.font='700 24px Manrope,sans-serif';ctx.textAlign='right'
  ctx.fillText('revuu.onrender.com',W-96,1218)
  const a=Object.assign(document.createElement('a'),{href:cv.toDataURL('image/png'),download:'revuu-rewind-'+r.mode+'-'+r.key+'.png'})
  a.click()
  notify('Carte Rewind téléchargée !')
 }

 function eventBanner(p,h){
  if(!p||!p.id)return ''
  const wm=windowStatus('month'),wy=windowStatus('year')
  const {icon,btn}=h
  if(wy.open){
   return '<div class="rw-banner is-annual"><div><span class="rw-banner-pill">'+icon('sparkles')+' OUVERT · J-'+wy.daysLeft+'</span><b>Ton Rewind Annuel '+wy.targetLabel+' est disponible !</b><span>Disponible pendant 14 jours seulement (jusqu’au 14 janvier).</span></div>'+btn('rewind/'+p.id+'/year/0','play','Ouvrir mon Rewind '+wy.targetLabel,'primary')+'</div>'
  }
  if(wm.open){
   return '<div class="rw-banner"><div><span class="rw-banner-pill">'+icon('sparkles')+' OUVERT · J-'+wm.daysLeft+'</span><b>Ton Rewind '+wm.targetLabel+' est ouvert !</b><span>Disponible pendant 5 jours seulement (du 1er au 5 du mois).</span></div>'+btn('rewind/'+p.id+'/month/0','play','Ouvrir mon Rewind','primary')+'</div>'
  }
  return ''
 }

 return {windowStatus,periodFor,computeData,buildSlides,renderLockedHtml,downloadPNG,eventBanner}
})()
