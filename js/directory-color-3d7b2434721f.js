// @cleanclip-plugin
// @id        directory.color
// @name      HEX ↔ RGB color
// @name:zh   颜色 HEX 与 RGB 互转
// @about     #ff8800 becomes rgb(255, 136, 0), and back
// @about:zh  #ff8800 变成 rgb(255, 136, 0)，也能反过来
// @version   1.1
// @accepts   text/plain
// @match     ^\s*(#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})|rgba?\([^)]*\))\s*;?\s*$

function run (clip) {
  const s = clip.text.trim().replace(/;$/, '').trim()
  if (/^rgb/i.test(s)) {
    const n = (s.match(/[\d.]+%?/g) || []).map((v, i) => v.endsWith('%') ? parseFloat(v) / 100 * (i < 3 ? 255 : 1) : +v)
    if (n.length < 3 || n.slice(0, 3).some(v => !(v >= 0 && v <= 255)) || n[3] > 1) throw new Error('Not a valid color. 这不是有效的颜色')
    return '#' + [...n.slice(0, 3), ...(n[3] == null || n[3] === 1 ? [] : [n[3] * 255])].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
  }
  let h = s.replace('#', '')
  if (h.length === 3) h = [...h].map(c => c + c).join('')
  const [r, g, b, a] = h.match(/../g).map(p => parseInt(p, 16))
  return a == null ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(2)})`
}
