"""Ajoute un lot de chaînes YouTube (par @handle ou UC...) dans Revuu en parallèle :
- Résout l'identifiant UC..., le nom officiel et le nombre d'abonnés exact
- Ignore celles déjà dans videos.db (sauf pour compléter le nombre d'abonnés)
- Télécharge l'onglet Vidéos (hors Shorts) dans archives/<cid>.videos
- Met à jour extra-fr.json, creators.json, independent.json, videos.db et channels.json

Usage:
  python -X utf8 add_channels.py BastiUi BenjaminCode Feldup ...
"""
import concurrent.futures as cf, json, re, sqlite3, sys
from datetime import date
from pathlib import Path
import requests
import archive

COOKIES = {'SOCS': 'CAISHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmZyIAEaBgiAo_CmBg'}
HEADERS = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept-Language': 'fr-FR,fr;q=0.9'}

def parse_subs_from_header(header):
    for x in archive.walk(header):
        for field in ('accessibilityLabel', 'content', 'simpleText'):
            label = str(x.get(field, '') or '')
            if 'abonn' not in label.lower():
                continue
            m = re.search(r"([\d ,.\u00a0\u202f]+)\s*(k|m|millions?|milliers?)?[\s\u00a0\u202f]*(?:d[’'])?abonnés?", label.lower())
            if m:
                raw = re.sub(r'[\s\u00a0\u202f]', '', m[1]).replace(',', '.')
                if not re.fullmatch(r'\d+(?:\.\d+)?', raw):
                    continue
                val = float(raw)
                unit = m[2] or ''
                mult = 1000 if unit == 'k' or unit.startswith('millier') else 1000000 if unit.startswith('m') else 1
                return int(round(val * mult))
    return 0

def resolve_channel(handle_or_id):
    s = handle_or_id.strip()
    if re.fullmatch(r'UC[\w-]{22}', s):
        url = f'https://www.youtube.com/channel/{s}/videos?hl=fr'
    else:
        h = s if s.startswith('@') else '@' + s
        url = f'https://www.youtube.com/{h}/videos?hl=fr'
    r = requests.get(url, headers=HEADERS, cookies=COOKIES, timeout=20)
    r.raise_for_status()
    html = r.text
    m = re.search(r'(?:var\s+ytInitialData|window\["ytInitialData"\]|window\.ytInitialData)\s*=\s*', html)
    if not m:
        raise ValueError('ytInitialData introuvable')
    data = json.JSONDecoder().raw_decode(html[m.end():])[0]
    meta = data.get('metadata', {}).get('channelMetadataRenderer', {})
    cid = meta.get('externalId')
    name = (meta.get('title') or '').strip()
    if not cid or not name:
        raise ValueError('Chaîne introuvable')
    subs = parse_subs_from_header(data.get('header', {}))
    return cid, name, subs

def main():
    args = [a.strip() for a in sys.argv[1:] if a.strip()]
    if not args:
        print('Usage: python -X utf8 add_channels.py handle1 handle2 ...')
        return

    vdb = sqlite3.connect('file:videos.db?mode=ro', uri=True)
    existing_cids = {r[0] for r in vdb.execute('SELECT DISTINCT channelId FROM library')}
    vdb.close()

    extra_path = Path('extra-fr.json')
    extra = json.loads(extra_path.read_text('utf8')) if extra_path.exists() else {}
    creators_path = Path('creators.json')
    creators = json.loads(creators_path.read_text('utf8')) if creators_path.exists() else {}
    indep_path = Path('independent.json')
    indep = set(json.loads(indep_path.read_text('utf8'))) if indep_path.exists() else set()
    today = date.today().isoformat()

    def process(raw):
        try:
            cid, name, subs = resolve_channel(raw)
            already = cid in existing_cids
            if already:
                return ('EXIST', raw, cid, name, subs, 0)
            n = archive.fetch(cid)
            if n <= 0:
                return ('SKIP', raw, cid, name, subs, n)
            return ('OK', raw, cid, name, subs, n)
        except Exception as e:
            return ('ERR', raw, '', str(e)[:60], 0, 0)

    added = []
    subs_updated = 0
    with cf.ThreadPoolExecutor(6) as pool:
        for status, raw, cid, name, subs, n in pool.map(process, args):
            if status == 'OK':
                extra[cid] = name
                if subs > 0:
                    creators[cid] = [subs, today, name]
                indep.add(cid)
                added.append((cid, name, subs, n))
                print(f'OK    {name} ({cid}) : {n} vidéos, {subs:,} abonnés', flush=True)
            elif status == 'EXIST':
                if subs > 0 and cid not in creators:
                    creators[cid] = [subs, today, name]
                    subs_updated += 1
            elif status == 'SKIP':
                print(f'SKIP  {raw} ({name})', flush=True)
            else:
                print(f'ERR   {raw} : {name}', flush=True)

    if added or subs_updated:
        extra_path.write_text(json.dumps(extra, ensure_ascii=False, indent=2), 'utf8')
        creators_path.write_text(json.dumps(creators, ensure_ascii=False), 'utf8')
        indep_path.write_text(json.dumps(sorted(indep), ensure_ascii=False), 'utf8')
    if added:
        import index_archive, build_channels
        index_archive.extend()
        index_archive.update()
        build_channels.build()
    print(f'\nTerminé : +{len(added)} nouvelle(s) chaîne(s), {subs_updated} compteur(s) d’abonnés complété(s).', flush=True)

if __name__ == '__main__':
    main()
