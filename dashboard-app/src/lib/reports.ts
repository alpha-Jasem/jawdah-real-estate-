// «التقارير» — ported from renderCharts() (monthly/source/cat), renderFunnel(), setReportYearLabels(),
// loadReportKPIs(), updateMonthlyChart(), updateSourceChart(), updateCatChart() and the navTo('reports') block.
// Imperative on purpose: the page is always mounted and the original drives it through getElementById.
import { S, sb } from './store';
import { Chart } from './charts';

const chartsInit: Record<string, any> = {};

function countUp(el: HTMLElement | null, target: number, duration = 1400) {
  if (!el || isNaN(target)) return;
  const start = performance.now();
  const run = (now: number) => {
    const p = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.floor(ease * target).toLocaleString('ar-SA');
    if (p < 1) requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}

export function renderReportCharts() {
  if (!chartsInit.monthly) {
    const ctx = document.getElementById('monthlyChart') as HTMLCanvasElement | null;
    if (ctx) {
      const year = new Date().getFullYear();
      const gc = ctx.getContext('2d')!;
      const mg = gc.createLinearGradient(0, 0, 0, 240);
      mg.addColorStop(0, 'rgba(62,205,196,.4)'); mg.addColorStop(1, 'rgba(62,205,196,.01)');
      chartsInit.monthly = new Chart(ctx, {
        type: 'line',
        data: {
          labels: [`يناير ${year}`, `فبراير ${year}`, `مارس ${year}`, `أبريل ${year}`, `مايو ${year}`, `يونيو ${year}`, `يوليو ${year}`, `أغسطس ${year}`, `سبتمبر ${year}`, `أكتوبر ${year}`, `نوفمبر ${year}`, `ديسمبر ${year}`],
          datasets: [{ label: `الزيارات ${year}`, data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], borderColor: '#3ECDC4', backgroundColor: mg, fill: true, tension: 0.45, borderWidth: 2.5, pointRadius: 4, pointBackgroundColor: '#3ECDC4', pointBorderColor: '#060f0f', pointBorderWidth: 2 }]
        },
        options: { responsive: true, maintainAspectRatio: false, animation: { duration: 1000, easing: 'easeInOutQuart' }, plugins: { legend: { display: true, labels: { color: 'rgba(15,42,42,.6)', font: { size: 12 } } }, tooltip: { backgroundColor: 'rgba(255,255,255,.95)', titleColor: '#0f2a2a', bodyColor: 'rgba(15,42,42,.6)', borderColor: 'rgba(62,205,196,.4)', borderWidth: 1, padding: 10, cornerRadius: 8, rtl: true } }, scales: { x: { grid: { color: 'rgba(0,0,0,.06)' }, ticks: { color: 'rgba(15,42,42,.5)', font: { size: 10 }, maxRotation: 45 } }, y: { grid: { color: 'rgba(0,0,0,.06)' }, ticks: { color: 'rgba(15,42,42,.5)', font: { size: 11 } }, beginAtZero: true } } } as any
      });
    }
  }
  if (!chartsInit.source) {
    const ctx = document.getElementById('sourceChart') as HTMLCanvasElement | null;
    if (ctx) {
      const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      const gc = ctx.getContext('2d')!;
      const bg = gc.createLinearGradient(0, 0, 0, 240);
      bg.addColorStop(0, 'rgba(62,205,196,.7)'); bg.addColorStop(1, 'rgba(62,205,196,.15)');
      chartsInit.source = new Chart(ctx, {
        type: 'bar',
        data: { labels: months.map(m => `${m}`), datasets: [{ label: 'عملاء الشات بوت', data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], backgroundColor: bg, borderRadius: 8, borderWidth: 0 }] },
        options: {
          responsive: true, maintainAspectRatio: false, animation: { duration: 1000, easing: 'easeOutQuart' },
          plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(255,255,255,.95)', titleColor: '#0f2a2a', bodyColor: 'rgba(15,42,42,.6)', borderColor: 'rgba(62,205,196,.4)', borderWidth: 1, padding: 10, cornerRadius: 8, callbacks: { label: (c: any) => ` ${c.parsed.y} عميل` } } },
          scales: { x: { grid: { display: false }, ticks: { color: 'rgba(15,42,42,.5)', font: { size: 10 } } }, y: { grid: { color: 'rgba(0,0,0,.06)' }, ticks: { color: 'rgba(15,42,42,.5)', font: { size: 11 } }, beginAtZero: true, precision: 0 } }
        } as any
      });
    }
  }
  if (!chartsInit.cat) {
    const ctx = document.getElementById('catChart') as HTMLCanvasElement | null;
    if (ctx) {
      const year = new Date().getFullYear();
      chartsInit.cat = new Chart(ctx, {
        type: 'bar',
        data: { labels: [`سكني ${year}`, `تجاري ${year}`, `إداري ${year}`], datasets: [{ label: 'المشاريع', data: [0, 0, 0], backgroundColor: ['#3ECDC4', '#A88A4F', '#6366f1'], borderRadius: 8, borderWidth: 0 }] },
        options: { responsive: true, maintainAspectRatio: false, animation: { duration: 1000, easing: 'easeOutQuart' }, plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(255,255,255,.95)', titleColor: '#0f2a2a', bodyColor: 'rgba(15,42,42,.6)', borderColor: 'rgba(62,205,196,.4)', borderWidth: 1, padding: 10, cornerRadius: 8 } }, scales: { x: { grid: { color: 'rgba(0,0,0,.06)' }, ticks: { color: 'rgba(15,42,42,.5)', font: { size: 12 } } }, y: { grid: { color: 'rgba(0,0,0,.06)' }, ticks: { color: 'rgba(15,42,42,.5)', font: { size: 11 } }, beginAtZero: true } } } as any
      });
    }
  }
}

export function setReportYearLabels() {
  const y = new Date().getFullYear();
  ['monthly-year-label', 'source-year-label', 'funnel-year-label', 'cat-year-label'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(y);
  });
}

export function renderFunnel() {
  const el = document.getElementById('funnel-chart');
  if (!el) return;
  const LEADS = S.LEADS;
  const total = LEADS.length || 1;
  const counts: Record<string, number> = { new: 0, qualified: 0, viewing: 0, offer: 0, closed: 0 };
  LEADS.forEach((l: any) => { if (counts[l.stage] !== undefined) counts[l.stage]++; });
  const stages = [
    { l: 'إجمالي العملاء', v: LEADS.length, pct: 100 },
    { l: 'مؤهلون', v: counts.qualified, pct: Math.round(counts.qualified / total * 100) },
    { l: 'معاينات', v: counts.viewing, pct: Math.round(counts.viewing / total * 100) },
    { l: 'عروض', v: counts.offer, pct: Math.round(counts.offer / total * 100) },
    { l: 'صفقات مغلقة', v: counts.closed, pct: Math.round(counts.closed / total * 100) },
  ];
  el.innerHTML = stages.map((s, i) => `
    <div style="display:flex;align-items:center;gap:12px">
      <div style="width:90px;font-size:12px;color:var(--fg-muted);text-align:left">${s.l}</div>
      <div style="flex:1;height:28px;background:var(--bg-subtle);border-radius:6px;overflow:hidden">
        <div style="height:100%;width:${s.pct}%;background:var(--brand-teal-${600 - i * 100 > 0 ? 600 - i * 100 : 500});border-radius:6px;min-width:4px;transition:width 800ms var(--ease-out)"></div>
      </div>
      <div style="width:54px;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;text-align:right">${s.v.toLocaleString()}</div>
    </div>
  `).join('');
}

export async function loadReportKPIs() {
  try {
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const [r1, r2, , r4, r5] = await Promise.all([
      sb.from('analytics').select('*', { count: 'exact', head: true }).eq('page', 'website'),
      sb.from('leads').select('*', { count: 'exact', head: true }),
      sb.from('leads').select('*', { count: 'exact', head: true }).gte('created_at', monthStart),
      sb.from('projects').select('*', { count: 'exact', head: true }).eq('status', 'published'),
      sb.from('analytics').select('*', { count: 'exact', head: true }).eq('page', 'website').eq('event', 'click_whatsapp'),
    ]);
    const set = (id: string, val: any) => { const el = document.getElementById(id); if (el) countUp(el, val || 0); };
    set('rep-visits', r1.count || 0);
    set('rep-leads', r2.count || 0);
    set('rep-wa', r5.count || 0);
    set('rep-projects', r4.count || 0);
  } catch (e) { /* same as original */ }
}

export function updateMonthlyChart() {
  if (!chartsInit.monthly) return;
  const yr = new Date().getFullYear();
  const rows = S.ANALYTICS_ROWS;
  const visits = Array.from({ length: 12 }, (_, m) => {
    const start = new Date(yr, m, 1), end = new Date(yr, m + 1, 1);
    return rows.filter((r: any) => { const d = new Date(r.created_at); return d >= start && d < end; }).length;
  });
  const wa = Array.from({ length: 12 }, (_, m) => {
    const start = new Date(yr, m, 1), end = new Date(yr, m + 1, 1);
    return rows.filter((r: any) => r.event === 'click_whatsapp' && (() => { const d = new Date(r.created_at); return d >= start && d < end; })()).length;
  });
  chartsInit.monthly.data.datasets[0].data = visits;
  if (chartsInit.monthly.data.datasets[1]) {
    chartsInit.monthly.data.datasets[1].data = wa;
  } else {
    chartsInit.monthly.data.datasets.push({ label: 'ضغطات الواتساب', data: wa, borderColor: '#25D366', backgroundColor: 'rgba(37,211,102,.15)', fill: true, tension: 0.45, borderWidth: 2, pointRadius: 4, pointBackgroundColor: '#25D366' });
  }
  chartsInit.monthly.update();
}

export async function updateSourceChart() {
  if (!chartsInit.source) return;
  try {
    const yr = new Date().getFullYear();
    const { data: rows } = await sb.from('leads')
      .select('created_at')
      .eq('source', 'chatbot')
      .gte('created_at', `${yr}-01-01`)
      .lte('created_at', `${yr}-12-31`);
    const monthly = Array.from({ length: 12 }, (_, m) => (rows || []).filter((r: any) => new Date(r.created_at).getMonth() === m).length);
    chartsInit.source.data.datasets[0].data = monthly;
    chartsInit.source.update();
  } catch (e) { /* same as original */ }
}

export async function updateCatChart() {
  if (!chartsInit.cat) return;
  try {
    const yr = new Date().getFullYear();
    const cats = ['residential', 'commercial', 'administrative'];
    const catData = await Promise.all(cats.map(c =>
      sb.from('projects').select('*', { count: 'exact', head: true }).eq('category', c).eq('status', 'published')
    ));
    chartsInit.cat.data.labels = [`سكني ${yr}`, `تجاري ${yr}`, `إداري ${yr}`];
    chartsInit.cat.data.datasets[0].data = catData.map((r: any) => r.count || 0);
    chartsInit.cat.update();
  } catch (e) { /* same as original */ }
}

// navTo('reports')
export function onReportsOpen() {
  ['monthly', 'cat', 'source'].forEach(k => { if (chartsInit[k]) { chartsInit[k].destroy(); chartsInit[k] = null; } });
  setTimeout(renderReportCharts, 80);
  setReportYearLabels();
  loadReportKPIs();
  renderFunnel();
  setTimeout(updateSourceChart, 300);
  setTimeout(updateCatChart, 300);
  setTimeout(updateMonthlyChart, 300);
}
