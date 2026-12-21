// Data loading — ported from the original loaders (same queries, same mapping).
import { S, sb, bump, showToast } from './store';
import { timeAgo, SOURCE_LABELS } from './util';
import { renderFunnel, updateMonthlyChart } from './reports';
import { loadActivityLog } from './settings';

const BG_GRADIENTS = [
  'linear-gradient(135deg,#3AA9B3,#174F55)',
  'linear-gradient(135deg,#A88A4F,#6E5730)',
  'linear-gradient(135deg,#6B7680,#2C3237)',
  'linear-gradient(135deg,#55C6D0,#2A8A94)',
  'linear-gradient(135deg,#D4C29A,#A88A4F)',
  'linear-gradient(135deg,#2C3237,#0F1214)',
];

export async function loadProjects() {
  const { data, error } = await sb.from('projects').select('*').order('order_index');
  if (error) { console.warn('projects load error:', error.message); return; }
  S.PROJECTS = (data || []).map((p: any, i: number) => ({
    id: p.id, title: p.title_ar || p.title || '—',
    titleEn: p.title || '', cat: p.category || 'commercial',
    year: p.year || 2024, client: p.client_name || '',
    status: p.status || 'draft',
    image_url: p.image_url || null,
    bg: BG_GRADIENTS[i % BG_GRADIENTS.length],
  }));
  (window as any).renderProjects?.();
  S.kpi = { ...S.kpi, projects: S.PROJECTS.filter((p: any) => p.status === 'published').length, drafts: S.PROJECTS.filter((p: any) => p.status === 'draft').length };
  bump();
}

export async function loadAlerts() {
  const { data, error } = await sb.from('property_alerts').select('*').order('created_at', { ascending: false });
  S.alertsError = !!error;
  S.ALERTS = error ? [] : (data || []);
}

export async function loadProperties() {
  const { data, error } = await sb.from('properties').select('*').order('created_at', { ascending: false });
  if (error) { console.warn('properties load error:', error.message); return; }
  S.PROPERTIES = (data || []).map((p: any) => ({
    id: p.id, title: p.title_ar || p.title || '—',
    type: p.price_type || 'rent', price: p.price || 0,
    kind: p.property_type || 'apartment',
    area: p.area || 0, beds: p.beds || 0, baths: p.baths || 0,
    district: p.district || '', city: p.city || 'جدة',
    location: `${p.district || ''}، ${p.city || 'جدة'}`,
    floor: p.floor || '', lic: p.ad_license || '', desc: p.description_ar || '',
    amenities: Array.isArray(p.amenities) ? p.amenities : [],
    status: p.status || 'active', views: p.views_count || 0,
    changed: p.status_changed_at || p.updated_at || p.created_at, created: p.created_at,
    images: p.images || [],
  }));
  await loadAlerts();
  bump();
  loadHideAfter();
}

export async function loadHideAfter() {
  const { data } = await sb.from('site_settings').select('value').eq('key', 'listing_hide_after_hours').maybeSingle();
  S.hideAfter = data && (data as any).value ? String((data as any).value) : '0';
  bump();
}

export async function loadCustomers() {
  const { data, error } = await sb.from('customers').select('*').order('created_at', { ascending: false });
  if (error) { S.custError = true; S.custLoaded = true; bump(); return; }
  S.custError = false;
  S.CUSTOMERS = data || [];
  const [{ data: leads }, alertsRes] = await Promise.all([
    sb.from('leads').select('*, properties(title_ar)').order('created_at', { ascending: false }),
    sb.from('property_alerts').select('*'),
  ]);
  S.CUST_LEADS = leads || [];
  if (!alertsRes.error) S.ALERTS = alertsRes.data || S.ALERTS;
  S.custWeek = S.CUSTOMERS.filter((c: any) => Date.now() - (new Date(c.created_at) as any) < 7 * 864e5).length;
  S.custLoaded = true;
  bump();
}

export async function loadLeads() {
  let { data, error } = await sb.from('leads').select('*, properties(title_ar,title,images)').order('created_at', { ascending: false });
  if (error) ({ data, error } = await sb.from('leads').select('*, properties(title_ar,title)').order('created_at', { ascending: false }));
  if (error) { console.warn('leads load error:', error.message); return; }
  S.LEADS = (data || []).map((l: any) => ({
    id: l.id, name: l.name || '—', phone: l.phone || '',
    email: l.email || '',
    property: l.properties?.title_ar || l.properties?.title || (l.notes && !l.notes.startsWith('مستورد') ? l.notes : '') || '—',
    budget: l.budget || '—', stage: l.stage || 'new',
    source: l.source || 'direct',
    date: timeAgo(l.created_at),
    created_at: l.created_at,
    notes: l.notes || '',
    pid: l.property_id || null, img: (l.properties?.images || [])[0] || '',
  }));
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  S.kpi = { ...S.kpi, leads: S.LEADS.length, leadsNew: '+' + S.LEADS.filter((l: any) => l.created_at && new Date(l.created_at) >= monthStart).length };
  rebuildKanbanData();
  bump();
}

// IDs of leads manually added to pipeline (persisted in localStorage)
export const pipelineManualIds: Set<string> = new Set(JSON.parse(localStorage.getItem('pipelineManualIds') || '[]'));
export function savePipelineIds() { localStorage.setItem('pipelineManualIds', JSON.stringify([...pipelineManualIds])); }
export function rebuildKanbanData() {
  const k: any = { new: [], qualified: [], viewing: [], offer: [], closed: [] };
  S.LEADS.forEach((l: any) => {
    // Only chatbot leads auto-appear; others only if manually added
    if (l.source !== 'chatbot' && !pipelineManualIds.has(String(l.id))) return;
    const stage = k[l.stage] ? l.stage : 'new';
    k[stage].push({ id: l.id, name: l.name, prop: l.property, budget: l.budget, time: l.date, manual: l.source !== 'chatbot' });
  });
  S.kanbanData = k;
}

export async function loadAppointments() {
  const { data } = await sb.from('appointments').select('*').order('date');
  const ev: Record<string, any[]> = {};
  (data || []).forEach((a: any) => {
    const d = new Date(a.date);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    if (!ev[key]) ev[key] = [];
    const label = `${a.time ? a.time + ' · ' : ''}${a.customer_name || ''}${a.property_name ? ' · ' + a.property_name : ''}`;
    ev[key].push({ id: a.id, label });
  });
  S.CAL_EVENTS = ev;
  bump();
}

export async function loadMessages() {
  const { data } = await sb.from('messages').select('*').order('created_at', { ascending: true });
  const map: Record<string, any> = {};
  (data || []).forEach((m: any) => {
    if (!m.conversation_id) return; // legacy rows (lead_id/content) are not chat conversations
    const body = m.body ?? m.content ?? '';
    const sName = m.sender_name || 'زائر الموقع';
    if (!map[m.conversation_id]) { const gen = /^(زائر الموقع|الإدارة|مساعد جودة)/.test(sName) ? 'زائر #' + String(m.conversation_id).slice(0, 4) : sName; map[m.conversation_id] = { id: m.conversation_id, name: gen, initials: gen.slice(0, 2), preview: '', time: '', unread: 0, messages: [], firstAt: m.created_at, lastAt: m.created_at }; }
    if (m.sender_type === 'visitor' && !/^(زائر الموقع|الإدارة|مساعد جودة)/.test(sName)) { map[m.conversation_id].name = sName; map[m.conversation_id].initials = sName.slice(0, 2); }
    const t = new Date(m.created_at).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
    map[m.conversation_id].messages.push({ text: body, dir: (m.sender_type === 'admin' || m.sender_type === 'ai') ? 'out' : 'in', ai: m.sender_type === 'ai', time: t });
    map[m.conversation_id].preview = String(body).slice(0, 40);
    map[m.conversation_id].lastAt = m.created_at;
    map[m.conversation_id].time = timeAgo(m.created_at);
    if (!m.read && m.sender_type !== 'admin' && m.sender_type !== 'ai') map[m.conversation_id].unread++;
  });
  S.MSGS = Object.values(map);
  S.MSGS.forEach((conv: any) => {
    const lead = S.LEADS.find((l: any) => l.name === conv.name);
    if (lead) conv.phone = lead.phone;
  });
  if (S.MSGS.length && !S.activeConvId) S.activeConvId = S.MSGS[0].id;
  bump();
}

export async function loadNotifications() {
  try {
    const { data: leads } = await sb.from('leads')
      .select('id,name,created_at,source,stage')
      .neq('source', 'portal')
      .order('created_at', { ascending: false })
      .limit(10);
    S.notifs = (leads || []).map((l: any) => ({
      icon: l.source === 'chatbot' ? 'message-square' : 'user',
      color: l.stage === 'new' ? 'var(--brand-teal-700)' : 'var(--fg-muted)',
      title: `عميل جديد: ${l.name || '—'}`,
      desc: SOURCE_LABELS[l.source] || l.source || 'الموقع',
      time: timeAgo(l.created_at),
    }));
    S.notifDot = (leads || []).filter((l: any) => l.stage === 'new').length > 0;
    bump();
  } catch (e) { /* same as original: ignore */ }
}

export async function loadAnalytics() {
  const { count } = await sb.from('analytics').select('*', { count: 'exact', head: true }).eq('page', 'website');
  if (count !== null) S.kpi = { ...S.kpi, analytics: count.toLocaleString('ar-SA') };
  const since = new Date(); since.setFullYear(since.getFullYear() - 1); since.setDate(1); since.setHours(0, 0, 0, 0);
  const { data: rows } = await sb.from('analytics')
    .select('created_at, event')
    .eq('page', 'website')
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: true });
  S.ANALYTICS_ROWS = rows || [];
  const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
  const monthCount = S.ANALYTICS_ROWS.filter((r: any) => new Date(r.created_at) >= start).length;
  S.kpi = { ...S.kpi, visits: monthCount.toLocaleString('ar-SA'), wa: S.ANALYTICS_ROWS.filter((r: any) => r.event === 'click_whatsapp').length };
  S.analyticsLoaded++;
  bump();
  updateMonthlyChart();
}

export async function loadMgmt() {
  try {
    const q = (t: string) => sb.from(t).select('*');
    const [o, p, c, pay, e, mt] = await Promise.all([q('owners').order('name'), q('managed_properties').order('name'), q('contracts').order('end_date'), q('payments').order('due_date'), q('expenses').order('expense_date', { ascending: false }), q('maintenance_requests').order('created_at', { ascending: false })]);
    const err = o.error || p.error || c.error || pay.error || e.error || mt.error;
    if (err) throw err;
    S.OWNERS = o.data || []; S.MPROPS = p.data || []; S.CONTRACTS = c.data || []; S.PAYMENTS = pay.data || []; S.EXPENSES = e.data || []; S.MAINTS = mt.data || [];
    S.MG_READY = true;
  } catch (err) {
    console.warn('loadMgmt', err);
    if (S.page === 'mgmt') showToast('تعذّر تحميل بيانات الإدارة', 'error');
    return;
  }
  bump();
}

export async function loadMonthlyTarget() {
  const { data, error } = await sb.from('site_settings').select('value').eq('key', 'monthly_close_target').maybeSingle();
  if (error) return;
  S.JD_TARGET = Math.max(0, parseInt((data as any)?.value, 10) || 0);
  const el = document.getElementById('set-target') as HTMLInputElement | null;
  if (el && document.activeElement !== el) el.value = String(S.JD_TARGET || '');
  bump();
}

export async function updateLeadStage(id: any, stage: string) {
  await sb.from('leads').update({ stage }).eq('id', id);
}

export async function trackEvent(page: string, event: string, extra: Record<string, any> = {}) {
  await sb.from('analytics').insert([{ page, event, ...extra }]);
}

let realtimeStarted = false;
export async function loadAllData() {
  sb.from('site_settings').select('value').eq('key', 'dashboard_logo_url').single().then(({ data }: any) => {
    if (data?.value) { S.logoUrl = data.value; S.logoBroken = false; bump(); }
  });
  loadMonthlyTarget();
  loadMgmt();
  await Promise.all([
    loadProjects(),
    loadProperties(),
    loadLeads(),
    loadAppointments(),
    loadMessages(),
    loadNotifications(),
    loadActivityLog(),
  ]);
  S.dataReady = true;
  bump();
  renderFunnel();
  loadAnalytics();
  setTimeout(hideSplash, 400);
  if (realtimeStarted) return;
  realtimeStarted = true;
  sb.channel('leads-realtime')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'leads' }, async (payload: any) => {
      await loadLeads();
      loadNotifications();
      showToast(`عميل جديد: ${payload.new?.name || ''}`, 'info');
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload: any) => {
      const m = payload.new || {};
      await loadMessages();
      if (m.sender_type === 'visitor') showToast('رسالة جديدة من الموقع', 'info');
    })
    .subscribe((status: string) => { S.rtOnline = status === 'SUBSCRIBED'; bump(); });
}

export function hideSplash() {
  if (S.splashGone || S.splashFading) return;
  S.splashFading = true; bump();
  setTimeout(() => { S.splashGone = true; bump(); }, 520);
}
