/* ==========================================================================
   首页：历史练习 / 题库 / 题表 / 抽题设置
   ========================================================================== */

(function () {
  const { BANKS, TYPE_LABEL } = window.PB_DATA;
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = PBUI.escapeHTML;

  /* —————————— Hero 统计 —————————— */
  function renderStats() {
    const qs = PB.allQuestions();
    const data = [
      ['题库', BANKS.length],
      ['题目', qs.length],
      ['题表', PB.allSets().length],
      ['已收藏', PB.starred.all().length]
    ];
    $('#hero-stats').innerHTML = data.map(([lab, num]) => `
      <div class="hero-stat">
        <span class="num">${String(num).padStart(2, '0')}</span>
        <span class="lab">${lab}</span>
      </div>`).join('');
  }

  /* —————————— 历史练习 —————————— */
  function renderHistory() {
    const box = $('#history-strip');
    box.innerHTML = PB_DATA.HISTORY.map((h) => {
      const rate = Math.round((h.correct / h.total) * 100);
      return `
      <article class="hist reveal is-in">
        <div class="hist-top">
          <span class="hist-name">${esc(h.name)}</span>
          <span class="hist-time mono">${esc(h.at)}</span>
        </div>
        <p class="hist-meta">已完成 <b>${h.done}</b> / ${h.total} 题 · 正确率 <b>${rate}%</b></p>
        <div class="hist-bar"><span style="width:${(h.done / h.total) * 100}%"></span></div>
        <div class="hist-actions">
          <button class="btn btn-ghost btn-sm" data-hist-view="${h.id}">回看</button>
          <button class="btn btn-solid btn-sm" data-hist-again="${h.id}">再练一次</button>
        </div>
      </article>`;
    }).join('');
  }

  /* —————————— 题库 —————————— */
  function renderBanks() {
    const box = $('#bank-list');
    box.innerHTML = BANKS.map((b) => {
      const qs = PB.bankQuestions(b.id);
      const c = PB.typeCounts(qs);
      const total = qs.length || 1;
      const w = (n) => (n / total) * 100;
      return `
      <article class="bank-row">
        <div class="bank-main">
          <div class="bank-title">
            <h3>${esc(b.name)}</h3>
            <span class="bank-count mono">${qs.length} 题</span>
          </div>
          <p class="bank-desc">${esc(b.desc)}</p>
          <div class="bank-dist" aria-hidden="true">
            <span style="width:${w(c.single)}%"></span>
            <span style="width:${w(c.multiple)}%"></span>
            <span style="width:${w(c.judge)}%"></span>
          </div>
          <div class="bank-legend">
            <span><i style="background:var(--accent)"></i>单选 ${c.single}</span>
            <span><i style="background:var(--ink-soft)"></i>多选 ${c.multiple}</span>
            <span><i style="background:var(--line-strong)"></i>判断 ${c.judge}</span>
          </div>
        </div>
        <div class="bank-actions">
          <button class="btn btn-ghost btn-sm" data-manage="${b.id}">管理 / 选题</button>
          <button class="btn btn-solid btn-sm" data-draw="${b.id}">抽题练习</button>
        </div>
      </article>`;
    }).join('');

    box.querySelectorAll('[data-manage]').forEach(btn => {
      btn.addEventListener('click', () => {
        location.href = `question.html?bank=${btn.dataset.manage}`;
      });
    });
    box.querySelectorAll('[data-draw]').forEach(btn => {
      btn.addEventListener('click', () => openDraw(btn.dataset.draw));
    });
  }

  /* —————————— 题表 —————————— */
  function renderSets() {
    const box = $('#set-grid');
    const sets = PB.allSets();
    if (!sets.length) {
      box.innerHTML = `<div class="empty"><strong>还没有题表</strong>在题库里勾选题目，点「加入题表」就能建一张。</div>`;
      return;
    }
    box.innerHTML = sets.map((s) => {
      const qs = PB.setQuestions(s.id);
      const c = PB.typeCounts(qs);
      const parts = [
        c.single ? `单选 ${c.single}` : '',
        c.multiple ? `多选 ${c.multiple}` : '',
        c.judge ? `判断 ${c.judge}` : ''
      ].filter(Boolean).join(' · ');
      return `
      <button class="set-card" data-tab="${esc(s.tab || 'SET')}" data-set="${s.id}" aria-label="开始刷 ${esc(s.name)}">
        <span class="set-count">${qs.length}<small>题</small></span>
        <span class="set-name">${esc(s.name)}</span>
        <span class="set-note">${esc(s.note)}</span>
        <span class="set-note mono" style="font-size:.6875rem;letter-spacing:.06em;">${parts || '—'}</span>
        <span class="set-cta">整表开刷 →</span>
      </button>`;
    }).join('');

    box.querySelectorAll('[data-set]').forEach(card => {
      card.addEventListener('click', () => {
        const qids = PB.setQuestions(card.dataset.set).map(q => q.id);
        if (!qids.length) { PBUI.toast('这张题表还是空的'); return; }
        PB.session.save({
          title: PB.setById(card.dataset.set).name,
          subtitle: '题表 · 整表练习',
          qids,
          mode: 'set',
          ref: card.dataset.set
        });
        location.href = 'practice.html';
      });
    });
  }

  /* —————————— 历史：回看 / 再练 —————————— */
  function bindHistory() {
    document.addEventListener('click', (e) => {
      const again = e.target.closest('[data-hist-again]');
      if (again) {
        const h = PB_DATA.HISTORY.find(x => x.id === again.dataset.histAgain);
        const qids = h.kind === 'set'
          ? PB.setQuestions(h.ref).map(q => q.id)
          : PB.bankQuestions(h.ref).slice(0, h.total).map(q => q.id);
        PB.session.save({ title: h.name, subtitle: '历史重练', qids, mode: h.kind, ref: h.ref });
        location.href = 'practice.html';
        return;
      }

      const view = e.target.closest('[data-hist-view]');
      if (view) {
        const h = PB_DATA.HISTORY.find(x => x.id === view.dataset.histView);
        const qs = h.kind === 'set'
          ? PB.setQuestions(h.ref)
          : PB.bankQuestions(h.ref).slice(0, h.total);
        /* 造一份与历史正确数吻合的结果，供总结页演示 */
        const answers = {};
        qs.slice(0, h.total).forEach((q, i) => {
          if (i < h.done && i < h.correct) answers[q.id] = q.answer.slice();
          else if (i < h.done) {
            const wrong = q.options.map(o => o.k).find(k => !q.answer.includes(k));
            answers[q.id] = [wrong];
          }
        });
        PB.result.save({
          title: h.name,
          qids: qs.slice(0, h.total).map(q => q.id),
          answers,
          elapsedMs: h.total * 42000,
          at: h.at,
          replay: { mode: h.kind, ref: h.ref }
        });
        location.href = 'summary.html?from=history';
      }
    });
  }

  /* —————————— 抽题弹窗 —————————— */
  const draw = { bankId: null, types: new Set(), scope: 'all', count: 10 };

  function poolQuestions() {
    let list = PB.bankQuestions(draw.bankId);
    if (draw.types.size) list = list.filter(q => draw.types.has(q.type));
    if (draw.scope === 'star') {
      const s = PB.starred.all();
      list = list.filter(q => s.includes(q.id));
    }
    if (draw.scope === 'fresh') {
      const p = PB.practiced.all();
      list = list.filter(q => !p.includes(q.id));
    }
    return list;
  }

  function updatePool() {
    const pool = poolQuestions();
    const max = Math.max(pool.length, 1);
    const range = $('#draw-range');
    range.max = max;
    if (draw.count > pool.length) draw.count = pool.length;
    if (draw.count < 1) draw.count = Math.min(1, pool.length);
    range.value = draw.count;
    $('#draw-out').textContent = draw.count;
    $('#draw-pool').textContent = pool.length
      ? `候选 ${pool.length} 题 · 将随机抽取 ${Math.min(draw.count, pool.length)} 题`
      : '当前条件下没有题目，换个题型或范围试试';
    $('#draw-start').disabled = pool.length === 0;
    $('#draw-start').textContent = pool.length ? `开始练习（${Math.min(draw.count, pool.length)} 题）` : '无可抽题目';
  }

  function openDraw(bankId) {
    const bank = PB.bankById(bankId);
    draw.bankId = bankId;
    draw.scope = 'all';
    draw.count = 10;

    const qs = PB.bankQuestions(bankId);
    const counts = PB.typeCounts(qs);
    draw.types = new Set(Object.keys(counts).filter(k => counts[k] > 0));

    $('#draw-sub').textContent = `${bank.name} · 共 ${qs.length} 题`;
    $('#draw-types').innerHTML = Object.keys(TYPE_LABEL).map((t) => {
      const on = draw.types.has(t) && counts[t] > 0;
      return `<button class="chip" data-type="${t}" aria-pressed="${on}" ${counts[t] ? '' : 'disabled style="opacity:.4"'}>
        ${TYPE_LABEL[t]} <span class="count">${counts[t]}</span></button>`;
    }).join('');

    $('#draw-types').querySelectorAll('[data-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.type;
        if (draw.types.has(t)) draw.types.delete(t); else draw.types.add(t);
        btn.setAttribute('aria-pressed', draw.types.has(t));
        updatePool();
      });
    });

    $('#draw-scope').querySelectorAll('[data-scope]').forEach(btn => {
      btn.addEventListener('click', () => {
        draw.scope = btn.dataset.scope;
        $('#draw-scope').querySelectorAll('[data-scope]').forEach(b =>
          b.setAttribute('aria-pressed', b === btn));
        updatePool();
      });
      btn.setAttribute('aria-pressed', btn.dataset.scope === 'all');
    });

    $('#draw-count').querySelectorAll('[data-count]').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.count);
        draw.count = n === 0 ? poolQuestions().length : n;
        $('#draw-count').querySelectorAll('[data-count]').forEach(b =>
          b.setAttribute('aria-pressed', b === btn));
        updatePool();
      });
      btn.setAttribute('aria-pressed', btn.dataset.count === '10');
    });

    updatePool();
    PBUI.openModal('modal-draw');
  }

  function startDraw() {
    const pool = poolQuestions();
    if (!pool.length) return;
    const shuffled = pool.slice().sort(() => Math.random() - 0.5).slice(0, draw.count);
    const bank = PB.bankById(draw.bankId);
    PB.session.save({
      title: `${bank.name} · 随机抽题`,
      subtitle: `${shuffled.length} 题 · 随机顺序`,
      qids: shuffled.map(q => q.id),
      mode: 'draw',
      ref: draw.bankId
    });
    location.href = 'practice.html';
  }

  /* —————————— 启动 —————————— */
  document.addEventListener('DOMContentLoaded', () => {
    renderStats();
    renderHistory();
    renderBanks();
    renderSets();
    bindHistory();
    $('#draw-start').addEventListener('click', startDraw);
    $('#draw-range').addEventListener('input', (e) => {
      draw.count = Number(e.target.value);
      $('#draw-count').querySelectorAll('[data-count]').forEach(b =>
        b.setAttribute('aria-pressed', 'false'));
      updatePool();
    });
  });
})();
