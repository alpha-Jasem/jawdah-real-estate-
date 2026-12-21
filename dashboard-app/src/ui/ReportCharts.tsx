// bklit charts for «التقارير» — fed by the data store in lib/reports.ts.
import { useSyncExternalStore } from 'react';
import { AreaChart, Area } from '../components/charts/area-chart';
import { BarChart } from '../components/charts/bar-chart';
import { Bar } from '../components/charts/bar';
import { BarXAxis } from '../components/charts/bar-x-axis';
import { Grid } from '../components/charts/grid';
import { XAxis } from '../components/charts/x-axis';
import { ChartTooltip } from '../components/charts/tooltip';
import { FunnelChart } from '../components/charts/funnel-chart';

export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export const RD: { monthly: { visits: number[]; wa: number[] }; source: number[]; cat: number[]; funnel: { label: string; value: number }[] } = {
  monthly: { visits: Array(12).fill(0), wa: Array(12).fill(0) }, source: Array(12).fill(0), cat: [0, 0, 0], funnel: [],
};
let ver = 0;
const subs = new Set<() => void>();
export const rdSet = (fn: () => void) => { fn(); ver++; subs.forEach(f => f()); };
const useRD = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => ver);

const fill = { height: '100%' } as const;

export function MonthlyChart() {
  useRD();
  const yr = new Date().getFullYear();
  const rows = MONTHS.map((_, m) => ({ date: new Date(yr, m, 1), visits: RD.monthly.visits[m], wa: RD.monthly.wa[m] }));
  const labels = MONTHS.map(m => `${m} ${yr}`);
  return (
    <div dir="ltr" style={fill}>
      <AreaChart data={rows} aspectRatio="auto" style={fill} margin={{ top: 12, right: 16, bottom: 28, left: 24 }} revealSignature={String(RD.monthly.visits.join())}>
        <Grid horizontal />
        <Area dataKey="visits" stroke="#3ECDC4" fill="#3ECDC4" strokeWidth={2.5} />
        <Area dataKey="wa" stroke="#25D366" fill="#25D366" strokeWidth={2} />
        <XAxis tickMode="data" labels={MONTHS} numTicks={6} />
        <ChartTooltip showDatePill={false} dateLabels={labels} rows={(pt: any) => [
          { color: '#3ECDC4', label: `الزيارات ${yr}`, value: pt.visits },
          { color: '#25D366', label: 'ضغطات الواتساب', value: pt.wa },
        ]} />
      </AreaChart>
    </div>
  );
}

export function SourceChart() {
  useRD();
  const rows = MONTHS.map((m, i) => ({ name: m, count: RD.source[i] }));
  return (
    <div dir="ltr" style={fill}>
      <BarChart data={rows} xDataKey="name" aspectRatio="auto" className="h-full" margin={{ top: 12, right: 12, bottom: 28, left: 24 }}>
        <Grid horizontal />
        <Bar dataKey="count" fill="#3ECDC4" />
        <BarXAxis maxLabels={12} />
        <ChartTooltip rows={(pt: any) => [{ color: '#3ECDC4', label: 'عملاء الشات بوت', value: `${pt.count} عميل` }]} />
      </BarChart>
    </div>
  );
}

export function CatChart() {
  useRD();
  const yr = new Date().getFullYear();
  const cols = ['#3ECDC4', '#A88A4F', '#6366f1'];
  const rows = ['سكني', 'تجاري', 'إداري'].map((n, i) => ({ name: `${n} ${yr}`, count: RD.cat[i], color: cols[i] }));
  return (
    <div dir="ltr" style={fill}>
      <BarChart data={rows} xDataKey="name" aspectRatio="auto" className="h-full" margin={{ top: 12, right: 12, bottom: 28, left: 24 }}>
        <Grid horizontal />
        <Bar dataKey="count" colorKey="color" />
        <BarXAxis />
        <ChartTooltip rows={(pt: any) => [{ color: pt.color, label: 'المشاريع', value: pt.count }]} />
      </BarChart>
    </div>
  );
}

export function FunnelView() {
  useRD();
  if (!RD.funnel.length) return null;
  return <div dir="ltr" style={{ height: 240 }}><FunnelChart data={RD.funnel} orientation="horizontal" color="#3ECDC4" /></div>;
}
