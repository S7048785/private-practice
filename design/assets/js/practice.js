/* ==========================================================================
   刷题页：答题卡 / 选项交互 / 交卷
   ========================================================================== */

(function () {
  const { TYPE_LABEL } = window.PB_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = PBUI.escapeHTML;

  const state = {
    session: null,
    questions: [],
    answers: {},
    index: 0
  };

  const TYPE_HINT = {
    single: '单选 · 选择 1 项',
    multiple: '多选 · 可选多项，全部选对才得分',
    judge: '判断 · 正确或错误'
  };

  /* —————————— 载入会话 —————————— */
  function boot() {
    let s = PB.session.load();

    if (!s || !s.qids || !s.qids.length) {
      /* 直接打开页面时的演示兜底 */
      const demo = PB.bankQuestions('net').slice(0, 10);
      s = {
        title: '计算机网络基础 · 随机抽题',
        subtitle: '演示数据',
        qids: demo.map(q => q.id),
        mode: 'draw',
        ref: 'net'
      };
      PB.session.save(s);
      setTimeout(() => PBUI.toast('未检测到练习会话，已载入演示题目'), 400);
    }

    state.session = s;
    state.questions = PB.byIds(s.qids);
    state.answers = s.answers || {};
    if (!s.startedAt) { s.startedAt = Date.now(); PB.session.save(s); }

    if (!state.questions.length) {
      PBUI.toast('题目已失效，正在返回首页');
      setTimeout(() => location.href = 'index.html', 900);
      return;
    }

    $('#p-title').textContent = s.title || '练习中';
    $('#p-total').textContent = state.questions.length;
    render();
    bind();
  }

  /* —————————— 渲染 —————————— */
  function render() {
    renderSheet();
    renderQuestion();
    renderProgress();
  }

  function renderProgress() {
    const total = state.questions.length;
    const done = Object.keys(state.answers).filter(id => state.answers[id].length).length;
    $('#p-cur').textContent = state.index + 1;
    $('#p-done').textContent = done;
    $('#s-done').textContent = done;
    $('#s-left').textContent = total - done;
    $('#p-bar').style.width = (done / total) * 100 + '%';
  }

  function renderSheet() {
    const grid = $('#cell-grid');
    grid.innerHTML = state.questions.map((q, i) => {
      const answered = (state.answers[q.id] || []).length > 0;
      const cur = i === state.index;
      return `<button class="cell" data-jump="${i}"
        data-state="${cur ? 'current' : answered ? 'answered' : 'idle'}"
        data-answered="${answered}"
        aria-label="第 ${i + 1} 题${answered ? '，已答' : '，未答'}"
        aria-current="${cur}">${PBUI.pad2(i + 1)}</button>`;
    }).join('');

    grid.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => goto(Number(btn.dataset.jump)));
    });
  }

  function renderQuestion() {
    const q = state.questions[state.index];
    const total = state.questions.length;
    const picked = state.answers[q.id] || [];

    $('#q-index').textContent = `第 ${PBUI.pad2(state.index + 1)} 题 / 共 ${total}`;
    $('#q-type').textContent = TYPE_LABEL[q.type];

    const star = $('#q-star');
    const starred = PB.starred.has(q.id);
    star.setAttribute('aria-pressed', starred);
    star.innerHTML = `${starred ? PBUI.ICON.starFill : PBUI.ICON.star} ${starred ? '已收藏' : '收藏'}`;
    star.onclick = () => {
      const on = PB.starred.toggle(q.id);
      star.setAttribute('aria-pressed', on);
      star.innerHTML = `${on ? PBUI.ICON.starFill : PBUI.ICON.star} ${on ? '已收藏' : '收藏'}`;
    };

    const multi = q.type === 'multiple';
    $('#q-body').innerHTML = `
      <p class="stem">${esc(q.stem)}</p>
      <p class="stem-hint">${TYPE_HINT[q.type]}</p>
      <div class="opts" role="${multi ? 'group' : 'radiogroup'}" aria-label="选项">
        ${q.options.map(o => `
          <button class="opt" data-k="${esc(o.k)}"
            role="${multi ? 'checkbox' : 'radio'}"
            aria-checked="${picked.includes(o.k)}">
            <span class="k">${esc(o.k)}</span>
            <span class="t">${esc(o.t)}</span>
            <span class="mark mono">已选</span>
          </button>`).join('')}
      </div>`;

    $('#q-body').querySelectorAll('[data-k]').forEach((btn) => {
      btn.addEventListener('click', () => pick(btn.dataset.k));
    });

    const last = state.index === total - 1;
    $('#btn-prev').disabled = state.index === 0;
    $('#btn-next').textContent = last ? '完成并交卷' : '下一题';
  }

  /* —————————— 交互 —————————— */
  function pick(k) {
    const q = state.questions[state.index];
    const cur = state.answers[q.id] || [];
    let next;

    if (q.type === 'multiple') {
      next = cur.includes(k) ? cur.filter(x => x !== k) : cur.concat(k);
    } else {
      next = cur.includes(k) ? [] : [k];      /* 再点一次取消，便于改主意 */
    }

    state.answers[q.id] = next;
    persist();

    $('#q-body').querySelectorAll('[data-k]').forEach((btn) => {
      btn.setAttribute('aria-checked', next.includes(btn.dataset.k));
    });
    renderSheet();
    renderProgress();
  }

  function persist() {
    const s = Object.assign({}, state.session, { answers: state.answers });
    state.session = s;
    PB.session.save(s);
  }

  function goto(i) {
    if (i < 0 || i >= state.questions.length) return;
    state.index = i;
    render();
    if (window.innerWidth < 960) {
      document.querySelector('.qpanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* —————————— 交卷 / 退出 —————————— */
  async function submit() {
    const total = state.questions.length;
    const done = Object.keys(state.answers).filter(id => state.answers[id].length).length;
    const left = total - done;

    if (left > 0) {
      const ok = await PBUI.confirm({
        title: `还有 ${left} 题未作答`,
        body: '未作答的题目会记为错误。确定现在交卷吗？',
        confirmText: '仍然交卷',
        cancelText: '回去继续'
      });
      if (!ok) return;
    }

    PB.result.save({
      title: state.session.title,
      subtitle: state.session.subtitle,
      qids: state.questions.map(q => q.id),
      answers: state.answers,
      elapsedMs: Date.now() - (state.session.startedAt || Date.now()),
      at: new Date().toLocaleString('zh-CN', { hour12: false }).slice(5, 16),
      replay: { mode: state.session.mode, ref: state.session.ref }
    });
    PB.practiced.add(state.questions.map(q => q.id));
    PB.session.clear();
    location.href = 'summary.html';
  }

  async function exit() {
    const ok = await PBUI.confirm({
      title: '退出本次练习？',
      body: '已作答的内容会保留在浏览器中，但本次练习不会计入总结。',
      confirmText: '退出',
      cancelText: '继续练习',
      danger: true
    });
    if (!ok) return;
    PB.session.clear();
    location.href = 'index.html';
  }

  function bind() {
    $('#btn-prev').addEventListener('click', () => goto(state.index - 1));
    $('#btn-next').addEventListener('click', () => {
      if (state.index === state.questions.length - 1) submit();
      else goto(state.index + 1);
    });
    $('#btn-submit').addEventListener('click', submit);
    $('#btn-exit').addEventListener('click', exit);

    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); goto(state.index - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goto(state.index + 1); }
      if (/^[1-9]$/.test(e.key)) {
        const q = state.questions[state.index];
        const opt = q.options[Number(e.key) - 1];
        if (opt) pick(opt.k);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
