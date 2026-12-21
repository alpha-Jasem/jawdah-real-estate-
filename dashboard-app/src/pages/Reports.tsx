// «التقارير» — static shell of #page-reports (content is driven imperatively by lib/reports.ts, like the original).
import { showToast, pageClass, useStore } from '../lib/store';
import { Icon } from '../ui/Icon';

function exportReportPDF() {
  showToast('جاري تحضير PDF...', 'info');
  setTimeout(() => { window.print(); }, 300);
}

// the original CSS hides the button below 1024px through the selector button[onclick="exportReportPDF()"], so keep that attribute
(window as any).exportReportPDF = exportReportPDF;

export function Reports() {
  useStore();
  return (
    <div className={pageClass('reports')} id="page-reports" data-screen-label="08 Reports">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div className="eyebrow">التقارير</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, marginTop: 6 }}>تقارير الأداء</h1>
        </div>
        <button className="btn btn-secondary btn-sm" ref={el => el?.setAttribute('onclick', 'exportReportPDF()')}>
          <Icon name="file-text" width={14} height={14} /> تصدير PDF
        </button>
      </div>
      <div className="kpi-grid" style={{ marginBottom: 24 }}>
        <div className="kpi-card"><div className="kpi-label">إجمالي الزيارات</div><div className="kpi-value" id="rep-visits">—</div><div className="kpi-delta up"><Icon name="activity" width={12} height={12} /> إجمالي السجلات</div></div>
        <div className="kpi-card"><div className="kpi-label">إجمالي العملاء</div><div className="kpi-value" id="rep-leads">—</div><div className="kpi-delta up"><Icon name="users" width={12} height={12} /> إجمالي</div></div>
        <div className="kpi-card"><div className="kpi-label">ضغطات الواتساب</div><div className="kpi-value" id="rep-wa">—</div><div className="kpi-delta up" style={{ color: '#25D366' }}><Icon name="message-circle" width={12} height={12} /> من الموقع</div></div>
        <div className="kpi-card"><div className="kpi-label">مشاريع منشورة</div><div className="kpi-value" id="rep-projects">—</div><div className="kpi-delta up"><Icon name="folder" width={12} height={12} /> على الموقع</div></div>
      </div>
      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="panel">
          <div className="section-header"><span className="section-title">الزيارات الشهرية</span><span className="section-link" id="monthly-year-label"></span></div>
          <div className="chart-wrap" style={{ height: 240 }}><canvas id="monthlyChart"></canvas></div>
        </div>
        <div className="panel" style={{ position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: 0, zIndex: 10, backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', background: 'rgba(15,42,42,.4)', borderRadius: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, pointerEvents: 'all' }}>
            <div style={{ fontSize: 32 }}>💬</div>
            <div style={{ fontFamily: "'Tajawal',sans-serif", fontSize: 22, fontWeight: 800, color: '#fff' }}>قريباً</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,.6)' }}>إحصائيات الشات بوت قيد التطوير</div>
          </div>
          <div className="section-header"><span className="section-title">عملاء الشات بوت</span><span className="section-link" id="source-year-label"></span></div>
          <div className="chart-wrap" style={{ height: 240 }}><canvas id="sourceChart"></canvas></div>
        </div>
      </div>
      <div className="grid-2">
        <div className="panel">
          <div className="section-header"><span className="section-title">قمع التحويل</span><span className="section-link" id="funnel-year-label"></span></div>
          <div id="funnel-chart" style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}></div>
        </div>
        <div className="panel">
          <div className="section-header"><span className="section-title">أداء فئات المشاريع</span><span className="section-link" id="cat-year-label"></span></div>
          <div className="chart-wrap" style={{ height: 220 }}><canvas id="catChart"></canvas></div>
        </div>
      </div>
    </div>
  );
}
