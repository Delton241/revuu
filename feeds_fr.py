import os
os.environ['OPENBLAS_NUM_THREADS']='1'
from wd_import import french
from v2 import *
import re,threading,requests,xml.etree.ElementTree as ET,time
known=set(a.names)|set(dict(candidates()))|set(json.load(open('press.json')))
lookup=threading.local()
def feed(c):
 try:
  if not hasattr(lookup,'s'):lookup.s=requests.Session()
  r=lookup.s.get('https://www.youtube.com/feeds/videos.xml',params={'channel_id':c},timeout=12)
  if r.status_code==429:
   time.sleep(60);return 'retry'
  if r.status_code==404:return ''
  r.raise_for_status()
  tree=ET.fromstring(r.content)
  if tree.findtext('{*}channelId')!=c:return ''
  text=[['',t.findtext('{*}title','')] for t in tree.findall('{*}entry')]
  if not french(text):return ''
  return tree.findtext('{*}title','').strip()
 except Exception:return 'retry'
if __name__=='__main__':
 french([['','le film le documentaire la culture comment aller à la découverte de la planète']])
 files=['classified.ndjson','wdfrench.json','wd.json']
 ids=list(dict.fromkeys([json.loads(l)[0] for l in open(files[0],encoding='utf8')]+[x['channel']['value'] for f in files[1:] for x in json.load(open(f))['results']['bindings']]))
 dest=Path('feeds.ndjson')
 done=set(json.loads(l)[0] for l in dest.read_text('utf8').splitlines()) if dest.exists() else set()
 todo=[c for c in ids if c not in known|done and re.fullmatch(r'UC[\w-]{22}',c)]
 print('start',len(todo),flush=True)
 with cf.ThreadPoolExecutor(6) as pool, dest.open('a',encoding='utf8') as out:
  approved=0;bad=0
  for i in range(0,len(todo),60):
   jobs={pool.submit(feed,c):c for c in todo[i:i+60]}
   for t in cf.as_completed(jobs):
    name=t.result()
    if name=='retry':bad+=1;continue
    print(json.dumps([jobs[t],name],ensure_ascii=False),file=out,flush=True)
    if name:approved+=1
   print(i+len(jobs),approved,bad,flush=True)
   if bad>100 and bad>(i+60)*0.45:break
 print('END',approved,flush=True)
