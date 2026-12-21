// تذكيرات داخل اللوحة — تُحسب من البيانات المحمّلة (دفعات الإيجار، العقود، العملاء المحتملون). لا كتابة في قاعدة البيانات.
import { S, bump } from './store';
import { mgContract, mgProp, mgFmt, mgDaysTo, mgToday } from './util';

export type Reminder = { id: string; kind: 'pay' | 'contract' | 'lead'; level: 'late' | 'soon'; icon: string; title: string; desc: string; page: string; tag: string };

const KEY = 'readReminders';
const readSet = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); } };

const dd = (n: number) => (n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوماً`);
const PAY_SOON_DAYS = 7, CONTRACT_DAYS = 60, LEAD_STALE_DAYS = 2;

export function computeReminders(): Reminder[] {
  const out: Reminder[] = [];
  const today = mgToday();
  // دفعات الإيجار: متأخرة أو خلال 7 أيام
  for (const p of S.PAYMENTS || []) {
    if (p.status === 'paid') continue;
    const c = mgContract(p.contract_id); if (!c || c.status !== 'active') continue;
    const d = mgDaysTo(p.due_date);
    if (d > PAY_SOON_DAYS) continue;
    const where = (mgProp(c.property_id)?.name || '') + (c.unit_label ? ' · ' + c.unit_label : '');
    const late = p.due_date < today;
    out.push({
      id: `pay:${p.id}:${late ? 'late' : 'soon'}`, kind: 'pay', level: late ? 'late' : 'soon', icon: 'banknote', page: 'mgmt',
      title: late ? `دفعة متأخرة ${dd(-d)}` : d === 0 ? 'دفعة مستحقة اليوم' : `دفعة تستحق بعد ${dd(d)}`,
      desc: `${c.tenant_name || ''} · ${where} · ${mgFmt(p.amount)} ر.س`, tag: 'تحصيل',
    });
  }
  // العقود: تنتهي خلال 60 يوماً أو انتهت وما زالت نشطة
  for (const c of S.CONTRACTS || []) {
    if (c.status !== 'active' || !c.end_date) continue;
    const d = mgDaysTo(c.end_date);
    if (d > CONTRACT_DAYS) continue;
    const where = (mgProp(c.property_id)?.name || '') + (c.unit_label ? ' · ' + c.unit_label : '');
    out.push({
      id: `contract:${c.id}:${d < 0 ? 'ended' : d <= 30 ? '30' : '60'}`, kind: 'contract', level: d <= 30 ? 'late' : 'soon', icon: 'file-clock', page: 'mgmt',
      title: d < 0 ? `عقد انتهى منذ ${dd(-d)}` : d === 0 ? 'عقد ينتهي اليوم' : `عقد ينتهي بعد ${dd(d)}`,
      desc: `${c.tenant_name || ''} · ${where}`, tag: 'العقود',
    });
  }
  // العملاء: جدد ولم يُتابعوا خلال يومين
  const now = Date.now();
  for (const l of S.LEADS || []) {
    if (l.stage !== 'new' || !l.created_at) continue;
    const days = Math.floor((now - new Date(l.created_at).getTime()) / 864e5);
    if (days < LEAD_STALE_DAYS) continue;
    out.push({ id: `lead:${l.id}`, kind: 'lead', level: days >= 5 ? 'late' : 'soon', icon: 'user-round-search', page: 'leads', title: `عميل بدون متابعة منذ ${dd(days)}`, desc: `${l.name}${l.phone ? ' · ' + l.phone : ''}`, tag: 'العملاء' });
  }
  const rank = (r: Reminder) => (r.level === 'late' ? 0 : 1) * 10 + (r.kind === 'pay' ? 0 : r.kind === 'contract' ? 1 : 2);
  return out.sort((a, b) => rank(a) - rank(b));
}

export const isRead = (id: string) => readSet().has(id);
export function unreadCount(list: Reminder[]) { const r = readSet(); return list.filter(x => !r.has(x.id)).length; }
export function markAllRead(list: Reminder[]) {
  const r = readSet(); list.forEach(x => r.add(x.id));
  // نحتفظ فقط بالمعرّفات الحالية حتى لا تكبر القائمة
  const live = new Set(list.map(x => x.id));
  localStorage.setItem(KEY, JSON.stringify([...r].filter(id => live.has(id))));
  bump();
}
