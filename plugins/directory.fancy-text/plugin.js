// @cleanclip-plugin
// @id        directory.fancy-text
// @name      Fancy text
// @name:zh   花式文字
// @about     Hello becomes 𝓗𝓮𝓵𝓵𝓸 and nine other styles for bios and posts. Letters and digits only
// @about:zh  Hello 变成 𝓗𝓮𝓵𝓵𝓸 等十种样子，适合简介和帖子。只对英文字母和数字有效
// @version   1.1
// @accepts   text/plain
// @match     ^(?=[\s\S]{1,200}$)(?!\s*\w+:\/\/)[^A-Za-z]*[A-Za-z]

// 这些字体在 Unicode 里按 A–Z、a–z、0–9 连着排，少数几个早就有了位置，不在里面
const STYLES = [
  ['Script', 0x1D4D0, 0x1D4EA], ['Bold', 0x1D5D4, 0x1D5EE, 0x1D7EC], ['Italic', 0x1D608, 0x1D622], ['Serif bold', 0x1D400, 0x1D41A, 0x1D7CE], ['Gothic', 0x1D56C, 0x1D586],
  ['Double', 0x1D538, 0x1D552, 0x1D7D8, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }], ['Typewriter', 0x1D670, 0x1D68A, 0x1D7F6], ['Bubble', 0x24B6, 0x24D0, null, { 0: '⓪', 1: '①', 2: '②', 3: '③', 4: '④', 5: '⑤', 6: '⑥', 7: '⑦', 8: '⑧', 9: '⑨' }], ['Wide', 0xFF21, 0xFF41, 0xFF10]
]
const ZH = { Script: '手写体', Bold: '粗体', Italic: '斜体', 'Serif bold': '衬线粗体', Gothic: '哥特体', Double: '空心体', Typewriter: '打字机', Bubble: '圆圈字', Wide: '宽字', 'Small caps': '小号大写' }
const SMALL = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'][i]]))

function run (clip, ctx) {
  const text = clip.text.trim(), name = title => /^zh/.test(ctx.language) ? ZH[title] : title
  const list = STYLES.map(([title, upper, lower, digit, extra]) => ({ title: name(title), value: [...text].map(c => {
    if (extra && extra[c]) return extra[c]
    const n = c.codePointAt(0)
    if (/^[A-Z]$/.test(c)) return String.fromCodePoint(upper + n - 65)
    if (/^[a-z]$/.test(c)) return String.fromCodePoint(lower + n - 97)
    return digit && /^\d$/.test(c) ? String.fromCodePoint(digit + n - 48) : c
  }).join('') }))
  return ctx.choose([...list, { title: name('Small caps'), value: [...text].map(c => SMALL[c] || c).join('') }])
}
