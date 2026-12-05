// Keyword matching on the 博主美食关键词库 (§6.2 v0.3).
// A campaign is described by a few words from the library's vocabulary. Each blogger is scored by how
// much of that weight their tagged keywords cover. Rare words count more (IDF), dishes count most.
// Every hit carries the library's evidence text, so a reason can always be checked. No numbers are invented.

import type { CreatorProfile, KeywordCategory } from "@/types";
import { bloggers, libraryKeywords } from "@/lib/mock/creators";

export const KEYWORD_CATEGORIES: KeywordCategory[] = ["菜品与菜系", "店面类型", "店的环境", "用餐场合", "店的气质", "味道与口感", "份量与价格", "地区"];

/** Dishes say most about fit, then the kind of shop; the rest are hints. */
export const CATEGORY_WEIGHT: Record<KeywordCategory, number> = {
  菜品与菜系: 3,
  店面类型: 2,
  店的环境: 1,
  用餐场合: 1,
  店的气质: 1,
  味道与口感: 1,
  份量与价格: 1,
  地区: 0,
};

export interface VocabWord {
  keyword: string;
  category: KeywordCategory;
  count: number;
  idf: number;
}

const N = bloggers.length;
export const VOCAB: VocabWord[] = libraryKeywords
  .filter((k) => k.category !== "地区")
  .map((k) => ({ keyword: k.keyword, category: k.category, count: k.count, idf: Math.log((N + 1) / (k.count + 1)) + 1 }));
const vocabMap = new Map(VOCAB.map((v) => [v.keyword, v]));
export const vocabWord = (k: string) => vocabMap.get(k);
export const isVocab = (k: string) => vocabMap.has(k);

const weight = (k: string) => {
  const v = vocabMap.get(k);
  return v ? v.idf * CATEGORY_WEIGHT[v.category] : 0;
};

/** What the demo store (一角咖啡, a café in Bangsar) is about, in the library's words. */
export const STORE_KEYWORDS: Record<string, string[]> = {
  "kopi-lane": ["咖啡", "咖啡烘焙店", "甜品冰品", "烘焙面包", "文青文艺"],
};

// Free text (zh / en / ms) → vocabulary words. Used when the model is off, and to check what it returns.
const SYNONYMS: [RegExp, string[]][] = [
  [/咖啡馆|咖啡店|café|cafe|coffee ?shop|kedai kopi/i, ["咖啡", "咖啡烘焙店"]],
  [/咖啡|拿铁|latte|coffee|espresso|手冲|pour[- ]?over|美式|kopi\b/i, ["咖啡"]],
  [/甜品|甜点|蛋糕|冰淇淋|雪糕|dessert|cake|ice ?cream|gelato|kek/i, ["甜品冰品"]],
  [/面包|烘焙|吐司|可颂|bakery|bread|croissant|pastry|roti/i, ["烘焙面包"]],
  [/糕点|娘惹糕|kuih/i, ["传统糕点"]],
  [/奶茶|茶饮|拉茶|bubble ?tea|milk ?tea|teh tarik/i, ["奶茶茶饮"]],
  [/早午餐|brunch/i, ["早餐", "西餐牛排", "咖啡烘焙店"]],
  [/早餐|breakfast|sarapan/i, ["早餐"]],
  [/宵夜|夜宵|supper/i, ["宵夜"]],
  [/新品|新店|开业|开幕|grand ?opening|new (store|outlet|shop)|opening|launch/i, ["新店开业"]],
  [/文青|文艺|艺术|书店|artsy|artisan|aesthetic/i, ["文青文艺"]],
  [/安静|私密|quiet|cosy|cozy|private/i, ["安静私密"]],
  [/打卡|网红|instagrammable|photo ?spot/i, ["网红打卡"]],
  [/约会|情侣|浪漫|date|couple|romantic/i, ["情侣约会"]],
  [/朋友|聚餐|聚会|friends|gathering|hangout/i, ["朋友聚餐"]],
  [/家庭|亲子|家人|family|kids|keluarga/i, ["家庭聚餐"]],
  [/一人食|独自|solo/i, ["一人食"]],
  [/平价|便宜|划算|实惠|学生|affordable|cheap|budget|murah|student/i, ["平价实惠"]],
  [/高档|精致|米其林|fine ?dining|premium|luxury|omakase/i, ["高档精致"]],
  [/份量|大份|portion|generous/i, ["份量足"]],
  [/火锅|steamboat|hotpot|hot ?pot/i, ["火锅"]],
  [/日料|日式|寿司|居酒屋|拉面|japanese|sushi|ramen|izakaya/i, ["日式料理"]],
  [/韩式|韩国|korean/i, ["韩式料理"]],
  [/马来|malay|nasi\b/i, ["马来菜"]],
  [/椰浆饭|nasi lemak/i, ["椰浆饭"]],
  [/海鲜|螃蟹|seafood|crab|prawn/i, ["海鲜"]],
  [/烧烤|烤肉|bbq|barbecue|grill/i, ["烧烤BBQ"]],
  [/汉堡|炸鸡|三明治|burger|fried chicken|sandwich/i, ["汉堡炸鸡"]],
  [/披萨|pizza/i, ["披萨"]],
  [/西餐|牛排|意面|轻食|steak|pasta|western/i, ["西餐牛排"]],
  [/酒吧|酒馆|鸡尾酒|bar\b|cocktail|pub/i, ["酒馆酒吧"]],
  [/点心|早茶|茶楼|dim ?sum/i, ["点心早茶"]],
  [/印度|mamak|indian|banana leaf/i, ["印度南亚菜"]],
  [/香蕉叶/i, ["香蕉叶饭"]],
  [/娘惹|南洋|nyonya|peranakan/i, ["娘惹菜"]],
  [/素食|vegetarian|vegan/i, ["素食"]],
  [/清真|halal/i, ["清真"]],
  [/叻沙|咖喱面|laksa|curry mee/i, ["叻沙咖喱面"]],
  [/榴莲|durian/i, ["榴莲"]],
  [/泰式|泰国|thai|tom ?yum/i, ["泰式料理"]],
  [/越南|vietnam|pho\b/i, ["越南菜"]],
  [/川菜|麻辣|sichuan|mala/i, ["川菜"]],
  [/粤菜|港式|煲仔|cantonese|hong ?kong/i, ["粤菜港式"]],
  [/烧腊|叉烧|烧鹅|char ?siu|roast duck/i, ["烧腊烧味"]],
  [/肉骨茶|bak ?kut ?teh/i, ["肉骨茶"]],
  [/鸡饭|chicken rice/i, ["鸡饭"]],
  [/沙爹|satay/i, ["沙爹烤串"]],
  [/自助|buffet/i, ["自助餐"]],
  [/商场|购物中心|mall/i, ["商场店"]],
  [/夜市|市集|pasar malam|night market/i, ["夜市市集"]],
  [/茶餐室|kopitiam|茶室/i, ["茶餐室"]],
  [/老字号|老店|heritage/i, ["老字号"]],
  [/档口|路边摊|大排档|hawker|stall/i, ["档口路边摊"]],
  [/户外|庭院|露台|outdoor|terrace|garden/i, ["户外庭院"]],
  [/海景|河景|sea ?view|river/i, ["海景河景"]],
  [/复古|老屋|vintage|retro|colonial/i, ["复古老屋"]],
  [/吧台|counter seat/i, ["吧台座位"]],
  [/辣|参巴|spicy|sambal/i, ["辣"]],
  [/冰沙|冷饮|iced|smoothie/i, ["冰品冷饮"]],
  [/酥脆|crispy/i, ["酥脆"]],
  [/现做|现炸|fresh/i, ["现做现炸"]],
  [/排队|人多|热闹|queue|crowded|busy/i, ["热闹人多"]],
  [/烟火气|街坊|neighbourhood|neighborhood/i, ["烟火气街坊"]],
];

/** Vocabulary words found in free text. Exact vocabulary words count too. */
export function keywordsFromText(text: string): string[] {
  const out = new Set<string>();
  for (const v of VOCAB) if (text.includes(v.keyword)) out.add(v.keyword);
  for (const [re, words] of SYNONYMS) if (re.test(text)) words.forEach((w) => out.add(w));
  return sortByWeight(Array.from(out));
}

export function sortByWeight(words: string[]) {
  return Array.from(new Set(words.filter(isVocab))).sort((a, b) => weight(b) - weight(a));
}

export interface KeywordHit {
  keyword: string;
  category: KeywordCategory;
  /** The library's text this keyword was read from. */
  evidence?: string;
}

export interface KeywordScore {
  /** 0–100: share of the wanted weight this blogger covers. */
  score: number;
  hits: KeywordHit[];
}

export function tagsOf(p: CreatorProfile) {
  return new Set(Object.values(p.keywords).flat() as string[]);
}

export function scoreProfile(p: CreatorProfile, wanted: string[]): KeywordScore {
  const words = sortByWeight(wanted);
  const total = words.reduce((s, k) => s + weight(k), 0);
  if (!total) return { score: 0, hits: [] };
  const tags = tagsOf(p);
  const hits: KeywordHit[] = [];
  let got = 0;
  for (const k of words) {
    if (!tags.has(k)) continue;
    got += weight(k);
    hits.push({ keyword: k, category: vocabMap.get(k)!.category, evidence: p.evidence.find(([kw]) => kw === k)?.[1] });
  }
  let score = (100 * got) / total;
  if (p.flags.fewSamples) score *= 0.9;
  return { score: Math.round(score * 10) / 10, hits };
}

/** The few words that say most about a creator: dishes first, then kinds of shop. */
export function headlineKeywords(p: CreatorProfile, n = 3): string[] {
  return [...(p.keywords["菜品与菜系"] ?? []), ...(p.keywords["店面类型"] ?? []), ...(p.keywords["店的气质"] ?? [])].slice(0, n);
}
