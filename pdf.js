// PDF 顯示：封面與逐頁瀏覽。需要時才載入引擎，只下載看得到的頁面
let lib; const at = p => new URL('vendor/pdfjs/' + p, import.meta.url).href;
const engine = () => lib ??= import('./vendor/pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = at('pdf.worker.min.mjs'); return m; }).catch(e => { lib = null; throw e; });
const open = async url => { const m = await engine(); return m.getDocument({ url, cMapUrl: at('cmaps/'), cMapPacked: true, standardFontDataUrl: at('standard_fonts/'), wasmUrl: at('wasm/'), iccUrl: at('iccs/'), disableAutoFetch: true, disableStream: true, verbosity: 0 }); };
async function paint(page, cv, width) { const v = page.getViewport({ scale: 1 }), k = Math.min(width / v.width, Math.sqrt(9e6 / (v.width * v.height))), p = page.getViewport({ scale: k }); cv.width = Math.round(p.width); cv.height = Math.round(p.height); const t = page.render({ canvas: cv, viewport: p, background: '#fff' }); await t.promise; }
export async function cover(url, cv, width = 1200) { const task = await open(url); try { const doc = await task.promise; await paint(await doc.getPage(1), cv, width); return doc.numPages; } finally { task.destroy(); } }
export async function pages(url, box, root) { // 回傳關閉函式
  const task = await open(url), doc = await task.promise, n = Math.min(doc.numPages, 200), first = (await doc.getPage(1)).getViewport({ scale: 1 }); let closed = false;
  const io = new IntersectionObserver(es => es.forEach(async e => { const cv = e.target, i = +cv.dataset.page; if (!e.isIntersecting) { if (cv.dataset.on === '1') { cv.dataset.on = ''; cv.width = cv.height = 1; } return; } if (cv.dataset.on || closed) return; cv.dataset.on = '1';
    try { const p = await doc.getPage(i), v = p.getViewport({ scale: 1 }); cv.style.aspectRatio = v.width / v.height; await paint(p, cv, Math.min(2400, cv.clientWidth * (devicePixelRatio || 1))); if (!cv.dataset.on) cv.width = cv.height = 1; } catch { cv.dataset.on = ''; } }), { root, rootMargin: '120% 0px' });
  for (let i = 1; i <= n; i++) { const cv = document.createElement('canvas'); cv.className = 'sheet'; cv.dataset.page = i; cv.style.aspectRatio = first.width / first.height; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `第 ${i} 頁，共 ${n} 頁`); box.append(cv); io.observe(cv); }
  return () => { closed = true; io.disconnect(); task.destroy(); };
}
