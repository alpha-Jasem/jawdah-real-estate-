// Helpers ported unchanged from the original dashboard script.
import { S } from './store';

export function escH(s: any) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]); }

export function waTo(phone: any, text: string) {
  let n = String(phone || '').replace(/[^\d]/g, '');
  if (n.startsWith('05')) n = '966' + n.slice(1);
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
}

// The original file declares timeAgo twice; the later declaration wins (hoisting), so this is the one in effect.
export function timeAgo(iso: any) {
  const diff = Date.now() - (new Date(iso) as any);
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `${m}د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}س`;
  return `${Math.floor(h / 24)}ي`;
}

export const PROP_KINDS: Record<string, string> = { apartment: 'شقة', villa: 'فيلا', floor: 'دور', annex: 'ملحق', shop: 'محل', office: 'مكتب', land: 'أرض' };
export const PROP_STATUS: Record<string, string> = { active: 'متاح', rented: 'تم التأجير', sold: 'تم البيع', inactive: 'مخفي' };
export const SOURCE_LABELS: Record<string, string> = { website: 'الموقع', portal: 'البوابة', direct: 'مباشر', referral: 'إحالة', chatbot: 'شات بوت' };
export const STAGE_LABELS: Record<string, string> = { new: 'جديد', qualified: 'مؤهل', viewing: 'معاينة', offer: 'عرض', closed: 'مغلق' };
export const STAGE_BADGES: Record<string, string> = { new: 'badge-teal', qualified: 'badge-teal', viewing: 'badge-sand', offer: 'badge-amber', closed: 'badge-green' };

export const STAGES_DEFAULT = [
  { k: 'new', label: 'جديد', color: 'var(--ink-200)' },
  { k: 'qualified', label: 'مؤهل', color: 'var(--brand-teal-100)' },
  { k: 'viewing', label: 'معاينة', color: '#F3EDDF' },
  { k: 'offer', label: 'عرض', color: 'var(--warning-50)' },
  { k: 'closed', label: 'مغلق ✓', color: 'var(--success-50)' },
];
export const _customLabels = JSON.parse(localStorage.getItem('kanbanLabels') || '{}');
export const STAGES = STAGES_DEFAULT.map(s => ({ ...s, label: _customLabels[s.k] || s.label }));

export function alertMatches(a: any, p: any) {
  if (p.status !== 'active') return false;
  if (a.property_type && a.property_type !== p.kind) return false;
  if (a.district && p.district && !p.district.includes(a.district) && !a.district.includes(p.district)) return false;
  if (a.max_budget && p.price > Number(a.max_budget)) return false;
  if (a.min_beds && p.beds < Number(a.min_beds)) return false;
  return true;
}
export function propLink(p: any) { return location.origin + '/estate#p-' + p.id; }

// ── management (owners / contracts / payments) ──
export const MG_PLAN: Record<string, [string, number]> = { annual: ['سنوي', 12], semiannual: ['نصف سنوي', 6], quarterly: ['ربع سنوي', 3], monthly: ['شهري', 1] };
export const MG_KIND: Record<string, string> = { building: 'عمارة', compound: 'مجمع', shops: 'محلات', offices: 'مكاتب', villa: 'فيلا', apartment: 'شقة' };
export const mgFmt = (n: any) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const mgYmd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const mgToday = () => mgYmd(new Date());
export const mgParse = (s: any) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
export function mgAddMonths(s: string, k: number) {
  const [y, m, d] = s.split('-').map(Number);
  const last = new Date(y, m - 1 + k + 1, 0).getDate();
  return mgYmd(new Date(y, m - 1 + k, Math.min(d, last)));
}
export function mgAddDays(s: string, k: number) { const t = mgParse(s); t.setDate(t.getDate() + k); return mgYmd(t); }
export const mgDaysTo = (s: any) => Math.round(((mgParse(s) as any) - (mgParse(mgToday()) as any)) / 864e5);
export const mgOwner = (id: any) => S.OWNERS.find((o: any) => o.id === id);
export const mgProp = (id: any) => S.MPROPS.find((p: any) => p.id === id);
export const mgContract = (id: any) => S.CONTRACTS.find((c: any) => c.id === id);
export const mgActive = () => S.CONTRACTS.filter((c: any) => c.status === 'active');
export function mgPayState(p: any) {
  if (p.status === 'paid') return 'paid';
  if (p.due_date < mgToday()) return 'late';
  return p.due_date.slice(0, 7) === mgToday().slice(0, 7) ? 'month' : 'upcoming';
}
export const MT_CAT: Record<string, string> = { plumbing: 'سباكة', electric: 'كهرباء', ac: 'تكييف', cleaning: 'نظافة', other: 'أخرى' };
export const MT_ST: Record<string, string> = { new: 'جديد', in_progress: 'قيد التنفيذ', waiting: 'بانتظار', done: 'مكتمل', cancelled: 'ملغي' };
export const MT_RT: Record<string, string> = { tenant: 'مستأجر', owner: 'مالك', staff: 'موظف' };
export const mtIsOpen = (m: any) => m.status === 'new' || m.status === 'in_progress' || m.status === 'waiting';
