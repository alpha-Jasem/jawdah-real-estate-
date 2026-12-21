// Global store — mirrors the global variables of the original dashboard
// (PROPERTIES, LEADS, MSGS …) so the ported logic stays line-for-line comparable.
import { useSyncExternalStore } from 'react';
import { createClient } from '@supabase/supabase-js';

export const JAWDAH_CONFIG = {
  supabase: {
    url: 'https://checwxcpfwbvjfvbujaw.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNoZWN3eGNwZndidmpmdmJ1amF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc2Mjc0NDQsImV4cCI6MjA5MzIwMzQ0NH0.52n-Mg8_JxoWdDompJ2c9q2-LkRuc7bX0IB7XblGdgw',
  },
  admin: { email: 'admin@jawdah.sa' },
};

export const sb = createClient(JAWDAH_CONFIG.supabase.url, JAWDAH_CONFIG.supabase.anonKey);

export type Toast = { id: number; msg: string; type: string };

export const S: any = {
  // auth / shell
  screen: 'splash' as 'splash' | 'login' | 'app',
  splashGone: false,
  splashFading: false,
  user: null as any,
  page: 'overview',
  pageVisible: true,
  rtOnline: true,
  logoUrl: null as string | null,
  toasts: [] as Toast[],
  notifOpen: false,
  notifs: null as any[] | null,
  notifDot: true,
  dataReady: false,
  // data
  PROJECTS: [] as any[],
  PROPERTIES: [] as any[],
  LEADS: [] as any[],
  ALERTS: [] as any[],
  MSGS: [] as any[],
  activeConvId: null as any,
  ANALYTICS_ROWS: [] as any[],
  analyticsLoaded: 0,
  JD_TARGET: 0,
  OWNERS: [] as any[], MPROPS: [] as any[], CONTRACTS: [] as any[], PAYMENTS: [] as any[], EXPENSES: [] as any[], MAINTS: [] as any[],
  MG_READY: false,
  // KPI values (undefined = keep placeholder)
  kpi: {} as Record<string, any>,
  modals: {} as Record<string, boolean>,
  propEdit: { seq: 0, id: null, p: {} } as any,
  hideAfter: '0',
  CUSTOMERS: [] as any[], CUST_LEADS: [] as any[], custLoaded: false, custError: false, custWeek: 0,
  alertsError: false,
  kanbanData: { new: [], qualified: [], viewing: [], offer: [], closed: [] } as Record<string, any[]>,
  CAL_EVENTS: {} as Record<string, any[]>,
  calYear: new Date().getFullYear(), calMonth: new Date().getMonth(),
  leadsPage: 1,
  leadEdit: { seq: 0, id: null as any },
};

const listeners = new Set<() => void>();
let version = 0;
export function bump() { version++; listeners.forEach(l => l()); }
export function useStore() {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => version);
}

// ── toast ──
let toastSeq = 0;
export function showToast(msg: string, type = 'info') {
  const t = { id: ++toastSeq, msg, type };
  S.toasts = [...S.toasts, t];
  bump();
  setTimeout(() => { S.toasts = S.toasts.filter((x: Toast) => x.id !== t.id); bump(); }, 3500);
}

// ── navigation ──
const navHooks: Array<(page: string) => void> = [];
export function onNav(fn: (page: string) => void) { navHooks.push(fn); }
export function navTo(page: string) {
  S.page = page;
  S.pageVisible = false;
  bump();
  requestAnimationFrame(() => requestAnimationFrame(() => { if (S.page === page) { S.pageVisible = true; bump(); } }));
  navHooks.forEach(fn => fn(page));
}

// ── modals (same .overlay.open mechanism as the original openModal/closeModal) ──
export function openModal(id: string) { S.modals = { ...S.modals, [id]: true }; bump(); }
export function closeModal(id: string) { S.modals = { ...S.modals, [id]: false }; bump(); }
export const isOpen = (id: string) => !!S.modals[id];

// ── property editor ──
let propSeq = 0;
export function openEditProperty(p: any) {
  if (!p) return;
  S.propEdit = { seq: ++propSeq, id: p.id, p };
  openModal('modal-property');
}
export function openAddProperty() {
  S.propEdit = { seq: ++propSeq, id: null, p: {} };
  openModal('modal-property');
}

export function pageClass(id: string) {
  return 'page' + (S.page === id ? ' active' + (S.pageVisible ? ' visible' : '') : '');
}
