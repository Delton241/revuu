"""Synchronisation légère des dernières sorties via les flux RSS officiels YouTube.

Usage:
  python -X utf8 sync_rss.py                  # Synchronise les chaînes suivies dans revuu.db
  python -X utf8 sync_rss.py --limit 10       # Limite à N chaînes
  python -X utf8 sync_rss.py --channel UC...  # Synchronise une chaîne précise
"""
import argparse, concurrent.futures as cf, json, re, sqlite3, unicodedata, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path

NS = {'atom': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015'}

def norm_term(channel, title):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', (channel or '') + (title or '')).lower())

def fetch_feed(cid):
    url = f'https://www.youtube.com/feeds/videos.xml?channel_id={cid}'
    req = urllib.request.Request(url, headers={'User-Agent': 'Revuu/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            xml_bytes = r.read()
        root = ET.fromstring(xml_bytes)
        entries = []
        for entry in root.findall('atom:entry', NS):
            link = entry.find('atom:link', NS)
            href = link.attrib.get('href', '') if link is not None else ''
            if '/shorts/' in href:
                continue
            vid = entry.findtext('yt:videoId', default='', namespaces=NS).strip()
            title = (entry.findtext('atom:title', default='', namespaces=NS) or '').strip()
            if title and re.fullmatch(r'[\w-]{11}', vid):
                entries.append((vid, title))
        return cid, entries, None
    except Exception as e:
        return cid, [], str(e)

def followed_channels(vdb, rdb):
    names = set()
    if Path('revuu.db').exists():
        for (raw,) in rdb.execute('SELECT data FROM profiles'):
            try:
                p = json.loads(raw)
                names.update(p.get('channels') or [])
            except Exception:
                pass
    if not names:
        return []
    placeholders = ','.join('?' for _ in names)
    rows = vdb.execute(f'SELECT channelId, channel FROM library WHERE channel IN ({placeholders}) GROUP BY channelId', list(names)).fetchall()
    return rows

def main():
    ap = argparse.ArgumentParser(description='Synchronise les dernières vidéos via flux RSS YouTube.')
    ap.add_argument('--db', default='videos.db', help='Base SQLite cible (défaut: videos.db)')
    ap.add_argument('--channel', action='append', help='Identifiant UC... d’une chaîne spécifique')
    ap.add_argument('--limit', type=int, default=0, help='Nombre max de chaînes à synchroniser')
    args = ap.parse_args()

    vdb = sqlite3.connect(args.db, timeout=30)
    rdb = sqlite3.connect('file:revuu.db?mode=ro', uri=True) if Path('revuu.db').exists() else None
    is_norm = bool(vdb.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='channels'").fetchone())
    has_term = (not is_norm) and bool(vdb.execute("SELECT 1 FROM pragma_table_info('library') WHERE name='term'").fetchone())

    targets = []
    if args.channel:
        for chid in args.channel:
            row = vdb.execute('SELECT channelId, name FROM channels WHERE channelId=? LIMIT 1', (chid,)).fetchone() if is_norm else vdb.execute('SELECT channelId, channel FROM library WHERE channelId=? LIMIT 1', (chid,)).fetchone()
            targets.append(row or (chid, chid))
    else:
        targets = []
        if not is_norm and rdb:
            targets = followed_channels(vdb, rdb)
        if not targets:
            targets = vdb.execute('SELECT channelId, name FROM channels LIMIT 120').fetchall() if is_norm else vdb.execute('SELECT channelId, channel FROM library GROUP BY channelId LIMIT 10').fetchall()

    if args.limit > 0:
        targets = targets[:args.limit]

    if not targets:
        print('Aucune chaîne à synchroniser.')
        return

    name_by_cid = {cid: name for cid, name in targets}
    cid_int_by_chid = dict(vdb.execute('SELECT channelId, cid FROM channels').fetchall()) if is_norm else {}
    added = 0
    errors = 0

    with cf.ThreadPoolExecutor(6) as pool:
        for chid, entries, err in pool.map(fetch_feed, [c for c, _ in targets]):
            if err:
                errors += 1
                continue
            cname = name_by_cid[chid]
            new_rows = []
            for idx, (vid, title) in enumerate(entries):
                if vdb.execute('SELECT 1 FROM library WHERE id=?', (vid,)).fetchone():
                    continue
                if is_norm:
                    cid_int = cid_int_by_chid.get(chid)
                    if cid_int is not None:
                        new_rows.append((vid, title, cid_int, 0, 0))
                elif has_term:
                    new_rows.append((vid, title, cname, chid, '', 0, norm_term(cname, title), 0))
                else:
                    new_rows.append((vid, title, cname, chid, '', 0, 0))
            if new_rows:
                with vdb:
                    if is_norm:
                        vdb.executemany('INSERT OR IGNORE INTO library VALUES (?,?,?,?,?)', new_rows)
                        vdb.execute("INSERT INTO lookup(lookup) VALUES('rebuild')")
                    elif has_term:
                        vdb.executemany('INSERT OR IGNORE INTO library VALUES (?,?,?,?,?,?,?,?)', new_rows)
                    else:
                        vdb.executemany('INSERT OR IGNORE INTO library VALUES (?,?,?,?,?,?,?)', new_rows)
                        vdb.execute("INSERT INTO lookup(lookup) VALUES('rebuild')")
                added += len(new_rows)

    vdb.close()
    if rdb:
        rdb.close()
    print(f'RSS synchronisé : {len(targets)} chaîne(s) vérifiée(s), {added} nouvelle(s) vidéo(s) ajoutée(s), {errors} erreur(s).')

if __name__ == '__main__':
    main()
