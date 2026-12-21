import { useEffect, useRef, useState } from 'react';
import { S, sb, bump, useStore, showToast, navTo, onNav, pageClass, openAddProperty } from './lib/store';
import { loadAllData, loadNotifications, hideSplash, trackEvent, loadCustomers, loadMgmt, loadMonthlyTarget } from './lib/data';
import { Icon } from './ui/Icon';
import { Overview } from './pages/Overview';
import { Properties } from './pages/Properties';
import { Customers } from './pages/Customers';
import { PropertyModal } from './modals/PropertyModal';
import { Mgmt, MgmtModals } from './pages/Mgmt';
import { Pipeline, Leads, Calendar, SalesModals } from './pages/Sales';
import { Messages } from './pages/Messages';
import { Reports } from './pages/Reports';
import { onReportsOpen } from './lib/reports';
import { Settings } from './pages/Settings';
import { SiteEditorPages, SiteEditorModals } from './pages/SiteEditor';
import { loadActivityLog, loadLogoSetting } from './lib/settings';
import { computeReminders, isRead, unreadCount, markAllRead } from './lib/reminders';

onNav(page => { if (page === 'customers') loadCustomers(); if (page === 'mgmt') loadMgmt(); if (page === 'reports') onReportsOpen(); if (page === 'settings') { loadActivityLog(); loadLogoSetting(); loadMonthlyTarget(); } if (page === 'site-editor') (window as any).loadSiteEditor(); });

// ── auth (same flow as the original DOMContentLoaded handler) ──
function showApp(user: any) {
  S.user = user; S.screen = 'app'; bump();
  loadAllData();
}
function showLogin() {
  S.screen = 'login'; bump();
  hideSplash();
}
let authStarted = false;
function startAuth() {
  if (authStarted) return; authStarted = true;
  sb.auth.getSession().then(({ data: { session } }) => { if (session) showApp(session.user); else showLogin(); });
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session) showApp(session.user);
    if (event === 'SIGNED_OUT') showLogin();
  });
  // Auto-logout after 30 min inactivity
  const TIMEOUT_MS = 30 * 60 * 1000;
  let timer: any;
  const resetTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return;
      showToast('تم تسجيل خروجك تلقائياً بسبب عدم النشاط', 'info');
      await sb.auth.signOut();
    }, TIMEOUT_MS);
  };
  ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'].forEach(evt => document.addEventListener(evt, resetTimer, { passive: true }));
  resetTimer();
}
async function doLogout() {
  await sb.auth.signOut();
  showToast('تم تسجيل الخروج بنجاح', 'info');
}

function Splash() {
  useStore();
  const [imgOk, setImgOk] = useState(true);
  return (
    <div id="splash" className={S.splashFading ? 'fade-out' : undefined} style={S.splashGone ? { display: 'none' } : undefined}>
      <img src="../assets/logo-jawdah-full.png" alt="جودة العقارية" style={imgOk ? undefined : { display: 'none' }} onError={() => setImgOk(false)} />
      <div className="splash-spinner"></div>
    </div>
  );
}

function Login() {
  useStore();
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  async function doLogin() {
    const e = email.trim();
    if (!e || !pass) { setErr('يرجى إدخال البريد وكلمة المرور'); return; }
    setBusy(true);
    const { error } = await sb.auth.signInWithPassword({ email: e, password: pass });
    setBusy(false);
    if (error) { setErr('البريد الإلكتروني أو كلمة المرور غير صحيحة'); return; }
    setErr(null);
    showToast('مرحباً بك في جودة العقارية ✓', 'success');
    trackEvent('dashboard', 'login');
  }
  return (
    <div id="login-screen" style={{ display: S.screen === 'login' ? 'flex' : 'none' }}>
      <div className="login-box">
        <img src="../assets/logo-jawdah-full.png" alt="Jawdah" style={imgOk ? undefined : { display: 'none' }} onError={() => setImgOk(false)} />
        <h2>لوحة التحكم</h2>
        <p>مخصصة للإدارة فقط · Admin access only</p>
        <div className={'login-error' + (err ? ' show' : '')} id="login-error">{err || ''}</div>
        <div className="form-group" style={{ textAlign: 'right' }}>
          <label className="form-label">البريد الإلكتروني</label>
          <input className="form-input" type="email" id="login-email" placeholder="البريد الإلكتروني" value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div className="form-group" style={{ textAlign: 'right' }}>
          <label className="form-label">كلمة المرور</label>
          <div className="pw-wrap">
            <input className="form-input" type={showPw ? 'text' : 'password'} id="login-password" placeholder="••••••••" value={pass} onChange={e => setPass(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') doLogin(); }} />
            <button type="button" className="pw-toggle" onClick={() => setShowPw(v => !v)} title="إظهار/إخفاء">
              <Icon name={showPw ? 'eye-off' : 'eye'} width={16} height={16} id="pw-eye" />
            </button>
          </div>
        </div>
        <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={doLogin} id="login-btn" disabled={busy}>
          {busy
            ? <><svg style={{ animation: 'spin .7s linear infinite', width: 16, height: 16 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" /></svg> جاري الدخول...</>
            : <><Icon name="log-in" width={16} height={16} /> دخول</>}
        </button>
        <p style={{ fontSize: 12, color: 'rgba(255,255,255,.45)', marginTop: 20 }}>جودة العقارية · نظام إدارة داخلي</p>
      </div>
    </div>
  );
}

function NavBtn({ page, className, children, role, style }: { page: string; className: string; children: any; role?: string; style?: any }) {
  return <button type="button" className={className + (S.page === page ? ' active' : '')} role={role} onClick={() => navTo(page)} data-page={page} style={style}>{children}</button>;
}

function Badge({ id, n, tag = 'span' }: { id: string; n: number; tag?: 'span' | 'b' }) {
  const T = tag as any;
  return <T className="jn-count" id={id} style={n > 0 ? undefined : { display: 'none' }}>{n > 0 ? n : ''}</T>;
}

function GlobalSearch() {
  useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLLabelElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', h);
    return () => document.removeEventListener('click', h);
  }, []);
  const ql = q.trim().toLowerCase();
  const results: any[] = [];
  if (ql.length >= 2) {
    S.PROPERTIES.filter((p: any) => p.title.toLowerCase().includes(ql) || p.location.toLowerCase().includes(ql))
      .slice(0, 4).forEach((p: any) => results.push({ icon: 'home', label: p.title, sub: p.location, action: () => navTo('properties') }));
    S.LEADS.filter((l: any) => l.name.toLowerCase().includes(ql) || l.phone.includes(ql))
      .slice(0, 4).forEach((l: any) => results.push({ icon: 'user', label: l.name, sub: l.phone, action: () => navTo('leads') }));
    S.PROJECTS.filter((p: any) => p.title.toLowerCase().includes(ql))
      .slice(0, 3).forEach((p: any) => results.push({ icon: 'layers', label: p.title, sub: p.cat, action: () => navTo('website') }));
  }
  const show = open && ql.length >= 2;
  return (
    <label className="jn-search search-bar" ref={wrap} style={S.dataReady ? { position: 'relative' } : undefined}>
      <Icon name="search" width={17} height={17} />
      <span className="sr-only">بحث سريع</span>
      <input placeholder="بحث سريع (عميل، عقار)" id="global-search" type="search" autoComplete="off" value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} />
      {S.dataReady && (
        <div id="gs-dropdown" style={{ position: 'absolute', top: 'calc(100% + 4px)', right: 0, left: 0, background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--shadow-lg)', zIndex: 999, maxHeight: 320, overflowY: 'auto', display: show ? 'block' : 'none' }}>
          {show && !results.length && (
            <div style={{ padding: 16, textAlign: 'center', color: 'var(--fg-muted)', fontSize: 13, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ opacity: .4 }}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>لا توجد نتائج لـ «{ql}»</div>
          )}
          {show && results.map((r, i) => (
            <SearchRow key={i} r={r} onPick={() => { setOpen(false); r.action(); }} />
          ))}
        </div>
      )}
    </label>
  );
}
function SearchRow({ r, onPick }: any) {
  const [hover, setHover] = useState(false);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border)', background: hover ? 'var(--bg-subtle)' : undefined }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onClick={e => { e.preventDefault(); onPick(); }}>
      <Icon name={r.icon} width={14} height={14} style={{ color: 'var(--fg-muted)', flexShrink: 0 }} />
      <div>
        <div style={{ fontSize: 13, fontWeight: 500 }}>{r.label}</div>
        {r.sub ? <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{r.sub}</div> : null}
      </div>
    </div>
  );
}

function Header() {
  useStore();
  const moreRef = useRef<HTMLDetailsElement>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  useEffect(() => {
    onNav(() => moreRef.current?.removeAttribute('open'));
    const click = (e: MouseEvent) => {
      const t = e.target as Element;
      if (!t.closest('.admin-card')) setAdminOpen(false);
      const more = moreRef.current;
      if (more?.open && !t.closest('#jn-more')) more.removeAttribute('open');
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { const more = moreRef.current; if (more?.open) { more.removeAttribute('open'); more.querySelector('summary')?.focus(); } }
    };
    document.addEventListener('click', click);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('click', click); document.removeEventListener('keydown', key); };
  }, []);
  useEffect(() => { setLogoBroken(false); }, [S.logoUrl]);
  const newLeads = S.LEADS.filter((l: any) => l.stage === 'new').length;
  const unread = S.MSGS.reduce((s: number, m: any) => s + (m.unread || 0), 0);
  const email = S.user?.email;
  const name = email?.split('@')[0] || 'Admin';
  return (
    <header className="jn-head">
      <a className="jn-brand" href="#" onClick={e => { e.preventDefault(); navTo('overview'); }} aria-label="جودة العقارية — الرئيسية">
        <img id="dashboard-logo-img" src={S.logoUrl || '../assets/v2/logo.webp'} alt="جودة العقارية" style={logoBroken ? { display: 'none' } : undefined} onError={() => setLogoBroken(true)} />
        <strong className="jn-brand-txt" style={{ display: logoBroken ? 'inline' : 'none' }}>جودة العقارية</strong>
      </a>

      <nav className="jn-nav" aria-label="أقسام اللوحة">
        <NavBtn page="overview" className="nav-item jn-pill jn-main">الرئيسية</NavBtn>
        <NavBtn page="properties" className="nav-item jn-pill jn-main">العقارات</NavBtn>
        <NavBtn page="calendar" className="nav-item jn-pill jn-main">المواعيد</NavBtn>
        <NavBtn page="messages" className="nav-item jn-pill jn-main">الرسائل <Badge id="badge-msgs" n={unread} /></NavBtn>
        <details className="jn-more" id="jn-more" ref={moreRef}>
          <summary className="jn-pill">المزيد <Icon name="chevron-down" width={14} height={14} /></summary>
          <div className="jn-menu" role="menu">
            <NavBtn page="mgmt" className="nav-item" role="menuitem"><Icon name="building-2" width={16} height={16} /> الملّاك والإيجارات</NavBtn>
            <NavBtn page="leads" className="nav-item" role="menuitem"><Icon name="users" width={16} height={16} /> العملاء <Badge id="badge-leads" n={newLeads} /></NavBtn>
            <NavBtn page="customers" className="nav-item" role="menuitem"><Icon name="user-check" width={16} height={16} /> عملاء موقع العقارات <span className="jn-count" id="badge-customers" style={S.custWeek ? undefined : { display: 'none' }}>{S.custLoaded ? S.custWeek : ''}</span></NavBtn>
            <NavBtn page="pipeline" className="nav-item" role="menuitem"><Icon name="kanban" width={16} height={16} /> مراحل الصفقات</NavBtn>
            <NavBtn page="reports" className="nav-item" role="menuitem"><Icon name="bar-chart-3" width={16} height={16} /> التقارير</NavBtn>
            <NavBtn page="site-editor" className="nav-item" role="menuitem"><Icon name="layout-panel-left" width={16} height={16} /> موقع الشركة</NavBtn>
            <NavBtn page="website" className="nav-item" role="menuitem" style={{ display: 'none' }}><Icon name="globe" width={16} height={16} /> موقع الشركة</NavBtn>
            <NavBtn page="settings" className="nav-item" role="menuitem"><Icon name="settings" width={16} height={16} /> الإعدادات</NavBtn>
          </div>
        </details>
      </nav>

      <div className="jn-tools">
        <div className={'rt-indicator' + (S.rtOnline ? '' : ' offline')} id="rt-indicator" title="حالة الاتصال بقاعدة البيانات">
          <span className="rt-dot"></span>
          <span id="rt-label">{S.rtOnline ? 'متصل' : 'غير متصل'}</span>
        </div>
        <GlobalSearch />
        <button type="button" className="jn-ico" title="الإشعارات" aria-label="الإشعارات" onClick={() => { S.notifOpen = !S.notifOpen; bump(); if (S.notifOpen) loadNotifications(); }}>
          <Icon name="bell" width={19} height={19} />
          <span className="notif-dot" style={S.notifDot || unreadCount(computeReminders()) ? undefined : { display: 'none' }}></span>
        </button>
        <div className="admin-card">
          <button type="button" className="admin-card-btn jn-avatar-btn" onClick={() => setAdminOpen(v => !v)} aria-label="الحساب" title={email || undefined}>
            <div className="avatar" id="admin-avatar-display">{S.user ? name.substring(0, 2).toUpperCase() : 'ج'}</div>
            <span className="jn-admin-txt"><span className="admin-card-name" id="admin-name-display">{email ?? '—'}</span><span className="admin-card-role">مدير النظام</span></span>
          </button>
          <div className={'admin-dropdown' + (adminOpen ? ' open' : '')} id="admin-dropdown">
            <button onClick={() => { navTo('settings'); setAdminOpen(v => !v); }}>
              <Icon name="settings" width={14} height={14} /> الإعدادات
            </button>
            <hr />
            <button className="danger" onClick={doLogout}>
              <Icon name="log-out" width={14} height={14} /> تسجيل الخروج
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

function TabBar() {
  useStore();
  const unread = S.MSGS.reduce((s: number, m: any) => s + (m.unread || 0), 0);
  return (
    <nav className="jn-tabbar" aria-label="التنقل السريع">
      <NavBtn page="overview" className="nav-item"><Icon name="layout-dashboard" width={20} height={20} /><span>الرئيسية</span></NavBtn>
      <NavBtn page="properties" className="nav-item"><Icon name="home" width={20} height={20} /><span>العقارات</span></NavBtn>
      <button type="button" className="jn-fab" onClick={() => { navTo('properties'); setTimeout(() => openAddProperty(), 150); }} aria-label="أضف عقار"><Icon name="plus" width={24} height={24} /></button>
      <NavBtn page="calendar" className="nav-item"><Icon name="calendar" width={20} height={20} /><span>المواعيد</span></NavBtn>
      <NavBtn page="messages" className="nav-item"><Icon name="message-square" width={20} height={20} /><span>الرسائل</span><Badge id="badge-msgs-m" n={unread} tag="b" /></NavBtn>
    </nav>
  );
}



function NotifPanel() {
  useStore();
  const reminders = computeReminders();
  const unread = unreadCount(reminders);
  const close = () => { S.notifOpen = false; bump(); };
  const go = (page: string) => { close(); navTo(page); };
  return (
    <div className={'overlay' + (S.notifOpen ? ' open' : '')} id="notif-panel" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div style={{ position: 'fixed', top: 72, left: 24, width: 340, maxHeight: 'calc(100vh - 96px)', overflowY: 'auto', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 16, padding: 20, zIndex: 51, boxShadow: 'var(--shadow-xl)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>الإشعارات</span>
          <button className="btn btn-ghost btn-sm" onClick={() => { markAllRead(reminders); S.notifDot = false; close(); }}>تمييز كمقروء</button>
        </div>
        {reminders.length ? (
          <div id="reminders-list" style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--fg-muted)', marginBottom: 6 }}>تذكيرات{unread ? ` · ${unread} جديدة` : ''}</div>
            {reminders.slice(0, 12).map(r => (
              <div className="activity-item" key={r.id} onClick={() => go(r.page)} style={{ cursor: 'pointer', opacity: isRead(r.id) ? 0.55 : 1 }}>
                <div className="activity-icon"><Icon name={r.icon} width={14} height={14} style={{ color: r.level === 'late' ? 'var(--danger-500)' : 'var(--brand-teal-700)' }} /></div>
                <div className="activity-content">
                  <div className="activity-title">{r.title}</div>
                  <div className="activity-desc">{r.desc}</div>
                </div>
                <div className="activity-time">{r.tag}</div>
              </div>
            ))}
            {reminders.length > 12 ? <div style={{ fontSize: 12, color: 'var(--fg-muted)', padding: '6px 0' }}>و{reminders.length - 12} تذكير آخر</div> : null}
          </div>
        ) : null}
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--fg-muted)', marginBottom: 6 }}>آخر العملاء</div>
        <div id="notif-list" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {S.notifs === null
            ? <div style={{ textAlign: 'center', padding: 24, color: 'var(--fg-muted)', fontSize: 13 }}>جارٍ التحميل...</div>
            : !S.notifs.length
              ? <div style={{ textAlign: 'center', padding: 24, color: 'var(--fg-muted)', fontSize: 13 }}>لا توجد تنبيهات</div>
              : S.notifs.map((n: any, i: number) => (
                <div className="activity-item" key={i}>
                  <div className="activity-icon"><Icon name={n.icon} width={14} height={14} style={{ color: n.color }} /></div>
                  <div className="activity-content">
                    <div className="activity-title">{n.title}</div>
                    <div className="activity-desc">{n.desc}</div>
                  </div>
                  <div className="activity-time">{n.time}</div>
                </div>
              ))}
        </div>
      </div>
    </div>
  );
}

const TOAST_ICONS: Record<string, string> = { success: 'check-circle', error: 'alert-circle', info: 'info' };
function Toasts() {
  useStore();
  return (
    <div id="toast-container">
      {S.toasts.map((t: any) => <div key={t.id} className={`toast ${t.type}`}><Icon name={TOAST_ICONS[t.type] || 'info'} width={16} height={16} />{t.msg}</div>)}
    </div>
  );
}

export default function App() {
  useStore();
  useEffect(() => { startAuth(); }, []);
  return (
    <>
      <Splash />
      <Login />
      <div id="app" style={{ display: S.screen === 'app' ? 'flex' : 'none' }}>
        <div className="main">
          <Header />
          <TabBar />
          <Overview />
          <SiteEditorPages part="website" />
          <Properties />
          <Customers />
          <Mgmt />
          <Pipeline />
          <Leads />
          <Calendar />
          <Messages />
          <Reports />
          <Settings doLogout={doLogout} />
          <SiteEditorPages part="editor" />
        </div>
      </div>
      <PropertyModal />
      <SalesModals />
      <MgmtModals />
      <SiteEditorModals />
      <NotifPanel />
      <Toasts />
    </>
  );
}
