const fs=require('node:fs')

const THEMES=[
 {id:'culture',label:'Culture & Arts',icon:'palette'},
 {id:'sciences',label:'Sciences & Espace',icon:'atom'},
 {id:'histoire',label:'Histoire & Géo',icon:'landmark'},
 {id:'tech',label:'Tech & Ingénierie',icon:'cpu'},
 {id:'societe',label:'Société & Esprit critique',icon:'scale'},
 {id:'gaming',label:'Jeux vidéo & Pop',icon:'gamepad-2'},
 {id:'media',label:'Médias & Actu',icon:'newspaper'},
 {id:'sport',label:'Sport',icon:'medal'}
]

let stamp='',cache={},byTheme=new Map()

function load(){
 const file='channels.json'
 if(!fs.existsSync(file))return cache
 const time=fs.statSync(file).mtimeMs
 if(time!==stamp){
  cache=JSON.parse(fs.readFileSync(file,'utf8'))
  byTheme=new Map(THEMES.map(t=>[t.id,[]]))
  for(const [cid,meta] of Object.entries(cache)){
   for(const t of meta.t||[])if(byTheme.has(t))byTheme.get(t).push(cid)
  }
  stamp=time
 }
 return cache
}

function info(cid){
 const m=load()[cid]
 return m?{themes:m.t||[],desc:m.d||'',handle:m.h||'',indep:!!m.i}:{themes:[],desc:'',handle:'',indep:false}
}

function channelsForTheme(id){
 load()
 return byTheme.get(id)||[]
}

function summary(indexedSet){
 load()
 return THEMES.map(t=>{
  const list=byTheme.get(t.id)||[]
  const count=indexedSet?list.filter(cid=>indexedSet.has(cid)).length:list.length
  return {...t,count}
 })
}

module.exports={THEMES,load,info,channelsForTheme,summary}
