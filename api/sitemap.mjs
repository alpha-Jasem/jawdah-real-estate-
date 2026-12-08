// GET /sitemap.xml (rewritten to /api/sitemap) — home, /estate, every live listing and every district that has one.
import { SITE, listAll, norm, pUrl, dUrl } from './_estate.mjs';

const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const day = d => (d ? new Date(d) : new Date()).toISOString().slice(0, 10);

export default async function handler(req, res) {
  let props = [];
  try { props = (await listAll()).map(norm).filter(p => !p.closed); } catch (e) { console.error('[sitemap]', e); }
  const newest = props.reduce((m, p) => (p.updated > m ? p.updated : m), '2026-12-08');
  const districts = [...new Set(props.map(p => p.district).filter(Boolean))];
  const urls = [
    { loc: '/', mod: '2026-12-08', freq: 'weekly', pr: '1.0' },
    { loc: '/property-management-jeddah', mod: '2026-12-08', freq: 'monthly', pr: '0.9' },
    { loc: '/compare/property-management-company-vs-real-estate-office', mod: '2026-12-08', freq: 'monthly', pr: '0.8' },
    { loc: '/compare/self-manage-vs-property-management-company', mod: '2026-12-08', freq: 'monthly', pr: '0.8' },
    { loc: '/guides/ejar-contract-documentation', mod: '2026-12-08', freq: 'monthly', pr: '0.8' },
    { loc: '/guides/verify-fal-license-property-management', mod: '2026-12-08', freq: 'monthly', pr: '0.8' },
    { loc: '/guides/collect-late-rent-jeddah', mod: '2026-12-08', freq: 'monthly', pr: '0.8' },
    { loc: '/guides/property-management-cost-jeddah', mod: '2026-12-08', freq: 'monthly', pr: '0.8' },
    { loc: '/estate', mod: day(newest), freq: 'daily', pr: '0.9' },
    ...districts.map(d => ({ loc: dUrl(d), mod: day(props.filter(p => p.district === d).reduce((m, p) => (p.updated > m ? p.updated : m), '')), freq: 'daily', pr: '0.8' })),
    ...props.map(p => ({ loc: pUrl(p), mod: day(p.updated), freq: 'weekly', pr: '0.7', img: p.imgs[0] }))
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(u => `  <url><loc>${x(SITE + u.loc)}</loc><lastmod>${u.mod}</lastmod><changefreq>${u.freq}</changefreq><priority>${u.pr}</priority>${u.img ? `<image:image><image:loc>${x(u.img)}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>`;
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=86400');
  res.end(xml);
}
