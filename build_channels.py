"""Génère channels.json (thématiques, descriptions, handles) à partir de sources.tsv et media-fr.csv."""
import csv, json, re, sqlite3
from pathlib import Path

THEME_MAP = {
    'arts-lettres': 'culture',
    'philosophie': 'culture',
    'physique': 'sciences',
    'astronomie': 'sciences',
    'biologie': 'sciences',
    'chimie': 'sciences',
    'mathematiques': 'sciences',
    'terre-climat': 'sciences',
    'informatique': 'tech',
    'ingenierie': 'tech',
    'histoire': 'histoire',
    'geographie': 'histoire',
    'sciences-sociales': 'societe',
    'psychologie': 'societe',
    'economie': 'societe',
    'droit': 'societe',
    'zetetique': 'societe',
}

# Mots-clés non ambigus pour compléter les chaînes absentes de sources.tsv
# (un thème n'est attribué en fallback que si >= 2 occurrences distinctes matchent)
KEYWORD_THEMES = [
    ('gaming', re.compile(r'\b(jeu[x]?\s+vid[ée]o|gaming|esport|minecraft|zelda|nintendo|playstation|xbox|speedrun|mmorpg|retro\s*gaming|starcraft|age of empires|valorant|counter-strike|dark souls|elden ring)\b', re.I)),
    ('culture', re.compile(r'\b(cin[ée]ma|cin[ée]phile|r[ée]alisateur|bande dessin[ée]e|litt[ée]rature|th[ée][âa]tre|architecture|peinture|solf[èe]ge|orchestre|philosophie)\b', re.I)),
    ('sciences', re.compile(r'\b(physique|quantique|biologie|astronomie|astrophysique|chimie|math[ée]matiques|neurosciences|pal[ée]ontologie|vulgarisation scientifique)\b', re.I)),
    ('histoire', re.compile(r'\b(arch[ée]ologie|g[ée]ographie|g[ée]opolitique|antiquit[ée]|moyen [âa]ge|guerre mondiale|empire romain|napol[ée]on|renaissance|pr[ée]histoire|civilisation[s]?)\b', re.I)),
    ('tech', re.compile(r'\b(programmation|d[ée]veloppeur|informatique|intelligence artificielle|robotique|[ée]lectronique|linux|cybers[ée]curit[ée]|python|javascript|microcontr[ôo]leur)\b', re.I)),
    ('sport', re.compile(r'\b(football|ligue 1|champions league|nba|rugby|formule 1|cyclisme|tour de france|musculation|boxe|mma|marathon|athl[ée]tisme)\b', re.I)),
    ('societe', re.compile(r'\b(sociologie|psychologie|[ée]conomie|macro[ée]conomie|z[ée]t[ée]tique|esprit critique|jurisprudence|investigation)\b', re.I)),
]

def clean_desc(text, max_len=240):
    text = re.sub(r'https?://\S+', '', text or '')
    text = re.sub(r'\s+', ' ', text).strip()
    if len(text) > max_len:
        text = text[:max_len].rsplit(' ', 1)[0].rstrip(' ,;:-') + '…'
    return text

def match_strict(blob):
    themes = []
    for t, rx in KEYWORD_THEMES:
        hits = {m.group(0).lower() for m in rx.finditer(blob)}
        if len(hits) >= 2:
            themes.append(t)
    return themes

def build():
    data = {}
    indep = set(json.loads(Path('independent.json').read_text('utf8'))) if Path('independent.json').exists() else set()

    if Path('sources.tsv').exists():
        with open('sources.tsv', encoding='utf8') as f:
            for row in csv.DictReader(f, delimiter='\t'):
                cid = (row.get('channel_id') or '').strip()
                if not cid:
                    continue
                themes = []
                for raw in (row.get('themes') or '').split(','):
                    mapped = THEME_MAP.get(raw.strip())
                    if mapped and mapped not in themes:
                        themes.append(mapped)
                desc = clean_desc(row.get('channel_description') or '')
                handle = (row.get('custom_url') or '').strip()
                if not themes:
                    themes = match_strict(f"{row.get('channel_name', '')} {desc}")
                data[cid] = {
                    't': themes[:3],
                    'd': desc,
                    'h': handle,
                    'i': 1 if (cid in indep or row.get('channel_type') == 'independant') else 0,
                }

    if Path('media-fr.csv').exists():
        with open('media-fr.csv', encoding='utf8') as f:
            for row in csv.DictReader(f):
                cid = (row.get('yt:channelId') or '').strip()
                if not cid:
                    continue
                entry = data.get(cid, {'t': [], 'd': '', 'h': '', 'i': 1 if cid in indep else 0})
                if 'media' not in entry['t']:
                    entry['t'].append('media')
                if row.get('yma:sourceFluxSports') == 'true' and 'sport' not in entry['t']:
                    entry['t'].append('sport')
                if not entry['d']:
                    entry['d'] = clean_desc(row.get('ytsb:shortDescription') or '')
                if not entry['h']:
                    entry['h'] = (row.get('yt:customUrl') or '').strip()
                entry['t'] = entry['t'][:3]
                data[cid] = entry

    # Compléter prudemment les chaînes indexées absentes des annuaires (seuil strict >= 2 mots-clés distincts)
    db = sqlite3.connect('file:videos.db?mode=ro', uri=True)
    rows = db.execute('SELECT channelId, channel, GROUP_CONCAT(title, " ") FROM (SELECT channelId, channel, title, ROW_NUMBER() OVER (PARTITION BY channelId ORDER BY position) rn FROM library) WHERE rn <= 10 GROUP BY channelId').fetchall()
    db.close()

    for cid, name, titles in rows:
        entry = data.get(cid)
        if entry and entry['t']:
            continue
        themes = match_strict(f"{name or ''} {titles or ''}")
        if themes or not entry:
            if not entry:
                entry = {'t': themes[:2], 'd': '', 'h': '', 'i': 1 if cid in indep else 0}
            else:
                entry['t'] = themes[:2]
            data[cid] = entry

    Path('channels.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), 'utf8')
    counts = {}
    for v in data.values():
        for t in v['t']:
            counts[t] = counts.get(t, 0) + 1
    print(f"channels.json généré : {len(data)} chaînes", counts)

if __name__ == '__main__':
    build()
