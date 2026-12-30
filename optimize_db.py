"""Crée une copie ultra-légère normalisée (videos.beta.db + .gz) :
- Table channels(cid, channelId, name) séparée (5 278 lignes au lieu de 3M répétitions)
- Table library(id, title, cid, seconds, position) sans dur/term redondants
- Index FTS5 unicode61 uniquement sur title

Usage:
  python -X utf8 optimize_db.py --all --out videos.beta.db --gzip
"""
import argparse, gzip, json, shutil, sqlite3
from pathlib import Path

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--top', type=int, default=0, help='Optionnel: limiter aux N plus grosses chaînes (0 = tout)')
    ap.add_argument('--all', action='store_true', help='Garder tout le catalogue (3M+ vidéos)')
    ap.add_argument('--out', default='videos.beta.db', help='Fichier SQLite de sortie')
    ap.add_argument('--gzip', action='store_true', help='Générer aussi une archive .gz pour GitHub Releases')
    args = ap.parse_args()

    out_path = Path(args.out)
    if out_path.exists():
        out_path.unlink()

    src = sqlite3.connect('file:videos.db?mode=ro', uri=True)
    dst = sqlite3.connect(str(out_path))
    dst.executescript("""
    PRAGMA journal_mode=OFF;
    PRAGMA synchronous=OFF;
    PRAGMA page_size=4096;
    CREATE TABLE channels(cid INTEGER PRIMARY KEY, channelId TEXT UNIQUE, name TEXT UNIQUE);
    CREATE TABLE library(id TEXT UNIQUE, title TEXT, cid INTEGER, seconds INTEGER, position INTEGER);
    """)

    keep_cids = None
    if args.top > 0 and not args.all:
        creators = json.loads(Path('creators.json').read_text('utf8')) if Path('creators.json').exists() else {}
        ranked = sorted(creators.items(), key=lambda kv: -(kv[1][0] or 0))
        keep_cids = {cid for cid, _ in ranked[:args.top]}
        if Path('public/catalog.json').exists():
            for v in json.loads(Path('public/catalog.json').read_text('utf8')):
                if v.get('channelId'):
                    keep_cids.add(v['channelId'])

    if keep_cids is None:
        cur = src.execute('SELECT id,title,channel,channelId,seconds,CASE WHEN position<0 THEN 0 ELSE position END FROM library')
    else:
        placeholders = ','.join('?' for _ in keep_cids)
        cur = src.execute(f'SELECT id,title,channel,channelId,seconds,CASE WHEN position<0 THEN 0 ELSE position END FROM library WHERE channelId IN ({placeholders})', list(keep_cids))

    chan_map = {}
    next_cid = 1
    total = 0
    while True:
        rows = cur.fetchmany(25000)
        if not rows:
            break
        out_rows = []
        new_chans = []
        for vid, title, cname, chid, sec, pos in rows:
            cid = chan_map.get(cname)
            if cid is None:
                cid = next_cid
                next_cid += 1
                chan_map[cname] = cid
                new_chans.append((cid, chid, cname))
            out_rows.append((vid, title, cid, sec or 0, pos or 0))
        if new_chans:
            dst.executemany('INSERT OR IGNORE INTO channels VALUES (?,?,?)', new_chans)
        dst.executemany('INSERT OR IGNORE INTO library VALUES (?,?,?,?,?)', out_rows)
        total += len(out_rows)

    dst.executescript("""
    CREATE INDEX byChannel ON library(cid, position);
    CREATE INDEX byPos ON library(position);
    CREATE VIRTUAL TABLE lookup USING fts5(title, content='library', content_rowid='rowid', tokenize='unicode61 remove_diacritics 2');
    INSERT INTO lookup(lookup) VALUES('rebuild');
    INSERT INTO lookup(lookup) VALUES('optimize');
    VACUUM;
    PRAGMA optimize;
    """)
    dst.close()
    src.close()
    mb = out_path.stat().st_size / (1024 * 1024)
    print(f'{out_path.name} créé : {total:,} vidéos · {len(chan_map):,} chaînes · {mb:.1f} Mo', flush=True)

    if args.gzip:
        gz_path = Path(str(out_path) + '.gz')
        with open(out_path, 'rb') as f_in, gzip.open(gz_path, 'wb', compresslevel=6) as f_out:
            shutil.copyfileobj(f_in, f_out, length=1024 * 1024)
        gz_mb = gz_path.stat().st_size / (1024 * 1024)
        print(f'{gz_path.name} créé : {gz_mb:.1f} Mo', flush=True)

if __name__ == '__main__':
    main()
