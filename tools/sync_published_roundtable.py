"""Mirror the real Codex-generated report; never replace it with role templates."""
import json
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://youzi-codex-relay.onrender.com/api/roundtable/daily'


def main():
    with urlopen(Request(URL, headers={'User-Agent': 'RoundtableDailySync/1.0'}), timeout=30) as response:
        payload = json.load(response)
    if not payload.get('ok'):
        raise RuntimeError('No completed Codex report; existing report preserved')
    result = payload['result']
    if len(result.get('voices', [])) != 11 or len(result.get('jury', [])) != 28 or len(result.get('extras', [])) != 8 or not result.get('tradeDate'):
        raise RuntimeError('Incomplete report; existing report preserved')
    stamp = result['tradeDate'].replace('-', '')
    date = f'{stamp[:4]}-{stamp[4:6]}-{stamp[6:8]}'
    latest_file = ROOT / 'data/latest.json'
    previous = json.loads(latest_file.read_text('utf-8')) if latest_file.exists() else {}
    market = result.get('market', {})
    if market:
        stats = [{'label': '涨停池', 'value': f"{market['zt_count']} 家"},
                 {'label': '最高连板', 'value': f"{market['max_lianban']} 板"},
                 {'label': '两板及以上', 'value': f"{market['lianban_ge2']} 家"}]
    else:
        stats = previous.get('stats', []) if previous.get('tradeDate') == date else []
    report = {
        'tradeDate': date, 'generatedAt': result['generatedAt'],
        'marketPhase': 'Codex圆桌 · 已生成', 'headline': '11位游资与28位评委全员复盘',
        'intraday':result.get('intraday'), 'jury': result['jury'], 'extras':result['extras'], 'monitor': result.get('monitor'), 'breadth': result.get('breadth'),
        'summary': result['intro'], 'stats': stats,
        'voices': [{'name': v['name'], 'role': '交易框架模拟', 'stance': '模拟',
                    'thesis': v['view'], 'evidence': v['reason'], 'invalidation': v['risk']}
                   for v in result['voices']],
        'verification': ([{'item': item['label'], 'value': item['value'],
                           'source': f"AkShare涨停池 · {date}"} for item in stats]
                         if market else previous.get('verification', []) if previous.get('tradeDate') == date else []),
        'debate': [{'question': x['speaker'] + '回应', 'verdict': '观点交锋',
                   'detail': x['text'], 'split': '框架模拟'} for x in result['debate']],
    }
    latest_file.write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf-8')
    (ROOT / 'data/roundtable.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), 'utf-8')
    if result.get('monitor'):
        (ROOT / 'data/monitor.json').write_text(json.dumps(result['monitor'], ensure_ascii=False, indent=2), 'utf-8')
    print(f'Published Codex snapshot: {date}, 11 voices + 28 jurors + 8 frameworks')


if __name__ == '__main__':
    main()
