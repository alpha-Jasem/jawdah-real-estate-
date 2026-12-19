/* مساعد جودة: نافذة محادثة عائمة. تتصل بـ /api/chat وتحفظ المحادثة في الجهاز. */
(function () {
  if (window.__jawdahChat) return; window.__jawdahChat = 1;
  var KEY = 'jawdah_chat_v1', WA = '966532145552';
  var st; try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (!st || !st.id) st = { id: (crypto.randomUUID ? crypto.randomUUID() : 'c' + Date.now() + Math.random().toString(16).slice(2)), msgs: [], name: '' };
  var save = function () { try { st.msgs = st.msgs.slice(-40); localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

  var css = '.jc-fab{position:fixed;inset-block-end:18px;inset-inline-start:18px;z-index:2147483000;width:58px;height:58px;border-radius:50%;border:0;background:#0e3438;color:#fff;box-shadow:0 10px 30px -8px rgba(14,52,56,.6);cursor:pointer;display:grid;place-items:center}' +
    '.jc-fab:hover{background:#2a8a94}.jc-fab svg{width:26px;height:26px}' +
    '.jc-box{position:fixed;inset-block-end:88px;inset-inline-start:18px;z-index:2147483000;width:min(370px,calc(100vw - 24px));height:min(540px,calc(100vh - 110px));background:#fff;border-radius:18px;box-shadow:0 24px 60px -16px rgba(14,52,56,.45);display:none;flex-direction:column;overflow:hidden;font:15px/1.6 "IBM Plex Sans Arabic","Segoe UI",Tahoma,sans-serif;color:#0f1c1e;direction:rtl}' +
    '.jc-box.open{display:flex}' +
    '.jc-h{background:#0e3438;color:#fff;padding:14px 16px;display:flex;align-items:center;gap:10px}.jc-h b{font-size:15px}.jc-h small{display:block;opacity:.75;font-size:12px}.jc-h button{margin-inline-start:auto;background:none;border:0;color:#fff;font-size:22px;cursor:pointer;line-height:1}' +
    '.jc-b{flex:1;overflow:auto;padding:14px;background:#f4f7f7;display:flex;flex-direction:column;gap:8px}' +
    '.jc-m{max-width:86%;padding:9px 12px;border-radius:14px;white-space:pre-wrap;word-break:break-word;font-size:14.5px}.jc-m a{color:#1f6d73;font-weight:600}' +
    '.jc-m.u{align-self:flex-start;background:#2a8a94;color:#fff;border-end-start-radius:4px}.jc-m.u a{color:#fff}.jc-m.a{align-self:flex-end;background:#fff;border:1px solid #dde5e6;border-end-end-radius:4px}' +
    '.jc-q{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px;background:#f4f7f7}.jc-q button{border:1px solid #cfdcdd;background:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;color:#1f6d73}' +
    '.jc-f{display:flex;gap:8px;padding:10px;border-top:1px solid #dde5e6;background:#fff}.jc-f input{flex:1;border:1px solid #dde5e6;border-radius:12px;padding:10px 12px;font:inherit;font-size:15px;outline:0}.jc-f input:focus{border-color:#2a8a94}' +
    '.jc-f button{border:0;background:#2a8a94;color:#fff;border-radius:12px;padding:0 16px;font:inherit;font-weight:700;cursor:pointer}.jc-f button:disabled{opacity:.5}' +
    '.jc-n{font-size:11.5px;color:#6e7f82;text-align:center;padding:0 10px 8px;background:#fff}';
  var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);

  var fab = document.createElement('button');
  fab.className = 'jc-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'محادثة مع مساعد جودة');
  fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.4A8 8 0 1 1 21 12z"/></svg>';
  var box = document.createElement('div'); box.className = 'jc-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'مساعد جودة');
  box.innerHTML = '<div class="jc-h"><div><b>مساعد جودة</b><small>يجاوبك عن العقارات المعروضة</small></div><button type="button" aria-label="إغلاق">×</button></div>' +
    '<div class="jc-b"></div><div class="jc-q"></div>' +
    '<form class="jc-f"><input type="text" maxlength="800" placeholder="اكتب سؤالك..." aria-label="رسالتك" autocomplete="off"><button type="submit">إرسال</button></form>' +
    '<div class="jc-n">مساعد آلي وقد يخطئ. التأكيد النهائي من فريق جودة · <a href="https://wa.me/' + WA + '" target="_blank" rel="noopener">واتساب</a></div>';
  document.body.appendChild(box); document.body.appendChild(fab);

  var body = box.querySelector('.jc-b'), form = box.querySelector('form'), input = form.querySelector('input'), btn = form.querySelector('button'), quick = box.querySelector('.jc-q');

  function linkify(t) {
    var e = String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
    return e.replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  }
  function add(role, text) {
    var d = document.createElement('div'); d.className = 'jc-m ' + (role === 'user' ? 'u' : 'a'); d.innerHTML = linkify(text);
    body.appendChild(d); body.scrollTop = body.scrollHeight; return d;
  }
  function render() {
    body.innerHTML = '';
    if (!st.msgs.length) add('assistant', 'هلا فيك في جودة العقارية 👋\nأقدر أساعدك تلقى عقار للإيجار أو البيع في جدة، أو أجاوبك عن إدارة الأملاك. وش تدوّر؟');
    st.msgs.forEach(function (m) { add(m.role, m.content); });
    quick.innerHTML = '';
    if (!st.msgs.length) ['شقة للإيجار في جدة', 'فيلا للبيع', 'أبغى إدارة عقاري'].forEach(function (q) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = function () { send(q); }; quick.appendChild(b);
    });
  }
  async function send(text) {
    text = String(text || '').trim(); if (!text || btn.disabled) return;
    quick.innerHTML = ''; input.value = '';
    var history = st.msgs.slice(-10);
    st.msgs.push({ role: 'user', content: text }); save(); add('user', text);
    btn.disabled = true; var wait = add('assistant', '...');
    try {
      var r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation_id: st.id, message: text, history: history, name: st.name }) });
      var j = await r.json().catch(function () { return {}; });
      if (j.human) { wait.remove(); add('assistant', 'أحد من فريق جودة معك في هذي المحادثة وبيرد عليك هنا قريبًا.'); }
      else {
        var rep = j.reply || 'صار عندنا خلل بسيط. كلّمنا على واتساب: https://wa.me/' + WA;
        wait.innerHTML = linkify(rep); st.msgs.push({ role: 'assistant', content: rep }); save();
      }
    } catch (e) {
      wait.innerHTML = linkify('ما قدرت أوصل للخادم. كلّمنا على واتساب: https://wa.me/' + WA);
    }
    btn.disabled = false; body.scrollTop = body.scrollHeight; input.focus();
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); send(input.value); });
  fab.addEventListener('click', function () { var o = box.classList.toggle('open'); if (o) { render(); input.focus(); } });
  box.querySelector('.jc-h button').addEventListener('click', function () { box.classList.remove('open'); });
})();
