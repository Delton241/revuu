from archive import *
from collections import defaultdict
initial=defaultdict(set)
for v in base:initial[v['channelId']].add(v['id'])
def supplement(c):
 combined={}
 for tab in ['videos','shorts','streams']:
  n=fetch(c,tab)
  print(names[c],tab,n,flush=True)
  if n==-2:return
  if n>0:
   for row in json.loads((root/(c+'.'+tab)).read_text('utf8')):combined[row[0]]=row
 dest=root/(c+'.uploads')
 if not dest.exists() and combined and initial[c].intersection(combined):
  tmp=dest.with_suffix('.merged')
  tmp.write_text(json.dumps(list(combined.values()),ensure_ascii=False),'utf8')
  tmp.replace(dest)
  (root/(c+'.fallback')).write_text('tabs')
checked=set()
with cf.ThreadPoolExecutor(4) as pool:
 while True:
  progress=Path('next.log').read_text('utf8',errors='replace')
  needs=set(re.findall(r'ERR (UC[\w-]{22}) uploads',progress))-checked
  for f in root.glob('*.uploads'):
   if f.stem in checked:continue
   a=json.loads(f.read_text('utf8'))
   if initial[f.stem]-set(v[0] for v in a) or len(a)<counts.get(f.stem,0)*.86:needs.add(f.stem)
   checked.add(f.stem)
  for c in needs:pool.submit(supplement,c)
  checked.update(needs)
  if 'END ' in progress:break
  time.sleep(10)
