import sqlite3,json,re,unicodedata,time,sys
from archive import base,root,names
from v2 import candidates,Path
def extend():
 used={n.casefold() for n in names.values()}
 for c,n in list(candidates())+list(json.loads(Path('press.json').read_text('utf8')).items())+list(json.loads(Path('verified.json').read_text('utf8')).items() if Path('verified.json').exists() else []):
  if c in names or not n:continue
  name=' '.join(n.split())
  if name.casefold() in used:name+=' · '+c[-6:]
  names[c]=name
  used.add(name.casefold())
extend()
db=sqlite3.connect('videos.db',timeout=30)
db.executescript("""
pragma journal_mode=WAL;
pragma synchronous=NORMAL;
create table if not exists library(id text unique,title text,channel text,channelId text,dur text,seconds integer,term text,position integer);
create index if not exists byChannel on library(channel,position);
create virtual table if not exists lookup using fts5(term,content='library',content_rowid='rowid',tokenize='trigram');
create trigger if not exists addlookup after insert on library begin insert into lookup(rowid,term) values(new.rowid,new.term); end;
create trigger if not exists dellookup after delete on library begin insert into lookup(lookup,rowid,term) values('delete',old.rowid,old.term); end;
create table if not exists processed(file text primary key,stamp integer);
""")
def row(cid,i,v):
 vid,title,dur=v
 if not title or not re.fullmatch(r'[\w-]{11}',vid):raise ValueError(v)
 sec=0
 for n in (dur or '0').split(':'):sec=sec*60+int(n)
 term=re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',names[cid]+title).lower())
 return vid,title,names[cid],cid,dur,sec,term,i
def insert(a):
 db.executemany('insert or ignore into library values (?,?,?,?,?,?,?,?)',a)
if not db.execute('select 1 from library limit 1').fetchone():
 with db:insert(row(v['channelId'],i+10000000,[v['id'],v['title'],v['dur']]) for i,v in enumerate(base))
def update():
 done=dict(db.execute('select * from processed'))
 for f in root.iterdir():
  if f.suffix!='.videos':continue
  cid=f.name.split('.')[0]
  if cid not in names:continue
  stamp=f.stat().st_mtime_ns
  if done.get(f.name)==stamp:continue
  a=json.loads(f.read_text('utf8'))
  if not any(v[2] and v[1] for v in a):continue
  with db:
   insert(row(cid,i,v) for i,v in enumerate(a) if v[2] and v[1])
   if f.suffix=='.videos':
    db.executemany('update library set position=? where id=? and position>=10000000',((i,v[0]) for i,v in enumerate(a)))
   db.execute('insert or replace into processed values(?,?)',(f.name,stamp))
 with db:
  db.execute("update library set dur='6:38',seconds=398 where id='IhLi-g-WCHs'")
  # Deux premières programmées et un titre devenu inaccessible lors du contrôle.
  db.execute("delete from library where id in ('QmX8jH4KwDA','oLUdQp-0qh4','Bdt8dXo_Q5k')")
 print(db.execute('select count(*) from processed').fetchone()[0], db.execute('select count(*) from library').fetchone()[0],flush=True)
if __name__=='__main__':
 while True:
  update()
  if '--watch' not in sys.argv or db.execute("select count(*) from processed where file like '%.videos'").fetchone()[0]>=len(names):break
  time.sleep(12)

