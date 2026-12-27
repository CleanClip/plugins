// 有人提交了一个 GitHub 地址：检查，没问题就开 PR
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { check, clean, isNewer, listed, manifest } from './lib.mjs'
import { client, locate, owns, parseAddress, Problem, repository } from './github.mjs'
import { describe, open } from './pull.mjs'

/// 只检查，不写任何东西
export async function review(api, issue, existing) {
  const body = issue.body ?? ''
  const address = parseAddress(body.match(/^### GitHub[^\n]*\n+([^\n]+)/m)?.[1] ?? '')
  if (!address) throw new Problem('Enter an address like `https://github.com/you/your-plugin`, or a link to the plugin file')
  if (!/^- \[x\]/im.test(body) || /^- \[ \]/m.test(body)) throw new Problem('Tick every box in the form')
  const repo = await repository(api, address)
  if (!await owns(api, issue.user, repo)) throw new Problem('Submit a repository of your own, or of an organization you are a public member of')
  const file = await locate(api, repo, address.ref, address.path), result = check(file.code), m = result.manifest
  if (result.errors.length) throw new Problem(result.errors.map(e => `- ${e}`).join('\n'))
  const taken = existing.find(p => p.folder === m.id.toLowerCase())
  if (taken && taken.source.repoID !== repo.id) throw new Problem(`\`@id\` ${clean(m.id)} is already taken. Choose another`)
  const old = taken && { manifest: manifest(taken.code) }
  if (old && !isNewer(m.version, old.manifest.version)) throw new Problem(`Version ${clean(old.manifest.version)} is already listed. Raise \`@version\` first`)
  // 用数字编号认仓库和作者，改名也找得到；转给了别人看得出来
  const source = { author: repo.owner.login, ownerID: repo.owner.id, repo: repo.full_name, repoID: repo.id, ref: address.ref && address.ref !== repo.default_branch && !/^[0-9a-f]{40}$/.test(address.ref) ? address.ref : null, path: file.path, commit: file.commit }
  return { result, code: file.code, source, old }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { issue } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
  const say = text => execFileSync('gh', ['issue', 'comment', String(issue.number), '--body', text], { stdio: 'inherit' })
  try {
    const { result, code, source, old } = await review(client(process.env.GH_TOKEN), issue, listed('.')), m = result.manifest
    const url = open('.', `submit/${issue.number}`, `${old ? 'Update' : 'Add'} ${clean(m.name)} ${m.version}`, describe(result, source, old, issue.number), m, code, source)
    say(`The automatic checks passed, and a person will review it next: ${url}\n\n自动检查通过了，接下来由人审核。`)
  } catch (error) {
    if (!(error instanceof Problem)) throw error
    say(`This can't be reviewed yet:\n\n${error.message}\n\nFix it, then edit this issue to check again.\n\n还不能审核，原因见上。改好后编辑一下这个 issue，就会重新检查。`)
  }
}
