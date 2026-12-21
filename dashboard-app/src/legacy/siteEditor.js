// @ts-nocheck
// Site editor + projects ("website" page) — the original dashboard JS, kept verbatim and exposed on window
// because its markup uses inline handlers. Free variables are provided below.
import Sortable from 'sortablejs';
import { createIcons, icons } from 'lucide';
import { S, sb, showToast } from '../lib/store';
import { loadProjects } from '../lib/data';
const lucide = { createIcons: (o) => createIcons({ icons, ...(o || {}) }) };
function openModal(id) { document.getElementById(id).classList.add('open'); lucide.createIcons(); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
let _editingProjectId = null;
function openAddProject() {
  _editingProjectId = null;
  document.getElementById('modal-project-title').textContent = 'مشروع جديد';
  ['proj-title-ar','proj-title-en','proj-year','proj-client','proj-desc','proj-files'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  const cat = document.getElementById('proj-cat'); if (cat) cat.value = 'residential';
  const pub = document.getElementById('proj-published'); if (pub) pub.checked = true;
  openModal('modal-project');
}

function renderProjects(filter='all', cat='all') {
  const grid = document.getElementById('projects-grid');
  if (!grid) return;
  let data = S.PROJECTS;
  if (filter !== 'all') data = data.filter(p => p.status === filter);
  if (cat !== 'all') data = data.filter(p => p.cat === cat);
  grid.innerHTML = data.map(p => `
    <div class="project-card" data-id="${p.id}">
      <div class="project-card-img" style="${p.image_url?'':'background:linear-gradient(135deg,#1a4040,#0f2a2a)'}">
        ${p.image_url?`<img src="${p.image_url}" style="width:100%;height:100%;object-fit:cover;display:block" loading="lazy">`:''}
        <div style="position:absolute;top:10px;right:10px">
          <span class="badge ${p.status==='published'?'badge-green':'badge-amber'}">
            ${p.status==='published'?'منشور':'مسودة'}
          </span>
        </div>
      </div>
      <div class="project-card-body">
        <div class="project-card-title">${p.title_ar||p.title||'—'}</div>
        <div class="project-card-meta">
          <span>${getCatLabel(p.category||p.cat)}</span>
          ${p.year?`<span>${p.year}</span>`:''}
          ${(p.client_name||p.client)?`<span>${p.client_name||p.client}</span>`:''}
        </div>
      </div>
      <div class="project-card-actions">
        <button class="btn btn-ghost btn-sm" onclick="editProject('${p.id}')"><i data-lucide="edit-2" width="13" height="13"></i> تعديل</button>
        <label class="toggle" style="margin-right:auto" title="${p.status==='published'?'إخفاء':'نشر'}">
          <input type="checkbox" ${p.status==='published'?'checked':''} onchange="toggleProjectStatus('${p.id}',this.checked)">
          <span class="toggle-track"></span><span class="toggle-thumb"></span>
        </label>
        <button class="btn btn-ghost btn-sm" style="color:var(--danger-500)" onclick="deleteProject('${p.id}')"><i data-lucide="trash-2" width="13" height="13"></i></button>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
  initSortable();
}
function getCatLabel(c) { return {residential:'سكني',commercial:'تجاري',administrative:'إداري'}[c]||c; }
function filterProjects(f,btn) { document.querySelectorAll('.nav-item').length; renderProjects(f); }
function filterCat(c,btn) { renderProjects('all',c); }
function toggleProjectStatus(id, checked) {
  const p = S.PROJECTS.find(x=>x.id===id);
  if (p) { p.status = checked ? 'published' : 'draft'; }
  toggleProjectStatusDB(id, checked);
}
function editProject(id) {
  _editingProjectId = id;
  const p = S.PROJECTS.find(x=>x.id===id);
  if (!p) return;
  document.getElementById('modal-project-title').textContent='تعديل مشروع';
  document.getElementById('proj-title-ar').value=p.title_ar||p.title||'';
  document.getElementById('proj-title-en').value=p.title||'';
  document.getElementById('proj-year').value=p.year||'';
  document.getElementById('proj-client').value=p.client_name||p.client||'';
  const catEl = document.getElementById('proj-cat');
  if (catEl) catEl.value=p.category||'residential';
  const descEl = document.getElementById('proj-desc');
  if (descEl) descEl.value=p.description_ar||p.description||'';
  document.getElementById('proj-published').checked=p.status==='published';
  // Show existing image preview
  const mediaGrid = document.getElementById('proj-media-grid');
  if (mediaGrid) {
    mediaGrid.innerHTML = p.image_url
      ? `<div style="position:relative;display:inline-block">
           <img src="${p.image_url}" style="width:80px;height:60px;object-fit:cover;border-radius:6px;border:2px solid var(--brand-teal-700)">
           <div style="font-size:10px;color:var(--fg-muted);margin-top:4px;text-align:right">الصورة الحالية</div>
         </div>`
      : '';
  }
  const filesEl = document.getElementById('proj-files');
  if (filesEl) filesEl.value = '';
  openModal('modal-project');
}
async function saveProject() {
  const title_ar  = document.getElementById('proj-title-ar').value.trim();
  const title     = document.getElementById('proj-title-en').value.trim();
  const category  = document.getElementById('proj-cat').value;
  const year      = parseInt(document.getElementById('proj-year').value) || new Date().getFullYear();
  const client    = document.getElementById('proj-client').value.trim();
  const desc      = document.getElementById('proj-desc').value.trim();
  const published = document.getElementById('proj-published').checked;
  if (!title_ar) { showToast('أدخل اسم المشروع','error'); return; }

  // Upload images first
  const files = document.getElementById('proj-files').files;
  const existingProject = _editingProjectId ? S.PROJECTS.find(x => x.id === _editingProjectId) : null;
  let image_url = existingProject?.image_url || null;
  const gallery_urls = [];
  if (files.length > 0) {
    showToast('جاري رفع الصور...','info');
    for (const file of Array.from(files)) {
      const ext = file.name.split('.').pop();
      const path = `projects/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { data: up, error: upErr } = await sb.storage.from('project-media').upload(path, file);
      if (!upErr) {
        const url = sb.storage.from('project-media').getPublicUrl(path).data.publicUrl;
        if (!image_url) image_url = url;
        gallery_urls.push(url);
      }
    }
  }

  const payload = { title_ar, title, category, year, client_name: client,
    description_ar: desc, status: published ? 'published' : 'draft',
    image_url, gallery_urls };
  if (!_editingProjectId) payload.order_index = S.PROJECTS.length;

  const isEditing = !!_editingProjectId;
  let error;
  if (isEditing) {
    ({ error } = await sb.from('projects').update(payload).eq('id', _editingProjectId));
  } else {
    ({ error } = await sb.from('projects').insert([payload]));
  }
  if (error) { showToast('خطأ: ' + error.message, 'error'); return; }
  _editingProjectId = null;
  const filesEl = document.getElementById('proj-files');
  if (filesEl) filesEl.value = '';
  showToast(isEditing ? 'تم تحديث المشروع ✓' : 'تم حفظ المشروع بنجاح ✓','success');
  closeModal('modal-project');
  showPublishBar();
  await loadProjects();
}

async function toggleProjectStatusDB(id, published) {
  const status = published ? 'published' : 'draft';
  await sb.from('projects').update({ status }).eq('id', id);
  showToast(published ? 'تم نشر المشروع ✓' : 'تم إلغاء النشر', 'success');
  showPublishBar();
}

async function deleteProject(id) {
  if (!confirm('هل تريد حذف هذا المشروع؟')) return;
  const { error } = await sb.from('projects').delete().eq('id', id);
  if (error) { showToast('خطأ في الحذف','error'); return; }
  showToast('تم حذف المشروع ✓','success');
  showPublishBar();
  await loadProjects();
}


// ═══════════════════════════════════════════════════════
// PUBLISH BAR + SORTABLE
// ═══════════════════════════════════════════════════════
let _pendingOrder = null;
let _sortable = null;

function showPublishBar() {
  document.getElementById('publish-bar').classList.add('visible');
  lucide.createIcons();
}

async function publishChanges() {
  if (_pendingOrder) {
    const results = await Promise.all(
      _pendingOrder.map(u => sb.from('projects').update({ order_index: u.order_index }).eq('id', u.id))
    );
    const failed = results.find(r => r.error);
    if (failed) { showToast('خطأ في النشر: ' + failed.error.message, 'error'); return; }
    _pendingOrder = null;
  }
  document.getElementById('publish-bar').classList.remove('visible');
  showToast('تم النشر على الموقع ✓', 'success');
  await loadProjects();
}

async function undoChanges() {
  _pendingOrder = null;
  document.getElementById('publish-bar').classList.remove('visible');
  showToast('تم التراجع عن التغييرات', 'info');
  await loadProjects();
}

function initSortable() {
  const grid = document.getElementById('projects-grid');
  if (!grid || typeof Sortable === 'undefined') return;
  if (_sortable) _sortable.destroy();
  _sortable = new Sortable(grid, {
    animation: 150,
    ghostClass: 'sortable-ghost',
    filter: '.project-card-actions, button, input, label',
    preventOnFilter: true,
    delay: 80,
    delayOnTouchOnly: true,
    onEnd(evt) {
      if (evt.oldIndex === evt.newIndex) return;
      _pendingOrder = [...grid.querySelectorAll('.project-card')]
        .map((el, i) => ({ id: el.dataset.id, order_index: i }));
      showPublishBar();
    }
  });
}

let SE = {}; // current settings cache

// ── Site Editor — Projects section ──────────────────────
let _seProjFilter = 'all';
let _seSortable = null;
let _sePendingOrder = null;

function seRenderProjects(filter) {
  filter = filter || _seProjFilter;
  _seProjFilter = filter;
  const grid = document.getElementById('se-proj-grid');
  if (!grid) return;
  let data = S.PROJECTS;
  if (filter !== 'all') data = data.filter(p => p.status === filter);
  if (!data.length) {
    const emptyLabels = { all: 'لا توجد مشاريع بعد', published: 'لا توجد مشاريع منشورة', draft: 'لا توجد مسودات' };
    grid.innerHTML = `<div style="width:100%;text-align:center;padding:36px 16px;color:var(--fg-muted);display:flex;flex-direction:column;align-items:center;gap:10px">
      <i data-lucide="folder-open" width="42" height="42" style="opacity:.25"></i>
      <div style="font-size:13px;font-weight:500">${emptyLabels[filter] || 'لا توجد نتائج'}</div>
    </div>`;
    lucide.createIcons();
    return;
  }
  grid.innerHTML = data.map(p => `
    <div class="project-card" data-id="${p.id}" style="flex:0 0 calc(33% - 7px);max-width:calc(33% - 7px)">
      <div class="project-card-img" style="height:110px;position:relative">
        ${p.image_url ? `<img src="${p.image_url}" loading="lazy" style="width:100%;height:100%;object-fit:cover">` : ''}
        <div style="position:absolute;top:8px;right:8px">
          <span style="display:inline-block;font-size:12px;font-weight:700;padding:4px 10px;border-radius:8px;${p.status==='published'?'background:#dcfce7;color:#15803d;border:2px solid #16a34a':'background:#fff7ed;color:#c2410c;border:2px solid #ea580c'}">${p.status==='published'?'منشور':'مسودة'}</span>
        </div>
      </div>
      <div class="project-card-body" style="padding:10px 12px">
        <div class="project-card-title" style="font-size:13px">${p.title}</div>
        <div class="project-card-meta">${getCatLabel(p.category)} · ${p.year||''}</div>
      </div>
      <div class="project-card-actions" style="display:flex;gap:4px;padding:6px 10px;border-top:1px solid var(--border);justify-content:flex-end">
        <button class="btn btn-ghost btn-sm" onclick="openEditProject('${p.id}')"><i data-lucide="pencil" width="12" height="12"></i></button>
        <button class="btn btn-ghost btn-sm" style="color:var(--danger-500)" onclick="deleteProject('${p.id}')"><i data-lucide="trash-2" width="12" height="12"></i></button>
      </div>
    </div>`).join('');
  lucide.createIcons();
  seInitSortable();
}

function seFilterProjects(f, btn) {
  document.querySelectorAll('.seproj-filter-btn').forEach(b => b.classList.remove('seproj-active'));
  if (btn) btn.classList.add('seproj-active');
  seRenderProjects(f);
}

function seInitSortable() {
  const grid = document.getElementById('se-proj-grid');
  if (!grid || typeof Sortable === 'undefined') return;
  if (_seSortable) _seSortable.destroy();
  _seSortable = new Sortable(grid, {
    animation: 150, ghostClass: 'sortable-ghost',
    filter: '.project-card-actions, button', preventOnFilter: true,
    delay: 80, delayOnTouchOnly: true,
    onEnd() {
      _sePendingOrder = [...grid.querySelectorAll('.project-card')].map(el => el.dataset.id);
      document.getElementById('se-publish-bar').style.display = 'flex';
    }
  });
}

async function sePublishProjects() {
  if (!_sePendingOrder) return;
  for (let i = 0; i < _sePendingOrder.length; i++) {
    await sb.from('projects').update({ order_index: i }).eq('id', _sePendingOrder[i]);
  }
  _sePendingOrder = null;
  document.getElementById('se-publish-bar').style.display = 'none';
  showToast('تم نشر الترتيب ✓', 'success');
  seRefreshPreview();
}

async function seUndoProjects() {
  _sePendingOrder = null;
  document.getElementById('se-publish-bar').style.display = 'none';
  await loadProjects();
  seRenderProjects();
}

function openEditProject(id) {
  editProject(typeof id === 'string' ? (isNaN(id) ? id : Number(id)) : id);
}

let _sePendingToggleSection = null;

function _applySectionToggle(section, hide) {
  section.dataset.hiddenOnSite = hide ? 'true' : 'false';
  const icon = section.querySelector('.se-toggle-btn i[data-lucide]');
  if (icon) {
    icon.setAttribute('data-lucide', hide ? 'eye-off' : 'eye');
    lucide.createIcons({ nodes: [icon] });
  }
}

function seToggleSection(btn) {
  const section = btn.closest('.se-section');
  if (!section) return;
  const key = section.dataset.sectionKey;
  const isHidden = section.dataset.hiddenOnSite === 'true';

  if (key && !isHidden) {
    _sePendingToggleSection = section;
    document.getElementById('modal-section-confirm-btn').onclick = () => {
      closeModal('modal-section-confirm');
      _applySectionToggle(_sePendingToggleSection, true);
      seSave('section_' + _sePendingToggleSection.dataset.sectionKey + '_visible', 'false');
    };
    openModal('modal-section-confirm');
  } else {
    _applySectionToggle(section, false);
    if (key) seSave('section_' + key + '_visible', 'true');
  }
}

function seInitToggleButtons() {
  document.querySelectorAll('.se-body .se-section-head').forEach(head => {
    if (head.querySelector('.se-toggle-btn')) return;
    const section = head.closest('.se-section');
    if (section?.dataset.noToggle) return;
    const hidden = section?.dataset.hiddenOnSite === 'true';
    const btn = document.createElement('button');
    btn.className = 'se-toggle-btn';
    btn.title = 'إخفاء / إظهار في الموقع';
    btn.setAttribute('onclick', 'seToggleSection(this)');
    btn.innerHTML = `<i data-lucide="${hidden ? 'eye-off' : 'eye'}" width="14" height="14"></i>`;
    head.appendChild(btn);
  });
  lucide.createIcons();
}

function seShowEdit() {
  document.getElementById('se-panel')?.classList.remove('hidden');
  document.getElementById('se-preview-wrap')?.classList.remove('visible');
  document.getElementById('se-tab-edit')?.classList.add('active');
  document.getElementById('se-tab-preview')?.classList.remove('active');
}
function seShowPreview() {
  document.getElementById('se-panel')?.classList.add('hidden');
  document.getElementById('se-preview-wrap')?.classList.add('visible');
  document.getElementById('se-tab-preview')?.classList.add('active');
  document.getElementById('se-tab-edit')?.classList.remove('active');
}

async function loadSiteEditor() {
  try {
    const { data } = await sb.from('site_settings').select('key, value');
    if (!data) return;
    SE = {};
    data.forEach(r => SE[r.key] = r.value);

    // text fields — all editable keys
    [
      'company_name',
      'hero_title','hero_desc','hero_btn_text','hero_btn_url',
      'hero_stat1_num','hero_stat1_label','hero_stat2_num','hero_stat2_label','hero_stat3_num','hero_stat3_label',
      'about_text','about_text2',
      'services_desc',
      'interior_title','interior_desc',
      'license1_num','license2_num','license3_num',
      'stat1_num','stat1_label','stat2_num','stat2_label','stat3_num','stat3_label','stat4_num','stat4_label',
      'cta_title','cta_desc','cta_btn_text','cta_btn_url',
      'process_h2','process_desc',
      'process_step1_title','process_step1_desc',
      'process_step2_title','process_step2_desc',
      'process_step3_title','process_step3_desc',
      'process_step4_title','process_step4_desc',
      'process_step5_title','process_step5_desc',
      'process_cta_h3','process_cta_desc','process_cta_btn',
      'reviews_h2','reviews_count_text',
      'review1_name','review1_initial','review1_text',
      'review2_name','review2_initial','review2_text',
      'review3_name','review3_initial','review3_text',
      'review4_name','review4_initial','review4_text',
      'review5_name','review5_initial','review5_text',
      'review6_name','review6_initial','review6_text',
      'footer_desc',
      'partners_label',
      'phone','whatsapp','email','address',
      'social_twitter','social_instagram','social_tiktok','social_snapchat','social_linkedin','social_youtube',
    ].forEach(k => {
      const el = document.getElementById('se-' + k);
      if (el && SE[k] !== undefined) el.value = SE[k];
    });

    // ألوان عامة
    ['color_primary','color_secondary','color_bg','color_text'].forEach(k => {
      if (SE[k]) seColorSync(k, SE[k]);
    });
    // ألوان السيكشنات (نص + fill)
    [
      'clr_hero_title','clr_hero_title_fill',
      'clr_hero_desc','clr_hero_desc_fill',
      'clr_hero_btn_bg','clr_hero_btn_text',
      'clr_about_text','clr_about_text_fill',
      'clr_about_text2','clr_about_text2_fill',
      'clr_services_desc','clr_services_desc_fill',
      'clr_interior_title','clr_interior_title_fill',
      'clr_interior_desc','clr_interior_desc_fill',
      'clr_cta_title','clr_cta_title_fill',
      'clr_cta_desc','clr_cta_desc_fill',
      'clr_cta_btn_bg','clr_cta_btn_text',
    ].forEach(k => {
      const el = document.getElementById('se-' + k);
      if (el && SE[k]) el.value = SE[k];
    });
    seRenderPaletteChips();
    seUpdateColorPreview();
    seInitFillControls();

    // image previews
    const imgs = [
      { key: 'logo_url',        minW: 0    },
      { key: 'hero_bg_url',     minW: 1200 },
      { key: 'about_image_url', minW: 520  },
      { key: 'interior_bg_url', minW: 1200 },
    ];
    imgs.forEach(({ key, minW }) => {
      if (SE[key]) {
        const urlEl = document.getElementById('url-' + key);
        if (urlEl) urlEl.value = SE[key];
        seRenderImg('wrap-' + key, SE[key], minW);
      }
    });

    // partner logos — dynamic
    SE_PARTNER_COUNT = 0;
    for (let i = 1; i <= 30; i++) {
      if (SE[`partner_logo_${i}`]) SE_PARTNER_COUNT = i;
    }
    if (SE_PARTNER_COUNT === 0) SE_PARTNER_COUNT = 3;
    seRenderPartners();
    // render projects in site editor
    if (S.PROJECTS.length) seRenderProjects();
    else loadProjects().then(() => seRenderProjects());
    // تطبيق الحالة المحفوظة للسيكشنات
    document.querySelectorAll('.se-body .se-section[data-section-key]').forEach(sec => {
      if (SE['section_' + sec.dataset.sectionKey + '_visible'] === 'false') {
        sec.dataset.hiddenOnSite = 'true';
      }
    });
    seInitToggleButtons();
  } catch(e) { console.error('[SE] loadSiteEditor', e); }
}

// ── Partner logo dynamic system ────────────────────────
let SE_PARTNER_COUNT = 0;

function seRenderPartners() {
  const grid = document.getElementById('se-partners-grid');
  if (!grid) return;
  let html = '';
  for (let i = 1; i <= SE_PARTNER_COUNT; i++) {
    const k = `partner_logo_${i}`;
    const hasImg = SE[k];
    html += `
      <div style="position:relative">
        <div id="wrap-${k}" onclick="document.getElementById('file-${k}').click()"
          style="height:60px;border:1.5px dashed var(--border);border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;overflow:hidden;background:var(--bg-subtle);transition:border-color .15s"
          onmouseenter="this.style.borderColor='var(--brand-teal-400)'" onmouseleave="this.style.borderColor='var(--border)'">
          ${hasImg
            ? `<img src="${hasImg}" style="max-width:100%;max-height:100%;object-fit:contain;padding:4px">`
            : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity:.35"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`
          }
        </div>
        <input type="file" id="file-${k}" accept="image/*" style="display:none" onchange="seUpload('${k}',this)">
        <button onclick="seRemovePartner(${i})"
          style="position:absolute;top:-5px;left:-5px;width:17px;height:17px;border-radius:50%;background:var(--danger-500);color:#fff;border:none;cursor:pointer;font-size:11px;line-height:17px;text-align:center;padding:0;font-weight:700"
          title="حذف">×</button>
        <div style="font-size:9px;color:var(--fg-muted);text-align:center;margin-top:2px">${i}</div>
      </div>`;
  }
  grid.innerHTML = html;
}

function seAddPartner() {
  SE_PARTNER_COUNT++;
  seRenderPartners();
}

async function seRemovePartner(i) {
  if (!confirm(`حذف شريك ${i}؟`)) return;
  const k = `partner_logo_${i}`;
  await sb.from('site_settings').delete().eq('key', k);
  // shift remaining logos down
  for (let j = i; j < SE_PARTNER_COUNT; j++) {
    const curr = `partner_logo_${j}`;
    const next = `partner_logo_${j + 1}`;
    SE[curr] = SE[next];
    if (SE[curr]) {
      await sb.from('site_settings').upsert({ key: curr, value: SE[curr] }, { onConflict: 'key' });
    } else {
      await sb.from('site_settings').delete().eq('key', curr);
    }
  }
  delete SE[`partner_logo_${SE_PARTNER_COUNT}`];
  await sb.from('site_settings').delete().eq('key', `partner_logo_${SE_PARTNER_COUNT}`);
  SE_PARTNER_COUNT--;
  seRenderPartners();
  showToast('تم حذف الشريك ✓', 'success');
}

async function seSave(key, value) {
  if (value === undefined || value === null) return;
  const st = document.getElementById('se-status');
  if (st) { st.textContent = 'جارٍ الحفظ...'; st.className = 'se-save-bar saving'; }
  try {
    const { error } = await sb.from('site_settings').upsert({ key, value }, { onConflict: 'key' });
    if (error) throw error;
    SE[key] = value;
    if (st) { st.textContent = 'تم الحفظ ✓'; st.className = 'se-save-bar saved'; setTimeout(() => { st.textContent=''; st.className='se-save-bar'; }, 2000); }
  } catch(e) {
    if (st) { st.textContent = 'خطأ'; st.className = 'se-save-bar err'; }
    console.error('[SE] seSave', e);
  }
}

// ── نظام الألوان ───────────────────────────────────────
const SE_COLOR_DEFAULTS = {
  color_primary:   '#2A8A94',
  color_secondary: '#A88A4F',
  color_bg:        '#F7F8F9',
  color_text:      '#0F1214',
};

const SE_PALETTES = [
  { name: 'فيروزية',   primary: '#2A8A94', secondary: '#A88A4F', bg: '#F7F8F9', text: '#0F1214' },
  { name: 'زرقاء',    primary: '#1B5FA8', secondary: '#D4A853', bg: '#F5F8FF', text: '#0D1B3E' },
  { name: 'خضراء',    primary: '#2D7A4F', secondary: '#C4863A', bg: '#F4F9F5', text: '#0F2A1A' },
  { name: 'ذهبية',    primary: '#8B6914', secondary: '#2A8A94', bg: '#FBF6EC', text: '#2A1F08' },
  { name: 'بنفسجية',  primary: '#6B4FA8', secondary: '#3ECDC4', bg: '#F7F5FF', text: '#1A0F3E' },
  { name: 'داكنة',    primary: '#3ECDC4', secondary: '#E8B84B', bg: '#1A1E22', text: '#F1F3F5' },
];

function seRenderPaletteChips() {
  const el = document.getElementById('se-palette-chips');
  if (!el) return;
  el.innerHTML = SE_PALETTES.map((p, i) => `
    <button onclick="seApplyPalette(${i})" title="${p.name}"
      style="display:flex;flex-direction:column;align-items:center;gap:4px;background:none;border:2px solid var(--border);border-radius:10px;padding:6px 10px;cursor:pointer;transition:border-color .15s;min-width:64px"
      onmouseover="this.style.borderColor='${p.primary}'" onmouseout="this.style.borderColor='var(--border)'">
      <div style="display:flex;gap:3px">
        <div style="width:14px;height:14px;border-radius:50%;background:${p.primary}"></div>
        <div style="width:14px;height:14px;border-radius:50%;background:${p.secondary}"></div>
        <div style="width:14px;height:14px;border-radius:50%;background:${p.bg};border:1px solid #ccc"></div>
        <div style="width:14px;height:14px;border-radius:50%;background:${p.text}"></div>
      </div>
      <span style="font-size:10px;color:var(--fg-muted);font-weight:600">${p.name}</span>
    </button>`).join('');
}

function seApplyPalette(i) {
  const p = SE_PALETTES[i];
  if (!p) return;
  seColorSync('color_primary',   p.primary);
  seColorSync('color_secondary', p.secondary);
  seColorSync('color_bg',        p.bg);
  seColorSync('color_text',      p.text);
  seSave('color_primary',   p.primary);
  seSave('color_secondary', p.secondary);
  seSave('color_bg',        p.bg);
  seSave('color_text',      p.text);
}

function seColorSync(key, hex) {
  const picker   = document.getElementById('se-' + key);
  const hexInput = document.getElementById('se-' + key + '_hex');
  if (picker)   picker.value   = hex;
  if (hexInput) hexInput.value = hex.toUpperCase();
  seUpdateColorPreview();
}

function seColorFromHex(key, val) {
  const clean = val.startsWith('#') ? val : '#' + val;
  if (/^#[0-9A-Fa-f]{6}$/.test(clean)) {
    const picker = document.getElementById('se-' + key);
    if (picker) picker.value = clean;
    seSave(key, clean);
    seUpdateColorPreview();
  }
}

function seUpdateColorPreview() {
  const primary   = document.getElementById('se-color_primary')?.value   || SE_COLOR_DEFAULTS.color_primary;
  const secondary = document.getElementById('se-color_secondary')?.value || SE_COLOR_DEFAULTS.color_secondary;
  const bg        = document.getElementById('se-color_bg')?.value        || SE_COLOR_DEFAULTS.color_bg;
  const text      = document.getElementById('se-color_text')?.value      || SE_COLOR_DEFAULTS.color_text;

  const hdr   = document.getElementById('se-color-preview-header');
  const btn   = document.getElementById('se-color-preview-btn');
  const link  = document.getElementById('se-color-preview-link');
  const badge = document.getElementById('se-color-preview-badge');
  const textEl = document.getElementById('se-color-preview-text');

  if (hdr)   hdr.style.background   = bg;
  if (btn)   btn.style.background   = primary;
  if (link)  link.style.color       = primary;
  if (badge) { badge.style.background = secondary + '22'; badge.style.color = secondary; }
  if (textEl) { textEl.style.background = bg; textEl.style.color = text; }
}

async function seClrFill(key) {
  const opKey = key + '_opacity';
  const st = document.getElementById('se-status');
  if (st) { st.textContent = 'جارٍ الحفظ...'; st.className = 'se-save-bar saving'; }
  try {
    await sb.from('site_settings').delete().eq('key', key);
    await sb.from('site_settings').delete().eq('key', opKey);
    delete SE[key]; delete SE[opKey];
    const clrEl = document.getElementById('se-' + key);
    if (clrEl) clrEl.value = '#000000';
    const slEl = document.getElementById('se-' + opKey);
    if (slEl) { slEl.value = 100; slEl.nextElementSibling && (slEl.nextElementSibling.textContent = '100%'); }
    if (st) { st.textContent = 'تم الحفظ ✓'; st.className = 'se-save-bar saved'; setTimeout(() => { st.textContent=''; st.className='se-save-bar'; }, 2000); }
  } catch(e) {
    if (st) { st.textContent = 'خطأ'; st.className = 'se-save-bar err'; }
    console.error('[SE] seClrFill', e);
  }
}

function seInitFillControls() {
  document.querySelectorAll('.se-clr-dot[id$="_fill"]').forEach(input => {
    if (input.nextElementSibling?.classList.contains('se-fill-slider')) return;
    const key    = input.id.replace('se-', '').replace('-', '_');
    const opKey  = key + '_opacity';
    const savedOp = SE[opKey] !== undefined ? Number(SE[opKey]) : 100;

    // slider
    const slider = document.createElement('input');
    slider.type = 'range'; slider.className = 'se-fill-slider';
    slider.id = 'se-' + opKey;
    slider.min = 0; slider.max = 100; slider.step = 1; slider.value = savedOp;
    slider.title = 'شفافية الـ Fill';
    slider.style.cssText = 'width:56px;height:4px;cursor:pointer;accent-color:var(--brand-teal-600);flex-shrink:0;margin:0 2px';

    // label showing %
    const lbl = document.createElement('span');
    lbl.style.cssText = 'font-size:9px;color:var(--fg-muted);min-width:26px;flex-shrink:0';
    lbl.textContent = savedOp + '%';

    slider.oninput = () => { lbl.textContent = slider.value + '%'; seSave(opKey, slider.value); };

    // × button
    const btn = document.createElement('button');
    btn.className = 'se-clr-clear';
    btn.title = 'إلغاء الـ Fill';
    btn.textContent = '×';
    btn.style.cssText = 'width:16px;height:16px;border-radius:50%;background:var(--danger-500);color:#fff;border:none;cursor:pointer;font-size:11px;line-height:16px;text-align:center;padding:0;font-weight:700;flex-shrink:0';
    btn.onclick = () => seClrFill(key);

    input.insertAdjacentElement('afterend', btn);
    btn.insertAdjacentElement('beforebegin', lbl);
    lbl.insertAdjacentElement('beforebegin', slider);
  });
}

async function seResetColors() {
  if (!confirm('هل تريد إعادة تعيين الألوان للقيم الافتراضية؟')) return;
  for (const [key, val] of Object.entries(SE_COLOR_DEFAULTS)) {
    seColorSync(key, val);
    await seSave(key, val);
  }
}

function seRenderImg(wrapId, url, minW) {
  const wrap = document.getElementById(wrapId);
  if (!wrap) return;
  const img = new Image();
  img.onload = function() {
    const w = this.naturalWidth, h = this.naturalHeight;
    const ok = minW === 0 || w >= minW;
    const badge = ok
      ? `<span class="se-badge-ok">✓ الأبعاد ممتازة · ${w}×${h}</span>`
      : `<span class="se-badge-warn">⚠ صغيرة — يُفضّل ${minW}px+ · حالياً ${w}×${h}</span>`;
    wrap.innerHTML = `
      <img src="${url}" class="se-img-preview" onclick="document.getElementById('file-${wrapId.replace('wrap-','')}')?.click()">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:5px">
        ${badge}
        <button class="btn btn-ghost btn-sm" onclick="seClearImg('${wrapId}')">تغيير</button>
      </div>`;
    lucide.createIcons();
  };
  img.onerror = () => {
    wrap.innerHTML = `<div class="se-img-drop" style="border-color:var(--danger-500);color:var(--danger-500)" onclick="document.getElementById('file-${wrapId.replace('wrap-','')}')?.click()"><i data-lucide="image-off" width="22" height="22"></i><span>تعذّر تحميل الصورة — اضغط للتغيير</span></div>`;
    lucide.createIcons();
  };
  img.src = url;
}

function seClearImg(wrapId) {
  const key = wrapId.replace('wrap-', '');
  const wrap = document.getElementById(wrapId);
  if (wrap) wrap.innerHTML = `<div class="se-img-drop" onclick="document.getElementById('file-${key}')?.click()"><i data-lucide="image-plus" width="22" height="22"></i><span>اضغط لرفع صورة جديدة</span></div>`;
  const urlEl = document.getElementById('url-' + key);
  if (urlEl) urlEl.value = '';
  lucide.createIcons();
}

async function seUpload(key, input) {
  const file = input.files[0]; if (!file) return;
  const st = document.getElementById('se-status');
  if (st) { st.textContent = 'جارٍ الرفع...'; st.className = 'se-save-bar saving'; }
  const minWMap = { logo_url: 0, hero_bg_url: 1200, about_image_url: 520, interior_bg_url: 1200 };
  try {
    const ext = file.name.split('.').pop().toLowerCase();
    const path = `site/${key}-${Date.now()}.${ext}`;
    const { error: upErr } = await sb.storage.from('site-assets').upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) throw upErr;
    const { data: { publicUrl } } = sb.storage.from('site-assets').getPublicUrl(path);
    const urlEl = document.getElementById('url-' + key);
    if (urlEl) urlEl.value = publicUrl;
    await seSave(key, publicUrl);
    // partner logos — update wrap img and SE cache
    if (key.startsWith('partner_logo_')) {
      SE[key] = publicUrl;
      const wrap = document.getElementById('wrap-' + key);
      if (wrap) wrap.innerHTML = `<img src="${publicUrl}" style="max-width:100%;max-height:100%;object-fit:contain;padding:4px">`;
    } else {
      seRenderImg('wrap-' + key, publicUrl, minWMap[key] || 0);
    }
    setTimeout(seRefreshPreview, 1000);
  } catch(e) {
    if (st) { st.textContent = 'فشل الرفع'; st.className = 'se-save-bar err'; }
    showToast('خطأ في رفع الصورة: ' + (e.message || ''), 'error');
  }
}

async function seApplyUrl(key, minW) {
  const url = document.getElementById('url-' + key)?.value?.trim();
  if (!url) { showToast('أدخل رابط الصورة أولاً', 'error'); return; }
  await seSave(key, url);
  seRenderImg('wrap-' + key, url, minW);
  setTimeout(seRefreshPreview, 800);
}

function seToggle(head) {
  const section = head.closest('.se-section');
  const wasOpen = section.classList.contains('open');
  section.classList.toggle('open');
  if (!wasOpen) {
    setTimeout(() => {
      const body = document.querySelector('.se-body');
      if (!body) return;
      const sTop = section.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
      body.scrollTo({ top: sTop - 8, behavior: 'smooth' });
    }, 60);
  }
}

function seDevice(device, btn) {
  document.querySelectorAll('.se-dev-btn').forEach(b => b.classList.remove('on'));
  if (btn) btn.classList.add('on');
  const box = document.getElementById('se-iframe-box');
  const iframe = document.getElementById('se-iframe');
  if (!box || !iframe) return;
  if (device === 'desktop') {
    iframe.style.width = '100%'; iframe.style.height = '100%'; iframe.style.minWidth = '0';
    box.style.alignItems = 'stretch';
  } else if (device === 'tablet') {
    iframe.style.width = '768px'; iframe.style.minWidth = '768px'; iframe.style.height = '900px';
    box.style.alignItems = 'flex-start';
  } else {
    iframe.style.width = '390px'; iframe.style.minWidth = '390px'; iframe.style.height = '844px';
    box.style.alignItems = 'flex-start';
  }
}

function seRefreshPreview() {
  const iframe = document.getElementById('se-iframe');
  if (!iframe) return;
  const base = 'https://jawdah-real-estate.vercel.app';
  iframe.src = base + '?t=' + Date.now();
}

function handleFileSelect(e, prefix) {
  const files = Array.from(e.target.files);
  const grid = document.getElementById(`${prefix}-media-grid`);
  if (!grid) return;
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = ev => {
      const div = document.createElement('div');
      div.className = 'media-thumb';
      div.innerHTML = `<img src="${ev.target.result}" alt=""><button class="remove-btn" onclick="this.parentElement.remove()">×</button>`;
      grid.appendChild(div);
    };
    reader.readAsDataURL(file);
  });
  showToast(`تم اختيار ${files.length} ملف${files.length>1?'ات':''}`, 'info');
}
function handleFileDrop(e, prefix) {
  e.preventDefault();
  document.getElementById(`${prefix}-upload-zone`).classList.remove('dragover');
  const fakeEvent = { target: { files: Array.from(e.dataTransfer.files) } };
  handleFileSelect(fakeEvent, prefix);
}


Object.assign(window, { handleFileSelect, handleFileDrop, _applySectionToggle, closeModal, deleteProject, editProject, filterCat, filterProjects, getCatLabel, initSortable, loadSiteEditor, openAddProject, openEditProject, openModal, publishChanges, renderProjects, saveProject, seAddPartner, seApplyPalette, seApplyUrl, seClearImg, seClrFill, seColorFromHex, seColorSync, seDevice, seFilterProjects, seInitFillControls, seInitSortable, seInitToggleButtons, sePublishProjects, seRefreshPreview, seRemovePartner, seRenderImg, seRenderPaletteChips, seRenderPartners, seRenderProjects, seResetColors, seSave, seShowEdit, seShowPreview, seToggle, seToggleSection, seUndoProjects, seUpdateColorPreview, seUpload, showPublishBar, toggleProjectStatus, toggleProjectStatusDB, undoChanges });
export { loadSiteEditor, renderProjects };
