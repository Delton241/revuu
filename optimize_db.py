"""Crée une copie compacte et indexée (videos.beta.db) prête pour un déploiement gratuit (0 €).

Usage:
  python -X utf8 optimize_db.py --top 1500 --out videos.beta.db   # Base bêta légère (~150-250 Mo)
  python -X utf8 optimize_db.py --all --out videos.opt.db         # Tout le catalogue compacté + indexé
"""
import argparse, json, sqlite3
from pathlib import Path

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--top', type=int, default=1500, help='Garder les N chaînes avec le plus d’abonnés (+ sélection Revuu)')
    ap.add_argument('--all', action='store_true', help='Garder tout le catalogue')
    ap.add_argument('--out', default='videos.beta.db', help='Fichier SQLite de sortie')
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
    CREATE TABLE library(id text unique,title text,channel text,channelId text,dur text,seconds integer,term text,position integer);
    """)

    keep_cids = None
    if not args.all:
        creators = json.loads(Path('creators.json').read_text('utf8')) if Path('creators.json').exists() else {}
        ranked = sorted(creators.items(), key=lambda kv: -(kv[1][0] or 0))
        keep_cids = {cid for cid, _ in ranked[:args.top]}
        # Toujours inclure les chaînes de la sélection de base (public/catalog.json)
        if Path('public/catalog.json').exists():
            for v in json.loads(Path('public/catalog.json').read_text('utf8')):
                if v.get('channelId'):
                    keep_cids.add(v['channelId'])

    if keep_cids is None:
        cur = src.execute('SELECT id,title,channel,channelId,dur,seconds,term,position FROM library')
    else:
        placeholders = ','.join('?' for _ in keep_cids)
        cur = src.execute(f'SELECT id,title,channel,channelId,dur,seconds,term,position FROM library WHERE channelId IN ({placeholders})', list(keep_cids))

    batch = []
    total = 0
    while True:
        rows = cur.fetchmany(20000)
        if not rows:
            break
        dst.executemany('INSERT OR IGNORE INTO library VALUES (?,?,?,?,?,?,?,?)', rows)
        total += len(rows)

    dst.executescript("""
    CREATE INDEX byChannel ON library(channel, position);
    CREATE INDEX byPos ON library(position);
    CREATE VIRTUAL TABLE lookup USING fts5(term, content='library', content_rowid='rowid', tokenize='trigram');
    INSERT INTO lookup(lookup) VALUES('rebuild');
    VACUUM;
    PRAGMA optimize;
    """)
    dst.close()
    src.close()
    mb = out_path.stat().st_size / (1024 * 1024)
    print(f'{out_path.name} créé : {total:,} vidéos · {mb:.1f} Mo')

if __name__ == '__main__':
    main()
