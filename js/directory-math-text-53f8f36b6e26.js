// @cleanclip-plugin
// @id        directory.math-text
// @name      AI formulas to text
// @name:zh   AI 公式转换
// @about     Turns formula code into readable text like x² + ½, or the $ form Notion and Obsidian understand
// @about:zh  公式代码变成 x² + ½ 这样读得懂的文字，或 Notion、Obsidian 认得的写法
// @version   1.0
// @accepts   text/plain
// @match     \\\([\s\S]|\\\[[\s\S]|\$\$[\s\S]|\\(frac|dfrac|sqrt|sum|int|prod|lim|times|cdot|leq?|geq?|neq|approx|infty|partial|alpha|beta|theta|pi|sigma|lambda|begin\{)|\$[^$\n]{0,300}[\\^_][^$\n]{0,300}\$

const G = 'alpha α beta β gamma γ delta δ epsilon ϵ varepsilon ε zeta ζ eta η theta θ vartheta ϑ iota ι kappa κ lambda λ mu μ nu ν xi ξ omicron ο pi π varpi ϖ rho ρ varrho ϱ sigma σ varsigma ς tau τ upsilon υ phi ϕ varphi φ chi χ psi ψ omega ω Gamma Γ Delta Δ Theta Θ Lambda Λ Xi Ξ Pi Π Sigma Σ Upsilon Υ Phi Φ Psi Ψ Omega Ω '
  + 'cdot · ast ∗ star ⋆ circ ∘ bullet • oplus ⊕ otimes ⊗ dagger † infty ∞ partial ∂ nabla ∇ hbar ℏ ell ℓ Re ℜ Im ℑ aleph ℵ emptyset ∅ varnothing ∅ angle ∠ degree ° prime ′ forall ∀ exists ∃ nexists ∄ neg ¬ lnot ¬ top ⊤ bot ⊥ '
  + 'sum ∑ prod ∏ coprod ∐ int ∫ iint ∬ iiint ∭ oint ∮ bigcup ⋃ bigcap ⋂ ldots … cdots ⋯ dots … vdots ⋮ ddots ⋱ langle ⟨ rangle ⟩ lceil ⌈ rceil ⌉ lfloor ⌊ rfloor ⌋ lVert ‖ rVert ‖ Vert ‖ lvert | rvert | vert | triangle △ square □ checkmark ✓'
const R = 'times × div ÷ pm ± mp ∓ le ≤ leq ≤ leqslant ≤ ge ≥ geq ≥ geqslant ≥ ne ≠ neq ≠ approx ≈ equiv ≡ sim ∼ simeq ≃ cong ≅ propto ∝ ll ≪ gg ≫ in ∈ notin ∉ ni ∋ subset ⊂ subseteq ⊆ supset ⊃ supseteq ⊇ cup ∪ cap ∩ setminus ∖ land ∧ wedge ∧ lor ∨ vee ∨ perp ⊥ parallel ∥ '
  + 'to → rightarrow → leftarrow ← leftrightarrow ↔ Rightarrow ⇒ Leftarrow ⇐ Leftrightarrow ⇔ iff ⇔ implies ⇒ longrightarrow ⟶ mapsto ↦ uparrow ↑ downarrow ↓ therefore ∴ because ∵ models ⊨ vdash ⊢ mid ∣'
const table = s => { const w = s.split(' '), o = {}; for (let i = 0; i < w.length; i += 2) o[w[i]] = w[i + 1]; return o }
const SYMBOL = table(G), RELATION = table(R)
const NAMES = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp lim max min sup inf arg det dim ker gcd deg Pr limsup liminf'.split(' '))
const pair = (a, b) => { const x = [...a], y = [...b]; return Object.fromEntries(x.map((c, i) => [c, y[i]])) }
const SUP = pair('0123456789+-=()abcdefghijklmnoprstuvwxyzABDEGHIJKLMNOPRTUVW−′βγδθφχ', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂ⁻′ᵝᵞᵟᶿᵠᵡ')
const SUB = pair('0123456789+-=()aehijklmnoprstuvx−βγρφχ', '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ₋ᵦᵧᵨᵩᵪ')
const BOARD = pair('RNZQCPHE', 'ℝℕℤℚℂℙℍ𝔼')
const ACCENT = { hat: '\u0302', widehat: '\u0302', bar: '\u0304', overline: '\u0305', vec: '\u20d7', dot: '\u0307', ddot: '\u0308', tilde: '\u0303', widetilde: '\u0303' }

function readable (tex) {
  const T = tex.match(/\\[a-zA-Z]+\*?|\\[\s\S]|[{}^_&]|\s+|[\s\S]/gu) || []
  let i = 0
  const space = () => { while (i < T.length && /^\s/.test(T[i])) i++ }
  // 一个参数：花括号里的一组，或一个符号
  const raw = () => { space(); if (T[i] !== '{') return T[i++] ?? ''; let deep = 0, out = ''; do { const t = T[i++]; if (t === '{' && deep++ === 0) continue; if (t === '}' && --deep === 0) break; out += t } while (i < T.length); return out }
  const one = () => { space(); if (T[i] === '{') { i++; const v = many('}'); return v } return T[i] === '\\' ? '' : atom() }
  const isSimple = s => [...s.replace(/[\u0300-\u036f\u20d7]/g, '')].length === 1 || /^[\d.]+$/.test(s) || /^\p{L}[⁰¹²³⁴-⁹ⁿ₀-₉ₐ-ₜᵢᵣᵤᵥⱼ]+$/u.test(s) || /^\([^()]*\)$/.test(s) || /^\d*\p{L}$/u.test(s)
  const wrap = s => isSimple(s) ? s : '(' + s + ')'
  const script = (s, map, mark) => { s = s.replace(/ /g, ''); return s === '∘' || s === '°' ? '°' : /^′+$/.test(s) ? s : [...s].every(c => map[c]) ? [...s].map(c => map[c]).join('') : mark + (isSimple(s) && !/[()]/.test(s) ? s : '(' + s + ')') }
  function environment (name) {
    if (/^(array|tabular)$/.test(name.replace('*', ''))) raw()
    const rows = [['']]
    while (i < T.length) {
      if (T[i] === '\\end') { i++; raw(); break }
      if (T[i] === '&') { i++; rows.at(-1).push(''); continue }
      if (T[i] === '\\\\') { i++; rows.push(['']); continue }
      if (T[i] === '\\hline') { i++; continue }
      const row = rows.at(-1); row[row.length - 1] += atom()
    }
    const lines = rows.map(r => r.map(tidy)).filter(r => r.some(Boolean))
    if (/matrix|array/.test(name)) return (name[0] === 'v' ? '|' : '[') + lines.map(r => r.join(', ')).join('; ') + (name[0] === 'v' ? '|' : ']')
    if (/cases/.test(name)) return '{ ' + lines.map(r => r.filter(Boolean).join(r.length > 1 && !/[,，]$/.test(r[0]) ? ', ' : ' ')).join('; ')
    return lines.map(r => r.join(' ')).join('\n')
  }
  function atom () {
    const t = T[i++]
    if (t === '{') return many('}')
    if (t === '^') return script(one(), SUP, '^')
    if (t === '_') return script(one(), SUB, '_')
    if (/^\s/.test(t)) return ' '
    if (t === '&') return ' '
    if (t === '-') return '−'
    if (t === '~') return ' '
    if (t === "'") return '′'
    if (/^[=<>]$/.test(t)) return ' ' + t + ' '
    if (t[0] !== '\\') return t
    const name = t.slice(1).replace(/\*$/, '')
    if (name in SYMBOL) return SYMBOL[name]
    if (name in RELATION) return ' ' + RELATION[name] + ' '
    if (NAMES.has(name)) { const next = T[i]; return name + (next === undefined || /^[\s(^_{\\]/.test(next) && !/^\\[a-zA-Z]/.test(next) ? '' : ' ') }
    if (/^[dtc]?frac$/.test(name)) { const a = one().trim(), b = one().trim(); return wrap(a) + '/' + wrap(b) }
    if (/^[dt]?binom$/.test(name)) { const a = one(), b = one(); return 'C(' + a + ', ' + b + ')' }
    if (name === 'sqrt') { space(); let n = ''; if (T[i] === '[') { i++; while (i < T.length && T[i] !== ']') n += T[i++]; i++ } const v = one().trim(); return ({ 3: '∛', 4: '∜' }[n] ?? (n ? script(n, SUP, '') : '') + '√') + (isSimple(v) ? v : '(' + v + ')') }
    if (name === 'mathbb') { const v = raw(); return [...v].map(c => BOARD[c] ?? c).join('') }
    if (/^(text\w*|mbox|operatorname|label|tag)$/.test(name)) { const v = raw(); return name === 'label' ? '' : name === 'tag' ? ' (' + v + ')' : v }
    if (/^(math\w+|boldsymbol|bm|boxed|underbrace|overbrace|displaylines|pmb)$/.test(name)) return one()
    if (/^(under|over)set$/.test(name)) { const a = one(), b = one(); return b + (name === 'underset' ? script(a, SUB, '_') : script(a, SUP, '^')) }
    if (name in ACCENT) { const v = one(); return [...v].length === 1 ? v + ACCENT[name] : name === 'overline' || name === 'bar' ? [...v].map(c => c + '\u0305').join('') : v }
    if (name === 'begin') return environment(raw())
    if (name === 'not') { const v = atom().trim(); return ' ' + ({ '=': '≠', '∈': '∉', '⊂': '⊄', '≡': '≢' }[v] ?? v + '\u0338') + ' ' }
    if (/^(left|right|big\w*|Big\w*)$/.test(name)) { if (T[i] === '.') i++; return '' }
    if (/^(displaystyle|textstyle|limits|nolimits|nonumber|notag|quad|qquad)$/.test(name)) return /quad/.test(name) ? '  ' : ''
    if (name === '\\') return '\n'
    if (/^[,;: ]$/.test(name)) return ' '
    if (name === '!') return ''
    if (name === '|') return '‖'
    return /^[a-zA-Z]/.test(name) ? name : name // \{ \} \% \$
  }
  function many (end) { let out = ''; while (i < T.length) { if (T[i] === end) { i++; break } out += atom() } return out }
  return tidy(many())
}
// 二元的减号和加号两边留空格，开头和括号后面的是正负号
function tidy (s) {
  return s.replace(/([^\s(\[{,;，；=<>≤≥≈≠×·/^_→⇒∈±−+])[ \t]*([−+])[ \t]*(?=[^\s⁰-₎])/gu, '$1 $2 ').replace(/[ \t]{2,}/g, ' ').replace(/ ([,.;:)\]])/g, '$1').replace(/([(\[]) /g, '$1').split('\n').map(l => l.trim()).join('\n').trim()
}

const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]+`)/
const MATH = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<![\\$\w])\$(?![\s\d.,]+(?:\s|$))([^$\n]*?[^\s\\$])\$(?![\d$])/g

function run (clip, ctx) {
  const t = (zh, en) => /^zh/.test(ctx.language) ? zh : en
  const text = clip.text.replace(/\r\n?/g, '\n'), hasMarks = text.search(MATH) >= 0
  MATH.lastIndex = 0
  // 整段都是公式、没有写 $ 的
  if (!hasMarks) return ctx.choose([{ title: t('读得懂的文字', 'Readable text'), value: readable(text) }, { title: t('$ 写法（Notion、Obsidian）', '$ form (Notion, Obsidian)'), value: text.includes('\n') || text.trim().length > 60 ? '$$\n' + text.trim() + '\n$$' : '$' + text.trim() + '$' }])
  const each = make => text.split(CODE).map((part, i) => i % 2 ? part : part.replace(MATH, (all, a, b, c, d, at) => make((a ?? b ?? c ?? d).trim(), a != null || b != null, part[at - 1], part[at + all.length]))).join('')
  const plain = each(tex => readable(tex)), dollars = each((tex, block, before = '\n', after = '\n') => block ? (before === '\n' ? '' : '\n') + '$$\n' + tex + '\n$$' + (after === '\n' ? '' : '\n') : '$' + tex + '$')
  return ctx.choose([{ title: t('读得懂的文字', 'Readable text'), value: plain }, ...(dollars.replace(/\s/g, '') === text.replace(/\s/g, '') ? [] : [{ title: t('$ 写法（Notion、Obsidian）', '$ form (Notion, Obsidian)'), value: dollars }])])
}
