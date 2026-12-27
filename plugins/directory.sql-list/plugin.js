// @cleanclip-plugin
// @id        directory.sql-list
// @name      Lines to SQL list
// @name:zh   多行转 SQL 列表
// @about     One value per line becomes ('a', 'b', 'c')
// @about:zh  每行一个值，变成 ('a', 'b', 'c')
// @version   1.1
// @accepts   text/plain
// @match     ^[^\n]+\n[^\n]+

function run (clip) {
  const values = [...new Set(clip.text.split(/\r?\n/).map(s => s.trim().replace(/,$/, '')).filter(Boolean))]
  // 全是数字才不加引号；0 开头的多半是编号，不能当数字
  const numeric = values.every(v => /^-?(0|[1-9]\d{0,17})(\.\d+)?$/.test(v))
  return '(' + values.map(v => numeric ? v : "'" + v.replace(/'/g, "''") + "'").join(', ') + ')'
}
