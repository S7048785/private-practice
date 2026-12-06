/* ==========================================================================
   工作台（紧凑版首页）：顶栏数据 / 题库 / 最近练习 / 题表 / 抽题 / 导入
   ========================================================================== */

(function () {
  const { TYPE_LABEL } = window.PB_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = PBUI.escapeHTML;

  const draw = { bankId: null, types: new Set(), scope: 'all', count: 10 };

  /* 原型演示开关：?empty=1 时强制四个区块进入空状态，方便验收 */
  const FORCE_EMPTY = new URLSearchParams(location.search).get('empty') === '1';

  const emptyBlock = (title, desc, action) => `
    <div class="empty empty--compact">
      <strong>${title}</strong>
      <p>${desc}</p>
      ${action || ''}
    </div>`;

  function relTime(ts) {
    const h = (Date.now() - ts) / 3600000;
    if (h < 0.5) return '刚刚';
    if (h < 24) return `${Math.round(h)} 小时前`;
    const d = Math.floor(h / 24);
    if (d === 1) return '昨天';
    if (d < 30) return `${d} 天前`;
    return `${Math.round(d / 30)} 个月前`;
  }

  /* ============================ 顶栏数据 ============================ */
  function renderStats() {
    const qs = FORCE_EMPTY ? [] : PB.allQuestions();
    const data = [
      ['题库', FORCE_EMPTY ? 0 : PB.allBanks().length],
      ['题目', qs.length],
      ['题表', FORCE_EMPTY ? 0 : PB.allSets().length],
      ['收藏', FORCE_EMPTY ? 0 : PB.starred.all().length]
    ];
    $('#wb-stats').innerHTML = data.map(([label, value], i) => {
      const sep = i ? '<span class="sep" aria-hidden="true">·</span>' : '';
      return `${sep}<div><dt>${label}</dt><dd>${value}</dd></div>`;
    }).join('');
  }

  /* ============================ 题库 ============================ */
  function renderBanks() {
    const banks = FORCE_EMPTY ? [] : PB.allBanks();
    $('#bank-count').textContent = banks.length;

    if (!banks.length) {
      $('#bank-list').innerHTML = emptyBlock(
        '还没有题库',
        '题库是题目的容器。先导入一批 JSON，题目会自动归入所选题库。',
        '<button class="btn btn-ghost btn-sm" data-empty-import>导入第一批题目</button>'
      );
      $('#bank-list').querySelector('[data-empty-import]')
        .addEventListener('click', () => { location.href = 'import.html'; });
      return;
    }

    $('#bank-list').innerHTML = banks.map((b) => {
      const qs = PB.bankQuestions(b.id);
      const c = PB.typeCounts(qs);
      return `
      <article class="bank-item">
        <div>
          <h3 title="${esc(b.name)}">${esc(b.name)}</h3>
          <div class="bank-item-meta">
            <span class="q">${qs.length} 题</span>
            <span class="sep">·</span>
            <span>单选 ${c.single}</span>
            <span class="sep">·</span>
            <span>多选 ${c.multiple}</span>
            <span class="sep">·</span>
            <span>判断 ${c.judge}</span>
            ${c.text ? `<span class="sep">·</span><span>填空 ${c.text}</span>` : ''}
          </div>
        </div>
        <div class="bank-item-actions">
          <button class="btn btn-ghost btn-xs" data-manage="${b.id}">管理 / 选题</button>
          <button class="btn btn-solid btn-xs" data-draw="${b.id}">抽题</button>
        </div>
      </article>`;
    }).join('');

    $('#bank-list').querySelectorAll('[data-manage]').forEach(btn => {
      btn.addEventListener('click', () => { location.href = `question.html?bank=${btn.dataset.manage}`; });
    });
    $('#bank-list').querySelectorAll('[data-draw]').forEach(btn => {
      btn.addEventListener('click', () => openDraw(btn.dataset.draw));
    });
  }

  /* ============================ 最近加入试题 ============================ */
  function renderRecent() {
    const list = FORCE_EMPTY ? [] : PB.allQuestions()
      .filter(q => q.addedAt)
      .sort((a, b) => b.addedAt - a.addedAt)
      .slice(0, 5);

    $('#recent-count').textContent = list.length;

    if (!list.length) {
      $('#recent-list').innerHTML = emptyBlock(
        '还没有新题加入',
        '用右上角的「导入」粘贴 JSON，新题会按时间排在最前面。',
        '<button class="btn btn-ghost btn-sm" data-empty-import>去导入</button>'
      );
      $('#recent-list').querySelector('[data-empty-import]')
        .addEventListener('click', () => { location.href = 'import.html'; });
      return;
    }

    $('#recent-list').innerHTML = list.map((q) => {
      const bank = PB.bankById(q.bank);
      return `
      <a class="recent-row" href="question.html?bank=${q.bank}&q=${encodeURIComponent(q.id)}">
        <span class="tag ${q.type === 'multiple' ? 'tag--accent' : ''}">${TYPE_LABEL[q.type]}</span>
        <span class="recent-stem" title="${esc(q.stem)}">${esc(q.stem)}</span>
        <span class="recent-meta mono">
          <span class="recent-bank">${esc(bank ? bank.name : q.bank)}</span>
          <span class="recent-time">· ${relTime(q.addedAt)}</span>
        </span>
      </a>`;
    }).join('');
  }

  /* ============================ 我的收藏 ============================ */
  function renderStars() {
    const ids = FORCE_EMPTY ? [] : PB.starred.all();
    /* 后收藏的排前面 */
    const list = PB.byIds([...ids].reverse()).slice(0, 5);

    $('#star-count').textContent = ids.length;

    if (!list.length) {
      $('#star-list').innerHTML = emptyBlock(
        '还没有收藏',
        '在题目详情右上角点「收藏」，常错的题就会堆在这里。',
        '<a class="btn btn-ghost btn-sm" href="question.html">去挑几道题</a>'
      );
      return;
    }

    $('#star-list').innerHTML = list.map((q) => {
      const bank = PB.bankById(q.bank);
      return `
      <a class="recent-row" href="question.html?bank=${q.bank}&q=${encodeURIComponent(q.id)}">
        <span class="tag ${q.type === 'multiple' ? 'tag--accent' : ''}">${TYPE_LABEL[q.type]}</span>
        <span class="recent-stem" title="${esc(q.stem)}">${esc(q.stem)}</span>
        <span class="recent-meta mono">${esc(bank ? bank.name : q.bank)}</span>
      </a>`;
    }).join('');
  }

  /* ============================ 最近练习 ============================ */
  function renderHistory() {
    const box = $('#history-list');
    const list = FORCE_EMPTY ? [] : PB_DATA.HISTORY;
    if (!list.length) {
      box.innerHTML = emptyBlock(
        '还没有练习记录',
        '抽几道题或整表刷一遍，完成后这里会留下答题卡与正确率。',
        '<a class="btn btn-ghost btn-sm" href="question.html">去挑几道题</a>'
      );
      return;
    }
    box.innerHTML = list.map((h) => {
      const rate = Math.round((h.correct / h.total) * 100);
      return `
      <div class="mini-row mini-row--hist" role="button" tabindex="0" data-hist-view="${h.id}"
        aria-label="回看 ${esc(h.name)} 的答题总结，已完成 ${h.done} / ${h.total} 题，正确率 ${rate}%">
        <span class="mini-name" title="${esc(h.name)}">${esc(h.name)}</span>
        <span class="mini-sub mono">${h.done}/${h.total}</span>
        <span class="mini-rate">${rate}%</span>
        <span class="mini-act">回看</span>
      </div>`;
    }).join('');

    box.querySelectorAll('[data-hist-view]').forEach(row => {
      const open = () => {
        const h = list.find(x => x.id === row.dataset.histView);
        /* 造一份与历史正确数吻合的结果，供总结页演示 */
        const qs = h.kind === 'set'
          ? PB.setQuestions(h.ref)
          : PB.bankQuestions(h.ref).slice(0, h.total);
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
      };
      row.addEventListener('click', open);
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    });
  }

  /* ============================ 题表 ============================ */
  function renderSets() {
    const box = $('#set-list');
    const sets = FORCE_EMPTY ? [] : PB.allSets();
    $('#set-count').textContent = sets.length;

    if (!sets.length) {
      box.innerHTML = emptyBlock(
        '还没有题表',
        '在题库里勾选题目，点「加入题表」就能把一组题打包，之后整表复刷。',
        '<a class="btn btn-ghost btn-sm" href="question.html">去选题建表</a>'
      );
      return;
    }
    box.innerHTML = sets.map((s) => {
      const n = PB.setQuestions(s.id).length;
      return `
      <button class="mini-row mini-row--set" data-set="${s.id}"
        aria-label="整表开刷 ${esc(s.name)}，共 ${n} 题">
        <span class="mini-badge">${n}</span>
        <span class="mini-name">${esc(s.name)}</span>
        <span class="mini-go">刷 →</span>
      </button>`;
    }).join('');

    box.querySelectorAll('[data-set]').forEach(row => {
      row.addEventListener('click', () => {
        const set = PB.setById(row.dataset.set);
        const qids = PB.setQuestions(set.id).map(q => q.id);
        if (!qids.length) { PBUI.toast('这张题表还是空的'); return; }
        PB.session.save({
          title: set.name,
          subtitle: '题表 · 整表练习',
          qids,
          mode: 'set',
          ref: set.id
        });
        location.href = 'practice.html';
      });
    });
  }

  /* ============================ 弹窗挂载 ============================ */
  function mountModals() {
    const html = `
    <div class="modal" id="modal-draw" hidden>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="draw-title">
        <div class="modal-head">
          <div>
            <h2 id="draw-title">抽题练习</h2>
            <p id="draw-sub"></p>
          </div>
          <button class="modal-close" data-close aria-label="关闭">✕</button>
        </div>
        <div class="modal-body">
          <div class="field">
            <span class="field-label">题型</span>
            <div class="draw-types" id="draw-types"></div>
          </div>
          <div class="field">
            <span class="field-label">范围</span>
            <div class="draw-types" id="draw-scope">
              <button class="chip" data-scope="all" aria-pressed="true">全部题目</button>
              <button class="chip" data-scope="star" aria-pressed="false">仅收藏</button>
              <button class="chip" data-scope="fresh" aria-pressed="false">仅未练习过</button>
            </div>
          </div>
          <div class="field">
            <span class="field-label">题量</span>
            <div class="draw-count" id="draw-count">
              <button class="chip" data-count="5" aria-pressed="false">5 道</button>
              <button class="chip" data-count="10" aria-pressed="true">10 道</button>
              <button class="chip" data-count="20" aria-pressed="false">20 道</button>
              <button class="chip" data-count="0" aria-pressed="false">全部</button>
            </div>
            <div class="range-row" style="margin-top:14px;">
              <input type="range" id="draw-range" min="1" max="10" value="10" aria-label="抽取题量">
              <output class="range-out" id="draw-out">10</output>
            </div>
          </div>
          <p class="modal-note" id="draw-pool"></p>
        </div>
        <div class="modal-foot">
          <span class="mono" style="font-size:.6875rem;color:var(--muted-2);">随机打乱顺序</span>
          <span class="spacer"></span>
          <button class="btn btn-ghost" data-close>取消</button>
          <button class="btn btn-accent" id="draw-start">开始练习</button>
        </div>
      </div>
    </div>

`;
    document.body.insertAdjacentHTML('beforeend', html);
  }

  /* ============================ 抽题逻辑 ============================ */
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
    const range = $('#draw-range');
    if (draw.count > pool.length) draw.count = pool.length;
    if (draw.count < 1) draw.count = Math.min(1, pool.length);
    range.max = Math.max(pool.length, 1);
    range.value = draw.count;
    $('#draw-out').textContent = draw.count;
    $('#draw-pool').textContent = pool.length
      ? `候选 ${pool.length} 题 · 将随机抽取 ${Math.min(draw.count, pool.length)} 题`
      : '当前条件下没有题目，换个题型或范围试试';
    const start = $('#draw-start');
    start.disabled = pool.length === 0;
    start.textContent = pool.length ? `开始练习（${Math.min(draw.count, pool.length)} 题）` : '无可抽题目';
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
      return `<button class="chip" data-type="${t}" aria-pressed="${on}"
        ${counts[t] ? '' : 'disabled style="opacity:.4"'}>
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
      btn.setAttribute('aria-pressed', btn.dataset.scope === 'all');
      btn.addEventListener('click', () => {
        draw.scope = btn.dataset.scope;
        $('#draw-scope').querySelectorAll('[data-scope]').forEach(b =>
          b.setAttribute('aria-pressed', b === btn));
        updatePool();
      });
    });

    $('#draw-count').querySelectorAll('[data-count]').forEach(btn => {
      btn.setAttribute('aria-pressed', btn.dataset.count === '10');
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.count);
        draw.count = n === 0 ? poolQuestions().length : n;
        $('#draw-count').querySelectorAll('[data-count]').forEach(b =>
          b.setAttribute('aria-pressed', b === btn));
        updatePool();
      });
    });

    updatePool();
    PBUI.openModal('modal-draw');
  }

  function startDraw() {
    const pool = poolQuestions();
    if (!pool.length) return;
    const picked = pool.slice().sort(() => Math.random() - 0.5).slice(0, draw.count);
    const bank = PB.bankById(draw.bankId);
    PB.session.save({
      title: `${bank.name} · 随机抽题`,
      subtitle: `${picked.length} 题 · 随机顺序`,
      qids: picked.map(q => q.id),
      mode: 'draw',
      ref: draw.bankId
    });
    location.href = 'practice.html';
  }

  /* ============================ 启动 ============================ */
  document.addEventListener('DOMContentLoaded', () => {
    mountModals();
    PBUI.bindModals();          /* 弹窗是后挂的，需要补一次事件绑定 */
    renderStats();
    renderBanks();
    renderRecent();
    renderHistory();
    renderSets();
    renderStars();
    $('#draw-start').addEventListener('click', startDraw);
    $('#draw-range').addEventListener('input', (e) => {
      draw.count = Number(e.target.value);
      $('#draw-count').querySelectorAll('[data-count]').forEach(b =>
        b.setAttribute('aria-pressed', 'false'));
      updatePool();
    });
  });
})();
