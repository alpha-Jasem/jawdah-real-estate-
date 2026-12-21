// «الإعدادات» — ported from #page-settings.
import { pageClass, useStore } from '../lib/store';
import { Icon } from '../ui/Icon';
import { saveMonthlyTarget, setLogoUpload, setLogoApplyUrl } from '../lib/settings';

export function Settings({ doLogout }: { doLogout: () => void }) {
  useStore();
  return (
    <div className={pageClass('settings')} id="page-settings" data-screen-label="09 Settings">
      <div style={{ marginBottom: 24 }}>
        <div className="eyebrow">النظام</div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, marginTop: 6 }}>الإعدادات</h1>
      </div>
      <div style={{ maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 20 }}>

        <div className="panel" id="set-target-panel">
          <div className="section-title" style={{ marginBottom: 6 }}>هدف الشهر</div>
          <p style={{ fontSize: 13, color: 'var(--fg-muted)', marginBottom: 14 }}>كم عقار تبي تأجّره أو تبيعه كل شهر؟ يظهر في الرئيسية كشريط تقدم «أُجّرت أو بيعت هذا الشهر».</p>
          <form style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }} onSubmit={e => { e.preventDefault(); saveMonthlyTarget(); }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="form-label" style={{ fontSize: 13 }}>عدد العقارات في الشهر</span>
              <input type="number" id="set-target" className="form-input" min={0} max={9999} step={1} inputMode="numeric" placeholder="مثلاً 12" style={{ width: 160, fontVariantNumeric: 'tabular-nums' }} />
            </label>
            <button type="submit" className="btn btn-primary btn-sm" id="set-target-btn">حفظ الهدف</button>
          </form>
          <div style={{ fontSize: 12, color: 'var(--fg-muted)', marginTop: 10 }} id="set-target-hint">اتركه 0 لإخفاء الهدف وعرض نسبة الإغلاق بدلاً منه.</div>
        </div>

        <div className="panel">
          <div className="section-title" style={{ marginBottom: 16 }}>شعار الشركة</div>
          <div id="set-logo-wrap" onClick={() => document.getElementById('set-logo-file')?.click()}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand-teal-400)'; }} onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; }}
            style={{ width: 200, height: 80, border: '2px dashed var(--border)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', overflow: 'hidden', background: 'var(--bg-subtle)', marginBottom: 12, transition: 'border-color .2s' }}
            dangerouslySetInnerHTML={{ __html: '<span style="color:var(--fg-muted);font-size:12px">اضغط لرفع الشعار</span>' }} />
          <input type="file" id="set-logo-file" accept="image/*" style={{ display: 'none' }} onChange={e => setLogoUpload(e.currentTarget)} />
          <div style={{ display: 'flex', gap: 6, maxWidth: 400 }}>
            <input type="url" id="set-logo-url" className="form-input" style={{ fontSize: 12 }} placeholder="أو الصق رابط الشعار مباشرة..." />
            <button className="btn btn-secondary btn-sm" onClick={setLogoApplyUrl}>تطبيق</button>
          </div>
          <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 8 }}>PNG شفاف مُفضَّل · يظهر في رأس لوحة التحكم</div>
        </div>

        <div className="panel">
          <div className="section-title" style={{ marginBottom: 16 }}>سجل النشاط</div>
          <div id="activity-log" dangerouslySetInnerHTML={{ __html: '<div style="padding:16px;color:var(--fg-muted);font-size:13px">جارٍ التحميل...</div>' }} />
        </div>

        <div className="panel">
          <div className="section-title" style={{ marginBottom: 12, color: 'var(--danger-500)' }}>منطقة الخطر</div>
          <button className="btn btn-danger" onClick={doLogout}><Icon name="log-out" width={14} height={14} /> تسجيل الخروج</button>
        </div>
      </div>
    </div>
  );
}
