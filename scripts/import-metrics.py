# Adds Average Views and Average Engagement Rate to lib/data/bloggers.json from the creator-search
# exports in dataset_influncer/ (TikTok, Instagram, YouTube). Rows are matched to library bloggers by
# platform + username (then by display name). Other fields, avatars included, are left as they are.
# Usage: python scripts/import-metrics.py [folder]   (default: dataset_influncer)
import glob, json, os, re, sys, unicodedata

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "lib", "data", "bloggers.json")
FOLDER = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "dataset_influncer")
PLATFORM = {"TikTok": "tiktok", "Instagram": "instagram", "YouTube": "youtube"}


def norm(s):
    s = unicodedata.normalize("NFKC", str(s or "")).lower()
    return re.sub(r"[^\w一-鿿]", "", s)


def num(v):
    try:
        return float(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


rows = []
for path in sorted(glob.glob(os.path.join(FOLDER, "*.xlsx"))):
    name = os.path.basename(path)
    if name.startswith("~$") or "关键词库" in name:
        continue
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    for ws in wb.worksheets:
        it = ws.iter_rows(values_only=True)
        head = [str(h) for h in next(it, [])]
        if "Average Views" not in head and "平均播放量" not in head:
            continue
        for r in it:
            d = dict(zip(head, r))
            pick = lambda *ks: next((d[k] for k in ks if d.get(k) not in (None, "")), None)
            if not pick("用户名", "Username"):
                continue
            rows.append({
                "file": name,
                "platform": PLATFORM.get(pick("平台", "Platform")),
                "user": pick("用户名", "Username"),
                "name": pick("达人名称", "Creator Name"),
                "views": num(pick("平均播放量", "Average Views")),
                "er": num(pick("平均互动率", "Average Engagement Rate")),
            })

data = json.load(open(OUT, encoding="utf-8"))
matched, unmatched = {}, []
for r in rows:
    cands = [b for b in data["bloggers"] if b["platform"] == r["platform"]]
    hit = next((b for b in cands if norm(b["handle"]) == norm(r["user"])), None) or next(
        (b for b in cands if norm(r["name"]) and norm(b["name"]) == norm(r["name"])), None
    )
    if not hit:
        unmatched.append(r)
        continue
    if r["views"] is not None:
        hit["avgViews"] = round(r["views"])
    if r["er"] is not None:
        hit["avgEngagementRate"] = round(r["er"], 4)
    hit["metricsSource"] = r["file"]
    matched[hit["id"]] = hit

json.dump(data, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
missing = [b for b in data["bloggers"] if b["id"] not in matched]
print(f"{len(rows)} rows read, {len(matched)} bloggers updated, {len(unmatched)} rows not in the library")
for r in unmatched:
    print("  row not matched:", r["platform"], r["user"], r["name"])
print(f"{len(missing)} library bloggers have no row:", ", ".join(f"{b['id']} {b['platform']} {b['handle']}" for b in missing))
