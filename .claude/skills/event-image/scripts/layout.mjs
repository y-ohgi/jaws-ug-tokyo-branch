// イベント画像の雛形。配置はここで固定し、背景・帯・差し色・題の書体だけを designs で変える。
export const FONTS = {
  // 題に使える書体。Google Fonts の無料フォント（SIL OFL）だけを載せる
  'BIZ UDPGothic': { weight: 700, fallback: 'sans-serif' },
  'M PLUS 1p': { weight: 800, fallback: 'sans-serif' },
  'M PLUS Rounded 1c': { weight: 800, fallback: 'sans-serif' },
  'Zen Kaku Gothic New': { weight: 900, fallback: 'sans-serif' },
  'Zen Old Mincho': { weight: 700, fallback: 'serif' },
  'Shippori Mincho': { weight: 700, fallback: 'serif' },
  'Dela Gothic One': { weight: 400, fallback: 'sans-serif' },
  'DotGothic16': { weight: 400, fallback: 'sans-serif' },
};
export const BODY_FONT = 'BIZ UDPGothic';

export const SIZE = { banner: [1920, 1080], flyer: [1200, 1200] };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 「（水）19:00」の括弧と数字が詰まるので、間を少し空ける
const when = (s) => esc(s).replace(/）(?=\d)/g, '）<span style="margin-left:.18em"></span>');
const lines = (v) => (Array.isArray(v) ? v : [v]).map(esc).join('<br>');

function fontLink(title) {
  const list = new Map([[BODY_FONT, 700], [title, FONTS[title].weight]]);
  const q = [...list].map(([f, w]) => `family=${f.replace(/ /g, '+')}:wght@${w}`).join('&');
  return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${q}&display=block">`;
}

function page(d, w, h, css, body) {
  const f = FONTS[d.titleFont];
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">${fontLink(d.titleFont)}<style>
*{box-sizing:border-box}html,body{margin:0}
body{width:${w}px;height:${h}px;overflow:hidden;position:relative;color:#fff;font-family:"${BODY_FONT}",sans-serif;font-weight:700}
.bg{position:absolute;inset:0;background:${d.background}}
.title{font-family:"${d.titleFont}",${f.fallback};font-weight:${f.weight};color:${d.titleColor ?? '#fff'};white-space:nowrap;width:max-content}
.kicker{color:${d.kickerColor ?? d.accent};white-space:nowrap;width:max-content}
.when{white-space:nowrap;width:max-content}
.when .accent{color:${d.accent};margin-left:.7em}
.shark{position:absolute;z-index:4;filter:drop-shadow(0 16px 40px rgba(0,0,0,.45))}
${css}</style></head><body><div class="bg"></div>${body}</body></html>`;
}

export function banner(e, d, shark) {
  const css = `
.band{position:absolute;left:0;right:0;top:306px;height:524px;background:${d.band ?? 'rgba(0,0,0,.58)'};z-index:2}
.kicker{position:absolute;left:122px;top:172px;z-index:3;font-size:68px;letter-spacing:.04em;line-height:1.2}
.inner{position:absolute;left:122px;top:306px;height:524px;z-index:3;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
.title{line-height:1.28;letter-spacing:.01em}
.when{margin-top:36px;font-size:48px;letter-spacing:.03em;line-height:1.3}
.shark{right:60px;top:50%;transform:translateY(-50%);width:660px}`;
  return page(d, 1920, 1080, css, `
<div class="band"></div>
<div class="kicker" data-fit="44,68">${esc(e.kicker)}</div>
<div class="inner"><div class="title" data-fit="64,168">${lines(e.title)}</div>
<div class="when" data-fit="36,48">${when(e.when)}<span class="accent">${esc(e.where)}</span></div></div>
<img class="shark" src="${shark}">`);
}

export function flyer(e, design, shark) {
  const d = { ...design, ...design.flyer }; // flyer に書いた項目はビラだけ上書きする
  // 2列に並べる。発表が5件以下なら1列にして文字を大きくする
  const one = e.talks.length <= 5;
  const tilt = [-1.2, 1, 0.8, -0.8];
  const cards = e.talks.map((t, i) => `<div class="talk" style="transform:rotate(${one ? 0 : tilt[i % 4]}deg)">
<div class="talk-title" data-fit="${one ? '28,46' : '22,44'}">${one ? esc([].concat(t.title).join('')) : lines(t.title)}</div><div class="speaker">${esc(t.speaker)}</div></div>`).join('');
  const css = `
.head{position:absolute;left:56px;top:48px;z-index:3}
.kicker{font-size:36px;letter-spacing:.04em;line-height:1.25}
.title{line-height:1.25;margin-top:10px}
.when{margin-top:16px;font-size:30px;line-height:1.3;color:${d.whenColor ?? '#fff'}}
.shark{right:44px;top:44px;width:216px}
.talks{position:absolute;left:56px;right:56px;top:312px;bottom:116px;z-index:3;display:grid;gap:22px 20px;
 grid-template-columns:${one ? '1fr' : '1fr 1fr'};grid-auto-rows:minmax(0,${one ? 200 : 260}px);align-content:center}
.talk{background:${d.card ?? 'rgba(0,0,0,.55)'};color:${d.cardText ?? '#fff'};border-radius:14px;padding:16px 24px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;min-width:0}
.talk-title{line-height:1.3;white-space:nowrap;width:max-content}
.speaker{font-size:${one ? 28 : 24}px;line-height:1.3;margin-top:8px;opacity:.82}
${d.whenColor ? '' : ".bg::after{content:'';position:absolute;left:0;right:0;bottom:0;height:200px;background:linear-gradient(transparent,rgba(0,0,0,.6) 60%)}"}
.foot{position:absolute;left:56px;bottom:42px;z-index:3;font-size:32px;line-height:1.2;white-space:nowrap;width:max-content;color:${d.whenColor ?? '#fff'}}`;
  return page(d, 1200, 1200, css, `
<div class="head"><div class="kicker" data-fit="26,36">${esc(e.kicker)}</div>
<div class="title" data-fit="36,76">${esc([].concat(e.title).join(''))}</div>
<div class="when" data-fit="24,32">${when(e.when)}<span class="accent">${esc(e.where)}</span></div></div>
<img class="shark" src="${shark}">
<div class="talks">${cards}</div>
<div class="foot">${esc(e.foot ?? '')}</div>`);
}
