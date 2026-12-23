"""每日讀取 FIA 公布的 F1 文件，依賽季分別存成 f1/data/fia-<年份>.json。

網站的研究範圍為 2026 年，只讀取 fia-2026.json。其他賽季的檔案僅供日後使用。

- 引擎用量：最新一站的「PU elements used per driver up to now」
- 升級零件：每一站的「Car Presentation Submissions」

依 FIA robots.txt 的 Crawl-delay，每次請求間隔 10 秒。已讀過的分站不再重複下載。
"""
import html
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import pdfplumber

BASE = 'https://api.fia.com'
INDEX = BASE + '/documents/championships/fia-formula-one-world-championship-14'
DATA = Path(__file__).resolve().parent.parent / 'data'
AGENT = 'f1-teardown-bot/1.0 (+https://s1teeey.github.io/f1/)'
DELAY = 10
VERSION = 1  # 解析規則改變時加一，所有分站會重新讀取

# 文件中的車隊名稱會隨贊助商改變，因此以關鍵字辨識。順序有意義：Racing Bulls 須早於 Red Bull
TEAMS = [('racing bulls', 'Racing Bulls'), ('red bull', 'Red Bull'), ('mclaren', 'McLaren'), ('aston martin', 'Aston Martin'),
         ('williams', 'Williams'), ('haas', 'Haas'), ('alpine', 'Alpine'), ('cadillac', 'Cadillac'), ('audi', 'Audi'),
         ('ferrari', 'Ferrari'), ('mercedes', 'Mercedes')]
# 零件名稱 → 網站的系統代碼。由上而下比對，先符合者優先
SYSTEMS = [('front', r'front wing|\bfwep?\b|nose'), ('wheel_f', r'front (corner|brake|drum|wheel)'), ('wheel_r', r'rear (corner|brake|drum|wheel)'),
           ('susp', r'suspension|wishbone|track ?rod|push ?rod|pull ?rod'), ('rear', r'rear wing|beam ?wing|\brwep?\b|rv[- ]tail'),
           ('floor', r'floor|diffuser|plank|bib|fence'), ('cell', r'halo|cockpit|chassis'), ('pu', r'exhaust|tailpipe'),
           ('trans', r'rear impact|gearbox|\bris\b'), ('cool', r'^cooling|radiator|louvre'),
           ('body', r'sidepod|coke|engine cover|bodywork|mirror|inlet|roll hoop|airbox|camera')]
PU = ['ICE', 'TC', 'EXH', 'MGU-K', 'ES', 'PU-CE', 'PU-ANC']

_last = 0.0


def get(url):
    """下載一個網址，並確保與前次請求相隔 DELAY 秒。"""
    global _last
    for attempt in range(3):
        time.sleep(max(0, _last + DELAY - time.monotonic()))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code < 500 or attempt == 2:
                raise
        except OSError:
            if attempt == 2:
                raise
        finally:
            _last = time.monotonic()


def match(name, table):
    return next((v for k, v in table if k in name.lower()), None)


def system(component):
    c = component.lower()
    return next((s for s, pattern in SYSTEMS if re.search(pattern, c)), 'other')


def events(page):
    """本季分站 [(id, 名稱)]，由新到舊。頁面接續列出前一季，因此名稱重複時即停止。"""
    out = []
    for i, name in re.findall(r'nojs/(\d+)"[^>]*event-title[^>]*>\s*([^<]+?)\s*</a>', page):
        name = html.unescape(name)
        if name in [n for _, n in out]:
            break
        out.append((i, name))
    active = re.search(r'event-title active">\s*([^<]+?)\s*</div>\s*<ul class="[^"]*data-id-(\d+)', page)
    if active:
        name = html.unescape(active[1])
        cut = next((k for k, (_, n) in enumerate(out) if n == name), len(out))
        out = [(active[2], name)] + out[:cut]
    return out


def documents(page):
    return re.findall(r'href="(/system/files/decision-document/[^"]+\.pdf)"', page)


def pick(docs, key):
    """同一文件可能有更正版（_v2），清單由新到舊，取第一份。"""
    return next((BASE + d for d in docs if key in d), None)


def power_units(data):
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        text = '\n'.join(p.extract_text() or '' for p in pdf.pages)
    rows = []
    for line in text.split('\n'):
        m = re.match(r'(\d{1,2})\s+(.+?)((?:\s+\d{1,2}){%d})$' % len(PU), line.strip())
        team = m and match(m[2], TEAMS)
        if not team:
            continue
        rows.append({'no': int(m[1]), 'team': team, 'driver': driver(m[2]), 'use': dict(zip(PU, map(int, m[3].split())))})
    return rows


def driver(cell):
    """「車隊 引擎 車手」連在同一欄，移除車隊與引擎名稱後即為車手。"""
    makers = r'.*\b(?:Mercedes|Ferrari|Ford|Honda|Audi|Cadillac|McLaren|Alpine|Haas|Williams|Bulls|Aramco|GM)\s+'
    return re.sub(makers, '', cell)


def upgrades(data):
    """每隊的升級零件 {車隊: [[零件名稱, 系統代碼], …]}。未提出升級的車隊為空清單。"""
    out, team = {}, None
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for page in pdf.pages:
            text = page.extract_text() or ''
            head = re.search(r'Car Presentation\s*[–-][^\n]*\n([^\n]+)', text)
            if head and match(head[1], TEAMS):
                team = match(head[1], TEAMS)
                out.setdefault(team, [])
            if not team:
                continue
            for table in page.extract_tables():
                for row in table:
                    if len(row) > 1 and re.fullmatch(r'\d{1,2}', (row[0] or '').strip()) and (row[1] or '').strip():
                        name = re.sub(r'\s+', ' ', row[1]).strip()
                        out[team].append([name, system(name)])
    return out


def main():
    page = get(INDEX).decode('utf-8', 'replace')
    found, latest = events(page), documents(page)
    if not found or not latest:
        sys.exit('FIA 頁面格式可能已變更：找不到分站或文件，保留原有資料')
    season = int(re.search(r'decision-document/(\d{4})_', latest[0])[1])
    out = DATA / f'fia-{season}.json'
    old = json.loads(out.read_text()) if out.exists() else {}
    path = re.search(r'value="(/documents/[^"]+/season/season-%d-\d+)"' % season, page)
    if not path:
        sys.exit('FIA 頁面格式可能已變更：找不到本季的網址，保留原有資料')
    keep = old if old.get('version') == VERSION else {}
    done, pu = {e['id']: e for e in keep.get('events', [])}, keep.get('pu')

    for n, (i, name) in enumerate(found):
        need_pu = n < 2 and not (pu and pu['id'] in [x for x, _ in found[:n + 1]])
        if i in done and not need_pu:
            continue
        docs = latest if n == 0 else documents(get(f'{BASE}{path[1]}/event/{urllib.parse.quote(name)}').decode('utf-8', 'replace'))
        docs = [d for d in docs if f'/{season}_' in d]
        url = pick(docs, 'pu_elements_used_per_driver')
        if need_pu and url:
            rows = power_units(get(url))
            if len(rows) >= 18:
                pu = {'id': i, 'event': name, 'url': url, 'rows': rows}
            else:
                print(f'略過 {name} 的引擎用量：僅解析出 {len(rows)} 位車手')
        url = pick(docs, 'car_presentation')
        if i not in done and not url:
            print(f'{name} 尚無升級清單')
        elif i not in done:
            teams = upgrades(get(url))
            if len(teams) >= 8:
                done[i] = {'id': i, 'event': name, 'url': url, 'teams': teams}
                print(name, sum(map(len, teams.values())))
            else:
                print(f'略過 {name} 的升級清單：僅解析出 {len(teams)} 隊')

    new = {'version': VERSION, 'season': season, 'pu': pu, 'events': [done[i] for i, _ in reversed(found) if i in done]}
    if {k: v for k, v in old.items() if k != 'updated'} == new:
        print('沒有新資料')
        return
    new['updated'] = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
    DATA.mkdir(exist_ok=True)
    out.write_text(json.dumps(new, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'已更新：{season} 年，{len(new["events"])} 站')


if __name__ == '__main__':
    main()
