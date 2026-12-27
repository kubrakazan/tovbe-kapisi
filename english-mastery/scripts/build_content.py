#!/usr/bin/env python3
"""Ham içerik dosyalarını doğrulayıp public/content/*.json üretir.
Gerekenler: espeak-ng, pip install wordfreq. CEFR listesi: content/cefr-j.csv."""
import csv, glob, json, re, subprocess, sys, collections, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lab_categories as lab
from wordfreq import zipf_frequency

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C, OUT = ROOT + '/content', ROOT + '/public/content'
os.makedirs(OUT, exist_ok=True)
errors, warnings = [], []

def lines(path):
    with open(path, encoding='utf-8') as f:
        for n, l in enumerate(f, 1):
            l = l.rstrip('\n')
            if l.strip():
                yield n, l

def dump(name, data):
    with open(f'{OUT}/{name}.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

# ---------- kelimeler ----------
def ipa(texts, voice):
    r = subprocess.run(['espeak-ng', '-q', '--ipa', '-v', voice], input='\n\n'.join(t + '.' for t in texts),
                       capture_output=True, text=True, check=True)
    out = [x.strip().replace('_', '') for x in r.stdout.split('\n') if x.strip()]
    if len(out) != len(texts):
        out = [subprocess.run(['espeak-ng', '-q', '--ipa', '-v', voice, t], capture_output=True, text=True).stdout.strip() for t in texts]
    return out

cefr = {}
order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
for r in csv.DictReader(open(C + '/cefr-j.csv', encoding='utf-8-sig')):
    for h in r['headword'].lower().split('/'):
        if h not in cefr or order.index(r['CEFR']) < order.index(cefr[h]):
            cefr[h] = r['CEFR']

themes, by_day, seen = {}, collections.defaultdict(list), {}
for path in sorted(glob.glob(C + '/words/*.txt')):
    day = None
    for n, l in lines(path):
        if l.startswith('#'):
            p = l[1:].strip().split('|')
            day = int(p[0])
            if len(p) > 2:
                themes[day] = {'tr': p[1], 'en': p[2]}
            continue
        p = l.split('|')
        where = f'{os.path.basename(path)}:{n}'
        if len(p) != 10:
            errors.append(f'{where}: 10 alan bekleniyordu, {len(p)} var'); continue
        w, pos, tr, e1, t1, e2, t2, col, syn, ant = p
        key = w.lower()
        if key in seen:
            warnings.append(f'yinelenen kelime atlandı: {w} ({where}; ilki {seen[key]})'); continue
        if not all([w, pos, tr, e1, t1, e2, t2, col]):
            errors.append(f'{where}: boş zorunlu alan ({w})'); continue
        seen[key] = where
        by_day[day].append(dict(w=w, pos=pos, tr=tr, ex=[[e1, t1], [e2, t2]], col=col.split(';'), syn=syn, ant=ant))

words = [x for d in sorted(by_day) for x in by_day[d]]
images = json.load(open(C + '/images.json'))
us, gb = ipa([x['w'] for x in words], 'en-us'), ipa([x['w'] for x in words], 'en-gb')

def stem_found(word, sentences):
    """Örnek cümlede kelimenin (çekimli hâli dahil) geçtiğini kabaca denetler."""
    head = word.lower().split()[0]
    stem = head[:max(3, len(head) - 2)]
    irregular = {'buy':'bought','sell':'sold','pay':'paid','meet':'met','leave':'left','get':'got','go':'went','come':'came','take':'took','give':'gave','bring':'brought','think':'thought','know':'knew','see':'saw','hear':'heard','say':'said','tell':'told','make':'made','do':'did','have':'had','put':'put','keep':'kept','find':'found','lose':'lost','send':'sent','teach':'taught','catch':'caught','wear':'wore','feel':'felt','rise':'rose','fall':'fell','cry':'cried','foot':'feet','tooth':'teeth','child':'child','woman':'women','man':'man','win':'won','begin':'began','become':'became','choose':'chose','fight':'fought','grow':'grew'}
    text = ' '.join(sentences).lower()
    return stem in text or irregular.get(head, '§') in text

for i, x in enumerate(words):
    k = x['w'].lower()
    x['id'] = k.replace(' ', '-')
    x['day'] = i // 40 + 1 if i // 40 < 30 else 30
    x['ipaUS'], x['ipaUK'] = us[i], gb[i]
    x['cefr'] = cefr.get(k) or cefr.get(k.replace('our', 'or')) or cefr.get(k.replace('ise', 'ize')) or None
    x['zipf'] = round(zipf_frequency(k, 'en'), 2)
    if k in images:
        x['img'] = images[k]
    if not stem_found(x['w'], [e[0] for e in x['ex']]):
        warnings.append(f'örnek cümlede kelime bulunamadı: {x["w"]}')
if len(words) < 1200:
    errors.append(f'en az 1200 benzersiz kelime gerekli, {len(words)} var')
dump('words', words)

# ---------- diğer içerikler ----------
def sent(s, where):
    if '=' not in s:
        errors.append(f'{where}: "EN=TR" bekleniyordu: {s}'); return [s, '']
    a, b = s.split('=', 1)
    return [a.strip(), b.strip()]

# Kalıplar: "@gün", "P kalıp|tr|amaç|mantık|roller|kategori[|CEFR]", örnekler, "N ...", "Q ...", "! yanlış>doğru|neden", "? ipucu sorusu=TR"
# content/lab/e*.txt: "#no" ile mevcut kalıba ek örnek, hata ve soru-cevap
def mistake(s, where):
    m = re.fullmatch(r'(.+?)>(.+?)\|(.+)', s)
    if not m:
        errors.append(f'{where}: "yanlış>doğru|açıklama" bekleniyordu: {s}'); return ['', '', '']
    return [x.strip() for x in m.groups()]

def example(l, where):
    en, tr = sent(l, where)
    return {'parts': [s.strip() for s in en.split('/')], 'tr': tr}

patterns, cur, day = [], None, None
for path in sorted(glob.glob(C + '/patterns/*.txt')):
    for n, l in lines(path):
        where = f'{os.path.basename(path)}:{n}'
        if l.startswith('@'):
            day = int(l[1:])
        elif l.startswith('P '):
            p = l[2:].split('|')
            if len(p) not in (6, 7):
                errors.append(f'{where}: kalıp başlığı 6 veya 7 alan olmalı'); continue
            level = p[6] if len(p) == 7 else 'A2' if day <= 10 else 'B1' if day <= 21 else 'B2'
            cur = dict(id=f'p{len(patterns)+1}', day=day, frame=p[0], tr=p[1], use=p[2], logic=p[3], roles=p[4].split(' '),
                       cat=p[5], level=level, ex=[], ans=0)
            patterns.append(cur)
        elif l.startswith(('N ', 'Q ')):
            cur['neg' if l[0] == 'N' else 'q'] = sent(l[2:], where)
        elif l.startswith('! '):
            cur['mistake'] = mistake(l[2:], where)
        elif l.startswith('? '):
            cur['ask'] = sent(l[2:], where)
        else:
            cur['ex'].append(example(l, where))
for path in sorted(glob.glob(C + '/lab/*.txt')):
    for n, l in lines(path):
        where = f'{os.path.basename(path)}:{n}'
        if re.fullmatch(r'#\d+', l):
            cur = patterns[int(l[1:]) - 1]
            cur['ans'] = len(cur['ex'])  # ilk ek örnek, ipucu sorusunun doğal cevabı
        elif l.startswith('! '):
            cur['mistake'] = mistake(l[2:], where)
        elif l.startswith('? '):
            cur['ask'] = sent(l[2:], where)
        else:
            cur['ex'].append(example(l, where))
for i, p in enumerate(patterns):
    name = f'{p["id"]} {p["frame"]}'
    p['topic'] = p['cat']
    if p['day']:
        p['cat'] = lab.BY_ID.get(i + 1) or lab.BY_TOPIC.get(p['topic'])
    if p['cat'] not in lab.ALL:
        errors.append(f'{name}: laboratuvar kategorisi yok ({p["topic"]})')
    for key in ('neg', 'q', 'mistake', 'ask'):
        if key not in p:
            errors.append(f'{name}: {key} eksik')
    if len(p['ex']) < 15:
        errors.append(f'{name}: 15 örnekten az ({len(p["ex"])})')
    for e in p['ex']:
        if len(e['parts']) != len(p['roles']):
            errors.append(f'{name}: parça sayısı rollerle uyuşmuyor: {e["parts"]}')
    same = [s for s, c in collections.Counter(re.sub(r'[^a-z0-9]', '', ''.join(e['parts']).lower()) for e in p['ex']).items() if c > 1]
    if same:
        warnings.append(f'{name}: yinelenen örnek {same}')
dup = [f for f, c in collections.Counter(p['frame'].lower() for p in patterns).items() if c > 1]
if dup:
    errors.append(f'yinelenen kalıplar: {dup}')
total = sum(len(p['ex']) for p in patterns)
if len(patterns) < 300 or total < 4500:
    errors.append(f'en az 300 kalıp ve 4500 örnek gerekli: {len(patterns)} kalıp, {total} örnek')
dump('patterns', patterns)

# Podcastler: "@gün|başlık|konu", "EN=TR" satırları, "? soru|doğru|yanlış|yanlış", "> konuşma sorusu"
pods = []
for path in sorted(glob.glob(C + '/podcasts/*.txt')):
    for n, l in lines(path):
        where = f'{os.path.basename(path)}:{n}'
        if l.startswith('@'):
            d, title, topic = l[1:].split('|')
            pods.append(dict(day=int(d), title=title, topic=topic, lines=[], qs=[], talk=[]))
        elif l.startswith('? '):
            p = l[2:].split('|')
            pods[-1]['qs'].append({'q': p[0], 'opts': p[1:]})  # ilk seçenek doğru; istemci karıştırır
        elif l.startswith('> '):
            pods[-1]['talk'].append(l[2:])
        else:
            pods[-1]['lines'].append(sent(l, where))
# Sahneler: "@gün|başlık|mekân|arka plan|A adı|B adı", "A: EN=TR"
scenes = []
for path in sorted(glob.glob(C + '/scenes/*.txt')):
    for n, l in lines(path):
        where = f'{os.path.basename(path)}:{n}'
        if l.startswith('@'):
            d, title, place, bg, a, b = l[1:].split('|')
            scenes.append(dict(day=int(d), title=title, place=place, bg=bg, speakers=[a, b], lines=[]))
        else:
            scenes[-1]['lines'].append([0 if l[0] == 'A' else 1] + sent(l[3:], where))
for name, items in (('podcasts', pods), ('scenes', scenes)):
    miss = set(range(1, 31)) - {i['day'] for i in items}
    if miss:
        errors.append(f'{name}: eksik günler {sorted(miss)}')
for s in scenes:
    secs = sum(len(t[1].split()) for t in s['lines']) / 2.3 + len(s['lines']) * .4
    s['seconds'] = round(secs)
    if not 20 <= secs <= 90:
        warnings.append(f'sahne süresi 20-90 sn dışında: gün {s["day"]} ({secs:.0f} sn)')
dump('podcasts', pods)
dump('scenes', scenes)
grammar = json.load(open(C + '/grammar.json', encoding='utf-8'))
dump('grammar', grammar)
dump('themes', themes)

# ---------- yeniden kullanım ----------
text = ' '.join([t[1] for s in scenes for t in s['lines']] + [t[0] for p in pods for t in p['lines']]).lower()
tokens = set(re.findall(r"[a-z']+", text))
reused = sum(1 for x in words if x['w'].lower().split()[0] in tokens)

report = {
    'words': len(words), 'wordsPerDay': dict(collections.Counter(x['day'] for x in words)),
    'cefr': dict(collections.Counter(x['cefr'] or 'listede yok' for x in words)),
    'withPhoto': sum('img' in x for x in words), 'patterns': len(patterns), 'patternExamples': sum(len(p['ex']) for p in patterns),
    'podcasts': len(pods), 'scenes': len(scenes), 'grammarTopics': len(grammar),
    'wordsReusedInScenesAndPodcasts': reused, 'errors': errors, 'warnings': warnings,
}
json.dump(report, open(C + '/report.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in report.items() if k not in ('warnings', 'errors', 'wordsPerDay')}, ensure_ascii=False))
print(f'{len(errors)} hata, {len(warnings)} uyarı (content/report.json)')
for e in errors[:30]: print('HATA', e)
sys.exit(1 if errors else 0)
