// Apps Script(クラウド側)のテスト。Google の機能はモックで置き換えています。
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createGasEnv } = require('./helpers/gas-mock.js');
const { build } = require('../scripts/build-gas.js');

function ready() {
  const env = createGasEnv();
  const token = env.context.setup();
  return { env, token };
}

test('gas/Kakei.gs は最新のソースからビルドされている', async () => {
  assert.strictEqual(fs.readFileSync(path.join(__dirname, '../gas/Kakei.gs'), 'utf8'), await build(), 'npm run build:gas を実行してください');
});

test('貼り付けで改行が消えても(1行につながっても)動く', () => {
  const code = fs.readFileSync(path.join(__dirname, '../gas/Kakei.gs'), 'utf8').replace(/\r?\n/g, ' ');
  const env = createGasEnv({ code });
  const token = env.context.setup();
  for (const fn of ['setup', 'resetToken', 'doGet', 'doPost']) assert.strictEqual(typeof env.context[fn], 'function', fn);
  const r = env.post({ token, text: '【楽天カード】■利用日: 2026/12/07 ■利用先: セブン-イレブン ■利用金額: 1,234 円' });
  assert.strictEqual(r.entry.amount, 1234);
  assert.strictEqual(r.entry.memo, 'セブン-イレブン');
});

test('setup でシートとトークンができ、トークンなしは拒否', () => {
  const { env, token } = ready();
  assert.match(token, /^[0-9a-f]{40}$/);
  assert.ok(env.sheets['記録'] && env.sheets['設定'] && env.sheets['受信ログ']);
  assert.strictEqual(env.get({ action: 'ping' }).ok, false);
  assert.strictEqual(env.get({ action: 'ping', token: 'wrong' }).error, 'トークンが違います');
  assert.strictEqual(env.get({ action: 'ping', token }).ok, true);
});

test('通知を GET でも POST でも受け付け、同じ通知は二重に記録しない', () => {
  const { env, token } = ready();
  const text = '【楽天カード】カード利用お知らせメール\n■利用日: 2026/12/07\n■利用先: セブン-イレブン\n■利用金額: 1,234 円';
  const r1 = env.get({ token, action: 'notify', text });
  assert.strictEqual(r1.ok, true);
  assert.match(r1.message, /記録しました: 食費 ¥1,234 セブン-イレブン\(12\/07\)/);
  const r2 = env.post({ token, text });
  assert.strictEqual(r2.duplicate, true);
  const r3 = env.post(`アメックス: スシローで¥3,200のご利用がありました`, { token });
  assert.strictEqual(r3.entry.amount, 3200);
  assert.strictEqual(r3.entry.src, 'AMEX');
  const r4 = env.post({ token, text: 'こんにちは' });
  assert.strictEqual(r4.ok, false);
  assert.strictEqual(env.sheets['記録'].rows.length, 3); // 見出し + 2件
  assert.strictEqual(env.sheets['受信ログ'].rows.length, 4); // 見出し + 3件(重複は記録しない)
});

test('アプリとの同期: 送信・差分取得・削除・設定', () => {
  const { env, token } = ready();
  // 端末A: 記録2件と設定を送る
  const a1 = env.post({ token, action: 'sync', since: 0, changes: [
    { id: 'a1', date: '2026-12-01', type: 'expense', amount: 500, category: '食費', memo: 'パン', createdAt: 1 },
    { id: 'a2', date: '2026-12-02', type: 'expense', amount: -200, category: '食費', memo: '返金', createdAt: 2 },
  ], settings: { data: { budget: 150000, rules: { 'スマートEX': '出張費' } } } });
  assert.strictEqual(a1.entries.length, 2);
  assert.strictEqual(a1.entries.find((e) => e.id === 'a2').amount, -200);
  // 設定の仕分けルールが通知に使われる
  env.post({ token, text: 'JCB ご利用先: スマートEX ご利用金額: 14,000円 ご利用日: 2026/12/03' });
  // 端末B: 初回は全件
  const b1 = env.post({ token, action: 'sync', since: 0 });
  assert.strictEqual(b1.entries.length, 3);
  assert.strictEqual(b1.entries.find((e) => e.memo === 'スマートEX').category, '出張費');
  assert.strictEqual(b1.settings.data.budget, 150000);
  // 端末Bが a1 を削除 → 端末Aの差分に deleted として届く
  env.post({ token, action: 'sync', since: b1.serverTime, deletes: ['a1'] });
  const a2 = env.post({ token, action: 'sync', since: a1.serverTime });
  const del = a2.entries.find((e) => e.id === 'a1');
  assert.strictEqual(del.deleted, true);
  // 初回取得には削除済みを含めない
  assert.strictEqual(env.post({ token, action: 'sync', since: 0 }).entries.some((e) => e.id === 'a1'), false);
});

test('JSON での追加(Muse が構造化データで送る場合)', () => {
  const { env, token } = ready();
  const r = env.post({ token, action: 'add', entries: [{ date: '2026-12-08', amount: 850, memo: 'ランチ' }] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.entries[0].category, '食費');
});
