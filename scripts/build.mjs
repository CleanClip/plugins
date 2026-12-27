// 查一遍全部插件，生成签过名的目录。
//   node scripts/build.mjs --check      只检查
//   SIGNING_KEY=… node scripts/build.mjs 生成 dist/
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { check, listed, sha256 } from './lib.mjs'

export function index(root, serial) {
  const problems = [], files = [], stopped = JSON.parse(readFileSync(join(root, 'stopped.json'), 'utf8'))
  for (const s of stopped) if (typeof s.id !== 'string' || !s.reason || !s.reason_zh || (s.versions && !(Array.isArray(s.versions) && s.versions.length))) problems.push(`stopped.json：${JSON.stringify(s)} 要有 id、reason、reason_zh，versions 不写或至少一项`)
  const plugins = []
  for (const { folder, code, source } of listed(root)) {
    const { manifest: m, errors } = check(code, { official: source.official === true })
    if (folder !== m.id?.toLowerCase()) errors.push('文件夹名要和 @id 一样，全部小写')
    if (!source.official && !(source.author && /^[\w.-]+\/[\w.-]+$/.test(source.repo) && Number.isInteger(source.repoID) && Number.isInteger(source.ownerID) && /^[0-9a-f]{40}$/.test(source.commit) && source.path)) errors.push('source.json 不完整')
    if (errors.length) { problems.push(...errors.map(e => `${folder}：${e}`)); continue }
    if (stopped.some(s => s.id.toLowerCase() === folder && (!s.versions || s.versions.includes(m.version)))) continue
    const hash = sha256(code), file = `js/${folder.replaceAll('.', '-')}-${hash.slice(0, 12)}.js` // 内容变了名字就变，不怕缓存
    files.push([file, code])
    plugins.push({
      id: m.id, file, sha256: hash, version: m.version, accepts: m.accepts, name: m.name, name_zh: m.name_zh, about: m.about, about_zh: m.about_zh, network: m.network, ai: m.ai || undefined, requires: m.requires,
      author: source.official ? undefined : source.author, source: source.official ? undefined : `https://github.com/${source.repo}/blob/${source.commit}/${source.path.split('/').map(encodeURIComponent).join('/')}`,
    })
  }
  if (problems.length) throw new Error(problems.join('\n'))
  return { catalog: { version: 2, serial, plugins, stopped }, files }
}

/// 和 App 里认的格式一样：payload 和 signature 都是 base64
export function seal(catalog, pem) {
  const key = createPrivateKey(pem), payload = Buffer.from(JSON.stringify(catalog))
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('SIGNING_KEY 要是 Ed25519 私钥')
  const signature = sign(null, payload, key)
  if (!verify(null, payload, createPublicKey(key), signature)) throw new Error('签名没有验证通过')
  return JSON.stringify({ payload: payload.toString('base64'), signature: signature.toString('base64') })
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { catalog, files } = index('.', Math.floor(Date.now() / 1000))
  if (!process.argv.includes('--check')) {
    if (!process.env.SIGNING_KEY) throw new Error('没有 SIGNING_KEY')
    rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/js', { recursive: true })
    for (const [file, code] of files) writeFileSync(join('dist', file), code)
    writeFileSync('dist/catalog.json', seal(catalog, process.env.SIGNING_KEY))
  }
  console.log(`${catalog.plugins.length} 个插件，${catalog.stopped.length} 个停用`)
}
