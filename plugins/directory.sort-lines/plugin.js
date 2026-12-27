// @cleanclip-plugin
// @id        directory.sort-lines
// @name      Sort lines, remove duplicates
// @name:zh   按行排序并去重
// @about     Numbers inside text sort by value, so item 2 comes before item 10
// @about:zh  文字里的数字按大小排，第 2 项排在第 10 项前面
// @version   1.1
// @accepts   text/plain
// @match     ^[^\n]*\n[^\n]*\n?[^\n]*

function run (clip) {
  const lines = clip.text.replace(/\r\n?/g, '\n').split('\n').filter(l => l.trim())
  const key = s => s.replace(/\d+/g, n => n.replace(/^0+(?=\d)/, '').padStart(20, '0')).toLowerCase()
  return [...new Set(lines)].map(l => [key(l), l]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(p => p[1]).join('\n')
}
