import type { Scope } from './types.ts'
import { homedir } from 'node:os'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { delimiter, dirname, join, resolve } from 'node:path'

/** Candidate locations of the bundled `orca` CLI, most specific first. */
export function orcaCliCandidates({
  platform = process.platform,
  execPath = process.execPath,
  pathEnv = process.env.PATH ?? '',
  // Orca gives workers only an allowlisted environment (no USERPROFILE on Windows): ask the OS.
  home = process.env.HOME || homedir(),
} = {}) {
  const names =
    platform === 'win32' ? ['orca.exe'] : platform === 'linux' ? ['orca-ide', 'orca'] : ['orca']
  const execDir = dirname(execPath)
  const resourceBins =
    platform === 'darwin'
      ? [resolve(execDir, '..', 'Resources', 'bin')]
      : [resolve(execDir, 'resources', 'bin')]
  const extra =
    platform === 'darwin'
      ? [
          '/Applications/Orca.app/Contents/Resources/bin',
          join(home, 'Applications', 'Orca.app', 'Contents', 'Resources', 'bin'),
          '/usr/local/bin',
          '/opt/homebrew/bin',
        ]
      : platform === 'linux'
        ? [join(home, '.local', 'bin'), '/usr/local/bin', '/opt/Orca/resources/bin']
        : [join(home, 'AppData', 'Local', 'Programs', 'Orca', 'resources', 'bin')]
  const dirs = [...resourceBins, ...pathEnv.split(delimiter).filter(Boolean), ...extra]
  const seen = new Set()
  const out = []
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = join(dir, name)
      if (!seen.has(candidate)) {
        seen.add(candidate)
        out.push(candidate)
      }
    }
  }
  return out
}

export function findOrcaCli(options: { override?: string } = {}) {
  if (process.env.ORCA_CLI_COMMAND && existsSync(process.env.ORCA_CLI_COMMAND))
    return process.env.ORCA_CLI_COMMAND
  if (options.override && existsSync(options.override)) return options.override
  return orcaCliCandidates().find((candidate) => existsSync(candidate)) ?? null
}

function runCli(cli: string, args: string[], { timeoutMs = 45_000 } = {}) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>(
    (resolveDone, rejectDone) => {
      const child = spawn(cli, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        shell: false,
      })
      let stdout = ''
      let stderr = ''
      const timer = setTimeout(() => {
        child.kill()
        rejectDone(new Error('The Orca CLI did not answer in time.'))
      }, timeoutMs)
      child.stdout.on('data', (chunk) => {
        stdout += String(chunk)
      })
      child.stderr.on('data', (chunk) => {
        stderr += String(chunk)
      })
      child.on('error', (error) => {
        clearTimeout(timer)
        rejectDone(error)
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        resolveDone({ code, stdout, stderr })
      })
    },
  )
}

/** Extracts the RPC result from `orca … --json` output. */
export function parseCliJson(stdout: string) {
  const start = stdout.indexOf('{')
  if (start < 0) throw new Error('The Orca CLI returned no JSON.')
  const payload = JSON.parse(stdout.slice(start))
  if (payload?.ok === false) {
    const error = payload.error ?? {}
    throw new Error(error.message ?? error.code ?? 'The Orca CLI reported an error.')
  }
  return payload?.result ?? payload
}

/** Keep the CLI's signed offer intact. Only mobile offers use --mobile. */
export async function createOffer({
  scope,
  endpoint,
  cli = findOrcaCli(),
  run = runCli,
}: {
  scope: Scope
  endpoint: string
  cli?: string | null
  run?: typeof runCli
}): Promise<string> {
  if (scope !== 'mobile' && scope !== 'runtime') throw Error('无效配对类型')
  if (!cli) throw Error('未找到 Orca CLI，请检查安装路径')
  const args = [
    'pair',
    ...(scope === 'mobile' ? ['--mobile'] : []),
    '--address',
    endpoint,
    '--rotate',
    '--environment',
    'local',
    '--json',
  ]
  // CLI output can contain a credential, including on error. Do not propagate it.
  let offer
  try {
    const { code, stdout } = await run(cli, args, { timeoutMs: 30000 })
    if (code !== 0) throw Error()
    offer = parseCliJson(stdout)
  } catch {
    throw Error('无法生成邀请，请检查本机 Orca 是否已启动并支持此配对类型')
  }
  if (
    !offer?.available ||
    offer.scope !== scope ||
    offer.endpoint !== endpoint ||
    typeof offer.pairingUrl !== 'string' ||
    !offer.pairingUrl.startsWith('orca://pair?')
  )
    throw Error('Orca 返回的配对类型或中继地址不匹配，已拒绝该邀请')
  return offer.pairingUrl
}
