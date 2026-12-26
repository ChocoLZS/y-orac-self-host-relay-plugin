import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import activate from '../src/main.ts'
const html = readFileSync('panel.html', 'utf8')
function panel(request, clipboard) {
  const elements = new Map(
    [...html.matchAll(/ id="([^"]+)"/g)].map(([_, id]) => [
      id,
      {
        dataset: {},
        value: '',
        setAttribute(k, v) {
          this[k] = v
        },
        replaceChildren() {
          this.innerHTML = ''
        },
        focus() {},
        select() {
          this.selected = true
        },
      },
    ]),
  )
  const document = {
    getElementById: (id) => {
      assert(elements.has(id), id)
      return elements.get(id)
    },
  }
  vm.runInNewContext(stripTypeScriptTypes(readFileSync('src/panel.ts', 'utf8')), {
    document,
    setInterval() {},
    setTimeout() {},
    clearTimeout() {},
    navigator: { clipboard },
    orca: { plugin: { request } },
  })
  return (id) => elements.get(id)
}
test('panel loads and generates deployment fields', async () => {
  const handlers = {}
  activate({
    storage: { get: async () => null },
    panels: { handle: (k, v) => (handlers[k] = v) },
    commands: { register() {} },
  })
  const el = panel((name, data) => handlers[name](data))
  await el('generate').onclick()
  const token = el('token').value
  assert.match(token, /^[a-zA-Z0-9_-]{43}$/)
  assert.ok(el('config').value.includes('owner_tokens = ["' + token + '"]'))
  for (const id of ['save', 'pair', 'list', 'start', 'stop', 'copy', 'mobile', 'runtime'])
    assert.equal(typeof el(id).onclick, 'function')
})
test('mobile offers QR and clipboard, switching scope clears the previous invitation', async () => {
  let copied
  const el = panel(
    async (name, args) => {
      if (name === 'status')
        return {
          result: {
            state: 'connected',
            active: { origin: 'https://example.com', port: 6768, host: 'x' },
          },
        }
      if (name === 'devices') return { result: [] }
      if (name === 'pair')
        return {
          result: {
            scope: args.scope,
            link: 'orca://pair?' + args.scope,
            svg: args.scope === 'mobile' ? '<svg/>' : null,
          },
        }
      throw Error(name)
    },
    {
      writeText: async (text) => {
        if (copied) throw Error('permission')
        copied = text
      },
    },
  )
  await new Promise((r) => setImmediate(r))
  await el('pair').onclick()
  assert.equal(el('qr').innerHTML, '<svg/>')
  await el('copy').onclick()
  assert.equal(copied, 'orca://pair?mobile')
  el('runtime').onclick()
  assert.equal(el('invite').hidden, true)
  await el('pair').onclick()
  assert.equal(el('qr').innerHTML, '')
  await el('copy').onclick()
  assert.equal(el('link').value, 'orca://pair?runtime')
  assert(el('link').selected)
  el('hide').onclick()
  assert.equal(el('link').value, '')
  assert.equal(el('error').textContent, '')
})
