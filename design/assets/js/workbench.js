/* ==========================================================================
   工作台（紧凑版首页）：顶栏数据 / 题库 / 最近练习 / 题表 / 抽题 / 导入
   ========================================================================== */

(function () {
  const { BANKS, TYPE_LABEL } = window.PB_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = PBUI.escapeHTML;

  const draw = { bankId: null, types: new Set(), scope: 'all', count: 10 };
  let parsedImport = null;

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
      ['题库', FORCE_EMPTY ? 0 : BANKS.length],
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
    const banks = FORCE_EMPTY ? [] : BANKS;
    $('#bank-count').textContent = banks.length;

    if (!banks.length) {
      $('#bank-list').innerHTML = emptyBlock(
        '还没有题库',
        '题库是题目的容器。先导入一批 JSON，题目会自动归入所选题库。',
        '<button class="btn btn-ghost btn-sm" data-empty-import>导入第一批题目</button>'
      );
      $('#bank-list').querySelector('[data-empty-import]')
        .addEventListener('click', () => $('#btn-import').click());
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
        .addEventListener('click', () => $('#btn-import').click());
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

    <div class="modal" id="modal-import" hidden>
      <div class="modal-card modal-card--wide" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <div class="modal-head">
          <div>
            <h2 id="import-title">导入试题</h2>
            <p>粘贴 JSON 数组，先预览再入库。type 取 single / multiple / judge。</p>
          </div>
          <button class="modal-close" data-close aria-label="关闭">✕</button>
        </div>
        <div class="modal-body">
          <label class="field">
            <span class="field-label">导入到题库</span>
            <select class="select" id="import-bank"></select>
          </label>
          <div class="field">
            <span class="field-label">JSON 数据</span>
            <textarea class="textarea" id="import-text" spellcheck="false"
              placeholder='[{ "type": "single", "stem": "题干", "options": [{ "k": "A", "t": "选项" }], "answer": ["A"], "analysis": "解析" }]'></textarea>
          </div>
          <div class="import-err" id="import-err" hidden></div>
          <div id="import-preview-wrap" hidden>
            <span class="field-label" style="display:block;margin-bottom:8px;">预览 · 将导入 <b id="import-n">0</b> 题</span>
            <div class="import-preview" id="import-preview"></div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-quiet btn-sm" id="btn-import-sample">填入示例</button>
          <span class="spacer"></span>
          <button class="btn btn-ghost" data-close>取消</button>
          <button class="btn btn-ghost" id="btn-import-parse">解析预览</button>
          <button class="btn btn-solid" id="btn-import-confirm" disabled>确认入库</button>
        </div>
      </div>
    </div>`;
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

  /* ============================ 导入逻辑 ============================ */
  const SAMPLE = JSON.stringify([{
    type: 'single',
    stem: 'HTTP 状态码 404 表示什么？',
    options: [
      { k: 'A', t: '请求成功' },
      { k: 'B', t: '资源不存在' },
      { k: 'C', t: '服务器内部错误' },
      { k: 'D', t: '权限不足' }
    ],
    answer: ['B'],
    analysis: '404 Not Found 表示服务器能响应，但找不到对应资源；403 才是权限不足。'
  }], null, 2);

  function bindImport() {
    const modal = $('#modal-import');
    const text = $('#import-text');
    const errBox = $('#import-err');
    const preview = $('#import-preview');
    const previewWrap = $('#import-preview-wrap');
    const confirm = $('#btn-import-confirm');

    $('#import-bank').innerHTML = BANKS.map(b =>
      `<option value="${b.id}">${esc(b.name)}</option>`).join('');

    $('#btn-import').addEventListener('click', () => {
      errBox.hidden = true;
      PBUI.openModal(modal);
    });

    $('#btn-import-sample').addEventListener('click', () => {
      text.value = SAMPLE;
      doParse();
    });

    text.addEventListener('input', () => {
      parsedImport = null;
      confirm.disabled = true;
      previewWrap.hidden = true;
      errBox.hidden = true;
    });

    function doParse() {
      errBox.hidden = true;
      previewWrap.hidden = true;
      confirm.disabled = true;
      parsedImport = null;

      let raw;
      try {
        raw = JSON.parse(text.value.trim());
      } catch (e) {
        errBox.textContent = 'JSON 解析失败：' + e.message;
        errBox.hidden = false;
        return;
      }
      if (!Array.isArray(raw)) raw = [raw];

      const problems = [];
      const clean = [];

      raw.forEach((item, i) => {
        const n = i + 1;
        if (!item || typeof item !== 'object') { problems.push(`第 ${n} 条不是对象`); return; }
        if (!TYPE_LABEL[item.type]) { problems.push(`第 ${n} 条 type 非法（single / multiple / judge）`); return; }
        if (!item.stem || typeof item.stem !== 'string') { problems.push(`第 ${n} 条缺少题干 stem`); return; }

        const options = Array.isArray(item.options) && item.options.length
          ? item.options
          : (item.type === 'judge' ? [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }] : null);
        if (!options) { problems.push(`第 ${n} 条缺少 options`); return; }

        const keys = options.map(o => o && o.k).filter(Boolean);
        if (keys.length !== options.length) { problems.push(`第 ${n} 条存在缺少 k 的选项`); return; }
        if (!Array.isArray(item.answer) || !item.answer.length) { problems.push(`第 ${n} 条缺少 answer 数组`); return; }
        if (!item.answer.every(a => keys.includes(a))) { problems.push(`第 ${n} 条 answer 含不存在的选项键`); return; }

        clean.push({
          type: item.type,
          stem: item.stem.trim(),
          options: options.map(o => ({ k: String(o.k), t: String(o.t || '') })),
          answer: item.answer.map(String),
          analysis: item.analysis ? String(item.analysis) : ''
        });
      });

      if (problems.length) {
        errBox.innerHTML = problems.slice(0, 6).map(p => '· ' + esc(p)).join('<br>') +
          (problems.length > 6 ? `<br>· 另有 ${problems.length - 6} 条问题…` : '');
        errBox.hidden = false;
      }
      if (!clean.length) return;

      parsedImport = clean;
      $('#import-n').textContent = clean.length;
      preview.innerHTML = clean.map((q, i) => `
        <div class="import-row">
          <span class="idx mono">${PBUI.pad2(i + 1)}</span>
          <span class="txt" title="${esc(q.stem)}">${esc(q.stem)}</span>
          <span class="tag">${TYPE_LABEL[q.type]}</span>
        </div>`).join('');
      previewWrap.hidden = false;
      confirm.disabled = false;
      confirm.textContent = `确认入库（${clean.length} 题）`;
    }

    $('#btn-import-parse').addEventListener('click', doParse);

    confirm.addEventListener('click', () => {
      if (!parsedImport) return;
      const bankId = $('#import-bank').value || 'net';
      const stamp = Date.now().toString(36);
      const toAdd = parsedImport.map((q, i) => Object.assign({}, q, {
        id: `${bankId}-imp-${stamp}-${i}`,
        bank: bankId,
        sets: [],
        addedAt: Date.now() - i          /* 同批导入按顺序微差，保证顺序稳定 */
      }));
      PB.addQuestions(toAdd);
      PBUI.closeModal(modal);
      text.value = '';
      previewWrap.hidden = true;
      confirm.disabled = true;
      confirm.textContent = '确认入库';
      PBUI.toast(`已导入 ${toAdd.length} 题到「${PB.bankById(bankId).name}」`);
      renderBanks();
      renderStats();
    });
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
    bindImport();
    $('#draw-start').addEventListener('click', startDraw);
    $('#draw-range').addEventListener('input', (e) => {
      draw.count = Number(e.target.value);
      $('#draw-count').querySelectorAll('[data-count]').forEach(b =>
        b.setAttribute('aria-pressed', 'false'));
      updatePool();
    });
  });
})();
