// @cleanclip-plugin
// @id        directory.clean-ai-text
// @name      Clean up AI text
// @name:zh   清理 AI 文字
// @about     Removes invisible characters, asterisks, hash marks and citation marks. Can replace long dashes too
// @about:zh  去掉看不见的字符、星号、井号和引用标记，破折号也可以换掉
// @version   1.0
// @accepts   text/plain
// @match     [\u00a0\u00ad\u200b-\u200f\u202a-\u202f\u2060-\u2064\ufeff\ue200-\ue206]|\*\*\S|(?m:^#{1,6} )|—|【\d+[†:]|:contentReference|utm_source=(chatgpt|openai|perplexity)
// @setting   dash choice "Long dashes 破折号" Keep 不动|Comma 换成逗号|Hyphen 换成短横线

// 看不见的字符。表情、阿拉伯文、印度文字要靠其中几个才能显示对，只在别处删
const joins = c => c && /[\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f\u0590-\u08ff\u0900-\u0dff\u1000-\u109f\u1780-\u17ff]/u.test(c)
function visible (text) {
  const all = [...text]
  return all.filter((c, i) => {
    if (/[\u00ad\u200b\u2060-\u2064\ufeff\u202a-\u202e]/.test(c)) return false
    return /[\u200c-\u200f]/.test(c) ? joins(all[i - 1]) || joins(all[i + 1]) : true
  }).join('').replace(/[\u00a0\u202f]/g, ' ')
}

function run (clip, ctx) {
  const t = (zh, en) => /^zh/.test(ctx.language) ? zh : en
  // 代码块里的星号和井号是代码，只清掉看不见的字符
  const parts = visible(clip.text).split(/(```[\s\S]*?(?:```|$)|`[^`\n]+`)/).map((part, i) => {
    if (i % 2) return part
    part = part
      .replace(/【\d+[†:][^】\n]*】/g, '').replace(/:contentReference\[[^\]\n]*\](?:\{[^}\n]*\})?/g, '').replace(/\ue200[^\ue201\n]*\ue201/g, '').replace(/[\ue200-\ue206]/g, '')
      .replace(/([?&])utm_source=(?:chatgpt|openai|perplexity)[\w.]*(&?)/g, (_, a, b) => b ? a : '')
      .replace(/\*\*\*(\S(?:[^*\n]*\S)?)\*\*\*/g, '$1').replace(/\*\*(\S(?:[^*\n]*\S)?)\*\*/g, '$1')
      .replace(/^#{1,6} +/gm, '').replace(/^(\s*)[*] +/gm, '$1- ').replace(/^ *(?:---+|\*\*\*+) *\n/gm, '')
    const dash = ctx.settings.dash || ''
    if (dash.startsWith('Comma')) part = part.replace(/([^\n]?)[ \t]*(?:——|—)[ \t]*(?=([^\n]?))/g, (_, a, b) => !a || !b ? a : /[\u2e80-\u9fff\uff00-\uffef”’」』）》]/.test(a) || /[\u2e80-\u9fff]/.test(b) ? a + '，' : a + ', ')
    if (dash.startsWith('Hyphen')) part = part.replace(/[ \t]*(?:——|—)[ \t]*/g, ' - ')
    return part
  })
  const out = parts.join('').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim()
  return out === clip.text.trim() ? ctx.fail(t('没有要清理的。想换掉破折号，在这个插件的选项里选', 'Nothing to clean up. To replace long dashes, choose it in this plugin’s options')) : out
}
