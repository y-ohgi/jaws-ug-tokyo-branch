// イベント画像を書き出し、余白と読みやすさを測る。
// 使い方: node scripts/render.mjs <event.json> [--out <出力フォルダ>] [--only <デザイン名>] [--verbose]
// 終了コード: 0＝検査OK / 1＝画像は書き出したが検査NGあり / 2＝書き出せない
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { banner, flyer, FONTS, BODY_FONT, SIZE } from './layout.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv.splice(i, 2)[1]; };
const only = opt('--only');
const outArg = opt('--out');
const stop = (m) => { console.error(`❌ ${m}`); process.exit(2); };
if (!argv[0]) stop('event.json を指定してください');

const spec = JSON.parse(fs.readFileSync(argv[0], 'utf8'));
for (const k of ['kicker', 'title', 'when', 'where', 'designs']) if (!spec[k]?.length) stop(`event.json に ${k} がありません`);
const designs = spec.designs.filter((d) => !only || d.name === only);
if (!designs.length) stop(`デザイン「${only}」がありません`);
for (const d of designs) {
  for (const k of ['name', 'background', 'accent', 'titleFont']) if (!d[k]) stop(`デザイン ${d.name ?? ''} に ${k} がありません`);
  if (!/^[a-z0-9-]+$/.test(d.name)) stop(`デザイン名は英小文字・数字・ハイフンにしてください: ${d.name}`);
  for (const f of [d.titleFont, d.flyer?.titleFont ?? d.titleFont]) if (!FONTS[f]) stop(`使えない書体です: ${f}\n使える書体: ${Object.keys(FONTS).join(' / ')}`);
}
const out = path.resolve(outArg ?? path.join(path.dirname(argv[0]), 'out'));
fs.mkdirSync(out, { recursive: true });

const setup = '準備がまだです。スキルのフォルダで npm run setup を実行してください';
const { chromium } = await import('playwright-core').catch(() => stop(setup));
// EVENT_IMAGE_BROWSER に headless shell のパスを入れると、setup で入れたものの代わりに使う
const browser = await chromium.launch({ executablePath: process.env.EVENT_IMAGE_BROWSER || undefined })
  .catch((e) => stop(`${setup}\n${e.message.split('\n')[0]}`));
const shark = `data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'assets/shark.png')).toString('base64')}`;

// 文字を、枠に収まるいちばん大きいサイズにする
const fit = (kind) => {
  const sharkLeft = document.querySelector('.shark').getBoundingClientRect().left;
  for (const e of document.querySelectorAll('[data-fit]')) {
    const [min, max] = e.dataset.fit.split(',').map(Number);
    const card = e.closest('.talk');
    const limit = card ? card.clientWidth - 48 : sharkLeft - (kind === 'banner' ? 60 : 36) - e.getBoundingClientRect().left;
    const maxHeight = card ? card.clientHeight - 32 - 40 : e.classList.contains('title') && kind === 'banner' ? 330 : Infinity;
    let s = max;
    for (; s >= min; s--) {
      e.style.fontSize = `${s}px`;
      if (e.offsetWidth <= limit && e.offsetHeight <= maxHeight) break;
    }
    e.style.fontSize = `${Math.max(s, min)}px`;
  }
};

// 余白と明度比を測り、NG の一覧と実測値を返す
const measure = async ({ kind, shot, full }) => {
  const ng = []; const info = {};
  const q = (s) => document.querySelector(s);
  const pixels = async (src) => {
    const im = new Image(); im.src = src; await im.decode();
    const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }).getContext('2d', { willReadFrequently: true });
    c.drawImage(im, 0, 0); return c;
  };
  const cx = await pixels(shot); const fx = await pixels(full);
  // 文字の枠ではなく、実際に描かれた字の範囲を返す（文字あり・なしの画像の差から求める）
  const r = (e) => {
    const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect();
    const x0 = Math.max(0, Math.floor(b.left) - 4); const y0 = Math.max(0, Math.floor(b.top)); const w = Math.ceil(b.width) + 8; const h = Math.ceil(b.height);
    if (!b.width) return b;
    const p = cx.getImageData(x0, y0, w, h).data; const f = fx.getImageData(x0, y0, w, h).data;
    let l = w, t = h, rr = 0, bt = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4;
      if (Math.abs(p[i] - f[i]) + Math.abs(p[i + 1] - f[i + 1]) + Math.abs(p[i + 2] - f[i + 2]) > 90) { l = Math.min(l, x); rr = Math.max(rr, x + 1); t = Math.min(t, y); bt = Math.max(bt, y + 1); } }
    return { left: x0 + l, right: x0 + rr, top: y0 + t, bottom: y0 + bt, width: rr - l, height: bt - t };
  };
  const min = (label, v, limit) => { info[label] = Math.round(v); if (Math.round(v) < limit) ng.push(`${label}が${Math.round(v)}px（${limit}px以上にする）`); };
  const sh = q('.shark').getBoundingClientRect();
  for (const [s, n] of [['.kicker', '肩書き'], ['.title', '題'], ['.when', '日時・会場']]) min(`${n}とサメの間`, sh.left - r(q(s)).right, kind === 'banner' ? 56 : 32);
  if (kind === 'banner') {
    const band = q('.band').getBoundingClientRect();
    const top = r(q('.title')).top - band.top; const bottom = band.bottom - r(q('.when')).bottom;
    min('帯の上端と題の間', top, 60);
    min('日時と帯の下端の間', bottom, 60);
    info['帯の上下の差'] = top - bottom;
    if (Math.abs(top - bottom) > 4) ng.push(`帯の上下の余白が${Math.abs(top - bottom)}pxずれている`);
    min('肩書きと帯の間', band.top - r(q('.kicker')).bottom, 32);
  } else {
    min('日時と発表一覧の間', q('.talks').getBoundingClientRect().top - r(q('.when')).bottom, 28);
    if (q('.foot').textContent) min('下の案内の右の余白', innerWidth - r(q('.foot')).right, 56);
    document.querySelectorAll('.talk').forEach((c, i) => {
      const x = c.querySelector('.talk-title'); const sp = c.querySelector('.speaker');
      min(`発表${i + 1}の左右の余り`, c.clientWidth - 48 - Math.max(x.offsetWidth, sp.scrollWidth), 0);
      min(`発表${i + 1}の上下の余り`, c.clientHeight - 32 - x.offsetHeight - sp.offsetHeight - 8, 0);
    });
  }
  // 文字を消した画像から地の色を読み、文字色との明度比を出す。地の色の5%は外れ値として除く
  const dot = document.createElement('canvas').getContext('2d');
  const lum = (c) => { const [a, b, d] = [...c].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a + 0.7152 * b + 0.0722 * d; };
  const contrast = (e, label, limit) => {
    const b = r(e); if (!b.width) return;
    dot.fillStyle = getComputedStyle(e).color; dot.fillRect(0, 0, 1, 1);
    const L = lum(dot.getImageData(0, 0, 1, 1).data.slice(0, 3));
    const p = cx.getImageData(b.left, b.top, b.width, b.height).data; const v = [];
    for (let i = 0; i < p.length; i += 4 * 17) { const G = lum([p[i], p[i + 1], p[i + 2]]); v.push((Math.max(L, G) + 0.05) / (Math.min(L, G) + 0.05)); }
    v.sort((a, c) => a - c); const x = v[Math.floor(v.length * 0.05)];
    info[`${label}の明度比`] = +x.toFixed(1);
    if (x < limit) ng.push(`${label}の明度比が${x.toFixed(1)}（${limit}以上にする。背景か文字の色を変える）`);
  };
  for (const [s, n] of [['.kicker', '肩書き'], ['.title', '題'], ['.when', '日時'], ['.when .accent', '会場']]) contrast(q(s), n, 4.5);
  if (kind === 'flyer') {
    contrast(q('.foot'), '下の案内', 4.5);
    document.querySelectorAll('.talk-title').forEach((e, i) => contrast(e, `発表${i + 1}`, 4.5));
  }
  return { ng, info };
};

let failed = 0;
const made = { banner: [], flyer: [] };
for (const kind of spec.talks?.length ? ['banner', 'flyer'] : ['banner']) {
  const [width, height] = SIZE[kind];
  for (const d of designs) {
    const font = (kind === 'flyer' && d.flyer?.titleFont) || d.titleFont;
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent((kind === 'banner' ? banner : flyer)(spec, d, shark), { waitUntil: 'networkidle' });
    const missing = await page.evaluate(async (fonts) => {
      const miss = [];
      for (const [f, w] of fonts) if (!(await document.fonts.load(`${w} 40px "${f}"`, document.body.innerText).catch(() => [])).length) miss.push(f);
      await document.fonts.ready;
      return miss;
    }, [[BODY_FONT, 700], [font, FONTS[font].weight]]);
    if (missing.length) { await browser.close(); stop(`書体を読み込めません: ${missing.join('、')}。ネットワークの接続を確かめてください`); }
    await page.evaluate(fit, kind);
    const grab = async () => `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
    const hide = await page.addStyleTag({ content: '.kicker,.title,.when,.foot,.talk>*{visibility:hidden}' });
    const shot = await grab();
    await hide.evaluate((e) => e.remove());
    let result = await page.evaluate(measure, { kind, shot, full: await grab() });
    const gap = result.info['帯の上下の差'];
    if (gap) { // 書体ごとの字の上下のずれを打ち消し、帯の中央へ置き直す
      await page.evaluate((v) => { document.querySelector('.inner').style.transform = `translateY(${v}px)`; }, -Math.round(gap / 2));
      result = await page.evaluate(measure, { kind, shot, full: await grab() });
    }
    const { ng, info } = result;
    const file = path.join(out, `${kind}-${d.name}.png`);
    await page.screenshot({ path: file });
    made[kind].push([d.name, file]);
    console.log(`${ng.length ? '❌ NG' : '✅ OK'}  ${file}`);
    for (const n of ng) console.log(`     ${n}`);
    if (argv.includes('--verbose')) console.log(`     ${JSON.stringify(info)}`);
    failed += ng.length;
    await page.close();
  }
}
// 案が2つ以上なら、見比べる用の1枚も作る
for (const [kind, list] of Object.entries(made)) {
  if (list.length < 2) continue;
  const page = await browser.newPage({ viewport: { width: kind === 'banner' ? 1100 : 1700, height: 600 } });
  await page.setContent(`<body style="margin:0;padding:30px;background:#eee;font:700 26px sans-serif;display:grid;grid-template-columns:repeat(${kind === 'banner' ? 1 : list.length},1fr);gap:26px">${list.map(([n, f]) => `<div><div style="margin-bottom:8px">${n}</div><img style="width:100%;display:block" src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}"></div>`).join('')}`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  const file = path.join(out, `compare-${kind}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(`🖼  ${file}`);
}
await browser.close();
if (failed) { console.log(`\n${failed}件の NG があります。event.json を直してもう一度書き出してください`); process.exit(1); }
