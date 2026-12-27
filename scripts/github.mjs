// 只读地看作者的仓库
import { isPlugin, MAX_BYTES } from './lib.mjs'

export class Problem extends Error {}

export function client(token, fetcher = fetch) {
  return async (path, { raw = false } = {}) => {
    const response = await fetcher('https://api.github.com' + path, { headers: { accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'user-agent': 'plugin-directory', ...(token ? { authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(20_000) })
    if (response.status === 404 || response.status === 422) return null
    if (!response.ok) throw new Error(`GitHub ${response.status}: ${path}`)
    return raw ? await response.text() : response.status === 204 ? true : await response.json()
  }
}

const encode = path => path.split('/').map(encodeURIComponent).join('/')

/// https://github.com/作者/仓库[/tree|blob/分支/路径]
export function parseAddress(text) {
  const m = text.trim().match(/^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:\/(tree|blob)\/([^/\s?#]+)(?:\/([^\s?#]*))?)?\/?(?:[?#]\S*)?$/)
  if (!m) return null
  const path = decodeURIComponent(m[5] ?? '').replace(/\/+$/, '')
  if (path.split('/').includes('..')) return null
  return { owner: m[1], repo: m[2], ref: m[4] ? decodeURIComponent(m[4]) : null, path }
}

export async function repository(api, place) {
  const repo = await api(typeof place === 'number' ? `/repositories/${place}` : `/repos/${place.owner}/${place.repo}`)
  if (!repo || repo.private) throw new Problem('The repository does not exist or is not public')
  return repo
}

/// 本人的仓库，或者本人公开所属的组织的仓库
export async function owns(api, user, repo) {
  if (user.id === repo.owner.id) return true
  return repo.owner.type === 'Organization' && !!(await api(`/orgs/${encodeURIComponent(repo.owner.login)}/public_members/${encodeURIComponent(user.login)}`))
}

export async function read(api, repo, path, commit) {
  return await api(`/repos/${repo.full_name}/contents/${encode(path)}?ref=${encodeURIComponent(commit)}`, { raw: true })
}

/// 锁定到一个 commit，再从里面找出那个插件文件
export async function locate(api, repo, ref, path) {
  const commit = (await api(`/repos/${repo.full_name}/commits/${encodeURIComponent(ref ?? repo.default_branch)}`))?.sha
  if (!commit) throw new Problem('The branch or commit was not found')
  if (path.endsWith('.js')) {
    const code = await read(api, repo, path, commit)
    if (code === null) throw new Problem('The file was not found')
    return { commit, path, code }
  }
  const tree = await api(`/repos/${repo.full_name}/git/trees/${commit}?recursive=1`)
  const files = (tree?.tree ?? []).filter(f => f.type === 'blob' && f.path.endsWith('.js') && f.size <= MAX_BYTES && (!path || f.path.startsWith(path + '/')) && !/(^|\/)(node_modules|\.[^/]+)\//.test(f.path))
  if (files.length > 60) throw new Problem('There are too many .js files. Link to the plugin file itself')
  const found = []
  for (const file of files) { const code = await read(api, repo, file.path, commit); if (code !== null && isPlugin(code)) found.push({ commit, path: file.path, code }) }
  if (!found.length) throw new Problem('No .js file starting with `// @cleanclip-plugin` was found')
  if (found.length > 1) throw new Problem(`The repository has ${found.length} plugins. Submit one at a time, linking to the file itself`)
  return found[0]
}
