const test = require('node:test');
const assert = require('node:assert');
const P = require('../parser.js');
const now = new Date(2026, 11, 8, 15, 0); // 2026-12-08

test('楽天カードの利用お知らせメール', () => {
  const r = P.parseNotification(`【楽天カード】カード利用お知らせメール
いつも楽天カードをご利用いただきありがとうございます。
■利用日: 2026/12/07
■利用先: セブン-イレブン 渋谷店
■利用者: 本人
■支払方法: 1回
■利用金額: 1,234 円`, now);
  assert.deepStrictEqual(r, { type: 'expense', amount: 1234, category: '食費', memo: 'セブン-イレブン 渋谷店', date: '2026-12-07', src: '楽天カード', holder: undefined, status: 'notified' });
});

test('アメックスのプッシュ通知(文章形式)', () => {
  const r = P.parseNotification('アメリカン・エキスプレス: スターバックス コーヒーで¥680のご利用がありました。', now);
  assert.strictEqual(r.amount, 680);
  assert.strictEqual(r.memo, 'スターバックス コーヒー');
  assert.strictEqual(r.category, '食費');
  assert.strictEqual(r.src, 'AMEX');
  assert.strictEqual(r.date, '2026-12-08');
});

test('JCB形式(【】ラベル・日時つき)と全角数字', () => {
  const r = P.parseNotification(`【JCB】カードご利用のお知らせ
【ご利用日時(日本時間)】 2026/12/06 20:15
【ご利用金額】 １２，８００円
【ご利用先】 ＡＰＡ ＨＯＴＥＬ`, now);
  assert.strictEqual(r.amount, 12800);
  assert.strictEqual(r.memo, 'APA HOTEL');
  assert.strictEqual(r.date, '2026-12-06');
  assert.strictEqual(r.src, 'JCB');
});

test('取消はマイナス、覚えた仕分けを使う', () => {
  const r = P.parseNotification('三井住友カード ご利用取消のお知らせ ご利用日:12/05 ご利用先:スマートEX ご利用金額:14,000円', now, { rules: { 'スマートEX': '出張費' } });
  assert.strictEqual(r.amount, -14000);
  assert.strictEqual(r.category, '出張費');
  assert.strictEqual(r.date, '2026-12-05');
  assert.strictEqual(r.src, '三井住友カード');
});

test('金額がなければ null', () => {
  assert.strictEqual(P.parseNotification('ログインのお知らせ', now), null);
});

test('1行に複数の項目が並ぶ通知', () => {
  const r = P.parseNotification('JCB ご利用先: スマートEX ご利用金額: 14,000円 ご利用日: 2026/12/03', now);
  assert.strictEqual(r.memo, 'スマートEX');
  assert.strictEqual(r.amount, 14000);
  assert.strictEqual(r.date, '2026-12-03');
});
