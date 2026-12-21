// «موقع الشركة» (محرر الموقع) + صفحة إدارة المشاريع + نافذة المشروع + تأكيد إخفاء القسم.
// The original markup and its JS are kept verbatim (src/legacy/*) — the editor is fully imperative (inline handlers).
import '../legacy/siteEditor.js';
import { pageClass, useStore } from '../lib/store';
import { website, siteEditor, modalProject, modalSection } from '../legacy/siteEditorHtml';

export function SiteEditorPages({ part }: { part: 'website' | 'editor' }) {
  useStore();
  return part === 'website'
    ? <div className={pageClass('website')} id="page-website" data-screen-label="02 Website Manager" dangerouslySetInnerHTML={{ __html: website }} />
    : <div className={pageClass('site-editor')} id="page-site-editor" data-screen-label="10 Site Editor" dangerouslySetInnerHTML={{ __html: siteEditor }} />;
}

export function SiteEditorModals() {
  return (
    <>
      <div className="overlay" id="modal-project" dangerouslySetInnerHTML={{ __html: modalProject }} />
      <div className="overlay" id="modal-section-confirm" dangerouslySetInnerHTML={{ __html: modalSection }} />
    </>
  );
}
