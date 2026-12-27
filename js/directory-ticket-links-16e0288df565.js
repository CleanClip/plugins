// @cleanclip-plugin
// @id        directory.ticket-links
// @name      Ticket numbers to links
// @name:zh   工单号转链接
// @about     Turns ABC-123 into a Markdown link to your issue tracker
// @about:zh  把 ABC-123 变成指向你工单系统的 Markdown 链接
// @version   1.1
// @accepts   text/plain
// @match     \b[A-Z][A-Z0-9]+-[0-9]+\b
// @setting   base text "Address prefix 网址前缀 (https://example.com/browse/)"

function run (clip, ctx) {
  const base = (ctx.settings.base || '').trim()
  if (!/^https?:\/\/\S+$/.test(base)) throw new Error('Fill in the address prefix in the plugin settings. 请先在插件设置里填写网址前缀')
  // 代码、已有链接和网址原样保留
  return clip.text.replace(/`[^`\n]*`|\[[^\]\n]*\]\([^)\n]*\)|https?:\/\/\S+|(?<![\w-])([A-Z][A-Z0-9]+-[0-9]+)(?![\w-])/g,
    (all, id) => id && !/^(UTF|SHA|ISO|MD)-/.test(id) ? `[${id}](${base}${id})` : all)
}
