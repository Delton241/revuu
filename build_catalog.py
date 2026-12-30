import json,re,collections
from pathlib import Path
from itertools import zip_longest
read=lambda f:json.loads(Path(f).read_text('utf8'))
base=read('catalog.initial.json')
skip='Locklear Ponce Kameto MisterMV Liv MisterVmusic jeuxvideo NatooOfficiel'.lower().split()
groups={}; videos={}
for f in sorted(Path('imports').glob('*.json')):
 if f.stem.lstrip('@').lower() in skip:continue
 a=read(f)
 if a[0]['channel'] in ['Anabra Medical Biodex','X-Ray Production','Thibault Deboom','Victor Hong','StudioJamesCao']:continue
 for v in a:
  assert re.fullmatch(r'UC[\w-]{22}',v['channelId']) and re.fullmatch(r'[\w-]{11}',v['id'])
  assert v['channel'] and v['title'] and v['dur']
  if v['id'] not in videos:
   videos[v['id']]=v
   groups.setdefault(v['channelId'],[]).append(v)
order=dict.fromkeys([v['id'] for v in base]+[v['id'] for row in zip_longest(*groups.values()) for v in row if v])
out=[videos[i] for i in order]
names=collections.Counter(a[0]['channel'] for a in groups.values())
print(len(groups),len(out),len(names),[n for n in names if names[n]>1])
print('Name changes',set((v['channel'],videos[v['id']]['channel']) for v in base if v['channel']!=videos[v['id']]['channel']))
assert len(groups)>=1000 and len(out)>=30000
dest=Path('public/catalog.json')
temp=dest.with_suffix('.tmp')
temp.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),'utf8')
temp.replace(dest)
