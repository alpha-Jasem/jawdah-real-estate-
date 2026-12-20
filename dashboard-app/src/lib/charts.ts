// Chart.js setup + data builders — ported unchanged from the original.
import { Chart, registerables } from 'chart.js';
import { S } from './store';

Chart.register(...registerables);
Chart.defaults.color = 'rgba(15,42,42,.65)';
Chart.defaults.font.family = "'Tajawal', 'Noto Naskh Arabic', sans-serif";
(Chart.defaults.plugins.legend.labels as any).color = 'rgba(15,42,42,.65)';

export { Chart };
export const TEAL = 'rgba(42,138,148,1)', TEAL_LIGHT = 'rgba(85,198,208,0.15)';
export const MONTH_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const DAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function buildVisitsLabels(period: string) {
  const now = new Date();
  if (period === 'week') {
    const start = new Date(now); start.setDate(now.getDate() - now.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start); d.setDate(start.getDate() + i);
      return `${DAY_AR[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
    });
  } else if (period === 'month') {
    return [`الأسبوع 1 ${MONTH_AR[now.getMonth()]}`, `الأسبوع 2 ${MONTH_AR[now.getMonth()]}`,
      `الأسبوع 3 ${MONTH_AR[now.getMonth()]}`, `الأسبوع 4 ${MONTH_AR[now.getMonth()]}`];
  } else {
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      return `${MONTH_AR[d.getMonth()]} ${d.getFullYear()}`;
    });
  }
}

function bucket(rows: any[], getT: (r: any) => any, period: string) {
  const now = new Date();
  if (period === 'week') {
    const start = new Date(now); start.setDate(now.getDate() - now.getDay()); start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(start); day.setDate(start.getDate() + i);
      const next = new Date(day); next.setDate(day.getDate() + 1);
      return rows.filter(r => { const d = new Date(getT(r)); return d >= day && d < next; }).length;
    });
  } else if (period === 'month') {
    const y = now.getFullYear(), m = now.getMonth();
    return [1, 2, 3, 4].map(w => {
      const wStart = new Date(y, m, (w - 1) * 7 + 1), wEnd = new Date(y, m, w * 7 + 1);
      return rows.filter(r => { const d = new Date(getT(r)); return d >= wStart && d < wEnd; }).length;
    });
  } else {
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const next = new Date(now.getFullYear(), now.getMonth() + i + 1, 1);
      return rows.filter(r => { const rd = new Date(getT(r)); return rd >= d && rd < next; }).length;
    });
  }
}
export const buildVisitsData = (period: string) => bucket(S.ANALYTICS_ROWS, r => r.created_at, period);
export const buildClientsData = (period: string) => bucket(S.LEADS, l => l.created_at || 0, period);
export const buildWAData = (period: string) => bucket(S.ANALYTICS_ROWS.filter((r: any) => r.event === 'click_whatsapp'), r => r.created_at, period);
