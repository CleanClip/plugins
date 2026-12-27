// 把一个插件的某一版写进 plugins/，开 PR 给人审
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clean } from './lib.mjs'

const run = (command, ...args) => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

export function describe({ manifest: m, warnings }, source, old, issue) {
  const link = `https://github.com/${source.repo}/blob/${source.commit}/${source.path.split('/').map(encodeURIComponent).join('/')}`
  const added = old ? m.network.filter(h => !old.manifest.network.includes(h)) : []
  const rows = [
    ['插件', `${clean(m.name)}（\`${clean(m.id)}\`）`], ['说明', clean(m.about)], ['版本', old ? `${clean(old.manifest.version)} → ${clean(m.version)}` : clean(m.version)],
    ['作者', clean(source.author)], ['原文件', link], ['处理', m.accepts.map(a => `\`${clean(a)}\``).join('、')],
    ['联网', m.network.length ? m.network.map(h => `${h === 'images' ? '下载内容里引用的图片' : `\`${h}\``}${added.includes(h) ? '（**新增**）' : ''}`).join('、') : '不联网'],
    ['AI', m.ai ? `会用用户的 AI 服务${old && !old.manifest.ai ? '（**新增**）' : ''}` : '不用'],
  ]
  return [
    '| | |', '|---|---|', ...rows.map(([a, b]) => `| ${a} | ${b} |`), '',
    warnings.length ? '**要留意**\n\n' + warnings.map(w => `- ${w}`).join('\n') : '自动检查没有发现要留意的地方。', '',
    '**合并前请看**', '', '- [ ] 代码做的事和说明一致', '- [ ] 发出去的只有做这件事需要的内容，去的是写明的主机', '- [ ] 名字和说明没有冒充别人', '',
    '合并后自动上架。不收就关掉这个 PR。', issue ? `\nCloses #${issue}` : '',
  ].join('\n')
}

export function write(root, m, code, source) {
  const folder = join(root, 'plugins', m.id.toLowerCase())
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'plugin.js'), code)
  writeFileSync(join(folder, 'source.json'), JSON.stringify(source, null, 2) + '\n')
}

/// 关掉的也算：审过没收的，不再开一次
export const wasOpened = branch => run('gh', 'pr', 'list', '--head', branch, '--state', 'all', '--json', 'number', '--jq', 'length') !== '0'

export function open(root, branch, title, body, m, code, source) {
  run('git', 'checkout', '-q', '-B', branch, 'origin/main')
  write(root, m, code, source)
  run('git', 'add', '--', `plugins/${m.id.toLowerCase()}`)
  run('git', '-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-q', '-m', title)
  run('git', 'push', '-q', '--force', 'origin', branch)
  const now = run('gh', 'pr', 'list', '--head', branch, '--state', 'open', '--json', 'url', '--jq', '.[0].url // ""')
  if (now) run('gh', 'pr', 'edit', now, '--title', title, '--body', body)
  const url = now || run('gh', 'pr', 'create', '--base', 'main', '--head', branch, '--title', title, '--body', body)
  run('git', 'checkout', '-q', '--detach', 'origin/main')
  return url
}
