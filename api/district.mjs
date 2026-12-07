// GET /estate/d/:name  (rewritten to /api/district?name=:name) — one landing page per Jeddah district.
import { SITE, WA, listAll, norm, esc, fmt, page, send, card, dUrl } from './_estate.mjs';

export default async function handler(req, res) {
  const name = String(req.query.name || '').trim().slice(0, 60);
  if (!name) { res.statusCode = 308; res.setHeader('Location', '/estate'); return res.end(); }
  let all;
  try { all = (await listAll()).map(norm); }
  catch (e) { console.error('[district]', e); return send(res, 503, '<!doctype html><meta charset="utf-8"><p dir="rtl">تعذّر التحميل. حدّث الصفحة بعد شوي.</p>', 10); }
  const here = all.filter(p => p.district === name);
  const live = here.filter(p => !p.closed);
  const rent = live.filter(p => p.deal === 'rent');
  const apts = rent.filter(p => p.type === 'apartment');
  const prices = rent.map(p => p.price).sort((a, b) => a - b);
  const median = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
  const ppm = rent.filter(p => p.area).map(p => p.price / p.area);
  const avgM = ppm.length ? Math.round(ppm.reduce((a, b) => a + b, 0) / ppm.length) : 0;
  const nearby = [...new Set(all.filter(p => !p.closed && p.district && p.district !== name).map(p => p.district))].slice(0, 16);
  const title = `شقق للإيجار في حي ${name} جدة${live.length ? ` (${live.length} عقار متاح)` : ''} | عقارات جودة`;
  const desc = live.length
    ? `${live.length} عقار متاح في حي ${name} بجدة${rent.length ? `، الإيجار السنوي من ${fmt(prices[0])} ريال` : ''}. صور وأسعار ومساحات، وعقود موثّقة في إيجار مع جودة العقارية.`
    : `شقق وعقارات للإيجار في حي ${name} بجدة مع جودة العقارية. ما فيه عقار متاح الحين، سجّل طلبك ونبلغك أول ما ينزل.`;
  const faq = [
    [`كم متوسط إيجار الشقق في حي ${name}؟`, rent.length ? `حسب العقارات المتاحة الآن عند جودة العقارية، الإيجار السنوي في حي ${name} يبدأ من ${fmt(prices[0])} ريال، والسعر الأوسط ${fmt(median)} ريال${avgM ? `، بمتوسط ${fmt(avgM)} ريال للمتر سنويًا` : ''}.` : `ما عندنا عقارات متاحة في حي ${name} الآن لنحسب متوسطًا. سجّل طلبك ونبلغك بالأسعار أول ما ينزل عقار.`],
    [`كيف أستأجر شقة في حي ${name} عن طريق جودة؟`, 'اختر الشقة، اطلب معاينة من صفحتها أو راسلنا على واتساب، وبعد المعاينة نوثّق العقد في منصة إيجار ونسلّمك الشقة بمحضر استلام.'],
    ['هل الأسعار المعروضة سنوية؟', 'نعم، أسعار الإيجار المعروضة سنوية بالريال السعودي، وتحت كل سعر تقدير شهري للمقارنة.']
  ];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `عقارات للإيجار في حي ${name}، جدة`, url: SITE + dUrl(name), description: desc,
      mainEntity: { '@type': 'ItemList', numberOfItems: live.length, itemListElement: live.slice(0, 30).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/estate/p/${encodeURIComponent(p.id)}`, name: p.title })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'عقارات جودة', item: SITE + '/estate' }, { '@type': 'ListItem', position: 2, name: `حي ${name}`, item: SITE + dUrl(name) }] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
  ];
  const stats = rent.length ? `<div class="stats">
    <div><span>عقارات متاحة</span><b>${live.length}</b></div><div><span>شقق للإيجار</span><b>${apts.length}</b></div>
    <div><span>أقل إيجار سنوي</span><b>${fmt(prices[0])} ر.س</b></div><div><span>السعر الأوسط</span><b>${fmt(median)} ر.س</b></div></div>` : '';
  const body = `<main class="wrap"><style>.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.stats div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:grid}.stats span{font-size:13px;color:var(--ink3)}.stats b{font-size:20px}@media(max-width:700px){.stats{grid-template-columns:1fr 1fr}}</style>
  <nav class="crumbs" aria-label="مسار التنقل"><a href="/estate">عقارات جودة</a><span>›</span>حي ${esc(name)}</nav>
  <section style="display:grid;gap:12px;margin-bottom:22px"><h1 style="font-size:clamp(24px,3.4vw,36px)">شقق وعقارات للإيجار في حي ${esc(name)}، جدة</h1>
  <p style="color:var(--ink2);max-width:72ch">${live.length ? `عندنا الآن ${live.length} عقار متاح في حي ${esc(name)}، تديره جودة العقارية مباشرة. كل عقار بسعره السنوي ومساحته وعدد غرفه، والعقد يوثّق في منصة إيجار.` : `ما فيه عقار متاح في حي ${esc(name)} الحين. العقارات عندنا تتأجّر بسرعة، فسجّل طلبك ونبلغك أول ما ينزل عقار في الحي.`}</p>
  ${stats}</section>
  ${live.length ? `<div class="grid">${live.map(card).join('')}</div>` : `<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="/estate#alert">نبّهني بعقار في ${esc(name)}</a><a class="btn wa" href="https://wa.me/${WA}?text=${encodeURIComponent('أبغى شقة للإيجار في حي ' + name)}" target="_blank" rel="noopener">اطلب عبر واتساب</a></div>`}
  ${here.some(p => p.closed) ? `<p style="margin-top:16px;color:var(--ink3);font-size:14px">أُجّر أو بيع مؤخرًا في الحي: ${here.filter(p => p.closed).length} عقار.</p>` : ''}
  <section class="faq" style="margin-top:36px"><h2 style="font-size:20px;margin-bottom:12px">أسئلة عن الإيجار في حي ${esc(name)}</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
  ${nearby.length ? `<section style="margin-top:30px;display:grid;gap:10px"><h2 style="font-size:18px">أحياء أخرى فيها عقارات</h2><div class="chips">${nearby.map(d => `<a href="${dUrl(d)}">شقق للإيجار في ${esc(d)}</a>`).join('')}</div></section>` : ''}
  </main>`;
  send(res, 200, page({ title, desc, canonical: dUrl(name), image: live[0] && live[0].imgs[0], robots: live.length ? 'index,follow' : 'noindex,follow', jsonld: ld, body }));
}
