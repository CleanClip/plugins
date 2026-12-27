// 读插件、查插件。只读代码，从不运行它
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import vm from 'node:vm'

export const MAX_BYTES = 1 << 20
export const LIBRARIES = ['turndown', 'linkedom', 'axios', 'url', 'marked', 'opencc', 'pinyin']
const SETTINGS = ['text', 'secret', 'toggle', 'choice', 'longtext', 'model']
const RESERVED = ['cc.cleanclip.', 'directory.', 'com.example.']
const ID = /^[A-Za-z0-9][A-Za-z0-9.-]{0,99}$/

/// 和 App 里的读法一致：开头连续的 // 注释，最多 80 行
export function header(source) {
  const fields = []
  for (const raw of source.split('\n').slice(0, 80)) {
    const line = raw.replace(/^[\s\uFEFF]+|[\s\uFEFF]+$/g, '')
    if (line === '' || line === '"use strict";') continue
    if (!line.startsWith('//')) break
    const m = line.slice(2).trim().match(/^@(\S+)\s*(.*)$/)
    if (m) fields.push([m[1], m[2].trim()])
  }
  return fields
}
export const isPlugin = source => header(source).some(([k]) => k === 'cleanclip-plugin')
const words = value => value.split(/[,\s]+/).filter(Boolean)

export function manifest(source) {
  const fields = header(source)
  const one = key => fields.find(([k, v]) => k === key && v)?.[1]
  const all = key => fields.filter(([k]) => k === key).flatMap(([, v]) => words(v))
  return {
    id: one('id'), version: one('version'), name: one('name'), name_zh: one('name:zh'), about: one('about'), about_zh: one('about:zh'),
    accepts: [...new Set(all('accepts'))], network: [...new Set(all('network').map(h => h.toLowerCase()))].sort(), use: all('use'),
    match: one('match'), requires: one('requires'), timeouts: fields.filter(([k]) => k === 'timeout').map(([, v]) => v), settings: fields.filter(([k]) => k === 'setting').map(([, v]) => v), ai: fields.some(([k]) => k === 'ai'),
  }
}

/// 1.10 比 1.9 新
export function isNewer(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number)
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0)
  return false
}

const SECRETS = [/\bsk-[A-Za-z0-9_-]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_\w{30,}/, /\bxox[abprs]-[\w-]{10,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bAIza[\w-]{35}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /hooks\.slack\.com\/services\/T\w+\/B\w+\/\w+/]

/// errors 不改就不能收；warnings 给审核的人看
export function check(source, { official = false } = {}) {
  const errors = [], warnings = [], m = manifest(source)
  if (Buffer.byteLength(source) > MAX_BYTES) return { manifest: m, errors: ['The file is larger than 1 MB'], warnings }
  if (!isPlugin(source)) return { manifest: m, errors: ['`// @cleanclip-plugin` is missing at the top'], warnings }
  for (const key of ['id', 'name', 'version', 'about']) if (!m[key]) errors.push(`\`@${key}\` is missing`)
  if (!m.accepts.length) errors.push('`@accepts` is missing')
  if (m.id && !ID.test(m.id)) errors.push('`@id` may only contain letters, digits, dots and hyphens')
  if (m.id && !official && RESERVED.some(p => m.id.toLowerCase().startsWith(p))) errors.push(`\`@id\` must not start with ${RESERVED.map(p => `\`${p}\``).join(', ')}`)
  if (m.version && !/^\d{1,6}(\.\d{1,6}){0,3}$/.test(m.version)) errors.push('`@version` must look like `1.0` or `1.2.3`')
  for (const [key, max] of [['name', 60], ['name_zh', 60], ['about', 200], ['about_zh', 200]]) if (m[key]?.length > max) errors.push(`\`@${key.replace('_', ':')}\` is longer than ${max} characters`)
  for (const host of m.network) if (host !== 'images' && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) errors.push(`\`@network\` needs full host names without https:// or a path: \`${clean(host)}\``)
  // 用了新功能却不写，旧版 App 会说插件坏了
  if (m.requires && !/^\d{1,4}(\.\d{1,4}){0,2}$/.test(m.requires)) errors.push('`@requires` must look like `3.5`')
  else if ((m.network.includes('images') || /\.(canvas|measure|picture)\s*\(/.test(source)) && (!m.requires || isNewer('3.5', m.requires))) errors.push('`@network images`, `ctx.canvas`, `ctx.measure` and `ctx.picture` need `// @requires 3.5`')
  for (const lib of m.use) if (!LIBRARIES.includes(lib)) errors.push(`\`@use\` has no \`${clean(lib)}\``)
  // 下面几条 App 装的时候也会查，这里先查，免得上架了却装不上
  for (const type of m.accepts) if (!/^(\*|multiple|image-text|\.[A-Za-z0-9]+|[a-z]+\/(\*|[\w.+-]+)|[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+)$/.test(type)) errors.push(`\`@accepts\` does not know \`${clean(type)}\``)
  if (m.match) {
    try { new RegExp(m.match, 'u') } catch { warnings.push('`@match` 可能不是有效的正则表达式，请在 App 里装一次试试') }
    if (/\((?:[^()\\]|\\.)*[+*}](?:[^()\\]|\\.)*\)[+*{]/.test(m.match)) errors.push('`@match` repeats a group that already repeats, which can hang. Simplify it')
  }
  for (const t of m.timeouts) { const x = t.match(/^(\d{1,5})\s*(s|m)?$/), n = x && x[1] * (x[2] === 'm' ? 60 : 1); if (!(n >= 1 && n <= 1800)) errors.push('`@timeout` is written like `30s` or `2m`, up to 30 minutes') }
  for (const s of m.settings) if (/^\S+\s+choice\b/.test(s) && !/["”]\s*[^\s|]/.test(s.replace(/^\S+\s+choice\s+["“]/, ''))) errors.push(`\`@setting\` choice needs options, such as \`"Tone" formal|casual\`: \`${clean(s)}\``)
  for (const s of m.settings) if (!SETTINGS.includes(s.split(/\s+/)[1])) errors.push(`\`@setting\` type must be one of ${SETTINGS.join(', ')}: \`${clean(s)}\``)

  try { new vm.Script(source, { filename: 'plugin.js' }) } catch (e) { errors.push(`The code does not parse: ${clean(String(e.message))}`) } // 只编译，不运行
  if (SECRETS.some(p => p.test(source))) errors.push('The code seems to contain a key or token. Use `@setting … secret` instead')
  // 看着是一个样、跑起来是另一个样的
  if (/[\u202A-\u202E\u2066-\u2069]/.test(source)) errors.push('The code contains invisible characters that change the reading direction')
  if (/[\u200B\u2060\u00AD]/.test(source)) warnings.push('含有看不见的字符')
  const lines = source.split('\n'), longest = Math.max(...lines.map(l => l.length))
  if (/\b_0x[0-9a-f]{4,}\b/.test(source) || (source.match(/\\x[0-9a-f]{2}|\\u00[0-9a-f]{2}/gi)?.length ?? 0) > 200) errors.push('The code looks obfuscated, so it cannot be reviewed')
  if (longest > 5000) errors.push('The code is minified, so it cannot be reviewed. Submit it unminified; bundling npm packages is fine')
  else if (longest > 500) warnings.push(`最长的一行有 ${longest} 个字符`)
  if (/\beval\s*\(|\bnew\s+Function\s*\(|\bFunction\s*\(\s*['"`]/.test(source)) warnings.push('用了 `eval` 或 `Function`，会运行拼出来的代码')
  if (lines.length > 1500) warnings.push(`代码很长：${lines.length} 行`)
  const hosts = new Set([...source.matchAll(/https?:\/\/([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g)].map(x => x[1].toLowerCase()).filter(h => !m.network.includes(h)))
  if (hosts.size) warnings.push(`代码里出现了没有在 \`@network\` 写明的主机：${[...hosts].slice(0, 10).map(h => `\`${h}\``).join('、')}`)
  return { manifest: m, errors, warnings }
}

/// 别人写的字放进 Markdown 前去掉有特殊作用的
export const clean = text => String(text ?? '').replace(/[`<>|\[\]\r\n@]/g, ' ').trim().slice(0, 300)
export const sha256 = data => createHash('sha256').update(data).digest('hex')

/// 目录里现有的。一个插件一个文件夹：plugin.js 和 source.json
export function listed(root) {
  const base = join(root, 'plugins')
  if (!existsSync(base)) return []
  return readdirSync(base, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort().map(folder => ({
    folder, code: readFileSync(join(base, folder, 'plugin.js'), 'utf8'), source: JSON.parse(readFileSync(join(base, folder, 'source.json'), 'utf8')),
  }))
}
