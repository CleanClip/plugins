// @cleanclip-plugin
// @id        directory.translate-deepl
// @name      Translate with DeepL
// @name:zh   用 DeepL 翻译
// @about     Chinese to English, everything else to Chinese, or the language you set. Also reads text in pictures. Needs a DeepL API key
// @about:zh  中文译成英文，其他译成中文，也可以指定语言。图片里的字也能译。需要 DeepL 的 API 密钥
// @version   1.1
// @accepts   text/plain, image-text
// @network   api-free.deepl.com, api.deepl.com
// @setting   key secret "DeepL API key 密钥"
// @setting   target text "Always translate to 固定译成 (EN-US, ZH-HANS, JA…)"

async function run (clip, ctx) {
  const key = (ctx.settings.key || '').trim()
  if (!key) return ctx.fail('Fill in the DeepL API key in the plugin settings. 请先在插件设置里填写 DeepL 密钥')
  const isChinese = /[\u4e00-\u9fff]/.test(clip.text) && !/[\u3040-\u30ff]/.test(clip.text)
  const target = (ctx.settings.target || '').trim().toUpperCase() || (isChinese ? 'EN-US' : 'ZH-HANS')
  // 免费账号的密钥以 :fx 结尾，用另一个地址
  const r = await ctx.fetch(`https://${key.endsWith(':fx') ? 'api-free' : 'api'}.deepl.com/v2/translate`, {
    method: 'POST', headers: { Authorization: 'DeepL-Auth-Key ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: [clip.text], target_lang: target })
  })
  if (r.status === 403) return ctx.fail('DeepL did not accept the key. DeepL 不认这个密钥')
  if (r.status === 456) return ctx.fail('This month\'s DeepL quota is used up. DeepL 本月额度用完了')
  if (!r.ok) return ctx.fail('DeepL: ' + r.status)
  return ctx.paste((await r.json()).translations[0].text)
}
