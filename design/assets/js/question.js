/* ==========================================================================
   题库浏览页：筛选 / 勾选 / 详情 / 导入 / 加入题表
   ========================================================================== */

(function () {
  const { BANKS, TYPE_LABEL } = window.PB_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = PBUI.escapeHTML;

  const state = {
    bank: 'all',
    set: '',
    type: '',
    keyword: '',
    picked: new Set(),
    activeId: null,
    deepLink: null,
    page: 1,
    pageSize: PB.pageSize.get()
  };

  let filtered = [];

  /* —————————— 初始化筛选控件 —————————— */
  function initFilters() {
    const params = new URLSearchParams(location.search);
    state.bank = params.get('bank') || 'all';
    state.deepLink = params.get('q');      /* 从首页「最近加入试题」直接定位到某题 */

    $('#f-bank').innerHTML =
      `<option value="all">全部题库</option>` +
      BANKS.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
    $('#f-bank').value = state.bank;

    $('#f-set').innerHTML =
      `<option value="">全部题表</option>` +
      PB.allSets().map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');

    $('#f-bank').addEventListener('change', e => { state.bank = e.target.value; apply(); });
    $('#f-set').addEventListener('change', e => { state.set = e.target.value; apply(); });
    $('#f-type').addEventListener('change', e => { state.type = e.target.value; apply(); });

    let timer;
    $('#f-keyword').addEventListener('input', e => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.keyword = e.target.value.trim(); apply(); }, 160);
    });

    $('#f-star-filter-wrap').textContent = '数据保存在 localStorage';
  }

  /* —————————— 过滤 —————————— */
  function apply() {
    let list = PB.allQuestions();
    if (state.bank !== 'all') list = list.filter(q => q.bank === state.bank);
    if (state.set) {
      const s = PB.setById(state.set);
      const ids = s ? s.qids : [];
      list = list.filter(q => ids.includes(q.id));
    }
    if (state.type) list = list.filter(q => q.type === state.type);
    if (state.keyword) {
      const k = state.keyword.toLowerCase();
      list = list.filter(q =>
        q.stem.toLowerCase().includes(k) || (q.analysis || '').toLowerCase().includes(k));
    }
    filtered = list;

    $('#total-count').textContent = list.length;
    $('#crumb').textContent = state.bank === 'all'
      ? '全部题库'
      : PB.bankById(state.bank).name;

    /* 深链题目若不在当前页，先把页码翻到它所在的那一页 */
    const target = state.deepLink && filtered.find(q => q.id === state.deepLink);
    if (target) {
      state.page = Math.floor(filtered.indexOf(target) / state.pageSize) + 1;
      state.deepLink = null;
    }

    renderList();

    /* 优先定位 URL 指定的题目，否则选中第一题，右侧面板不留空 */
    const initial = target
      || (filtered.length && !filtered.some(q => q.id === state.activeId) ? filtered[0] : null);

    if (initial) {
      state.activeId = initial.id;
      renderDetail(initial);
      const row = document.querySelector(`.qrow[data-id="${initial.id}"]`);
      if (row) {
        row.setAttribute('aria-selected', 'true');
        row.scrollIntoView({ block: 'nearest' });
      }
    }

    syncBar();
  }

  /* —————————— 列表（按页渲染） —————————— */
  const pageCount = () => Math.max(1, Math.ceil(filtered.length / state.pageSize));

  function renderList() {
    const box = $('#qlist');
    const empty = $('#qlist-empty');

    if (!filtered.length) {
      box.innerHTML = '';
      empty.hidden = false;
      $('#list-foot').hidden = true;
      renderDetail(null);
      return;
    }
    empty.hidden = true;

    /* 页数收敛：删除或筛选后当前页可能越界 */
    const pages = pageCount();
    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;

    const start = (state.page - 1) * state.pageSize;
    const rows = filtered.slice(start, start + state.pageSize);

    box.innerHTML = rows.map((q, i) => {
      const idx = start + i + 1;
      const bank = PB.bankById(q.bank);
      const setNames = PB.allSets().filter(s => s.qids.includes(q.id)).map(s => s.name);
      return `
      <div class="qrow" role="button" tabindex="0" data-id="${q.id}"
           aria-selected="${state.activeId === q.id}">
        <button class="check" role="checkbox" aria-checked="${state.picked.has(q.id)}"
                data-pick="${q.id}" aria-label="选择第 ${idx} 题">
          ${PBUI.ICON.check}
        </button>
        <span class="qrow-idx mono">${PBUI.pad2(idx)}</span>
        <div class="qrow-body">
          <p class="qrow-stem">${esc(q.stem)}</p>
          <div class="qrow-sub">
            <span class="tag ${q.type === 'multiple' ? 'tag--accent' : ''}">${TYPE_LABEL[q.type]}</span>
            <span class="tag">${esc(bank ? bank.name : q.bank)}</span>
            ${setNames.map(n => `<span class="tag tag--ok">${esc(n)}</span>`).join('')}
          </div>
        </div>
        <button class="qrow-star" data-star="${q.id}"
                aria-pressed="${PB.starred.has(q.id)}" aria-label="收藏此题">
          ${PB.starred.has(q.id) ? PBUI.ICON.starFill : PBUI.ICON.star}
        </button>
      </div>`;
    }).join('');

    box.querySelectorAll('.qrow').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-pick]')) return;
        if (e.target.closest('[data-star]')) return;
        selectRow(row.dataset.id);
      });
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectRow(row.dataset.id); }
      });
    });

    box.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePick(btn.dataset.pick);
      });
    });

    box.querySelectorAll('[data-star]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const on = PB.starred.toggle(btn.dataset.star);
        btn.setAttribute('aria-pressed', on);
        btn.innerHTML = on ? PBUI.ICON.starFill : PBUI.ICON.star;
        if (state.activeId === btn.dataset.star) renderDetail(PB.byId(state.activeId));
      });
    });

    renderFoot();
  }

  /* —————————— 分页器 —————————— */
  function renderFoot() {
    const foot = $('#list-foot');
    const total = filtered.length;
    if (!total) { foot.hidden = true; return; }
    foot.hidden = false;

    const pages = pageCount();
    const start = (state.page - 1) * state.pageSize + 1;
    const end = Math.min(state.page * state.pageSize, total);

    $('#page-info').textContent = `${start}–${end} / 共 ${total} 题`;
    $('#page-total').textContent = `/ ${pages}`;
    $('#page-size').value = String(state.pageSize);

    const input = $('#page-input');
    if (document.activeElement !== input) input.value = state.page;

    document.querySelector('[data-page="prev"]').disabled = state.page <= 1;
    document.querySelector('[data-page="next"]').disabled = state.page >= pages;
  }

  function gotoPage(n) {
    const next = Math.min(Math.max(1, n), pageCount());
    if (next !== state.page) {
      state.page = next;
      renderList();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      renderFoot();
    }
  }

  function bindPager() {
    $('#pager').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-page]');
      if (!btn) return;
      gotoPage(state.page + (btn.dataset.page === 'next' ? 1 : -1));
    });

    const input = $('#page-input');
    const commit = () => {
      const n = parseInt(input.value.replace(/\D/g, ''), 10);
      if (!n) { input.value = state.page; return; }
      gotoPage(n);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); input.blur(); }
    });
    input.addEventListener('change', commit);
    input.addEventListener('blur', () => {
      if (document.activeElement !== input) return;
      commit();
    });

    $('#page-size').addEventListener('change', (e) => {
      state.pageSize = Number(e.target.value) || 10;
      PB.pageSize.set(state.pageSize);
      state.page = 1;
      renderList();
    });
  }

  function selectRow(id) {
    state.activeId = id;
    document.querySelectorAll('.qrow').forEach(r =>
      r.setAttribute('aria-selected', r.dataset.id === id));
    renderDetail(PB.byId(id));
    if (window.innerWidth < 1024) {
      document.querySelector('.detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function togglePick(id) {
    if (state.picked.has(id)) state.picked.delete(id); else state.picked.add(id);
    const btn = document.querySelector(`[data-pick="${id}"]`);
    if (btn) btn.setAttribute('aria-checked', state.picked.has(id));
    syncBar();
  }

  function syncBar() {
    const n = state.picked.size;
    $('#picked-count').textContent = n;
    $('#ab-count').textContent = n;
    $('#btn-practice').disabled = n === 0;
    $('#btn-add-set').disabled = n === 0;
    $('#btn-delete').disabled = n === 0;
    $('#ab-hint').textContent = n === 0
      ? '勾选后可批量练习或存入题表'
      : `来自 ${new Set([...state.picked].map(id => PB.byId(id).bank)).size} 个题库`;
  }

  /* —————————— 详情 —————————— */
  function renderDetail(q) {
    const box = $('#detail');
    if (!q) {
      box.innerHTML = `<div class="detail-empty">从左侧点一道题，这里会显示题干、选项、答案与解析。</div>`;
      return;
    }
    const bank = PB.bankById(q.bank);
    const starred = PB.starred.has(q.id);
    box.innerHTML = `
      <div class="detail-head">
        <span class="tag ${q.type === 'multiple' ? 'tag--accent' : ''}">${TYPE_LABEL[q.type]}</span>
        <span class="tag">${esc(bank ? bank.name : q.bank)}</span>
        <span class="spacer" style="margin-left:auto"></span>
        <button class="star-btn" data-detail-edit="${q.id}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z" stroke-linejoin="round"/><path d="M13.5 6.5l4 4" stroke-linecap="round"/></svg>
          编辑
        </button>
        <button class="star-btn" data-detail-star="${q.id}" aria-pressed="${starred}">
          ${starred ? PBUI.ICON.starFill : PBUI.ICON.star} ${starred ? '已收藏' : '收藏'}
        </button>
      </div>
      <div class="detail-body">
        <p class="detail-stem">${esc(q.stem)}</p>
        <div class="detail-opts">
          ${q.options.map(o => `
            <div class="detail-opt ${q.answer.includes(o.k) ? 'is-answer' : ''}">
              <span class="k">${esc(o.k)}</span>
              <span>${esc(o.t)}</span>
            </div>`).join('')}
        </div>
        <div class="detail-block">
          <h4>正确答案</h4>
          <p class="detail-answer">${q.answer.join(' · ')}</p>
        </div>
        ${q.analysis ? `
        <div class="detail-block">
          <h4>解析</h4>
          <p class="detail-analysis">${esc(q.analysis)}</p>
        </div>` : ''}
      </div>`;

    box.querySelector('[data-detail-edit]').addEventListener('click', () => openEdit(PB.byId(q.id)));

    const star = box.querySelector('[data-detail-star]');
    star.addEventListener('click', () => {
      const on = PB.starred.toggle(q.id);
      renderDetail(q);
      const rowStar = document.querySelector(`[data-star="${q.id}"]`);
      if (rowStar) {
        rowStar.setAttribute('aria-pressed', on);
        rowStar.innerHTML = on ? PBUI.ICON.starFill : PBUI.ICON.star;
      }
    });
  }

  /* —————————— 批量动作 —————————— */
  function bindBulk() {
    $('#btn-select-all').addEventListener('click', () => {
      filtered.forEach(q => state.picked.add(q.id));
      document.querySelectorAll('[data-pick]').forEach(b =>
        b.setAttribute('aria-checked', 'true'));
      syncBar();
    });

    $('#btn-clear').addEventListener('click', () => {
      state.picked.clear();
      document.querySelectorAll('[data-pick]').forEach(b =>
        b.setAttribute('aria-checked', 'false'));
      syncBar();
    });

    /* 批量删除 */
    $('#btn-delete').addEventListener('click', async () => {
      const ids = filtered.filter(q => state.picked.has(q.id)).map(q => q.id);
      const targets = ids.length ? ids : [...state.picked];
      if (!targets.length) return;

      const ok = await PBUI.confirm({
        title: `删除 ${targets.length} 道题？`,
        body: '这些题会从题库、抽题范围与收藏中移除，删除后不可恢复。',
        confirmText: '删除',
        cancelText: '取消',
        danger: true
      });
      if (!ok) return;

      PB.deleteQuestions(targets);
      targets.forEach(id => state.picked.delete(id));
      if (targets.includes(state.activeId)) state.activeId = null;

      apply();
      PBUI.toast(`已删除 ${targets.length} 题`);
    });

    $('#btn-practice').addEventListener('click', () => {
      const ids = filtered.filter(q => state.picked.has(q.id)).map(q => q.id);
      if (!ids.length) return;
      PB.session.save({
        title: state.bank === 'all' ? '自选题目' : `${PB.bankById(state.bank).name} · 自选`,
        subtitle: `${ids.length} 题 · 按列表顺序`,
        qids: ids,
        mode: 'pick',
        ref: state.bank
      });
      location.href = 'practice.html';
    });

    /* 加入题表 */
    $('#btn-add-set').addEventListener('click', () => {
      $('#set-qcount').textContent = state.picked.size;
      $('#set-name').value = '';
      $('#btn-set-create').disabled = true;
      PBUI.openModal('modal-set');
      setTimeout(() => $('#set-name').focus(), 60);
    });

    $('#set-name').addEventListener('input', (e) => {
      $('#btn-set-create').disabled = !e.target.value.trim();
    });

    $('#btn-set-create').addEventListener('click', () => {
      const name = $('#set-name').value.trim();
      if (!name) return;
      const ids = filtered.filter(q => state.picked.has(q.id)).map(q => q.id);
      if (!ids.length) ids.push(...state.picked);
      PB.createSet(name, ids);
      PBUI.closeModal($('#modal-set'));
      PBUI.toast(`已创建题表「${name}」，共 ${ids.length} 题`);
      $('#f-set').innerHTML = `<option value="">全部题表</option>` +
        PB.allSets().map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
      renderList();
    });
  }

  /* —————————— 编辑试题 —————————— */
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const editState = { id: null, type: 'single', options: [], answers: new Set() };

  function openEdit(q) {
    if (!q) return;
    editState.id = q.id;
    editState.type = q.type;
    editState.options = q.options.map(o => ({ k: o.k, t: o.t }));
    editState.answers = new Set(q.answer);

    $('#edit-stem').value = q.stem;
    $('#edit-analysis').value = q.analysis || '';
    $('#edit-err').hidden = true;
    $('#edit-sub').textContent = `${PB.bankById(q.bank).name} · 修改会立即生效，只影响本机数据`;

    paintEditType();
    renderEditOpts();
    PBUI.openModal('modal-edit');
  }

  function paintEditType() {
    $('#edit-types').querySelectorAll('[data-etype]').forEach(b =>
      b.setAttribute('aria-pressed', b.dataset.etype === editState.type));
    /* 判断题选项固定为 正确/错误，不允许增删 */
    $('#edit-add-opt').style.display = editState.type === 'judge' ? 'none' : '';
  }

  function renderEditOpts() {
    const box = $('#edit-opts');
    const lock = editState.type === 'judge' || editState.options.length <= 2;

    box.innerHTML = editState.options.map(o => `
      <div class="edit-opt" data-k="${o.k}">
        <button class="edit-opt-mark" data-mark="${o.k}"
          aria-pressed="${editState.answers.has(o.k)}"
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
        const o = editState.options.find(x => x.k === inp.dataset.text);
        if (o) o.t = inp.value;
      });
    });

    box.querySelectorAll('[data-del]').forEach(b =>
      b.addEventListener('click', () => removeOption(b.dataset.del)));
  }

  function toggleMark(k) {
    if (editState.type === 'multiple') {
      if (editState.answers.has(k)) editState.answers.delete(k);
      else editState.answers.add(k);
    } else {
      editState.answers = new Set([k]);      /* 单选 / 判断：点一个即替换 */
    }
    renderEditOpts();
  }

  /* 选项键始终连续：A B C D E F */
  function rekey() {
    editState.options = editState.options.map((o, i) => ({ k: LETTERS[i], t: o.t }));
  }

  function setType(next) {
    if (next === editState.type) return;
    const oldKeys = editState.options.map(o => o.k);
    const answerIdx = [...editState.answers].map(k => oldKeys.indexOf(k)).filter(i => i > -1);

    editState.type = next;

    if (next === 'judge') {
      editState.options = [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }];
      const first = answerIdx.length && oldKeys[answerIdx[0]] === 'B' ? 'F' : 'T';
      editState.answers = new Set([first]);
    } else {
      rekey();
      editState.answers = new Set(
        answerIdx.map(i => LETTERS[i]).filter(Boolean).slice(0, next === 'single' ? 1 : 6)
      );
      if (!editState.answers.size && editState.options.length) {
        editState.answers = new Set([LETTERS[0]]);
      }
    }

    paintEditType();
    renderEditOpts();
  }

  function addOption() {
    if (editState.options.length >= LETTERS.length) { PBUI.toast('最多 6 个选项'); return; }
    const k = LETTERS[editState.options.length];
    editState.options.push({ k, t: '' });
    renderEditOpts();
    const inp = document.querySelector(`[data-text="${k}"]`);
    if (inp) inp.focus();
  }

  function removeOption(k) {
    if (editState.options.length <= 2) return;
    const idx = editState.options.findIndex(o => o.k === k);
    if (idx < 0) return;

    const oldKeys = editState.options.map(o => o.k);
    const kept = [...editState.answers]
      .map(a => oldKeys.indexOf(a))
      .filter(i => i > -1 && i !== idx)
      .map(i => (i > idx ? i - 1 : i));       /* 删除后索引左移 */

    editState.options.splice(idx, 1);
    rekey();
    editState.answers = new Set(kept.map(i => LETTERS[i]).filter(Boolean));
    renderEditOpts();
  }

  function saveEdit() {
    const stem = $('#edit-stem').value.trim();
    const analysis = $('#edit-analysis').value.trim();
    const err = $('#edit-err');
    const problems = [];

    if (!stem) problems.push('题干不能为空');
    const blankOpt = editState.options.find(o => !o.t.trim());
    if (blankOpt) problems.push(`选项 ${blankOpt.k} 的内容为空`);
    if (!editState.answers.size) problems.push('至少要选一个正确答案');
    if (editState.type === 'single' && editState.answers.size > 1) problems.push('单选题只能有一个答案');

    if (problems.length) {
      err.innerHTML = problems.map(p => '· ' + esc(p)).join('<br>');
      err.hidden = false;
      return;
    }

    const answer = editState.options.map(o => o.k).filter(k => editState.answers.has(k));

    PB.updateQuestion(editState.id, {
      type: editState.type,
      stem,
      analysis,
      options: editState.options.map(o => ({ k: o.k, t: o.t.trim() })),
      answer
    });

    PBUI.closeModal($('#modal-edit'));
    PBUI.toast('已保存修改');

    apply();
    const current = state.activeId && PB.byId(state.activeId);
    if (current && filtered.some(q => q.id === current.id)) renderDetail(current);
  }

  function bindEdit() {
    $('#edit-types').querySelectorAll('[data-etype]').forEach(b =>
      b.addEventListener('click', () => setType(b.dataset.etype)));
    $('#edit-add-opt').addEventListener('click', addOption);
    $('#edit-save').addEventListener('click', saveEdit);
  }

  /* —————————— 导入 —————————— */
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

  let parsed = null;

  function bindImport() {
    const modal = $('#modal-import');
    const text = $('#import-text');
    const errBox = $('#import-err');
    const preview = $('#import-preview');
    const previewWrap = $('#import-preview-wrap');
    const confirm = $('#btn-import-confirm');

    $('#btn-import').addEventListener('click', () => {
      errBox.hidden = true;
      PBUI.openModal(modal);
    });

    $('#btn-import-sample').addEventListener('click', () => {
      text.value = SAMPLE;
      doParse();
    });

    text.addEventListener('input', () => {
      parsed = null;
      confirm.disabled = true;
      previewWrap.hidden = true;
      errBox.hidden = true;
    });

    function doParse() {
      errBox.hidden = true;
      previewWrap.hidden = true;
      confirm.disabled = true;
      parsed = null;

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
        const type = item.type;
        if (!TYPE_LABEL[type]) { problems.push(`第 ${n} 条 type 非法（应为 single / multiple / judge）`); return; }
        if (!item.stem || typeof item.stem !== 'string') { problems.push(`第 ${n} 条缺少题干 stem`); return; }

        let options = Array.isArray(item.options) && item.options.length
          ? item.options
          : (type === 'judge' ? [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }] : null);
        if (!options) { problems.push(`第 ${n} 条缺少 options`); return; }
        const keys = options.map(o => o && o.k).filter(Boolean);
        if (keys.length !== options.length) { problems.push(`第 ${n} 条存在缺少 k 的选项`); return; }
        if (!Array.isArray(item.answer) || !item.answer.length) { problems.push(`第 ${n} 条缺少 answer 数组`); return; }
        if (!item.answer.every(a => keys.includes(a))) { problems.push(`第 ${n} 条 answer 含不存在的选项键`); return; }

        clean.push({
          type,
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

      parsed = clean;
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
      if (!parsed) return;
      const bankId = state.bank === 'all' ? 'net' : state.bank;
      const stamp = Date.now().toString(36);
      const toAdd = parsed.map((q, i) => Object.assign({}, q, {
        id: `${bankId}-imp-${stamp}-${i}`,
        bank: bankId,
        sets: [],
        addedAt: Date.now() - i
      }));
      PB.addQuestions(toAdd);
      PBUI.closeModal(modal);
      text.value = '';
      previewWrap.hidden = true;
      confirm.disabled = true;
      PBUI.toast(`已导入 ${toAdd.length} 题到「${PB.bankById(bankId).name}」`);
      apply();
    });
  }

  /* —————————— 启动 —————————— */
  document.addEventListener('DOMContentLoaded', () => {
    initFilters();
    apply();
    bindBulk();
    bindPager();
    bindEdit();
    bindImport();
  });
})();
