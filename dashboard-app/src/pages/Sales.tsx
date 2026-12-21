// «مراحل الصفقات» + «العملاء المحتملون» + «المواعيد» — ported from #page-pipeline/#page-leads/#page-calendar,
// renderKanban(), renderLeadsTable(), startEditLead(), saveLead(), bulk import, renderCalendar(), appointments.
import { useState } from 'react';
import { S, sb, bump, useStore, showToast, openModal, closeModal, isOpen, pageClass } from '../lib/store';
import { loadLeads, loadAppointments, trackEvent, updateLeadStage, rebuildKanbanData, pipelineManualIds, savePipelineIds } from '../lib/data';
import { Icon } from '../ui/Icon';
import { STAGES, _customLabels, STAGE_LABELS, STAGE_BADGES, SOURCE_LABELS } from '../lib/util';

/* ══════════ PIPELINE ══════════ */
const KANBAN_LIMIT = 7;
const _kanbanExpanded = new Set<string>();
let dragItemId: string | null = null, dragItemStage: string | null = null;

function addLeadToPipeline(id: any) {
  pipelineManualIds.add(String(id)); savePipelineIds(); rebuildKanbanData(); bump();
  closeModal('modal-pipeline-search');
  const lead = S.LEADS.find((l: any) => String(l.id) === String(id));
  if (lead) showToast(`تمت إضافة ${lead.name} للبايب لاين ✓`, 'success');
}
function removeLeadFromPipeline(id: any) { pipelineManualIds.delete(String(id)); savePipelineIds(); rebuildKanbanData(); bump(); }
let pipeSearchSeq = 0;
function openPipelineSearch() { pipeSearchSeq++; openModal('modal-pipeline-search'); }

function kbDragStart(id: any, stage: string) { dragItemId = String(id); dragItemStage = stage; setTimeout(() => { document.getElementById('kc-' + id)?.classList.add('dragging'); }, 0); }
function kbDragEnd() { document.querySelectorAll('.kanban-card').forEach(c => c.classList.remove('dragging')); document.querySelectorAll('.kanban-body').forEach(b => b.classList.remove('drag-over')); }
function kbDrop(e: React.DragEvent, stage: string) {
  e.preventDefault();
  document.querySelectorAll('.kanban-body').forEach(b => b.classList.remove('drag-over'));
  if (!dragItemId || dragItemStage === stage) return;
  const card = S.kanbanData[dragItemStage as string].find((c: any) => String(c.id) === String(dragItemId));
  if (!card) return;
  S.kanbanData = { ...S.kanbanData, [dragItemStage as string]: S.kanbanData[dragItemStage as string].filter((c: any) => String(c.id) !== String(dragItemId)), [stage]: [card, ...(S.kanbanData[stage] || [])] };
  bump();
  showToast(`نُقل ${card.name} إلى "${STAGES.find(s => s.k === stage)?.label}"`, 'success');
  updateLeadStage(card.id, stage);
}

function StageLabel({ k, label }: { k: string; label: string }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(label);
  if (editing) {
    const save = () => {
      const v = val.trim() || label;
      _customLabels[k] = v;
      localStorage.setItem('kanbanLabels', JSON.stringify(_customLabels));
      const s = STAGES.find(s => s.k === k); if (s) s.label = v;
      setEditing(false); bump();
    };
    return <input autoFocus value={val} onChange={e => setVal(e.target.value)} onFocus={e => e.target.select()} onBlur={save}
      onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setVal(label); setTimeout(() => (document.activeElement as HTMLElement)?.blur(), 0); } }}
      style={{ fontSize: 13, fontWeight: 700, fontFamily: 'inherit', border: '1px solid var(--brand-teal-400)', borderRadius: 4, padding: '2px 6px', width: 90, outline: 'none', background: 'var(--bg-elevated)' }} />;
  }
  return <span className="kb-label" title="انقر مرتين لتعديل الاسم" onDoubleClick={() => { setVal(label); setEditing(true); }}
    style={{ cursor: 'pointer', padding: '2px 4px', borderRadius: 4, transition: 'background .15s' }}
    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,0,0,.05)'; }} onMouseLeave={e => { e.currentTarget.style.background = ''; }}>{label}</span>;
}

export function Pipeline() {
  useStore();
  return (
    <>
      <div className={pageClass('pipeline')} id="page-pipeline" data-screen-label="04 Pipeline">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <div className="eyebrow">إدارة المبيعات</div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, marginTop: 6 }}>Pipeline · Q2 2026</h1>
          </div>
          <button className="btn btn-primary" onClick={openPipelineSearch}><Icon name="search" width={14} height={14} /> إضافة عميل للبايب لاين</button>
        </div>
        <div className="kanban" id="kanban-board">
          {STAGES.map(s => {
            const all = S.kanbanData[s.k] || [];
            const expanded = _kanbanExpanded.has(s.k);
            const visible = expanded ? all : all.slice(0, KANBAN_LIMIT);
            const hidden = all.length - visible.length;
            const borderColor = s.color === 'var(--ink-200)' ? 'var(--ink-400)' : s.color;
            return (
              <div className="kanban-col" key={s.k}>
                <div className="kanban-header" style={{ borderTop: `3px solid ${borderColor}`, cursor: 'default' }}>
                  <StageLabel k={s.k} label={s.label} />
                  <span style={{ fontSize: 12, color: 'var(--fg-muted)', background: 'var(--bg)', padding: '2px 8px', borderRadius: 999, border: '1px solid var(--border)' }}>{all.length}</span>
                </div>
                <div className="kanban-body" id={'kb-' + s.k}
                  onDragOver={e => { e.preventDefault(); document.getElementById('kb-' + s.k)?.classList.add('drag-over'); }}
                  onDrop={e => kbDrop(e, s.k)}
                  onDragLeave={e => e.currentTarget.classList.remove('drag-over')}>
                  {!all.length ? <div style={{ textAlign: 'center', padding: '20px 10px', color: 'var(--fg-subtle)', fontSize: 12 }}>لا يوجد عملاء</div> : null}
                  {visible.map((c: any) => (
                    <div className="kanban-card" draggable="true" id={'kc-' + c.id} key={c.id} onDragStart={() => kbDragStart(c.id, s.k)} onDragEnd={kbDragEnd}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div className="kanban-card-name">{c.name}</div>
                        {c.manual ? <button onClick={() => removeLeadFromPipeline(c.id)} title="إزالة" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-subtle)', padding: 0, lineHeight: 1, fontSize: 13 }}>✕</button> : null}
                      </div>
                      <div className="kanban-card-prop">{c.prop}</div>
                      <div className="kanban-card-footer">
                        <span className="kanban-card-budget">{c.budget}</span>
                        <span className="kanban-card-time">{c.time}</span>
                      </div>
                    </div>
                  ))}
                  {hidden > 0 ? <button className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'center', color: 'var(--brand-teal-700)', border: '1px solid var(--brand-teal-200)', marginTop: 4, fontSize: 11 }} onClick={() => { _kanbanExpanded.add(s.k); bump(); }}>{`+ ${hidden} عميل إضافي`}</button> : null}
                  {expanded && all.length > KANBAN_LIMIT ? <button className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'center', color: 'var(--fg-subtle)', border: '1px dashed var(--border)', marginTop: 2, fontSize: 11 }} onClick={() => { _kanbanExpanded.delete(s.k); bump(); }}>طي القائمة ↑</button> : null}
                  <button className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'center', color: 'var(--fg-subtle)', border: '1px dashed var(--border)', marginTop: 4 }} onClick={openPipelineSearch}><Icon name="plus" width={12} height={12} /> إضافة</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <PipelineSearch />
    </>
  );
}

function PipelineSearch() {
  useStore();
  const [q, setQ] = useState('');
  const [seen, setSeen] = useState(0);
  if (seen !== pipeSearchSeq) { setSeen(pipeSearchSeq); setQ(''); }
  const ql = q.trim().toLowerCase();
  const inPipeline = new Set(S.LEADS.filter((l: any) => l.source === 'chatbot' || pipelineManualIds.has(String(l.id))).map((l: any) => String(l.id)));
  let results = S.LEADS.filter((l: any) => !inPipeline.has(String(l.id)));
  if (ql) results = results.filter((l: any) => l.name.toLowerCase().includes(ql) || (l.phone || '').includes(ql));
  const searched = pipeSearchSeq > 0;
  return (
    <div className={'overlay' + (isOpen('modal-pipeline-search') ? ' open' : '')} id="modal-pipeline-search" onClick={e => { if (e.target === e.currentTarget) closeModal('modal-pipeline-search'); }}>
      <div className="modal" style={{ maxWidth: 520, width: 520 }}>
        <div className="modal-header">
          <h2 className="modal-title">إضافة عميل للبايب لاين</h2>
          <button className="icon-btn" onClick={() => closeModal('modal-pipeline-search')}><Icon name="x" width={16} height={16} /></button>
        </div>
        <div className="modal-body">
          <div className="search-bar" style={{ marginBottom: 14 }}>
            <Icon name="search" width={15} height={15} style={{ color: 'var(--fg-muted)', flexShrink: 0 }} />
            <input type="text" id="pipeline-search-input" placeholder="ابحث باسم العميل أو رقم الجوال..." value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <div id="pipeline-search-results" style={{ maxHeight: 340, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {!searched ? <div style={{ textAlign: 'center', padding: 24, color: 'var(--fg-muted)', fontSize: 13 }}>ابدأ بالبحث عن عميل</div>
              : !results.length ? <div style={{ textAlign: 'center', padding: 24, color: 'var(--fg-muted)', fontSize: 13 }}>{q.trim() ? 'لا توجد نتائج' : 'جميع العملاء موجودون في البايب لاين'}</div>
                : results.map((l: any) => (
                  <div key={l.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 10, background: 'var(--bg-elevated)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="avatar" style={{ width: 34, height: 34, fontSize: 12, flexShrink: 0 }}>{l.name.substring(0, 2)}</div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{l.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{`${l.phone || '—'} · ${SOURCE_LABELS[l.source] || l.source}`}</div>
                      </div>
                    </div>
                    <button className="btn btn-primary btn-sm" onClick={() => addLeadToPipeline(l.id)}><Icon name="plus" width={13} height={13} /> إضافة</button>
                  </div>
                ))}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={() => closeModal('modal-pipeline-search')}>إغلاق</button>
        </div>
      </div>
    </div>
  );
}

/* ══════════ LEADS ══════════ */
const LEADS_PAGE_SIZE = 9;
function openAddLead() { S.leadEdit = { seq: S.leadEdit.seq + 1, id: null }; openModal('drawer-lead'); }
function viewLead(id: string) { S.leadEdit = { seq: S.leadEdit.seq + 1, id }; openModal('drawer-lead'); }
function closeDrawer() { closeModal('drawer-lead'); }
async function deleteLead(id: string) {
  if (!confirm('هل تريد حذف هذا العميل؟')) return;
  const { error } = await sb.from('leads').delete().eq('id', id);
  if (error) { showToast('خطأ في الحذف', 'error'); return; }
  showToast('تم حذف العميل ✓', 'success');
  await loadLeads();
}
function exportLeadsCSV() {
  const BOM = '﻿';
  const headers = ['اسم العميل', 'رقم الجوال', 'العقار', 'الميزانية', 'المرحلة', 'المصدر', 'التاريخ'];
  const rows = S.LEADS.map((l: any) => [l.name, l.phone, l.property !== '—' ? l.property : '', l.budget !== '—' ? l.budget : '', STAGE_LABELS[l.stage] || l.stage, SOURCE_LABELS[l.source] || l.source, l.date]);
  const csv = BOM + [headers, ...rows].map(r => r.map((v: any) => `"${(v || '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `jawdah-clients-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}
let bulkSeq = 0;
function openBulkImport() { bulkSeq++; bump(); openModal('modal-bulk-import'); }

export function Leads() {
  useStore();
  const [editId, setEditId] = useState<string | null>(null);
  const [ef, setEf] = useState<any>({});
  const setE = (k: string) => (e: any) => setEf((x: any) => ({ ...x, [k]: e.target.value }));
  function startEdit(l: any) { setEf({ name: l.name, phone: l.phone, property: l.property !== '—' ? l.property : '', budget: l.budget !== '—' ? l.budget : '', stage: Object.keys(STAGE_LABELS).includes(l.stage) ? l.stage : 'new', source: Object.keys(SOURCE_LABELS).includes(l.source) ? l.source : 'website' }); setEditId(l.id); }
  async function saveInline(id: string) {
    const name = (ef.name || '').trim(), phone = (ef.phone || '').trim(), property = (ef.property || '').trim(), budget = (ef.budget || '').trim();
    if (!name) { showToast('أدخل اسم العميل', 'error'); return; }
    const { error } = await sb.from('leads').update({ name, phone, budget, stage: ef.stage, source: ef.source, notes: property || null }).eq('id', id);
    if (error) { showToast('خطأ في التعديل', 'error'); return; }
    showToast('تم التعديل ✓', 'success');
    setEditId(null);
    await loadLeads();
  }
  const L = S.dataReady ? S.LEADS : [];
  const visible = L.slice(0, S.leadsPage * LEADS_PAGE_SIZE);
  const hasMore = L.length > visible.length;
  return (
    <div className={pageClass('leads')} id="page-leads" data-screen-label="05 Leads">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div className="eyebrow">إدارة العملاء</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, marginTop: 6 }}>العملاء المحتملون</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={exportLeadsCSV}><Icon name="download" width={14} height={14} /> تصدير</button>
          <button className="btn btn-secondary btn-sm" onClick={openBulkImport}><Icon name="upload" width={14} height={14} /> إضافة BULK</button>
          <button className="btn btn-primary" onClick={openAddLead}><Icon name="user-plus" width={14} height={14} /> إضافة عميل</button>
        </div>
      </div>
      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 10, alignItems: 'center' }}>
          <div className="search-bar" style={{ maxWidth: 280 }}>
            <Icon name="search" width={14} height={14} style={{ color: 'var(--fg-muted)' }} />
            <input placeholder="بحث عن عميل..." />
          </div>
          <div style={{ marginRight: 'auto', fontSize: 13, color: 'var(--fg-muted)' }}><span id="leads-count">{L.length}</span> عميل</div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>العميل</th><th>العقار</th><th>الميزانية</th><th>المرحلة</th><th>المصدر</th><th>التاريخ</th><th></th></tr></thead>
            <tbody id="leads-tbody">
              {!S.dataReady ? null : !L.length ? (
                <tr><td colSpan={7}><div className="empty-state">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87" /><path d="M16 3.13a4 4 0 010 7.75" /></svg>
                  <h3>لا يوجد عملاء بعد</h3>
                  <p>أضف أول عميل أو انتظر وصول العملاء من الشات بوت</p>
                  <button className="btn btn-primary btn-sm" onClick={openAddLead} style={{ marginTop: 8 }}><Icon name="user-plus" width={13} height={13} /> إضافة عميل</button>
                </div></td></tr>
              ) : <>
                {visible.map((l: any) => editId === l.id ? (
                  <tr id={'lead-row-' + l.id} key={l.id} style={{ cursor: 'default' }}>
                    <td>
                      <input value={ef.name} onChange={setE('name')} id="ei-name" className="form-input" style={{ width: '52%', marginLeft: '3%' }} placeholder="الاسم *" />
                      <input value={ef.phone} onChange={setE('phone')} id="ei-phone" className="form-input" style={{ width: '43%' }} placeholder="الجوال" />
                    </td>
                    <td><input value={ef.property} onChange={setE('property')} id="ei-property" className="form-input" style={{ fontSize: 12, width: '100%' }} placeholder="العقار" /></td>
                    <td><input value={ef.budget} onChange={setE('budget')} id="ei-budget" className="form-input" style={{ fontSize: 12, width: '100%' }} placeholder="الميزانية" /></td>
                    <td><select id="ei-stage" className="form-input" style={{ fontSize: 12 }} value={ef.stage} onChange={setE('stage')}>{Object.entries(STAGE_LABELS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                    <td><select id="ei-source" className="form-input" style={{ fontSize: 12 }} value={ef.source} onChange={setE('source')}>{Object.entries(SOURCE_LABELS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                    <td style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{l.date}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {/* original builds this row via innerHTML without re-running lucide, so the icons stay as bare <i> placeholders */}
                        <button className="btn btn-primary btn-sm" onClick={() => saveInline(l.id)}><i data-lucide="check" {...{ width: '13', height: '13' }}></i> حفظ</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditId(null)}><i data-lucide="x" {...{ width: '13', height: '13' }}></i> إلغاء</button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr id={'lead-row-' + l.id} key={l.id} onClick={() => viewLead(l.id)} style={{ cursor: 'pointer' }}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="avatar" style={{ width: 34, height: 34, fontSize: 12 }}>{l.name.substring(0, 2)}</div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{l.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{l.phone}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontSize: 13 }}>{l.property}</td>
                    <td style={{ fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>{l.budget}</td>
                    <td><span className={'badge ' + STAGE_BADGES[l.stage]}>{STAGE_LABELS[l.stage]}</span></td>
                    <td><span className="badge badge-gray">{SOURCE_LABELS[l.source] || l.source}</span></td>
                    <td style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{l.date}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }} onClick={e => e.stopPropagation()}>
                        <button className="btn btn-ghost btn-sm" title="تعديل" onClick={() => startEdit(l)}><Icon name="pencil" width={13} height={13} /></button>
                        <button className="btn btn-ghost btn-sm" title="حذف" style={{ color: 'var(--danger-500)' }} onClick={() => deleteLead(l.id)}><Icon name="trash-2" width={13} height={13} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {hasMore ? <tr><td colSpan={7} style={{ textAlign: 'center', padding: 10 }}>
                  <button className="btn btn-ghost btn-sm" style={{ color: 'var(--brand-teal-700)' }} onClick={() => { S.leadsPage++; bump(); }}>{`عرض المزيد (${L.length - visible.length} متبقي)`}</button></td></tr> : null}
              </>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ── lead drawer ── */
function LeadDrawerForm() {
  const { id } = S.leadEdit;
  const l = id ? S.LEADS.find((x: any) => x.id === id) : null;
  const [f, setF] = useState({ name: l ? l.name : '', phone: l ? l.phone : '', email: l ? l.email || '' : '', stage: !l ? 'new' : Object.keys(STAGE_LABELS).includes(l.stage) ? l.stage : '', budget: l && l.budget !== '—' ? l.budget : '', property: l && l.property !== '—' ? l.property : '', notes: '', source: !l ? 'website' : ['website', 'chatbot', 'portal', 'direct', 'referral'].includes(l.source) ? l.source : '' });
  const set = (k: string) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }));
  async function saveLead() {
    const name = f.name.trim(), phone = f.phone.trim(), email = f.email.trim(), budget = f.budget.trim();
    const property = f.property.trim(), notesRaw = f.notes.trim();
    const notes = property || notesRaw || null;
    if (!name) { showToast('أدخل اسم العميل', 'error'); return; }
    const { stage, source } = f;
    let error: any;
    if (l) ({ error } = await sb.from('leads').update({ name, phone, email, stage, budget, notes, source }).eq('id', l.id));
    else ({ error } = await sb.from('leads').insert([{ name, phone, email, stage, budget, notes, source }]));
    if (error) { showToast('خطأ: ' + error.message, 'error'); return; }
    showToast(l ? 'تم تحديث بيانات العميل ✓' : 'تم حفظ بيانات العميل ✓', 'success');
    trackEvent('dashboard', 'save_lead');
    closeDrawer();
    await loadLeads();
  }
  return <>
    <div className="drawer-header">
      <span className="modal-title" id="drawer-lead-title">{l ? l.name : 'عميل جديد'}</span>
      <button className="icon-btn" onClick={closeDrawer}><Icon name="x" width={16} height={16} /></button>
    </div>
    <div className="form-row">
      <div className="form-group"><label className="form-label">الاسم</label><input className="form-input" id="lead-name" placeholder="نورة الشهري" value={f.name} onChange={set('name')} /></div>
      <div className="form-group"><label className="form-label">الهاتف</label><input className="form-input" id="lead-phone" placeholder="+966 5X..." value={f.phone} onChange={set('phone')} /></div>
    </div>
    <div className="form-group"><label className="form-label">البريد الإلكتروني</label><input className="form-input" id="lead-email" placeholder="noura@..." value={f.email} onChange={set('email')} /></div>
    <div className="form-row">
      <div className="form-group"><label className="form-label">المرحلة</label><select className="form-input" id="lead-stage" value={f.stage} onChange={set('stage')}><option value="new">جديد</option><option value="qualified">مؤهل</option><option value="viewing">معاينة</option><option value="offer">عرض</option><option value="closed">مغلق</option></select></div>
      <div className="form-group"><label className="form-label">الميزانية</label><input className="form-input" id="lead-budget" placeholder="2.5M ر.س" value={f.budget} onChange={set('budget')} /></div>
    </div>
    <div className="form-group"><label className="form-label">العقار المطلوب</label><input className="form-input" id="lead-property" placeholder="شقة، العليا..." value={f.property} onChange={set('property')} /></div>
    <div className="form-group"><label className="form-label">المصدر</label><select className="form-input" id="lead-source" value={f.source} ref={el => { if (el && f.source === '') el.selectedIndex = -1; }} onChange={set('source')}><option value="website">موقع الشركة</option><option value="chatbot">شات بوت</option><option value="portal">بوابة العقارات</option><option value="direct">مباشر</option><option value="referral">إحالة</option></select></div>
    <div className="form-group"><label className="form-label">ملاحظات</label><textarea className="form-input" id="lead-notes" placeholder="تفاصيل إضافية..." value={f.notes} onChange={set('notes')}></textarea></div>
    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
      <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={saveLead}><Icon name="save" width={14} height={14} /> حفظ</button>
      <button className="btn btn-secondary" onClick={closeDrawer}>إلغاء</button>
    </div>
  </>;
}

/* ── bulk import ── */
const STAGE_MAP_AR: Record<string, string> = { 'جديد': 'new', 'مؤهل': 'qualified', 'معاينة': 'viewing', 'عرض': 'offer', 'مغلق': 'closed' };
const SOURCE_MAP_AR: Record<string, string> = { 'الموقع': 'website', 'شات بوت': 'chatbot', 'مباشر': 'direct', 'إحالة': 'referral', 'البوابة': 'portal' };
function BulkForm() {
  const [rows, setRows] = useState<any[]>([]);
  const [shown, setShown] = useState(false);
  const [warn, setWarn] = useState(false);
  const [busy, setBusy] = useState(false);
  function downloadTemplate() {
    const BOM = '﻿';
    const csv = BOM + '"اسم العميل","رقم الجوال","العقار","الميزانية","المرحلة","المصدر"\n"مثال: محمد العتيبي","0501234567","شقة الرياض","500000","جديد","الموقع"';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'jawdah-template.csv';
    a.click();
  }
  function parse(input: HTMLInputElement) {
    const file = input.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      let text = String(e.target?.result);
      if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
      const lines = text.trim().split('\n');
      if (lines.length < 2) { showToast('الملف فارغ', 'error'); return; }
      const dataLines = lines.slice(1).filter(l => l.trim());
      setWarn(dataLines.length > 9);
      setRows(dataLines.slice(0, 9).map(line => {
        const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
        return { name: cols[0] || '', phone: cols[1] || '', property: cols[2] || '', budget: cols[3] || '', stage: STAGE_MAP_AR[cols[4]] || 'new', source: SOURCE_MAP_AR[cols[5]] || 'direct' };
      }).filter(r => r.name));
      setShown(true);
    };
    reader.readAsText(file, 'utf-8');
  }
  async function save() {
    if (!rows.length) return;
    setBusy(true);
    try {
      const { error } = await sb.from('leads').insert(rows.map(r => ({ name: r.name, phone: r.phone || null, budget: r.budget || null, stage: r.stage, source: r.source, notes: r.property || null })));
      if (error) { showToast('خطأ: ' + error.message, 'error'); setBusy(false); return; }
      showToast(`تم إضافة ${rows.length} عميل ✓`, 'success');
      closeModal('modal-bulk-import');
      await loadLeads();
    } catch (e: any) { showToast('خطأ غير متوقع: ' + e.message, 'error'); }
    setBusy(false);
  }
  return <div className="modal" style={{ maxWidth: 560 }}>
    <div className="modal-header">
      <h2 className="modal-title">إضافة عملاء BULK</h2>
      <button className="icon-btn" onClick={() => closeModal('modal-bulk-import')}><Icon name="x" width={16} height={16} /></button>
    </div>
    <div style={{ background: 'var(--brand-teal-50)', borderRadius: 10, padding: 12, marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>حمّل قالب Google Sheet</div>
        <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 2 }}>الأعمدة يجب أن تتطابق تماماً مع الجدول</div>
      </div>
      <button className="btn btn-secondary btn-sm" onClick={downloadTemplate}><Icon name="file-spreadsheet" width={13} height={13} /> قالب CSV</button>
    </div>
    <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginBottom: 8, background: 'var(--bg-subtle)', padding: '8px 12px', borderRadius: 8, direction: 'ltr', textAlign: 'left' }}>
      اسم العميل | رقم الجوال | العقار | الميزانية | المرحلة | المصدر
    </div>
    <div className="upload-zone" id="bulk-drop" style={{ marginBottom: 16 }} onClick={() => document.getElementById('bulk-file')?.click()}>
      <div className="upload-icon"><Icon name="upload" width={28} height={28} /></div>
      <p>اسحب ملف CSV أو اضغط للاختيار (بحد أقصى 9 عملاء)</p>
      <input type="file" id="bulk-file" accept=".csv" style={{ display: 'none' }} onClick={e => e.stopPropagation()} onChange={e => parse(e.target)} />
    </div>
    <div id="bulk-preview" style={{ display: shown ? '' : 'none' }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>معاينة البيانات</div>
      <div className="table-wrap" style={{ maxHeight: 200, overflowY: 'auto' }}>
        <table>
          <thead><tr><th>الاسم</th><th>الجوال</th><th>العقار</th><th>المرحلة</th><th>المصدر</th></tr></thead>
          <tbody id="bulk-preview-body">{rows.map((r, i) => <tr key={i}><td>{r.name}</td><td>{r.phone || '—'}</td><td>{r.property || '—'}</td><td>{STAGE_LABELS[r.stage]}</td><td>{SOURCE_LABELS[r.source] || r.source}</td></tr>)}</tbody>
        </table>
      </div>
      <div id="bulk-warning" style={{ display: warn ? '' : 'none', color: 'var(--danger-500)', fontSize: 12, marginTop: 6 }}>{warn ? 'تم اقتطاع الملف إلى 9 عملاء كحد أقصى.' : ''}</div>
    </div>
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
      <button className="btn btn-ghost" onClick={() => closeModal('modal-bulk-import')}>إلغاء</button>
      <button className="btn btn-primary" id="bulk-save-btn" onClick={save} disabled={busy || rows.length === 0}>
        {busy ? 'جارٍ الحفظ...' : <><Icon name="save" width={14} height={14} /> حفظ العملاء</>}
      </button>
    </div>
  </div>;
}

export function SalesModals() {
  useStore();
  return <>
    <div className={'overlay' + (isOpen('drawer-lead') ? ' open' : '')} id="overlay-lead" onClick={e => { if (e.target === e.currentTarget) closeDrawer(); }}></div>
    <div className={'drawer' + (isOpen('drawer-lead') ? ' open' : '')} id="drawer-lead"><LeadDrawerForm key={S.leadEdit.seq} /></div>
    <AppointmentModal />
    <div className={'overlay' + (isOpen('modal-bulk-import') ? ' open' : '')} id="modal-bulk-import"><BulkForm key={bulkSeq} /></div>
  </>;
}

/* ══════════ CALENDAR ══════════ */
const DAY_NAMES_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTH_NAMES_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
let apptSeq = 0, apptDate = '';
function openAddAppointment(dateStr?: string) { apptDate = dateStr || ''; apptSeq++; bump(); openModal('modal-appointment'); }
function calNav(dir: number) {
  S.calMonth += dir;
  if (S.calMonth > 11) { S.calMonth = 0; S.calYear++; }
  if (S.calMonth < 0) { S.calMonth = 11; S.calYear--; }
  bump();
}
async function deleteAppointment(id: string) {
  if (!confirm('هل تريد حذف هذا الموعد؟')) return;
  const { error } = await sb.from('appointments').delete().eq('id', id);
  if (error) { showToast('خطأ في الحذف', 'error'); return; }
  showToast('تم حذف الموعد ✓', 'success');
  await loadAppointments();
}

export function Calendar() {
  useStore();
  const R = S.dataReady;
  const { calYear, calMonth } = S;
  const first = new Date(calYear, calMonth, 1).getDay();
  const days = new Date(calYear, calMonth + 1, 0).getDate();
  const today = new Date();
  const cells: any[] = [];
  if (R) {
    for (let i = 0; i < first; i++) cells.push(<div className="cal-day other-month" key={'p' + i}></div>);
    for (let d = 1; d <= days; d++) {
      const isToday = today.getFullYear() === calYear && today.getMonth() === calMonth && today.getDate() === d;
      const key = `${calYear}-${calMonth + 1}-${d}`;
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push(<div className={'cal-day ' + (isToday ? 'today' : '')} key={d} onClick={() => openAddAppointment(dateStr)}><div className="cal-day-num">{d}</div>
        {(S.CAL_EVENTS[key] || []).map((e: any) => <div className="cal-event" key={e.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.label}</span><span onClick={ev => { ev.stopPropagation(); deleteAppointment(e.id); }} style={{ flexShrink: 0, cursor: 'pointer', opacity: .6, fontSize: 11 }} title="حذف">✕</span></div>)}
      </div>);
    }
    const rem = 42 - (first + days);
    for (let i = 1; i <= rem; i++) cells.push(<div className="cal-day other-month" key={'n' + i}></div>);
  }
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const upcoming: any[] = [];
  Object.entries(S.CAL_EVENTS).forEach(([key, evs]) => {
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    if (date >= t0) (evs as any[]).forEach(e => upcoming.push({ date, label: e.label, id: e.id }));
  });
  upcoming.sort((a, b) => (a.date as any) - (b.date as any));
  return (
    <div className={pageClass('calendar')} id="page-calendar" data-screen-label="06 Calendar">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div className="eyebrow">المواعيد</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, marginTop: 6 }} id="cal-title">{R ? MONTH_NAMES_AR[calMonth] + ' ' + calYear : 'مايو 2026'}</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="icon-btn" onClick={() => calNav(-1)}><Icon name="chevron-right" width={16} height={16} /></button>
          <button className="icon-btn" onClick={() => calNav(1)}><Icon name="chevron-left" width={16} height={16} /></button>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 16 }}>
        <div className="panel" style={{ padding: 16 }}>
          <div className="cal-grid" id="cal-headers">{R ? DAY_NAMES_AR.map(d => <div className="cal-day-header" key={d}>{d}</div>) : null}</div>
          <div className="cal-grid" id="cal-grid" style={{ marginTop: 4 }}>{cells}</div>
        </div>
        <div className="panel" style={{ padding: 16 }}>
          <div className="section-title" style={{ marginBottom: 12 }}>المواعيد القادمة</div>
          <div id="upcoming-appointments">
            {!R || !upcoming.length ? <div style={{ color: 'var(--fg-muted)', fontSize: 13, textAlign: 'center', padding: 24 }}>لا مواعيد قادمة</div>
              : upcoming.slice(0, 8).map(u => (
                <div key={u.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)', display: 'flex', gap: 10, alignItems: 'center' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--brand-teal-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: 'var(--brand-teal-700)', flexShrink: 0 }}>{u.date.getDate()}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{u.label}</div>
                    <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{MONTH_NAMES_AR[u.date.getMonth()] + ' ' + u.date.getFullYear()}</div>
                  </div>
                  <button onClick={() => deleteAppointment(u.id)} style={{ flexShrink: 0, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger-500)', fontSize: 13, padding: 4 }} title="حذف">✕</button>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AppointmentForm() {
  const [f, setF] = useState({ customer: '', property: '', date: apptDate, time: '10:00', notes: '' });
  const set = (k: string) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }));
  async function save() {
    const customer_name = f.customer.trim(), property_name = f.property.trim(), notes = f.notes.trim();
    if (!customer_name || !f.date) { showToast('أدخل اسم العميل والتاريخ', 'error'); return; }
    const { error } = await sb.from('appointments').insert([{ customer_name, property_name, date: f.date, time: f.time, notes, status: 'booked' }]);
    if (error) { showToast('خطأ: ' + error.message, 'error'); return; }
    showToast('تم حفظ الموعد ✓', 'success');
    closeModal('modal-appointment');
    await loadAppointments();
    trackEvent('dashboard', 'save_appointment');
  }
  return <div className="modal" style={{ width: 440 }}>
    <div className="modal-header">
      <span className="modal-title">موعد جديد</span>
      <button className="icon-btn" onClick={() => closeModal('modal-appointment')}><Icon name="x" width={16} height={16} /></button>
    </div>
    <div className="form-group"><label className="form-label">العميل</label><input className="form-input" id="appt-customer" placeholder="اسم العميل" value={f.customer} onChange={set('customer')} /></div>
    <div className="form-group"><label className="form-label">العقار</label><input className="form-input" id="appt-property" placeholder="اسم أو رقم العقار" value={f.property} onChange={set('property')} /></div>
    <input type="hidden" id="appt-date" value={f.date} readOnly />
    <div className="form-group"><label className="form-label">الوقت</label><input className="form-input" id="appt-time" type="time" value={f.time} onChange={set('time')} /></div>
    <div className="form-group"><label className="form-label">ملاحظات</label><textarea className="form-input" id="appt-notes" placeholder="..." value={f.notes} onChange={set('notes')}></textarea></div>
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
      <button className="btn btn-secondary" onClick={() => closeModal('modal-appointment')}>إلغاء</button>
      <button className="btn btn-primary" onClick={save}><Icon name="save" width={14} height={14} /> حفظ</button>
    </div>
  </div>;
}
function AppointmentModal() {
  useStore();
  return <div className={'overlay' + (isOpen('modal-appointment') ? ' open' : '')} id="modal-appointment"><AppointmentForm key={apptSeq} /></div>;
}
