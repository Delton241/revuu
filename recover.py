import archive as a
import concurrent.futures as cf
from pathlib import Path
import re,time
done=set()
with cf.ThreadPoolExecutor(2) as pool:
 while True:
  logs=[Path(f+'.log').read_text('utf8',errors='replace') for f in ('v2','press','collection')]
  ids=set(re.findall(r'ERR (UC[\w-]{22}) videos', '\n'.join(logs)))
  for c in ids-done:
   if not (a.root/(c+'.videos')).exists():pool.submit(a.fetch,c)
   done.add(c)
  if all('END ' in s for s in logs):break
  time.sleep(45)
import index_archive as ix
ix.update()
print('END recovery')
