// Package the files Orca loads. Keep build products outside the source tree.
import { readFileSync, copyFileSync, mkdirSync, readdirSync, lstatSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const manifest = JSON.parse(readFileSync('orca-plugin.json', 'utf8'))
if (manifest.manifestVersion !== 2 || manifest.execution !== 'trusted-worker' ||
    manifest.main !== 'src/main.ts' || manifest.id !== 'y-orac-self-host-relay' ||
    !/^\d+\.\d+\.\d+$/.test(manifest.version)) throw Error('Invalid plugin manifest')
if (process.env.GITHUB_REF_TYPE === 'tag') {
  if (process.env.GITHUB_REF_NAME !== 'v' + manifest.version) throw Error('Manifest version must match tag')
  if (process.env.GITHUB_REPOSITORY_OWNER.toLowerCase() !== manifest.publisher) throw Error('Publisher must match repository owner')
}
const files = [
  'orca-plugin.json', 'panel.html', 'LICENSE', 'LICENSE.upstream',
  'README.md', 'README.zh-CN.md', 'assets/architecture.svg', 'assets/cover.png',
  'vendor/qrcode-generator.cjs', 'vendor/README.md',
]
for (const file of readdirSync('src')) {
  if (!file.endsWith('.ts')) throw Error('Unexpected source file ' + file)
  files.push('src/' + file)
}
mkdirSync('dist', { recursive: true })
const staging = mkdtempSync('dist/staging-')
const dest = 'dist/plugin'
try {
  for (const file of files) {
    if (!lstatSync(file).isFile()) throw Error('Expected a regular file at ' + file)
    mkdirSync(join(staging, dirname(file)), { recursive: true })
    copyFileSync(file, join(staging, file))
  }
  rmSync(dest, { recursive: true, force: true })
  renameSync(staging, dest)
  console.log(dest, manifest.version, files.length, 'files')
} finally {
  rmSync(staging, { recursive: true, force: true })
}