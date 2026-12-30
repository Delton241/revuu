from archive import *
logfiles=[Path('videos%d.log'%i) for i in range(3)]
done=set()
with cf.ThreadPoolExecutor(5) as pool:
 while True:
  logs=[f.read_text('utf8',errors='replace') for f in logfiles]
  channels=set(re.findall(r'ERR (UC[\w-]{22}) videos','\n'.join(logs)))
  if all('END ' in s for s in logs):channels=set(names)
  for c in sorted(channels-done,key=lambda c:-counts.get(c,1200)):
   if not (root/(c+'.videos')).exists():pool.submit(fetch,c)
   done.add(c)
  if len(done)==len(names):break
  time.sleep(10)
print('END',flush=True)
