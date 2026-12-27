// @cleanclip-plugin
// @id        directory.chat-tidy
// @name      Tidy up a chat log
// @name:zh   整理聊天记录
// @about     Removes the time before each message. Keep the names or only the words
// @about:zh  去掉每句前面的时间，留不留名字由你选
// @version   1.0
// @accepts   text/plain
// @match     (?m)((^\[?([\d/.年月日-]{4,12},? ?)?\d{1,2}:\d{2}|\d{1,2}:\d{2}(:\d{2})?( ?[APap][Mm])?\]?[:：]?\s*$)[\s\S]*?\n([^\n]{0,60}\d{1,2}:\d{2}(:\d{2})?( ?[APap][Mm])?\]?[:：]?\s*$|\[?([\d/.年月日-]{4,12},? ?)?\d{1,2}:\d{2})|^[^\s:：\n][^:：\n]{0,29}[:：][ \t]*\r?\n[^\n]+[\s\S]*?\n[^\s:：\n][^:：\n]{0,29}[:：][ \t]*\r?\n)

const DATE = '(?:\\d{4}[-/.年]\\d{1,2}[-/.月]\\d{1,2}日?|\\d{1,2}[-/.月]\\d{1,2}(?:[-/.]\\d{2,4}|日)?|(?:今天|昨天|前天|星期.|周.|Today|Yesterday|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*))'
const CLOCK = '(?:(?:上午|下午|早上|晚上|中午|凌晨)?\\s?\\d{1,2}:\\d{2}(?::\\d{2})?(?:\\s?[APap]\\.?[Mm]\\.?)?)'
const STAMP = '(?:' + DATE + '[,，]?\\s*' + CLOCK + '|' + CLOCK + '(?:[,，]?\\s*' + DATE + ')?)'
const SHAPES = [
  // WhatsApp：[10:23, 27/12/2026] 张三: 你好；也可能是 27/12/2026, 10:23 - 张三: 你好
  [new RegExp('^\\[?' + STAMP + '\\]?\\s*(?:[-–]\\s*)?([^:：\\n]{1,40})[:：]\\s+(.+)$'), m => ({ name: m[1], text: m[2] })],
  // Telegram：张三, [27.12.2026 10:23]
  [new RegExp('^(.{1,40}?)[,，]?\\s*\\[' + STAMP + '\\][:：]?\\s*(.*)$'), m => ({ name: m[1], text: m[2] })],
  // 微信、QQ、飞书：张三 2026/12/27 10:23
  [new RegExp('^(\\S.{0,39}?)\\s+' + STAMP + '[:：]?\\s*$'), m => ({ name: m[1], text: '' })],
  // 时间在前：10:23 张三
  [new RegExp('^\\[?' + STAMP + '\\]?\\s+(\\S.{0,29}?)[:：]\\s*(.*)$'), m => ({ name: m[1], text: m[2] })],
]
const ALONE = new RegExp('^\\s*[\\[(—–-]*\\s*' + STAMP + '\\s*[\\])—–-]*\\s*$')

function read (text) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/[\u200e\u200f\u202a-\u202e]/g, '').split('\n'), list = []
  // 名字单独一行、后面是冒号的（微信）：至少出现两次才算，免得把正文当名字
  const heads = lines.filter((l, i) => /^[^\s:：][^:：]{0,29}[:：]\s*$/.test(l) && (i === 0 || !lines[i - 1].trim()) && lines[i + 1]?.trim())
  const usesHeads = heads.length > 1 && !lines.some(l => SHAPES.some(([p]) => p.test(l)))
  let now = null
  const add = name => { now = { name: name.trim(), lines: [] }; list.push(now) }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (usesHeads) { if (heads.includes(line) && (i === 0 || !lines[i - 1].trim())) { add(line.replace(/[:：]\s*$/, '')); continue } } else {
      const hit = SHAPES.map(([p, f]) => { const m = line.match(p); return m && f(m) }).find(Boolean)
      if (hit) { add(hit.name); if (hit.text) now.lines.push(hit.text); continue }
      // Slack：名字一行，时间另起一行
      if (ALONE.test(line)) { const before = now ? now.lines : null, last = before && before.at(-1); if (before && !now.name && before.length === 1 && last.length < 30) { list.pop(); add(last) } else if (before && before.length > 1 && last.trim() && last.trim().length < 30 && !before.at(-2).trim()) { before.pop(); add(last) } continue }
    }
    if (!now) { if (line.trim()) { now = { name: '', lines: [line] }; list.push(now) } } else now.lines.push(line)
  }
  return list.map(m => ({ name: m.name, text: m.lines.join('\n').trim() })).filter(m => m.text)
}

function run (clip, ctx) {
  const t = (zh, en) => /^zh/.test(ctx.language) ? zh : en
  const list = read(clip.text)
  if (list.filter(m => m.name).length < 2) return ctx.fail(t('没有认出是聊天记录', 'This does not look like a chat log'))
  // 同一个人连着说的合在一起
  const grouped = list.reduce((all, m) => { const last = all.at(-1); if (last && last.name === m.name) last.text += '\n' + m.text; else all.push({ ...m }); return all }, [])
  const mark = /[\u4e00-\u9fff]/.test(clip.text) ? '：' : ': '
  return ctx.choose([{ title: t('留下名字', 'With names'), value: grouped.map(m => (m.name ? m.name + mark : '') + m.text).join('\n') }, { title: t('只留内容', 'Words only'), value: list.map(m => m.text).join('\n') }])
}
