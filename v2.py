import archive as a
from pathlib import Path
import json,csv,sys,concurrent.futures as cf
def candidates():
 with open('sources.tsv',encoding='utf8') as f:
  for x in csv.DictReader(f,delimiter='\t'):
   if int(x['channel_videos'] or 0)>0 and x['language']=='fr':
    yield x['channel_id'],x['channel_name'].strip()
 if Path('extra-fr.json').exists():
  yield from json.loads(Path('extra-fr.json').read_text('utf8')).items()
if __name__=='__main__':
 entries={c:n for c,n in candidates() if c not in a.names and n and a.re.fullmatch(r'UC[\w-]{22}',c)}
 if len(sys.argv)>1:entries={k:v for k,v in entries.items() if not (a.root/(k+'.videos')).exists()}
 print('candidates',len(entries),flush=True)
 with cf.ThreadPoolExecutor(7) as pool:
  tasks={pool.submit(a.fetch,c):c for c in entries}
  total=ok=0
  for i,t in enumerate(cf.as_completed(tasks)):
   n=t.result()
   if n>0:total+=n;ok+=1
   else:print('SKIP',tasks[t],n,flush=True)
   if i%50==0:print('Progress',i+1,ok,total,flush=True)
 print('END',ok,total,flush=True)
