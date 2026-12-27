// @cleanclip-plugin
// @id        directory.add-task
// @name      Add to Things, Todoist or OmniFocus
// @name:zh   加到待办（Things、Todoist、OmniFocus）
// @about     The first line becomes the task, the rest goes into the notes, with a link to the page it came from
// @about:zh  第一行是任务，其余写进备注，并带上来源网页的链接
// @version   1.0
// @accepts   text/plain, image-text
// @match     ^(?=[\s\S]{1,5000}$)[\s\S]*\S
// @setting   app choice "Add to 加到" Things|Todoist|OmniFocus

function run (clip, ctx) {
  const [first, ...rest] = clip.text.trim().split(/\r?\n/)
  // 开头的「- [ ]」「1.」不要；太长的一行，全文放进备注
  const line = first.replace(/^\s*(?:[-*•]\s+)?(?:\[[ xX]?\]\s*)?(?:\d+[.)、]\s*)?/, '').trim() || first.trim(), isLong = [...line].length > 120
  const title = isLong ? [...line].slice(0, 100).join('') + '…' : line
  const notes = [isLong ? clip.text.trim() : rest.join('\n').trim(), clip.sourceURL && !clip.text.includes(clip.sourceURL) ? clip.sourceURL : ''].filter(Boolean).join('\n\n')
  const link = (base, o) => ctx.open(base + '?' + Object.entries(o).filter(([, v]) => v).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&'))
  switch (ctx.settings.app) {
    case 'Todoist': return link('todoist://addtask', { content: title, description: notes })
    case 'OmniFocus': return link('omnifocus:///add', { name: title, note: notes })
    default: return link('things:///add', { title, notes, 'show-quick-entry': 'true' })
  }
}
