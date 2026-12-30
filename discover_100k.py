"""Découvre automatiquement les chaînes francophones >= 100 000 abonnés manquantes
en parcourant les chaînes mises en avant (onglet /channels et page d'accueil) des gros créateurs FR déjà indexés.

Usage:
  python -X utf8 discover_100k.py --seeds 400 --min-subs 100000
"""
import argparse, concurrent.futures as cf, json, os, re, sqlite3
from datetime import date
from pathlib import Path
os.environ['OPENBLAS_NUM_THREADS'] = '1'
import langid, requests
import archive
from add_channels import COOKIES, HEADERS, parse_subs_from_header

FR_STOP = re.compile(r"(?i)\b(je|un|une|les|le|du|la|au|dans|vous|et|à|pour|de|ce|que|des|sur|avec|en|mon|se|est|ça|comment|nous|pas|qui|ses|sa|aux|par|mes|son|cette|ou)\b")

def is_french(titles):
    s = ' '.join(t[1] for t in titles[:25] if len(t) > 1)
    return len(s) > 35 and langid.classify(s)[0] == 'fr' and len(FR_STOP.findall(s)) >= 2

def extract_linked_channels(cid):
    found = set()
    for path in (f'https://www.youtube.com/channel/{cid}/channels?hl=fr', f'https://www.youtube.com/channel/{cid}?hl=fr'):
        try:
            r = requests.get(path, headers=HEADERS, cookies=COOKIES, timeout=16)
            if r.status_code != 200:
                continue
            html = r.text
            for m in re.finditer(r'"channelId":"(UC[\w-]{22})"', html):
                c = m.group(1)
                if c != cid:
                    found.add(c)
        except Exception:
            pass
    return found

def inspect_candidate(cid, min_subs):
    try:
        # Utiliser hl=en pour éviter que YouTube auto-traduise les chaînes anglophones en français
        r = requests.get(f'https://www.youtube.com/channel/{cid}/videos?hl=en', headers=HEADERS, cookies=COOKIES, timeout=18)
        if r.status_code != 200:
            return None
        html = r.text
        m = re.search(r'(?:var\s+ytInitialData|window\["ytInitialData"\]|window\.ytInitialData)\s*=\s*', html)
        if not m:
            return None
        d = json.JSONDecoder().raw_decode(html[m.end():])[0]
        meta = d.get('metadata', {}).get('channelMetadataRenderer', {})
        if meta.get('externalId') != cid:
            return None
        name = (meta.get('title') or '').strip()
        subs = 0
        for x in archive.walk(d.get('header', {})):
            for field in ('accessibilityLabel', 'content', 'simpleText'):
                label = str(x.get(field, '') or '')
                if 'subscrib' not in label.lower() and 'abonn' not in label.lower():
                    continue
                ms = re.search(r"([\d ,.\u00a0\u202f]+)\s*(k|m|millions?|milliers?)?[\s\u00a0\u202f]*(?:d[’'])?(?:subscrib|abonn)", label.lower())
                if ms:
                    raw = re.sub(r'[\s\u00a0\u202f]', '', ms[1]).replace(',', '.')
                    if re.fullmatch(r'\d+(?:\.\d+)?', raw):
                        u = ms[2] or ''
                        subs = int(round(float(raw) * (1000 if u == 'k' or u.startswith('millier') else 1000000 if u.startswith('m') else 1)))
                        break
            if subs:
                break
        if not name or subs < min_subs:
            return None
        tab = next((x['tabRenderer'] for x in archive.walk(d.get('contents', {})) if x.get('tabRenderer', {}).get('selected')), None)
        if not tab or '/videos' not in tab.get('endpoint', {}).get('commandMetadata', {}).get('webCommandMetadata', {}).get('url', ''):
            return None
        titles = []
        for x in tab.get('content', {}).get('richGridRenderer', {}).get('contents', []):
            if 'lockupViewModel' in x.get('richItemRenderer', {}).get('content', {}):
                try:
                    titles.append(archive.parse(x))
                except Exception:
                    pass
        if not titles or not is_french(titles):
            return None
        return cid, name, subs
    except Exception:
        return None

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', type=int, default=300, help='Nombre de grosses chaînes FR à explorer')
    ap.add_argument('--min-subs', type=int, default=100000, help='Seuil minimum d’abonnés')
    args = ap.parse_args()

    langid.classify('Bonjour les amis')
    vdb = sqlite3.connect('file:videos.db?mode=ro', uri=True)
    existing = {r[0] for r in vdb.execute('SELECT DISTINCT channelId FROM library')}
    vdb.close()

    creators_path = Path('creators.json')
    creators = json.loads(creators_path.read_text('utf8')) if creators_path.exists() else {}
    extra_path = Path('extra-fr.json')
    extra = json.loads(extra_path.read_text('utf8')) if extra_path.exists() else {}
    indep_path = Path('independent.json')
    indep = set(json.loads(indep_path.read_text('utf8'))) if indep_path.exists() else set()

    state_path = Path('discover_100k_state.json')
    state = json.loads(state_path.read_text('utf8')) if state_path.exists() else {'scanned_seeds': [], 'checked': []}
    scanned_seeds = set(state['scanned_seeds'])
    checked = set(state['checked'])

    # Prendre les plus grosses chaînes FR déjà connues comme graines
    ranked = [cid for cid, v in sorted(creators.items(), key=lambda kv: -(kv[1][0] or 0)) if cid in existing and cid not in scanned_seeds]
    seeds = ranked[:args.seeds]
    print(f'Exploration de {len(seeds)} graines FR (existant: {len(existing)} chaînes)...', flush=True)

    candidates = set()
    with cf.ThreadPoolExecutor(8) as pool:
        for cid, linked in zip(seeds, pool.map(extract_linked_channels, seeds)):
            scanned_seeds.add(cid)
            for c in linked:
                if c not in existing and c not in checked:
                    candidates.add(c)
    print(f'{len(candidates)} nouvelles chaînes candidates découvertes, filtrage FR >= {args.min_subs:,} abonnés...', flush=True)

    today = date.today().isoformat()
    found_100k = []
    with cf.ThreadPoolExecutor(8) as pool:
        jobs = {pool.submit(inspect_candidate, c, args.min_subs): c for c in candidates}
        for i, fut in enumerate(cf.as_completed(jobs)):
            c = jobs[fut]
            checked.add(c)
            res = fut.result()
            if res:
                found_100k.append(res)
                print(f'  + {res[1]} ({res[0]}) · {res[2]:,} abonnés', flush=True)
            if (i + 1) % 100 == 0:
                print(f'  ... {i + 1}/{len(candidates)} vérifiées ({len(found_100k)} retenues)', flush=True)

    state_path.write_text(json.dumps({'scanned_seeds': sorted(scanned_seeds), 'checked': sorted(checked)}), 'utf8')
    print(f'\n{len(found_100k)} chaînes FR >= {args.min_subs:,} trouvées ! Téléchargement des vidéos...', flush=True)

    added = 0
    if found_100k:
        with cf.ThreadPoolExecutor(6) as pool:
            jobs = {pool.submit(archive.fetch, cid): (cid, name, subs) for cid, name, subs in found_100k}
            for fut in cf.as_completed(jobs):
                cid, name, subs = jobs[fut]
                n = fut.result()
                if n > 0:
                    extra[cid] = name
                    creators[cid] = [subs, today, name]
                    indep.add(cid)
                    added += 1
                    print(f'  OK {name} : {n} vidéos', flush=True)
        extra_path.write_text(json.dumps(extra, ensure_ascii=False, indent=2), 'utf8')
        creators_path.write_text(json.dumps(creators, ensure_ascii=False), 'utf8')
        indep_path.write_text(json.dumps(sorted(indep), ensure_ascii=False), 'utf8')
        import index_archive, build_channels
        index_archive.extend()
        index_archive.update()
        build_channels.build()
    print(f'FIN : +{added} nouvelles chaînes FR >= {args.min_subs:,} abonnés indexées dans Revuu !', flush=True)

if __name__ == '__main__':
    main()
