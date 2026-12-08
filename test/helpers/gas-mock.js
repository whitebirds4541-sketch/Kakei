// Google Apps Script の最小限のまね。gas/Kakei.gs を Node で動かしてテストするために使います。
const vm = require('vm');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
// 利用者が実際に貼り付ける gas/Kakei.gs をそのまま動かす
const GAS_CODE = () => fs.readFileSync(path.join(__dirname, '../../gas/Kakei.gs'), 'utf8');

function colIndex(a1) { let n = 0; for (const ch of a1) n = n * 26 + (ch.charCodeAt(0) - 64); return n; }

class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  getLastRow() { return this.rows.length; }
  setFrozenRows() {}
  appendRow(r) { this.rows.push(r.map((v) => (v === undefined ? '' : v))); }
  getRange(a, b, c, d) {
    if (typeof a === 'string') { // 'A:L' 形式(書式設定にだけ使う)
      const [s, e] = a.split(':');
      return this.range(1, colIndex(s), Math.max(1, this.rows.length), colIndex(e) - colIndex(s) + 1);
    }
    return this.range(a, b, c || 1, d || 1);
  }
  range(r, c, nr, nc) {
    const sh = this;
    const api = {
      setNumberFormat: () => api,
      setFontWeight: () => api,
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => {
        const row = sh.rows[r - 1 + i] || [];
        const v = row[c - 1 + j];
        return v === undefined ? '' : v;
      })),
      setValues: (vals) => {
        vals.forEach((row, i) => {
          const target = (sh.rows[r - 1 + i] ||= []);
          row.forEach((v, j) => { target[c - 1 + j] = v; });
        });
        for (let i = 0; i < sh.rows.length; i++) sh.rows[i] ||= [];
        return api;
      },
    };
    return api;
  }
}

function createGasEnv({ code = GAS_CODE() } = {}) {
  const sheets = {};
  const props = {};
  const ss = {
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => (sheets[n] = new Sheet(n)),
  };
  const logs = [];
  const context = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Logger: { log: (m) => logs.push(m) },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (s) => ({ content: s, setMimeType() { return this; }, getContent() { return s; } }),
    },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { MD5: 'md5' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => [...crypto.createHash(alg).update(s, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
      formatDate: (d, tz, fmt) => {
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
        return fmt.replace('yyyy', parts.year).replace('MM', parts.month).replace('dd', parts.day).replace('HH', parts.hour).replace('mm', parts.minute).replace('ss', parts.second);
      },
    },
  };
  vm.createContext(context);
  vm.runInContext(code, context, { filename: 'Kakei.gs' });
  const call = (fn, arg) => JSON.parse(context[fn](arg).getContent());
  return {
    context, ss, sheets, props, logs,
    get: (params) => call('doGet', { parameter: params }),
    post: (body, params = {}) => call('doPost', { parameter: params, postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }),
  };
}

module.exports = { createGasEnv };
