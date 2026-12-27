// 每天看一遍收录了的插件有没有新版，有就开 PR。只看 @version，没变高的改动不管
import { pathToFileURL } from 'node:url'
import { check, clean, isNewer, listed, manifest } from './lib.mjs'
import { client, locate, repository } from './github.mjs'
import { wasOpened, describe, open } from './pull.mjs'

/// 一个插件的新版。没有就是 null，不对劲就抛出
export async function newer(api, plugin) {
  const { source } = plugin, old = manifest(plugin.code), repo = await repository(api, source.repoID)
  if (repo.owner.id !== source.ownerID) throw new Error(`仓库换了主人：${source.author} → ${repo.owner.login}`)
  const file = await locate(api, repo, source.ref, source.path), m = manifest(file.code)
  if (m.id !== old.id) throw new Error(`@id 变了：${old.id} → ${clean(m.id)}`)
  if (!/^\d{1,6}(\.\d{1,6}){0,3}$/.test(m.version ?? '') || !isNewer(m.version, old.version)) return null
  const result = check(file.code)
  if (result.errors.length) throw new Error(`${m.version} 没通过检查：${result.errors.join('；')}`)
  return { result, code: file.code, source: { ...source, author: repo.owner.login, repo: repo.full_name, commit: file.commit }, old: { manifest: old } }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const api = client(process.env.GH_TOKEN)
  for (const plugin of listed('.').filter(p => !p.source.official)) {
    try {
      const found = await newer(api, plugin)
      if (!found) continue
      const m = found.result.manifest, branch = `update/${plugin.folder}-${m.version}`
      // 开过的不再开：还没审，或者审了没收
      if (wasOpened(branch)) continue
      console.log(open('.', branch, `Update ${clean(m.name)} ${m.version}`, describe(found.result, found.source, found.old), m, found.code, found.source))
    } catch (error) { console.log(`::warning title=${plugin.folder}::${clean(error.message)}`) } // 一个出问题不耽误别的
  }
}
