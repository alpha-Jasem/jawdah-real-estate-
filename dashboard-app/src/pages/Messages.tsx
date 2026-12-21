// «الرسائل» — ported from #page-messages, renderMessages(), openChat(), sendMsg(), openWhatsApp(), deleteConversation().
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { S, sb, bump, useStore, showToast, pageClass } from '../lib/store';
import { loadMessages, trackEvent } from '../lib/data';
import { Icon } from '../ui/Icon';

const WA_SVG = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" /><path d="M12 0C5.373 0 0 5.373 0 12c0 2.025.507 3.934 1.395 5.608L0 24l6.545-1.371A11.945 11.945 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.007-1.371l-.36-.214-3.727.979 1.001-3.636-.234-.374A9.775 9.775 0 012.182 12C2.182 6.57 6.57 2.182 12 2.182S21.818 6.57 21.818 12 17.43 21.818 12 21.818z" /></svg>;

// when the list is empty the original leaves whatever chat was last drawn (stale header/body) — mirror that
let lastShown: any = null;

function openWhatsApp() {
  const conv = S.MSGS.find((m: any) => m.id === S.activeConvId);
  if (!conv?.phone) { showToast('لا يوجد رقم واتساب لهذا العميل', 'error'); return; }
  const phone = conv.phone.replace(/\D/g, '');
  window.open(`https://wa.me/${phone}`, '_blank');
}

async function deleteConversation() {
  if (!S.activeConvId || !confirm('هل تريد حذف هذه المحادثة؟')) return;
  const { error } = await sb.from('messages').delete().eq('conversation_id', S.activeConvId);
  if (error) { showToast('خطأ في الحذف', 'error'); return; }
  showToast('تم حذف المحادثة ✓', 'success');
  S.activeConvId = null;
  await loadMessages();
}

export function Messages() {
  useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const conv = S.MSGS.length && S.activeConvId ? S.MSGS.find((x: any) => x.id === S.activeConvId) : null;
  if (conv) lastShown = conv;
  const shown = conv || lastShown;

  useEffect(() => { setMenuOpen(false); }, [S.MSGS, S.activeConvId]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('#msg-more-wrap')) setMenuOpen(false); };
    document.addEventListener('click', h);
    return () => document.removeEventListener('click', h);
  }, []);
  useLayoutEffect(() => { const b = bodyRef.current; if (b) b.scrollTop = b.scrollHeight; });

  const openChat = (id: any) => { S.activeConvId = id; setMenuOpen(false); bump(); };

  async function sendMsg() {
    const input = inputRef.current!;
    const text = input.value.trim();
    if (!text || !S.activeConvId) return;
    const m = S.MSGS.find((x: any) => x.id === S.activeConvId);
    const now = new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
    if (m) { m.messages.push({ text, dir: 'out', time: now }); bump(); }
    input.value = '';
    await sb.from('messages').insert([{ conversation_id: S.activeConvId, sender_name: 'الإدارة', sender_type: 'admin', body: text, read: true }]);
    trackEvent('dashboard', 'send_message');
  }

  const menuBtn = (
    <div style={{ position: 'relative' }} id="msg-more-wrap">
      <button className="icon-btn" onClick={() => setMenuOpen(o => !o)}><Icon name="more-vertical" width={16} height={16} /></button>
      <div id="msg-menu" style={{ display: menuOpen ? undefined : 'none', position: 'absolute', top: '100%', left: 0, background: 'rgba(255,255,255,.98)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.12)', minWidth: 150, zIndex: 50, backdropFilter: 'blur(8px)' }}>
        <button onClick={deleteConversation} style={{ width: '100%', padding: '10px 14px', background: 'none', border: 'none', fontSize: 13, fontFamily: 'inherit', cursor: 'pointer', textAlign: 'right', display: 'flex', gap: 8, alignItems: 'center', color: 'var(--danger-500)', borderRadius: 10 }}>
          <Icon name="trash-2" width={14} height={14} /> حذف المحادثة
        </button>
      </div>
    </div>
  );

  return (
    <div className={pageClass('messages')} id="page-messages" data-screen-label="07 Messages" style={{ position: 'relative' }}>
      <div className="eyebrow" style={{ marginBottom: 16 }}>رسائل الشات بوت</div>
      <div className="msg-layout">
        <div className="msg-list" id="msg-list">
          {!S.MSGS.length ? null : S.MSGS.map((m: any) => (
            <div className={m.id === S.activeConvId ? 'msg-list-item active' : 'msg-list-item'} key={m.id} onClick={() => openChat(m.id)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="avatar" style={{ width: 38, height: 38, fontSize: 13 }}>{m.initials}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="name">{m.name}</span>
                    <span className="time">{m.time}</span>
                  </div>
                  <div className="preview">{m.preview}</div>
                </div>
                {m.unread ? <span style={{ width: 18, height: 18, borderRadius: 999, background: 'var(--brand-teal-600)', color: '#fff', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{m.unread}</span> : null}
              </div>
            </div>
          ))}
          {!S.MSGS.length ? <div style={{ padding: 24, textAlign: 'center', color: 'var(--fg-muted)', fontSize: 13 }}>لا توجد رسائل بعد</div> : null}
        </div>
        <div className="msg-chat">
          <div className="msg-chat-header" id="msg-chat-header">
            <div className="avatar" style={{ width: 38, height: 38, fontSize: 13 }}>{shown ? shown.initials : 'نو'}</div>
            <div><div style={{ fontSize: 14, fontWeight: 700 }}>{shown ? shown.name : 'نورة الشهري'}</div><div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>عبر الشات بوت</div></div>
            <div style={{ marginRight: 'auto', display: 'flex', gap: 6 }}>
              <button className="icon-btn" id={shown ? undefined : 'wa-btn'} title="فتح واتساب" onClick={openWhatsApp} style={{ color: '#25D366' }}>{WA_SVG}</button>
              {menuBtn}
            </div>
          </div>
          <div className="msg-chat-body" id="msg-body" ref={bodyRef}>
            {shown ? shown.messages.map((msg: any, i: number) => (
              <div key={i}>
                <div className={'msg-bubble ' + msg.dir}>{msg.ai ? <small style={{ display: 'block', opacity: 0.7, fontSize: 11 }}>🤖 المساعد الآلي</small> : null}{msg.text}</div>
                <div className="msg-time" style={{ textAlign: msg.dir === 'out' ? 'left' : 'right' }}>{msg.time}</div>
              </div>
            )) : null}
          </div>
          <div className="msg-chat-footer">
            <input className="msg-input" placeholder="اكتب رسالة..." id="msg-input" ref={inputRef} onKeyDown={e => { if (e.key === 'Enter') sendMsg(); }} />
            <button className="icon-btn" onClick={sendMsg}><Icon name="send" width={16} height={16} style={{ color: 'var(--brand-teal-600)' }} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
