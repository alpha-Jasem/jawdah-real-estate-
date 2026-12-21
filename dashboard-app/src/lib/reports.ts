// «التقارير» — ported from renderCharts() (monthly/source/cat), renderFunnel(), setReportYearLabels(),
// loadReportKPIs(), updateMonthlyChart(), updateSourceChart(), updateCatChart() and the navTo('reports') block.
// Imperative on purpose: the page is always mounted and the original drives it through getElementById.
import { S, sb } from './store';
import { createRoot, type Root } from 'react-dom/client';
import { createElement } from 'react';
import { RD, rdSet, MonthlyChart, SourceChart, CatChart, FunnelView } from '../ui/ReportCharts';

const roots: Record<string, Root | null> = {};
function mount(key: string, id: string, comp: any) {
  if (roots[key]) return;
  const host = document.getElementById(id);
  if (!host) return;
  const div = document.createElement('div'); div.style.height = '100%'; div.id = id;
  host.replaceWith(div);
  roots[key] = createRoot(div); roots[key]!.render(createElement(comp));
}
function unmount(key: string, id: string) {
  const r = roots[key]; if (!r) return;
  r.unmount(); roots[key] = null;
  const old = document.getElementById(id);
  if (old) { const c = document.createElement('canvas'); c.id = id; old.replaceWith(c); }
}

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
  mount('monthly', 'monthlyChart', MonthlyChart);
  mount('source', 'sourceChart', SourceChart);
  mount('cat', 'catChart', CatChart);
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
  rdSet(() => { RD.funnel = stages.map(s => ({ label: s.l, value: s.v })); });
  mount('funnel', 'funnel-chart', FunnelView);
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
  if (!roots.monthly) return;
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
  rdSet(() => { RD.monthly = { visits, wa }; });
}

export async function updateSourceChart() {
  if (!roots.source) return;
  try {
    const yr = new Date().getFullYear();
    const { data: rows } = await sb.from('leads')
      .select('created_at')
      .eq('source', 'chatbot')
      .gte('created_at', `${yr}-01-01`)
      .lte('created_at', `${yr}-12-31`);
    const monthly = Array.from({ length: 12 }, (_, m) => (rows || []).filter((r: any) => new Date(r.created_at).getMonth() === m).length);
    rdSet(() => { RD.source = monthly; });
  } catch (e) { /* same as original */ }
}

export async function updateCatChart() {
  if (!roots.cat) return;
  try {
    const yr = new Date().getFullYear();
    const cats = ['residential', 'commercial', 'administrative'];
    const catData = await Promise.all(cats.map(c =>
      sb.from('projects').select('*', { count: 'exact', head: true }).eq('category', c).eq('status', 'published')
    ));
    rdSet(() => { RD.cat = catData.map((r: any) => r.count || 0); });
  } catch (e) { /* same as original */ }
}

// navTo('reports')
export function onReportsOpen() {
  unmount('monthly', 'monthlyChart'); unmount('cat', 'catChart'); unmount('source', 'sourceChart');
  setTimeout(renderReportCharts, 80);
  setReportYearLabels();
  loadReportKPIs();
  renderFunnel();
  setTimeout(updateSourceChart, 300);
  setTimeout(updateCatChart, 300);
  setTimeout(updateMonthlyChart, 300);
}
