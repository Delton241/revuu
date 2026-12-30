import time,json,concurrent.futures as cf,os,sys,sqlite3
from pathlib import Path
import archive as a
import index_archive as ix
def finished(f):
 p=Path(f+'.log')
 return p.exists() and 'END ' in p.read_text('utf8',errors='replace')
def read_feeds():
 rows={}
 if Path('feeds.ndjson').exists():
  for l in Path('feeds.ndjson').read_text('utf8').splitlines():
   try:c,n=json.loads(l)
   except ValueError:continue
   if n:rows[c]=n
 return rows
def stats():
 stats=ix.db.execute('select count(*) videos,count(distinct channelId) channels from library').fetchone()
 print(time.strftime('%H:%M:%S'),stats,flush=True)
 return stats
def run():
 queued=set(); jobs={};last=0
 with cf.ThreadPoolExecutor(4) as pool:
  while True:
   sources=read_feeds()
   if sources:
    tmp=Path('verified.tmp')
    tmp.write_text(json.dumps(sources,ensure_ascii=False),'utf8')
    tmp.replace('verified.json')
    ix.extend()
   for c in sources:
    if c not in queued and len(jobs)<12:
     queued.add(c)
     if not (a.root/(c+'.videos')).exists():jobs[pool.submit(a.fetch,c)]=c
   for job in list(jobs):
    if job.done():
     c=jobs.pop(job)
     if job.result()<1:print('SKIP',c,flush=True)
   if time.time()-last>=40:
    ix.update();stats();last=time.time()
   if all(finished(f) for f in ('feeds','v2','press')) and not jobs and len(queued)==len(sources):break
   time.sleep(2)
  ix.update();stats()
  print('END collection',flush=True)
if __name__=='__main__':run()
