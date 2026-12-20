// «العقارات» — ported from #page-properties, renderPropsTable(), loadAlerts() table, hide-after,
// setPropertyStatus(), deleteProperty(), CSV template/import.
import { useState } from 'react';
import { S, sb, bump, useStore, showToast, pageClass, openAddProperty, openEditProperty } from '../lib/store';
import { loadProperties, loadAlerts } from '../lib/data';
import { PROP_KINDS, PROP_STATUS, alertMatches, waTo, propLink } from '../lib/util';
import { Icon } from '../ui/Icon';

async function saveHideAfter(v: string) {
  S.hideAfter = v; bump();
  const { error } = await sb.from('site_settings').upsert({ key: 'listing_hide_after_hours', value: String(v) }, { onConflict: 'key' });
  showToast(error ? 'خطأ: ' + error.message : 'تم حفظ الإعداد ✓', error ? 'error' : 'success');
}
async function setPropertyStatus(id: any, status: string) {
  const p = S.PROPERTIES.find((x: any) => x.id === id);
  const prev = p?.status;
  if (p) { p.status = status; bump(); }
  const { error } = await sb.from('properties').update({ status }).eq('id', id);
  if (error) { if (p) { p.status = prev; bump(); } showToast('خطأ: ' + error.message, 'error'); return; }
  showToast('الحالة الآن: ' + PROP_STATUS[status] + ' ✓', 'success');
}
async function deleteProperty(id: any) {
  if (!confirm('هل تريد حذف هذا العقار؟')) return;
  const { error } = await sb.from('properties').delete().eq('id', id);
  if (error) { showToast('خطأ في الحذف', 'error'); return; }
  showToast('تم حذف العقار ✓', 'success');
  await loadProperties();
}
async function markAlertNotified(id: any) { await sb.from('property_alerts').update({ notified_at: new Date().toISOString() }).eq('id', id); }
async function deleteAlert(id: any) {
  if (!confirm('حذف طلب التنبيه هذا؟')) return;
  const { error } = await sb.from('property_alerts').delete().eq('id', id);
  if (error) { showToast('خطأ في الحذف', 'error'); return; }
  await loadAlerts(); bump();
}
function copyLink(p: any) {
  navigator.clipboard.writeText(propLink(p)).then(() => showToast('تم نسخ رابط العقار', 'success'), () => showToast(propLink(p), 'info'));
}

// ═══ CSV import (opens from Excel: Save As CSV UTF-8) ═══
const CSV_COLS = ['title', 'deal', 'type', 'price', 'area', 'beds', 'baths', 'district', 'city', 'floor', 'license', 'amenities', 'description', 'status'];
function downloadPropertiesTemplate() {
  const rows = [CSV_COLS, ['شقة 3 غرف في الروضة', 'rent', 'apartment', '45000', '140', '3', '2', 'الروضة', 'جدة', '2', '7200012345', 'مصعد، موقف خاص', 'شقة جديدة قريبة من الخدمات', 'active'],
    ['فيلا للبيع في أبحر', 'sale', 'villa', '2400000', '450', '5', '6', 'أبحر الشمالية', 'جدة', '', '', 'حديقة، مسبح', '', 'active']];
  const csv = '\ufeff' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'jawdah-properties-template.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function parseCSV(t: string) {
  t = t.replace(/^\ufeff/, ''); const rows: string[][] = []; let row: string[] = [], f = '', q = false;
  const delim = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim()));
}
async function importPropertiesCSV(input: HTMLInputElement) {
  const file = input.files && input.files[0]; input.value = '';
  if (!file) return;
  const rows = parseCSV(await file.text());
  if (rows.length < 2) { showToast('الملف فاضي أو بدون صفوف', 'error'); return; }
  const head = rows[0].map(h => h.trim().toLowerCase());
  const idx = (k: string) => head.indexOf(k);
  if (idx('title') < 0 || idx('price') < 0) { showToast('لازم يكون في الملف عمودا title وprice. نزّل القالب.', 'error'); return; }
  const g = (r: string[], k: string) => (idx(k) >= 0 ? String(r[idx(k)] || '').trim() : '');
  const num = (v: any) => parseFloat(String(v).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^\d.]/g, '')) || 0;
  const KINDS = ['apartment', 'villa', 'floor', 'annex', 'shop', 'office', 'land'], ST = ['active', 'rented', 'sold', 'inactive'];
  const payloads: any[] = [], bad: number[] = [];
  rows.slice(1).forEach((r, n) => {
    const title_ar = g(r, 'title'), price = num(g(r, 'price'));
    if (!title_ar || !price) { bad.push(n + 2); return; }
    const kind = g(r, 'type').toLowerCase();
    payloads.push({
      title_ar, price, price_type: g(r, 'deal').toLowerCase() === 'sale' ? 'sale' : 'rent',
      area: num(g(r, 'area')), beds: parseInt(String(num(g(r, 'beds')))) || 0, baths: parseInt(String(num(g(r, 'baths')))) || 0,
      district: g(r, 'district'), city: g(r, 'city') || 'جدة',
      status: ST.includes(g(r, 'status').toLowerCase()) ? g(r, 'status').toLowerCase() : 'active',
      amenities: g(r, 'amenities').split(/[،,]/).map(x => x.trim()).filter(Boolean),
      property_type: KINDS.includes(kind) ? kind : 'apartment', floor: g(r, 'floor') || null,
      ad_license: g(r, 'license') || null, description_ar: g(r, 'description') || null, images: [],
    });
  });
  if (!payloads.length) { showToast('ما لقيت صفوف صالحة (العنوان والسعر مطلوبين)', 'error'); return; }
  if (!confirm(`بيتم إضافة ${payloads.length} عقار${bad.length ? ' (تخطّيت ' + bad.length + ' صف ناقص)' : ''}. تكمل؟`)) return;
  let { error } = await sb.from('properties').insert(payloads);
  if (error && /column|schema cache/i.test(error.message)) {
    const slim = payloads.map(({ property_type, floor, ad_license, description_ar, ...p }) => p);
    ({ error } = await sb.from('properties').insert(slim));
  }
  if (error) { showToast('خطأ: ' + error.message, 'error'); return; }
  showToast(`تمت إضافة ${payloads.length} عقار ✓ أضف الصور من زر تعديل`, 'success');
  await loadProperties();
}

const td13 = { fontSize: 13 } as const;
const muted13 = { color: 'var(--fg-muted)', fontSize: 13 } as const;

export function Properties() {
  useStore();
  const [q, setQ] = useState('');
  const [f, setF] = useState('all');
  const P = S.PROPERTIES;
  const qq = q.trim();
  const rows = P.filter((p: any) => (f === 'all' || p.status === f) && (!qq || (p.title + ' ' + p.location).includes(qq)));

  return (
    <div className={pageClass('properties')} id="page-properties" data-screen-label="03 Properties">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24 }}>
        <div>
          <div className="eyebrow">موقع العقارات</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, marginTop: 6 }}>إدارة العقارات</h1>
          <div style={{ fontSize: 13, color: 'var(--fg-muted)', marginTop: 4 }}>أي تغيير هنا يظهر في موقع العقارات مباشرة</div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a className="btn btn-secondary btn-sm" href="/estate" target="_blank" rel="noopener"><Icon name="eye" width={14} height={14} /> فتح موقع العقارات</a>
          <button className="btn btn-secondary btn-sm" onClick={downloadPropertiesTemplate}><Icon name="download" width={14} height={14} /> قالب Excel/CSV</button>
          <button className="btn btn-secondary btn-sm" onClick={() => (document.getElementById('prop-csv') as HTMLInputElement).click()}><Icon name="upload" width={14} height={14} /> استيراد عقارات</button>
          <input type="file" id="prop-csv" accept=".csv,text/csv" style={{ display: 'none' }} onChange={e => importPropertiesCSV(e.currentTarget)} />
          <button className="btn btn-primary" onClick={() => openAddProperty()}><Icon name="plus" width={14} height={14} /> عقار جديد</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12, marginBottom: 20 }}>
        <div className="panel" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--brand-teal-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="home" width={18} height={18} style={{ color: 'var(--brand-teal-700)' }} /></div>
          <div><div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 500 }} id="ps-active">{P.filter((p: any) => p.status === 'active').length}</div><div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>معروض في الموقع</div></div>
        </div>
        <div className="panel" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--success-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="key" width={18} height={18} style={{ color: 'var(--success-500)' }} /></div>
          <div><div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 500 }} id="ps-closed">{P.filter((p: any) => p.status === 'rented' || p.status === 'sold').length}</div><div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>تم تأجيرها / بيعها</div></div>
        </div>
        <div className="panel" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--ink-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="eye-off" width={18} height={18} style={{ color: 'var(--fg-muted)' }} /></div>
          <div><div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 500 }} id="ps-hidden">{P.filter((p: any) => p.status === 'inactive').length}</div><div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>مخفي</div></div>
        </div>
        <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label htmlFor="hide-after" style={{ fontSize: 12, color: 'var(--fg-muted)' }}>بعد التأجير أو البيع، العقار يختفي من القائمة الرئيسية</label>
          <select className="form-input" id="hide-after" value={S.hideAfter} onChange={e => saveHideAfter(e.target.value)} style={{ minHeight: 36 }}>
            <option value="0">فوراً</option>
            <option value="2">بعد ساعتين</option>
            <option value="24">بعد 24 ساعة</option>
            <option value="72">بعد 3 أيام</option>
          </select>
        </div>
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div className="search-bar" style={{ maxWidth: 280 }}>
            <Icon name="search" width={14} height={14} style={{ color: 'var(--fg-muted)' }} />
            <input id="props-search" placeholder="بحث بالاسم أو الحي…" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <select className="form-input" id="props-filter" value={f} onChange={e => setF(e.target.value)} style={{ maxWidth: 180, minHeight: 34 }}>
            <option value="all">كل الحالات</option>
            <option value="active">متاح</option>
            <option value="rented">تم التأجير</option>
            <option value="sold">تم البيع</option>
            <option value="inactive">مخفي</option>
          </select>
        </div>
        <div className="table-wrap">
          <table id="props-table">
            <thead>
              <tr>
                <th>العقار</th>
                <th>النوع</th>
                <th>السعر</th>
                <th>المساحة</th>
                <th>الحالة</th>
                <th>عملاء ينتظرون مثله</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody id="props-tbody">
              {!S.dataReady ? null : !rows.length
                ? <tr><td colSpan={7} style={{ color: 'var(--fg-muted)', fontSize: 13, padding: 20 }}>ما فيه عقارات هنا. اضغط «عقار جديد» لإضافة أول عقار.</td></tr>
                : rows.map((p: any) => {
                  const waiting = S.ALERTS.filter((a: any) => alertMatches(a, p)).length;
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {p.images && p.images[0]
                            ? <img src={p.images[0]} alt="" style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />
                            : <div style={{ width: 44, height: 44, borderRadius: 8, background: 'linear-gradient(135deg,#3AA9B3,#174F55)', flexShrink: 0 }}></div>}
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600 }}>{p.title}</div>
                            <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{PROP_KINDS[p.kind] || ''} · {p.location}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className={'badge ' + (p.type === 'sale' ? 'badge-ink' : 'badge-teal')}>{p.type === 'sale' ? 'للبيع' : 'للإيجار'}</span></td>
                      <td style={{ fontFamily: 'var(--font-display)', fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>{`${Number(p.price).toLocaleString('en-US')} ${p.type === 'rent' ? 'ر.س/سنة' : 'ر.س'}`}</td>
                      <td style={td13}>{`${p.area} م²  `}<span style={{ color: 'var(--fg-muted)' }}>{`${p.beds}غ ${p.baths}ح`}</span></td>
                      <td>
                        <select className="form-input" aria-label={'حالة ' + p.title} style={{ minHeight: 32, fontSize: 13, padding: '0 8px', maxWidth: 130 }} value={p.status} onChange={e => setPropertyStatus(p.id, e.target.value)}>
                          {Object.entries(PROP_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums', fontSize: 13 }}>{waiting ? <span className="badge badge-teal">{waiting} عميل</span> : <span style={{ color: 'var(--fg-muted)' }}>—</span>}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-ghost btn-sm" title="تعديل" onClick={() => openEditProperty(p)}><Icon name="edit-2" width={13} height={13} /></button>
                          <button className="btn btn-ghost btn-sm" title="نسخ رابط العقار" onClick={() => copyLink(p)}><Icon name="link" width={13} height={13} /></button>
                          <button className="btn btn-ghost btn-sm" title="حذف نهائي" style={{ color: 'var(--danger-500)' }} onClick={() => deleteProperty(p.id)}><Icon name="trash-2" width={13} height={13} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 600 }}>عملاء ينتظرون عقار</div>
          <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>سجّلوا من الموقع عبر زر نبّهني. لما تضيف عقار يناسبهم، راسلهم من هنا.</div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>العميل</th><th>الطلب</th><th>عقارات مناسبة الآن</th><th>التاريخ</th><th></th></tr></thead>
            <tbody id="alerts-tbody">
              {!S.dataReady ? <tr><td colSpan={5} style={muted13}>جارٍ التحميل…</td></tr>
                : S.alertsError ? <tr><td colSpan={5} style={muted13}>جدول التنبيهات غير موجود بعد. شغّل ملف supabase/aqarat_migration.sql في Supabase.</td></tr>
                  : !S.ALERTS.length ? <tr><td colSpan={5} style={muted13}>ما فيه طلبات تنبيه بعد.</td></tr>
                    : S.ALERTS.map((a: any) => {
                      const matches = P.filter((p: any) => alertMatches(a, p));
                      const want = [PROP_KINDS[a.property_type] || 'أي نوع', a.district ? 'حي ' + a.district : '', a.min_beds ? a.min_beds + '+ غرف' : '', a.max_budget ? 'حتى ' + Number(a.max_budget).toLocaleString('en-US') : ''].filter(Boolean).join(' · ');
                      const msg = matches.length
                        ? `مرحباً ${a.name || ''}، معك جودة العقارية. نزل عقار يناسب طلبك:\n` + matches.slice(0, 3).map((p: any) => `${p.title} – ${Number(p.price).toLocaleString('en-US')} ر.س\n${propLink(p)}`).join('\n')
                        : `مرحباً ${a.name || ''}، معك جودة العقارية بخصوص طلبك (${want}).`;
                      return (
                        <tr key={a.id}>
                          <td><div style={{ fontSize: 13, fontWeight: 600 }}>{a.name || 'بدون اسم'}</div><div style={{ fontSize: 12, color: 'var(--fg-muted)', direction: 'ltr', textAlign: 'right' }}>{a.phone}</div></td>
                          <td style={td13}>{want}</td>
                          <td style={td13}>{matches.length ? <span className="badge badge-teal">{matches.length} عقار</span> : <span style={{ color: 'var(--fg-muted)' }}>لا يوجد</span>}{a.notified_at ? <>{' '}<span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>· تم التواصل</span></> : null}</td>
                          <td style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{new Date(a.created_at).toLocaleDateString('ar-SA')}</td>
                          <td><div style={{ display: 'flex', gap: 4 }}>
                            <a className="btn btn-secondary btn-sm" target="_blank" rel="noopener" href={waTo(a.phone, msg)} onClick={() => markAlertNotified(a.id)}>راسله واتساب</a>
                            <button className="btn btn-ghost btn-sm" title="حذف الطلب" style={{ color: 'var(--danger-500)' }} onClick={() => deleteAlert(a.id)}><Icon name="trash-2" width={13} height={13} /></button>
                          </div></td>
                        </tr>
                      );
                    })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
