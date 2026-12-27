// @cleanclip-plugin
// @id        directory.markdown-to-slack
// @name      Markdown for Slack
// @name:zh   Markdown 转 Slack 写法
// @about     Bold, links and headings the way Slack writes them
// @about:zh  粗体、链接、标题换成 Slack 的写法
// @version   1.1
// @accepts   text/plain
// @match     \*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\n]+\)|(^|\n)#{1,6} \S|~~[^~\n]+~~

function run (clip) {
  // 代码块和行内代码不动
  return clip.text.split(/(```[\s\S]*?```|`[^`\n]+`)/).map((part, i) => i % 2 ? part : part
    .replace(/(?<!\*)\*(?![*\s])([^*\n]+?)\*(?!\*)/g, '_$1_')
    .replace(/^#{1,6} +(.+?) *#*$/gm, (_, t) => '*' + t.replace(/\*\*/g, '') + '*')
    .replace(/\*\*([^*\n]+)\*\*/g, '*$1*')
    .replace(/~~([^~\n]+)~~/g, '~$1~')
    .replace(/!?\[([^\]\n]+)\]\((https?:[^)\s]+)[^)\n]*\)/g, '<$2|$1>')
    .replace(/^(\s*)[-*+] /gm, '$1• ')).join('')
}
