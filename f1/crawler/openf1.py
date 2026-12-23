"""讀取 OpenF1 的正賽輪胎與進站資料，依賽季分別存成 f1/data/openf1-<年份>.json。

只讀取尚未存檔的比賽，因此賽季結束後內容即固定。用法：python openf1.py [年份]
"""
import json
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE = 'https://api.openf1.org/v1/'
DATA = Path(__file__).resolve().parent.parent / 'data'
AGENT = 'f1-teardown-bot/1.0 (+https://s1teeey.github.io/f1/)'
COMPOUNDS = ('SOFT', 'MEDIUM', 'HARD', 'INTERMEDIATE', 'WET')
WAIT = timedelta(hours=12)  # 停車秒數於賽後數小時才會補齊


def get(path):
    for attempt in range(4):
        time.sleep(1)
        try:
            with urllib.request.urlopen(urllib.request.Request(BASE + path, headers={'User-Agent': AGENT}), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:  # 該年份沒有資料
                return []
            if attempt == 3 or (e.code != 429 and e.code < 500):
                raise
            time.sleep(15 * (attempt + 1))


def sets(stints):
    """將紀錄整理為實際使用的輪胎。紅旗重新出發會把同一套輪胎拆成兩筆，配方相同且圈數接續者須合併。"""
    out, last = [], {}
    for s in sorted(stints, key=lambda s: (s['driver_number'], s['stint_number'])):
        if s.get('compound') not in COMPOUNDS or s.get('lap_start') is None or (s.get('lap_end') or 0) < s['lap_start']:
            continue
        laps, age, prev = s['lap_end'] - s['lap_start'] + 1, s.get('tyre_age_at_start') or 0, last.get(s['driver_number'])
        if prev and prev['compound'] == s['compound'] and abs(prev['age'] + prev['laps'] - age) <= 1:
            prev['laps'] += laps
        else:
            last[s['driver_number']] = {'compound': s['compound'], 'laps': laps, 'age': age}
            out.append(last[s['driver_number']])
    return out


def race(session, name):
    """一場正賽：各配方的 [套數, 總圈數, 全新套數]，以及每次進站的停車秒數。"""
    key, tyres = session['session_key'], {}
    for s in sets(get(f'stints?session_key={key}')):
        t = tyres.setdefault(s['compound'], [0, 0, 0])
        t[0] += 1
        t[1] += s['laps']
        t[2] += s['age'] == 0
    stops = sorted(p['stop_duration'] for p in get(f'pit?session_key={key}') if p.get('stop_duration'))
    return {'key': key, 'event': name, 'location': session['location'], 'date': session['date_start'][:10], 'tyres': tyres, 'stops': stops}


def main():
    year = int(sys.argv[1]) if len(sys.argv) > 1 else datetime.now(timezone.utc).year
    out = DATA / f'openf1-{year}.json'
    races = json.loads(out.read_text())['races'] if out.exists() else []
    done, limit, added = {r['key'] for r in races}, datetime.now(timezone.utc) - WAIT, 0
    todo = [s for s in get(f'sessions?year={year}&session_name=Race')
            if s['session_key'] not in done and not s.get('is_cancelled') and datetime.fromisoformat(s['date_end']) < limit]
    names = {m['meeting_key']: m['meeting_name'] for m in get(f'meetings?year={year}')} if todo else {}
    for s in todo:
        r = race(s, names.get(s['meeting_key'], s['location']))
        if not r['tyres']:
            print(f'略過 {r["event"]}：尚無輪胎資料')
            continue
        races.append(r)
        added += 1
        print(r['event'], sum(t[0] for t in r['tyres'].values()), '套', len(r['stops']), '次進站')
    if not added:
        print('沒有新資料')
        return
    races.sort(key=lambda r: r['date'])
    DATA.mkdir(exist_ok=True)
    out.write_text(json.dumps({'season': year, 'races': races}, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'已更新：{year} 年，{len(races)} 場')


if __name__ == '__main__':
    main()
