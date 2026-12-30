"""Work on the back of the queue while long channel histories are still paging."""
from pathlib import Path
import json,time,archive,concurrent.futures as cf
def run():
 tried=set()
 with cf.ThreadPoolExecutor(3) as pool:
  while True:
   mapping=json.loads(Path('verified.json').read_text('utf8'))
   pending=[c for c in mapping if not (archive.root/(c+'.videos')).exists()]
   batch=[c for c in reversed(pending[85:]) if c not in tried and not (archive.root/(c+'.videos.part')).exists()][:3]
   if not batch:
    if 'END ' in Path('feeds.log').read_text('utf8'):break
    time.sleep(8)
    continue
   jobs=[pool.submit(archive.fetch,c) for c in batch]
   for job in jobs:job.result()
   tried.update(batch)
   print(len(tried),len(pending),flush=True)
 print('END',flush=True)
if __name__=='__main__':run()
