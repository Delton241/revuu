import json,re,time,requests,threading,concurrent.futures as cf,csv,sys
from pathlib import Path
from catalog import walk
root=Path('archives');root.mkdir(exist_ok=True)
base=json.loads(Path('public/catalog.json').read_text('utf8'))
names={v['channelId']:v['channel'] for v in base}
counts={r['channel_id']:int(r['channel_videos'] or 0) for r in csv.DictReader(open('sources.tsv',encoding='utf8'),delimiter='\t')}
local=threading.local()
def req(url,body=None):
 if not hasattr(local,'s'):local.s=requests.Session()
 for n in range(3):
  try:
   r=local.s.request('POST' if body else 'GET',url,json=body,timeout=22)
   if r.status_code==429:time.sleep(30)
   r.raise_for_status()
   return r
  except requests.RequestException:
   if n==2:raise
   time.sleep(2**n)
def parse(x):
 x=x.get('richItemRenderer',{}).get('content',x)
 v=x['lockupViewModel']
 title=v['metadata']['lockupMetadataViewModel']['title']['content']
 dur=next((y['text'] for y in walk(v['contentImage']) if re.fullmatch(r'(?:\d+:)?\d+:\d\d',str(y.get('text','')))),'')
 return [v['contentId'],title,dur]
def fetch(cid):
 tab='videos'
 path=root/(cid+'.'+tab)
 if path.exists():return len(json.loads(path.read_text('utf8')))
 tmp=path.with_suffix('.'+tab+'.part')
 out={};tokens=set()
 try:
  url='channel/'+cid+'/videos?'
  local.s=requests.Session()
  s=req('https://www.youtube.com/'+url+'hl=fr').content.decode()
  m=re.search(r'(?:var\s+ytInitialData|window\["ytInitialData"\]|window\.ytInitialData)\s*=\s*',s)
  if not m:raise ValueError('initial data not found')
  d=json.JSONDecoder().raw_decode(s[m.end():])[0]
  ver=re.search('"INNERTUBE_CLIENT_VERSION":"([^"]+)',s)[1]
  if d['metadata']['channelMetadataRenderer']['externalId']!=cid:raise ValueError('wrong channel')
  t=next((x['tabRenderer'] for x in walk(d['contents']) if x.get('tabRenderer',{}).get('selected')),None)
  if not t or '/'+tab not in t.get('endpoint',{}).get('commandMetadata',{}).get('webCommandMetadata',{}).get('url',''):return -1
  items=t['content']['richGridRenderer']['contents']
  while True:
   tok=None
   for x in items:
    if 'continuationItemRenderer' in x or 'continuationItemViewModel' in x:
     tok=next(y['continuationCommand']['token'] for y in walk(x) if 'token' in y.get('continuationCommand',{}));continue
    if 'shortsLockupViewModel' in x.get('richItemRenderer',{}).get('content',{}):continue
    a=parse(x)
    assert re.fullmatch(r'[\w-]{11}',a[0])
    out[a[0]]=a
   if not tok:break
   if tok in tokens:raise ValueError('loop')
   tokens.add(tok)
   if len(tokens)%20==0:tmp.write_text(json.dumps(list(out.values()),ensure_ascii=False),'utf8')
   d=req('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false',{'context':{'client':{'clientName':'WEB','clientVersion':ver,'hl':'fr','gl':'FR'}},'continuation':tok}).json()
   items=next(x['continuationItems'] for x in walk(d) if 'continuationItems' in x)
  tmp.write_text(json.dumps(list(out.values()),ensure_ascii=False),'utf8')
  tmp.replace(path)
  return len(out)
 except Exception as e:
  if out:tmp.write_text(json.dumps(list(out.values()),ensure_ascii=False),'utf8')
  print('ERR',cid,tab,len(out),type(e).__name__,str(e)[:90],flush=True);return -2
if __name__=='__main__':
 with cf.ThreadPoolExecutor(5) as pool:
  tasks={pool.submit(fetch,c):c for c in sorted(names,key=lambda c:-counts.get(c,18000))[int(sys.argv[1])::3]}
  total=0
  for i,t in enumerate(cf.as_completed(tasks)):
   n=t.result();total+=max(n,0)
   if i%10==0 or n>=4900 or n<1:print(i+1,total,n,names[tasks[t]],flush=True)
  print('END',total,flush=True)
