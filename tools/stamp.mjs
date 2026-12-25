// 파일이 바뀔 때마다 주소 뒤에 새 표시(?v=)를 붙여, 휴대폰에 남은 예전 파일이 섞이지 않게 한다. 실행: npm run stamp
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');

export function stamped(html = read('index.html')) {
  const files = readdirSync(new URL('js/', root)).filter(f => f.endsWith('.js')).sort().map(f => `js/${f}`);
  const v = createHash('sha256').update([...files, 'css/style.css'].map(read).join('\0')).digest('hex').slice(0, 10);
  const map = JSON.stringify({ imports: Object.fromEntries(files.map(f => [`./${f}`, `./${f}?v=${v}`])) });
  return html
    .replace(/<script type="importmap">.*?<\/script>\n|(?=<\/head>)/s, `<script type="importmap">${map}</script>\n`)
    .replace(/css\/style\.css(\?v=\w+)?/, `css/style.css?v=${v}`)
    .replace(/src="js\/app\.js(\?v=\w+)?"/, `src="js/app.js?v=${v}"`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('index.html', root), stamped());
