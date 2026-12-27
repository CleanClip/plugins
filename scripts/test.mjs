import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto'
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { index, seal } from './build.mjs'
import { client, parseAddress } from './github.mjs'
import { check, clean, isNewer, listed, manifest } from './lib.mjs'
import { describe, write } from './pull.mjs'
import { review } from './submit.mjs'
import { newer } from './update.mjs'
import { serve, SOURCES } from '../worker/index.mjs'

const code = (extra = '', body = 'return clip.text', version = '1.0', id = 'io.github.ann.quote') => `// @cleanclip-plugin\n// @id ${id}\n// @name Quote\n// @about Adds quotes\n// @version ${version}\n// @accepts text/plain\n${extra}\nfunction run (clip) { ${body} }\n`
const errors = source => check(source).errors.join('\n'), sha = 'a'.repeat(40)

/// 假的 GitHub
function hub({ files = { 'quote.js': code() }, owner = { id: 7, login: 'ann', type: 'User' }, members = [] } = {}) {
  const repo = { id: 70, full_name: 'ann/quote', private: false, default_branch: 'main', owner }
  return client('t', async url => {
    const path = decodeURIComponent(new URL(url).pathname)
    const found = path === '/repos/ann/quote' || path === '/repositories/70' ? repo : path === '/repos/ann/quote/commits/main' ? { sha }
      : path.includes('/git/trees/') ? { tree: Object.entries(files).map(([path, text]) => ({ path, type: 'blob', size: text.length })) }
      : path.startsWith('/repos/ann/quote/contents/') ? files[path.slice(26)] : members.some(m => path === `/orgs/${owner.login}/public_members/${m}`) ? {} : undefined
    return found === undefined ? new Response('', { status: 404 }) : new Response(typeof found === 'string' ? found : JSON.stringify(found))
  })
}
const issue = (address = 'https://github.com/ann/quote', user = { id: 7, login: 'ann' }) => ({ number: 3, user, body: `### GitHub address / GitHub 地址\n\n${address}\n\n### Please confirm / 请确认\n\n- [X] a\n- [x] b\n` })
const existing = (version = '1.0', source = {}) => [{ folder: 'io.github.ann.quote', code: code('', 'return clip.text', version), source: { author: 'ann', ownerID: 7, repo: 'ann/quote', repoID: 70, ref: null, path: 'quote.js', commit: sha, ...source } }]

test('addresses', () => {
  assert.deepEqual(parseAddress(' https://github.com/ann/quote.git '), { owner: 'ann', repo: 'quote', ref: null, path: '' })
  assert.deepEqual(parseAddress('https://github.com/ann/quote/blob/main/a%20b/x.js#L1'), { owner: 'ann', repo: 'quote', ref: 'main', path: 'a b/x.js' })
  for (const bad of ['', 'http://github.com/a/b', 'https://github.com/a', 'https://evil.com/a/b', 'https://github.com.evil.com/a/b', 'https://github.com/a/b/blob/main/../x.js', 'https://github.com/a/b; rm -rf']) assert.equal(parseAddress(bad), null, bad)
})
test('checks', () => {
  assert.equal(errors(code()), '')
  assert.match(errors('function run () {}'), /cleanclip-plugin/)
  assert.match(errors(code('', '').replace('// @about Adds quotes\n', '')), /@about/)
  assert.match(errors(code('', 'return', '1.0', 'cc.cleanclip.json')), /must not start/)
  assert.match(errors(code('', 'return', 'v1')), /@version/)
  assert.match(errors(code('// @network https://a.com/x')), /@network/)
  assert.match(errors(code('// @network images')), /@requires 3\.5/)
  assert.match(errors(code('// @requires 3.4', 'return ctx.canvas({})')), /@requires 3\.5/)
  assert.match(errors(code('// @requires new')), /must look like/)
  assert.doesNotMatch(errors(code('// @network images\n// @requires 3.5')) || '', /@network|@requires/)
  assert.match(errors(code('// @use lodash')), /@use/)
  assert.match(errors(code('// @setting a number "x"')), /@setting/)
  assert.match(errors(code('// @setting a choice "x"')), /options/)
  assert.equal(errors(code('// @setting a choice "x" b|c')), '')
  assert.match(errors(code('// @timeout 2h')), /@timeout/)
  assert.match(errors(code('// @match (a+)+')), /hang/)
  assert.match(errors(code('', 'return (')), /does not parse/)
  assert.match(errors(code('', `return "sk-${'a1'.repeat(20)}"`)), /key or token/)
  assert.match(errors(code('', 'return "\u202E"')), /invisible/)
  assert.match(errors(code('', 'var _0x12ab = 1')), /obfuscated/)
  assert.match(errors(code('', 'x;'.repeat(3000))), /minified/)
  const { warnings } = check(code('// @network a.com', 'eval(x); return "https://a.com https://log.b.com"'))
  assert.equal(warnings.length, 2); assert.match(warnings.join(), /log\.b\.com/)
})
test('checking never runs the plugin', () => { check(code('', '') + '\nglobalThis.ran = true; process.exit(9)'); assert.equal(globalThis.ran, undefined) })
test('versions', () => { assert(isNewer('1.10', '1.9')); assert(isNewer('1.0.1', '1.0')); assert(!isNewer('1.0', '1.0.0')); assert(!isNewer('1.9', '2')) })

test('a good submission is pinned to its commit', async () => {
  const found = await review(hub({ files: { 'quote.js': code(), 'other.js': 'x', 'node_modules/a/p.js': code() } }), issue(), [])
  assert.equal(found.source.commit, sha); assert.equal(found.source.path, 'quote.js'); assert.equal(found.source.repoID, 70); assert.equal(found.code, code())
})
test('submissions that are sent back', async () => {
  const fails = (api, submission, listed, pattern) => assert.rejects(review(api, submission, listed), pattern)
  await fails(hub(), issue('nonsense'), [], /Enter an address/)
  await fails(hub(), { ...issue(), body: issue().body.replace('[x]', '[ ]') }, [], /Tick/)
  await fails(hub(), issue('https://github.com/ann/none'), [], /not public/)
  await fails(hub(), issue(undefined, { id: 8, login: 'bob' }), [], /your own/)
  await fails(hub({ files: { 'a.js': 'x' } }), issue(), [], /No \.js file/)
  await fails(hub({ files: { 'a.js': code(), 'b.js': code() } }), issue(), [], /2 plugins/)
  await fails(hub(), issue(), existing('1.0', { repoID: 71 }), /already taken/)
  await fails(hub(), issue(), existing('1.0'), /already listed/)
  const org = { id: 9, login: 'team', type: 'Organization' }
  await fails(hub({ owner: org }), issue(), [], /your own/)
  assert.ok(await review(hub({ owner: org, members: ['ann'] }), issue(), []))
})
test('new versions', async () => {
  assert.equal(await newer(hub(), existing('1.0')[0]), null)
  const found = await newer(hub({ files: { 'quote.js': code('// @network a.com\n// @ai', 'return 2', '1.1') } }), existing('1.0')[0])
  const text = describe(found.result, found.source, found.old)
  assert.match(text, /1\.0 → 1\.1/); assert.equal(text.match(/\*\*新增\*\*/g).length, 2)
  await assert.rejects(newer(hub({ owner: { id: 8, login: 'bob', type: 'User' } }), existing('1.0')[0]), /换了主人/)
  await assert.rejects(newer(hub({ files: { 'quote.js': code('', '', '1.1', 'io.github.ann.other') } }), existing('1.0')[0]), /@id 变了/)
  await assert.rejects(newer(hub({ files: { 'quote.js': code('', 'return (', '1.1') } }), existing('1.0')[0]), /没通过/)
})
test('text from authors cannot break the review page', () => { assert.equal(clean('a|b\n@me <img> `x` [y](z)'), 'a b  me  img   x   y (z)') })

const folder = () => { const root = mkdtempSync(join(tmpdir(), 'plugins-')); writeFileSync(join(root, 'stopped.json'), '[]'); return root }
test('catalog', () => {
  const root = folder(), source = existing()[0].source
  write(root, manifest(code()), code(), source)
  const { catalog, files } = index(root, 5), entry = catalog.plugins[0]
  assert.equal(entry.author, 'ann'); assert.equal(entry.source, `https://github.com/ann/quote/blob/${sha}/quote.js`)
  assert.match(entry.file, /^js\/[A-Za-z0-9-]+\.js$/); assert.equal(files[0][0], entry.file)
  const { privateKey } = generateKeyPairSync('ed25519'), sealed = JSON.parse(seal(catalog, privateKey.export({ type: 'pkcs8', format: 'pem' })))
  assert(verify(null, Buffer.from(sealed.payload, 'base64'), createPublicKey(privateKey), Buffer.from(sealed.signature, 'base64')))
  // 停用的那版不再列出
  writeFileSync(join(root, 'stopped.json'), JSON.stringify([{ id: 'IO.github.ann.quote', versions: ['1.0'], reason: 'x', reason_zh: 'x' }]))
  assert.equal(index(root, 6).catalog.plugins.length, 0); assert.equal(index(root, 6).catalog.stopped.length, 1)
  writeFileSync(join(root, 'stopped.json'), JSON.stringify([{ id: 'a', reason: 'x' }]))
  assert.throws(() => index(root, 7), /stopped/)
})
test('everything listed here passes', () => { assert(listed('.').length > 0); index('.', 1) })

test('a submission becomes a branch and a pull request', () => {
  // 真的 git，假的 gh
  const root = folder(), origin = join(root, 'origin.git'), work = join(root, 'work'), bin = join(root, 'bin'), event = join(root, 'event.json'), log = join(root, 'log')
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: work, encoding: 'utf8' })
  mkdirSync(join(work, 'plugins'), { recursive: true }); mkdirSync(bin)
  cpSync('scripts', join(work, 'scripts'), { recursive: true }); writeFileSync(join(work, 'stopped.json'), '[]')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]); git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-q', '-m', 'x'); git('remote', 'add', 'origin', origin); git('push', '-q', 'origin', 'main'); git('fetch', '-q')
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\nprintf '%s\\n' "$@" >> '${log}'\n[ "$2" = create ] && echo https://pr/1\nexit 0\n`); chmodSync(join(bin, 'gh'), 0o755)
  writeFileSync(event, JSON.stringify({ issue: issue() }))
  // 把联网换成假的 GitHub
  writeFileSync(join(root, 'mock.mjs'), `const repo = { id: 70, full_name: 'ann/quote', private: false, default_branch: 'main', owner: { id: 7, login: 'ann', type: 'User' } }
globalThis.fetch = async url => { const p = new URL(url).pathname
  const f = p === '/repos/ann/quote' ? repo : p.includes('/commits/') ? { sha: '${sha}' } : p.includes('/git/trees/') ? { tree: [{ path: 'quote.js', type: 'blob', size: 9 }] } : p.includes('/contents/') ? ${JSON.stringify(code())} : null
  return f === null ? new Response('', { status: 404 }) : new Response(typeof f === 'string' ? f : JSON.stringify(f)) }`)
  execFileSync('node', ['--import', join(root, 'mock.mjs'), 'scripts/submit.mjs'], { cwd: work, stdio: 'pipe', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GITHUB_EVENT_PATH: event, GH_TOKEN: 't' } })
  assert.equal(execFileSync('git', ['show', 'submit/3:plugins/io.github.ann.quote/plugin.js'], { cwd: origin, encoding: 'utf8' }), code())
  assert.deepEqual(execFileSync('git', ['diff', '--name-only', 'main', 'submit/3'], { cwd: origin, encoding: 'utf8' }).trim().split('\n'), ['plugins/io.github.ann.quote/plugin.js', 'plugins/io.github.ann.quote/source.json'])
  // 发布只动 dist 分支
  mkdirSync(join(work, 'dist/js'), { recursive: true }); writeFileSync(join(work, 'dist/catalog.json'), '{}'); writeFileSync(join(work, 'dist/js/a.js'), 'a')
  for (let i = 0; i < 2; i++) git('-c', 'alias.x=!sh scripts/publish.sh', 'x')
  assert.equal(execFileSync('git', ['ls-tree', '-r', '--name-only', 'dist'], { cwd: origin, encoding: 'utf8' }), 'catalog.json\njs/a.js\n')
  assert.equal(git('rev-parse', 'main'), execFileSync('git', ['rev-parse', 'main'], { cwd: origin, encoding: 'utf8' }))
  const calls = readFileSync(log, 'utf8'); assert.match(calls, /Closes #3/); assert.match(calls, /comment[\s\S]*https:\/\/pr\/1/)
})

test('worker', async () => {
  const store = new Map(), asked = [], waiting = []
  let time = 0, up = [true, true], text = 'one'
  const tools = {
    cache: { match: async k => store.get(k.url)?.clone(), put: async (k, r) => { store.set(k.url, r) } }, now: () => time, later: p => waiting.push(p),
    get: async url => { asked.push(url); const i = SOURCES.findIndex(s => url.startsWith(s)); if (!up[i]) throw new Error('down'); return url.includes('missing') ? new Response('', { status: 404 }) : new Response(text) },
  }
  const ask = async (path, method = 'GET') => { const r = await serve(new Request('https://plugins.cleanclip.cc' + path, { method }), tools); return [r.status, await r.text(), r] }
  assert.deepEqual((await ask('/catalog.json')).slice(0, 2), [200, 'one'])
  text = 'two'
  assert.equal((await ask('/catalog.json?x=1'))[1], 'one') // 一分钟内不再去取，加参数也绕不过
  time = 61000; assert.equal((await ask('/catalog.json'))[1], 'one'); await Promise.all(waiting) // 先给旧的，后台取新的
  assert.equal((await ask('/catalog.json'))[1], 'two')
  up = [false, true]; text = 'three'; time += 3601000; assert.equal((await ask('/catalog.json'))[1], 'three')
  up = [false, false]; time += 1e9; assert.equal((await ask('/catalog.json'))[1], 'three') // 都取不到，给上次的
  assert.equal((await ask('/js/a-1.js'))[0], 502)
  up = [true, true]; assert.match((await ask('/js/a-1.js'))[2].headers.get('cache-control'), /immutable/)
  assert.equal((await ask('/js/missing.js'))[0], 502)
  assert.equal((await ask('/catalog.json', 'HEAD'))[1], '')
  const before = asked.length
  for (const bad of ['/x', '/js/../catalog.jsonx', '/js/a.b.js', '/js/a%2f.js', '/README.md']) assert.equal((await ask(bad))[0], 404, bad)
  assert.equal((await ask('/catalog.json', 'POST'))[0], 405)
  assert.equal(asked.length, before)
})
