/* ==========================================================================
   总结页：结果答题卡 / 逐题对错回看 / 解析
   ========================================================================== */

(function () {
  const { TYPE_LABEL } = window.PB_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = PBUI.escapeHTML;

  const state = { result: null, questions: [], index: 0, status: {} };
  const TYPE_ORDER = ['single', 'multiple', 'judge', 'text'];

  function boot() {
    let r = PB.result.load();

    if (!r || !r.qids || !r.qids.length) {
      /* 直接打开页面时的演示兜底：造一份 9 题结果 */
      const qs = PB.bankQuestions('net').slice(0, 9);
      const answers = {};
      qs.forEach((q, i) => {
        if (i === 8) return;                                   /* 留一题未答 */
        if (i % 3 === 2) {
          const wrong = q.options.map(o => o.k).find(k => !q.answer.includes(k));
          answers[q.id] = [wrong];
        } else {
          answers[q.id] = q.answer.slice();
        }
      });
      r = {
        title: '计算机网络基础 · 随机抽题',
        qids: qs.map(q => q.id),
        answers,
        elapsedMs: 6 * 60000 + 24000,
        at: '演示数据',
        replay: { mode: 'draw', ref: 'net' }
      };
      PB.result.save(r);
      setTimeout(() => PBUI.toast('未检测到练习结果，已载入演示数据'), 400);
    }

    state.result = r;
    state.questions = PB.byIds(r.qids);
    state.index = 0;
    state.status = state.questions.map(q => {
      const picked = (r.answers && r.answers[q.id]) || [];
      if (!picked.length) return 'blank';
      return PB.isCorrect(q, picked) ? 'right' : 'wrong';
    });

    $('#s-title').textContent = r.title || '答题总结';

    const total = state.questions.length;
    const right = state.status.filter(s => s === 'right').length;
    const wrong = state.status.filter(s => s === 'wrong').length;
    const blank = state.status.filter(s => s === 'blank').length;

    $('#r-rate').textContent = Math.round((right / total) * 100);
    $('#r-ok').textContent = right;
    $('#r-err').textContent = wrong;
    $('#r-blank').textContent = blank;
    if (r.elapsedMs) {
      const m = Math.floor(r.elapsedMs / 60000);
      const s = Math.round((r.elapsedMs % 60000) / 1000);
      $('#r-time').textContent = `用时 ${m ? m + ' 分 ' : ''}${s} 秒 · ${r.at || ''}`;
    }

    renderSheet();
    renderQuestion();
    bind();
  }

  /* —————————— 结果答题卡 —————————— */
  function renderSheet() {
    const box = $('#cell-groups');
    const cell = (q, i) => {
      const st = state.status[i];
      const cur = i === state.index;
      return `<button class="cell ${cur ? 'is-current' : ''}" data-jump="${i}"
        data-state="${st === 'right' ? 'right' : st === 'wrong' ? 'wrong' : 'blank'}"
        aria-label="第 ${i + 1} 题 · ${st === 'right' ? '正确' : st === 'wrong' ? '错误' : '未答'}"
        aria-current="${cur}">${PBUI.pad2(i + 1)}</button>`;
    };

    /* 与刷题页一致：按题型分层 */
    const groups = TYPE_ORDER
      .map(type => ({
        type,
        items: state.questions.map((q, i) => ({ q, i })).filter(x => x.q.type === type)
      }))
      .filter(g => g.items.length);

    box.innerHTML = groups.map(g => `
      <div class="cell-group">
        <div class="cell-group-head">
          <span>${TYPE_LABEL[g.type]}</span>
          <span class="n">${g.items.length}</span>
        </div>
        <div class="cell-grid">${g.items.map(x => cell(x.q, x.i)).join('')}</div>
      </div>`).join('');

    box.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => goto(Number(btn.dataset.jump)));
    });
  }

  /* —————————— 逐题 —————————— */
  function renderQuestion() {
    const q = state.questions[state.index];
    const st = state.status[state.index];
    const picked = (state.result.answers && state.result.answers[q.id]) || [];
    const total = state.questions.length;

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

    const optClass = (k) => {
      const isAnswer = q.answer.includes(k);
      const isPicked = picked.includes(k);
      if (isAnswer && isPicked) return 'is-right';
      if (isAnswer) return 'is-right';
      if (isPicked) return 'is-wrong';
      return '';
    };
    const optMark = (k) => {
      const isAnswer = q.answer.includes(k);
      const isPicked = picked.includes(k);
      if (isAnswer && isPicked) return '你的答案';
      if (isAnswer) return '正确答案';
      if (isPicked) return '你的答案';
      return '';
    };

    const verdict = st === 'right'
      ? { cls: 'verdict--right', label: '正确', text: '' }
      : st === 'wrong'
        ? { cls: 'verdict--wrong', label: '错误', text: '再顺一遍解析，下次别再踩。' }
        : { cls: 'verdict--blank', label: '未作答', text: '这题空着交卷了。' };

    const isText = q.type === 'text';
    const pickText = picked.length ? picked.join(' · ') : '—';

    $('#q-body').innerHTML = `
      <p class="stem">${esc(q.stem)}</p>
      <p class="stem-hint">${TYPE_LABEL[q.type]} · 正确答案 ${q.answer.join(' · ')}</p>

      ${isText ? `
        <div class="fill-review">
          <span class="fill-review-label mono">你的作答</span>
          <p class="fill-review-text ${picked.length ? '' : 'is-blank'}">${picked.length ? esc(picked[0]) : '未作答'}</p>
        </div>` : `
      <div class="opts opts--two">
        ${q.options.map(o => `
          <div class="opt ${optClass(o.k)}" aria-checked="false">
            <span class="k">${esc(o.k)}</span>
            <span class="t">${esc(o.t)}</span>
            <span class="mark mono">${optMark(o.k)}</span>
          </div>`).join('')}
      </div>`}

      <div class="verdict ${verdict.cls}">
        <span class="badge">${verdict.label}</span>
        <span>你的答案 <span class="ans ${isText ? 'ans--text' : ''}">${esc(pickText)}</span></span>
        <span style="color:var(--muted-2)">/</span>
        <span>正确答案 <span class="ans ${isText ? 'ans--text' : ''}">${esc(q.answer.join(' · '))}</span></span>
        ${verdict.text ? `<span style="color:var(--muted);margin-left:auto">${esc(verdict.text)}</span>` : ''}
      </div>

      ${q.analysis ? `
      <div class="explain">
        <h4>解析</h4>
        <p>${esc(q.analysis)}</p>
      </div>` : ''}
    `;

    const last = state.index === total - 1;
    $('#btn-prev').disabled = state.index === 0;
    $('#btn-next').textContent = last ? '回到第一题' : '下一题';
  }

  function goto(i) {
    if (i < 0 || i >= state.questions.length) return;
    state.index = i;
    renderSheet();
    renderQuestion();
    if (window.innerWidth < 960) {
      document.querySelector('.qpanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* —————————— 顶部动作 —————————— */
  function bind() {
    $('#btn-prev').addEventListener('click', () => goto(state.index - 1));
    $('#btn-next').addEventListener('click', () => {
      goto(state.index === state.questions.length - 1 ? 0 : state.index + 1);
    });

    $('#btn-home').addEventListener('click', () => { location.href = 'index.html'; });

    $('#btn-replay').addEventListener('click', () => {
      PB.session.save({
        title: state.result.title,
        subtitle: '重新刷题',
        qids: state.questions.map(q => q.id),
        mode: 'replay',
        ref: state.result.replay ? state.result.replay.ref : ''
      });
      location.href = 'practice.html';
    });

    $('#btn-add-set').addEventListener('click', async () => {
      const name = await PBUI.prompt({
        title: '加入题表',
        body: `把本次 ${state.questions.length} 道题存成一张新题表，方便以后整表复刷。`,
        placeholder: '例如：这轮错得最多的'
      });
      if (!name) return;
      PB.createSet(name, state.questions.map(q => q.id));
      PBUI.toast(`已创建题表「${name}」`);
    });

    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); goto(state.index - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goto(state.index + 1); }
    });
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
