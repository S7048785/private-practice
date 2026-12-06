/* ==========================================================================
   练习簿 · 本地状态层
   原型用 localStorage / sessionStorage 模拟后端；接口形态与真实 API 对齐
   ========================================================================== */

window.PB = (function () {
  const D = window.PB_DATA;
  const K = {
    theme: 'pb.theme',
    starred: 'pb.starred',
    sets: 'pb.sets',
    imported: 'pb.imported',
    session: 'pb.session',
    result: 'pb.result',
    practiced: 'pb.practiced',
    deleted: 'pb.deleted',
    banks: 'pb.banks',
    edits: 'pb.edits',
    pageSize: 'pb.pageSize'
  };

  const read = (store, key, fallback) => {
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  };
  const write = (store, key, value) => {
    try { store.setItem(key, JSON.stringify(value)); } catch (e) { /* 隐私模式忽略 */ }
  };

  /* —————————— 主题 —————————— */
  const theme = {
    get() {
      const stored = localStorage.getItem(K.theme);
      if (stored) return stored;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    },
    set(v) {
      localStorage.setItem(K.theme, v);
      document.documentElement.dataset.theme = v;
    },
    toggle() {
      const next = theme.get() === 'dark' ? 'light' : 'dark';
      theme.set(next);
      return next;
    }
  };

  /* —————————— 收藏 —————————— */
  const starred = {
    all: () => read(localStorage, K.starred, []),
    has: (id) => starred.all().includes(id),
    toggle(id) {
      const list = starred.all();
      const i = list.indexOf(id);
      if (i > -1) list.splice(i, 1); else list.push(id);
      write(localStorage, K.starred, list);
      return i === -1;
    }
  };

  /* —————————— 题目（内置 + 用户导入 − 已删除 + 编辑覆盖） —————————— */
  function allQuestions() {
    const imported = read(localStorage, K.imported, []);
    const deleted = read(localStorage, K.deleted, []);
    const edits = read(localStorage, K.edits, {});
    return D.QUESTIONS.concat(imported)
      .filter(q => !deleted.includes(q.id))
      .map(q => {
        const patch = edits[q.id];
        if (!patch) return q;
        /* 覆盖时锁住 id / bank / addedAt，避免编辑把归属改坏 */
        return Object.assign({}, q, patch, { id: q.id, bank: q.bank, addedAt: q.addedAt });
      });
  }
  const byId = (id) => allQuestions().find(q => q.id === id);
  const byIds = (ids) => ids.map(byId).filter(Boolean);

  function addQuestions(list) {
    const imported = read(localStorage, K.imported, []);
    write(localStorage, K.imported, imported.concat(list));
  }

  /* 删除：内置题不能从源数组里拿掉，用一份删除名单兜住 */
  function deleteQuestions(ids) {
    const deleted = read(localStorage, K.deleted, []);
    ids.forEach(id => { if (!deleted.includes(id)) deleted.push(id); });
    write(localStorage, K.deleted, deleted);

    const st = starred.all().filter(id => !ids.includes(id));
    write(localStorage, K.starred, st);
  }

  /* 编辑：同样用覆盖表，内置题与导入题一视同仁 */
  function updateQuestion(id, patch) {
    const edits = read(localStorage, K.edits, {});
    edits[id] = Object.assign({}, edits[id], patch);
    write(localStorage, K.edits, edits);
  }

  /* 每页条数偏好 */
  const pageSize = {
    get: () => Number(localStorage.getItem(K.pageSize)) || 10,
    set: (n) => localStorage.setItem(K.pageSize, String(n))
  };

  /* —————————— 题表 —————————— */
  function allSets() {
    const custom = read(localStorage, K.sets, []);
    return D.SETS.concat(custom);
  }
  const setById = (id) => allSets().find(s => s.id === id);

  function createSet(name, qids) {
    const custom = read(localStorage, K.sets, []);
    const set = {
      id: 'set-' + Date.now().toString(36),
      name,
      note: '本地新建 · ' + new Date().toLocaleDateString('zh-CN'),
      tab: 'CUSTOM',
      qids
    };
    custom.push(set);
    write(localStorage, K.sets, custom);
    return set;
  }

  /* —————————— 题库（内置 + 本地新建） —————————— */
  function allBanks() {
    return D.BANKS.concat(read(localStorage, K.banks, []));
  }

  function createBank(name) {
    const custom = read(localStorage, K.banks, []);
    const bank = {
      id: 'bank-' + Date.now().toString(36),
      name: name.trim(),
      desc: '本地新建题库',
      tone: 'ink',
      custom: true
    };
    custom.push(bank);
    write(localStorage, K.banks, custom);
    return bank;
  }

  const bankById = (id) => allBanks().find(b => b.id === id);
  const bankQuestions = (bankId) => allQuestions().filter(q => q.bank === bankId);
  const setQuestions = (setId) => {
    const s = setById(setId);
    return s ? byIds(s.qids) : [];
  };

  function typeCounts(list) {
    return list.reduce((acc, q) => {
      acc[q.type] = (acc[q.type] || 0) + 1;
      return acc;
    }, { single: 0, multiple: 0, judge: 0, text: 0 });
  }

  /* —————————— 练习过的题目（用于「仅未练习」抽题） —————————— */
  const practiced = {
    all: () => read(localStorage, K.practiced, []),
    add(ids) {
      const list = practiced.all();
      ids.forEach(id => { if (!list.includes(id)) list.push(id); });
      write(localStorage, K.practiced, list);
    }
  };

  /* —————————— 练习会话 —————————— */
  const session = {
    save(payload) { write(sessionStorage, K.session, payload); },
    load() { return read(sessionStorage, K.session, null); },
    clear() { sessionStorage.removeItem(K.session); }
  };

  /* —————————— 练习结果 —————————— */
  const result = {
    save(payload) { write(sessionStorage, K.result, payload); },
    load() { return read(sessionStorage, K.result, null); }
  };

  /* —————————— 判分 —————————— */
  const normalize = (ans) => (ans || []).slice().sort().join('|');

  /* 填空题比对：忽略大小写、空白与全角/半角差异 */
  function normalizeText(str) {
    return String(str == null ? '' : str)
      .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/\u3000/g, ' ')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  function isCorrect(question, picked) {
    if (!picked || !picked.length) return false;
    if (question.type === 'text') {
      return normalizeText(question.answer[0]) === normalizeText(picked[0]);
    }
    return normalize(question.answer) === normalize(picked);
  }

  return {
    theme, starred,
    allQuestions, byId, byIds, addQuestions, deleteQuestions, updateQuestion, pageSize,
    allSets, setById, createSet,
    bankById, allBanks, createBank, bankQuestions, setQuestions, typeCounts,
    session, result, isCorrect, normalize, normalizeText,
    practiced
  };
})();
