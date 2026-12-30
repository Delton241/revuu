import csv,json,requests,re,concurrent.futures,threading,os,time
from pathlib import Path
from catalog import walk
work=Path('imports')
work.mkdir(exist_ok=True)
pool=threading.local()
def get(path):
 f=work/(path.split('/')[-1]+'.json')
 if f.exists():return json.loads(f.read_text('utf8'))
 if not hasattr(pool,'client'):pool.client=requests.Session()
 try:
  r=pool.client.get('https://www.youtube.com/'+path+'/videos?hl=fr',timeout=14)
  if r.status_code!=200:return str(r.status_code)
  data=json.JSONDecoder().raw_decode(r.text.split('var ytInitialData = ')[1])[0]
  meta=data['metadata']['channelMetadataRenderer']
  name,cid=meta['title'],meta['externalId']
  if path.startswith('channel/') and path!='channel/'+cid:return 'redirect'
  out={}
  for x in walk(data['contents']):
   if x.get('contentType')!='LOCKUP_CONTENT_TYPE_VIDEO':continue
   vid=x['contentId']
   if not re.fullmatch(r'[\w-]{11}',vid):continue
   title=x['metadata']['lockupMetadataViewModel']['title']['content']
   dur=next((y['text'] for y in walk(x) if re.fullmatch(r'(?:\d+:)?\d+:\d\d',str(y.get('text','')))),'')
   if title and dur:out[vid]=dict(id=vid,title=title,channel=name,channelId=cid,dur=dur)
  if not out:return 'empty'
  f.write_text(json.dumps(list(out.values()),ensure_ascii=False),'utf8')
  return list(out.values())
 except Exception as e:return type(e).__name__
def run():
 from collections import Counter
 rows=sorted(csv.DictReader(open('sources.tsv',encoding='utf-8-sig'),delimiter='\t'),key=lambda x:-int(x['channel_subscribers'] or 0))
 handles='TheGreatReview Squeezie feldup joyca Amixem fouloscopie astronogeek NotaBeneMovies MaximeBiaggi legrandjd ScienceEtonnante micode Underscore_ CyrusNorth DrNozman ALT236 Inoxtag Mastu Michou Cyprien NormanFaitDesVideos JoueurDuGrenier bazardugrenier'.split()
 paths=['@'+h for h in handles]+['channel/'+x['channel_id'] for x in rows if int(x['channel_videos'] or 0)>=30 and x['language']=='fr']
 errors=Counter();seen=set();ch=set()
 with concurrent.futures.ThreadPoolExecutor(8) as p:
  for i in range(0,len(paths),40):
   for batch in p.map(get,paths[i:i+40]):
    if isinstance(batch,str):errors[batch]+=1;continue
    for v in batch:seen.add(v['id']);ch.add(v['channelId'])
   print(i,len(ch),len(seen),errors,flush=True)
   if len(ch)>=1010 and len(seen)>=30200:break
   if errors['429']>=5:break
if __name__=='__main__':run()
