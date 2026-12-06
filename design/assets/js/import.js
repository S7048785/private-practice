/* ==========================================================================
   导入试题页：JSON 批量 / 手动单题 → 待导入清单 → 一次性入库
   ========================================================================== */

(function () {
  const { TYPE_LABEL } = window.PB_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = PBUI.escapeHTML;
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

  const state = { tab: 'json', target: null, pending: [] };

  /* 手动录入的表单状态 */
  const manual = {
    type: 'single',
    options: [{ k: 'A', t: '' }, { k: 'B', t: '' }, { k: 'C', t: '' }, { k: 'D', t: '' }],
    answers: new Set()
  };

  const emptyBlock = (title, desc) => `
    <div class="empty empty--compact">
      <strong>${title}</strong>
      <p>${desc}</p>
    </div>`;

  /* ============================ 目标题库 ============================ */
  function initTarget() {
    const want = new URLSearchParams(location.search).get('bank');
    const banks = PB.allBanks();
    state.target = banks.some(b => b.id === want) ? want : (banks[0] ? banks[0].id : null);
    renderBanks();
  }

  function renderBanks() {
    const banks = PB.allBanks();
    $('#target-bank').innerHTML = banks.map(b =>
      `<option value="${b.id}">${esc(b.name)}${b.custom ? '（本地新建）' : ''}</option>`).join('');
    if (state.target) $('#target-bank').value = state.target;
    renderTargetMeta();
  }

  function renderTargetMeta() {
    const bank = PB.bankById(state.target);
    $('#target-meta').textContent = bank
      ? `该题库现有 ${PB.bankQuestions(bank.id).length} 题`
      : '还没有题库，先新建一个';
  }

  /* ============================ 待导入 ============================ */
  function renderPending() {
    const list = $('#pending-list');
    const n = state.pending.length;

    $('#pending-count').textContent = n;
    $('#m-count').textContent = `待导入 ${n} 题`;
    $('#btn-commit').textContent = `导入 ${n} 题`;
    $('#btn-commit').disabled = n === 0;
    $('#btn-commit').hidden = n === 0;      /* 没东西可导时不留一个按不动的按钮 */
    $('#btn-clear-pending').hidden = n === 0;

    if (!n) {
      list.innerHTML = emptyBlock('待导入为空', '用左侧任一方式加入题目，确认无误后再点导入。');
      return;
    }

    list.innerHTML = state.pending.map((q, i) => `
      <div class="pending-row">
        <span class="tag ${q.type === 'multiple' ? 'tag--accent' : ''}">${TYPE_LABEL[q.type]}</span>
        <span class="pending-stem" title="${esc(q.stem)}">${esc(q.stem)}</span>
        <button class="pending-del" data-remove="${i}" aria-label="移出第 ${i + 1} 题">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke-linecap="round"/></svg>
        </button>
      </div>`).join('');

    list.querySelectorAll('[data-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pending.splice(Number(btn.dataset.remove), 1);
        renderPending();
      });
    });
  }

  function hideDone() { $('#import-done').hidden = true; }

  function commit() {
    const bank = PB.bankById(state.target);
    if (!bank || !state.pending.length) return;

    const stamp = Date.now().toString(36);
    const items = state.pending.map((q, i) => ({
      type: q.type,
      stem: q.stem,
      options: q.options,
      answer: q.answer,
      analysis: q.analysis,
      id: `${bank.id}-imp-${stamp}-${i}`,
      bank: bank.id,
      sets: [],
      addedAt: Date.now() - i        /* 同批导入按顺序微差，保证列表顺序稳定 */
    }));

    PB.addQuestions(items);
    state.pending = [];
    renderPending();
    renderTargetMeta();

    $('#done-text').textContent = `已导入 ${items.length} 题到「${bank.name}」。`;
    $('#done-view').href = `question.html?bank=${bank.id}`;
    $('#import-done').hidden = false;

    PBUI.toast(`已导入 ${items.length} 题`);
  }

  /* ============================ JSON 批量 ============================ */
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

  function parseJSON() {
    const errBox = $('#json-err');
    const text = $('#json-text').value.trim();
    errBox.hidden = true;

    let raw;
    try {
      raw = JSON.parse(text);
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
      if (!TYPE_LABEL[item.type]) { problems.push(`第 ${n} 条 type 非法（single / multiple / judge / text）`); return; }
      if (!item.stem || typeof item.stem !== 'string') { problems.push(`第 ${n} 条缺少题干 stem`); return; }

      /* 判断题可省略 options（自动补正确/错误），填空题没有选项 */
      const options = Array.isArray(item.options) && item.options.length
        ? item.options
        : (item.type === 'judge'
            ? [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }]
            : (item.type === 'text' ? [] : null));
      if (!options) { problems.push(`第 ${n} 条缺少 options`); return; }

      const keys = options.map(o => o && o.k).filter(Boolean);
      if (keys.length !== options.length) { problems.push(`第 ${n} 条存在缺少 k 的选项`); return; }

      if (!Array.isArray(item.answer) || !item.answer.length) { problems.push(`第 ${n} 条缺少 answer 数组`); return; }

      if (item.type === 'text') {
        if (!String(item.answer[0] || '').trim()) { problems.push(`第 ${n} 条填空题的 answer 为空`); return; }
      } else if (!item.answer.every(a => keys.includes(a))) {
        problems.push(`第 ${n} 条 answer 含不存在的选项键`); return;
      }

      clean.push({
        type: item.type,
        stem: item.stem.trim(),
        options: options.map(o => ({ k: String(o.k), t: String(o.t || '').trim() })),
        answer: item.answer.map(String),
        analysis: item.analysis ? String(item.analysis).trim() : ''
      });
    });

    if (problems.length) {
      errBox.innerHTML = problems.slice(0, 6).map(p => '· ' + esc(p)).join('<br>') +
        (problems.length > 6 ? `<br>· 另有 ${problems.length - 6} 条问题…` : '');
      errBox.hidden = false;
    }

    if (!clean.length) return;

    state.pending = clean;          /* 解析结果替换待导入列表，避免重复点击叠加 */
    renderPending();
    hideDone();
    PBUI.toast(`已解析 ${clean.length} 题，加入待导入`);
  }

  /* ============================ 手动单题 ============================ */
  function paintType() {
    $('#m-types').querySelectorAll('[data-etype]').forEach(b =>
      b.setAttribute('aria-pressed', b.dataset.etype === manual.type));
    $('#m-add-opt').style.display = manual.type === 'judge' ? 'none' : '';
  }

  function renderOpts() {
    const box = $('#m-opts');
    const lock = manual.type === 'judge' || manual.options.length <= 2;

    box.innerHTML = manual.options.map(o => `
      <div class="edit-opt" data-k="${o.k}">
        <button class="edit-opt-mark" data-mark="${o.k}"
          aria-pressed="${manual.answers.has(o.k)}"
          aria-label="把 ${o.k} 设为正确答案">${o.k}</button>
        <input class="input" data-text="${o.k}" value="${esc(o.t)}" placeholder="选项内容">
        <button class="edit-opt-del" data-del="${o.k}" aria-label="删除选项 ${o.k}" ${lock ? 'hidden' : ''}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke-linecap="round"/></svg>
        </button>
      </div>`).join('');

    box.querySelectorAll('[data-mark]').forEach(b =>
      b.addEventListener('click', () => toggleMark(b.dataset.mark)));

    box.querySelectorAll('[data-text]').forEach(inp => {
      inp.addEventListener('input', () => {
        const o = manual.options.find(x => x.k === inp.dataset.text);
        if (o) o.t = inp.value;
      });
    });

    box.querySelectorAll('[data-del]').forEach(b =>
      b.addEventListener('click', () => removeOption(b.dataset.del)));
  }

  function toggleMark(k) {
    if (manual.type === 'multiple') {
      if (manual.answers.has(k)) manual.answers.delete(k);
      else manual.answers.add(k);
    } else {
      manual.answers = new Set([k]);
    }
    renderOpts();
  }

  function rekey() {
    manual.options = manual.options.map((o, i) => ({ k: LETTERS[i], t: o.t }));
  }

  function setType(next) {
    if (next === manual.type) return;
    const oldKeys = manual.options.map(o => o.k);
    const answerIdx = [...manual.answers].map(k => oldKeys.indexOf(k)).filter(i => i > -1);

    manual.type = next;

    if (next === 'judge') {
      manual.options = [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }];
      manual.answers = new Set([answerIdx.length && oldKeys[answerIdx[0]] === 'B' ? 'F' : 'T']);
    } else {
      rekey();
      manual.answers = new Set(
        answerIdx.map(i => LETTERS[i]).filter(Boolean).slice(0, next === 'single' ? 1 : 6)
      );
    }

    paintType();
    renderOpts();
  }

  function addOption() {
    if (manual.options.length >= LETTERS.length) { PBUI.toast('最多 6 个选项'); return; }
    const k = LETTERS[manual.options.length];
    manual.options.push({ k, t: '' });
    renderOpts();
    const inp = document.querySelector(`[data-text="${k}"]`);
    if (inp) inp.focus();
  }

  function removeOption(k) {
    if (manual.options.length <= 2) return;
    const idx = manual.options.findIndex(o => o.k === k);
    if (idx < 0) return;

    const oldKeys = manual.options.map(o => o.k);
    const kept = [...manual.answers]
      .map(a => oldKeys.indexOf(a))
      .filter(i => i > -1 && i !== idx)
      .map(i => (i > idx ? i - 1 : i));

    manual.options.splice(idx, 1);
    rekey();
    manual.answers = new Set(kept.map(i => LETTERS[i]).filter(Boolean));
    renderOpts();
  }

  function resetManual() {
    manual.answers = new Set();
    manual.options = manual.type === 'judge'
      ? [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }]
      : [{ k: 'A', t: '' }, { k: 'B', t: '' }, { k: 'C', t: '' }, { k: 'D', t: '' }];
    $('#m-stem').value = '';
    $('#m-analysis').value = '';
    $('#m-err').hidden = true;
    renderOpts();
  }

  function addManual() {
    const errBox = $('#m-err');
    const stem = $('#m-stem').value.trim();
    const analysis = $('#m-analysis').value.trim();
    const problems = [];

    if (!stem) problems.push('题干不能为空');
    const blank = manual.options.find(o => !o.t.trim());
    if (blank) problems.push(`选项 ${blank.k} 的内容为空`);
    if (!manual.answers.size) problems.push('至少要选一个正确答案');
    if (manual.type === 'single' && manual.answers.size > 1) problems.push('单选题只能有一个答案');

    if (problems.length) {
      errBox.innerHTML = problems.map(p => '· ' + esc(p)).join('<br>');
      errBox.hidden = false;
      return;
    }

    state.pending.push({
      type: manual.type,
      stem,
      analysis,
      options: manual.options.map(o => ({ k: o.k, t: o.t.trim() })),
      answer: manual.options.map(o => o.k).filter(k => manual.answers.has(k))
    });

    resetManual();
    renderPending();
    hideDone();
    PBUI.toast('已加入待导入');
  }

  /* ============================ 绑定 ============================ */
  function bindTabs() {
    document.querySelectorAll('.imp-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.tab;
        document.querySelectorAll('.imp-tab').forEach(b =>
          b.setAttribute('aria-selected', b === btn));
        $('#pane-json').hidden = state.tab !== 'json';
        $('#pane-manual').hidden = state.tab !== 'manual';
      });
    });
  }

  function bind() {
    bindTabs();

    /* JSON */
    $('#btn-sample').addEventListener('click', () => {
      $('#json-text').value = SAMPLE;
      $('#json-text').focus();
    });
    $('#btn-clear-text').addEventListener('click', () => {
      $('#json-text').value = '';
      $('#json-err').hidden = true;
    });
    $('#btn-parse').addEventListener('click', parseJSON);

    /* 手动 */
    $('#m-types').querySelectorAll('[data-etype]').forEach(b =>
      b.addEventListener('click', () => setType(b.dataset.etype)));
    $('#m-add-opt').addEventListener('click', addOption);
    $('#m-add').addEventListener('click', addManual);
    $('#m-reset').addEventListener('click', resetManual);

    /* 目标题库 */
    $('#target-bank').addEventListener('change', (e) => {
      state.target = e.target.value;
      renderTargetMeta();
    });
    $('#btn-new-bank').addEventListener('click', () => {
      const form = $('#newbank-form');
      form.hidden = !form.hidden;
      if (!form.hidden) $('#newbank-name').focus();
    });
    const createBank = () => {
      const name = $('#newbank-name').value.trim();
      if (!name) { $('#newbank-name').focus(); return; }
      const bank = PB.createBank(name);
      state.target = bank.id;
      $('#newbank-name').value = '';
      $('#newbank-form').hidden = true;
      renderBanks();
      PBUI.toast(`已创建题库「${bank.name}」`);
    };
    $('#newbank-create').addEventListener('click', createBank);
    $('#newbank-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); createBank(); }
    });

    /* 待导入 */
    $('#btn-clear-pending').addEventListener('click', () => {
      state.pending = [];
      renderPending();
      hideDone();
    });
    $('#btn-commit').addEventListener('click', commit);
  }

  /* ============================ 启动 ============================ */
  document.addEventListener('DOMContentLoaded', () => {
    initTarget();
    paintType();
    renderOpts();
    renderPending();
    bind();
  });
})();
