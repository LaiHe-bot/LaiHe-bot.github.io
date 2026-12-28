// 分頁、場景與前台功能的定義。前台、後台、伺服器共用這一份
// 場景：s 是鏡頭路線上的位置，drift 是捲動內容時鏡頭往前走多少，inside 表示室內
export const SCENES = [
  { id: 'home', name: '街角外觀', s: 0, drift: 0 },
  { id: 'gate', name: '大門入口', s: 2.5, drift: .3 },
  { id: 'lobby', name: '大廳', s: 4, drift: .55, inside: true },
  { id: 'shop', name: '商鋪', s: 6, drift: .55, inside: true },
  { id: 'corridor', name: '住宿走廊', s: 10, drift: .55, inside: true },
  { id: 'living', name: '住宿空間', s: 12, drift: .9, inside: true },
  { id: 'balcony', name: '陽台遠眺', s: 13, drift: .3 },
  { id: 'skyline', name: '城市鳥瞰', s: 15.6, drift: .4 },
  { id: 'roof', name: '屋頂花園', s: 17, drift: 0 },
];
// 內建分頁：不能刪除，可以改名、換場景、排序、關閉
export const BUILTIN = [
  { id: 'home', type: 'home', name: '首頁', scene: 'home' },
  { id: 'about', type: 'about', name: '關於我', scene: 'lobby' },
  { id: 'awards', type: 'awards', name: '獲獎及證照', scene: 'shop' },
  { id: 'works', type: 'works', name: '作品', scene: 'living' },
  { id: 'contact', type: 'contact', name: '聯絡', scene: 'roof' },
];
// 可以新增的分頁類型。folder 表示能連結電腦資料夾
export const TYPES = {
  gallery: { name: '圖片展示', hint: '像「作品」頁的展牆，放照片、影片、圖面或 PDF。', use: '例：旅行速寫、施工紀錄', folder: true },
  article: { name: '文章', hint: '一篇文字加上圖片，可以直接抓取 Word 或 PDF。', use: '例：設計理念、服務流程', folder: true },
  list: { name: '條列清單', hint: '年份、名稱、單位逐筆列出，可以附圖。', use: '例：媒體報導、演講、展覽', folder: true },
  press: { name: '網路報導', hint: '從「網路上的我」挑選的報導與網頁，附上來源連結。', use: '例：媒體報導、網路評論', folder: false },
  link: { name: '外部連結', hint: '連到其他網站，可以放好幾個，也能讓選單直接開啟。', use: '例：Instagram、Behance', folder: false },
};
// 影片網址 → 內部代號（yt-編號、vm-編號）。只認得 YouTube 和 Vimeo，其他網址一律不嵌入
export const EMBED = /^(?:yt-[\w-]{11}|vm-\d{6,12}(?:-[a-f0-9]{6,20})?)$/, VIDEO = /\.(mp4|mov|webm)$/;
export function parseVideo(v) {
  let u; try { u = new URL(/^https?:/.test(String(v).trim()) ? String(v).trim() : 'https://' + String(v).trim()); } catch { return ''; } const h = u.hostname.replace(/^(www|m|music|player)\./, ''), p = u.pathname.split('/').filter(Boolean); let t = '';
  if (h === 'youtu.be') t = 'yt-' + p[0]; else if (h === 'youtube.com' || h === 'youtube-nocookie.com') t = 'yt-' + (p[0] === 'watch' ? u.searchParams.get('v') : ['shorts', 'embed', 'live', 'v'].includes(p[0]) ? p[1] : ''); else if (h === 'vimeo.com') { const i = p.findIndex(x => /^\d{6,12}$/.test(x)); if (i >= 0) t = 'vm-' + p[i] + (/^[a-f0-9]{6,20}$/.test(p[i + 1] ?? u.searchParams.get('h') ?? '') ? '-' + (p[i + 1] ?? u.searchParams.get('h')) : ''); }
  return EMBED.test(t) ? t : '';
}
export const embedUrl = t => (t.startsWith('yt-') ? `https://www.youtube-nocookie.com/embed/${t.slice(3)}?autoplay=1&rel=0&playsinline=1` : `https://player.vimeo.com/video/${t.slice(3).split('-')[0]}?autoplay=1&dnt=1${t.split('-')[2] ? '&h=' + t.split('-')[2] : ''}`);
export const embedSite = t => (t.startsWith('yt-') ? 'YouTube' : 'Vimeo'), watchUrl = t => (t.startsWith('yt-') ? 'https://www.youtube.com/watch?v=' + t.slice(3) : 'https://vimeo.com/' + t.slice(3).replace('-', '/'));
export const MAX_PAGES = 16;
export const FEATURES = [
  { id: 'time', group: '瀏覽', name: '白天／傍晚切換按鈕', hint: '右上角的「看傍晚」「看白天」。', on: true },
  { id: 'next', group: '瀏覽', name: '前往下一頁按鈕', hint: '內容最下方的「前往…」。', on: true },
  { id: 'share', group: '瀏覽', name: '分享按鈕', hint: '右上角，手機會開啟分享選單，電腦會複製網址。', on: false },
  { id: 'people', group: '場景', name: '行人、車流與住戶', hint: '關閉後只剩建築，舊電腦會更順。', on: true },
  { id: 'en', group: '首頁', name: '英文姓名與職稱', hint: '', on: true },
  { id: 'homecats', group: '首頁', name: '作品分類捷徑', hint: '首頁右下角的手繪、模型、場佈、電繪。', on: true },
  { id: 'zoom', group: '作品', name: '點圖片放大、播放影片', hint: '關閉後只能看展牆上的大小，PDF 和影片也只看得到封面。', on: true },
  { id: 'meta', group: '作品', name: '年份與地點', hint: '', on: true },
  { id: 'look', group: '作品', name: '看房間按鈕', hint: '暫時收起作品，看後面的空間。', on: true },
  { id: 'guard', group: '防盜', name: '防止下載', hint: '擋下右鍵、拖曳、選取文字、Ctrl+S 存檔、列印，以及影片的下載按鈕。', on: true },
  { id: 'veil', group: '防盜', name: '防截圖與錄影', hint: '訪客切換視窗、開啟截圖工具或按截圖鍵時，畫面會變模糊。手機截圖和用另一台手機拍螢幕，任何網站都擋不住。', on: true },
  { id: 'mark', group: '防盜', name: '浮水印', hint: '放大看圖時蓋上你的名字；發布到網路時直接印在照片上，被截圖也看得出是你的作品。改變後要重新發布。', on: false },
  { id: 'info', group: '聯絡', name: '聯絡資訊', hint: 'Email、電話、地點和社群連結。關閉後網站完全不會送出這些資料。', on: true },
  { id: 'form', group: '聯絡', name: '留言表單', hint: '關閉後也不再接收新留言。', on: true },
  { id: 'demo', group: '網站', name: '示範內容', hint: '還沒放內容的區塊先顯示範例。', on: true },
  { id: 'count', group: '網站', name: '統計訪客次數', hint: '同一位訪客 30 分鐘內只算一次，不記錄是誰。只有後台看得到數字。', on: true },
  { id: 'index', group: '網站', name: '讓 Google 搜尋得到', hint: '關閉後會告訴搜尋引擎不要收錄。', on: true },
];
export const COUNTER = 'https://abacus.jasoncameron.dev'; // 免註冊的公開計數服務，只存一個數字
export const monthNow = () => new Date(Date.now() + 288e5).toISOString().slice(0, 7); // 台灣時間的月份
export const TIMES = { auto: '依訪客當地時間', day: '固定白天', dusk: '固定傍晚' };
