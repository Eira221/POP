"""Rebuild lib/data/bloggers.json from 博主美食关键词库.xlsx.

    python scripts/import-bloggers.py path/to/博主美食关键词库.xlsx

Reads three sheets: 博主关键词总表 (one row per blogger), 关键词明细 (evidence per keyword),
关键词索引 (the 107 keywords). Nothing is invented: fields the table lacks stay out.
"""
import json, re, sys
from collections import OrderedDict
import openpyxl

SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else "lib/data/bloggers.json"
CATS = ["菜品与菜系", "味道与口感", "份量与价格", "店面类型", "店的环境", "用餐场合", "店的气质", "地区"]
PLATFORM = {"Instagram": "instagram", "TikTok": "tiktok", "YouTube": "youtube", "小红书": "xiaohongshu"}

wb = openpyxl.load_workbook(SRC)
ws = wb["博主关键词总表"]
head = [c.value for c in ws[1]]
col = {h: i for i, h in enumerate(head)}

def handle_of(url, name):
    m = re.search(r"tiktok\.com/@([^/?#]+)", url) or re.search(r"youtube\.com/@([^/?#]+)", url) or re.search(r"instagram\.com/([^/?#]+)", url)
    return m.group(1) if m else name

bloggers, seen = [], set()
for r in range(2, ws.max_row + 1):
    row = [c.value for c in ws[r]]
    if not row[0]:
        continue
    link = ws.cell(r, col["主页链接"] + 1).hyperlink
    url = link.target if link else ""
    name = str(row[col["博主"]]).strip()
    handle = handle_of(url, name)
    base, k = handle, 2
    while handle.lower() in seen:
        handle, k = f"{base}-{k}", k + 1
    seen.add(handle.lower())
    kws = OrderedDict()
    for cat in CATS:
        v = row[col[cat]] or ""
        items = [x.strip() for x in str(v).split("｜") if x.strip()]
        if items:
            kws[cat] = items
    note = (row[col["备注"]] or "").strip()
    bloggers.append({
        "no": int(row[0]),
        "id": f"b{int(row[0]):03d}",
        "platform": PLATFORM[row[col["平台"]]],
        "name": name,
        "handle": handle,
        "url": url,
        "covers": int(row[col["封面数"]] or 0),
        "keywords": kws,
        "note": note,
        "flags": {
            "noSample": "无样本" in note,
            "nonFood": "与餐饮无关" in note,
            "fewSamples": "样本少" in note,
        },
        "evidence": [],
    })

by_key = {(b["platform"], b["name"]): b for b in bloggers}
wd = wb["关键词明细"]
for row in wd.iter_rows(min_row=2, values_only=True):
    if not row[0]:
        continue
    b = by_key.get((PLATFORM[row[1]], str(row[2]).strip()))
    if b:
        text = str(row[5] or "")
        b["evidence"].append([row[3], text if len(text) <= 90 else text[:88] + "…"])

wi = wb["关键词索引"]
keywords = []
for row in wi.iter_rows(min_row=2, values_only=True):
    if row[0]:
        keywords.append({"keyword": row[0], "category": row[1], "count": int(row[2]), "rule": row[7] or ""})

# Keep profile photos (scripts/fetch-avatars.mjs) and view/engagement numbers (scripts/import-metrics.py) across re-imports.
KEEP = ("avatar", "avgViews", "avgEngagementRate", "metricsSource")
try:
    old = {b["id"]: b for b in json.load(open(OUT, encoding="utf-8"))["bloggers"]}
except (OSError, ValueError, KeyError):
    old = {}
for b in bloggers:
    for k in KEEP:
        if old.get(b["id"], {}).get(k) is not None:
            b[k] = old[b["id"]][k]

json.dump({"source": "博主美食关键词库.xlsx", "bloggers": bloggers, "keywords": keywords}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(bloggers)} bloggers, {len(keywords)} keywords, {sum(len(b['evidence']) for b in bloggers)} evidence rows → {OUT}")
