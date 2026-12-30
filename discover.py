from v2 import *
import re
known=set(a.names)|set(dict(candidates()))|set(json.load(open('press.json')))
ids=[x['channel']['value'] for x in json.load(open('wd.json'))['results']['bindings']]
def scan(c):
 try:
  r=a.requests.get('https://www.youtube.com/channel/'+c+'/videos?hl=fr',timeout=18)
  s=r.content.decode()
  m=re.search(r'var ytInitialData\s*=\s*',s)
  d=json.JSONDecoder().raw_decode(s[m.end():])[0]
  meta=d['metadata']['channelMetadataRenderer']
  if meta['externalId']!=c:return
  t=next(x['tabRenderer'] for x in a.walk(d['contents']) if x.get('tabRenderer',{}).get('selected'))
  if '/videos' not in t['endpoint']['commandMetadata']['webCommandMetadata']['url']:return
  titles=[]
  for x in t['content']['richGridRenderer']['contents']:
   if 'lockupViewModel' in x.get('richItemRenderer',{}).get('content',{}):titles.append(a.parse(x))
  if titles:return (c,meta['title'],titles)
 except Exception:return
if __name__=='__main__':
 path=Path('screen.ndjson')
 done=set()
 if path.exists():done={json.loads(x)[0] for x in path.read_text('utf8').splitlines()}
 with cf.ThreadPoolExecutor(7) as pool, path.open('a',encoding='utf8') as out:
  jobs={pool.submit(scan,c):c for c in ids if c not in known|done and re.fullmatch(r'UC[\w-]{22}',c)}
  print('start',len(jobs),flush=True)
  for i,t in enumerate(cf.as_completed(jobs)):
   entry=t.result()
   print(json.dumps(entry or [jobs[t]],ensure_ascii=False),file=out,flush=True)
   if i%100==0:print(i,flush=True)
 print('END',flush=True)
