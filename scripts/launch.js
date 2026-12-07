#!/usr/bin/env bun
/**
 * 一键启动：有产物就跑产物，没有就先构建，就绪后打开浏览器。
 *
 * 为什么用 JS 而不是 cmd 写：判断产物、探测端口、轮询 /health、开浏览器
 * 这些在 bat 里要靠 netstat/findstr/ping 拼凑，错误处理也很难写清楚。
 *
 * 用法：
 *   bun scripts/launch.js              跑已有产物（缺产物才构建）
 *   bun scripts/launch.js --build      强制重建前端 + 后端
 *   bun scripts/launch.js --port=9930  换端口（默认 9901 / PORT）
 *   bun scripts/launch.js --no-browser 不开浏览器（NO_BROWSER=1 等效）
 */
import { existsSync } from 'node:fs'
import net from 'node:net'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '..')
const SERVER_DIR = join(ROOT, 'server')
const DIST_FILE = join(SERVER_DIR, 'dist', 'index.js')
const PUBLIC_INDEX = join(SERVER_DIR, 'public', 'index.html')

function usage() {
  console.log(`用法：
  bun scripts/launch.js [--build] [--port=9901] [--no-browser]

  --build        强制重新构建前端 + 后端
  --port=N       服务端口（默认取环境变量 PORT，再默认 9901）
  --no-browser   启动后不打开浏览器`)
}

const options = { build: false, browser: true, port: Number(process.env.PORT ?? 9901) }

for (const raw of process.argv.slice(2)) {
  // 兼容旧写法 start.bat /build：双击时参数是原样传进来的
  const arg = raw.replace(/^\//, '--')
  if (arg === '--build' || arg === '-b') options.build = true
  else if (arg === '--no-browser') options.browser = false
  else if (arg.startsWith('--port=')) options.port = Number(arg.slice('--port='.length))
  else if (arg === '--help' || arg === '-h') {
    usage()
    process.exit(0)
  } else {
    console.error(`未知参数：${raw}\n`)
    usage()
    process.exit(1)
  }
}

if (process.env.NO_BROWSER === '1') options.browser = false

const { port } = options
if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  console.error(`[ERROR] 端口不合法：${port}`)
  process.exit(1)
}

const url = `http://localhost:${port}`

/** 端口上有没有人监听（只探 TCP，不关心对方是谁） */
function portOpen() {
  return new Promise((resolve_) => {
    const socket = net.connect({ port, host: '127.0.0.1' })
    socket.setTimeout(500)
    socket.once('connect', () => {
      socket.destroy()
      resolve_(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve_(false)
    })
    socket.once('error', () => resolve_(false))
  })
}

/** 这个端口上跑的到底是不是本服务 */
async function ourServiceUp() {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1000) })
    if (!res.ok) return false
    const body = await res.json()
    return body?.ok === true && body?.data?.status === 'ok'
  } catch {
    return false
  }
}

function openBrowser(target) {
  try {
    if (process.platform === 'win32') {
      Bun.spawn(['rundll32', 'url.dll,FileProtocolHandler', target], { stdout: 'ignore', stderr: 'ignore' })
    } else if (process.platform === 'darwin') {
      Bun.spawn(['open', target], { stdout: 'ignore', stderr: 'ignore' })
    } else {
      Bun.spawn(['xdg-open', target], { stdout: 'ignore', stderr: 'ignore' })
    }
  } catch {
    // 开不了浏览器不影响服务
  }
}

async function waitForHealth(timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await ourServiceUp()) return true
    await Bun.sleep(300)
  }
  return false
}

/**
 * 双击启动时窗口别一闪而过：等回车，最多等 seconds 秒。
 * 非交互场景（stdin 是 /dev/null 或管道）read() 会立刻返回 EOF，不会卡住。
 */
async function holdWindow(seconds = 15) {
  console.log(`\n窗口将在 ${seconds} 秒后关闭（按回车立即关闭）...`)
  try {
    const reader = Bun.stdin.stream().getReader()
    await Promise.race([reader.read(), Bun.sleep(seconds * 1000)])
    reader.cancel().catch(() => {})
  } catch {
    // 拿不到 stdin（重定向 / 特殊终端）时退回纯等待，至少别让窗口一闪而过
    await Bun.sleep(seconds * 1000)
  }
}

console.log(`practice-demo  launcher  →  ${url}\n`)

// --- 1. 已经有一个实例在跑：只开页面 ----------------------------------------
if (await portOpen()) {
  if (await ourServiceUp()) {
    console.log(`[i] ${port} 上已有本服务在跑，只打开页面、不重复启动`)
    console.log('    如果页面是空白或者只看到一段 JSON，说明那个实例还是旧产物，重启它即可')
    if (options.browser) openBrowser(url)
    await holdWindow()
    process.exit(0)
  }
  console.error(`[ERROR] 端口 ${port} 被别的程序占用了。换一个端口再试，例如：`)
  console.error(`        bun scripts/launch.js --port=9930`)
  process.exit(1)
}

// --- 2. 产物齐不齐，决定要不要构建 ------------------------------------------
const missing = [!existsSync(DIST_FILE) && 'server/dist/index.js', !existsSync(PUBLIC_INDEX) && 'server/public/index.html']
  .filter(Boolean)

if (options.build || missing.length > 0) {
  if (missing.length > 0) console.log(`[i] 缺少产物：${missing.join('、')}`)
  console.log('[1/2] 构建前端 + 后端 ...')

  // 只有构建才需要 node_modules，单纯跑产物时可以没有
  for (const dir of ['server', 'web']) {
    if (!existsSync(join(ROOT, dir, 'node_modules'))) {
      console.error(`[ERROR] ${dir}/node_modules 不存在，先装依赖：  cd ${dir} && bun install`)
      process.exit(1)
    }
  }

  const build = Bun.spawnSync({ cmd: ['bun', 'run', 'build'], cwd: ROOT, stdout: 'inherit', stderr: 'inherit' })
  if (build.exitCode !== 0) {
    console.error(`[ERROR] 构建失败（exit ${build.exitCode}），上面是详细输出`)
    process.exit(1)
  }
} else {
  console.log('[1/2] 使用已有产物 server/dist/index.js（--build 可强制重建）')
}

// --- 3. 起服务（cwd 固定在 server/，库与迁移都按 server 定位） ----------------
console.log('[2/2] 启动服务 ...')
const server = Bun.spawn({
  cmd: ['bun', 'dist/index.js'],
  cwd: SERVER_DIR,
  env: { ...process.env, PORT: String(port) },
  stdout: 'inherit',
  stderr: 'inherit',
  stdin: 'inherit',
})

let stopping = false
const stop = () => {
  if (stopping) return
  stopping = true
  server.kill()
}
process.on('SIGINT', () => {
  stop()
  process.exit(0)
})
process.on('SIGTERM', () => {
  stop()
  process.exit(0)
})

if (!(await waitForHealth())) {
  stop()
  console.error(`[ERROR] ${url}/health 在 20 秒内没有响应，服务可能启动失败（看上面的输出）`)
  process.exit(1)
}

// --- 4. 就绪：开浏览器，然后挂在子进程上等它退出 ----------------------------
if (options.browser) openBrowser(url)
console.log(`\n运行中：${url}    （Ctrl+C 或关闭这个窗口即停止）\n`)

await server.exited
console.log('服务已停止')
