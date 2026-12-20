// #modal-property — ported from fillPropertyForm(), openEditProperty()/openAddProperty(), saveProperty(), handleFileSelect().
import { useEffect, useRef, useState } from 'react';
import { S, sb, useStore, showToast, closeModal, isOpen } from '../lib/store';
import { loadProperties, trackEvent } from '../lib/data';
import { Icon } from '../ui/Icon';

type Form = Record<string, string>;
const toForm = (p: any): Form => ({
  title: p.title || '', type: p.type || 'rent', kind: p.kind || 'apartment', status: p.status || 'active',
  price: String(p.price || ''), area: String(p.area || ''), beds: String(p.beds || ''), baths: String(p.baths || ''),
  district: p.district || '', city: p.city || 'جدة', floor: p.floor || '', lic: p.lic || '', desc: p.desc || '',
  amen: (p.amenities || []).join('، '),
});

export function PropertyModal() {
  useStore();
  const E = S.propEdit;
  const [f, setF] = useState<Form>(toForm({}));
  const [files, setFiles] = useState<Array<{ file: File; url: string }>>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setF(toForm(E.p || {})); setFiles([]); if (fileRef.current) fileRef.current.value = ''; }, [E.seq]);
  const set = (k: string) => (e: any) => setF(x => ({ ...x, [k]: e.target.value }));

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    picked.forEach(file => {
      const reader = new FileReader();
      reader.onload = ev => setFiles(x => [...x, { file, url: String(ev.target?.result) }]);
      reader.readAsDataURL(file);
    });
    showToast(`تم اختيار ${picked.length} ملف${picked.length > 1 ? 'ات' : ''}`, 'info');
  }

  async function saveProperty() {
    if (busy) return;
    const val = (k: string) => (f[k] || '').trim();
    const title_ar = val('title');
    const price_type = val('type') || 'rent';
    const price = parseFloat(val('price')) || 0;
    const area = parseFloat(val('area')) || 0;
    const beds = parseInt(val('beds')) || 0;
    const baths = parseInt(val('baths')) || 0;
    const district = val('district');
    const city = val('city') || 'جدة';
    const status = val('status') || 'active';
    const extra = {
      property_type: val('kind') || 'apartment',
      floor: val('floor') || null,
      ad_license: val('lic') || null,
      description_ar: val('desc') || null,
    };
    const amenities = val('amen').split(/[،,]/).map(x => x.trim()).filter(Boolean);
    if (!title_ar) { showToast('أدخل اسم العقار', 'error'); return; }
    if (!price) { showToast('أدخل السعر', 'error'); return; }
    const editingId = E.id;
    setBusy(true);
    try {
      const images: string[] = [];
      if (files.length > 0) {
        showToast('جاري رفع الصور...', 'info');
        for (const { file } of files) {
          const ext = file.name.split('.').pop();
          const path = `properties/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
          const { error: upErr } = await sb.storage.from('property-images').upload(path, file);
          if (!upErr) images.push(sb.storage.from('property-images').getPublicUrl(path).data.publicUrl);
        }
      }
      const base = { title_ar, price_type, price, area, beds, baths, district, city, status, amenities };
      const run = async (payload: any) => {
        if (editingId) {
          if (images.length) {
            const cur = S.PROPERTIES.find((x: any) => x.id === editingId);
            payload.images = [...((cur && cur.images) || []), ...images];
          }
          return sb.from('properties').update(payload).eq('id', editingId);
        }
        return sb.from('properties').insert([{ ...payload, images }]);
      };
      let { error } = await run({ ...base, ...extra });
      if (error && /column|schema cache/i.test(error.message)) {
        ({ error } = await run({ ...base }));
        if (!error) showToast('انحفظ العقار بدون النوع والوصف. شغّل ملف الترقية في Supabase لتفعيلها.', 'info');
      }
      if (error) { showToast('خطأ: ' + error.message, 'error'); return; }
      if (!editingId) trackEvent('dashboard', 'add_property');
      showToast(editingId ? 'تم تحديث العقار ✓' : 'تم نشر العقار في الموقع ✓', 'success');
      setFiles([]);
      closeModal('modal-property');
      await loadProperties();
    } finally { setBusy(false); }
  }

  return (
    <div className={'overlay' + (isOpen('modal-property') ? ' open' : '')} id="modal-property">
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">{E.id ? 'تعديل العقار' : 'عقار جديد'}</span>
          <button className="icon-btn" onClick={() => closeModal('modal-property')}><Icon name="x" width={16} height={16} /></button>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">اسم العقار (عربي)</label><input className="form-input" id="prop-title" placeholder="شقة 3 غرف، العليا" value={f.title} onChange={set('title')} /></div>
          <div className="form-group"><label className="form-label">العرض</label><select className="form-input" id="prop-type" value={f.type} onChange={set('type')}><option value="rent">للإيجار</option><option value="sale">للبيع</option></select></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">نوع العقار</label><select className="form-input" id="prop-kind" value={f.kind} onChange={set('kind')}><option value="apartment">شقة</option><option value="villa">فيلا</option><option value="floor">دور</option><option value="annex">ملحق</option><option value="shop">محل</option><option value="office">مكتب</option><option value="land">أرض</option></select></div>
          <div className="form-group"><label className="form-label">الحالة</label><select className="form-input" id="prop-status" value={f.status} onChange={set('status')}><option value="active">متاح</option><option value="rented">تم التأجير</option><option value="sold">تم البيع</option><option value="inactive">مخفي</option></select></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">السعر (ر.س، والإيجار سنوي)</label><input className="form-input" type="number" id="prop-price" placeholder="2,450,000" value={f.price} onChange={set('price')} /></div>
          <div className="form-group"><label className="form-label">المساحة (م²)</label><input className="form-input" type="number" id="prop-area" placeholder="214" value={f.area} onChange={set('area')} /></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">غرف النوم</label><input className="form-input" type="number" id="prop-beds" placeholder="3" value={f.beds} onChange={set('beds')} /></div>
          <div className="form-group"><label className="form-label">دورات المياه</label><input className="form-input" type="number" id="prop-baths" placeholder="2" value={f.baths} onChange={set('baths')} /></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">الحي</label><input className="form-input" id="prop-district" placeholder="العليا" value={f.district} onChange={set('district')} /></div>
          <div className="form-group"><label className="form-label">المدينة</label><input className="form-input" id="prop-city" value={f.city} onChange={set('city')} /></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">الدور</label><input className="form-input" id="prop-floor" placeholder="مثال: 2 أو أرضي" value={f.floor} onChange={set('floor')} /></div>
          <div className="form-group"><label className="form-label">رقم ترخيص الإعلان (فال)</label><input className="form-input" id="prop-lic" placeholder="مثال: 7200012345" dir="ltr" value={f.lic} onChange={set('lic')} /></div>
          <div className="form-group"><label className="form-label">المميزات (افصل بينها بفاصلة)</label><input className="form-input" id="prop-amen" placeholder="مصعد، موقف خاص، مطبخ راكب" value={f.amen} onChange={set('amen')} /></div>
        </div>
        <div className="form-group"><label className="form-label">الوصف</label><textarea className="form-input" id="prop-desc" rows={3} placeholder="تفاصيل العقار، الدفعات، القرب من الخدمات…" style={{ minHeight: 80, paddingTop: 8 }} value={f.desc} onChange={set('desc')}></textarea></div>
        <div className="form-group">
          <label className="form-label">الصور</label>
          <div className="upload-zone" onClick={() => fileRef.current?.click()}>
            <div className="upload-icon"><Icon name="image" width={28} height={28} /></div>
            <p>اضغط لرفع صور العقار</p>
            <input type="file" id="prop-files" ref={fileRef} multiple accept="image/*" style={{ display: 'none' }} onClick={e => e.stopPropagation()} onChange={onPick} />
          </div>
          <div className="media-grid" id="prop-media-grid">
            {files.map((x, i) => (
              <div className="media-thumb" key={x.url + i}><img src={x.url} alt="" /><button className="remove-btn" onClick={() => setFiles(arr => arr.filter((_, j) => j !== i))}>×</button></div>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
          <button className="btn btn-secondary" onClick={() => closeModal('modal-property')}>إلغاء</button>
          <button className="btn btn-primary" onClick={saveProperty} disabled={busy}><Icon name="save" width={14} height={14} /> حفظ</button>
        </div>
      </div>
    </div>
  );
}
