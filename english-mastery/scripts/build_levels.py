#!/usr/bin/env python3
"""A1–C2 kelime havuzunu üretir: public/content/lex.json.
A1–B1 Türkçe karşılıkları content/levels/*.txt (elle yazılmış); B2–C2 FreeDict eng-tur (otomatik, GPL) -> auto:true.
Örnek/eş anlamlı: WordNet 3.0. Gerekenler: espeak-ng, pip nltk, apt dict-freedict-eng-tur,
WordNet verisi WORDNET_DIR (nltk_data kökü). Üretilen dosya depoda tutulur; yalnızca yeniden üretmek için gerekir."""
import csv, gzip, json, os, re, string, subprocess, collections
import nltk
from wordfreq import zipf_frequency

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = ROOT + '/content'
if os.environ.get('WORDNET_DIR'):
    nltk.data.path.insert(0, os.environ['WORDNET_DIR'])
from nltk.corpus import wordnet as wn

ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
POS = {'noun': 'n', 'verb': 'v', 'adjective': 'adj', 'adverb': 'adv', 'preposition': 'prep', 'conjunction': 'conj',
       'pronoun': 'pron', 'determiner': 'det', 'interjection': 'int', 'number': 'num', 'modal auxiliary': 'modal',
       'be-verb': 'v', 'do-verb': 'v', 'have-verb': 'v', 'infinitive-to': 'part', 'vern': 'v'}

def freedict():
    B = string.ascii_uppercase + string.ascii_lowercase + string.digits + '+/'
    def num(s):
        n = 0
        for c in s: n = n * 64 + B.index(c)
        return n
    data = gzip.open('/usr/share/dictd/freedict-eng-tur.dict.dz').read()
    d = {}
    for line in open('/usr/share/dictd/freedict-eng-tur.index', encoding='utf-8'):
        w, o, n = line.rstrip('\n').split('\t')
        d.setdefault(w.lower(), data[num(o):num(o) + num(n)].decode('utf-8', 'replace'))
    return d

def meaning(entry):
    """İlk iki anlamı temizler."""
    out = []
    for s in re.findall(r'^\d+\.\s*(.+)$', entry, re.M) or entry.split('\n')[1:2]:
        s = re.sub(r'\([^)]*\)', '', s)
        s = re.split(r'\.\s', s)[0]
        s = re.sub(r'\s+', ' ', s).strip(' .;,')
        s = ', '.join([p.strip() for p in s.split(',') if p.strip()][:3])
        if s and len(s) < 60: out.append(s)
        if len(out) == 2: break
    return '; '.join(out)

best = {}
for f in ('cefr-j.csv', 'c1c2.csv'):
    for r in csv.DictReader(open(f'{C}/{f}', encoding='utf-8-sig')):
        h = r['headword'].split('/')[0].strip()
        k = h.lower()
        if k and (k not in best or ORDER.index(r['CEFR']) < ORDER.index(best[k][0])):
            best[k] = (r['CEFR'], h, POS.get(r['pos'], r['pos']))

manual = {}
for lv in ('a1', 'a2', 'b1'):
    for item in open(f'{C}/levels/{lv}.txt', encoding='utf-8').read().replace('\n', ';').split(';'):
        if '=' in item:
            w, tr = item.split('=', 1)
            manual[w.strip().lower()] = tr.strip()

core = {w['w'].lower() for w in json.load(open(ROOT + '/public/content/words.json'))}
fd = freedict()
WNPOS = {'n': 'n', 'v': 'v', 'adj': 'a', 'adv': 'r'}
out, skipped = [], collections.Counter()
for k, (lv, w, pos) in sorted(best.items(), key=lambda kv: (ORDER.index(kv[1][0]), -zipf_frequency(kv[0], 'en'), kv[0])):
    if k in core: continue
    tr, auto = manual.get(k), False
    if not tr:
        tr, auto = meaning(fd.get(k, '')), True
    if not tr:
        skipped[lv] += 1; continue
    item = {'id': k.replace(' ', '-'), 'w': w, 'pos': pos, 'tr': tr, 'lv': lv}
    if auto: item['auto'] = 1
    if pos in WNPOS and len(k) > 2:
        syns = wn.synsets(k.replace(' ', '_'), pos=WNPOS[pos]) if pos != 'adj' else wn.synsets(k, pos='a') + wn.synsets(k, pos='s')
        for s in syns[:3]:
            ex = [e for e in s.examples() if re.search(r'\b' + re.escape(k[:max(3, len(k) - 2)]), e.lower()) and 3 <= len(e.split()) <= 16]
            if ex and 'ex' not in item:
                item['ex'] = ex[0][0].upper() + ex[0][1:] + ('' if ex[0][-1] in '.!?' else '.')
        if syns:
            names = [l.name().replace('_', ' ') for l in syns[0].lemmas() if l.name().lower().replace('_', ' ') != k]
            if names: item['syn'] = ', '.join(names[:3])
            item['def'] = syns[0].definition()
    out.append(item)

def ipa(texts, voice):
    res = []
    for i in range(0, len(texts), 400):
        chunk = texts[i:i + 400]
        r = subprocess.run(['espeak-ng', '-q', '--ipa', '-v', voice], input='\n\n'.join(t + '.' for t in chunk), capture_output=True, text=True, check=True)
        got = [x.strip().replace('_', '') for x in r.stdout.split('\n') if x.strip()]
        if len(got) != len(chunk):
            got = [subprocess.run(['espeak-ng', '-q', '--ipa', '-v', voice, t], capture_output=True, text=True).stdout.strip() for t in chunk]
        res += got
    return res

for key, voice in (('ipaUS', 'en-us'), ('ipaUK', 'en-gb')):
    for item, v in zip(out, ipa([x['w'] for x in out], voice)):
        item[key] = v

json.dump(out, open(ROOT + '/public/content/lex.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
stats = {'total': len(out), 'byLevel': dict(collections.Counter(x['lv'] for x in out)), 'auto': sum(x.get('auto', 0) for x in out),
         'withExample': sum('ex' in x for x in out), 'skippedNoTranslation': dict(skipped),
         'manualUnused': len(set(manual) - {x['w'].lower() for x in out})}
json.dump(stats, open(C + '/report-levels.json', 'w'), indent=1)
print(stats)
