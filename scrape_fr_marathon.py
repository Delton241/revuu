"""Scraper marathon du YouTube francophone (0 doublon, hors Shorts, 100% FR vérifié).
Usage:
  python -X utf8 scrape_fr_marathon.py --minutes 28
"""
import argparse, concurrent.futures as cf, gzip, json, os, re, shutil, sqlite3, subprocess, time
from datetime import date
from pathlib import Path

os.environ['OPENBLAS_NUM_THREADS'] = '1'
import langid, requests
import archive
from add_channels import COOKIES, HEADERS
from discover_100k import extract_linked_channels

FR_STOP = re.compile(r"(?i)\b(je|un|une|les|le|du|la|au|dans|vous|et|à|pour|de|ce|que|des|sur|avec|en|mon|se|est|ça|comment|nous|pas|qui|ses|sa|aux|par|mes|son|cette|ou)\b")

QUERIES = [
    'youtubeur francais', 'chaine youtube france', 'vlog france', 'vlog quebec montreal', 'vlog belgique', 'vlog suisse',
    'essai video france', 'analyse cinema francais', 'critique film france', 'analyse serie tv fr', 'documentaire francais',
    'enquete true crime fr', 'mystere paranormal france', 'horreur creepypasta fr', 'lost media fr', 'iceberg fr',
    'storytime france', 'anecdote histoire fr', 'histoire de france youtube', 'histoire antique fr', 'seconde guerre mondiale fr',
    'geopolitique france', 'vulgarisation scientifique fr', 'astronomie espace fr', 'physique quantique fr', 'biologie nature fr',
    'medecine sante france', 'psychologie france', 'philosophie france', 'sociologie politique fr', 'economie france',
    'droit justice france', 'actualite debat france', 'podcast francais youtube', 'interview france youtube',
    'humour france sketch', 'stand up comedie fr', 'parodie doublage fr', 'memes france youtube', 'micro trottoir france',
    'gaming france lets play', 'minecraft fr', 'minecraft survie fr', 'fortnite france', 'valorant france', 'league of legends fr',
    'cs2 counter strike fr', 'call of duty warzone fr', 'apex legends fr', 'rocket league fr', 'gta rp france', 'fifa fc25 fr',
    'elden ring souls fr', 'zelda nintendo fr', 'pokemon france', 'mario kart fr', 'smash bros fr', 'dofus wakfu fr',
    'world of warcraft fr', 'final fantasy fr', 'monster hunter fr', 'genshin impact fr', 'brawl stars clash royale fr',
    'retro gaming france', 'speedrun france', 'jeu independant fr', 'devlog jeu video fr', 'simracing france', 'trackmania fr',
    'echecs france', 'jeux de societe fr', 'jeu de role jdr fr', 'warhammer figurines fr', 'magic yu gi oh fr', 'poker france',
    'tech test francais', 'smartphone avis fr', 'hardware pc france', 'setup gaming fr', 'programmation dev fr', 'python tuto fr',
    'cybersecurite hacking fr', 'linux open source fr', 'ia intelligence artificielle fr', 'no code automation fr',
    'imprimante 3d fr', 'electronique arduino fr', 'domotique france', 'drone fpv france', 'photo video montage fr',
    'photographie argentique fr', 'design graphique ui ux fr', 'blender 3d motion design fr', 'architecture design fr',
    'automobile essai france', 'voiture ancienne youngtimer fr', 'mecanique auto france', 'rallye formule 1 fr', 'moto vlog france',
    'motocross enduro fr', 'aviation pilote simulateur fr', 'train sncf ferroviaire fr', 'bateau voile mer fr',
    'football analyse debrief fr', 'basket nba france', 'rugby france', 'tennis france', 'mma ufc boxe fr', 'arts martiaux fr',
    'musculation fitness france', 'calisthenics street workout fr', 'course a pied trail fr', 'cyclisme velo vtt fr',
    'escalade alpinisme montagne fr', 'ski snowboard france', 'surf skate france', 'natation triathlon fr', 'peche france',
    'voyage tour du monde fr', 'voyage japon coree fr', 'voyage usa canada fr', 'vanlife camping car fr', 'bivouac bushcraft fr',
    'urbex exploration france', 'cuisine recette facile fr', 'patisserie boulangerie fr', 'cuisine du monde fr', 'street food fr',
    'degustation restaurant fr', 'nutrition dietetique fr', 'vin biere cocktail fr', 'cafe barista fr',
    'rap francais analyse', 'musique guitare piano fr', 'batterie basse chant fr', 'mao ableton fl studio fr', 'dj mix electro fr',
    'musique classique jazz fr', 'anime manga analyse fr', 'one piece naruto fr', 'bande dessinee comics fr', 'booktube lecture fr',
    'dessin illustration peinture fr', 'couture tricot diy fr', 'bricolage menuiserie renovation fr', 'forge soudure atelier fr',
    'jardinage potager permaculture fr', 'plantes animaux aquariophilie fr', 'chien chat education fr', 'apiculture ferme fr',
    'mode streetwear sneakers fr', 'horlogerie montre fr', 'parfum beaute skincare fr', 'maquillage coiffure fr',
    'finance bourse immobilier fr', 'entrepreneuriat business freelance fr', 'marketing ecommerce fr', 'productivite etudes fr',
    'langues anglais japonais fr', 'mathematiques physique cours fr', 'magie rubiks cube lego fr', 'cosplay tatouage fr'
]


def search_yt_channels(q):
    out = set()
    try:
        url = 'https://www.youtube.com/results?search_query=' + requests.utils.quote(q) + '&sp=EgIQAg%3D%3D&hl=fr'
        r = requests.get(url, headers=HEADERS, cookies=COOKIES, timeout=14)
        if r.status_code == 200:
            for m in re.finditer(r'"channelId":"(UC[\w-]{22})"', r.text):
                out.add(m.group(1))
    except Exception:
        pass
    return out


EN_HEADERS = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept-Language': 'en-US,en;q=0.9'}
EN_COOKIES = {'SOCS': 'CAISHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiAo_CmBg'}

def inspect_fr(cid):
    try:
        r = requests.get(f'https://www.youtube.com/channel/{cid}/videos?hl=en', headers=EN_HEADERS, cookies=EN_COOKIES, timeout=14)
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
        if not name:
            return None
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
        if subs and subs < 1000:
            return None
        titles = []
        for x in archive.walk(d.get('contents', {})):
            if 'videoRenderer' in x:
                vr = x['videoRenderer']
                runs = vr.get('title', {}).get('runs', [])
                t = ''.join(r.get('text', '') for r in runs) or vr.get('title', {}).get('simpleText', '')
                if t:
                    titles.append(t)
            elif 'lockupViewModel' in x:
                t = x['lockupViewModel'].get('metadata', {}).get('lockupMetadataViewModel', {}).get('title', {}).get('content', '')
                if t:
                    titles.append(t)
            if len(titles) >= 20:
                break
        if len(titles) < 5:
            return None
        sample = ' '.join(titles[:20])
        if len(sample) < 60 or langid.classify(sample)[0] != 'fr' or len(FR_STOP.findall(sample)) < 4:
            return None
        return cid, name, subs
    except Exception:
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--minutes', type=float, default=26.0, help='Durée max de découverte/téléchargement en minutes')
    args = ap.parse_args()

    t0 = time.time()
    deadline = t0 + args.minutes * 60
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
    scanned_seeds = set(state.get('scanned_seeds', []))
    checked = set(state.get('checked', []))

    today = date.today().isoformat()
    total_added = 0
    total_videos_added = 0
    query_idx = 0
    round_num = 0

    def save_meta():
        extra_path.write_text(json.dumps(extra, ensure_ascii=False, indent=2), 'utf8')
        creators_path.write_text(json.dumps(creators, ensure_ascii=False), 'utf8')
        indep_path.write_text(json.dumps(sorted(indep), ensure_ascii=False), 'utf8')
        state_path.write_text(json.dumps({'scanned_seeds': sorted(scanned_seeds), 'checked': sorted(checked)}), 'utf8')

    print(f'=== MARATHON SCRAPE FR ({args.minutes:.0f} min) | Depart: {len(existing):,} chaines ===', flush=True)

    while time.time() < deadline:
        round_num += 1
        candidates = set()

        # Source A: batch of 25 search queries
        if query_idx < len(QUERIES):
            q_batch = QUERIES[query_idx:query_idx + 25]
            query_idx += 25
            with cf.ThreadPoolExecutor(12) as pool:
                for res in pool.map(search_yt_channels, q_batch):
                    for c in res:
                        if c not in existing and c not in checked:
                            candidates.add(c)

        # Source B: linked channels from 180 biggest unscanned FR channels first (des plus connus aux moins connus)
        unscanned = sorted(
            (c for c in existing if c not in scanned_seeds),
            key=lambda c: -(creators.get(c, [0])[0] or 0)
        )[:180]
        if unscanned:
            with cf.ThreadPoolExecutor(12) as pool:
                for cid, linked in zip(unscanned, pool.map(extract_linked_channels, unscanned)):
                    scanned_seeds.add(cid)
                    for c in linked:
                        if c not in existing and c not in checked:
                            candidates.add(c)

        if not candidates:
            print('Plus aucune candidate disponible, fin de la boucle.', flush=True)
            break

        cand_list = list(candidates)
        mins_left = max(0, (deadline - time.time()) / 60)
        print(f'\n[Round {round_num} | {mins_left:.1f} min restantes] {len(cand_list)} candidates a verifier...', flush=True)

        found = []
        with cf.ThreadPoolExecutor(16) as pool:
            for start in range(0, len(cand_list), 120):
                if time.time() >= deadline - 45:
                    break
                wave = cand_list[start:start + 120]
                for c, res in zip(wave, pool.map(inspect_fr, wave)):
                    checked.add(c)
                    if res:
                        found.append(res)
                if len(found) >= 160:
                    break

        if not found:
            save_meta()
            continue

        found.sort(key=lambda x: -(x[2] or 0))
        top_preview = ', '.join(f'{n} ({s//1000}k)' if s >= 1000 else n for _, n, s in found[:5])
        print(f'   -> {len(found)} nouvelles chaines FR validees (top: {top_preview}), telechargement...', flush=True)
        round_added = 0
        with cf.ThreadPoolExecutor(10) as pool:
            jobs = {pool.submit(archive.fetch, cid): (cid, name, subs) for cid, name, subs in found}
            for fut in cf.as_completed(jobs):
                cid, name, subs = jobs[fut]
                try:
                    n = fut.result()
                except Exception:
                    n = 0
                if n > 0:
                    existing.add(cid)
                    extra[cid] = name
                    if subs > 0:
                        creators[cid] = [subs, today, name]
                    indep.add(cid)
                    round_added += 1
                    total_added += 1
                    total_videos_added += n

        save_meta()
        elapsed = (time.time() - t0) / 60
        print(f'   -> Round {round_num} OK : +{round_added} chaines | Cumul: +{total_added} chaines (+{total_videos_added:,} videos) en {elapsed:.1f} min', flush=True)

    print(f'\n=== FIN SCRAPE : +{total_added} nouvelles chaines FR (+{total_videos_added:,} videos) ===', flush=True)
    if total_added > 0:
        print('Indexation dans videos.db et channels.json...', flush=True)
        import index_archive, build_channels
        index_archive.extend()
        index_archive.update()
        build_channels.build()
        print('Reconstruction de videos.beta.db...', flush=True)
        subprocess.run(['python', '-X', 'utf8', 'optimize_db.py'], check=True)
        print('Compression en videos.beta.db.gz...', flush=True)
        with open('videos.beta.db', 'rb') as f, gzip.open('videos.beta.db.gz', 'wb', compresslevel=6) as g:
            shutil.copyfileobj(f, g)
        gz_mb = round(os.path.getsize('videos.beta.db.gz') / 1048576, 1)
        print(f'videos.beta.db.gz pret : {gz_mb} Mo', flush=True)
        print('Upload sur GitHub Release v0.1-beta...', flush=True)
        subprocess.run(['gh', 'release', 'upload', 'v0.1-beta', 'videos.beta.db.gz', '--clobber'], check=True)
        print('Git commit & push...', flush=True)
        subprocess.run(['git', 'add', 'creators.json', 'extra-fr.json', 'independent.json', 'channels.json', 'scrape_fr_marathon.py'], check=True)
        subprocess.run(['git', 'commit', '-m', f'Marathon FR scrape: +{total_added} French YouTube channels'], check=True)
        subprocess.run(['git', 'push', 'origin', 'main'], check=True)
        print('TOUT EST UPLOADÉ ET POUSSÉ PROPREMENT !', flush=True)


if __name__ == '__main__':
    main()
