// @cleanclip-plugin
// @id        directory.chinese-variants
// @name      Simplified ⇄ Traditional Chinese
// @name:zh   简繁转换
// @about     Converts between Simplified Chinese and the Traditional Chinese of Taiwan and Hong Kong, including regional words
// @about:zh  简体、台湾、香港用字互换，地区用词也换
// @version   1.0
// @accepts   text/plain
// @match     ^(?![\s\S]*[\u3040-\u30ff])[\s\S]*[\u4e00-\u9fff]
// @use       opencc

function run (clip, ctx) {
  const t = (zh, en) => /^zh/.test(ctx.language) ? zh : en
  const text = clip.text, make = (from, to) => OpenCC.Converter({ from, to })(text)
  const changes = other => [...text].reduce((n, c, i, all) => n + (c !== other[i] ? 1 : 0), 0) // 只按字换，长度不变
  const simple = make('t', 'cn'), full = make('cn', 't')
  const isTraditional = changes([...simple]) > changes([...full])
  // 用词也换：软件 → 軟體
  const list = isTraditional
    ? [{ title: t('简体', 'Simplified'), value: make('twp', 'cn') }, { title: t('台湾繁体', 'Traditional, Taiwan'), value: make('hk', 'twp') }, { title: t('香港繁体', 'Traditional, Hong Kong'), value: make('twp', 'hk') }]
    : [{ title: t('台湾繁体', 'Traditional, Taiwan'), value: make('cn', 'twp') }, { title: t('香港繁体', 'Traditional, Hong Kong'), value: make('cn', 'hk') }, { title: t('简体', 'Simplified'), value: simple }]
  const rest = list.filter(c => c.value !== text)
  return rest.length ? ctx.choose(rest) : ctx.fail(t('这段话简体和繁体写法一样', 'This text is the same in Simplified and Traditional Chinese'))
}
