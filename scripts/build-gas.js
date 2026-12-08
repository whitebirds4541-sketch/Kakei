// parser.js と gas/server.js を1つにまとめ、Apps Script に貼り付ける gas/Kakei.gs を作ります。
//   node scripts/build-gas.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

function build() {
  const parser = fs.readFileSync(path.join(root, 'parser.js'), 'utf8');
  const server = fs.readFileSync(path.join(root, 'gas/server.js'), 'utf8');
  return [
    '/**',
    ' * Kakei 家計簿 — Google Apps Script(スプレッドシート用)',
    ' * このファイルは自動生成です。編集は parser.js と gas/server.js で行い、',
    ' * `npm run build:gas` で作り直してください。',
    ' * 使い方は README の「クラウド同期(Google スプレッドシート)」を参照。',
    ' */',
    '',
    '// ===== parser.js(仕分け・通知の読み取り。アプリと共通) =====',
    parser.trim(),
    '',
    '// ===== gas/server.js =====',
    server.trim(),
    '',
  ].join('\n');
}

if (require.main === module) {
  fs.writeFileSync(path.join(root, 'gas/Kakei.gs'), build());
  console.log('gas/Kakei.gs を作成しました');
}
module.exports = { build };
