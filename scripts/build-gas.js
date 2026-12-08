// parser.js と gas/server.js を1つにまとめ、Apps Script に貼り付ける gas/Kakei.gs を作ります。
//   npm run build:gas
//
// 貼り付けるときに改行が消えても動くよう(ブラウザによっては1行につながるため)、
// 「// 注釈」を含まない1行のコードに圧縮します。読みやすいソースは parser.js と gas/server.js です。
const fs = require('fs');
const path = require('path');
const { minify } = require('terser');
const root = path.join(__dirname, '..');

const HEADER = '/* Kakei 家計簿 — Google Apps Script(スプレッドシート用)。自動生成ファイルです。'
  + 'ソースは parser.js と gas/server.js(npm run build:gas で生成)。'
  + '使い方: 関数 setup を実行 → ウェブアプリとしてデプロイ。詳しくは README の「クラウド同期」。 */';

async function build() {
  const parser = fs.readFileSync(path.join(root, 'parser.js'), 'utf8');
  const server = fs.readFileSync(path.join(root, 'gas/server.js'), 'utf8');
  const out = await minify(parser + '\n;\n' + server, {
    ecma: 2020,
    compress: { toplevel: false, passes: 1 },
    mangle: { toplevel: false },
    format: { comments: false, ascii_only: false, semicolons: true },
  });
  return HEADER + '\n' + out.code + '\n';
}

if (require.main === module) {
  build().then((code) => {
    fs.writeFileSync(path.join(root, 'gas/Kakei.gs'), code);
    console.log('gas/Kakei.gs を作成しました');
  });
}
module.exports = { build };
