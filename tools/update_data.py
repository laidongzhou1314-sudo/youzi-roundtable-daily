import json
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import akshare as ak

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "latest.json"
CN_TZ = ZoneInfo("Asia/Shanghai")


def latest_pool():
    day = datetime.now(CN_TZ)
    while day.weekday() >= 5:
        day -= timedelta(days=1)
    for _ in range(12):
        stamp = day.strftime("%Y%m%d")
        try:
            frame = ak.stock_zt_pool_em(date=stamp)
            if frame is not None and not frame.empty:
                return day.strftime("%Y-%m-%d"), frame
        except Exception:
            pass
        day -= timedelta(days=1)
    raise RuntimeError("未取得最近交易日涨停池")


def main():
    now = datetime.now(CN_TZ)
    trade_date, pool = latest_pool()
    board_col = next((c for c in pool.columns if "连板" in str(c)), None)
    max_board = int(pool[board_col].max()) if board_col else 1
    multi = int((pool[board_col] >= 2).sum()) if board_col else 0
    count = int(len(pool))
    phase = "强势 / 分歧预期" if count >= 80 else "修复 / 结构轮动" if count >= 40 else "谨慎 / 等待修复"
    base_evidence = f"涨停池{count}家，最高{max_board}板，两板及以上{multi}家。"
    voices = [
        {"name":"Asking","role":"大势与合力","stance":"积极" if count >= 50 else "观察","thesis":"先看大势、赚钱效应与合力是否同步，再决定进攻强度。","evidence":base_evidence,"invalidation":"涨停溢价转负且量能快速跌回均量下方。"},
        {"name":"92科比","role":"情绪周期","stance":"谨慎","thesis":"把今天放进情绪周期，不把单日修复直接当成主升。","evidence":base_evidence,"invalidation":"最高板与中位股同步出现强亏钱效应。"},
        {"name":"炒股养家","role":"情绪总框架","stance":"积极" if count >= 40 else "谨慎","thesis":"仓位跟随情绪确认，环境好时聚焦前排。","evidence":base_evidence,"invalidation":"跌停扩散且昨日涨停平均溢价转负。"},
        {"name":"赵老哥","role":"龙头连板","stance":"观察","thesis":"只看最强龙头的换手承接，不做后排套利。","evidence":base_evidence,"invalidation":"最高板断板且板块前排无回封。"},
        {"name":"陈小群","role":"总龙头 / 弱转强","stance":"谨慎","thesis":"总龙头要经受分歧换手，缩量一致不宜追。","evidence":base_evidence,"invalidation":"竞价低于预期且开盘30分钟不能转强。"},
        {"name":"著名刺客","role":"主流龙头","stance":"积极" if count >= 60 else "观察","thesis":"只做有板块涨停簇支撑的主流前排。","evidence":base_evidence,"invalidation":"主线退出涨幅前列或涨停簇快速收缩。"},
        {"name":"涅盘重升","role":"恐慌与修复","stance":"观察","thesis":"修复之后等待分歧检验持续性。","evidence":base_evidence,"invalidation":"指数放量滞涨并出现大面积冲高回落。"},
        {"name":"章盟主","role":"大容量趋势","stance":"积极" if count >= 50 else "观察","thesis":"大成交环境优先观察容量核心。","evidence":base_evidence,"invalidation":"成交缩量且容量核心跌破关键均线。"},
        {"name":"小鳄鱼","role":"强势股反包","stance":"谨慎","thesis":"只做有板块共振的反包，不做孤立弱转强。","evidence":base_evidence,"invalidation":"反包股无板块助攻或高开低走。"},
        {"name":"方新侠","role":"容量锁仓","stance":"观察","thesis":"等主线容量核心确认，不做主观预判。","evidence":base_evidence,"invalidation":"主线容量股量价同时转弱。"},
        {"name":"作手新一","role":"量价结构","stance":"谨慎","thesis":"观察放量突破后的回踩承接，拒绝无量加速。","evidence":base_evidence,"invalidation":"回踩放量破位、承接资金消失。"},
    ]
    report = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    report.update({
        "tradeDate": trade_date,
        "generatedAt": now.strftime("%Y-%m-%d %H:%M"),
        "marketPhase": phase,
        "headline": f"涨停{count}家、最高{max_board}板：先看前排承接，再决定进攻强度",
        "summary": f"最近交易日涨停池{count}家，最高连板{max_board}板，两板及以上{multi}家。11位框架人物按情绪、主线、龙头、容量和量价结构逐一发言。",
        "stats": [{"label":"涨停池","value":f"{count} 家"},{"label":"最高连板","value":f"{max_board} 板"},{"label":"两板及以上","value":f"{multi} 家"},{"label":"更新时间","value":"17:30"}],
        "voices": voices,
        "verification": [{"item":"涨停广度","value":f"{count} 家","source":"AkShare / 东方财富涨停池"},{"item":"连板高度","value":f"{max_board} 板","source":"AkShare / 东方财富涨停池"},{"item":"连板梯队","value":f"{multi} 家达到2板及以上","source":"公开涨停池字段"}],
    })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()

