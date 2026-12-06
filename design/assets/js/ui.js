/* ==========================================================================
   练习簿 · UI 基础件
   入场编排 / 弹窗 / 轻提示 / 主题 / 小工具
   ========================================================================== */

window.PBUI = (function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* —————————— 入场序列 —————————— */
  function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    items.forEach(el => io.observe(el));
  }

  /* —————————— 轻提示 —————————— */
  let stack;
  function toast(message, duration = 2200) {
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-out');
      setTimeout(() => el.remove(), 220);
    }, duration);
  }

  /* —————————— 弹窗 —————————— */
  let lastFocus = null;

  function openModal(id) {
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) return null;
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    const focusable = el.querySelector('[data-autofocus]') ||
      el.querySelector('input:not([type="range"]), textarea, select');
    if (focusable) setTimeout(() => focusable.focus(), 40);
    return el;
  }

  function closeModal(el) {
    if (!el) return;
    el.hidden = true;
    if (!document.querySelector('.modal:not([hidden])')) {
      document.body.style.overflow = '';
    }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function bindModals(root = document) {
    root.querySelectorAll('.modal').forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal);
        if (e.target.closest('[data-close]')) closeModal(modal);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = document.querySelector('.modal:not([hidden])');
      if (open) closeModal(open);
    });
  }

  /* —————————— 确认框（Promise） —————————— */
  function confirm(opts) {
    const o = Object.assign({
      title: '确认操作',
      body: '',
      confirmText: '确认',
      cancelText: '取消',
      danger: false
    }, opts);

    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="cf-title">
        <div class="modal-head">
          <div><h2 id="cf-title">${escapeHTML(o.title)}</h2>${
            o.body ? `<p>${escapeHTML(o.body)}</p>` : ''
          }</div>
        </div>
        <div class="modal-foot">
          <span class="spacer"></span>
          <button class="btn btn-ghost" data-act="cancel">${escapeHTML(o.cancelText)}</button>
          <button class="btn ${o.danger ? 'btn-accent' : 'btn-solid'}" data-act="ok" data-autofocus>${escapeHTML(o.confirmText)}</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';

    return new Promise((resolve) => {
      const finish = (val) => {
        wrap.remove();
        document.body.style.overflow = '';
        resolve(val);
      };
      wrap.addEventListener('click', (e) => {
        if (e.target === wrap) finish(false);
        const act = e.target.closest('[data-act]');
        if (!act) return;
        finish(act.dataset.act === 'ok');
      });
      document.addEventListener('keydown', function onKey(e) {
        if (e.key === 'Escape') { document.removeEventListener('keydown', onKey); finish(false); }
      });
      setTimeout(() => wrap.querySelector('[data-act="ok"]').focus(), 30);
    });
  }

  /* —————————— 单行输入弹层（Promise） —————————— */
  function prompt(opts) {
    const o = Object.assign({ title: '请输入', body: '', placeholder: '', value: '', confirmText: '确定' }, opts);
    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="pm-title">
        <div class="modal-head">
          <div><h2 id="pm-title">${escapeHTML(o.title)}</h2>${o.body ? `<p>${escapeHTML(o.body)}</p>` : ''}</div>
        </div>
        <div class="modal-body">
          <label class="field">
            <span class="field-label">名称</span>
            <input class="input" id="pm-input" maxlength="24" value="${escapeHTML(o.value)}" placeholder="${escapeHTML(o.placeholder)}">
          </label>
        </div>
        <div class="modal-foot">
          <span class="spacer"></span>
          <button class="btn btn-ghost" data-act="cancel">取消</button>
          <button class="btn btn-solid" data-act="ok">${escapeHTML(o.confirmText)}</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    const input = wrap.querySelector('#pm-input');

    return new Promise((resolve) => {
      const finish = (val) => { wrap.remove(); document.body.style.overflow = ''; resolve(val); };
      wrap.addEventListener('click', (e) => {
        if (e.target === wrap) finish(null);
        const act = e.target.closest('[data-act]');
        if (!act) return;
        if (act.dataset.act === 'ok') {
          const v = input.value.trim();
          if (!v) { input.focus(); return; }
          finish(v);
        } else finish(null);
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { const v = input.value.trim(); if (v) finish(v); }
        if (e.key === 'Escape') finish(null);
      });
      setTimeout(() => input.focus(), 50);
    });
  }

  /* —————————— 主题 —————————— */
  function initTheme() {
    document.documentElement.dataset.theme = PB.theme.get();
    document.querySelectorAll('[data-action="toggle-theme"]').forEach((btn) => {
      const paint = () => {
        const dark = PB.theme.get() === 'dark';
        btn.setAttribute('aria-label', dark ? '切换到浅色' : '切换到深色');
        btn.innerHTML = dark ? ICON.sun : ICON.moon;
      };
      paint();
      btn.addEventListener('click', () => { PB.theme.toggle(); paint(); });
    });
  }

  /* —————————— 工具 —————————— */
  const escapeHTML = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const pad2 = (n) => String(n).padStart(2, '0');

  const ICON = {
    star: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.9.85-4.25 4.14 1 5.86L12 17l-5.25 2.75 1-5.86L3.5 9.75l5.9-.85L12 3.6z" stroke-linejoin="round"/></svg>`,
    starFill: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.9.85-4.25 4.14 1 5.86L12 17l-5.25 2.75 1-5.86L3.5 9.75l5.9-.85L12 3.6z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke-linecap="round"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6" stroke-linecap="round"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M20 14.5A8.2 8.2 0 019.5 4a8.4 8.4 0 105.9 14.2c-1.2 0-2.4-.2-3.4-.6a8.2 8.2 0 008-3.1z" stroke-linejoin="round"/></svg>`,
    arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 12h13M12.5 5.5L19 12l-6.5 6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg>`
  };

  function boot() {
    initTheme();
    initReveal();
    bindModals();
  }

  return { boot, initReveal, toast, openModal, closeModal, bindModals, confirm, prompt, escapeHTML, pad2, ICON, reduceMotion };
})();

document.addEventListener('DOMContentLoaded', () => {
  if (document.body.dataset.noBoot !== 'true') PBUI.boot();
  else PBUI.initReveal();
});
