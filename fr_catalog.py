import os
os.environ['OPENBLAS_NUM_THREADS']='1'
from wd_import import french
from v2 import *
import re,time,requests
known=set(a.names)|set(dict(candidates()))|set(json.load(open('press.json')))
def inspect_channel(c):
 try:
  r=requests.get('https://www.youtube.com/channel/'+c+'/videos?hl=fr',timeout=18)
  if r.status_code==429:
   time.sleep(60);return 'retry'
  if r.status_code==404:return ''
  r.raise_for_status()
  s=r.content.decode()
  m=re.search(r'var ytInitialData\s*=\s*',s)
  if not m:return 'retry'
  d=json.JSONDecoder().raw_decode(s[m.end():])[0]
  meta=d['metadata']['channelMetadataRenderer']
  if meta['externalId']!=c:return ''
  t=next(x['tabRenderer'] for x in a.walk(d['contents']) if x.get('tabRenderer',{}).get('selected'))
  if '/videos' not in t['endpoint']['commandMetadata']['webCommandMetadata']['url']:return ''
  items=t['content']['richGridRenderer']['contents']
  videos=[a.parse(x) for x in items if 'lockupViewModel' in x.get('richItemRenderer',{}).get('content',{})]
  if not videos or not french(videos):return ''
  desc=meta.get('description','')
  if len(desc)<50 or not french([['',desc]]):return ''
  name=meta['title'].strip()
  if not name:return ''
  path=a.root/(c+'.videos')
  if not path.exists() and not any('continuationItem' in k for x in items for k in x):
   tmp=path.with_suffix('.tmp')
   tmp.write_text(json.dumps(videos,ensure_ascii=False),'utf8')
   tmp.replace(path)
  return name
 except Exception:return 'retry'
if __name__=='__main__':
 french([['','le film le documentaire la culture comment aller à la découverte de la planète']])
 files=['classified.ndjson','wdfrench.json','wd.json']
 ids=list(dict.fromkeys([json.loads(l)[0] for l in open(files[0],encoding='utf8')]+[x['channel']['value'] for f in files[1:] for x in json.load(open(f))['results']['bindings']]))
 dest=Path('feeds.ndjson')
 done=dict(json.loads(l) for l in dest.read_text('utf8').splitlines()) if dest.exists() else {}
 todo=[c for c in ids if c not in known and c not in done and re.fullmatch(r'UC[\w-]{22}',c)]
 print('start',len(todo),flush=True)
 with cf.ThreadPoolExecutor(4) as pool, dest.open('a',encoding='utf8') as out:
  approved=sum(bool(v) for v in done.values());bad=0
  for i in range(0,len(todo),40):
   jobs={pool.submit(inspect_channel,c):c for c in todo[i:i+40]}
   for t in cf.as_completed(jobs):
    name=t.result()
    if name=='retry':bad+=1;continue
    print(json.dumps([jobs[t],name],ensure_ascii=False),file=out,flush=True)
    if name:approved+=1
   print(i+len(jobs),approved,bad,flush=True)
   if bad>100 and bad>(i+40)*0.45 or approved>=1350:break
 print('END',approved,flush=True)
