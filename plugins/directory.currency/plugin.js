// @cleanclip-plugin
// @id        directory.currency
// @name      Convert currency
// @name:zh   汇率换算
// @about     $99 becomes ¥661.23 or the currency you pick, at the latest daily rate from Frankfurter. Only the currency code is sent
// @about:zh  $99 换成 ¥661.23，或你选的货币。用 Frankfurter 每天更新的汇率，只发送货币代码，不发送金额和文字
// @version   1.0
// @accepts   text/plain
// @match     ^(?=[\s\S]{1,60}$)\s*((US|HK|NT|A|C|S|R)?[$¥￥€£₩₹]\s?\d|(?i:USD|CNY|RMB|EUR|GBP|JPY|HKD|TWD|KRW|SGD|AUD|CAD|INR|CHF|THB|MYR)\s?\d|\d[\d,.]*\s?(万|千|[kKmM])?\s?(元|块|美元|美金|美刀|欧元|英镑|日元|日圆|円|港币|港元|台币|韩元|新币|澳元|加元|泰铢|(?i:USD|CNY|RMB|EUR|GBP|JPY|HKD|TWD|KRW|SGD|AUD|CAD|INR|CHF|THB|MYR|dollars|euros|pounds|yen)))
// @network   api.frankfurter.dev
// @setting   to text "Convert to 换成（用逗号隔开）" CNY, USD, EUR, JPY, GBP, HKD, TWD, KRW

const SIGNS = { USD: '$', CNY: '¥', EUR: '€', GBP: '£', JPY: 'JP¥', HKD: 'HK$', TWD: 'NT$', KRW: '₩', INR: '₹', SGD: 'S$', AUD: 'A$', CAD: 'C$' }
const NAMES = [[/US\$|美元|美金|美刀|dollars?/i, 'USD'], [/HK\$|港币|港元/i, 'HKD'], [/NT\$|台币/i, 'TWD'], [/A\$|澳元/, 'AUD'], [/C\$|加元/, 'CAD'], [/S\$|新币/, 'SGD'], [/€|欧元|euros?/i, 'EUR'], [/£|英镑|pounds?/i, 'GBP'], [/₩|韩元/, 'KRW'], [/₹/, 'INR'], [/日元|日圆|円|yen/i, 'JPY'], [/泰铢/, 'THB'], [/RMB|元|块/i, 'CNY'], [/\$/, 'USD']]
// 日元韩元没有小数
const WHOLE = new Set(['JPY', 'KRW'])

async function run (clip, ctx) {
  const text = clip.text.trim(), digits = text.match(/\d[\d,]*(?:\.\d+)?|\.\d+/)
  const code = text.toUpperCase().match(/USD|CNY|EUR|GBP|JPY|HKD|TWD|KRW|SGD|AUD|CAD|INR|CHF|THB|MYR/)
  // ¥ 可能是人民币也可能是日元：没写明就当人民币
  const from = code ? code[0] : (NAMES.find(([p]) => p.test(text)) || [0, /[¥￥]/.test(text) ? 'CNY' : null])[1]
  if (!digits || !from) return ctx.fail('No amount found. 没有找到金额')
  const after = text.slice(digits.index + digits[0].length).trim(), times = /^万/.test(after) ? 1e4 : /^千|^k(?![a-z])/i.test(after) ? 1e3 : /^m(?![a-z])/i.test(after) ? 1e6 : 1
  const amount = Number(digits[0].replace(/,/g, '')) * times
  const wanted = [...new Set((ctx.settings.to.toUpperCase().match(/[A-Z]{3}/g) || []).map(c => c === 'RMB' ? 'CNY' : c))].filter(c => c !== from).slice(0, 20)
  if (!wanted.length) return ctx.fail('Fill in the currencies to convert to, such as USD, EUR. 请在选项里填写要换成的货币，例如 USD, EUR')
  const r = await ctx.fetch('https://api.frankfurter.dev/v2/rates?base=' + from + '&quotes=' + wanted.join(','))
  if (!r.ok) return ctx.fail('The rates could not be loaded, please try again (' + r.status + '). 没有取到汇率，请稍后再试')
  const rates = await r.json(), list = Array.isArray(rates) ? rates : []
  const show = (n, c) => (SIGNS[c] || c + ' ') + n.toFixed(WHOLE.has(c) ? 0 : n && n < 1 ? 4 : 2).replace(/\B(?=(\d{3})+(?!\d))(?<!\.\d*)/g, ',')
  const choices = wanted.map(c => { const found = list.find(x => x.quote === c); return found && { title: c, value: show(amount * found.rate, c) } }).filter(Boolean)
  return choices.length ? ctx.choose(choices) : ctx.fail('No rate for these currencies. 没有这些货币的汇率')
}
