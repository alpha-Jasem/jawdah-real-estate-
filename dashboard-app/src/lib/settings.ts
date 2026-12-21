// Settings page logic — ported from loadActivityLog(), loadLogoSetting(), setLogoSave/Upload/ApplyUrl(), saveMonthlyTarget().
// Imperative (the original writes innerHTML / input values by id).
import { S, sb, bump, showToast } from './store';
import { timeAgo } from './util';
import { iconSvg } from '../ui/Icon';

export async function loadActivityLog() {
  const { data } = await sb.from('analytics')
    .select('event,page,created_at').order('created_at', { ascending: false }).limit(10);
  const el = document.getElementById('activity-log');
  if (!el || !data) return;
  el.innerHTML = (data as any[]).map(a => `
    <div class="activity-item">
      <div class="activity-icon">${iconSvg('activity', 14, 'color:var(--brand-teal-700)')}</div>
      <div class="activity-content">
        <div class="activity-title">${a.event || 'نشاط'}</div>
        <div class="activity-desc">${a.page || ''}</div>
      </div>
      <div class="activity-time">${timeAgo(a.created_at)}</div>
    </div>`).join('') || '<div style="padding:16px;color:var(--fg-muted);font-size:13px">لا يوجد نشاط بعد</div>';
}

const logoImg = (url: string) => `<img src="${url}" style="max-width:100%;max-height:100%;object-fit:contain;padding:8px">`;

export async function loadLogoSetting() {
  const { data } = await sb.from('site_settings').select('value').eq('key', 'dashboard_logo_url').single();
  if (data?.value) {
    const wrap = document.getElementById('set-logo-wrap');
    if (wrap) wrap.innerHTML = logoImg(data.value);
    const urlEl = document.getElementById('set-logo-url') as HTMLInputElement | null;
    if (urlEl) urlEl.value = data.value;
  }
}

async function setLogoSave(url: string) {
  const { error } = await sb.from('site_settings').upsert({ key: 'dashboard_logo_url', value: url }, { onConflict: 'key' });
  if (error) { showToast('خطأ في الحفظ', 'error'); return; }
  const wrap = document.getElementById('set-logo-wrap');
  if (wrap) wrap.innerHTML = logoImg(url);
  const urlEl = document.getElementById('set-logo-url') as HTMLInputElement | null;
  if (urlEl) urlEl.value = url;
  S.logoUrl = url; S.logoBroken = false; bump();
  showToast('تم حفظ الشعار ✓', 'success');
}

export async function setLogoUpload(input: HTMLInputElement) {
  const file = input.files?.[0]; if (!file) return;
  showToast('جارٍ الرفع...', 'info');
  try {
    const ext = file.name.split('.').pop()!.toLowerCase();
    const path = `site/dashboard-logo-${Date.now()}.${ext}`;
    const { error: upErr } = await sb.storage.from('site-assets').upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) throw upErr;
    const { data: { publicUrl } } = sb.storage.from('site-assets').getPublicUrl(path);
    await setLogoSave(publicUrl);
  } catch (e: any) { showToast('خطأ في رفع الشعار: ' + (e.message || ''), 'error'); }
}

export async function setLogoApplyUrl() {
  const url = (document.getElementById('set-logo-url') as HTMLInputElement | null)?.value?.trim();
  if (!url) { showToast('أدخل رابط الشعار', 'error'); return; }
  await setLogoSave(url);
}

export async function saveMonthlyTarget() {
  const el = document.getElementById('set-target') as HTMLInputElement | null, btn = document.getElementById('set-target-btn') as HTMLButtonElement | null;
  const raw = String(el?.value ?? '').trim();
  const v = raw === '' ? 0 : Number(raw);
  if (!Number.isInteger(v) || v < 0 || v > 9999) { showToast('اكتب رقم صحيح بين 0 و 9999', 'error'); el?.focus(); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ…'; }
  const { error } = await sb.from('site_settings').upsert({ key: 'monthly_close_target', value: String(v) }, { onConflict: 'key' });
  if (btn) { btn.disabled = false; btn.textContent = 'حفظ الهدف'; }
  if (error) { showToast('خطأ في الحفظ: ' + error.message, 'error'); return; }
  S.JD_TARGET = v; bump();
  showToast(v ? `تم حفظ الهدف: ${v} عقار في الشهر ✓` : 'تم إلغاء الهدف ✓', 'success');
}

// Same write as saveMonthlyTarget(), but from a value (used by the inline dialog on the overview).
export async function saveTargetValue(raw: string): Promise<boolean> {
  const t = raw.trim();
  const v = t === '' ? 0 : Number(t);
  if (!Number.isInteger(v) || v < 0 || v > 9999) { showToast('اكتب رقم صحيح بين 0 و 9999', 'error'); return false; }
  const { error } = await sb.from('site_settings').upsert({ key: 'monthly_close_target', value: String(v) }, { onConflict: 'key' });
  if (error) { showToast('خطأ في الحفظ: ' + error.message, 'error'); return false; }
  S.JD_TARGET = v; bump();
  showToast(v ? `تم حفظ الهدف: ${v} عقار في الشهر ✓` : 'تم إلغاء الهدف ✓', 'success');
  return true;
}
