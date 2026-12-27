// @cleanclip-plugin
// @id        directory.extract
// @name      Pick out details
// @name:zh   提取信息
// @about     Finds codes, links, email addresses, phone numbers and amounts, and you paste the one you need
// @about:zh  挑出验证码、链接、邮箱、电话和金额，选一个贴
// @version   1.0
// @accepts   text/plain
// @match     ^(?!\s*\S+\s*$)[\s\S]*?([\w.+-]@[\w-]{1,63}\.\w|https?://\w|(?<![\d.])1[3-9]\d[- ]?\d{4}[- ]?\d{4}(?!\d)|\+\d{1,3}[- ]?\(?\d|(?<!\d)0\d{2,3}-\d{7,8}|\(\d{3}\) ?\d{3}-\d{4}|[¥￥$€£]\s?\d|\d\s?(元|块钱|美元|万元)|(验证码|校验码|动态码|(?i:code|otp))[^\n]{0,20}?\d{4})

const NAMES = { otp: ['验证码', 'Code', 'codes'], link: ['链接', 'Link', 'links'], email: ['邮箱', 'Email', 'email addresses'], amount: ['金额', 'Amount', 'amounts'], phone: ['电话', 'Phone', 'phone numbers'] }

function run (clip, ctx) {
  const zh = /^zh/.test(ctx.language), t = (a, b) => zh ? a : b
  let text = clip.text
  const found = []
  // 找到的先挖掉，免得链接里的数字又当成电话
  const take = (kind, pattern, clean = m => m[0]) => {
    const list = []
    text = text.replace(pattern, (...m) => { const v = clean(m); if (!v) return m[0]; if (!list.includes(v)) list.push(v); return ' '.repeat(m[0].length) })
    if (list.length) found.push([kind, list])
  }
  take('otp', /(?:验证码|校验码|动态码|\b(?:code|otp))[^\n\d]{0,20}(\d{4,8})(?!\d)|(?<!\d)(\d{4,8})(?!\d)[^\n\d]{0,12}(?:验证码|校验码|动态码|is your\b[^\n]{0,30}\bcode)/gi, m => m[1] || m[2])
  take('link', /(?:https?:\/\/|(?<![\w@.])www\.)[^\s\u2e80-\u9fff\uff00-\uffef<>"'“”‘’]+/gi, m => { let v = m[0].replace(/[.,;:!?]+$/, ''); while (/[)\]]$/.test(v) && (v.match(/[(\[]/g) || []).length < (v.match(/[)\]]/g) || []).length) v = v.slice(0, -1); return v })
  take('email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}/g)
  take('amount', /(?:(?:US|HK|NT|A|C|S)?[$¥￥€£]|\b(?:CNY|RMB|USD|EUR|GBP|HKD|JPY|TWD)\s)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:万|亿|[kKmM]\b))?|(?<![\d.])\d[\d,]*(?:\.\d+)?\s?(?:万元|亿元|元|块钱|美元|美金|欧元|英镑|日元|港币|港元|万美元)/g, m => m[0].trim())
  take('phone', /(?<![\d.])(?:\+?86[- ]?)?1[3-9]\d[- ]?\d{4}[- ]?\d{4}(?!\d)|(?<!\d)0\d{2,3}[- ]\d{7,8}(?!\d)|\+\d{1,3}[- ]?(?:\(\d{1,4}\)[- ]?)?\d{2,4}(?:[- ]?\d{2,4}){1,3}(?!\d)|(?<!\d)\(\d{3}\) ?\d{3}-\d{4}(?!\d)|(?<![\d-])\d{3}-\d{3}-\d{4}(?![\d-])|(?<![\d-])[48]00-?\d{3,4}-?\d{3,4}(?![\d-])/g, m => m[0].trim())
  if (!found.length) return ctx.fail(t('没有找到能提取的内容', 'Nothing to pick out here'))
  const all = found.filter(([, list]) => list.length > 1).map(([kind, list]) => ({ title: t('全部', 'All ') + NAMES[kind][zh ? 0 : 2], value: list.join('\n') }))
  const each = found.flatMap(([kind, list]) => list.map(value => ({ title: NAMES[kind][zh ? 0 : 1], value })))
  return ctx.choose([...each.slice(0, 30 - all.length), ...all])
}
