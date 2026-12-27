// @cleanclip-plugin
// @id        directory.name-style
// @name      Next naming style
// @name:zh   切换命名写法
// @about     camelCase → snake_case → kebab-case → PascalCase
// @about:zh  camelCase → snake_case → kebab-case → PascalCase 依次切换
// @version   1.1
// @accepts   text/plain
// @match     ^\s*[A-Za-z][A-Za-z0-9 _-]*[A-Za-z0-9]\s*$

function run (clip) {
  const s = clip.text.trim()
  const words = s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(/[ _-]+/).filter(Boolean).map(w => w.toLowerCase())
  const cap = w => w[0].toUpperCase() + w.slice(1)
  if (s.includes('_')) return words.join('-')
  if (s.includes('-')) return words.map(cap).join('')
  if (/^[a-z]/.test(s) && !s.includes(' ')) return words.join('_')
  return words.map((w, i) => i ? cap(w) : w).join('')
}
