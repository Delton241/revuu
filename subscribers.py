import csv,json,sqlite3,concurrent.futures as cf,datetime,re,time
from pathlib import Path
from archive import req,walk
def lookup(c):
 try:
  s=req('https://www.youtube.com/channel/'+c+'/videos?hl=fr').content.decode()
  d=json.JSONDecoder().raw_decode(s.split('var ytInitialData = ')[1])[0]
  if d['metadata']['channelMetadataRenderer']['externalId']!=c:return
  for x in walk(d['header']):
   label=x.get('accessibilityLabel','')
   m=re.match(r"^([\d ,.\u00a0\u202f]+)(k|m|millions?|milliers?)?[\s\u00a0]*(?:d[’'])?abonnés?",label.lower())
   if m:
    value=float(re.sub(r'\s','',m[1]).replace(',','.'))
    unit=m[2] or ''
    return int(round(value*(1000 if unit=='k' or unit.startswith('millier') else 1000000 if unit.startswith('m') else 1)))
 except Exception:return
def run():
 stats={}
 for f,delim,col,date,id in [('sources.tsv','\t','channel_subscribers','data_retrieved_on','channel_id'),('media-fr.csv',',','yt:subscriberCount','ytsb:statisticsDateSynced','yt:channelId')]:
  for x in csv.DictReader(open(f,encoding='utf8'),delimiter=delim):
   if x[col].isdigit() and int(x[col])>0:stats[x[id]]=[int(x[col]),x[date][:10]]
 path=Path('creators.json')
 db=sqlite3.connect('file:videos.db?mode=ro',uri=True,timeout=30)
 if path.exists():
  for c,v in json.loads(path.read_text('utf8')).items():stats[c]=v[:2]
 tried=set()
 def save():
  data={c:[*stats[c],n] for c,n in channels.items() if c in stats}
  tmp=path.with_suffix('.tmp')
  tmp.write_text(json.dumps(data,ensure_ascii=False),'utf8')
  tmp.replace(path)
  print(len(data),len(channels),flush=True)
 with cf.ThreadPoolExecutor(2) as pool:
  while True:
   channels=dict(db.execute('select channelId,channel from library group by channel'))
   save()
   jobs={pool.submit(lookup,c):c for c in channels if c not in stats and c not in tried}
   for i,t in enumerate(cf.as_completed(jobs)):
    n=t.result()
    if n:stats[jobs[t]]=[n,str(datetime.date.today())]
    tried.add(jobs[t])
    if i%50==49:save()
   save()
   if 'END collection' in Path('collection.log').read_text('utf8',errors='replace') or not Path('collection.log').exists():break
   time.sleep(60)
if __name__=='__main__':run()
