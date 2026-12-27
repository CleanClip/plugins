// @cleanclip-plugin
// @id        directory.mask
// @name      Hide private details
// @name:zh   打码
// @about     Masks phone numbers, ID numbers, card numbers, email addresses and labelled names
// @about:zh  遮住手机号、证件号、卡号和邮箱，写明是姓名的也遮住
// @version   1.0
// @accepts   text/plain
// @match     (?<![\d.])1[3-9]\d[- ]?\d{4}[- ]?\d{4}(?!\d)|(?<!\d)[1-9]\d{5}(19|20)\d{9}[\dXx](?!\d)|(?<!\d)\d{4}([- ]?)\d{4}\2\d{4}\2\d{1,7}(?!\d)|[\w.+-]@[\w-]{1,63}\.\w|(姓名|联系人|收件人|收货人|寄件人)\s*[:：]|(?<!\d)0\d{2,3}-\d{7,8}|\(\d{3}\) ?\d{3}-\d{4}|(?<![\d-])\d{3}-\d{2,3}-\d{4}(?![\d-])

const luhn = d => [...d].reverse().reduce((n, c, i) => { let x = Number(c); if (i % 2 && (x *= 2) > 9) x -= 9; return n + x }, 0) % 10 === 0
// 只留头尾的数字，空格和横线照旧
const keep = (s, head, tail) => { const total = s.replace(/\D/g, '').length; let i = 0; return s.replace(/\d/g, d => { i++; return i <= head || i > total - tail ? d : '*' }) }
const name = n => /^[\u4e00-\u9fff]/.test(n) ? n[0] + '*'.repeat(Math.max(1, [...n].length - 1)) : n.replace(/(\p{L})[\p{L}'’-]*/gu, '$1***')

function run (clip, ctx) {
  const t = (zh, en) => /^zh/.test(ctx.language) ? zh : en
  const out = clip.text
    .replace(/([\w.+-]+)@([\w-]+(?:\.[\w-]+)+)/g, (_, a, b) => a[0] + '***@' + b)
    // 身份证，末位可能是 X
    .replace(/(?<!\d)([1-9]\d{5})(?:19|20)\d{9}[\dXx](?!\d)/g, s => s.slice(0, 3) + '*'.repeat(11) + s.slice(-4))
    .replace(/(?<![\d.])((?:\+?86[- ]?)?)(1[3-9]\d[- ]?\d{4}[- ]?\d{4})(?!\d)/g, (_, a, b) => a + keep(b, 3, 4))
    .replace(/(?<![\d.])\d{4}([- ]?)\d{4}\1\d{4}\1\d{1,4}(?:\1\d{1,3})?(?!\d)/g, s => luhn(s.replace(/\D/g, '')) ? keep(s, 0, 4) : s)
    .replace(/(?<!\d)0\d{2,3}-\d{7,8}(?!\d)|(?<!\d)\(\d{3}\) ?\d{3}-\d{4}(?!\d)|(?<![\d-])\d{3}-\d{3}-\d{4}(?![\d-])|(?<![\d-])\d{3}-\d{2}-\d{4}(?![\d-])/g, s => keep(s, /^0/.test(s) ? s.indexOf('-') : 0, 4))
    // 名字只认写明了的，猜的容易错
    .replace(/((?:姓名|联系人|收件人|收货人|寄件人)\s*[:：]\s*)([\u4e00-\u9fff·]{2,6}|[A-Z][\w'’.-]*(?: [A-Z][\w'’.-]*){0,3})/g, (_, a, b) => a + name(b))
  return out === clip.text ? ctx.fail(t('没有找到要遮住的内容', 'Nothing to hide here')) : out
}
