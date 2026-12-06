// 뉴스카드 생성기
// 사용법: node newscard/make.js newscard/<폴더>/spec.json
// 결과: 같은 폴더에 blog_card_N.png (1080x1080), insta_card_N.png (1080x1350), cards.html
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const specPath = path.resolve(process.argv[2] || '');
if (!fs.existsSync(specPath)) {
  console.error('spec.json 경로를 넣어주세요: node newscard/make.js newscard/<폴더>/spec.json');
  process.exit(1);
}
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const outDir = path.dirname(specPath);
const fontDir = path.relative(outDir, path.join(__dirname, 'fonts')).split(path.sep).join('/');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// **굵게**, ==강조색== 만 허용
const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/==(.+?)==/g, '<em>$1</em>').replace(/\n/g, '<br>');

const total = 1 + spec.points.length;
const foot = (left) => `<div class="foot"><span>${fmt(left || spec.date_line)}</span><span>출처: ${esc(spec.source)}</span></div>`;

function cardsHtml(insta) {
  const out = [];
  out.push(`<div class="card cover" id="c1">
  <div class="top"><span class="tag">${esc(spec.tag || 'WORLD · 이슈 정리')}</span><span class="page">1 / ${total}</span></div>
  <div class="body">
    <div class="kicker">${fmt(spec.kicker)}</div>
    <h1>${fmt(spec.title)}</h1>
    <p class="lead">${spec.lead.map(fmt).join('<br>')}</p>
    ${insta ? '<div class="swipe">옆으로 넘겨보세요 →</div>' : ''}
  </div>
  ${foot()}
</div>`);
  spec.points.forEach((p, i) => {
    const n = i + 2;
    let inner = '';
    if (p.quotes) {
      inner = p.quotes.map((q) => `<div class="quote">“${fmt(q.q)}”<small>— ${esc(q.by)}</small></div>`).join('');
    } else {
      inner = '<ul>' + p.items.map((t) => `<li>${fmt(t)}</li>`).join('') + '</ul>';
    }
    out.push(`<div class="card" id="c${n}">
  <div class="top"><span class="tag">POINT ${i + 1}</span><span class="page">${n} / ${total}</span></div>
  <div class="body">
    <div class="num">${String(i + 1).padStart(2, '0')}</div>
    <h2>${fmt(p.title)}</h2>
    ${inner}
  </div>
  ${foot(p.foot)}
</div>`);
  });
  return out.join('\n');
}

function page(insta) {
  const H = insta ? 1350 : 1080;
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>
${[400, 700, 900].map((w) => `@font-face{font-family:NKL;font-weight:${w};src:url(${fontDir}/noto-sans-kr-latin-${w}-normal.woff2);unicode-range:U+0000-00FF,U+2000-206F;}
@font-face{font-family:NKK;font-weight:${w};src:url(${fontDir}/noto-sans-kr-korean-${w}-normal.woff2);}`).join('\n')}
*{margin:0;padding:0;box-sizing:border-box}
body{background:#222;font-family:NKL,NKK,sans-serif;word-break:keep-all}
.card{--s:1;width:1080px;height:${H}px;position:relative;overflow:hidden;background:#0d1524;color:#eef2f7;padding:84px 88px;display:flex;flex-direction:column;margin-bottom:20px}
.card::before{content:"";position:absolute;inset:0;background:radial-gradient(900px 600px at 100% 0%,rgba(232,93,63,.22),transparent 60%),radial-gradient(700px 500px at 0% 100%,rgba(70,110,190,.25),transparent 60%);pointer-events:none}
.card>*{position:relative}
.body{flex:1;display:flex;flex-direction:column;justify-content:flex-start;padding-bottom:30px}
.top{display:flex;justify-content:space-between;align-items:center;font-size:26px;color:#9fb0c8;font-weight:700}
.tag{background:#e85d3f;color:#fff;padding:8px 20px;border-radius:6px;font-size:24px}
.page{font-weight:400}
.foot{display:flex;justify-content:space-between;gap:30px;font-size:22px;color:#7d8ca3;border-top:1px solid rgba(255,255,255,.12);padding-top:26px}
em{font-style:normal;color:#ff8a6b}
.cover .body{justify-content:center}
.kicker{font-size:calc(${insta ? 36 : 34}px*var(--s));color:#f3a58f;font-weight:700}
h1{font-size:calc(${insta ? 92 : 84}px*var(--s));line-height:1.22;font-weight:900;margin-top:24px;letter-spacing:-.02em}
.lead{font-size:calc(${insta ? 38 : 34}px*var(--s));line-height:1.62;color:#c7d2e2;margin-top:48px}
.swipe{margin-top:64px;font-size:30px;color:#ff8a6b;font-weight:700}
.num{font-size:calc(${insta ? 170 : 140}px*var(--s));font-weight:900;color:rgba(255,138,107,.9);line-height:1;margin-top:calc(${insta ? 100 : 44}px*var(--s))}
h2{font-size:calc(${insta ? 68 : 62}px*var(--s));line-height:1.28;font-weight:900;margin-top:20px;letter-spacing:-.02em}
ul{list-style:none;margin-top:calc(${insta ? 60 : 44}px*var(--s))}
li{font-size:calc(${insta ? 36 : 33}px*var(--s));line-height:1.58;color:#d3dce9;padding-left:34px;position:relative;margin-bottom:calc(${insta ? 30 : 22}px*var(--s))}
li::before{content:"";position:absolute;left:0;top:.62em;width:14px;height:14px;background:#e85d3f;border-radius:3px}
.quote{margin-top:calc(${insta ? 60 : 40}px*var(--s));border-left:8px solid #e85d3f;padding:10px 0 10px 32px;font-size:calc(42px*var(--s));font-weight:700;line-height:1.45}
.quote small{display:block;font-size:26px;font-weight:400;color:#9fb0c8;margin-top:12px}
</style></head><body>
${cardsHtml(insta)}
</body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  for (const insta of [false, true]) {
    const H = insta ? 1350 : 1080;
    const file = path.join(outDir, insta ? 'cards_insta.html' : 'cards_blog.html');
    fs.writeFileSync(file, page(insta));
    const p = await browser.newPage({ viewport: { width: 1080, height: H }, deviceScaleFactor: 1 });
    await p.goto('file://' + file);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    // 넘치는 카드는 글자 크기를 조금씩 줄여서 맞춘다
    const shrunk = await p.evaluate(() => {
      const res = [];
      document.querySelectorAll('.card').forEach((c) => {
        let s = 1;
        while (c.scrollHeight > c.clientHeight + 1 && s > 0.6) {
          s -= 0.03;
          c.style.setProperty('--s', s.toFixed(2));
        }
        res.push(c.scrollHeight > c.clientHeight + 1 ? 'OVERFLOW' : s.toFixed(2));
      });
      return res;
    });
    const prefix = insta ? 'insta_card_' : 'blog_card_';
    for (let i = 1; i <= total; i++) {
      await p.locator('#c' + i).screenshot({ path: path.join(outDir, `${prefix}${i}.png`) });
    }
    console.log(`${insta ? '인스타 1080x1350' : '블로그 1080x1080'}: ${total}장, 글자 배율 ${shrunk.join(', ')}`);
    await p.close();
  }
  await browser.close();
})();
