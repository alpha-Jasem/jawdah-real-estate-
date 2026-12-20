// «عملاء موقع العقارات» — ported from #page-customers, loadCustomers(), renderCustomers().
import { useState } from 'react';
import { S, useStore, pageClass } from '../lib/store';
import { PROP_KINDS, waTo } from '../lib/util';
import { Icon } from '../ui/Icon';

function showPhoneLocal(d: any) { d = String(d || ''); return /^9665\d{8}$/.test(d) ? '0' + d.slice(3) : d; }
function customerItems(c: any) {
  const same = (x: any) => (x.customer_id && x.customer_id === c.id) || (x.phone && String(x.phone).replace(/[^\d]/g, '') === c.phone);
  return { leads: S.CUST_LEADS.filter(same), alerts: S.ALERTS.filter(same) };
}
const fmtD = (d: any) => d ? new Date(d).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' }) : '—';
const muted13 = { color: 'var(--fg-muted)', fontSize: 13 } as const;
const big = { fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 500 } as const;
const small = { fontSize: 11, color: 'var(--fg-muted)' } as const;

export function Customers() {
  useStore();
  const [q, setQ] = useState('');
  const C = S.CUSTOMERS;
  const ready = S.custLoaded && !S.custError;
  const week = Date.now() - 7 * 864e5;
  const qq = q.trim();
  const rows = C.filter((c: any) => !qq || (c.name + ' ' + c.phone + ' ' + showPhoneLocal(c.phone)).includes(qq));
  return (
    <div className={pageClass('customers')} id="page-customers" data-screen-label="03b Customers">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 24 }}>
        <div>
          <div className="eyebrow">موقع العقارات</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, marginTop: 6 }}>العملاء المسجّلون</h1>
          <div style={{ fontSize: 13, color: 'var(--fg-muted)', marginTop: 4 }}>كل عميل سجّل دخوله في موقع العقارات أو طلب معاينة أو تنبيه</div>
        </div>
        <div className="search-bar" style={{ maxWidth: 280 }}>
          <Icon name="search" width={14} height={14} style={{ color: 'var(--fg-muted)' }} />
          <input id="cust-search" placeholder="بحث بالاسم أو الجوال…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12, marginBottom: 20 }}>
        <div className="panel" style={{ padding: 14 }}><div style={big} id="cs-total">{ready ? C.length : 0}</div><div style={small}>عميل مسجّل</div></div>
        <div className="panel" style={{ padding: 14 }}><div style={big} id="cs-week">{ready ? C.filter((c: any) => (new Date(c.created_at) as any) > week).length : 0}</div><div style={small}>سجّلوا آخر 7 أيام</div></div>
        <div className="panel" style={{ padding: 14 }}><div style={big} id="cs-active">{ready ? C.filter((c: any) => (new Date(c.last_seen_at) as any) > week).length : 0}</div><div style={small}>زاروا الموقع آخر 7 أيام</div></div>
        <div className="panel" style={{ padding: 14 }}><div style={big} id="cs-req">{ready ? C.filter((c: any) => { const i = customerItems(c); return i.leads.length || i.alerts.length; }).length : 0}</div><div style={small}>عندهم طلب معاينة أو تنبيه</div></div>
      </div>
      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead><tr><th>العميل</th><th>الجوال</th><th>سجّل في</th><th>آخر زيارة</th><th>الزيارات</th><th>طلباته</th><th></th></tr></thead>
            <tbody id="customers-tbody">
              {!S.custLoaded ? <tr><td colSpan={7} style={muted13}>جارٍ التحميل…</td></tr>
                : S.custError ? <tr><td colSpan={7} style={muted13}>جدول العملاء غير موجود بعد. شغّل ملف supabase/aqarat_migration.sql في Supabase.</td></tr>
                  : !rows.length ? <tr><td colSpan={7} style={{ ...muted13, padding: 20 }}>ما فيه عملاء مسجّلين بعد.</td></tr>
                    : rows.map((c: any) => {
                      const it = customerItems(c);
                      const reqs = [
                        ...it.leads.map((l: any, i: number) => <div key={'l' + i} style={{ fontSize: 12 }}>معاينة: {l.properties?.title_ar || (l.notes || '').replace('طلب معاينة: ', '').split(' · ')[0] || '—'}</div>),
                        ...it.alerts.map((a: any, i: number) => <div key={'a' + i} style={{ fontSize: 12, color: 'var(--fg-muted)' }}>تنبيه: {[PROP_KINDS[a.property_type] || 'أي نوع', a.district || '', a.max_budget ? 'حتى ' + Number(a.max_budget).toLocaleString('en-US') : ''].filter(Boolean).join(' · ')}</div>),
                      ];
                      return (
                        <tr key={c.id}>
                          <td><div style={{ fontSize: 13, fontWeight: 600 }}>{c.name}</div></td>
                          <td style={{ direction: 'ltr', textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontSize: 13 }}>{showPhoneLocal(c.phone)}</td>
                          <td style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{fmtD(c.created_at)}</td>
                          <td style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{fmtD(c.last_seen_at)}</td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', fontSize: 13 }}>{c.visits || 1}</td>
                          <td>{reqs.length ? reqs : <span style={{ color: 'var(--fg-muted)', fontSize: 12 }}>—</span>}</td>
                          <td><a className="btn btn-secondary btn-sm" target="_blank" rel="noopener" href={waTo(c.phone, 'مرحباً ' + c.name + '، معك جودة العقارية.')}>واتساب</a></td>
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
