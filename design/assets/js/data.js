/* ==========================================================================
   练习簿 · 原型数据
   纯静态 mock：题库 / 题目 / 题表 / 历史练习
   真实项目中这一层由后端 API 提供，字形与结构保持一致
   ========================================================================== */

window.PB_DATA = (function () {
  const BANKS = [
    { id: 'net', name: '计算机网络基础', desc: 'TCP/IP、HTTP、子网划分与拥塞控制', tone: 'accent' },
    { id: 'ds',  name: '数据结构与算法', desc: '线性表、树、图与复杂度分析',       tone: 'ok' },
    { id: 'os',  name: '操作系统原理',   desc: '进程线程、内存管理、文件系统与调度', tone: 'ink' }
  ];

  /* p.type: single 单选 / multiple 多选 / judge 判断
     p.answer: 选项键数组（判断题为 ['T'] / ['F']） */
  const QUESTIONS = [
    /* ———————————————— 计算机网络 ———————————————— */
    {
      id: 'net-01', bank: 'net', type: 'single',
      stem: 'HTTP 响应状态码 301 表示下列哪一种语义？',
      options: [
        { k: 'A', t: '请求成功，响应体中包含结果' },
        { k: 'B', t: '资源已永久移动到新位置' },
        { k: 'C', t: '资源临时移动，客户端下次仍应使用原地址' },
        { k: 'D', t: '服务器内部错误，无法完成请求' }
      ],
      answer: ['B'],
      analysis: '301 Moved Permanently 表示资源被永久重定向，客户端应更新书签与链接；302 Found 才是临时重定向，304 表示资源未修改（协商缓存命中）。',
      sets: ['set-1']
    },
    {
      id: 'net-02', bank: 'net', type: 'single',
      stem: 'TCP 建立连接时采用三次握手，其最主要目的是什么？',
      options: [
        { k: 'A', t: '提高数据传输速率' },
        { k: 'B', t: '确认双方的收发能力都正常，并同步初始序列号' },
        { k: 'C', t: '避免 IP 地址冲突' },
        { k: 'D', t: '对传输数据进行加密' }
      ],
      answer: ['B'],
      analysis: '三次握手让双方各自确认「我能发、你能收」，同时交换并确认初始序列号 ISN，为可靠传输与去重提供基准。两次握手无法让服务端确认客户端已收到自己的 SYN。',
      sets: []
    },
    {
      id: 'net-03', bank: 'net', type: 'multiple',
      stem: '下列属于传输层协议的有哪些？（多选）',
      options: [
        { k: 'A', t: 'TCP' },
        { k: 'B', t: 'UDP' },
        { k: 'C', t: 'ICMP' },
        { k: 'D', t: 'ARP' }
      ],
      answer: ['A', 'B'],
      analysis: 'TCP 与 UDP 位于传输层。ICMP 属于网络层协议（用于差错与控制报文），ARP 用于 IP 到 MAC 的地址解析，工作在链路层与网络层之间。',
      sets: ['set-1']
    },
    {
      id: 'net-04', bank: 'net', type: 'judge',
      stem: 'UDP 协议提供可靠传输，丢失的报文会自动重传。',
      options: [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }],
      answer: ['F'],
      analysis: 'UDP 是无连接、不可靠的数据报协议，不保证顺序、不重传、不做拥塞控制；可靠性需要由应用层自行实现（如 QUIC 在 UDP 之上重建了可靠传输）。',
      sets: ['set-2']
    },
    {
      id: 'net-05', bank: 'net', type: 'single',
      stem: '子网掩码为 255.255.255.192 时，每个子网可用主机地址数量是多少？',
      options: [
        { k: 'A', t: '62' },
        { k: 'B', t: '64' },
        { k: 'C', t: '30' },
        { k: 'D', t: '126' }
      ],
      answer: ['A'],
      analysis: '192 的二进制为 11000000，主机位 6 位，地址总数 2^6 = 64，扣除网络地址与广播地址后可用 62 个。',
      sets: ['set-2']
    },
    {
      id: 'net-06', bank: 'net', type: 'multiple',
      stem: '相比 HTTP/1.1，HTTP/2 引入的改进包括哪些？（多选）',
      options: [
        { k: 'A', t: '二进制分帧与多路复用' },
        { k: 'B', t: '头部压缩（HPACK）' },
        { k: 'C', t: '服务端推送' },
        { k: 'D', t: '默认强制加密传输' }
      ],
      answer: ['A', 'B', 'C'],
      analysis: 'HTTP/2 的核心改进是二进制分帧、多路复用、HPACK 头部压缩与服务端推送。它并不强制 TLS——虽然浏览器实现中 h2 基本只在 TLS 上提供。',
      sets: ['set-1']
    },
    {
      id: 'net-07', bank: 'net', type: 'single',
      stem: 'TCP 拥塞控制中，触发「快重传」的条件是什么？',
      options: [
        { k: 'A', t: '重传定时器超时' },
        { k: 'B', t: '连续收到三个重复的 ACK' },
        { k: 'C', t: '接收窗口变为 0' },
        { k: 'D', t: '收到带 RST 标志的报文' }
      ],
      answer: ['B'],
      analysis: '收到 3 个重复 ACK 说明某个报文很可能丢失，但后续报文已到达，此时立即重传而不等超时，并进入快恢复阶段把拥塞窗口减半。',
      sets: []
    },
    {
      id: 'net-08', bank: 'net', type: 'judge',
      stem: 'DNS 查询默认使用 UDP 53 端口，在响应被截断时会切换到 TCP。',
      options: [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }],
      answer: ['T'],
      analysis: '常规查询走 UDP 以降低开销；当响应超过 512 字节（或 EDNS0 协商的上限）被置 TC 标志时，解析器会改用 TCP 重试，区域传送也使用 TCP。',
      sets: ['set-2']
    },
    {
      id: 'net-09', bank: 'net', type: 'single',
      stem: 'OSI 七层模型中，自下而上第三层是什么？',
      options: [
        { k: 'A', t: '数据链路层' },
        { k: 'B', t: '网络层' },
        { k: 'C', t: '传输层' },
        { k: 'D', t: '会话层' }
      ],
      answer: ['B'],
      analysis: '自下而上依次为：物理层、数据链路层、网络层、传输层、会话层、表示层、应用层。第三层网络层负责寻址与路由。',
      sets: []
    },
    {
      id: 'net-10', bank: 'net', type: 'multiple',
      stem: '下列地址中属于私有 IP 地址的有哪些？（多选）',
      options: [
        { k: 'A', t: '10.0.0.1' },
        { k: 'B', t: '172.16.0.1' },
        { k: 'C', t: '192.168.1.1' },
        { k: 'D', t: '172.32.0.1' }
      ],
      answer: ['A', 'B', 'C'],
      analysis: 'RFC 1918 规定私有地址段为 10.0.0.0/8、172.16.0.0/12、192.168.0.0/16。172.32.0.1 已超出 172.16–172.31 的范围，属于公网地址。',
      sets: ['set-2']
    },
    {
      id: 'net-11', bank: 'net', type: 'text',
      stem: 'IPv4 地址的长度是 ____ 位。',
      options: [],
      answer: ['32'],
      analysis: 'IPv4 地址由 4 个字节组成，共 32 位；IPv6 才是 128 位。',
      sets: []
    },
    {
      id: 'net-12', bank: 'net', type: 'text',
      stem: 'HTTP 协议默认使用的端口号是 ____。',
      options: [],
      answer: ['80'],
      analysis: 'HTTP 默认 80，HTTPS 默认 443。',
      sets: []
    },

    /* ———————————————— 数据结构与算法 ———————————————— */
    {
      id: 'ds-01', bank: 'ds', type: 'single',
      stem: '快速排序在平均情况下的时间复杂度是多少？',
      options: [
        { k: 'A', t: 'O(n)' },
        { k: 'B', t: 'O(n log n)' },
        { k: 'C', t: 'O(n²)' },
        { k: 'D', t: 'O(log n)' }
      ],
      answer: ['B'],
      analysis: '平均与最优为 O(n log n)，每次划分近似均分时递归深度 log n、每层代价 O(n)；最坏情况（已排序且取端点为枢轴）退化为 O(n²)。',
      sets: ['set-3']
    },
    {
      id: 'ds-02', bank: 'ds', type: 'judge',
      stem: '对二叉搜索树进行中序遍历，可以得到一个有序序列。',
      options: [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }],
      answer: ['T'],
      analysis: '中序（左-根-右）恰好按 key 递增访问，这是 BST 的核心性质，也是验证一棵树是否为合法 BST 的常用手段。',
      sets: []
    },
    {
      id: 'ds-03', bank: 'ds', type: 'single',
      stem: '栈这种数据结构的基本特点是？',
      options: [
        { k: 'A', t: '先进先出' },
        { k: 'B', t: '后进先出' },
        { k: 'C', t: '随机存取' },
        { k: 'D', t: '按优先级出队' }
      ],
      answer: ['B'],
      analysis: '栈只在同一端（栈顶）插入与删除，因此后进先出。函数调用栈、括号匹配、表达式求值都依赖这一特性。',
      sets: ['set-3']
    },
    {
      id: 'ds-04', bank: 'ds', type: 'multiple',
      stem: '下列排序算法中属于稳定排序的有哪些？（多选）',
      options: [
        { k: 'A', t: '冒泡排序' },
        { k: 'B', t: '归并排序' },
        { k: 'C', t: '快速排序' },
        { k: 'D', t: '插入排序' }
      ],
      answer: ['A', 'B', 'D'],
      analysis: '稳定性指相等元素的相对次序在排序后保持不变。冒泡、插入、归并都是稳定的；快速排序在交换过程中会打乱相等元素次序，通常不保证稳定。',
      sets: ['set-1']
    },
    {
      id: 'ds-05', bank: 'ds', type: 'single',
      stem: '下列哪一项不属于哈希冲突的常见解决方法？',
      options: [
        { k: 'A', t: '链地址法' },
        { k: 'B', t: '开放定址法' },
        { k: 'C', t: '再哈希法' },
        { k: 'D', t: '二分查找法' }
      ],
      answer: ['D'],
      analysis: '冲突处理分闭散列（开放定址、再哈希）与开散列（链地址、公共溢出区）。二分查找要求序列有序，与哈希冲突无关。',
      sets: []
    },
    {
      id: 'ds-06', bank: 'ds', type: 'single',
      stem: '含 n 个结点的完全二叉树，其高度（层数）为？',
      options: [
        { k: 'A', t: '⌊log₂n⌋ + 1' },
        { k: 'B', t: '⌈log₂n⌉ - 1' },
        { k: 'C', t: 'n / 2' },
        { k: 'D', t: '√n' }
      ],
      answer: ['A'],
      analysis: '完全二叉树按层编号，第 k 层最多 2^(k-1) 个结点；n 个结点刚好落在第 ⌊log₂n⌋+1 层。',
      sets: ['set-3']
    },
    {
      id: 'ds-07', bank: 'ds', type: 'multiple',
      stem: '下列属于图的遍历方式的有哪些？（多选）',
      options: [
        { k: 'A', t: '深度优先遍历（DFS）' },
        { k: 'B', t: '广度优先遍历（BFS）' },
        { k: 'C', t: '拓扑排序' },
        { k: 'D', t: 'Dijkstra 算法' }
      ],
      answer: ['A', 'B'],
      analysis: 'DFS 与 BFS 是两种基本遍历策略。拓扑排序是建立在有向无环图上的偏序求解（常借 DFS 或入度法实现），Dijkstra 是最短路算法，二者不属于遍历本身。',
      sets: []
    },
    {
      id: 'ds-08', bank: 'ds', type: 'judge',
      stem: '单链表支持 O(1) 时间的随机访问。',
      options: [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }],
      answer: ['F'],
      analysis: '链表只能顺着指针依次访问，随机访问第 k 个元素是 O(k)；O(1) 随机访问是数组（顺序表）的特性。',
      sets: ['set-3']
    },
    {
      id: 'ds-09', bank: 'ds', type: 'text',
      stem: '对含 n 个元素的有序表做二分查找，时间复杂度是 ____。',
      options: [],
      answer: ['O(log n)'],
      analysis: '每次比较把区间折半，最多比较 ⌈log₂n⌉ 次，因此是 O(log n)。',
      sets: []
    },

    /* ———————————————— 操作系统 ———————————————— */
    {
      id: 'os-01', bank: 'os', type: 'single',
      stem: '进程与线程最根本的区别是什么？',
      options: [
        { k: 'A', t: '进程一定比线程慢' },
        { k: 'B', t: '进程拥有独立的地址空间，线程共享所属进程的地址空间' },
        { k: 'C', t: '线程不能被调度' },
        { k: 'D', t: '进程只能有一个线程' }
      ],
      answer: ['B'],
      analysis: '进程是资源分配的基本单位，拥有独立虚拟地址空间；线程是调度的基本单位，同进程内线程共享代码段、数据段与打开的文件，仅私有栈与寄存器上下文。',
      sets: ['set-1']
    },
    {
      id: 'os-02', bank: 'os', type: 'multiple',
      stem: '下列情形中会引起进程切换的有哪些？（多选）',
      options: [
        { k: 'A', t: '时间片用完' },
        { k: 'B', t: '进程等待 I/O 而阻塞' },
        { k: 'C', t: '更高优先级的进程变为就绪' },
        { k: 'D', t: '进程执行了一次算术运算' }
      ],
      answer: ['A', 'B', 'C'],
      analysis: '切换发生在「运行态让出 CPU」时：时间片耗尽、主动/被动阻塞、被更高优先级抢占。纯计算属于正常执行，不触发调度。',
      sets: []
    },
    {
      id: 'os-03', bank: 'os', type: 'judge',
      stem: '死锁的四个必要条件之一是「资源可剥夺」。',
      options: [{ k: 'T', t: '正确' }, { k: 'F', t: '错误' }],
      answer: ['F'],
      analysis: '四个必要条件是：互斥、请求并保持、不可剥夺、循环等待。「不可剥夺」才是条件，可剥夺意味着可以抢回资源，反而不易死锁。',
      sets: ['set-1']
    },
    {
      id: 'os-04', bank: 'os', type: 'single',
      stem: '下列页面置换算法中，可能出现 Belady 异常的是？',
      options: [
        { k: 'A', t: 'LRU' },
        { k: 'B', t: 'FIFO' },
        { k: 'C', t: 'OPT' },
        { k: 'D', t: 'Clock' }
      ],
      answer: ['B'],
      analysis: '',
      sets: []
    },
    {
      id: 'os-05', bank: 'os', type: 'single',
      stem: '下列哪一项不能引起用户态到内核态的切换？',
      options: [
        { k: 'A', t: '系统调用' },
        { k: 'B', t: '缺页中断' },
        { k: 'C', t: '时钟中断' },
        { k: 'D', t: '用户态执行普通算术指令' }
      ],
      answer: ['D'],
      analysis: '陷入内核只有三条路径：系统调用、异常（如缺页）、外部中断（如时钟）。普通用户态指令不改变特权级。',
      sets: []
    },
    {
      id: 'os-06', bank: 'os', type: 'multiple',
      stem: '虚拟内存技术带来的好处包括哪些？（多选）',
      options: [
        { k: 'A', t: '让进程可使用大于物理内存的地址空间' },
        { k: 'B', t: '实现进程间的内存隔离与保护' },
        { k: 'C', t: '便于代码段与文件页的共享' },
        { k: 'D', t: '直接提升 CPU 主频' }
      ],
      answer: ['A', 'B', 'C'],
      analysis: '虚拟内存提供更大的地址空间、页级保护与共享映射，并支持按需调页。CPU 主频由硬件决定，与内存管理无关。',
      sets: []
    }
  ];

  const SETS = [
    { id: 'set-1', name: '易错题 · 第一轮', note: '跨 3 个题库的错题集合', tab: 'MIXED', qids: ['net-01', 'net-03', 'net-06', 'ds-04', 'os-01', 'os-03'] },
    { id: 'set-2', name: '网络协议速记', note: '考前 20 分钟速刷', tab: 'NET', qids: ['net-04', 'net-05', 'net-08', 'net-10'] },
    { id: 'set-3', name: '复杂度与结构专项', note: '算法基础巩固', tab: 'DS', qids: ['ds-01', 'ds-03', 'ds-06', 'ds-08'] }
  ];

  const HISTORY = [
    { id: 'h1', name: '易错题 · 第一轮', kind: 'set', ref: 'set-1', done: 6, total: 6, correct: 4, at: '今天 16:20' },
    { id: 'h2', name: '计算机网络基础 · 随机抽题', kind: 'draw', ref: 'net', done: 10, total: 10, correct: 7, at: '昨天 21:40' },
    { id: 'h3', name: '数据结构与算法 · 随机抽题', kind: 'draw', ref: 'ds', done: 8, total: 10, correct: 5, at: '12 月 4 日' }
  ];

  const TYPE_LABEL = { single: '单选', multiple: '多选', judge: '判断', text: '填空' };

  /* 原型：为内置题目伪造「加入时间」，供首页「最近加入试题」排序。
     真实项目中由后端返回 createdAt；用户导入的题目会用当前时间。 */
  const RECENT_IDS = ['os-06', 'ds-08', 'net-10', 'net-06', 'ds-04'];
  const NOW = Date.now();
  QUESTIONS.forEach((q, i) => {
    const rank = RECENT_IDS.indexOf(q.id);
    q.addedAt = rank > -1
      ? NOW - (rank + 1) * 4.5 * 3600 * 1000        /* 5 条最近的：4.5h 一档 */
      : NOW - (30 + i) * 24 * 3600 * 1000;          /* 其余：一个月以前 */
  });

  return { BANKS, QUESTIONS, SETS, HISTORY, TYPE_LABEL };
})();
