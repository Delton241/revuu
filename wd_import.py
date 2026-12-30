import os
os.environ['OPENBLAS_NUM_THREADS']='1'
from v2 import *
import langid,re,time
def french(a):
 s=' '.join(t[1] for t in a[:30])
 return len(s)>40 and langid.classify(s)[0]=='fr' and len(re.findall(r"(?i)\b(je|un|une|les|le|du|la|au|dans|vous|et|à|pour|de|ce|que|des|sur|avec|en|mon|se|est|ça|comment|nous|pas|qui|ses|sa|aux|par|mes|son|cette|ou)\b",s))>=2
def process(row):
 c,n,titles=row
 if not french(titles):return 0
 if len(titles)<30:
  path=a.root/(c+'.videos')
  if not path.exists():
   tmp=path.with_suffix('.tmp')
   tmp.write_text(json.dumps(titles,ensure_ascii=False),'utf8')
   tmp.replace(path)
  return len(titles)
 return a.fetch(c)
if __name__=='__main__':
 langid.classify('Bonjour')
 with cf.ThreadPoolExecutor(5) as pool, open('screen.ndjson',encoding='utf8') as f,open('classified.ndjson','w',encoding='utf8') as output:
  jobs={};ok=0;total=0
  while True:
   finished='END' in Path('discover.log').read_text('utf8')
   for line in f:
    try:x=json.loads(line)
    except ValueError:continue
    if len(x)==3:jobs[pool.submit(process,x)]=x[:2]
   for job in list(jobs):
    if not job.done():continue
    c,n=jobs.pop(job)
    count=job.result()
    if count>0:
     print(json.dumps([c,n],ensure_ascii=False),file=output,flush=True)
     ok+=1;total+=count
     if ok%30==0:print(ok,total,flush=True)
   if finished and not jobs:break
   time.sleep(2)
 print('END',ok,total,flush=True)
