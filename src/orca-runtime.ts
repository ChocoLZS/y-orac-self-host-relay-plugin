import { RelayError } from './i18n.ts'
import type { Scope } from './types.ts'
import { homedir } from 'node:os'
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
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
  if (scope !== 'mobile' && scope !== 'runtime') throw new RelayError('invalid')
  if (!cli) throw new RelayError('cliMissing')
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
    throw new RelayError('offerFailed')
  }
  if (
    !offer?.available ||
    offer.scope !== scope ||
    offer.endpoint !== endpoint ||
    typeof offer.pairingUrl !== 'string' ||
    !offer.pairingUrl.startsWith('orca://pair?')
  )
    throw new RelayError('mismatch')
  return offer.pairingUrl
}

// Read transport metadata on each session, since pairing or restarting can change
// the listener. Never pass through the discovery file's authToken, host or path.
export function localEndpoint(profile = process.env.ORCA_USER_DATA_PATH): string | null {
  if (!profile) {
    const home = homedir()
    profile =
      process.platform === 'win32'
        ? join(process.env.APPDATA || join(home, 'AppData', 'Roaming'), 'Orca')
        : process.platform === 'darwin'
          ? join(home, 'Library', 'Application Support', 'Orca')
          : join(process.env.XDG_CONFIG_HOME || join(home, '.config'), 'Orca')
  }
  try {
    const metadata = JSON.parse(readFileSync(join(profile, 'orca-runtime.json'), 'utf8'))
    if (!Array.isArray(metadata.transports)) return null
    for (const transport of metadata.transports) {
      if (transport?.kind !== 'websocket' || typeof transport.endpoint !== 'string') continue
      const match = /^ws:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d{1,5})\/?$/.exec(
        transport.endpoint,
      )
      if (!match || Number(match[2]) < 1 || Number(match[2]) > 65535) continue
      return 'ws://' + (match[1].startsWith('[') ? '[::1]' : '127.0.0.1') + ':' + Number(match[2])
    }
  } catch {
    // The runtime might be starting. Fail closed and retry on the next session.
  }
  return null
}
