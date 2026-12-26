import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { translator, describe, RelayError } from '../src/i18n.ts'
const html = readFileSync('panel.html', 'utf8')
const tick = () => new Promise((resolve) => setImmediate(resolve))
function element() {
  return {
    dataset: {},
    value: '',
    textContent: '',
    children: [],
    setAttribute(k, v) {
      this[k] = v
    },
    append(...items) {
      this.children.push(...items)
    },
    replaceChildren(...items) {
      this.innerHTML = ''
      this.children = items
    },
    focus() {},
    select() {
      this.selected = true
    },
    click() {
      return this.onclick()
    },
  }
}
function panel(request, clipboard, locale = 'en-US') {
  const elements = new Map()
  const translated = []
  for (const [tag] of html.matchAll(/<[^>]+>/g)) {
    const id = tag.match(/ id="([^"]+)"/)?.[1]
    const key = tag.match(/ data-text="([^"]+)"/)?.[1]
    const node = element()
    node.hidden = /\bhidden\b/.test(tag)
    if (id) elements.set(id, node)
    if (key) {
      node.dataset.text = key
      translated.push(node)
    }
  }
  const document = {
    documentElement: {},
    querySelectorAll: () => translated,
    createElement: element,
    getElementById(id) {
      assert(elements.has(id), id)
      return elements.get(id)
    },
  }
  const code = readFileSync('src/panel.ts', 'utf8').replace(/^import .*from '.\/i18n.ts'$/m, '')
  vm.runInNewContext(stripTypeScriptTypes(code), {
    document,
    translator,
    setInterval() {},
    setTimeout() {},
    clearTimeout() {},
    navigator: { clipboard, language: 'zh-CN' },
    orca: { locale, plugin: { request } },
  })
  for (const node of translated) assert(node.textContent, node.dataset.text)
  return (id) => elements.get(id)
}
test('panel follows Orca language and has no server installation or port controls', async () => {
  for (const [locale, label] of [
    ['en-US', 'Connect'],
    ['zh-CN', '连接'],
    ['zh-TW', '連線'],
    ['fr', 'Connect'],
  ]) {
    const el = panel(async () => ({ result: { active: null, state: 'stopped' } }), null, locale)
    await tick()
    assert.equal(el('save').textContent, label)
    assert.equal(el('port'), undefined)
    assert.equal(el('config'), undefined)
    assert.equal(el('generate'), undefined)
    assert(el('registration').hidden)
    if (label === 'Connect') {
      for (const id of ['help', 'pair', 'status', 'mobile', 'runtime', 'copy', 'list', 'setupTitle'])
        assert.doesNotMatch(el(id).textContent, /\p{Script=Han}/u)
    }
  }
  assert.match(describe(new RelayError('invalidToken'), 'zh-Hant'), /權杖/)
  assert.match(describe(new RelayError('invalidToken'), 'en'), /token/)
  assert.doesNotMatch(describe(new Error('private'), 'en'), /private/)
})
test('only asks for token on demand and clears it when changing URL', async () => {
  const calls = []
  const el = panel(async (name, data) => {
    if (name === 'status') return { result: { active: null, state: 'stopped' } }
    calls.push(data)
    return { result: { needsToken: true, origin: data.url } }
  })
  await tick()
  el('url').value = 'https://relay.example'
  await el('save').onclick()
  assert.equal('token' in calls[0], false)
  assert.equal('port' in calls[0], false)
  assert(!el('registration').hidden)
  el('token').value = 'sensitive'
  el('url').value = 'https://other.example'
  el('url').oninput()
  assert(el('registration').hidden)
  assert.equal(el('token').value, '')
})
test('inline rename supports cancellation, save and clearing', async () => {
  let label = 'Old'
  const el = panel(async (name, args) => {
    if (name === 'status')
      return { result: { active: { origin: 'https://test.example', host: 'host' }, state: 'connected' } }
    if (name === 'devices')
      return { result: [{ name: label, id: 'device_01', scope: 'runtime', connected: 1 }] }
    assert.equal(name, 'rename')
    assert.equal(args.id, 'device_01')
    label = args.name
    return { result: null }
  })
  await tick()
  const row = () => el('devices').children[0]
  const open = () => row().children[2].children[0].click()
  open()
  row().children[1].onkeydown({ key: 'Escape' })
  assert.equal(row().children[0].textContent, 'Old')
  for (const [value, expected] of [
    [' Laptop ', 'Laptop'],
    ['', 'Desktop · device_01'],
  ]) {
    open()
    row().children[1].value = value
    await row().children[3].children[0].click()
    assert.equal(row().children[0].textContent, expected)
    assert.match(row().children[1].textContent, /Online/)
  }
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
