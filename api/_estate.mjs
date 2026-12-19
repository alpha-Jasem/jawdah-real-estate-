// Shared helpers for the server-rendered estate pages (/estate/p/:id, /estate/d/:name, /sitemap.xml).
// Pages are plain HTML so Google and AI crawlers read every listing without running JavaScript.

export const SITE = 'https://jawdah.com.sa';
const SB_URL = process.env.SUPABASE_URL || 'https://checwxcpfwbvjfvbujaw.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNoZWN3eGNwZndidmpmdmJ1amF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc2Mjc0NDQsImV4cCI6MjA5MzIwMzQ0NH0.52n-Mg8_JxoWdDompJ2c9q2-LkRuc7bX0IB7XblGdgw';
export const WA = '966532145552';

export async function sb(path) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
  if (!r.ok) throw new Error(`supabase ${r.status}`);
  return r.json();
}
export const listAll = () => sb('properties?select=*&status=in.(active,rented,sold)&order=created_at.desc&limit=1000');

export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = n => Number(n || 0).toLocaleString('en-US');
const TYPES = { apartment: 'شقة', villa: 'فيلا', floor: 'دور', annex: 'ملحق', shop: 'محل', office: 'مكتب', land: 'أرض' };
const AMEN = { parking: 'موقف', gym: 'نادي رياضي', pool: 'مسبح', security: 'حراسة', garden: 'حديقة', maid_room: 'غرفة خادمة', driver_room: 'غرفة سائق', garage: 'كراج', elevator: 'مصعد', furnished: 'مؤثثة', kitchen: 'مطبخ راكب' };
const CITY = { riyadh: 'الرياض', jeddah: 'جدة', makkah: 'مكة', dammam: 'الدمام' };

export function norm(p) {
  const t = p.title_ar || p.title || 'عقار';
  let type = p.property_type && TYPES[p.property_type] ? p.property_type : 'apartment';
  if (!p.property_type) { if (/فيل/.test(t)) type = 'villa'; else if (/محل|معرض/.test(t)) type = 'shop'; else if (/مكتب/.test(t)) type = 'office'; else if (/دور/.test(t)) type = 'floor'; }
  const city = CITY[String(p.city || '').toLowerCase()] || p.city || 'جدة';
  return {
    id: String(p.id), title: t, type, typeAr: TYPES[type], deal: p.price_type === 'sale' ? 'sale' : 'rent',
    price: Number(p.price) || 0, area: Number(p.area) || 0, beds: Number(p.beds) || 0, baths: Number(p.baths) || 0,
    floor: p.floor || '', district: (p.district || '').trim(), city,
    desc: p.description_ar || p.description || '', amen: (Array.isArray(p.amenities) ? p.amenities : []).map(a => AMEN[a] || a),
    imgs: Array.isArray(p.images) ? p.images.filter(Boolean) : [], status: p.status,
    closed: p.status === 'rented' || p.status === 'sold', lic: p.ad_license || '',
    created: p.created_at, updated: p.updated_at || p.created_at
  };
}
export const pUrl = p => `/estate/p/${encodeURIComponent(p.id)}`;
export const dUrl = d => `/estate/d/${encodeURIComponent(d)}`;
export const dealWord = p => (p.deal === 'rent' ? 'للإيجار' : 'للبيع');
export const headline = p => `${p.typeAr} ${p.beds ? p.beds + ' غرف ' : ''}${dealWord(p)}${p.district ? ' في حي ' + p.district : ''}، ${p.city}`;

const HOUSE = '<svg viewBox="0 0 88 56" width="88" fill="none" aria-hidden="true"><path d="M4 54 44 4 84 54" stroke="#0F1214" stroke-width="3"/><path d="M26 54 44 32 62 54" stroke="#55A0A6" stroke-width="5"/><path d="M34 54 44 42 54 54" stroke="#55C6D0" stroke-width="5"/></svg>';

export function card(p) {
  return `<a class="card" href="${pUrl(p)}"><div class="ph">${p.imgs[0] ? `<img src="${esc(p.imgs[0])}" alt="${esc(headline(p))}" loading="lazy" decoding="async">` : HOUSE}${p.closed ? `<span class="badge done">${p.status === 'sold' ? 'تم البيع' : 'تم التأجير'}</span>` : ''}</div>
  <div class="cb"><p class="price"><b>${fmt(p.price)}</b> ر.س${p.deal === 'rent' ? ' / سنويًا' : ''}</p>${p.deal === 'rent' && !p.closed ? `<p class="mo">تقريبًا ${fmt(Math.round(p.price / 12))} ر.س شهريًا</p>` : ''}
  <h3>${esc(p.title)}</h3><p class="loc">${esc(p.district ? p.district + '، ' + p.city : p.city)}</p>
  <p class="specs">${[p.beds && p.beds + ' غرف', p.baths && p.baths + ' دورات مياه', p.area && fmt(p.area) + ' م²'].filter(Boolean).join(' · ')}</p></div></a>`;
}

const CSS = `:root{--bg:#f4f7f7;--s:#fff;--sub:#eaf0f0;--line:#dde5e6;--ink:#0f1c1e;--ink2:#4c5e61;--ink3:#6e7f82;--teal:#2a8a94;--teal2:#1f6d73;--deep:#0e3438;--sand:#b89a5e;--sandl:#f3ecdd}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 'IBM Plex Sans Arabic','Segoe UI',Tahoma,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:'Noto Kufi Arabic','Segoe UI',sans-serif;line-height:1.35;margin:0;text-wrap:balance}p{margin:0}a{color:inherit}
.wrap{width:min(1180px,100%);margin-inline:auto;padding-inline:max(16px,env(safe-area-inset-left,0px))}
.hdr{background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:5}.hdr .wrap{display:flex;align-items:center;gap:14px;min-height:62px}
.brand{display:flex;align-items:center;gap:8px;text-decoration:none}.brand img{height:24px;width:auto}.brand b{font:800 12px/1 'Noto Kufi Arabic',sans-serif;padding:5px 8px;border-radius:6px;background:var(--deep);color:#fff}
.hdr nav{margin-inline-start:auto;display:flex;gap:6px;flex-wrap:wrap}.hdr nav a{text-decoration:none;font-weight:600;color:var(--ink2);padding:8px 10px;border-radius:8px;font-size:14px}.hdr nav a:hover{background:var(--sub)}
.crumbs{font-size:13px;color:var(--ink3);padding-block:14px}.crumbs a{color:var(--teal2);text-decoration:none}.crumbs span{margin-inline:6px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 18px;border-radius:12px;background:var(--teal);color:#fff;font-weight:700;text-decoration:none;border:0;white-space:nowrap}
.btn.wa{background:#1f9d55}.btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.card{display:flex;flex-direction:column;background:var(--s);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none;transition:transform .2s,box-shadow .2s}
.card:hover{transform:translateY(-3px);box-shadow:0 18px 40px -28px rgba(14,52,56,.5)}
.ph{position:relative;aspect-ratio:4/3;background:var(--sub);display:grid;place-items:center}.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.badge{position:absolute;top:10px;inset-inline-start:10px;font:700 12px/1 inherit;padding:6px 10px;border-radius:999px;background:var(--ink);color:#fff}
.cb{padding:14px 16px;display:grid;gap:4px}.price{color:var(--ink3);font-size:13px}.price b{font-size:20px;color:var(--ink)}.mo{font-size:13px;color:var(--ink3)}
.card h3{font-size:16px;font-family:inherit;font-weight:700}.loc{color:var(--teal2);font-size:14px}.specs{font-size:13px;color:var(--ink2)}
.ftr{border-top:1px solid var(--line);margin-top:40px;padding-block:22px 40px;font-size:13px;color:var(--ink3)}.ftr .wrap{display:flex;flex-wrap:wrap;gap:8px 20px;justify-content:space-between}
.faq details{background:#fff;border:1px solid var(--line);border-radius:12px;padding:4px 16px}.faq details+details{margin-top:8px}.faq summary{cursor:pointer;font-weight:700;padding:12px 0}.faq details p{padding-bottom:14px;color:var(--ink2)}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chips a{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 12px;font-size:13px;text-decoration:none;color:var(--ink2)}
@media(max-width:640px){.hdr nav a:not(:last-child){display:none}}`;

export function page({ title, desc, canonical, image, robots = 'index,follow', jsonld = [], body }) {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}">
<link rel="canonical" href="${SITE}${canonical}"><meta property="og:type" content="website"><meta property="og:locale" content="ar_SA">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${canonical}">
<meta property="og:image" content="${esc(image || SITE + '/media/estate-hero.webp')}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0e3438"><link rel="icon" type="image/png" href="/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Kufi+Arabic:wght@700;800&family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap">
${jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
<style>${CSS}</style></head><body>
<header class="hdr"><div class="wrap"><a class="brand" href="/estate"><img src="/assets/v2/logo.webp" alt="جودة العقارية" width="624" height="98"><b>عقارات</b></a>
<nav><a href="/estate">كل العقارات</a><a href="/">عن جودة</a><a href="https://wa.me/${WA}" target="_blank" rel="noopener">واتساب</a></nav></div></header>
${body}
<footer class="ftr"><div class="wrap"><span>© ${new Date().getFullYear()} <a href="/">جودة العقارية</a> · إدارة أملاك في جدة · مرخّصة من فال وإيجار</span><span>واتساب: <span dir="ltr">+966 53 214 5552</span></span></div></footer>
<script src="/assets/chat-widget.js" defer></script>
</body></html>`;
}

export function send(res, status, html, maxAge = 300) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', `public, s-maxage=${maxAge}, stale-while-revalidate=86400`);
  res.end(html);
}
export function notFound(res, msg = 'العقار غير موجود') {
  send(res, 404, page({ title: msg + ' | عقارات جودة', desc: msg, canonical: '/estate', robots: 'noindex,follow',
    body: `<main class="wrap" style="padding-block:60px;text-align:center;display:grid;gap:16px;justify-items:center"><h1 style="font-size:26px">${esc(msg)}</h1><p style="color:var(--ink2)">ممكن يكون انحذف أو تم تأجيره. شوف العقارات المتاحة الحين.</p><a class="btn" href="/estate">كل العقارات المتاحة</a></main>` }), 60);
}
