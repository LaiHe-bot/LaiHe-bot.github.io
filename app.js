import { createScene, camAt, END } from './scene.js';
import { SCENES, EMBED, VIDEO, embedUrl, embedSite, watchUrl, COUNTER, monthNow } from './modules.js';
import * as pdf from './pdf.js';
const $ = i => document.getElementById(i), root = document.documentElement, PREVIEW = 'preview' in root.dataset, STATIC = 'static' in root.dataset, FILES = PREVIEW || STATIC; // STATIC：發布到 GitHub 的靜態版，沒有伺服器
const calm = matchMedia('(prefers-reduced-motion:reduce)'), hover = matchMedia('(hover:hover)');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== '' && k !== false)); return e; };
const src = (f, w) => (STATIC && !/^demo\/|\.gif$/.test(f) ? `media/${f.split('.')[0]}-${w > 1280 ? 2400 : w > 640 ? 1280 : 640}.webp` : `media/${f}${FILES ? '' : `?w=${w}`}`);
const isPdf = f => /\.pdf$/.test(f), isVid = f => VIDEO.test(f), isEmb = f => EMBED.test(f), isFilm = f => isVid(f) || isEmb(f);
// 封面：圖片直接顯示；PDF 用後台做好的第一頁縮圖，還沒有時現場畫第一頁
// 影片顯示封面和播放記號；沒有封面時，影片檔顯示第一個畫面
function film(f, w, alt, onload) { const c = data.covers?.[f], v = !c && isVid(f) && el('video', { src: `media/${f}#t=0.5`, muted: true, playsInline: true, preload: 'metadata', onloadeddata: onload, tabIndex: -1 }); if (v) v.setAttribute('aria-label', alt); return el('span', { className: 'film' }, c ? el('img', { src: src(c, w), alt, loading: 'lazy', onload }) : v || el('span', { className: 'noimg', textContent: embedSite(f) })); }
function pic(f, w, alt, onload) { if (isFilm(f)) return film(f, w, alt, onload); const c = isPdf(f) ? data.covers?.[f] : f; if (c) return el('img', { src: src(c, w), alt, loading: 'lazy', onload }); const cv = el('canvas', { width: 1200, height: 850 }); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', alt); pdf.cover(`media/${f}`, cv, w).then(() => onload?.()).catch(() => cv.classList.add('nopdf')); return cv; }
let data = null, cat = 'sketch', page = null, pages = []; // pages：公開的分頁，順序與場景由後台決定
const F = k => data?.features?.[k] !== false, sceneOf = p => SCENES.find(x => x.id === p?.scene) ?? SCENES[0], find = id => pages.find(p => p.id === id);

/* ---------- 場景與鏡頭 ---------- */
// 依訪客裝置的當地時間：6:00–17:00 白天，其餘時間傍晚。按鈕可以手動切換，重新開啟後回到自動
const isDay = () => { if (data?.time === 'day' || data?.time === 'dusk') return data.time === 'day'; const h = new Date().getHours(); return h >= 6 && h < 17; };
let day = isDay(), manual = false;
const canvas = $('scene'); let scene = createScene(canvas, { day });
function setTime(v) { day = v; root.dataset.time = v ? 'day' : 'dusk'; $('time').textContent = v ? '看傍晚' : '看白天'; document.querySelector('meta[name=theme-color]').content = v ? '#f5f2ee' : '#1d131c'; scene?.setDay(v); dirty = true; }
$('time').onclick = () => { manual = true; root.classList.add('fade'); setTimeout(() => { setTime(!day); root.classList.remove('fade'); }, calm.matches ? 0 : 320); };
setInterval(() => { if (!manual && isDay() !== day) setTime(isDay()); }, 60000);
if (!scene) canvas.hidden = true;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); scene = null; canvas.hidden = true; });
queueMicrotask(() => setTime(day));
let s = 0, spot = 0, drift = 0, driftTo = 0, px = 0, py = 0, tx = 0, ty = 0, move = null, dirty = true, lastT = 0, slow = 0, q = 1, still = 0; // still：靜止時倒影每兩格更新一次，省電
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
function frame(now) {
  requestAnimationFrame(frame);
  if ($('viewer').open) { lastT = now; return; } // 看圖片或影片時，後面的場景暫停
  const water = s < 1 || s + drift > END - .6; // 戶外畫面有緩慢的空拍晃動
  const alive = !calm.matches; // 街上的人車持續移動；使用者要求減少動態時靜止
  if (!move && !dirty && now - lastT < (alive ? 31 : 1e9)) return;
  const dt = now - lastT; lastT = now;
  if (alive && scene && F('people')) scene.live(Math.min(100, dt) / 1000);
  if (!move && alive && dt < 400 && (dt > 60 ? ++slow : (slow = Math.max(0, slow - .5))) > 12 && q > .5) { q -= .2; slow = 0; scene?.quality(q); }
  if (move) { const t = Math.min(1, (now - move.t0) / move.d); { const e = ease(t); s = move.a + (move.b - move.a) * e; spot = move.i + (move.j - move.i) * e; } if (t > .72) arrive(); if (t === 1) move = null;
    if (dt > 45) { if (++slow > 6 && q > .5) { q -= .2; slow = 0; scene?.quality(q); } } } // 裝置較慢時自動降低畫質，保持順暢
  drift += (driftTo - drift) * .09; px += (tx - px) * .06; py += (ty - py) * .06;
  dirty = Math.abs(driftTo - drift) > .002 || Math.abs(tx - px) + Math.abs(ty - py) > .001;
  const at = Math.min(END, s + drift), cam = camAt(at);
  try { scene?.render(cam, calm.matches ? 0 : now / 1000, px * .035 + (water && !calm.matches ? Math.sin(now / 5200) * .006 : 0), -py * .02, !move && ++still % 2 !== 0); } catch (e) { console.warn(e); scene = null; canvas.hidden = true; }
  mark(cam[3]);
}
const plan = $('plan'), me = $('me'); let links = [], centers = [0];
const SHORT = { 獲獎及證照: '獲獎' };
// 選單依後台的分頁順序產生，室內的場景之間畫上隔牆
function nav() {
  links = pages.map((p, i) => { const S = SHORT[p.name], inn = sceneOf(p).inside, a = el('a', { href: '#' + p.id, className: (inn ? 'in' : '') + (pages[i + 1] && (inn || sceneOf(pages[i + 1]).inside) ? ' edge' : '') }, ...(S ? [el('span', { className: 'long', textContent: p.name }), el('span', { className: 'short', textContent: S })] : [p.name])); if (p.direct && p.links.length) Object.assign(a, { href: p.links[0].url, target: '_blank', rel: 'noopener' }); if (p.id === page) a.setAttribute('aria-current', 'page'); return a; });
  plan.replaceChildren(...links, me); plan.classList.toggle('many', pages.length > 6); plan.style.gridTemplateColumns = pages.map(p => `minmax(max-content,${p.type === 'works' ? 1.5 : sceneOf(p).inside ? 1.2 : 1}fr)`).join(' '); measure();
}
const measure = () => { centers = links.map(a => a.offsetLeft + a.offsetWidth / 2); dirty = true; };
function mark(yaw) { const i = Math.max(0, Math.min(centers.length - 1, Math.floor(spot))), n = centers[i + 1] ?? centers[i]; me.style.transform = `translateX(${centers[i] + (n - centers[i]) * (spot - i)}px) rotate(${yaw}rad)`; }
addEventListener('resize', measure); document.fonts?.ready.then(measure); measure();
if (hover.matches) addEventListener('pointermove', e => { if (calm.matches) return; tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; dirty = true; }, { passive: true });

/* ---------- 換頁：鏡頭從目前的空間走到下一個空間 ---------- */
let pending = null;
function arrive() { if (!pending) return; const { p, focus } = pending; pending = null; root.classList.remove('moving'); const sec = $('p-' + p); if (!sec) return; sec.hidden = false; sec.scrollTop = 0; void sec.offsetWidth; sec.classList.add('on'); if (focus) sec.querySelector('h1').focus({ preventScroll: true }); if (walls[p]) { walls[p].look(false); walls[p].walk(); } portraitPlay(p === 'about'); }
const usable = p => p && !(p.direct && p.links.length);
function go(first) {
  if (!pages.length) return; let [id, c] = location.hash.slice(1).split('-'); if (!usable(find(id))) id = 'home';
  if (id === 'works' && c && data.cats[c]) { cat = c; walls.works?.fill(); }
  const p = find(id), j = pages.indexOf(p), b = sceneOf(p).s, name = data.site.name; if (id === page) { spot = j; return; } page = id;
  if ($('viewer').open) $('viewer').close();
  document.title = id === 'home' ? `${name} ${data.site.role}` : `${p.name}｜${name}`;
  links.forEach((a, i) => i === j ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); if (plan.classList.contains('many')) plan.scrollTo({ left: centers[j] - plan.clientWidth / 2, behavior: first || calm.matches ? 'auto' : 'smooth' });
  root.classList.toggle('at-home', id === 'home');
  for (const e of document.querySelectorAll('.page')) if (e.id !== 'p-' + id) { e.classList.remove('on'); if (first) e.hidden = true; else setTimeout(() => { if ('p-' + page !== e.id) e.hidden = true; }, 280); }
  pending = { p: id, focus: !first }; s = Math.min(END, s + drift); drift = driftTo = 0; dirty = true;
  if (first || calm.matches || !scene || document.hidden) { s = b; spot = j; move = null; arrive(); return; }
  const far = Math.abs(b - s); root.classList.toggle('moving', far > .3); move = { a: s, b, i: spot, j, t0: performance.now(), d: far > .3 ? Math.min(4600, 1500 + 270 * far) : 420 };
}
addEventListener('hashchange', () => go(false));
$('main').addEventListener('scroll', e => { const t = e.target, p = t.id?.startsWith('p-') && find(t.id.slice(2)); if (!p || p.id !== page) return; const m = t.scrollHeight - t.clientHeight; if (m > 0) { driftTo = t.scrollTop / m * sceneOf(p).drift; dirty = true; } }, { passive: true, capture: true });

/* ---------- 內容 ---------- */
const tag = d => d ? el('em', { className: 'demo', textContent: '示範內容' }) : null;
// 展牆：「作品」和後台新增的「圖片展示」共用
const walls = {};
function wallPage(p) {
  const tabs = el('div', { className: 'tabs' }), h1 = el('h1', { tabIndex: -1 }), lead = el('p', { className: 'lead' }), lk = el('button', { className: 'look', type: 'button' }), wall = el('div', { className: 'wall', tabIndex: 0 }), prev = el('button', { type: 'button', textContent: '‹' }), next = el('button', { type: 'button', textContent: '›' });
  wall.setAttribute('role', 'region'); prev.setAttribute('aria-label', '上一件'); next.setAttribute('aria-label', '下一件');
  const sec = el('section', { className: 'page works', id: 'p-' + p.id, hidden: true }, el('header', {}, h1, tabs, lk, lead), wall, el('div', { className: 'walk' }, prev, next)); $('main').append(sec);
  const look = v => { sec.classList.toggle('bare', v); wall.inert = v; lk.textContent = v ? '看作品' : '看房間'; lk.setAttribute('aria-pressed', v); };
  const walk = () => { const m = wall.scrollWidth - wall.clientWidth; prev.disabled = wall.scrollLeft < 4; next.disabled = wall.scrollLeft > m - 4; if (page === p.id && m > 4) { driftTo = wall.scrollLeft / m * sceneOf(find(p.id)).drift; dirty = true; } };
  const step = d => { const items = [...wall.children], x = wall.getBoundingClientRect().left + parseFloat(getComputedStyle(wall).paddingLeft); let i = items.findIndex(e => e.getBoundingClientRect().left > x - 8); if (i < 0) i = items.length - 1; const t = items[Math.max(0, Math.min(items.length - 1, i + d))]; if (t) wall.scrollTo({ left: wall.scrollLeft + t.getBoundingClientRect().left - x, behavior: calm.matches ? 'auto' : 'smooth' }); };
  lk.onclick = () => look(!sec.classList.contains('bare')); prev.onclick = () => step(-1); next.onclick = () => step(1); wall.addEventListener('scroll', walk, { passive: true });
  wall.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && wall.scrollWidth > wall.clientWidth + 4) { e.preventDefault(); step(d); } });
  function fill() {
    const P = find(p.id), main = p.id === 'works', list = data.works.filter(w => w.cat === (main ? cat : p.id)), small = innerWidth < 700; h1.textContent = P.name; wall.setAttribute('aria-label', P.name); lead.textContent = P.intro ?? ''; lead.hidden = !P.intro; lk.hidden = !F('look'); tabs.hidden = !main;
    if (main) tabs.replaceChildren(...Object.entries(data.cats).map(([k, n]) => { const b = el('button', { type: 'button', textContent: n, onclick: () => { look(false); history.replaceState(null, '', PREVIEW ? '#works' : '#works-' + k); cat = k; fill(); wall.scrollLeft = 0; sec.scrollTop = 0; } }); b.setAttribute('aria-pressed', k === cat); return b; }));
    wall.replaceChildren(...list.map(w => el(F('zoom') ? 'button' : 'div', { ...(F('zoom') ? { type: 'button', onclick: () => view(w) } : {}), className: 'work' },
      el('span', { className: 'im' }, pic(w.images[0], small ? 640 : 1280, w.title, walk)),
      el('strong', {}, w.title, tag(w.demo)), F('meta') && el('small', {}, [w.year, w.place, w.images.length > 1 ? `${w.images.length} 件圖檔` : '', w.images.some(isFilm) ? w.images.length > 1 ? '含影片' : '影片' : '', w.images.some(isPdf) ? '含 PDF' : ''].filter(Boolean).join('，')))),
      ...(list.length ? [] : [el('p', { className: 'empty', textContent: main ? '這個分類的作品整理中。' : '內容整理中。' })])); walk();
  }
  return { sec, fill, look, walk };
}
const lines = list => list.map(a => el('li', {}, a.year && el('time', { textContent: a.year }), el('strong', {}, a.title, tag(a.demo)), a.org && el('span', { textContent: a.org }),
  a.image && (() => { const b = el(F('zoom') ? 'button' : 'div', { ...(F('zoom') ? { type: 'button', onclick: () => view(a) } : {}), className: 'thumb' }, pic(a.image, 640, ''), a.images?.length > 1 && el('i', { textContent: `${a.images.length} 件` })); if (F('zoom')) b.setAttribute('aria-label', '放大 ' + a.title); return b; })()));
// 每一頁都能放照片、影片和 PDF
const figs = P => el('div', { className: 'figs' }, ...P.images.map((f, i) => el(F('zoom') ? 'button' : 'div', F('zoom') ? { type: 'button', onclick: () => view({ title: P.name, images: [...P.images.slice(i), ...P.images.slice(0, i)] }) } : {}, pic(f, 1280, `${P.name} 第 ${i + 1} 件`))));
function placeFigs(p) {
  const sec = $('p-' + p.id); if (!sec || ['works', 'gallery', 'article'].includes(p.type)) return; sec.querySelector('.figs')?.remove(); if (!p.images?.length) return;
  const g = figs(p); if (p.id === 'home') sec.querySelector('.intro').prepend(g); else if (p.id === 'contact') $('form').before(g); else sec.firstElementChild.append(g);
}
// 文章、清單、連結
function sidePage(p) {
  const box = el('div', { className: 'panel' }), sec = el('section', { className: 'page side', id: 'p-' + p.id, hidden: true }, box); $('main').append(sec);
  return { sec, fill() {
    const P = find(p.id), out = [el('h1', { tabIndex: -1, textContent: P.name }), P.intro && el('p', { className: 'lead prose', textContent: P.intro })];
    if (P.type === 'article') { if (P.body) out.push(el('p', { className: 'prose', textContent: P.body })); if (P.images.length) out.push(figs(P)); if (!P.body && !P.images.length) out.push(el('p', { className: 'empty', textContent: '內容整理中。' })); }
    if (P.type === 'list') { const l = data.awards.filter(a => a.kind === P.id); out.push(l.length ? el('div', { className: 'cols one' }, el('ol', { className: 'line' }, ...lines(l))) : el('p', { className: 'empty', textContent: '內容整理中。' })); }
    if (P.type === 'press') out.push(el('ul', { className: 'outs news' }, ...data.press.map(n => el('li', {}, el('a', { href: n.url, target: '_blank', rel: 'noopener' }, el('time', { textContent: [n.date.replaceAll('-', '.'), n.source].filter(Boolean).join('，') }), el('strong', { textContent: n.title }), n.note && el('span', { textContent: n.note }))))));
    if (P.type === 'link') out.push(el('ul', { className: 'outs' }, ...P.links.map(l => el('li', {}, el('a', { href: l.url, target: '_blank', rel: 'noopener' }, el('strong', { textContent: l.label || new URL(l.url).hostname }), el('span', { textContent: l.url.replace(/^https?:\/\/(www\.)?|\/$/g, '') }))))));
    box.replaceChildren(...out.filter(Boolean));
  } };
}
const extra = {}; // 後台新增的分頁
function build() {
  for (const p of pages) { if (['works', 'gallery'].includes(p.type)) walls[p.id] ??= wallPage(p); else if (['article', 'list', 'link', 'press'].includes(p.type)) extra[p.id] ??= sidePage(p); }
  for (const box of [walls, extra]) for (const id of Object.keys(box)) if (find(id)) box[id].fill(); else { box[id].sec.remove(); delete box[id]; }
  const seq = pages.filter(usable); document.querySelectorAll('a.next').forEach(a => a.remove()); pages.forEach(placeFigs);
  for (const p of seq) { const sec = $('p-' + p.id), n = seq[seq.indexOf(p) + 1]; if (F('next') && n && sec?.classList.contains('side')) sec.firstElementChild.append(el('a', { className: 'next', href: '#' + n.id, textContent: '前往' + n.name })); }
}

function view(w) {
  $('v-title').replaceChildren(w.title, tag(w.demo) ?? ''); $('v-meta').textContent = [w.year, w.place || w.org].filter(Boolean).join('，'); $('v-desc').textContent = w.desc || '';
  closers.splice(0).forEach(f => f()); const my = ++turn, box = $('v-shots');
  box.replaceChildren(...(w.images?.length ? w.images : [w.image]).map((f, i) => { if (isFilm(f)) return player(f, i === 0, `${w.title} 影片`); if (!isPdf(f)) return el('img', { src: src(f, 2400), alt: `${w.title} 第 ${i + 1} 張`, loading: i > 1 ? 'lazy' : 'eager' });
    const wait = el('p', { textContent: 'PDF 載入中…' }), d = el('div', { className: 'pdf' }, wait, on('guard') ? '' : el('a', { href: 'media/' + f, target: '_blank', rel: 'noopener', textContent: '在新分頁開啟 PDF' }));
    setTimeout(() => pdf.pages('media/' + f, d, box).then(c => { wait.remove(); my === turn && $('viewer').open ? closers.push(c) : c(); }).catch(() => { wait.textContent = '這份 PDF 無法在頁面上顯示，請稍後再試。'; }), 0); return d; }));
  portraitPlay(false); $('viewer').showModal(); box.scrollTop = 0; const wm = $('v-mark'); wm.hidden = !on('mark'); if (on('mark')) wm.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="340" height="220"><text x="20" y="130" transform="rotate(-24 170 110)" font-family="sans-serif" font-size="26" fill="#fff" fill-opacity=".34" stroke="#000" stroke-opacity=".22" stroke-width=".7">© ${data.site.name.replace(/[<>&"]/g, '')}</text></svg>`)}")`;
}
// 影片檔直接播放；YouTube 和 Vimeo 要按下播放才連線
function player(f, now, title) {
  if (isVid(f)) { const v = el('video', { src: 'media/' + f, controls: true, playsInline: true, preload: 'metadata', autoplay: now && !calm.matches, className: 'play' }), c = data.covers?.[f]; if (c) v.poster = src(c, 1280); if (data.features.guard) { v.setAttribute('controlslist', 'nodownload noremoteplayback'); v.disablePictureInPicture = true; } v.setAttribute('aria-label', title); const no = () => v.replaceWith(el('p', {}, '這台裝置無法播放這支影片的格式。')); v.onerror = no; v.onloadedmetadata = () => { if (!v.videoWidth) no(); }; return v; }
  const site = embedSite(f), box = el('div', { className: 'embed' }), out = el('a', { href: watchUrl(f), target: '_blank', rel: 'noopener', textContent: `到 ${site} 觀看` }), start = () => { const i = el('iframe', { src: embedUrl(f), title, allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture', referrerPolicy: 'strict-origin-when-cross-origin' }); box.replaceChildren(i); };
  if (now) start(); else box.append(el('button', { type: 'button', onclick: start }, film(f, 1280, title))); return el('div', { className: 'embwrap' }, box, out);
}
const closers = []; let turn = 0; $('viewer').addEventListener('close', () => { portraitPlay(page === 'about'); turn++; closers.splice(0).forEach(f => f()); $('v-shots').replaceChildren(); });
$('v-close').onclick = () => $('viewer').close(); $('viewer').addEventListener('click', e => { if (e.target === $('v-shots')) $('viewer').close(); });

// 個人照：照片，或沒有聲音、自動循環的短片。點影片會放大並播放聲音
let shown = null;
function portrait(f, name) {
  const box = $('photo'), key = f + '|' + name + (data.covers?.[f] ?? '') + F('zoom'); box.hidden = !f; if (key === shown) return; shown = key; if (!f) return box.replaceChildren(); if (!isFilm(f)) return box.replaceChildren(el('img', { src: src(f, 640), alt: name }));
  let inner; if (isVid(f) && !calm.matches) { inner = el('video', { src: 'media/' + f, muted: true, loop: true, autoplay: true, playsInline: true, preload: 'metadata' }); inner.setAttribute('muted', ''); inner.setAttribute('aria-hidden', 'true'); const c = data.covers?.[f]; if (c) inner.poster = src(c, 640); inner.onerror = () => inner.replaceWith(film(f, 640, name)); } else inner = film(f, 640, name);
  if (!F('zoom')) return box.replaceChildren(inner); const b = el('button', { type: 'button', onclick: () => view({ title: name, images: [f] }) }, inner); b.setAttribute('aria-label', `播放${name}的影片`); box.replaceChildren(b);
}
const portraitPlay = on => { const v = $('photo').querySelector('video[loop]'); if (v) on ? v.play().catch(() => {}) : v.pause(); };
function render() {
  const { site, about, awards } = data; pages = data.pages; root.classList.toggle('nozoom', !F('zoom')); root.classList.toggle('guard', data.features.guard); if (!data.features.veil) root.classList.remove('veil'); scene?.crowd(F('people')); $('time').hidden = !F('time'); $('share').hidden = !data.features.share; if (!manual && isDay() !== day) setTime(isDay()); if (!data.cats[cat]) cat = Object.keys(data.cats)[0];
  nav(); build(); for (const id of ['about', 'awards', 'contact']) if (find(id)) $('p-' + id).querySelector('h1').textContent = find(id).name; $('form').hidden = !F('form');
  const own = site.name === '賴勝和'; // 專屬字標只屬於這個名字，改名時改用一般字型
  for (const [a, b] of [['logo', 'plain'], ['blogo', 'bplain']]) { $(a).hidden = !own; $(b).hidden = own; $(b).textContent = own ? '' : site.name; } $('h-home').setAttribute('aria-label', site.name);
  $('en').replaceChildren(...[site.nameEn, site.roleEn].filter(Boolean).map(t => el('span', { textContent: t }))); $('role').textContent = site.role; $('intro').textContent = site.intro; $('intro').hidden = !site.intro;
  $('homecats').replaceChildren(...(F('homecats') ? Object.entries(data.cats) : []).map(([k, n]) => el('a', { href: PREVIEW ? '#works' : '#works-' + k, textContent: n, onclick: () => { cat = k; walls.works?.fill(); } })));
  $('bio').replaceChildren(about.bio, tag(about.demo.bio) ?? ''); portrait(about.photo, site.name);
  $('resume').hidden = !about.resume; $('resume').onclick = () => view({ title: `${site.name} 履歷`, images: [about.resume] });
  for (const k of ['education', 'experience']) $(k).replaceChildren(...about[k].map(r => el('li', {}, r.period && el('time', { textContent: r.period }), el('strong', {}, r.title, tag(about.demo[k])), r.org && el('span', { textContent: r.org }))));
  for (const k of ['award', 'license']) { const l = awards.filter(a => a.kind === k); $(k).replaceChildren(...lines(l)); $(k).parentElement.hidden = !l.length; }
  for (const k of ['education', 'experience']) $(k).parentElement.hidden = !about[k].length;
  const info = []; const add = (k, v) => info.push(el('dt', { textContent: k }), el('dd', {}, v));
  if (site.email) add('Email', el('a', { href: 'mailto:' + site.email, textContent: site.email })); if (site.phone) add('電話', el('a', { href: 'tel:' + site.phone.replace(/[^\d+]/g, ''), textContent: site.phone })); if (site.location) add('地點', site.location);
  for (const l of site.links) add(l.label, el('a', { href: l.url, target: '_blank', rel: 'noopener', textContent: l.url.replace(/^https?:\/\/(www\.)?|\/$/g, '') })); $('info').replaceChildren(...info); $('info').hidden = !info.length;
  // 分頁有增減、換場景或關閉時，正在看的人會自動移到正確的位置
  if (page && !usable(find(page))) { page = null; history.replaceState(null, '', '#home'); go(false); } else if (page && !move) { spot = pages.indexOf(find(page)); const b = sceneOf(find(page)).s; if (Math.abs(b - s) > .01) { s = b; drift = driftTo = 0; } dirty = true; }
}
// 防止下載與截圖：能提高難度，但瀏覽器沒有辦法真正禁止截圖
const typing = e => e.target.closest?.('input,textarea'), on = k => !!data?.features?.[k];
for (const t of ['contextmenu', 'dragstart', 'selectstart', 'copy']) addEventListener(t, e => { if (on('guard') && !typing(e) && !e.target.closest?.('#info,a')) e.preventDefault(); });
let veilT = 0; const veil = (v, ms = 0) => { if (PREVIEW || !on('veil')) v = false; clearTimeout(veilT); root.classList.toggle('veil', v); if (v && ms) veilT = setTimeout(() => { if (document.hasFocus()) veil(false); }, ms); };
addEventListener('keydown', e => { const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey; if (on('guard') && c && ['s', 'p'].includes(k)) e.preventDefault(); if (k === 'printscreen' || (e.metaKey && e.shiftKey)) veil(true, 2500); }, true);
addEventListener('keyup', e => { if (e.key === 'PrintScreen' && on('veil') && !PREVIEW) { veil(true, 2500); navigator.clipboard?.writeText(' ').catch(() => {}); } });
addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.tagName !== 'IFRAME' && !document.hasFocus()) veil(true); }, 0)); addEventListener('focus', () => veil(false)); document.addEventListener('visibilitychange', () => veil(document.hidden));
// 訪客次數：30 分鐘內算同一次。從後台開啟（?me=1）的這台裝置不計入
function count() {
  try { if (/[?&]me=1/.test(location.search)) { localStorage.setItem('me', '1'); history.replaceState(null, '', location.pathname + location.hash); } if (PREVIEW || !on('count') || navigator.webdriver || localStorage.getItem('me')) return; const t = +localStorage.getItem('seen') || 0, now = Date.now(); localStorage.setItem('seen', now); if (now - t < 18e5) return; } catch { return; }
  if (STATIC) for (const k of ['visits', monthNow()]) fetch(`${COUNTER}/hit/${location.hostname}/${k}`, { mode: 'cors', cache: 'no-store', referrerPolicy: 'no-referrer' }).catch(() => {}); else fetch('/api/visit', { method: 'POST' }).catch(() => {});
}
$('share').onclick = async () => { const b = $('share'); try { if (navigator.share && !hover.matches) await navigator.share({ title: document.title, url: shareUrl() }); else { await navigator.clipboard.writeText(shareUrl()); b.textContent = '已複製網址'; setTimeout(() => b.textContent = '分享', 2400); } } catch (e) { if (e.name !== 'AbortError') { b.textContent = '無法分享'; setTimeout(() => b.textContent = '分享', 2400); } } };
$('form').onsubmit = async e => {
  e.preventDefault(); const f = e.target, st = $('status'), b = Object.fromEntries(new FormData(f)), bad = [...f.elements].find(x => x.willValidate && !x.checkValidity());
  if (bad) { st.textContent = bad.type === 'email' ? '請填寫正確的 Email，才能回覆你。' : '姓名、Email 和內容都要填寫。'; bad.focus(); return; }
  if (PREVIEW) { st.textContent = '這是預覽版，留言不會送出。正式上線後會進到後台。'; return; }
  const btn = f.querySelector('button'); btn.disabled = true; st.textContent = '送出中…';
  try { const r = await fetch('/api/message', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }), j = await r.json(); if (!r.ok) throw Error(j.error); f.reset(); st.textContent = '留言已送出，謝謝你。'; }
  catch (x) { st.textContent = x instanceof TypeError ? '連線中斷，內容還在，請再送出一次。' : x.message; } btn.disabled = false;
};

async function pull() { const r = await fetch(PREVIEW ? 'content.json' : STATIC ? 'content.json?t=' + Math.floor(Date.now() / 6e4) : '/api/content'); if (!r.ok) throw Error(r.status); data = await r.json(); render(); }
// 分享用的網址（/works）換成站內的位置（/#works）
if (!PREVIEW && /^\/[a-z0-9]+$/.test(location.pathname)) history.replaceState(null, '', '/' + (location.hash || '#' + location.pathname.slice(1)));
const shareUrl = () => (PREVIEW ? location.href : location.origin + '/' + (page === 'home' ? '' : page));
const [, c0] = location.hash.slice(1).split('-'); if (c0) cat = c0;
requestAnimationFrame(frame);
pull().then(() => { count(); go(true); setTime(manual ? day : isDay()); }).catch(e => { console.error(e); if (page) return; $('oops').hidden = false; $('oops').textContent = '內容載入失敗，請重新整理頁面。'; });
// 電腦資料夾或後台一更新，正在看的人不用重新整理就會看到
if (!FILES && 'EventSource' in window) { const es = new EventSource('/api/events'); let was = false; es.addEventListener('content', () => pull().catch(() => {})); es.onopen = () => { if (was) pull().catch(() => {}); was = true; }; }
