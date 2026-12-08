/**
 * Kakei 家計簿 — Google Apps Script(スプレッドシート用)
 * このファイルは自動生成です。編集は parser.js と gas/server.js で行い、
 * `npm run build:gas` で作り直してください。
 * 使い方は README の「クラウド同期(Google スプレッドシート)」を参照。
 */

// ===== parser.js(仕分け・通知の読み取り。アプリと共通) =====
/* Kakei — 部類(カテゴリ)と仕分け、テキスト解析(Muse連携の中核)。ブラウザとNodeの両方で動きます。 */
(function (root) {
  'use strict';

  /**
   * 初期の部類。words は店名・メモに含まれていたらその部類にするキーワード。
   * invest: true の部類は「支出」ではなく「投資」として別に集計します。
   * 設定画面から追加・名前変更・キーワード編集・削除ができます。
   */
  const DEFAULT_CATEGORIES = {
    expense: [
      { name: '食費', icon: '🍙', words: ['食費', 'ランチ', '昼食', '夕飯', '晩ご飯', '朝食', 'ごはん', 'ご飯', 'カフェ', 'コーヒー', 'スーパー', 'コンビニ', '弁当', '外食', 'パン', '居酒屋', 'マクドナルド', 'スターバックス', 'スタバ', 'ドトール', 'ベローチェ', 'タリーズ', 'セブンイレブン', 'セブン-イレブン', 'ファミリーマート', 'ローソン', 'ミニストップ', 'デイリーヤマザキ', 'ニューデイズ', '成城石井', 'マルエツ', 'イオン', '西友', 'ライフ', 'オーケー', '業務スーパー', '小田急OX', 'オリジン', 'ほっともっと', '吉野家', 'すき家', '松屋', 'サイゼリヤ', 'スシロー', 'くら寿司', '焼肉', 'そば', 'うどん', 'ラーメン', '食堂', 'ビアードパパ', 'まちおか', 'メグリア', 'ウーバーイーツ', 'uber eats', '出前館'] },
      { name: '日用品', icon: '🧻', words: ['日用品', '洗剤', 'ティッシュ', 'ドラッグ', 'マツモトキヨシ', 'クスリ', 'ウエルシア', 'ツルハ', 'スギ薬局', 'ダイソー', 'キャンドゥ', 'セリア', '100均', 'ホームセンター', 'カインズ', 'ニトリ', '無印良品', 'ドン・キホーテ', 'アマゾン', 'amazon'] },
      { name: '交通', icon: '🚃', words: ['交通', '電車', 'バス', 'タクシー', 'ガソリン', '駐車', 'suica', 'pasmo', 'icoca', '新幹線', '高速', 'etc', '乗車券', 'スマートex', 'えきねっと', 'jr東海', 'jr東日本', 'jr西日本', '運賃', 'go タクシー', 'エネオス', 'eneos'] },
      { name: '住居', icon: '🏠', words: ['家賃', '住居', '管理費', '住宅ローン', '更新料'] },
      { name: '光熱・通信', icon: '💡', words: ['電気料金', '電気代', 'ガス代', '東京ガス', '水道', '光熱', 'スマホ代', '携帯', 'docomo', 'ドコモ', 'ソフトバンク', '楽天モバイル', 'ahamo', 'povo', 'uq', 'ワイモバイル', 'ネット回線', 'wifi', 'wi-fi', 'nuro', '九電', '東京電力', '関西電力'] },
      { name: 'サブスク', icon: '🔁', words: ['サブスク', 'netflix', 'spotify', 'prime video', 'プライム会費', 'amazon プライム', 'アマゾンプライム', 'youtube', 'apple.com', 'itunes', 'icloud', 'disney', 'hulu', 'u-next', 'dazn', 'claude', 'anthropic', 'openai', 'chatgpt', 'adobe', 'microsoft', '会員費', '月額'] },
      { name: '娯楽', icon: '🎮', words: ['娯楽', '映画', 'ゲーム', '漫画', 'カラオケ', 'ライブ', '趣味', 'チケット', 'tsutaya', 'カードショップ', 'ポケモン', 'gym', 'ジム', '書店', '本屋', 'ブックオフ', 'アニメイト', 'ローソンチケット', 'チケットぴあ', 'イープラス'] },
      { name: '医療', icon: '💊', words: ['医療', '病院', '歯科', '歯医者', 'クリニック', '医院', '調剤', '整体', '整骨'] },
      { name: '衣服・美容', icon: '👕', words: ['服', '靴', '美容', '美容院', 'ヘアサロン', 'カット', 'ユニクロ', 'gu ', 'zara', 'h&m', 'shein', '化粧', 'コスメ', 'エステ', 'ネイル'] },
      { name: '交際', icon: '🎁', words: ['交際', 'プレゼント', '飲み会', 'お祝い', 'ご祝儀', '香典', 'ギフト'] },
      { name: '旅行・宿泊', icon: '🏨', words: ['旅行', 'ホテル', '宿泊', '旅館', 'じゃらん', '楽天トラベル', '一休', 'booking.com', 'agoda', 'airbnb', 'リッツ', 'アパホテル', '東横イン'] },
      { name: '出張費', icon: '🧳', words: ['出張'] },
      { name: '税金・手数料', icon: '🏛', words: ['税', 'eltax', '国民年金', '国民健康保険', '保険料', '手数料', '年会費', '参加費', '遅延損害金', '利息', 'ふるさと納税'] },
      { name: '投資', icon: '📈', invest: true, words: ['投資', 'ideco', 'イデコ'] },
      { name: 'カード投資', icon: '💳', invest: true, words: ['カード投資', 'カード積立', '投信積立', '積立', '証券', 'nisa', 'つみたて'] },
      { name: 'その他', icon: '📦', words: [] },
    ],
    income: [
      { name: '給料', icon: '💴', words: ['給料', '給与', '月給', 'ボーナス', '賞与'] },
      { name: '副業', icon: '💼', words: ['副業', '報酬', '売上', '謝礼'] },
      { name: '投資収益', icon: '📊', words: ['配当', '分配金', '利金', '売却益'] },
      { name: 'その他収入', icon: '➕', words: ['収入', '入金', '返金', 'お小遣い', 'ポイント', 'キャッシュバック'] },
    ],
  };

  /** カード会社の「業種」欄 → 部類(店名で決まらなかったときに使う) */
  const SUB_MAP = [
    ['スーパーマーケット', '食費'], ['ジハンキ', '食費'], ['自販機', '食費'], ['ケンバイキ', '食費'], ['コンビニエンス', '食費'], ['食料品', '食費'], ['飲食店', '食費'], ['レストラン', '食費'],
    ['薬局', '日用品'], ['ドラッグ', '日用品'], ['ホームセンター', '日用品'], ['ディスカウント', '日用品'],
    ['宿泊', '旅行・宿泊'], ['旅行代理店', '旅行・宿泊'], ['運賃', '交通'], ['交通', '交通'], ['ガソリン', '交通'],
    ['税/公的', '税金・手数料'], ['公的費用', '税金・手数料'], ['カード・サービス', '税金・手数料'], ['保険', '税金・手数料'],
    ['美容院', '衣服・美容'], ['エステ', '衣服・美容'], ['洋品店', '衣服・美容'], ['衣料', '衣服・美容'],
    ['趣味', '娯楽'], ['玩具', '娯楽'], ['レコード', '娯楽'], ['ビデオ', '娯楽'], ['入場料', '娯楽'], ['書籍', '娯楽'],
    ['設備利用費', '光熱・通信'], ['電気', '光熱・通信'], ['医療', '医療'], ['病院', '医療'],
  ];

  const INCOME_HINTS = ['収入', '入金', '給料', '給与', 'ボーナス', '賞与', '副業', '報酬', '売上', '配当', '+'];
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const norm = (s) => String(s || '').normalize('NFKC').toLowerCase();
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function findCategory(type, name, cats = DEFAULT_CATEGORIES) {
    return (cats[type] || []).find((c) => c.name === name);
  }
  function fallbackCategory(type, cats = DEFAULT_CATEGORIES) {
    const list = cats[type] || [];
    const other = list.find((c) => /その他/.test(c.name));
    return (other || list[list.length - 1] || { name: type === 'income' ? 'その他収入' : 'その他' }).name;
  }

  /**
   * 仕分け: (1) 学習した店名ルール (2) 部類のキーワード(最も長く一致したもの) (3) カード会社の業種 (4) その他
   * @param {string} type 'expense' | 'income'
   * @param {string} text 店名やメモ
   * @param {object} [opt] { cats, rules: {店名: 部類}, sub: 業種 }
   */
  function guessCategory(type, text, opt = {}) {
    const cats = opt.cats || DEFAULT_CATEGORIES;
    const t = norm(text);
    if (opt.rules) {
      let best = null;
      for (const [key, cat] of Object.entries(opt.rules)) {
        const k = norm(key);
        if (k && t.includes(k) && findCategory(type, cat, cats) && (!best || k.length > best[0].length)) best = [k, cat];
      }
      if (best) return best[1];
    }
    let best = null;
    for (const c of cats[type] || []) {
      for (const w of c.words || []) {
        const k = norm(w).trim();
        if (k && t.includes(k) && (!best || k.length > best[0])) best = [k.length, c.name];
      }
    }
    if (best) return best[1];
    if (opt.sub && type === 'expense') {
      const s = norm(opt.sub);
      for (const [w, cat] of SUB_MAP) if (s.includes(norm(w)) && findCategory(type, cat, cats)) return cat;
    }
    return fallbackCategory(type, cats);
  }

  /** 明細の店名を読みやすく(全角英数→半角、末尾の「東京都 港区」などを除く) */
  function cleanMerchant(s) {
    return String(s || '').normalize('NFKC')
      .replace(/\s+[-−‐]?\s*(北海道|東京都|(京都|大阪)府|[^\s]{2,3}県)(\s.*)?$/, '')
      .replace(/\s+/g, ' ').trim();
  }
  /** 学習ルールのキー: 支店名などを除いた店名の先頭部分 */
  function merchantKey(s) {
    const m = cleanMerchant(s);
    const first = m.split(' ')[0];
    return first.length >= 3 ? first : m;
  }

  /** "1,200" "1200円" "¥1200" "1.2万" "3千" → 数値 */
  function parseAmount(token) {
    const s = String(token).replace(/[,，¥￥円\s]/g, '').replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
    const m = s.match(/^[+＋-]?(\d+(?:\.\d+)?)(万|千)?$/);
    if (!m) return null;
    let v = parseFloat(m[1]);
    if (m[2] === '万') v *= 10000;
    if (m[2] === '千') v *= 1000;
    return Math.round(v);
  }

  /** "今日" "昨日" "一昨日" "11/20" "2026-11-20" → YYYY-MM-DD */
  function parseDate(token, now) {
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const rel = { '今日': 0, 'きょう': 0, '昨日': -1, 'きのう': -1, '一昨日': -2, 'おととい': -2 };
    if (token in rel) { base.setDate(base.getDate() + rel[token]); return ymd(base); }
    let m = token.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/);
    if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
    m = token.match(/^(\d{1,2})[/月](\d{1,2})日?$/);
    if (m) {
      const d = new Date(now.getFullYear(), +m[1] - 1, +m[2]);
      if (d > now) d.setFullYear(d.getFullYear() - 1); // 未来日付なら前年とみなす
      return ymd(d);
    }
    return null;
  }

  /**
   * 1行のテキストを記録に変換します。
   * 例: "ランチ 850" / "昨日 電車 220" / "給料 25万" / "11/20 コンビニ 540円 日用品"
   * @returns {{type,amount,category,memo,date}|null}
   */
  function parseLine(line, now = new Date(), opt = {}) {
    const cats = opt.cats || DEFAULT_CATEGORIES;
    const raw = String(line || '').trim();
    if (!raw) return null;
    const tokens = raw.replace(/　/g, ' ').split(/\s+/);
    let amount = null, date = null, type = null, category = null;
    const rest = [];
    for (const tk of tokens) {
      if (tk === '収入') { type = 'income'; continue; }
      if (tk === '支出') { type = 'expense'; continue; }
      const d = date ? null : parseDate(tk, now);
      if (d) { date = d; continue; }
      const a = amount === null ? parseAmount(tk) : null;
      if (a !== null && a > 0) { amount = a; if (/^[+＋]/.test(tk)) type = 'income'; continue; }
      const cat = findCategory('expense', tk, cats) ? ['expense', tk] : findCategory('income', tk, cats) ? ['income', tk] : null;
      if (cat && !category) { type = type || cat[0]; category = cat[1]; continue; }
      rest.push(tk);
    }
    if (!amount) return null;
    const memo = rest.join(' ');
    if (!type) type = INCOME_HINTS.some((w) => raw.includes(w)) ? 'income' : 'expense';
    if (!category || !findCategory(type, category, cats)) category = guessCategory(type, memo || raw, opt);
    return { type, amount, category, memo, date: date || ymd(now) };
  }

  /** Museからの JSON(オブジェクト/配列/{entries:[]})を正規化します。 */
  function normalizeEntry(obj, now = new Date(), opt = {}) {
    const cats = opt.cats || DEFAULT_CATEGORIES;
    if (!obj || typeof obj !== 'object') return null;
    const amountRaw = obj.amount ?? obj.金額 ?? obj.price;
    let amount = typeof amountRaw === 'number' ? amountRaw : parseAmount(String(amountRaw ?? ''));
    if (!amount || !isFinite(amount)) return null;
    let type = obj.type === 'income' || obj.type === '収入' ? 'income' : obj.type === 'expense' || obj.type === '支出' ? 'expense' : null;
    if (amount < 0) { amount = -amount; type = type || 'expense'; }
    const memo = String(obj.memo ?? obj.メモ ?? obj.note ?? obj.description ?? '').slice(0, 60);
    let category = String(obj.category ?? obj.カテゴリ ?? obj.部類 ?? '');
    if (!type) type = findCategory('income', category, cats) ? 'income' : 'expense';
    if (!findCategory(type, category, cats)) category = guessCategory(type, `${category} ${memo}`, opt);
    const dateStr = obj.date ?? obj.日付;
    const date = (dateStr && parseDate(String(dateStr).slice(0, 10), now)) || ymd(now);
    return { type, amount: Math.round(amount), category, memo, date };
  }

  /** JSON でもテキスト(1行1件)でも受け付けます。 */
  function parseBulk(text, now = new Date(), opt = {}) {
    const s = String(text || '').trim();
    if (!s) return [];
    if (/^[[{]/.test(s)) {
      try {
        let data = JSON.parse(s);
        if (data && !Array.isArray(data)) data = data.entries || data.transactions || [data];
        return data.map((o) => normalizeEntry(o, now, opt)).filter(Boolean);
      } catch (_) { /* テキストとして扱う */ }
    }
    return s.split(/\r?\n/).map((l) => l.replace(/^[-*・]\s*/, '')).map((l) => parseLine(l, now, opt)).filter(Boolean);
  }

  // ---------------------------------------------------------------------------
  // カード利用通知(メール・プッシュ通知)の読み取り
  // ---------------------------------------------------------------------------
  const ISSUERS = [
    [/american\s*express|アメリカン・?エキスプレス|amex|アメックス/i, 'AMEX'],
    [/楽天カード|rakuten card/i, '楽天カード'],
    [/三井住友|vpass|olive/i, '三井住友カード'],
    [/\bjcb\b|my\s*jcb/i, 'JCB'],
    [/セゾン|saison/i, 'セゾン'],
    [/エポス|epos/i, 'エポス'],
    [/dカード|d\s*card/i, 'dカード'],
    [/paypayカード|paypay\s*card/i, 'PayPayカード'],
    [/イオンカード|aeon/i, 'イオンカード'],
    [/ビューカード|view\s*card/i, 'ビューカード'],
    [/オリコ|orico/i, 'オリコ'],
    [/au\s*pay\s*カード/i, 'au PAYカード'],
  ];
  const LABEL_END = '[\\s:：】\\]）)＝=]*';
  const field = (text, labels) => {
    for (const l of labels) {
      // 1行に「ご利用先: X ご利用金額: Y」と続く場合は次の「〇〇:」の手前まで
      const m = text.match(new RegExp('(?:' + l + ')' + LABEL_END + '([^\\n]+?)(?=\\s+[^\\s:：]{2,12}\\s*[:：]|\\n|$)'));
      if (m && m[1].trim()) return m[1].trim();
    }
    return '';
  };

  /**
   * カード会社からの利用通知の本文 → 記録。読めなければ null。
   * 例: 「【楽天カード】カード利用お知らせメール ■利用日: 2026/12/08 ■利用先: セブン-イレブン ■利用金額: 1,234 円」
   *     「セブンイレブンで1,234円のご利用がありました」
   */
  function parseNotification(input, now = new Date(), opt = {}) {
    const text = String(input || '').normalize('NFKC').replace(/\r/g, '').replace(/[■□◆◇●○]\s*(?=[^\s]{2,8}\s*[:：])/g, '\n');
    if (!text.trim()) return null;

    // 金額
    let amtStr = field(text, ['ご?利用金額', 'お?支払い?金額', 'ご請求金額', '決済金額', 'ご?利用額', '金額']);
    let m = amtStr.match(/[-−]?\s*[¥]?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\s*円)?/);
    if (!m) m = text.match(/[¥]\s*(\d{1,3}(?:,\d{3})+|\d+)/) || text.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*円/);
    if (!m) return null;
    let amount = parseInt(m[1].replace(/,/g, ''), 10);
    if (!amount) return null;

    // 日付(なければ今日)
    let date = null;
    const dateStr = field(text, ['ご?利用日時', 'ご?利用日', '利用日時', '決済日時', 'お取引日', '日時']) || text;
    let d = dateStr.match(/(\d{4})\s*[/年.-]\s*(\d{1,2})\s*[/月.-]\s*(\d{1,2})/);
    if (d) date = `${d[1]}-${pad(+d[2])}-${pad(+d[3])}`;
    else if ((d = dateStr.match(/(\d{1,2})\s*[/月]\s*(\d{1,2})\s*日?/))) date = parseDate(`${+d[1]}/${+d[2]}`, now);
    if (!date) date = ymd(now);

    // 利用先
    let merchant = field(text, ['ご?利用先', 'ご?利用店舗', 'ご?利用店名', '加盟店名?', 'ご?利用場所', '店舗名', 'お店', 'ご利用内容', '利用内容', 'お支払い先', '支払先']);
    if (!merchant) {
      const mm = text.match(/([^\n。、]+?)\s*(?:にて|で)\s*[¥]?\s*[\d,]+\s*円?\s*の(?:ご)?(?:利用|お支払い|決済)/);
      if (mm) merchant = mm[1].replace(/^.*[:：]\s*/, '').replace(/^.*(?:カード|様)[\s、,]*/, '');
    }
    merchant = cleanMerchant(merchant.replace(/\s*(様|です|でした)\s*$/, '')).slice(0, 60);

    // カード会社・利用者・取消
    const issuer = (ISSUERS.find(([re]) => re.test(text)) || [null, 'カード'])[1];
    const holder = field(text, ['ご?利用者', 'カード利用者', 'ご利用カード']).replace(/様$/, '').trim().slice(0, 20);
    if (/取消|取り消し|キャンセル|返品|返金/.test(text)) amount = -amount;

    const category = guessCategory('expense', merchant || text, opt);
    return { type: 'expense', amount, category, memo: merchant, date, src: issuer, holder: holder && !/^(本人|ご本人)$/.test(holder) ? holder : undefined, status: 'notified' };
  }

  const api = {
    DEFAULT_CATEGORIES, CATEGORIES: DEFAULT_CATEGORIES, SUB_MAP,
    defaultCategories: () => clone(DEFAULT_CATEGORIES),
    parseLine, parseBulk, parseAmount, parseDate, normalizeEntry, guessCategory, findCategory, fallbackCategory,
    cleanMerchant, merchantKey, ymd, parseNotification,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KakeiParser = api;
})(typeof window !== 'undefined' ? window : globalThis);

// ===== gas/server.js =====
/* Kakei クラウド(Google Apps Script)
 *
 * スプレッドシートに家計データを保存し、次の2つの窓口を持ちます。
 *  - Muse などからの「カード利用通知」の受け付け(action=notify)
 *  - Kakei アプリとの同期(action=sync)
 *
 * シート:
 *  記録     … 1行1件の記録(削除した記録も deleted=TRUE で残し、端末間で削除を同期)
 *  設定     … 予算・部類・覚えた仕分け(JSON)
 *  受信ログ … 受け取った通知の本文と結果(同じ通知を二重に記録しないためにも使用)
 */

var SHEET_ENTRIES = '記録';
var SHEET_SETTINGS = '設定';
var SHEET_LOG = '受信ログ';
var COLS = ['id', 'date', 'type', 'amount', 'category', 'memo', 'src', 'holder', 'status', 'createdAt', 'updatedAt', 'deleted'];
var LOG_COLS = ['受信日時', 'ハッシュ', '結果', '記録ID', '本文'];

/** 最初に1回だけ実行: シートを作り、接続用のトークンを発行してログに表示します。 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheets_(ss);
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TOKEN');
  if (!token) {
    token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
    props.setProperty('TOKEN', token);
  }
  Logger.log('Kakei の準備ができました。\nトークン: ' + token + '\n(このトークンは Kakei アプリの「クラウド同期」に入力します。他人に見せないでください)');
  return token;
}

/** トークンを作り直したいとき(漏れた可能性があるとき)に実行します。 */
function resetToken() {
  PropertiesService.getScriptProperties().deleteProperty('TOKEN');
  return setup();
}

function doGet(e) {
  return respond_(handle_((e && e.parameter) || {}));
}

function doPost(e) {
  var body = {};
  var raw = e && e.postData ? e.postData.contents : '';
  try { body = JSON.parse(raw); } catch (err) { body = { text: raw }; }
  if (!body || typeof body !== 'object') body = { text: String(raw) };
  var p = {};
  var k;
  var q = (e && e.parameter) || {};
  for (k in q) p[k] = q[k];
  for (k in body) p[k] = body[k];
  return respond_(handle_(p));
}

function handle_(p) {
  try {
    var token = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!token) return { ok: false, error: 'setup がまだ実行されていません' };
    if (String(p.token || '') !== token) return { ok: false, error: 'トークンが違います' };
    var action = p.action || (p.text ? 'notify' : 'ping');
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      ensureSheets_(ss);
      if (action === 'ping') return { ok: true, serverTime: Date.now(), count: readEntries_(ss).length };
      if (action === 'notify') return notify_(ss, p);
      if (action === 'add') return add_(ss, p);
      if (action === 'sync') return sync_(ss, p);
      return { ok: false, error: '不明な action: ' + action };
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}

function respond_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------------------
// 通知の受け付け
// ---------------------------------------------------------------------------
function notify_(ss, p) {
  var texts = [].concat(p.text || []).map(String).filter(function (t) { return t.trim(); });
  if (!texts.length) return { ok: false, error: 'text が空です' };
  var settings = readSettings_(ss).data || {};
  var opt = { cats: settings.categories, rules: settings.rules };
  var log = ss.getSheetByName(SHEET_LOG);
  var known = {};
  if (log.getLastRow() > 1) log.getRange(2, 2, log.getLastRow() - 1, 1).getValues().forEach(function (r) { known[r[0]] = true; });
  var now = new Date();
  var results = [];
  var adds = [];
  texts.forEach(function (text) {
    var hash = hash_(text.normalize('NFKC').replace(/\s+/g, ''));
    if (known[hash]) { results.push({ duplicate: true, message: 'この通知はすでに記録済みです' }); return; }
    var e = KakeiParser.parseNotification(text, tokyoNow_(now), opt);
    if (!e) {
      log.appendRow([stamp_(now), hash, '読み取れず', '', text.slice(0, 2000)]);
      results.push({ ok: false, message: '金額を読み取れませんでした' });
      return;
    }
    e.id = newId_();
    known[hash] = true;
    adds.push(e);
    log.appendRow([stamp_(now), hash, '記録', e.id, text.slice(0, 2000)]);
    results.push({ ok: true, entry: e, message: '記録しました: ' + e.category + ' ' + yen_(e.amount) + (e.memo ? ' ' + e.memo : '') + '(' + e.date.slice(5).replace('-', '/') + ')' });
  });
  if (adds.length) upsert_(ss, adds);
  var first = results[0] || {};
  return { ok: results.some(function (r) { return r.ok || r.duplicate; }), message: results.map(function (r) { return r.message; }).join('\n'), entry: first.entry, duplicate: !!first.duplicate, results: results };
}

/** JSON やテキスト(1行1件)での追加。Muse が JSON で送るとき用。 */
function add_(ss, p) {
  var settings = readSettings_(ss).data || {};
  var opt = { cats: settings.categories, rules: settings.rules };
  var input = p.entries !== undefined ? p.entries : p.q;
  var text = typeof input === 'string' ? input : JSON.stringify(input || []);
  var list = KakeiParser.parseBulk(text, tokyoNow_(new Date()), opt).map(function (e) { e.id = newId_(); e.status = 'muse'; return e; });
  if (!list.length) return { ok: false, error: '記録を読み取れませんでした' };
  upsert_(ss, list);
  return { ok: true, count: list.length, entries: list, message: list.length + '件を記録しました' };
}

// ---------------------------------------------------------------------------
// アプリとの同期
//  入力: { since, changes: [記録], deletes: [id], settings?: { data } }
//  出力: { serverTime, entries: since 以降に更新された記録(削除含む), settings }
// ---------------------------------------------------------------------------
function sync_(ss, p) {
  var changes = parseMaybe_(p.changes) || [];
  var deletes = parseMaybe_(p.deletes) || [];
  var since = Number(p.since) || 0;
  var now = Date.now();
  var res = {};

  var tomb = deletes.map(function (id) { return { id: String(id), deleted: true }; });
  if (changes.length || tomb.length) upsert_(ss, changes.concat(tomb));

  var incomingSettings = parseMaybe_(p.settings);
  if (incomingSettings && incomingSettings.data) writeSettings_(ss, incomingSettings.data);

  res.entries = readEntries_(ss).filter(function (e) { return e.updatedAt > since && (since > 0 || !e.deleted); });
  res.settings = readSettings_(ss);
  res.serverTime = now;
  res.ok = true;
  return res;
}

// ---------------------------------------------------------------------------
// シートの読み書き
// ---------------------------------------------------------------------------
function ensureSheets_(ss) {
  var sh = ss.getSheetByName(SHEET_ENTRIES);
  if (!sh) {
    sh = ss.insertSheet(SHEET_ENTRIES);
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:L').setNumberFormat('@'); // 日付などを勝手に変換させない
  }
  if (!ss.getSheetByName(SHEET_SETTINGS)) {
    var st = ss.insertSheet(SHEET_SETTINGS);
    st.getRange('A:B').setNumberFormat('@');
    st.getRange(1, 1, 2, 2).setValues([['data', ''], ['updatedAt', '0']]);
  }
  if (!ss.getSheetByName(SHEET_LOG)) {
    var lg = ss.insertSheet(SHEET_LOG);
    lg.getRange('A:E').setNumberFormat('@');
    lg.getRange(1, 1, 1, LOG_COLS.length).setValues([LOG_COLS]).setFontWeight('bold');
    lg.setFrozenRows(1);
  }
}

function readRows_(ss) {
  var sh = ss.getSheetByName(SHEET_ENTRIES);
  var n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, COLS.length).getValues() : [];
}

function rowToEntry_(r) {
  var e = {};
  COLS.forEach(function (c, i) { e[c] = r[i]; });
  e.id = String(e.id);
  e.date = String(e.date);
  e.amount = Number(e.amount) || 0;
  e.createdAt = Number(e.createdAt) || 0;
  e.updatedAt = Number(e.updatedAt) || 0;
  e.deleted = e.deleted === true || String(e.deleted).toUpperCase() === 'TRUE';
  ['memo', 'src', 'holder', 'status', 'category', 'type'].forEach(function (k) { e[k] = e[k] === '' || e[k] === null ? undefined : String(e[k]); });
  return e;
}

function readEntries_(ss) {
  return readRows_(ss).filter(function (r) { return r[0] !== ''; }).map(rowToEntry_);
}

/** id で上書き、なければ追加。更新時刻はサーバーの時計で付けます。 */
function upsert_(ss, list) {
  var sh = ss.getSheetByName(SHEET_ENTRIES);
  var rows = readRows_(ss);
  var index = {};
  rows.forEach(function (r, i) { index[String(r[0])] = i; });
  var now = Date.now();
  var appended = [];
  list.forEach(function (e, k) {
    if (!e || !e.id) return;
    var id = String(e.id);
    var i = index[id];
    var base = i !== undefined ? rowToEntry_(rows[i]) : {};
    var merged = {};
    COLS.forEach(function (c) { merged[c] = e[c] !== undefined ? e[c] : base[c]; });
    merged.id = id;
    merged.createdAt = merged.createdAt || now;
    merged.updatedAt = now + k / 1000; // 同時刻でも順序がつくように
    merged.deleted = !!e.deleted;
    var row = COLS.map(function (c) {
      var v = merged[c];
      if (v === undefined || v === null) return '';
      if (c === 'deleted') return v ? 'TRUE' : 'FALSE';
      return String(v);
    });
    if (i !== undefined) rows[i] = row;
    else { index[id] = rows.length + appended.length; appended.push(row); }
  });
  var all = rows.concat(appended);
  if (all.length) sh.getRange(2, 1, all.length, COLS.length).setValues(all);
}

function readSettings_(ss) {
  var v = ss.getSheetByName(SHEET_SETTINGS).getRange(1, 2, 2, 1).getValues();
  var data = null;
  try { data = v[0][0] ? JSON.parse(String(v[0][0])) : null; } catch (err) { data = null; }
  return { data: data, updatedAt: Number(v[1][0]) || 0 };
}

function writeSettings_(ss, data) {
  ss.getSheetByName(SHEET_SETTINGS).getRange(1, 2, 2, 1).setValues([[JSON.stringify(data)], [String(Date.now())]]);
}

// ---------------------------------------------------------------------------
// 小物
// ---------------------------------------------------------------------------
function parseMaybe_(v) {
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch (err) { return null; }
}
function newId_() {
  return Date.now().toString(36) + Utilities.getUuid().replace(/-/g, '').slice(0, 6);
}
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function yen_(n) {
  return (n < 0 ? '−¥' : '¥') + Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
/** 日本時間の「今」(Apps Script のタイムゾーン設定に関係なく日付を合わせる) */
function tokyoNow_(d) {
  var s = Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy-MM-dd-HH-mm');
  var a = s.split('-').map(Number);
  return new Date(a[0], a[1] - 1, a[2], a[3], a[4]);
}
function stamp_(d) {
  return Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss');
}
