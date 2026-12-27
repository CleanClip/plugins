// @cleanclip-plugin
// @id        directory.pinyin
// @name      Add pinyin
// @name:zh   标拼音
// @about     Pinyin with tone marks, beside each character, or without tones
// @about:zh  带声调、逐字标注，或不带声调
// @version   1.0
// @accepts   text/plain
// @match     ^(?=[\s\S]{1,60}$)(?![\s\S]*[\u3040-\u30ff])[\s\S]*[\u4e00-\u9fff]
// @use       pinyin

function run (clip, ctx) {
  const t = (zh, en) => /^zh/.test(ctx.language) ? zh : en
  const lines = clip.text.trim().split(/\r?\n/), isHan = c => /\p{Script=Han}/u.test(c)
  const each = (line, tone) => pinyinPro.pinyin(line, { type: 'all', toneType: tone }).map(p => ({ c: p.origin, p: isHan(p.origin) ? p.pinyin : '' }))
  // 标点不留空格，别的词之间留一个
  const join = list => list.reduce((out, { c, p }, i) => out + (p ? (out && !/[\s(（“‘「《]$/.test(out) ? ' ' : '') + p : i && list[i - 1].p && /[\p{L}\p{N}]/u.test(c) ? ' ' + c : c), '').replace(/([\u3000-\u303f\uff00-\uffef”’]) +/g, '$1').replace(/ {2,}/g, ' ').trim()
  const make = f => lines.map(f).join('\n')
  return ctx.choose([
    { title: t('带声调', 'With tones'), value: make(l => join(each(l, 'symbol'))) },
    { title: t('逐字标注', 'Beside each character'), value: make(l => each(l, 'symbol').map(({ c, p }) => p ? c + '(' + p + ')' : c).join('')) },
    { title: t('不带声调', 'Without tones'), value: make(l => join(each(l, 'none'))) }
  ])
}
