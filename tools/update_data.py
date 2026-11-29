import json
from datetime import datetime, timedelta
from pathlib import Path

import akshare as ak

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "latest.json"


def latest_pool():
    day = datetime.now()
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
    trade_date, pool = latest_pool()
    board_col = next((c for c in pool.columns if "连板" in str(c)), None)
    max_board = int(pool[board_col].max()) if board_col else 1
    multi = int((pool[board_col] >= 2).sum()) if board_col else 0
    count = int(len(pool))
    phase = "强势 / 分歧预期" if count >= 80 else "修复 / 结构轮动" if count >= 40 else "谨慎 / 等待修复"
    report = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    report.update({
        "tradeDate": trade_date,
        "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "marketPhase": phase,
        "headline": f"涨停{count}家、最高{max_board}板：先看前排承接，再决定进攻强度",
        "summary": f"最近交易日涨停池{count}家，最高连板{max_board}板，两板及以上{multi}家。11位框架人物按情绪、主线、龙头、容量和量价结构逐一发言。",
        "stats": [{"label":"涨停池","value":f"{count} 家"},{"label":"最高连板","value":f"{max_board} 板"},{"label":"两板及以上","value":f"{multi} 家"},{"label":"更新时间","value":"17:30"}],
        "verification": [{"item":"涨停广度","value":f"{count} 家","source":"AkShare / 东方财富涨停池"},{"item":"连板高度","value":f"{max_board} 板","source":"AkShare / 东方财富涨停池"},{"item":"连板梯队","value":f"{multi} 家达到2板及以上","source":"公开涨停池字段"}],
    })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()

