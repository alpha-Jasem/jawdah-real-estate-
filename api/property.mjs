// GET /estate/p/:id  (rewritten to /api/property?id=:id) — one server-rendered page per listing.
import { SITE, WA, sb, listAll, norm, esc, fmt, page, send, notFound, card, pUrl, dUrl, headline, dealWord } from './_estate.mjs';

const CSS = `.pg{display:grid;gap:22px;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:start}
.gal{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:16px;scrollbar-width:thin}
.gal img{flex:0 0 100%;width:100%;aspect-ratio:16/10;object-fit:cover;scroll-snap-align:start;border-radius:16px;background:var(--sub)}
.gal .ph{flex:0 0 100%;border-radius:16px}
.side{position:sticky;top:80px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:20px;display:grid;gap:12px}
.side .pr b{font-size:30px;color:var(--ink)}.side .pr{color:var(--ink3)}
.kv{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.kv div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:grid}.kv span{font-size:12px;color:var(--ink3)}.kv b{font-size:17px}
.amen{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:0}.amen li{border:1px solid var(--line);background:#fff;border-radius:8px;padding:4px 10px;font-size:14px}
.note{background:var(--sandl);border-radius:12px;padding:10px 14px;font-size:14px;color:#6e5730}
.closed{background:var(--ink);color:#fff;border-radius:12px;padding:12px 16px;font-weight:700}
@media(max-width:860px){.pg{grid-template-columns:1fr}.side{position:static}.kv{grid-template-columns:repeat(2,minmax(0,1fr))}}`;

export default async function handler(req, res) {
  const id = String(req.query.id || '').trim();
  if (!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d{1,12})$/i.test(id)) return notFound(res);
  let rows, all;
  try { [rows, all] = await Promise.all([sb(`properties?select=*&id=eq.${encodeURIComponent(id)}&limit=1`), listAll()]); }
  catch (e) { console.error('[property]', e); return send(res, 503, '<!doctype html><meta charset="utf-8"><p dir="rtl">تعذّر تحميل العقار. حدّث الصفحة بعد شوي.</p>', 10); }
  const raw = rows && rows[0];
  if (!raw || !['active', 'rented', 'sold'].includes(raw.status)) return notFound(res);
  const p = norm(raw);
  const h = headline(p);
  const others = all.map(norm).filter(x => x.id !== p.id && !x.closed);
  const similar = [...others.filter(x => x.district === p.district && x.deal === p.deal), ...others.filter(x => x.district !== p.district && x.type === p.type && x.deal === p.deal)].slice(0, 6);
  const desc = `${h}: ${p.beds ? p.beds + ' غرف، ' : ''}${p.area ? p.area + ' م²، ' : ''}${fmt(p.price)} ريال${p.deal === 'rent' ? ' سنويًا' : ''}. ${p.desc}`.slice(0, 158);
  const waText = encodeURIComponent(`مرحباً، أبغى أستفسر عن: ${p.title}${p.district ? ' – حي ' + p.district : ''}\n${SITE}${pUrl(p)}`);
  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'RealEstateListing', name: h, description: p.desc || h, url: SITE + pUrl(p),
      datePosted: p.created, image: p.imgs.length ? p.imgs : undefined,
      offers: { '@type': 'Offer', price: p.price, priceCurrency: 'SAR', availability: p.closed ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
        businessFunction: p.deal === 'rent' ? 'http://purl.org/goodrelations/v1#LeaseOut' : 'http://purl.org/goodrelations/v1#Sell',
        ...(p.deal === 'rent' ? { priceSpecification: { '@type': 'UnitPriceSpecification', price: p.price, priceCurrency: 'SAR', unitCode: 'ANN' } } : {}),
        seller: { '@type': 'RealEstateAgent', name: 'جودة العقارية', telephone: '+966532145552', url: SITE } },
      itemOffered: { '@type': p.type === 'villa' ? 'SingleFamilyResidence' : p.type === 'apartment' ? 'Apartment' : 'Accommodation',
        numberOfRooms: p.beds || undefined, numberOfBathroomsTotal: p.baths || undefined,
        floorSize: p.area ? { '@type': 'QuantitativeValue', value: p.area, unitCode: 'MTK' } : undefined,
        address: { '@type': 'PostalAddress', addressLocality: p.city, addressRegion: p.district || undefined, addressCountry: 'SA' },
        amenityFeature: p.amen.map(a => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })) }
    },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'عقارات جودة', item: SITE + '/estate' },
      ...(p.district ? [{ '@type': 'ListItem', position: 2, name: `عقارات ${dealWord(p)} في ${p.district}`, item: SITE + dUrl(p.district) }] : []),
      { '@type': 'ListItem', position: p.district ? 3 : 2, name: p.title, item: SITE + pUrl(p) }] }
  ];
  const gal = p.imgs.length ? p.imgs.map((u, i) => `<img src="${esc(u)}" alt="${esc(h)} - صورة ${i + 1}" loading="${i ? 'lazy' : 'eager'}">`).join('') : `<div class="ph" style="aspect-ratio:16/10"></div>`;
  const body = `<main class="wrap"><style>${CSS}</style>
  <nav class="crumbs" aria-label="مسار التنقل"><a href="/estate">عقارات جودة</a><span>›</span>${p.district ? `<a href="${dUrl(p.district)}">${esc(p.district)}</a><span>›</span>` : ''}${esc(p.title)}</nav>
  <div class="pg"><div style="display:grid;gap:18px">
    <div class="gal" tabindex="0" aria-label="صور العقار">${gal}</div>
    <h1 style="font-size:clamp(22px,3vw,30px)">${esc(h)}</h1>
    ${p.closed ? `<p class="closed">${p.status === 'sold' ? 'تم بيع هذا العقار' : 'تم تأجير هذا العقار'}. شوف العقارات المشابهة تحت.</p>` : ''}
    <div class="kv"><div><span>الغرف</span><b>${p.beds || '—'}</b></div><div><span>دورات المياه</span><b>${p.baths || '—'}</b></div><div><span>المساحة</span><b>${p.area ? fmt(p.area) + ' م²' : '—'}</b></div><div><span>الدور</span><b>${esc(p.floor || '—')}</b></div></div>
    ${p.desc ? `<section><h2 style="font-size:19px;margin-bottom:6px">عن العقار</h2><p style="color:var(--ink2);white-space:pre-line">${esc(p.desc)}</p></section>` : ''}
    ${p.amen.length ? `<section><h2 style="font-size:19px;margin-bottom:8px">المزايا</h2><ul class="amen">${p.amen.map(a => `<li>${esc(a)}</li>`).join('')}</ul></section>` : ''}
    ${p.deal === 'rent' ? '<p class="note">العقد يُسجَّل في منصة إيجار، وطريقة الدفع (دفعة أو دفعات) يتفق عليها مع المالك.</p>' : ''}
  </div>
  <aside class="side"><p class="pr"><b class="num">${fmt(p.price)}</b> ر.س${p.deal === 'rent' ? ' / سنويًا' : ''}</p>
    ${p.deal === 'rent' ? `<p style="color:var(--ink3);font-size:14px">تقريبًا ${fmt(Math.round(p.price / 12))} ر.س شهريًا</p>` : ''}
    <p class="loc" style="color:var(--teal2)">${esc(p.district ? 'حي ' + p.district + '، ' + p.city : p.city)}</p>
    ${p.closed ? `<a class="btn" href="/estate#alert">نبّهني بعقار مشابه</a>` : `<a class="btn" href="/estate#p-${esc(p.id)}">اطلب معاينة</a><a class="btn wa" href="https://wa.me/${WA}?text=${waText}" target="_blank" rel="noopener">اسأل عنه في واتساب</a>`}
    ${p.lic ? `<p style="font-size:13px;color:var(--ink3)">رقم ترخيص الإعلان: <b dir="ltr">${esc(p.lic)}</b></p>` : ''}
    <p style="font-size:13px;color:var(--ink3)">${p.typeAr} ${dealWord(p)} · أُضيف ${new Date(p.created).toLocaleDateString('ar-SA', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
  </aside></div>
  ${similar.length ? `<section style="margin-top:36px;display:grid;gap:14px"><h2 style="font-size:20px">${p.district ? `عقارات مشابهة في ${esc(p.district)} وقريب منها` : 'عقارات مشابهة'}</h2><div class="grid">${similar.map(card).join('')}</div>${p.district ? `<a href="${dUrl(p.district)}" style="color:var(--teal2);font-weight:700">كل العقارات في حي ${esc(p.district)} ←</a>` : ''}</section>` : ''}
  </main>`;
  send(res, 200, page({ title: `${h} | ${fmt(p.price)} ريال | عقارات جودة`, desc, canonical: pUrl(p), image: p.imgs[0], robots: p.closed ? 'noindex,follow' : 'index,follow', jsonld: ld, body }));
}
