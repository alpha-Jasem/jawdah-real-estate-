// «الملّاك والإيجارات» — ported line-for-line from #page-mgmt and its script:
// renderMgmt/renderMgOwners/renderMgContracts/renderMgPayments/renderMgMaint/renderMgStatement,
// owner/mprop/contract/maint/expense modals, mgSchedule, updateContract, endContract, markPaid/unpay,
// mgStmtWhatsApp/mgStmtPrint. Money logic is unchanged from the original.
import { useState } from 'react';
import { S, sb, bump, useStore, showToast, openModal, closeModal, isOpen, pageClass } from '../lib/store';
import { loadMgmt } from '../lib/data';
import { Icon } from '../ui/Icon';
import {
  escH as mgEsc, waTo, MG_PLAN, MG_KIND, mgFmt, mgYmd, mgToday, mgParse, mgAddMonths, mgAddDays, mgDaysTo,
  mgOwner, mgProp, mgContract, mgActive, mgPayState, MT_CAT, MT_ST, MT_RT, mtIsOpen,
} from '../lib/util';

// ── modal open state (seq 0 = never opened → pristine fields like the static HTML) ──
const M: any = { owner: { seq: 0 }, mprop: { seq: 0 }, contract: { seq: 0 }, maint: { seq: 0 }, expense: { seq: 0 } };
let mSeq = 0;
function openM(k: string, v: any, modal: string) { M[k] = { ...v, seq: ++mSeq }; bump(); openModal(modal); }

// ── schedule (unchanged) ──
export function mgSchedule(start: string, end: string, plan: string, annual: number) {
  const endEx = mgAddDays(end, 1);
  let term = 0; while (mgAddMonths(start, term + 1) <= endEx) term++;
  if (term < 1) term = 1;
  const m = Math.min(MG_PLAN[plan][1], term);
  const list: Array<{ due_date: string; amount: number }> = [];
  for (let i = 0; i * m < term; i++) {
    const cover = Math.min(m, term - i * m);
    list.push({ due_date: mgAddMonths(start, i * m), amount: Math.round(annual * cover / 12 * 100) / 100 });
  }
  const total = Math.round(annual * term / 12 * 100) / 100;
  const diff = Math.round((total - list.reduce((s, x) => s + x.amount, 0)) * 100) / 100;
  if (list.length) list[list.length - 1].amount = Math.round((list[list.length - 1].amount + diff) * 100) / 100;
  return { list, term, total };
}
function mgContractPreviewText(s: string, e: string, r: number, plan: string) {
  if (!s || !e || !(r > 0) || e <= s) return '';
  const { list, term, total } = mgSchedule(s, e, plan, r);
  const extra = Math.round(((mgParse(mgAddDays(e, 1)) as any) - (mgParse(mgAddMonths(s, term)) as any)) / 864e5);
  return `مدة العقد ${term} شهر · ${list.length} دفعة · إجمالي ${mgFmt(total)} ر.س` + (extra > 0 ? ` · تنبيه: ${extra} يوم زيادة عن الأشهر الكاملة لا تُحتسب في الدفعات` : '');
}

// ── owners ──
function openOwnerModal(id?: string) { openM('owner', { id: id || null }, 'modal-owner'); }
async function deleteOwner(id: string) {
  const o = mgOwner(id); if (!o) return;
  const props = S.MPROPS.filter((p: any) => p.owner_id === id);
  const cs = S.CONTRACTS.filter((c: any) => props.some((p: any) => p.id === c.property_id));
  if (!confirm(`حذف المالك «${o.name}» سيحذف أيضاً ${props.length} عقار و ${cs.length} عقد وكل دفعاتها ومصاريفها نهائياً. متأكد؟`)) return;
  const { error } = await sb.from('owners').delete().eq('id', id);
  if (error) return showToast('تعذّر الحذف: ' + error.message, 'error');
  showToast('تم حذف المالك', 'success'); loadMgmt();
}
// ── managed properties ──
function openMPropModal(id?: string) {
  if (!S.OWNERS.length) return showToast('أضف مالكاً أولاً', 'error');
  openM('mprop', { id: id || null }, 'modal-mprop');
}
async function deleteMProp(id: string) {
  const p = mgProp(id); if (!p) return;
  const n = S.CONTRACTS.filter((c: any) => c.property_id === id).length;
  if (!confirm(`حذف العقار «${p.name}» سيحذف ${n} عقد وكل دفعاتها ومصاريفها نهائياً. متأكد؟`)) return;
  const { error } = await sb.from('managed_properties').delete().eq('id', id);
  if (error) return showToast('تعذّر الحذف: ' + error.message, 'error');
  showToast('تم حذف العقار', 'success'); loadMgmt();
}
// ── contracts ──
function openContractModal(id?: string) {
  if (!S.MPROPS.length) return showToast('أضف عقاراً مُداراً أولاً', 'error');
  openM('contract', { id: id || null }, 'modal-contract');
}
async function endContract(id: string) {
  const t = mgToday();
  const future = S.PAYMENTS.filter((p: any) => p.contract_id === id && p.status === 'due' && p.due_date > t);
  const past = S.PAYMENTS.filter((p: any) => p.contract_id === id && p.status === 'due' && p.due_date <= t);
  let msg = 'إنهاء العقد من اليوم؟';
  if (future.length) msg += `\n• ${future.length} دفعة قادمة لم يحن موعدها (${mgFmt(future.reduce((s: number, p: any) => s + Number(p.amount), 0))} ر.س) ستُحذف لأنها لم تعد مستحقة.`;
  if (past.length) msg += `\n• ${past.length} دفعة متأخرة تبقى في التحصيل لأنها ما زالت على المستأجر.`;
  if (!confirm(msg)) return;
  if (future.length) {
    const r = await sb.from('payments').delete().in('id', future.map((p: any) => p.id));
    if (r.error) return showToast('تعذّر حذف الدفعات القادمة: ' + r.error.message, 'error');
  }
  const { error } = await sb.from('contracts').update({ status: 'ended' }).eq('id', id);
  if (error) { loadMgmt(); return showToast('تعذّر التحديث: ' + error.message, 'error'); }
  showToast('تم إنهاء العقد', 'success'); loadMgmt();
}
async function deleteContract(id: string) {
  const n = S.PAYMENTS.filter((p: any) => p.contract_id === id).length;
  if (!confirm(`حذف العقد سيحذف ${n} دفعة نهائياً (بما فيها المدفوعة). متأكد؟`)) return;
  const { error } = await sb.from('contracts').delete().eq('id', id);
  if (error) return showToast('تعذّر الحذف: ' + error.message, 'error');
  showToast('تم حذف العقد', 'success'); loadMgmt();
}
// ── collection ──
async function markPaid(id: string) {
  const p = S.PAYMENTS.find((x: any) => x.id === id); if (!p) return;
  const { error } = await sb.from('payments').update({ status: 'paid', paid_at: mgToday(), paid_amount: p.amount }).eq('id', id);
  if (error) return showToast('تعذّر التحديث: ' + error.message, 'error');
  showToast('تم تسجيل الدفعة ✓', 'success'); loadMgmt();
}
async function unpay(id: string) {
  const { error } = await sb.from('payments').update({ status: 'due', paid_at: null, paid_amount: null }).eq('id', id);
  if (error) return showToast('تعذّر التحديث: ' + error.message, 'error');
  showToast('أُلغي تسجيل الدفع', 'success'); loadMgmt();
}
// ── statement ──
type Stmt = { o: any; ym: string; props: any[]; pays: any[]; exps: any[]; collected: number; maint: number; fee: number; net: number };
function mgStatement(oid: string, ym: string): Stmt | null {
  const o = mgOwner(oid); if (!o || !ym) return null;
  const props = S.MPROPS.filter((p: any) => p.owner_id === oid);
  const ids = new Set(props.map((p: any) => p.id));
  const pays = S.PAYMENTS.filter((p: any) => p.status === 'paid' && (p.paid_at || '').slice(0, 7) === ym && ids.has(mgContract(p.contract_id)?.property_id));
  const exps = S.EXPENSES.filter((e: any) => e.expense_date.slice(0, 7) === ym && ids.has(e.property_id));
  const collected = pays.reduce((s: number, p: any) => s + Number(p.paid_amount ?? p.amount), 0);
  const maint = exps.reduce((s: number, e: any) => s + Number(e.amount), 0);
  const fee = Math.round(collected * Number(o.fee_pct) / 100 * 100) / 100;
  return { o, ym, props, pays, exps, collected, maint, fee, net: Math.round((collected - maint - fee) * 100) / 100 };
}
function openExpenseModal(s: Stmt | null) {
  if (!s || !s.props.length) return showToast('هذا المالك ما عنده عقار مُدار', 'error');
  const t = mgToday();
  openM('expense', { props: s.props, date: t.slice(0, 7) === s.ym ? t : s.ym + '-01' }, 'modal-expense');
}
async function deleteExpense(id: string) {
  if (!confirm('حذف هذا المصروف؟')) return;
  const { error } = await sb.from('expenses').delete().eq('id', id);
  if (error) return showToast('تعذّر الحذف: ' + error.message, 'error');
  loadMgmt();
}
function mgStmtText(s: Stmt) {
  return `السلام عليكم ${s.o.name}\nكشف حساب شهر ${s.ym} — جودة العقارية\n\nالمحصّل: ${mgFmt(s.collected)} ر.س\nمصاريف الصيانة: ${mgFmt(s.maint)} ر.س\nأتعاب الإدارة (${mgFmt(s.o.fee_pct)}%): ${mgFmt(s.fee)} ر.س\nالصافي لكم: ${mgFmt(s.net)} ر.س`;
}
function mgStmtWhatsApp(s: Stmt | null) {
  if (!s) return;
  if (!s.o.phone) return showToast('ما فيه جوال للمالك، أضفه من تعديل المالك', 'error');
  window.open(waTo(s.o.phone, mgStmtText(s)), '_blank', 'noopener');
}
function mgStmtPrint(s: Stmt | null) {
  if (!s) return;
  const tr = (a: any[][]) => a.map(r => '<tr>' + r.map(x => `<td>${mgEsc(x)}</td>`).join('') + '</tr>').join('');
  const pays = s.pays.map(p => { const c = mgContract(p.contract_id); return [p.paid_at, (mgProp(c.property_id)?.name || '') + (c.unit_label ? ' · ' + c.unit_label : ''), c.tenant_name, mgFmt(p.paid_amount ?? p.amount)]; });
  const exps = s.exps.map(e => [e.expense_date, mgProp(e.property_id)?.name || '', e.description || e.category || '', mgFmt(e.amount)]);
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف حساب ${mgEsc(s.o.name)} ${mgEsc(s.ym)}</title>
<style>body{font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;color:#0f1214;margin:32px;line-height:1.7}img{height:44px}h1{font-size:22px;margin:14px 0 2px}h3{margin:22px 0 6px;font-size:15px}.m{color:#6b7680;font-size:13px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #e2e6ea;padding:7px 8px;text-align:right}th{background:#f1f3f5}.sum{margin:18px 0;border:1px solid #e2e6ea;border-radius:10px;padding:6px 16px}.sum div{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #f1f3f5}.sum .net{border:0;font-weight:700;font-size:16px;color:#174f55}@media print{body{margin:14mm}}</style></head><body>
<img src="${location.origin}/assets/v2/logo.webp" alt="جودة العقارية"><h1>كشف حساب المالك</h1>
<div class="m">${mgEsc(s.o.name)} · شهر ${mgEsc(s.ym)}</div>
<div class="sum"><div><span>المحصّل</span><b>${mgFmt(s.collected)} ر.س</b></div><div><span>مصاريف الصيانة</span><b>− ${mgFmt(s.maint)} ر.س</b></div><div><span>أتعاب الإدارة (${mgFmt(s.o.fee_pct)}%)</span><b>− ${mgFmt(s.fee)} ر.س</b></div><div class="net"><span>الصافي للمالك</span><span>${mgFmt(s.net)} ر.س</span></div></div>
<h3>الدفعات المحصّلة</h3><table><thead><tr><th>التاريخ</th><th>العقار</th><th>المستأجر</th><th>المبلغ</th></tr></thead><tbody>${tr(pays) || '<tr><td colspan="4">—</td></tr>'}</tbody></table>
<h3>المصاريف</h3><table><thead><tr><th>التاريخ</th><th>العقار</th><th>البيان</th><th>المبلغ</th></tr></thead><tbody>${tr(exps) || '<tr><td colspan="4">—</td></tr>'}</tbody></table>
<p class="m" style="margin-top:28px">جودة العقارية — رخصة إدارة الأملاك 2200001290 · سجل تجاري 4030495338</p>
<script>window.onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`;
  const w = window.open('', '_blank');
  if (!w) return showToast('اسمح بالنوافذ المنبثقة للطباعة', 'error');
  w.document.open(); w.document.write(html); w.document.close();
}
// ── maintenance ──
function openMaintModal(id?: string, status?: string) {
  if (!S.MPROPS.length) return showToast('أضف عقاراً مُداراً أولاً من تبويب الملّاك والعقارات', 'error');
  openM('maint', { id: id || null, status: status || null }, 'modal-maint');
}
async function mtStart(id: string) {
  const { error } = await sb.from('maintenance_requests').update({ status: 'in_progress' }).eq('id', id);
  if (error) return showToast('تعذّر التحديث: ' + error.message, 'error');
  loadMgmt();
}
async function deleteMaint(id: string) {
  const m = S.MAINTS.find((x: any) => x.id === id); if (!m) return;
  if (!confirm('حذف هذا البلاغ؟' + (m.expense_id ? '\nسيُحذف معه مصروف الصيانة المرتبط به.' : ''))) return;
  if (m.expense_id) { const r = await sb.from('expenses').delete().eq('id', m.expense_id); if (r.error) return showToast('تعذّر الحذف: ' + r.error.message, 'error'); }
  const { error } = await sb.from('maintenance_requests').delete().eq('id', id);
  if (error) return showToast('تعذّر الحذف: ' + error.message, 'error');
  loadMgmt();
}

const MT_ST_CLS: Record<string, string> = { new: 'mg-b-amber', in_progress: 'mg-b-teal', waiting: 'mg-b-gray', done: 'mg-b-green', cancelled: 'mg-b-gray' };

// ══ PAGE ══
export function Mgmt() {
  useStore();
  const R = S.MG_READY;
  const [tab, setTab] = useState('owners');
  const [cf, setCf] = useState('active');
  const [pf, setPf] = useState('open');
  const [mf, setMf] = useState('open');
  const [sOwner, setSOwner] = useState('');
  const [sMonth, setSMonth] = useState<string | null>(null);
  const [stmtShown, setStmtShown] = useState(false);
  const mgTab = (t: string) => { setTab(t); if (t === 'stmt') setStmtShown(true); };

  const act = mgActive();
  const today = mgToday(), ym = today.slice(0, 7);
  const late = S.PAYMENTS.filter((p: any) => p.status === 'due' && p.due_date < today).length;
  const openM2 = S.MAINTS.filter(mtIsOpen);
  const sum = (a: any[]) => a.reduce((s, p) => s + Number(p.amount), 0);
  const lateP = S.PAYMENTS.filter((p: any) => mgPayState(p) === 'late');

  // statement selectors (fillStmtOwners)
  const ownerVal = S.OWNERS.some((o: any) => o.id === sOwner) ? sOwner : (S.OWNERS[0]?.id || '');
  const monthVal = sMonth ?? (R ? ym : '');
  const stmt = R ? mgStatement(ownerVal, monthVal) : null;

  const contracts = S.CONTRACTS.filter((c: any) => cf === 'all' ? true : cf === 'ended' ? c.status !== 'active' : cf === 'soon' ? c.status === 'active' && mgDaysTo(c.end_date) <= 60 : c.status === 'active');
  const pays = S.PAYMENTS.filter((p: any) => { const s = mgPayState(p); return pf === 'all' || (pf === 'open' && s !== 'paid') || (pf === 'late' && s === 'late') || (pf === 'month' && (s === 'month' || (s === 'paid' && p.due_date.slice(0, 7) === ym))) || (pf === 'paid' && s === 'paid'); });
  pays.sort((a: any, b: any) => pf === 'paid' ? (b.paid_at || '').localeCompare(a.paid_at || '') : a.due_date.localeCompare(b.due_date));
  const maints = S.MAINTS.filter((m: any) => mf === 'all' || (mf === 'open' ? mtIsOpen(m) : m.status === mf))
    .sort((a: any, b: any) => ((b.priority === 'urgent') as any) - ((a.priority === 'urgent') as any) || b.created_at.localeCompare(a.created_at));

  const tabBtn = (t: string, children: any) => <button type="button" className={'mg-tab' + (tab === t ? ' active' : '')} data-t={t} onClick={() => mgTab(t)}>{children}</button>;

  return (
    <div className={pageClass('mgmt')} id="page-mgmt" data-screen-label="09 Management">
      <div style={{ marginBottom: 18 }}>
        <div className="eyebrow">إدارة الأملاك</div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, marginTop: 6 }}>الملّاك والإيجارات</h1>
        <div style={{ fontSize: 13, color: 'var(--fg-muted)', marginTop: 4 }}>الملّاك وعقاراتهم، عقود الإيجار، تحصيل الدفعات، وكشف الحساب الشهري</div>
      </div>
      <div className="mg-tabs" role="tablist">
        {tabBtn('owners', 'الملّاك والعقارات')}
        {tabBtn('contracts', 'العقود')}
        {tabBtn('collect', <>التحصيل <span className="mg-badge-n" id="mg-late-n" style={{ display: R && late ? undefined : 'none' }}>{R ? late : ''}</span></>)}
        {tabBtn('maint', <>الصيانة <span className="mg-badge-n" id="mg-mt-n" style={{ display: R && openM2.length ? undefined : 'none' }}>{R ? openM2.length : ''}</span></>)}
        {tabBtn('stmt', 'كشف المالك')}
      </div>

      <section className="mg-sec" id="mg-owners" hidden={tab !== 'owners'}>
        <div className="mg-kpis">
          <div className="panel"><b id="mk-owners">{R ? S.OWNERS.length : 0}</b><span>مالك</span></div>
          <div className="panel"><b id="mk-props">{R ? S.MPROPS.length : 0}</b><span>عقار مُدار</span></div>
          <div className="panel"><b id="mk-active">{R ? act.length : 0}</b><span>عقد ساري</span></div>
          <div className="panel"><b id="mk-rent">{R ? mgFmt(act.reduce((s: number, c: any) => s + Number(c.annual_rent), 0)) : 0}</b><span>إيجار سنوي (ر.س)</span></div>
        </div>
        <div className="panel mg-panel">
          <div className="mg-ph"><h2>الملّاك</h2><button className="btn btn-primary" onClick={() => openOwnerModal()}>+ مالك</button></div>
          <div className="table-wrap"><table><thead><tr><th>المالك</th><th>الجوال</th><th>أتعاب الإدارة</th><th>العقارات</th><th>العقود السارية</th><th></th></tr></thead>
            <tbody id="mg-owners-tbody">{!R ? null : S.OWNERS.length ? S.OWNERS.map((o: any) => {
              const props = S.MPROPS.filter((p: any) => p.owner_id === o.id);
              const n = act.filter((c: any) => props.some((p: any) => p.id === c.property_id)).length;
              return <tr key={o.id}><td><b>{o.name}</b></td><td dir="ltr" style={{ textAlign: 'right' }}>{o.phone || '—'}</td><td>{mgFmt(o.fee_pct) + '%'}</td><td>{props.length}</td><td>{n}</td>
                <td className="mg-row-actions"><button className="btn btn-secondary btn-sm" onClick={() => openOwnerModal(o.id)}>تعديل</button><button className="btn btn-secondary btn-sm mg-del" onClick={() => deleteOwner(o.id)}>حذف</button></td></tr>;
            }) : <tr><td colSpan={6} className="mg-empty">ما فيه ملّاك بعد. اضغط «+ مالك» وابدأ.</td></tr>}</tbody></table></div>
        </div>
        <div className="panel mg-panel">
          <div className="mg-ph"><h2>العقارات المُدارة</h2><button className="btn btn-primary" onClick={() => openMPropModal()}>+ عقار مُدار</button></div>
          <div className="table-wrap"><table><thead><tr><th>العقار</th><th>المالك</th><th>الحي</th><th>النوع</th><th>الوحدات</th><th>عقود سارية</th><th></th></tr></thead>
            <tbody id="mg-props-tbody">{!R ? null : S.MPROPS.length ? S.MPROPS.map((p: any) => {
              const o = mgOwner(p.owner_id);
              const n = act.filter((c: any) => c.property_id === p.id).length;
              return <tr key={p.id}><td><b>{p.name}</b></td><td>{o ? o.name : '—'}</td><td>{p.district || '—'}</td><td>{MG_KIND[p.property_type] || p.property_type || '—'}</td><td>{p.units ?? '—'}</td><td>{n}</td>
                <td className="mg-row-actions"><button className="btn btn-secondary btn-sm" onClick={() => openMPropModal(p.id)}>تعديل</button><button className="btn btn-secondary btn-sm mg-del" onClick={() => deleteMProp(p.id)}>حذف</button></td></tr>;
            }) : <tr><td colSpan={7} className="mg-empty">أضف مالكاً أولاً ثم عقاره المُدار.</td></tr>}</tbody></table></div>
        </div>
      </section>

      <section className="mg-sec" id="mg-contracts" hidden={tab !== 'contracts'}>
        <div className="panel mg-panel">
          <div className="mg-ph">
            <h2>عقود الإيجار</h2>
            <div className="mg-tools">
              <select className="form-input" id="mg-c-filter" value={cf} onChange={e => setCf(e.target.value)}><option value="active">السارية</option><option value="soon">تنتهي خلال 60 يوم</option><option value="ended">المنتهية</option><option value="all">الكل</option></select>
              <button className="btn btn-primary" onClick={() => openContractModal()}>+ عقد جديد</button>
            </div>
          </div>
          <div className="table-wrap"><table><thead><tr><th>العقار / الوحدة</th><th>المستأجر</th><th>مدة العقد</th><th>الإيجار السنوي</th><th>الدفع</th><th>المتبقي</th><th></th></tr></thead>
            <tbody id="mg-contracts-tbody">{!R ? null : contracts.length ? contracts.map((c: any) => {
              const p = mgProp(c.property_id), d = mgDaysTo(c.end_date);
              const left = c.status !== 'active' ? <span className="mg-b mg-b-gray">{c.status === 'ended' ? 'منتهي' : 'ملغي'}</span> : d < 0 ? <span className="mg-b mg-b-red">{`انتهى منذ ${-d} يوم`}</span> : <span className={'mg-b ' + (d <= 60 ? 'mg-b-amber' : 'mg-b-teal')}>{`${d} يوم`}</span>;
              return <tr key={c.id}><td><b>{p?.name || '—'}</b>{c.unit_label ? <div className="mg-sub">{c.unit_label}</div> : null}</td>
                <td>{c.tenant_name}{c.tenant_phone ? <div className="mg-sub" dir="ltr" style={{ textAlign: 'right' }}>{c.tenant_phone}</div> : null}</td>
                <td className="mg-sub2"><bdi>{c.start_date}</bdi> ← <bdi>{c.end_date}</bdi></td><td>{mgFmt(c.annual_rent)}</td><td>{MG_PLAN[c.payment_plan]?.[0] || ''}</td><td>{left}</td>
                <td className="mg-row-actions"><button className="btn btn-secondary btn-sm" onClick={() => openContractModal(c.id)}>تعديل</button>{c.status === 'active' ? <button className="btn btn-secondary btn-sm" onClick={() => endContract(c.id)}>إنهاء</button> : null}<button className="btn btn-secondary btn-sm mg-del" onClick={() => deleteContract(c.id)}>حذف</button></td></tr>;
            }) : <tr><td colSpan={7} className="mg-empty">لا توجد عقود في هذا العرض.</td></tr>}</tbody></table></div>
        </div>
      </section>

      <section className="mg-sec" id="mg-collect" hidden={tab !== 'collect'}>
        <div className="mg-kpis">
          <div className="panel"><b id="mc-late" className="mg-red">{R ? mgFmt(sum(lateP)) : 0}</b><span id="mc-late-s">{R ? `متأخر (${lateP.length} دفعة)` : 'متأخر'}</span></div>
          <div className="panel"><b id="mc-month">{R ? mgFmt(sum(S.PAYMENTS.filter((p: any) => p.status === 'due' && p.due_date.slice(0, 7) === ym))) : 0}</b><span>مستحق هذا الشهر (ر.س)</span></div>
          <div className="panel"><b id="mc-paid" className="mg-green">{R ? mgFmt(S.PAYMENTS.filter((p: any) => p.status === 'paid' && (p.paid_at || '').slice(0, 7) === ym).reduce((s: number, p: any) => s + Number(p.paid_amount ?? p.amount), 0)) : 0}</b><span>محصّل هذا الشهر (ر.س)</span></div>
        </div>
        <div className="panel mg-panel">
          <div className="mg-ph">
            <h2>الدفعات</h2>
            <select className="form-input" id="mg-p-filter" value={pf} onChange={e => setPf(e.target.value)}><option value="open">غير المدفوعة</option><option value="late">المتأخرة</option><option value="month">هذا الشهر</option><option value="paid">المدفوعة</option><option value="all">الكل</option></select>
          </div>
          <div className="table-wrap"><table><thead><tr><th>الاستحقاق</th><th>المستأجر</th><th>العقار</th><th>المبلغ</th><th>الحالة</th><th></th></tr></thead>
            <tbody id="mg-pay-tbody">{!R ? null : pays.length ? pays.slice(0, 300).map((p: any) => {
              const c = mgContract(p.contract_id), pr = c && mgProp(c.property_id), s = mgPayState(p);
              const badge = s === 'paid' ? <span className="mg-b mg-b-green">مدفوعة <bdi>{p.paid_at || ''}</bdi></span> : s === 'late' ? <span className="mg-b mg-b-red">{`متأخرة ${-mgDaysTo(p.due_date)} يوم`}</span> : s === 'month' ? <span className="mg-b mg-b-amber">مستحقة هذا الشهر</span> : <span className="mg-b mg-b-gray">قادمة</span>;
              const msg = c ? `السلام عليكم ${c.tenant_name}، نذكّركم بسداد إيجار ${pr?.name || 'العقار'}${c.unit_label ? ' (' + c.unit_label + ')' : ''} بمبلغ ${mgFmt(p.amount)} ر.س المستحق بتاريخ ${p.due_date}. شاكرين لكم تعاونكم — جودة العقارية` : '';
              return <tr key={p.id}><td>{p.due_date}</td><td>{c?.tenant_name || '—'}</td><td>{pr?.name || '—'}{c?.unit_label ? <div className="mg-sub">{c.unit_label}</div> : null}</td><td><b>{mgFmt(p.amount)}</b></td><td>{badge}</td>
                <td className="mg-row-actions">{s === 'paid' ? <button className="btn btn-secondary btn-sm" onClick={() => unpay(p.id)}>تراجع</button>
                  : <><button className="btn btn-primary btn-sm" onClick={() => markPaid(p.id)}>تم الدفع</button>{c?.tenant_phone ? <a className="btn btn-secondary btn-sm" target="_blank" rel="noopener" href={waTo(c.tenant_phone, msg)}>تذكير</a> : null}</>}</td></tr>;
            }) : <tr><td colSpan={6} className="mg-empty">لا توجد دفعات في هذا العرض.</td></tr>}</tbody></table></div>
        </div>
      </section>

      <section className="mg-sec" id="mg-maint" hidden={tab !== 'maint'}>
        <div className="mg-kpis">
          <div className="panel"><b id="mt-open" className="mg-red">{R ? openM2.length : 0}</b><span>بلاغ مفتوح</span></div>
          <div className="panel"><b id="mt-urgent" className="mg-red">{R ? openM2.filter((m: any) => m.priority === 'urgent').length : 0}</b><span>عاجل</span></div>
          <div className="panel"><b id="mt-cost">{R ? mgFmt(S.MAINTS.filter((m: any) => m.status === 'done' && m.done_at && mgYmd(new Date(m.done_at)).slice(0, 7) === ym).reduce((s: number, m: any) => s + Number(m.cost), 0)) : 0}</b><span>تكلفة المنجز هذا الشهر (ر.س)</span></div>
        </div>
        <div className="panel mg-panel">
          <div className="mg-ph">
            <h2>بلاغات الصيانة</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select className="form-input" id="mg-m-filter" aria-label="تصفية البلاغات" value={mf} onChange={e => setMf(e.target.value)}><option value="open">المفتوحة</option><option value="new">جديدة</option><option value="in_progress">قيد التنفيذ</option><option value="waiting">بانتظار</option><option value="done">المكتملة</option><option value="all">الكل</option></select>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openMaintModal()}>+ بلاغ جديد</button>
            </div>
          </div>
          <div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>العقار</th><th>البلاغ</th><th>المُبلّغ</th><th>الأولوية</th><th>الحالة</th><th></th></tr></thead>
            <tbody id="mg-maint-tbody">{!R ? null : maints.length ? maints.slice(0, 300).map((m: any) => {
              const pr = mgProp(m.property_id);
              const msg = `السلام عليكم ${m.reporter_name || ''}، تم إنجاز بلاغ الصيانة (${m.title}) في ${pr?.name || 'العقار'}${m.unit_label ? ' (' + m.unit_label + ')' : ''}. نسعد بخدمتكم، جودة العقارية.`;
              return <tr key={m.id}><td><bdi>{m.created_at.slice(0, 10)}</bdi></td><td>{pr?.name || '—'}{m.unit_label ? <div className="mg-sub">{m.unit_label}</div> : null}</td>
                <td><b>{m.title}</b><div className="mg-sub">{`${MT_CAT[m.category] || ''}${m.assigned_to ? ' · ' + m.assigned_to : ''}${Number(m.cost) > 0 ? ' · ' + mgFmt(m.cost) + ' ر.س' : ''}`}</div></td>
                <td>{m.reporter_name ? <>{m.reporter_name}<div className="mg-sub">{MT_RT[m.reporter_type] || ''}</div></> : <span className="mg-sub">{MT_RT[m.reporter_type] || '—'}</span>}</td><td>{m.priority === 'urgent' ? <span className="mg-b mg-b-red">عاجل</span> : <span className="mg-b mg-b-gray">عادي</span>}</td>
                <td><span className={'mg-b ' + MT_ST_CLS[m.status]}>{MT_ST[m.status]}</span></td><td className="mg-row-actions">
                  {m.status === 'new' ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => mtStart(m.id)}>بدء</button> : null}
                  {mtIsOpen(m) ? <button type="button" className="btn btn-primary btn-sm" onClick={() => openMaintModal(m.id, 'done')}>إنجاز</button> : null}
                  {m.status === 'done' && m.reporter_phone ? <a className="btn btn-secondary btn-sm" target="_blank" rel="noopener" href={waTo(m.reporter_phone, msg)}>إبلاغ</a> : null}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openMaintModal(m.id)}>تعديل</button>
                  <button type="button" className="btn btn-secondary btn-sm mg-del" onClick={() => deleteMaint(m.id)}>حذف</button></td></tr>;
            }) : <tr><td colSpan={7} className="mg-empty">لا توجد بلاغات في هذا العرض.</td></tr>}</tbody></table></div>
        </div>
      </section>

      <section className="mg-sec" id="mg-stmt" hidden={tab !== 'stmt'}>
        <div className="panel mg-panel">
          <div className="mg-ph">
            <h2>كشف حساب المالك</h2>
            <div className="mg-tools">
              <select className="form-input" id="mg-s-owner" value={ownerVal} onChange={e => { setSOwner(e.target.value); setStmtShown(true); }}>
                {!R ? null : S.OWNERS.length ? S.OWNERS.map((o: any) => <option key={o.id} value={o.id}>{o.name}</option>) : <option value="">— لا ملّاك —</option>}
              </select>
              <input className="form-input" type="month" id="mg-s-month" value={monthVal} onChange={e => { setSMonth(e.target.value); setStmtShown(true); }} />
            </div>
          </div>
          <div id="mg-stmt-body">{!stmtShown ? null : !stmt ? <div className="mg-empty">اختر مالكاً وشهراً.</div> : <>
            <div className="mg-sum">
              <div><span>المحصّل</span><b>{mgFmt(stmt.collected)}</b></div>
              <div><span>مصاريف الصيانة</span><b className="mg-red">{'− ' + mgFmt(stmt.maint)}</b></div>
              <div><span>{`أتعاب الإدارة (${mgFmt(stmt.o.fee_pct)}%)`}</span><b className="mg-red">{'− ' + mgFmt(stmt.fee)}</b></div>
              <div className="mg-net"><span>الصافي للمالك</span><b>{mgFmt(stmt.net) + ' ر.س'}</b></div></div>
            <h3 className="mg-h3">الدفعات المحصّلة</h3><div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>العقار</th><th>المستأجر</th><th>المبلغ</th></tr></thead><tbody>
              {stmt.pays.length ? stmt.pays.map(p => { const c = mgContract(p.contract_id); return <tr key={p.id}><td>{p.paid_at}</td><td>{(mgProp(c.property_id)?.name || '') + (c.unit_label ? ' · ' + c.unit_label : '')}</td><td>{c.tenant_name}</td><td>{mgFmt(p.paid_amount ?? p.amount)}</td></tr>; })
                : <tr><td colSpan={4} className="mg-empty">لا دفعات محصّلة في هذا الشهر.</td></tr>}</tbody></table></div>
            <h3 className="mg-h3">المصاريف</h3><div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>العقار</th><th>البيان</th><th>المبلغ</th></tr></thead><tbody>
              {stmt.exps.length ? stmt.exps.map(e => <tr key={e.id}><td>{e.expense_date}</td><td>{mgProp(e.property_id)?.name || ''}</td><td>{e.description || e.category || ''}</td><td>{mgFmt(e.amount) + ' '}<button className="mg-x" title="حذف المصروف" onClick={() => deleteExpense(e.id)}>×</button></td></tr>)
                : <tr><td colSpan={4} className="mg-empty">لا مصاريف في هذا الشهر.</td></tr>}</tbody></table></div>
          </>}</div>
          <div className="mg-actions" id="mg-stmt-actions" hidden={!stmtShown || !stmt}>
            <button className="btn btn-secondary" onClick={() => openExpenseModal(stmt)}>+ مصروف صيانة</button>
            <button className="btn btn-secondary" onClick={() => mgStmtWhatsApp(stmt)}>إرسال للمالك واتساب</button>
            <button className="btn btn-primary" onClick={() => mgStmtPrint(stmt)}>طباعة / PDF</button>
          </div>
        </div>
      </section>
    </div>
  );
}

// ══ MODALS ══
function Overlay({ id, style, children }: any) {
  useStore();
  return (
    <div className={'overlay' + (isOpen(id) ? ' open' : '')} id={id} onClick={e => { if (e.target === e.currentTarget) closeModal(id); }}>
      <div className="modal" style={style}>{children}</div>
    </div>
  );
}
const XBtn = ({ id, a11y }: { id: string; a11y?: boolean }) => a11y
  ? <button type="button" className="icon-btn" aria-label="إغلاق" onClick={() => closeModal(id)}><Icon name="x" width={16} height={16} /></button>
  : <button className="icon-btn" onClick={() => closeModal(id)}><Icon name="x" width={16} height={16} /></button>;
const fg = (label: string, input: any, htmlFor?: string) => <div className="form-group"><label className="form-label" htmlFor={htmlFor}>{label}</label>{input}</div>;

function OwnerForm() {
  const { id } = M.owner;
  const o = id ? mgOwner(id) : null;
  const [f, setF] = useState({ name: o?.name || '', phone: o?.phone || '', email: o?.email || '', fee: String(o ? o.fee_pct : 0), notes: o?.notes || '' });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }));
  async function saveOwner() {
    const name = f.name.trim();
    const fee = Number(f.fee);
    if (!name) return showToast('اكتب اسم المالك', 'error');
    if (!(fee >= 0 && fee <= 100)) return showToast('نسبة الأتعاب بين 0 و 100', 'error');
    const row = { name, phone: f.phone.trim() || null, email: f.email.trim() || null, fee_pct: fee, notes: f.notes.trim() || null, updated_at: new Date().toISOString() };
    setBusy(true);
    const { error } = o ? await sb.from('owners').update(row).eq('id', o.id) : await sb.from('owners').insert(row);
    setBusy(false);
    if (error) return showToast('تعذّر الحفظ: ' + error.message, 'error');
    closeModal('modal-owner'); showToast('تم حفظ المالك ✓', 'success'); loadMgmt();
  }
  return <>
    <div className="modal-header"><span className="modal-title" id="mo-title">{o ? 'تعديل المالك' : 'مالك جديد'}</span><XBtn id="modal-owner" /></div>
    <input type="hidden" id="mo-id" value={o ? o.id : ''} />
    {fg('اسم المالك', <input className="form-input" id="mo-name" maxLength={120} value={f.name} onChange={set('name')} />)}
    <div className="form-row">
      {fg('الجوال', <input className="form-input" id="mo-phone" inputMode="tel" placeholder="05xxxxxxxx" dir="ltr" value={f.phone} onChange={set('phone')} />)}
      {fg('أتعاب الإدارة %', <input className="form-input" id="mo-fee" type="number" min="0" max="100" step="0.1" value={f.fee} onChange={set('fee')} />)}
    </div>
    {fg('البريد الإلكتروني (اختياري)', <input className="form-input" id="mo-email" type="email" dir="ltr" value={f.email} onChange={set('email')} />)}
    {fg('ملاحظات', <textarea className="form-input" id="mo-notes" value={f.notes} onChange={set('notes')}></textarea>)}
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn btn-secondary" onClick={() => closeModal('modal-owner')}>إلغاء</button><button className="btn btn-primary" id="mo-save" disabled={busy} onClick={saveOwner}>حفظ</button></div>
  </>;
}

function MPropForm() {
  const { seq, id } = M.mprop;
  const p = id ? mgProp(id) : null;
  const [f, setF] = useState({ owner: p?.owner_id || S.OWNERS[0]?.id || '', name: p?.name || '', district: p?.district || '', type: p?.property_type || 'building', units: String(p?.units ?? 1) });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }));
  async function saveMProp() {
    const name = f.name.trim();
    if (!name) return showToast('اكتب اسم العقار', 'error');
    const row = { owner_id: f.owner, name, district: f.district.trim() || null, property_type: f.type, units: Math.max(0, parseInt(f.units) || 0) };
    setBusy(true);
    const { error } = p ? await sb.from('managed_properties').update(row).eq('id', p.id) : await sb.from('managed_properties').insert(row);
    setBusy(false);
    if (error) return showToast('تعذّر الحفظ: ' + error.message, 'error');
    closeModal('modal-mprop'); showToast('تم حفظ العقار ✓', 'success'); loadMgmt();
  }
  return <>
    <div className="modal-header"><span className="modal-title" id="mp-title">{seq === 0 ? 'عقار مُدار' : p ? 'تعديل العقار' : 'عقار مُدار جديد'}</span><XBtn id="modal-mprop" /></div>
    <input type="hidden" id="mp-id" value={p ? p.id : ''} />
    {fg('المالك', <select className="form-input" id="mp-owner" value={f.owner} onChange={set('owner')}>{seq === 0 ? null : S.OWNERS.map((o: any) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>)}
    {fg('اسم العقار', <input className="form-input" id="mp-name" maxLength={120} placeholder="عمارة الصفا" value={f.name} onChange={set('name')} />)}
    <div className="form-row">
      {fg('الحي', <input className="form-input" id="mp-district" maxLength={80} value={f.district} onChange={set('district')} />)}
      {fg('النوع', <select className="form-input" id="mp-type" value={f.type} onChange={set('type')}><option value="building">عمارة</option><option value="compound">مجمع</option><option value="shops">محلات</option><option value="offices">مكاتب</option><option value="villa">فيلا</option><option value="apartment">شقة</option></select>)}
    </div>
    {fg('عدد الوحدات', <input className="form-input" id="mp-units" type="number" min="0" value={f.units} onChange={set('units')} />)}
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn btn-secondary" onClick={() => closeModal('modal-mprop')}>إلغاء</button><button className="btn btn-primary" id="mp-save" disabled={busy} onClick={saveMProp}>حفظ</button></div>
  </>;
}

function ContractForm() {
  const { seq, id } = M.contract;
  const c = id ? mgContract(id) : null;
  const t = mgToday();
  const [f, setF] = useState(() => seq === 0
    ? { prop: '', unit: '', tenant: '', phone: '', rent: '', ejar: '', start: '', end: '', plan: 'annual' }
    : { prop: c?.property_id || S.MPROPS[0]?.id || '', unit: c?.unit_label ?? '', tenant: c?.tenant_name ?? '', phone: c?.tenant_phone ?? '', rent: String(c?.annual_rent ?? ''), ejar: c?.ejar_no ?? '', start: c ? c.start_date : t, end: c ? c.end_date : mgAddDays(mgAddMonths(t, 12), -1), plan: c ? c.payment_plan : 'annual' });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }));
  // بعد تسجيل أي دفعة تُقفل الشروط المالية حتى لا تختلّ المبالغ المحصّلة
  const paid = c ? S.PAYMENTS.filter((p: any) => p.contract_id === c.id && p.status === 'paid').length : 0;
  const MC_EDIT = c ? c.id : null;
  const preview = seq === 0 ? '' : mgContractPreviewText(f.start, f.end, Number(f.rent), f.plan);
  const saveLabel = busy ? 'جارٍ الحفظ…' : c ? 'حفظ التعديل' : 'حفظ وإنشاء الدفعات';

  async function saveContract() {
    const g = (k: string) => String((f as any)[k] ?? '').trim();
    const tenant = g('tenant'), start = g('start'), end = g('end'), rent = Number(g('rent')), plan = g('plan');
    if (!tenant) return showToast('اكتب اسم المستأجر', 'error');
    if (!start || !end || end <= start) return showToast('تأكد من تاريخ البداية والنهاية', 'error');
    if (!(rent > 0)) return showToast('اكتب قيمة الإيجار السنوي', 'error');
    setBusy(true);
    const done = () => setBusy(false);
    const row = { property_id: g('prop'), unit_label: g('unit') || null, tenant_name: tenant, tenant_phone: g('phone') || null, start_date: start, end_date: end, annual_rent: rent, payment_plan: plan, ejar_no: g('ejar') || null };
    if (MC_EDIT) return updateContract(MC_EDIT, row, done);
    const { data: nc, error } = await sb.from('contracts').insert(row).select().single();
    if (error) { done(); return showToast('تعذّر حفظ العقد: ' + error.message, 'error'); }
    const { list } = mgSchedule(start, end, plan, rent);
    const { error: e2 } = await sb.from('payments').insert(list.map(x => ({ ...x, contract_id: (nc as any).id })));
    done();
    if (e2) { await sb.from('contracts').delete().eq('id', (nc as any).id); return showToast('تعذّر إنشاء الدفعات، لم يُحفظ العقد: ' + e2.message, 'error'); }
    closeModal('modal-contract'); showToast(`تم حفظ العقد وإنشاء ${list.length} دفعة ✓`, 'success'); loadMgmt();
  }
  async function updateContract(id: string, row: any, done: () => void) {
    const old = mgContract(id); if (!old) { done(); return; }
    const money = ['start_date', 'end_date', 'payment_plan'].some(k => old[k] !== row[k]) || Number(old.annual_rent) !== Number(row.annual_rent);
    if (money && S.PAYMENTS.some((p: any) => p.contract_id === id && p.status === 'paid')) { done(); return showToast('لا يمكن تغيير الشروط المالية بعد تسجيل دفعة', 'error'); }
    let oldDue: any[] = [], newIds: any[] = [];
    if (money) {
      const { list } = mgSchedule(row.start_date, row.end_date, row.payment_plan, row.annual_rent);
      oldDue = S.PAYMENTS.filter((p: any) => p.contract_id === id && p.status === 'due');
      if (!confirm(`تغيير التواريخ أو الإيجار أو خطة الدفع يعيد إنشاء جدول الدفعات:\n${oldDue.length} دفعة حالية ستُستبدل بـ ${list.length} دفعة جديدة. متابعة؟`)) { done(); return; }
      // الجديدة أولاً ثم حذف القديمة، حتى لا يبقى العقد بلا دفعات لو فشلت خطوة
      const ins = await sb.from('payments').insert(list.map(x => ({ ...x, contract_id: id }))).select('id');
      if (ins.error) { done(); return showToast('تعذّر إنشاء الدفعات الجديدة، لم يتغير شيء: ' + ins.error.message, 'error'); }
      newIds = (ins.data as any[]).map(r => r.id);
      if (oldDue.length) {
        const del = await sb.from('payments').delete().in('id', oldDue.map(p => p.id));
        if (del.error) { await sb.from('payments').delete().in('id', newIds); done(); return showToast('تعذّر تحديث الدفعات، لم يتغير شيء: ' + del.error.message, 'error'); }
      }
    }
    const { error } = await sb.from('contracts').update(row).eq('id', id);
    if (error) {
      if (money) { // إرجاع الدفعات كما كانت
        await sb.from('payments').delete().in('id', newIds);
        if (oldDue.length) await sb.from('payments').insert(oldDue);
      }
      done(); loadMgmt(); return showToast('تعذّر حفظ العقد: ' + error.message, 'error');
    }
    done(); closeModal('modal-contract');
    showToast(money ? `تم حفظ العقد وإعادة إنشاء ${newIds.length} دفعة ✓` : 'تم حفظ التعديل ✓', 'success'); loadMgmt();
  }

  const lockMsg = paid ? `على هذا العقد ${paid} دفعة مسجّلة كمدفوعة، لذلك التواريخ والإيجار وخطة الدفع مقفلة. لتغييرها: أنهِ العقد وأنشئ عقداً جديداً.` : '';
  return <>
    <div className="modal-header"><span className="modal-title" id="mc-title">{c ? 'تعديل العقد' : 'عقد إيجار جديد'}</span><XBtn id="modal-contract" /></div>
    <div className="form-row">
      {fg('العقار', <select className="form-input" id="mc-prop" value={f.prop} onChange={set('prop')}>{seq === 0 ? null : S.MPROPS.map((p: any) => <option key={p.id} value={p.id}>{`${p.name} — ${mgOwner(p.owner_id)?.name || ''}`}</option>)}</select>)}
      {fg('الوحدة (اختياري)', <input className="form-input" id="mc-unit" maxLength={40} placeholder="شقة 3" value={f.unit} onChange={set('unit')} />)}
    </div>
    <div className="form-row">
      {fg('اسم المستأجر', <input className="form-input" id="mc-tenant" maxLength={120} value={f.tenant} onChange={set('tenant')} />)}
      {fg('جوال المستأجر', <input className="form-input" id="mc-phone" inputMode="tel" dir="ltr" placeholder="05xxxxxxxx" value={f.phone} onChange={set('phone')} />)}
    </div>
    <div className="form-row">
      {fg('بداية العقد', <input className="form-input" id="mc-start" type="date" disabled={paid > 0} value={f.start} onChange={set('start')} />)}
      {fg('نهاية العقد', <input className="form-input" id="mc-end" type="date" disabled={paid > 0} value={f.end} onChange={set('end')} />)}
    </div>
    <div className="form-row">
      {fg('الإيجار السنوي (ر.س)', <input className="form-input" id="mc-rent" type="number" min="0" step="0.01" disabled={paid > 0} value={f.rent} onChange={set('rent')} />)}
      {fg('خطة الدفع', <select className="form-input" id="mc-plan" disabled={paid > 0} value={f.plan} onChange={set('plan')}><option value="annual">سنوي</option><option value="semiannual">نصف سنوي</option><option value="quarterly">ربع سنوي</option><option value="monthly">شهري</option></select>)}
    </div>
    {fg('رقم العقد في إيجار (اختياري)', <input className="form-input" id="mc-ejar" maxLength={40} dir="ltr" value={f.ejar} onChange={set('ejar')} />)}
    <div id="mc-lock" hidden={!paid} style={{ fontSize: 12.5, background: '#f3eddf', color: '#6e5730', borderRadius: 10, padding: '8px 12px', marginBottom: 10 }}>{lockMsg}</div>
    <div id="mc-preview" style={{ fontSize: 12.5, color: 'var(--fg-muted)', marginBottom: 14 }}>{preview}</div>
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn btn-secondary" onClick={() => closeModal('modal-contract')}>إلغاء</button><button className="btn btn-primary" id="mc-save" disabled={busy} onClick={saveContract}>{saveLabel}</button></div>
  </>;
}

function MaintForm() {
  const { seq, id, status } = M.maint;
  const m = id ? S.MAINTS.find((x: any) => x.id === id) : null;
  const contractsOf = (pid: string) => S.CONTRACTS.filter((c: any) => c.property_id === pid && c.status === 'active');
  const [f, setF] = useState(() => {
    const prop = seq === 0 ? '' : (m?.property_id || S.MPROPS[0]?.id || '');
    const contract = seq !== 0 && m?.contract_id && contractsOf(prop).some((c: any) => c.id === m.contract_id) ? m.contract_id : '';
    return { prop, contract, unit: m?.unit_label ?? '', rtype: m?.reporter_type || 'tenant', rname: m?.reporter_name ?? '', rphone: m?.reporter_phone ?? '', title: m?.title ?? '', desc: m?.description ?? '', cat: m?.category || (seq === 0 ? 'plumbing' : 'other'), prio: m?.priority || 'normal', status: status || m?.status || 'new', assigned: m?.assigned_to ?? '', cost: String(m && Number(m.cost) ? m.cost : '') };
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }));
  function onProp(e: any) { const prop = e.target.value; setF(x => ({ ...x, prop, contract: '' })); } // mtFillContracts()
  function onContract(e: any) { // mtPickContract()
    const cid = e.target.value; const c = mgContract(cid);
    setF(x => {
      const n = { ...x, contract: cid }; if (!c) return n;
      if (!n.unit) n.unit = c.unit_label || '';
      if (n.rtype === 'tenant') { if (!n.rname) n.rname = c.tenant_name || ''; if (!n.rphone) n.rphone = c.tenant_phone || ''; }
      return n;
    });
  }
  async function saveMaint() {
    const g = (k: string) => String((f as any)[k] ?? '').trim();
    if (!g('prop')) return showToast('اختر العقار', 'error');
    if (!g('title')) return showToast('اكتب عنوان البلاغ', 'error');
    const cost = Number(g('cost')) || 0;
    if (cost < 0) return showToast('التكلفة غير صحيحة', 'error');
    const old = m, st = g('status');
    const row = {
      property_id: g('prop'), contract_id: g('contract') || null, unit_label: g('unit') || null, reporter_type: g('rtype'),
      reporter_name: g('rname') || null, reporter_phone: g('rphone') || null, title: g('title'), description: g('desc') || null,
      category: g('cat'), priority: g('prio'), status: st, assigned_to: g('assigned') || null, cost,
      done_at: st === 'done' ? (old?.done_at || new Date().toISOString()) : null,
    };
    setBusy(true);
    const q = old ? sb.from('maintenance_requests').update(row).eq('id', old.id) : sb.from('maintenance_requests').insert(row);
    const { data, error } = await q.select().single();
    if (error) { setBusy(false); return showToast('تعذّر الحفظ: ' + error.message, 'error'); }
    // مصروف الصيانة المرتبط
    const desc = 'صيانة: ' + row.title;
    let expErr: any = null;
    if (st === 'done' && cost > 0) {
      if (old?.expense_id) {
        ({ error: expErr } = await sb.from('expenses').update({ property_id: row.property_id, amount: cost, description: desc }).eq('id', old.expense_id));
      } else {
        const ins = await sb.from('expenses').insert({ property_id: row.property_id, expense_date: mgToday(), amount: cost, description: desc }).select().single();
        expErr = ins.error;
        if (!expErr) expErr = (await sb.from('maintenance_requests').update({ expense_id: (ins.data as any).id }).eq('id', (data as any).id)).error;
      }
    } else if (old?.expense_id) {
      expErr = (await sb.from('expenses').delete().eq('id', old.expense_id)).error;
    }
    setBusy(false);
    closeModal('modal-maint');
    showToast(expErr ? 'حُفظ البلاغ، لكن تعذّر تحديث المصروف' : 'تم حفظ البلاغ ✓', expErr ? 'error' : 'success');
    loadMgmt();
  }
  const cl = seq === 0 ? null : contractsOf(f.prop);
  return <>
    <div className="modal-header"><span className="modal-title" id="mm-title-h">{seq === 0 ? 'بلاغ صيانة' : m ? 'تعديل بلاغ' : 'بلاغ صيانة جديد'}</span><XBtn id="modal-maint" a11y /></div>
    <div className="form-row">
      {fg('العقار', <select className="form-input" id="mm-prop" value={f.prop} onChange={onProp}>{seq === 0 ? null : S.MPROPS.map((p: any) => <option key={p.id} value={p.id}>{`${p.name} — ${mgOwner(p.owner_id)?.name || ''}`}</option>)}</select>, 'mm-prop')}
      {fg('العقد (اختياري)', <select className="form-input" id="mm-contract" value={f.contract} onChange={onContract}>{cl ? <><option value="">بدون عقد</option>{cl.map((c: any) => <option key={c.id} value={c.id}>{c.tenant_name + (c.unit_label ? ' - ' + c.unit_label : '')}</option>)}</> : null}</select>, 'mm-contract')}
    </div>
    <div className="form-row">
      {fg('الوحدة', <input className="form-input" id="mm-unit" maxLength={60} placeholder="شقة 3" value={f.unit} onChange={set('unit')} />, 'mm-unit')}
      {fg('المُبلّغ', <select className="form-input" id="mm-rtype" value={f.rtype} onChange={set('rtype')}><option value="tenant">مستأجر</option><option value="owner">مالك</option><option value="staff">موظف</option></select>, 'mm-rtype')}
    </div>
    <div className="form-row">
      {fg('اسم المُبلّغ', <input className="form-input" id="mm-rname" maxLength={100} value={f.rname} onChange={set('rname')} />, 'mm-rname')}
      {fg('جواله', <input className="form-input" id="mm-rphone" dir="ltr" maxLength={20} inputMode="tel" value={f.rphone} onChange={set('rphone')} />, 'mm-rphone')}
    </div>
    {fg('عنوان البلاغ', <input className="form-input" id="mm-title" maxLength={150} placeholder="تسريب مياه في المطبخ" value={f.title} onChange={set('title')} />, 'mm-title')}
    {fg('التفاصيل', <textarea className="form-input" id="mm-desc" rows={3} maxLength={1000} value={f.desc} onChange={set('desc')}></textarea>, 'mm-desc')}
    <div className="form-row">
      {fg('النوع', <select className="form-input" id="mm-cat" value={f.cat} onChange={set('cat')}><option value="plumbing">سباكة</option><option value="electric">كهرباء</option><option value="ac">تكييف</option><option value="cleaning">نظافة</option><option value="other">أخرى</option></select>, 'mm-cat')}
      {fg('الأولوية', <select className="form-input" id="mm-prio" value={f.prio} onChange={set('prio')}><option value="normal">عادي</option><option value="urgent">عاجل</option></select>, 'mm-prio')}
    </div>
    <div className="form-row">
      {fg('الحالة', <select className="form-input" id="mm-status" value={f.status} onChange={set('status')}><option value="new">جديد</option><option value="in_progress">قيد التنفيذ</option><option value="waiting">بانتظار</option><option value="done">مكتمل</option><option value="cancelled">ملغي</option></select>, 'mm-status')}
      {fg('الفني / المقاول', <input className="form-input" id="mm-assigned" maxLength={100} value={f.assigned} onChange={set('assigned')} />, 'mm-assigned')}
    </div>
    <div className="form-group"><label className="form-label" htmlFor="mm-cost">التكلفة الفعلية (ر.س)</label><input className="form-input" id="mm-cost" type="number" min="0" step="0.01" placeholder="0" value={f.cost} onChange={set('cost')} /><div className="mg-sub" style={{ marginTop: 4 }}>عند الإنجاز بتكلفة أكبر من صفر يُسجَّل مصروف صيانة تلقائياً في كشف المالك.</div></div>
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn btn-secondary" onClick={() => closeModal('modal-maint')}>إلغاء</button><button type="button" className="btn btn-primary" id="mm-save" disabled={busy} onClick={saveMaint}>حفظ</button></div>
  </>;
}

function ExpenseForm() {
  const { seq, props, date } = M.expense;
  const [f, setF] = useState({ prop: props?.[0]?.id || '', date: date || '', amount: '', desc: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }));
  async function saveExpense() {
    const amount = Number(f.amount), d = f.date;
    if (!(amount > 0)) return showToast('اكتب مبلغ المصروف', 'error');
    if (!d) return showToast('اختر التاريخ', 'error');
    setBusy(true);
    const { error } = await sb.from('expenses').insert({ property_id: f.prop, expense_date: d, amount, description: f.desc.trim() || null });
    setBusy(false);
    if (error) return showToast('تعذّر الحفظ: ' + error.message, 'error');
    closeModal('modal-expense'); showToast('تم حفظ المصروف ✓', 'success'); loadMgmt();
  }
  return <>
    <div className="modal-header"><span className="modal-title">مصروف صيانة</span><XBtn id="modal-expense" /></div>
    {fg('العقار', <select className="form-input" id="me-prop" value={f.prop} onChange={set('prop')}>{seq === 0 ? null : props.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>)}
    <div className="form-row">
      {fg('التاريخ', <input className="form-input" id="me-date" type="date" value={f.date} onChange={set('date')} />)}
      {fg('المبلغ (ر.س)', <input className="form-input" id="me-amount" type="number" min="0" step="0.01" value={f.amount} onChange={set('amount')} />)}
    </div>
    {fg('البيان', <input className="form-input" id="me-desc" maxLength={200} placeholder="صيانة مكيفات" value={f.desc} onChange={set('desc')} />)}
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn btn-secondary" onClick={() => closeModal('modal-expense')}>إلغاء</button><button className="btn btn-primary" id="me-save" disabled={busy} onClick={saveExpense}>حفظ</button></div>
  </>;
}

export function MgmtModals() {
  useStore();
  return <>
    <Overlay id="modal-owner" style={{ width: 480, maxWidth: '94vw' }}><OwnerForm key={M.owner.seq} /></Overlay>
    <Overlay id="modal-mprop" style={{ width: 480, maxWidth: '94vw' }}><MPropForm key={M.mprop.seq} /></Overlay>
    <Overlay id="modal-contract" style={{ width: 540, maxWidth: '94vw' }}><ContractForm key={M.contract.seq} /></Overlay>
    <Overlay id="modal-maint" style={{ width: 560, maxWidth: '94vw', maxHeight: '92vh', overflow: 'auto' }}><MaintForm key={M.maint.seq} /></Overlay>
    <Overlay id="modal-expense" style={{ width: 440, maxWidth: '94vw' }}><ExpenseForm key={M.expense.seq} /></Overlay>
  </>;
}
