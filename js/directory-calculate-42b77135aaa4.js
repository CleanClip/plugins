// @cleanclip-plugin
// @id        directory.calculate
// @name      Calculate
// @name:zh   算一下
// @about     Pastes the answer to a sum, or the total of a column of numbers
// @about:zh  算式贴出得数，一列数字贴出合计
// @version   1.0
// @accepts   text/plain
// @match     ^(?!\s*(19|20)\d\d[-/]\d{1,2}\s*$)(?!\s*\d{4}([-/.])\d{1,2}\2\d{1,2}\s*$)(?!\s*0?\d{2,4}-\d{7,8}\s*$)(?!\s*\d{3}-\d{3,4}-\d{4}\s*$)(?!\s*(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|[12]\d|3[01])([-/]\d{2,4})?\s*$)\s*[-+−(（]*[¥￥$€£]?\s?\.?\d[\d,.\s%)）¥￥$€£]*([-+−–*×xX·•/÷^][-+−\d,.\s%()（）¥￥$€£*×xX·•/÷^]*[\d%)）])\s*[=＝]?\s*$|^\s*[-+−]?[¥￥$€£]?\s?\d[\d,]*(\.\d+)?[ \t]*(元|%)?[ \t]*(\r?\n\s*[-+−]?[¥￥$€£]?\s?\d[\d,]*(\.\d+)?[ \t]*(元|%)?[ \t]*)+\s*$

// 用整数算小数，0.1 + 0.2 才是 0.3。除不尽的留 12 位
const tidy = n => { if (!Number.isFinite(n)) throw new Error('not-math'); const r = Number(n.toPrecision(14)); return r }
const comma = s => s.replace(/^(-?\d+)/, d => d.replace(/\B(?=(\d{3})+(?!\d))/g, ','))
function show (n, grouped) {
  let s = Math.abs(n) >= 1e21 || (n && Math.abs(n) < 1e-9) ? String(n) : tidy(n).toFixed(10).replace(/\.?0+$/, '')
  if (s === '-0') s = '0'
  return grouped ? comma(s) : s
}

function value (text) {
  const T = text.replace(/[¥￥$€£\s]/g, '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').match(/\d+(?:\.\d+)?|\.\d+|[-+*/^%()]/g)
  if (!T || T.join('') !== text.replace(/[¥￥$€£\s]/g, '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1')) throw new Error('not-math')
  let i = 0
  const primary = () => {
    const t = T[i++]
    if (t === '(') { const v = sum(); if (T[i++] !== ')') throw new Error('not-math'); return v.n }
    if (t === '-') return -power()
    if (t === '+') return power()
    if (t === undefined || !/\d/.test(t)) throw new Error('not-math')
    return Number(t)
  }
  // 先算乘方再取负号，右边的乘方先算
  const power = () => { const a = primary(); if (T[i] === '^') { i++; return Math.pow(a, power()) } return a }
  // 100 + 10% 是在 100 上加一成，和计算器一样
  const percent = () => { const n = power(); if (T[i] === '%') { i++; return { n: n / 100, isPercent: true } } return { n } }
  const product = () => { let a = percent(); while (T[i] === '*' || T[i] === '/' || T[i] === '(') { const op = T[i] === '(' ? '*' : T[i++], b = percent(); a = { n: tidy(op === '*' ? a.n * b.n : a.n / b.n) } } return a }
  function sum () { let a = product(); while (T[i] === '+' || T[i] === '-') { const op = T[i++], b = product(), n = b.isPercent ? a.n * b.n : b.n; a = { n: tidy(op === '+' ? a.n + n : a.n - n) } } return a }
  const v = sum()
  if (i !== T.length) throw new Error('not-math')
  return v.n
}

function run (clip, ctx) {
  const t = (zh, en) => /^zh/.test(ctx.language) ? zh : en
  const text = clip.text.trim(), unit = (text.match(/[¥￥$€£]/) || [''])[0], grouped = /\d,\d{3}(?!\d)/.test(text)
  try {
    const lines = text.split(/\s*\n\s*/)
    if (lines.length > 1 && !/[*×xX·•/÷^(（]/.test(text)) {
      const isPercent = lines.every(l => /%$/.test(l)), yuan = lines.every(l => /元$/.test(l))
      return unit + show(lines.reduce((n, l) => tidy(n + Number(l.replace(/[¥￥$€£,元%\s]/g, '').replace('−', '-'))), 0), grouped) + (isPercent ? '%' : yuan ? ' 元' : '')
    }
    const plain = text.replace(/[=＝]\s*$/, '').replace(/[×xX·•]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/（/g, '(').replace(/）/g, ')').replace(/\*\*/g, '^')
    const answer = unit + show(value(plain), grouped)
    // 写了等号的，把答案填在后面
    return /[=＝]\s*$/.test(text) ? text.replace(/\s*$/, '') + (/\s[=＝]$/.test(text) ? ' ' : '') + answer : answer
  } catch (e) { return ctx.fail(t('这不是能算的算式', 'This is not something it can calculate')) }
}
