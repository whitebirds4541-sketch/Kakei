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
