// «الرئيسية» — ported from #page-overview, renderEstateOverview(), renderJdExtras(), renderJdTable(),
// renderMgOverview(), renderActivityFeed(), renderCharts() (visits) and renderSparklines().
import { Fragment, useEffect, useRef, useState } from 'react';
import { S, bump, useStore, navTo, showToast, openModal, closeModal, isOpen, openAddProperty, openEditProperty, pageClass } from '../lib/store';
import { waTo, PROP_KINDS, SOURCE_LABELS, STAGES, mgFmt, mgPayState, mgActive, mgDaysTo, mgToday, mtIsOpen } from '../lib/util';
import { updateLeadStage } from '../lib/data';
import { saveTargetValue } from '../lib/settings';
import { Chart, TEAL, TEAL_LIGHT, buildVisitsLabels, buildVisitsData, buildClientsData, buildWAData } from '../lib/charts';
import { Icon } from '../ui/Icon';
import { AreaChart, Area } from '../components/charts/area-chart';
import { Grid } from '../components/charts/grid';
import { XAxis } from '../components/charts/x-axis';
import { ChartTooltip } from '../components/charts/tooltip';
import { CountUp } from '../ui/CountUp';

const EST_SRC = (l: any) => /عقارات|estate|aqarat/i.test(l.source || '') || /^طلب معاينة/.test(l.notes || '');
const JD_ST: Record<string, [string, string]> = { active: ['متاح', 'on'], inactive: ['مخفي', 'hold'], rented: ['مؤجّر', 'done'], sold: ['مباع', 'done'] };
const jdImg = (p: any) => (p && p.images && p.images[0]) || '';
const jdPrice = (p: any) => p.price ? Number(p.price).toLocaleString('en-US') + (p.type === 'rent' ? ' ر.س/سنة' : ' ر.س') : 'السعر عند التواصل';
const bgUrl = (u: string) => `url("${u}")`;
const DAY = 864e5;

function jdSpark(series: number[]) {
  const max = Math.max(1, ...series);
  return series.map((v, i) => <span key={i} className={i >= series.length - 4 ? 'hot' : ''} style={{ height: Math.max(8, Math.round(v / max * 100)) + '%' }}></span>);
}
function jdPerDay(arr: any[], getT: (x: any) => any, n: number) {
  return Array.from({ length: n }, (_, i) => {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - (n - 1) + i);
    const a = d0.getTime(), b = a + DAY;
    return arr.filter(x => { const t = new Date(getT(x)).getTime(); return t >= a && t < b; }).length;
  });
}
function jdLeadProp(l: any) {
  return (l.pid && S.PROPERTIES.find((x: any) => String(x.id) === String(l.pid))) || S.PROPERTIES.find((x: any) => x.title === l.property) || null;
}

async function estSetStage(id: any, value: string) {
  const l = S.LEADS.find((x: any) => String(x.id) === String(id)); if (l) l.stage = value;
  bump();
  await updateLeadStage(id, value);
  showToast('تم تحديث حالة الطلب', 'success');
}

// ── period buttons share one look in the original (inline styles toggled) ──
const PERIOD_ON = { background: 'rgba(62,205,196,.25)', color: '#1a8a84', border: '1px solid rgba(62,205,196,.4)', fontWeight: 600 } as const;
const PERIOD_OFF = { background: 'rgba(0,0,0,.06)', color: 'var(--fg-muted)', border: '1px solid rgba(0,0,0,.1)' } as const;

function visitsRows(period: string) {
  const labels = buildVisitsLabels(period), v = buildVisitsData(period), c = buildClientsData(period), w = buildWAData(period);
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dateAt = (i: number) => {
    if (period === 'week') { const d = new Date(base); d.setDate(base.getDate() - base.getDay() + i); return d; }
    if (period === 'month') return new Date(now.getFullYear(), now.getMonth(), i * 7 + 1);
    return new Date(now.getFullYear(), now.getMonth() + i, 1);
  };
  return { labels, rows: labels.map((_, i) => ({ date: dateAt(i), visits: v[i] || 0, clients: c[i] || 0, wa: w[i] || 0 })) };
}

function VisitsChart({ period }: { period: string }) {
  useStore();
  if (!S.dataReady) return <div id="visitsChart"></div>;
  const { labels, rows } = visitsRows(period);
  return (
    <div id="visitsChart" style={{ height: '100%' }} dir="ltr">
      <AreaChart data={rows} aspectRatio="auto" style={{ height: '100%' }} margin={{ top: 16, right: 16, bottom: 28, left: 28 }} revealSignature={period + S.analyticsLoaded}>
        <Grid horizontal />
        <Area dataKey="visits" stroke="#3ECDC4" fill="#3ECDC4" strokeWidth={2.5} />
        <Area dataKey="clients" stroke="#A88A4F" fill="#A88A4F" strokeWidth={2.5} dashArray="6 3" />
        <Area dataKey="wa" stroke="#25D366" fill="#25D366" strokeWidth={2} />
        <XAxis tickMode="data" labels={labels} numTicks={period === 'year' ? 6 : 7} />
        <ChartTooltip showDatePill={false} dateLabels={labels} rows={(pt: any) => [
          { color: '#3ECDC4', label: 'الزيارات', value: pt.visits },
          { color: '#A88A4F', label: 'عدد العملاء', value: pt.clients },
          { color: '#25D366', label: 'ضغطات الواتساب', value: pt.wa },
        ]} />
      </AreaChart>
    </div>
  );
}

function Spark({ id }: { id: string }) {
  useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef<any>(null);
  useEffect(() => {
    if (!S.dataReady || done.current || !ref.current) return;
    const data = [0, 0, 0, 0, 0, 0, 0];
    done.current = new Chart(ref.current, {
      type: 'line', data: { labels: data.map((_, i) => i), datasets: [{ data, borderColor: TEAL, borderWidth: 2, fill: true, backgroundColor: TEAL_LIGHT, pointRadius: 0, tension: 0.4 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } }, animation: { duration: 800 } },
    });
  }, [S.dataReady]);
  useEffect(() => () => { done.current?.destroy(); }, []);
  return <canvas id={id} ref={ref}></canvas>;
}

export function Overview() {
  useStore();
  const [range, setRange] = useState('30');
  const [fDistrict, setFDistrict] = useState('');
  const [fKind, setFKind] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fDeal, setFDeal] = useState('');
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState('week');
  const [showAll, setShowAll] = useState(false);
  const [targetDraft, setTargetDraft] = useState('');
  const [savingT, setSavingT] = useState(false);

  const P = S.PROPERTIES, L = S.LEADS;
  const now = Date.now();
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const av = P.filter((p: any) => p.status === 'active');
  const hidden = P.filter((p: any) => p.status === 'inactive').length;
  const closed = P.filter((p: any) => (p.status === 'rented' || p.status === 'sold') && p.changed && new Date(p.changed) >= monthStart).length;
  const est = L.filter(EST_SRC), fresh = est.filter((l: any) => l.stage === 'new');

  // needs attention
  const stale = av.filter((p: any) => p.created && now - (new Date(p.created) as any) > 30 * DAY).slice(0, 2);
  const attn = [
    ...fresh.slice(0, 4).map((l: any, i: number) => <li key={'l' + i}><i className="dot"></i><span>{l.name} طلب معاينة<small>{l.property} · {l.date}</small></span><a className="est-wa" target="_blank" rel="noopener" href={waTo(l.phone, 'مرحباً ' + l.name + '، معك جودة العقارية بخصوص طلب المعاينة: ' + l.property)}>واتساب</a></li>),
    ...stale.map((p: any, i: number) => <li key={'p' + i}><i className="dot info"></i><span>{p.title}<small>معروض من {Math.round((now - (new Date(p.created) as any)) / DAY)} يوم بدون تأجير</small></span><button className="btn btn-secondary btn-sm" onClick={() => navTo('properties')}>راجع</button></li>),
  ];

  // row 1
  const total = P.length;
  const pool = closed + av.length;
  const T = S.JD_TARGET;
  let closedBar: number, closedOf: string, closedSub: any;
  if (T > 0) {
    const pct = Math.round(closed / T * 100);
    closedBar = Math.min(100, pct);
    closedOf = 'من ' + T + ' هدف';
    const left = T - closed, dLeft = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() - new Date().getDate();
    closedSub = <>{left > 0 ? `باقي ${left} · ${dLeft ? dLeft + ' يوم على نهاية الشهر' : 'آخر يوم في الشهر'}` : 'حققت هدف الشهر ✓'}{' · '}<button type="button" className="jd-link jd-link-in" onClick={() => { setTargetDraft(String(T)); openModal('modal-target'); }}>تعديل الهدف</button></>;
  } else {
    closedBar = pool ? Math.round(closed / pool * 100) : 0;
    closedOf = 'من ' + pool + ' معروض';
    closedSub = <>{(pool ? 'نسبة الإغلاق ' + Math.round(closed / pool * 100) + '%' : 'ما فيه عقارات معروضة بعد') + ' · '}<button type="button" className="jd-link jd-link-in" onClick={() => { setTargetDraft(''); openModal('modal-target'); }}>حدّد هدف الشهر</button></>;
  }
  const feat = av.find(jdImg) || av[0] || P[0];
  const featOpen = () => (feat ? openEditProperty(feat) : openAddProperty());

  // row 2
  const today0 = new Date(); today0.setHours(0, 0, 0, 0);
  const convs = S.MSGS.filter((c: any) => c.firstAt);
  const rangeN = Number(range || 30);
  const inRange = est.filter((l: any) => l.created_at && now - (new Date(l.created_at) as any) < rangeN * DAY);
  const byD: Record<string, number> = {};
  inRange.forEach((l: any) => { const d = (jdLeadProp(l)?.district || '').trim() || 'غير محدد'; byD[d] = (byD[d] || 0) + 1; });
  const dl = Object.entries(byD).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const dmax = Math.max(1, ...dl.map(x => x[1]));

  // row 3 — filters
  const distOpts = [...new Set(P.map((p: any) => (p.district || '').trim()).filter(Boolean))].sort((a: any, b: any) => a.localeCompare(b, 'ar')).map((d: any) => [d, d]);
  const kindOpts = [...new Set(P.map((p: any) => p.kind))].map((k: any) => [k, PROP_KINDS[k] || k]);
  const statOpts = Object.keys(JD_ST).filter(k => P.some((p: any) => p.status === k)).map(k => [k, JD_ST[k][0]]);
  const valid = (opts: any[], v: string) => (opts.some(([x]) => x === v) ? v : '');
  const d = valid(distOpts, fDistrict), k = valid(kindOpts, fKind), s = valid(statOpts, fStatus);
  const qq = q.trim();
  const rows = P.filter((p: any) => (!d || (p.district || '').trim() === d) && (!k || p.kind === k) && (!s || p.status === s) && (!fDeal || p.type === fDeal)
    && (!qq || (p.title + ' ' + p.location + ' ' + (p.lic || '')).includes(qq)));
  const shown = rows.slice(0, 8);

  // row 3 — top districts
  const dm: Record<string, { n: number; k: Record<string, number> }> = {};
  const add = (dd: any, kk: any) => { dd = (dd || '').trim(); if (!dd) return; const o = dm[dd] || (dm[dd] = { n: 0, k: {} }); o.n++; if (kk) o.k[kk] = (o.k[kk] || 0) + 1; };
  est.filter((l: any) => l.created_at && now - (new Date(l.created_at) as any) < 30 * DAY).forEach((l: any) => { const p = jdLeadProp(l); if (p) add(p.district, p.kind); });
  S.ALERTS.filter((a: any) => !a.created_at || now - (new Date(a.created_at) as any) < 30 * DAY).forEach((a: any) => add(a.district, a.property_type));
  const top = Object.entries(dm).sort((a, b) => b[1].n - a[1].n).slice(0, 5);
  const pend = S.ALERTS.filter((a: any) => !a.notified_at);
  const want: Record<string, number> = {};
  pend.forEach((a: any) => { const w = [PROP_KINDS[a.property_type] || '', a.district ? 'في ' + a.district : ''].filter(Boolean).join(' '); if (w) want[w] = (want[w] || 0) + 1; });
  const topWant = Object.entries(want).sort((a, b) => b[1] - a[1])[0];

  // row 5 — rentals & collection
  const late = S.PAYMENTS.filter((p: any) => mgPayState(p) === 'late');
  const soon = mgActive().filter((c: any) => mgDaysTo(c.end_date) <= 60);
  const ym = mgToday().slice(0, 7);
  const paidMonth = S.PAYMENTS.filter((p: any) => p.status === 'paid' && (p.paid_at || '').slice(0, 7) === ym).reduce((sum: number, p: any) => sum + Number(p.paid_amount ?? p.amount), 0);

  // activity feed
  const items = L.map((l: any) => ({ icon: l.source === 'chatbot' ? 'message-square' : 'user', color: 'var(--brand-teal-600)', text: `عميل جديد: ${l.name}`, sub: l.property !== '—' ? l.property : (SOURCE_LABELS[l.source] || l.source), time: l.date }));
  const visible = showAll ? items : items.slice(0, 8);

  const ready = S.dataReady;
  const K = S.kpi;

  return (
    <div className={pageClass('overview')} id="page-overview" data-screen-label="01 Overview">

      <section className="est jd" aria-labelledby="est-title">
        <div className="jd-top">
          <div>
            <div className="eyebrow" id="jd-date">{ready ? new Date().toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long' }) : 'لوحة التحكم'}</div>
            <h1 id="est-title">الرئيسية</h1>
          </div>
          <div className="jd-top-actions">
            <a className="jd-btn jd-btn-ghost" href="/estate" target="_blank" rel="noopener"><Icon name="external-link" width={15} height={15} /> فتح موقع العقارات</a>
            <button type="button" className="jd-btn jd-btn-dark" onClick={() => { navTo('properties'); setTimeout(() => openAddProperty(), 150); }}><Icon name="plus" width={15} height={15} /> أضف عقار</button>
          </div>
        </div>

        {/* row 1: stats + featured */}
        <div className="jd-row">
          <div className="jd-stats">
            <div className="jd-stat">
              <span className="jd-lbl">عقارات متاحة الآن</span>
              <span className="jd-big"><b id="est-k-av">{ready ? av.length : '—'}</b> <small>عقار</small></span>
              <span className="jd-sub" id="est-k-av-s">{hidden ? hidden + ' مخفي' : 'في الموقع الآن'}</span>
              <div className="jd-meter"><i id="jd-av-bar" style={{ width: (total ? Math.round(av.length / total * 100) : 0) + '%' }}></i></div>
            </div>
            <div className="jd-stat">
              <span className="jd-lbl">أُجّرت أو بيعت هذا الشهر</span>
              <span className="jd-big"><b id="est-k-closed">{ready ? closed : '—'}</b> <small id="jd-closed-of">{ready ? closedOf : 'عقار'}</small></span>
              <span className="jd-sub" id="jd-closed-s">{ready ? closedSub : 'من الموقع مباشرة'}</span>
              <div className="jd-meter jd-meter-sand jd-live"><i id="jd-closed-bar" style={{ width: (ready ? closedBar : 0) + '%' }}></i></div>
            </div>
          </div>
          <div className={'jd-feature' + (ready ? ' is-link' : '')} id="jd-feature" tabIndex={ready ? 0 : undefined} role={ready ? 'button' : undefined}
            onClick={ready ? featOpen : undefined} onKeyDown={ready ? (e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); featOpen(); } }) : undefined}>
            <div className="jd-feature-img" id="jd-feature-img">
              {!ready ? <span>صورة العقار المميز</span> : feat ? (jdImg(feat) ? <img src={jdImg(feat)} alt={feat.title} loading="lazy" /> : <span>أضف صور لهذا العقار عشان تظهر هنا</span>) : <span>ما فيه عقارات بعد</span>}
            </div>
            <div className="jd-chip"><span id="jd-feature-k">{!ready ? 'عقار مميز' : feat ? (jdImg(feat) ? 'عقار مميز · اضغط للتعديل' : 'بدون صور · اضغط لإضافتها') : 'ابدأ من هنا'}</span><strong id="jd-feature-t">{!ready ? '—' : feat ? feat.title + (feat.district ? ' · ' + feat.district : '') : 'أضف أول عقار'}</strong></div>
          </div>
        </div>

        {/* row 2: minis + districts + latest */}
        <div className="jd-row">
          <div className="jd-minis">
            <article className="jd-card jd-mini">
              <div className="jd-card-h"><h2>طلبات معاينة جديدة</h2><button type="button" className="jd-go" onClick={() => navTo('leads')} aria-label="افتح العملاء"><Icon name="arrow-up-left" width={16} height={16} /></button></div>
              <div className="jd-mini-b"><div><b className="jd-num" id="est-k-new">{ready ? fresh.length : '—'}</b><span className="jd-sub" id="est-k-new-s">{ready ? est.filter((l: any) => l.created_at && now - (new Date(l.created_at) as any) < DAY).length + ' خلال ٢٤ ساعة' : '—'}</span></div><div className="jd-spark" id="jd-spark-leads" aria-hidden="true">{ready && jdSpark(jdPerDay(est, (l: any) => l.created_at, 12))}</div></div>
            </article>
            <article className="jd-card jd-mini">
              <div className="jd-card-h"><h2>محادثات المساعد</h2><button type="button" className="jd-go" onClick={() => navTo('messages')} aria-label="افتح الرسائل"><Icon name="arrow-up-left" width={16} height={16} /></button></div>
              <div className="jd-mini-b"><div><b className="jd-num" id="jd-chats">{ready ? convs.length : '—'}</b><span className="jd-sub" id="jd-chats-s">{ready ? `${convs.filter((c: any) => new Date(c.lastAt) >= today0).length} اليوم · ${convs.filter((c: any) => c.unread > 0).length} تنتظر رد` : '—'}</span></div><div className="jd-spark" id="jd-spark-chats" aria-hidden="true">{ready && jdSpark(jdPerDay(convs, (c: any) => c.firstAt, 12))}</div></div>
            </article>
          </div>

          <article className="jd-card jd-dist">
            <div className="jd-card-h"><h2>طلبات المعاينة حسب الحي</h2>
              <label><span className="sr-only">الفترة</span><select className="jd-select" id="jd-dist-range" value={range} onChange={e => setRange(e.target.value)}><option value="7">آخر ٧ أيام</option><option value="30">آخر ٣٠ يوم</option><option value="90">آخر ٩٠ يوم</option></select></label>
            </div>
            <div><b className="jd-num" id="jd-dist-total">{ready ? inRange.length : '—'}</b><span className="jd-sub" id="jd-dist-s">{ready ? `طلب معاينة خلال ${rangeN} يوم` : 'طلب'}</span></div>
            <div className="jd-bars" id="jd-dist">
              {ready && (dl.length ? dl.map(([n, c], i) => <div className="jd-bar" key={n}><span title={n}>{n}</span><div><i className={i === 0 ? 'top' : ''} style={{ width: Math.max(14, Math.round(c / dmax * 100)) + '%' }}>{c}</i></div></div>)
                : <p className="est-empty">ما فيه طلبات معاينة في هذه الفترة.</p>)}
            </div>
          </article>

          <article className="jd-card jd-latest">
            <div className="jd-card-h"><h2>أحدث العقارات</h2><button type="button" className="jd-link" onClick={() => navTo('properties')}>كل العقارات</button></div>
            <div className="jd-pgrid" id="jd-latest">
              {ready && (P.length ? P.slice(0, 3).map((p: any) => (
                <button type="button" className="jd-pc" key={p.id} onClick={() => openEditProperty(p)} aria-label={'تعديل ' + p.title}>
                  <span className="jd-pc-img">{jdImg(p) ? <img src={jdImg(p)} alt="" loading="lazy" /> : <em>بدون صورة</em>}<span className="jd-pc-tag">{p.type === 'sale' ? 'للبيع' : 'للإيجار'}</span></span>
                  <span className="jd-pc-b"><strong>{p.title}</strong><span className="jd-pc-price">{jdPrice(p)}</span><span className="jd-pc-loc">{p.location}</span><span className="jd-pc-spec">{p.area || '—'} م² · {p.beds} غرف · {p.baths} حمام</span></span>
                </button>
              )) : <p className="est-empty">ما فيه عقارات بعد. اضغط «أضف عقار».</p>)}
            </div>
          </article>
        </div>

        {/* row 3: table + top districts */}
        <div className="jd-row">
          <article className="jd-card jd-table">
            <div className="jd-filters">
              <label className="jd-f">الحي <select id="jd-f-district" value={d} onChange={e => setFDistrict(e.target.value)}><option value="">الكل</option>{distOpts.map(([v, t]: any) => <option key={v} value={v}>{t}</option>)}</select></label>
              <label className="jd-f">النوع <select id="jd-f-kind" value={k} onChange={e => setFKind(e.target.value)}><option value="">الكل</option>{kindOpts.map(([v, t]: any) => <option key={v} value={v}>{t}</option>)}</select></label>
              <label className="jd-f">الحالة <select id="jd-f-status" value={s} onChange={e => setFStatus(e.target.value)}><option value="">الكل</option>{statOpts.map(([v, t]: any) => <option key={v} value={v}>{t}</option>)}</select></label>
              <label className="jd-f">الصفقة <select id="jd-f-deal" value={fDeal} onChange={e => setFDeal(e.target.value)}><option value="">إيجار وبيع</option><option value="rent">إيجار</option><option value="sale">بيع</option></select></label>
              <label className="jd-q"><Icon name="search" width={15} height={15} /><span className="sr-only">بحث في العقارات</span><input type="search" id="jd-q" placeholder="بحث" value={q} onChange={e => setQ(e.target.value)} /></label>
              <button type="button" className="jd-btn jd-btn-dark" onClick={() => openAddProperty()}>+ عقار</button>
              <button type="button" className="jd-btn jd-btn-ghost" onClick={() => (document.getElementById('prop-csv') as any)?.click()}>استيراد CSV</button>
            </div>
            <div className="jd-tscroll">
              <table className="jd-t">
                <thead><tr><th>العقار</th><th>النوع</th><th>رخصة الإعلان</th><th>السعر</th><th>المشاهدات</th><th>الحالة</th><th><span className="sr-only">إجراء</span></th></tr></thead>
                <tbody id="jd-props">
                  {!ready ? <tr><td colSpan={7} className="est-empty">جارٍ التحميل…</td></tr>
                    : shown.length ? shown.map((p: any) => {
                      const st = JD_ST[p.status] || [p.status, 'hold'], im = jdImg(p);
                      return (
                        <tr key={p.id}>
                          <td><div className="jd-tp"><span className="th" style={im ? { backgroundImage: bgUrl(im) } : undefined}></span><span><strong>{p.title}</strong><small>{p.location}</small></span></div></td>
                          <td>{PROP_KINDS[p.kind] || p.kind} · {p.type === 'sale' ? 'بيع' : 'إيجار'}</td>
                          <td className="jd-mono">{p.lic || '—'}</td>
                          <td className="jd-price">{jdPrice(p)}</td>
                          <td className="jd-mono">{Number(p.views || 0).toLocaleString('en-US')}</td>
                          <td><span className={`jd-st jd-st-${st[1]}`}>{st[0]}</span></td>
                          <td><button type="button" className="jd-act" title="تعديل العقار" aria-label={'تعديل ' + p.title} onClick={() => openEditProperty(p)}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button></td>
                        </tr>
                      );
                    }) : <tr><td colSpan={7} className="est-empty" style={{ padding: '20px 6px' }}>{P.length ? 'ما فيه عقارات تطابق الفلتر.' : 'ما فيه عقارات بعد. اضغط «+ عقار» أو استورد ملف CSV.'}</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="jd-tfoot" id="jd-tfoot">
              {ready && (rows.length > shown.length
                ? <><span>يعرض {shown.length} من {rows.length} عقار</span><button type="button" className="jd-link" onClick={() => navTo('properties')}>إدارة كل العقارات</button></>
                : rows.length ? <><span>{rows.length} عقار</span><button type="button" className="jd-link" onClick={() => navTo('properties')}>إدارة العقارات</button></> : null)}
            </div>
          </article>

          <article className="jd-card jd-dark">
            <div className="jd-card-h"><h2>الأحياء الأكثر طلباً</h2><span className="jd-dark-sub">آخر ٣٠ يوم</span></div>
            <ol className="jd-top-list" id="jd-top">
              {ready && (top.length ? top.map(([dd, o], i) => {
                const kk = Object.entries(o.k).sort((a, b) => b[1] - a[1])[0];
                return <li key={dd}><span className="r">{String(i + 1).padStart(2, '0')}</span><span className="n">{dd}</span><span className="k">{kk ? (PROP_KINDS[kk[0]] || kk[0]) + ' · ' : ''}{o.n} طلب</span></li>;
              }) : <li className="jd-empty-d">لما توصل طلبات معاينة أو تنبيهات عقار، بتظهر هنا الأحياء الأكثر طلباً.</li>)}
            </ol>
            <div className="jd-alert" id="jd-alert">
              {!ready ? <><span>تنبيهات عقار تنتظر</span><strong>—</strong></>
                : pend.length ? <><span>تنبيهات عقار تنتظر</span><strong>{pend.length === 1 ? 'عميل واحد ينتظر' : pend.length + ' عملاء ينتظرون'} عقار{topWant ? ' · أكثرهم: ' + topWant[0] : ''}</strong><button type="button" className="jd-link" onClick={() => navTo('properties')}>افتح التنبيهات</button></>
                  : <><span>تنبيهات عقار</span><strong>ما فيه عملاء ينتظرون حالياً</strong></>}
            </div>
          </article>
        </div>

        {/* row 4: attention + latest requests */}
        <div className="jd-row">
          <article className="jd-card jd-attn-card">
            <div className="jd-card-h"><h2>تحتاج انتباهك</h2></div>
            <ul className="est-attn" id="est-attn">{!ready ? <li className="est-empty">جارٍ التحميل…</li> : attn.length ? attn : <li className="est-empty">كل شي تمام. ما فيه طلبات جديدة تنتظر.</li>}</ul>
          </article>
          <article className="jd-card jd-leads-card">
            <div className="jd-card-h"><h2>آخر طلبات المعاينة</h2><button type="button" className="jd-link" onClick={() => navTo('leads')}>كل العملاء</button></div>
            <div className="jd-tscroll"><table className="jd-t"><thead><tr><th>العميل</th><th>العقار</th><th className="est-hide-sm">الموعد المناسب</th><th>الحالة</th><th><span className="sr-only">تواصل</span></th></tr></thead><tbody id="est-leads">
              {!ready ? <tr><td colSpan={5} className="est-empty">جارٍ التحميل…</td></tr>
                : est.length ? est.slice(0, 6).map((l: any) => {
                  const when = ((l.notes.match(/الموعد المناسب: ([^·]+)|الوقت المناسب: ([^·]+)/) || []).slice(1).find(Boolean) || '—') as string;
                  return (
                    <tr key={l.id}><td><b style={{ fontWeight: 600 }}>{l.name}</b><div style={{ fontSize: 12, color: 'var(--fg-muted)', direction: 'ltr', textAlign: 'right' }}>{l.phone}</div></td>
                      <td><div className="est-p"><span className="th" style={l.img ? { backgroundImage: bgUrl(l.img) } : undefined}></span><span><b>{l.property}</b><small>{l.date}</small></span></div></td>
                      <td className="est-hide-sm">{when.trim()}</td>
                      <td><select className={'est-stage s-' + l.stage} aria-label="حالة الطلب" value={l.stage} onChange={e => estSetStage(l.id, e.target.value)}>{STAGES.map(st => <option key={st.k} value={st.k}>{st.label}</option>)}</select></td>
                      <td><a className="est-wa" target="_blank" rel="noopener" href={waTo(l.phone, 'مرحباً ' + l.name + '، معك جودة العقارية بخصوص: ' + l.property)}>واتساب</a></td></tr>
                  );
                }) : <tr><td colSpan={5} className="est-empty" style={{ padding: '20px 6px' }}>ما وصلت طلبات معاينة من موقع العقارات بعد.</td></tr>}
            </tbody></table></div>
          </article>
        </div>

        {/* row 5: rentals & collection */}
        <div className="jd-row">
          <article className="jd-card" style={{ flex: '1 1 100%' }}>
            <div className="jd-card-h"><h2>الإيجارات والتحصيل</h2><button type="button" className="jd-link" onClick={() => navTo('mgmt')}>فتح الملّاك والإيجارات</button></div>
            <div className="mg-ov">
              <div><b id="mg-ov-late" className={S.MG_READY && late.length > 0 ? 'mg-red' : undefined}>{S.MG_READY ? mgFmt(late.reduce((sum: number, p: any) => sum + Number(p.amount), 0)) : 0}</b><span id="mg-ov-late-s">{S.MG_READY ? (late.length ? `${late.length} دفعة متأخرة` : 'لا متأخرات') : 'متأخرات (ر.س)'}</span></div>
              <div><b id="mg-ov-soon">{S.MG_READY ? soon.length : 0}</b><span>عقد ينتهي خلال 60 يوم</span></div>
              <div><b id="mg-ov-paid">{S.MG_READY ? mgFmt(paidMonth) : 0}</b><span>محصّل هذا الشهر (ر.س)</span></div>
              <div><b id="mg-ov-mt">{S.MG_READY ? S.MAINTS.filter(mtIsOpen).length : 0}</b><span>بلاغ صيانة مفتوح</span></div>
            </div>
          </article>
        </div>
      </section>

      <div className="co-head"><h2>موقع الشركة</h2></div>
      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card" style={{ background: 'linear-gradient(135deg,rgba(62,205,196,.25) 0%,rgba(255,255,255,.7) 100%)' }}>
          <div className="kpi-label">زيارات موقع الشركة</div>
          <CountUp className="kpi-value" id="kpi-analytics" style={{ fontSize: 40 }} value={K.analytics} placeholder="—" />
          <div className="kpi-delta up"><Icon name="trending-up" width={12} height={12} /> هذا الشهر</div>
          <div className="kpi-spark"><Spark id="spark1" /></div>
        </div>
        <div className="kpi-card" style={{ background: 'linear-gradient(135deg,rgba(168,138,79,.2) 0%,rgba(255,255,255,.7) 100%)' }}>
          <div className="kpi-label">إجمالي العملاء</div>
          <CountUp className="kpi-value" id="kpi-leads" style={{ fontSize: 40 }} value={K.leads} placeholder="—" />
          <div className="kpi-delta up" id="kpi-leads-delta"><Icon name="user-plus" width={12} height={12} /> <span id="kpi-leads-new">{K.leadsNew ?? 0}</span> تم الإضافة هذا الشهر</div>
          <div className="kpi-spark"><Spark id="spark3" /></div>
        </div>
        <div className="kpi-card" style={{ background: 'linear-gradient(135deg,rgba(37,211,102,.15) 0%,rgba(255,255,255,.7) 100%)' }}>
          <div className="kpi-label">ضغطات الواتساب</div>
          <CountUp className="kpi-value" id="kpi-wa" style={{ fontSize: 40 }} value={K.wa} placeholder="—" />
          <div className="kpi-delta up" style={{ color: '#25D366' }}><Icon name="message-circle" width={12} height={12} /> من موقع الشركة</div>
        </div>
      </div>

      {/* Main chart — full width */}
      <div className="panel" style={{ marginBottom: 24, background: 'linear-gradient(135deg,rgba(62,205,196,.18) 0%,rgba(255,255,255,.75) 100%)', position: 'relative', overflow: 'hidden' }}>
        <div className="section-header" style={{ position: 'relative', zIndex: 1 }}>
          <div>
            <span className="section-title" style={{ fontSize: 16 }}>نشاط موقع الشركة <span id="visits-year-label" style={{ fontWeight: 400, color: 'var(--fg-muted)', fontSize: 13 }}>{ready ? new Date().getFullYear() : ''}</span></span>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)', marginTop: 2 }}>الزيارات وعدد العملاء خلال الفترة المحددة</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {([['week', 'أسبوع'], ['month', 'شهر'], ['year', 'سنة']] as const).map(([pk, label]) => (
              <button key={pk} className="btn btn-sm" id={'period-' + pk} onClick={() => setPeriod(pk)} style={period === pk ? PERIOD_ON : PERIOD_OFF}>{label}</button>
            ))}
          </div>
        </div>
        <div style={{ position: 'relative', zIndex: 1, height: 280, marginTop: 8 }}><VisitsChart period={period} /></div>
        <div className="chart-legend" style={{ position: 'relative', zIndex: 1 }}>
          <span className="chart-legend-item"><span className="chart-legend-dot" style={{ background: '#3ECDC4' }}></span> الزيارات</span>
          <span className="chart-legend-item"><span className="chart-legend-dot" style={{ background: '#A88A4F' }}></span> عدد العملاء</span>
          <span className="chart-legend-item"><span className="chart-legend-dot" style={{ background: '#25D366' }}></span> ضغطات الواتساب</span>
        </div>
      </div>

      <div className="grid-2">
        {/* Website widget */}
        <div className="panel">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--brand-teal-50)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="globe" width={18} height={18} style={{ color: 'var(--brand-teal-700)' }} /></div>
              <span className="section-title">موقع الشركة</span>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 4 }}>
            <div style={{ textAlign: 'center', padding: 14, background: 'var(--bg-subtle)', borderRadius: 10 }}>
              <CountUp className="kpi-value" id="kpi-projects" style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500 }} value={K.projects} placeholder="—" />
              <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 2 }}>مشروع منشور</div>
            </div>
            <div style={{ textAlign: 'center', padding: 14, background: 'var(--bg-subtle)', borderRadius: 10 }}>
              <CountUp className="kpi-value" id="kpi-drafts" style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500 }} value={K.drafts} placeholder="0" />
              <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 2 }}>مسودات</div>
            </div>
            <div style={{ textAlign: 'center', padding: 14, background: 'var(--bg-subtle)', borderRadius: 10 }}>
              <CountUp className="kpi-value" id="kpi-visits" style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500 }} value={K.visits} placeholder="0" />
              <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 2 }}>زيارة هذا الشهر</div>
            </div>
          </div>
        </div>

        {/* Activity feed */}
        <div className="panel">
          <div className="section-header"><span className="section-title">آخر النشاطات</span><a className="section-link" id="activity-toggle" onClick={() => setShowAll(v => !v)}>{showAll ? 'عرض أقل' : 'عرض الكل'}</a></div>
          <div id="activity-feed">
            {!ready ? <div style={{ padding: 16, textAlign: 'center', color: 'var(--fg-muted)', fontSize: 13 }}>جارٍ التحميل...</div>
              : !items.length ? <div style={{ padding: 16, textAlign: 'center', color: 'var(--fg-muted)', fontSize: 13 }}>لا توجد نشاطات بعد</div>
                : visible.map((item: any, i: number) => (
                  <Fragment key={i}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                      <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Icon name={item.icon} width={14} height={14} style={{ color: item.color }} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{item.text}</div>
                        {item.sub ? <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 2 }}>{item.sub}</div> : null}
                      </div>
                      {item.time ? <div style={{ fontSize: 11, color: 'var(--fg-subtle)', whiteSpace: 'nowrap' }}>{item.time}</div> : null}
                    </div>
                  </Fragment>
                ))}
          </div>
        </div>
      </div>

      <div className={'overlay' + (isOpen('modal-target') ? ' open' : '')} id="modal-target" onClick={e => { if (e.target === e.currentTarget) closeModal('modal-target'); }}>
        <div className="modal" style={{ width: 400, maxWidth: '92vw' }}>
          <div className="modal-header"><span className="modal-title">هدف الشهر</span><button className="btn btn-ghost btn-sm" type="button" onClick={() => closeModal('modal-target')}>✕</button></div>
          <form onSubmit={async e => { e.preventDefault(); setSavingT(true); const ok = await saveTargetValue(targetDraft); setSavingT(false); if (ok) closeModal('modal-target'); }}>
            <div className="form-group"><label className="form-label">كم عقار تبي تأجّره أو تبيعه هذا الشهر؟</label>
              <input className="form-input" id="ov-target-input" type="number" inputMode="numeric" min={0} max={9999} step={1} autoFocus={isOpen('modal-target')} value={targetDraft} onChange={e => setTargetDraft(e.target.value)} placeholder="مثال: 4" /></div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn btn-secondary" type="button" onClick={() => closeModal('modal-target')}>إلغاء</button>
              <button className="btn btn-primary" type="submit" disabled={savingT}>{savingT ? 'جارٍ الحفظ…' : 'حفظ الهدف'}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
