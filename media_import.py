from v2 import *
known=set(a.names)|set(dict(candidates()))
sources=list(csv.DictReader(open('media-fr.csv',encoding='utf8')))
b={x['yt:channelId']:x['yt:title'].strip() for x in sorted(sources,key=lambda x:int(x['yt:videoCount'] or 0)) if 0<int(x['yt:videoCount'] or 0)<=6000 and x['yt:channelId'] not in known}
Path('press.json').write_text(json.dumps(b,ensure_ascii=False),'utf8')
if __name__=='__main__':
 with cf.ThreadPoolExecutor(7) as pool:
  jobs={pool.submit(a.fetch,c):c for c in b if a.re.fullmatch(r'UC[\w-]{22}',c)}
  print('start',len(jobs),flush=True)
  total=0
  for i,t in enumerate(cf.as_completed(jobs)):
   n=t.result()
   if n<=0:print('SKIP',jobs[t],n,flush=True)
   else:total+=n
   if i%50==0:print(i,total,flush=True)
 print('END',total,flush=True)
