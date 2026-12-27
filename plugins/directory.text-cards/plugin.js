// @cleanclip-plugin
// @id        directory.text-cards
// @name      Long text to cards
// @name:zh   长文转卡片
// @about     Turns an article into a set of 3:4 pictures (1080 × 1440), ready to post. Downloads the pictures in the article
// @about:zh  把一篇长文变成一组 3:4 的竖图（1080 × 1440），直接发小红书。文章里有图片时会下载下来放进去
// @version   1.0.1
// @requires  3.5
// @accepts   text/plain, text/html
// @match     ^[\s\S]{60}
// @network   images
// @timeout   2m
// @use       marked, turndown

const W = 360, H = 480, SIDE = 26, TOP = 28, BOTTOM = 46, WIDE = W - SIDE * 2, TALL = H - TOP - BOTTOM
// 小红书一次最多发 18 张
const MOST = 18
const STYLES = [
  { title: ['White', '白色'], paper: '#FFFFFF', ink: '#1D1D1F', soft: '#F2F2F4', cover: '#FFD60A' },
  { title: ['Black', '黑色'], paper: '#1D1D1F', ink: '#ECECEE', soft: '#333336' },
  { title: ['Light blue', '浅蓝'], paper: '#EAF2FD', ink: '#12305C', soft: '#D6E5FA' },
  { title: ['Serif', '宋体'], paper: '#FFFFFF', ink: '#1D1D1F', soft: '#F2F2F4', font: 'serif', center: true }
]

// 复制的是 Markdown 就直接用；是网页或文档里带格式的，先转成 Markdown；纯文字一行算一段
function article (clip) {
  const text = clip.text || '', html = clip.html || ''
  if (/^(#{1,6} |[-*+] |\d+\. |> |```|\|.+\|)|\*\*[^*\n]+\*\*|!\[[^\]\n]*\]\(/m.test(text)) return text
  if (/<(h[1-6]|li|strong|b|img|blockquote|pre|p|table)\b/i.test(html)) return htmlToMarkdown(html)
  return text.trim().replace(/\n+/g, '\n\n')
}
// 直接写在内容里的图片很长，解析 Markdown 时先换成短的名字
const inside = []
const tokensOf = text => marked.lexer(text.replace(/data:image\/[\w.+-]+;base64,[A-Za-z0-9+\/=]+/g, x => 'inside-image-' + (inside.push(x) - 1)), { gfm: true, breaks: true })
const address = href => /^inside-image-\d+$/.test(href) ? inside[href.slice(13)] : href
const plain = s => String(s).replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
// 图片说明。「image.png」这种不是写给人看的
const caption = t => [t.title, t.text].map(s => plain(s || '').trim()).find(s => s && /\p{L}/u.test(s) && !/^(image|img|图片|截图)[\s\d_-]*$|\.(png|jpe?g|gif|webp|heic)$/i.test(s)) || ''
// 一段里只有图片，就当成单独的图片
const pictures = t => t.type === 'paragraph' && t.tokens.some(x => x.type === 'image') && t.tokens.every(x => x.type === 'image' || x.type === 'br' || (x.type === 'text' && !x.text.trim())) ? t.tokens.filter(x => x.type === 'image') : null

// 行内的格式只留粗体
const runs = (tokens, bold = false) => (tokens || []).flatMap(t => t.type === 'image' ? [] : t.type === 'br' ? [{ text: '\n', bold }] : t.tokens ? runs(t.tokens, bold || t.type === 'strong') : [{ text: plain(t.text ?? t.raw ?? ''), bold }])
const wordsOf = list => list.map(r => r.text).join('')

/// 把文章变成一块一块的内容
function blocks (tokens) {
  const out = [], text = (kind, list, more) => { if (wordsOf(list).trim()) out.push({ kind, runs: list, ...more }) }
  const add = (t, depth) => {
    const only = pictures(t)
    if (only) return only.forEach(x => out.push({ kind: 'image', href: address(x.href), caption: caption(x) }))
    switch (t.type) {
      case 'heading': return text('heading', runs(t.tokens, true))
      case 'blockquote': return text('quote', t.tokens.flatMap((x, i) => [...(i && x.type !== 'space' ? [{ text: '\n' }] : []), ...runs(x.tokens)]))
      case 'list': return t.items.forEach((item, i) => {
        text('item', item.tokens.filter(x => x.type === 'text' || x.type === 'paragraph').flatMap((x, n) => [...(n ? [{ text: '\n' }] : []), ...runs(x.tokens || [x])]), { mark: item.task ? (item.checked ? '☑' : '☐') : t.ordered ? (Number(t.start) || 1) + i + '.' : '•', depth, last: i === t.items.length - 1 })
        item.tokens.filter(x => x.type !== 'text' && x.type !== 'paragraph').forEach(x => add(x, depth + 1))
      })
      case 'code': return text('code', [{ text: t.text.replace(/\t/g, '  ') }])
      case 'table': return [t.header, ...t.rows].forEach((row, i) => text('item', [{ text: row.map(c => wordsOf(runs(c.tokens))).join('  ·  '), bold: !i }], { mark: '', depth: 0, last: i === t.rows.length }))
      case 'html': return /^\s*<!--/.test(t.text) ? null : text('text', [{ text: plain(t.text).trim() }])
      case 'paragraph': case 'text': {
        text('text', runs(t.tokens || [t]))
        for (const x of t.tokens || []) if (x.type === 'image') out.push({ kind: 'image', href: address(x.href), caption: caption(x) })
      }
    }
  }
  tokens.forEach(t => add(t, 0))
  return out
}

/// 第一行像标题的，当封面
function cover (list) {
  const at = list[0]?.kind === 'image' && list[1] ? 1 : 0, first = list[at]
  if (!first || list.length < 2) return null
  const words = wordsOf(first.runs || []).trim(), isTitle = first.kind === 'heading' || (first.kind === 'text' && [...words].length <= 30 && !/[。！？；，：.!?;,:…]$/.test(words))
  if (!isTitle) return null
  // 紧挨着标题的图放进封面
  const image = at ? list[0] : list[1].kind === 'image' ? list[1] : null
  return { title: words, image, rest: list.filter((b, i) => i !== at && b !== image) }
}

// 一句一句分开，标点跟着前面那句
const sentences = list => {
  const out = [[]]
  for (const r of list) for (const piece of r.text.split(/(?<=[。！？!?；;…][”’」』）)]*|\.\s|\n)(?![。！？!?；;…”’」』）)])/)) {
    if (!piece) continue
    out.at(-1).push({ ...r, text: piece })
    if (/([。！？!?；;…][”’」』）)]*|\.\s|\n)$/.test(piece)) out.push([])
  }
  return out.filter(s => s.length)
}
const trim = list => { const all = list.map(r => ({ ...r })); if (all.length) { all[0].text = all[0].text.trimStart(); all.at(-1).text = all.at(-1).text.trimEnd() } return all.filter(r => r.text) }

/// 标题和引用字大、行少，断在词中间很难看。按词分成差不多长的几行，能断在标点后面就断在标点后面
async function even (text, o, ctx) {
  const height = (await ctx.measure(text, o)).height, count = Math.round(height / (o.size * o.lineHeight))
  if (count < 2 || count > 4 || text.includes('\n')) return text
  const wide = s => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 0x2E80 ? 0.55 : 1), 0)
  const words = []
  for (const { segment, isWordLike } of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)) if (words.length && (!isWordLike || /^[的了吗呢吧啊着过们]$/.test(segment))) words[words.length - 1] += segment; else words.push(segment)
  if (words.length < count || words.length > 60) return text
  const all = wide(text) / count
  let best = null
  const split = (from, left, lines, cost) => {
    if (best && cost >= best.cost) return
    if (left === 1) { const last = words.slice(from).join(''); cost += (wide(last) - all) ** 2; if (!best || cost < best.cost) best = { cost, lines: [...lines, last] }; return }
    for (let i = from + 1; i <= words.length - left + 1; i++) {
      const line = words.slice(from, i).join(''), off = (wide(line) - all) ** 2
      if (wide(line) > all * 1.8) break
      split(i, left - 1, [...lines, line], cost + off + (/[，。、；：！？,.;:!?—…]\s*$/.test(line) ? 0 : all * all * 0.12))
    }
  }
  split(0, count, [], 0)
  const made = best && best.lines.map(l => l.trim()).join('\n')
  return made && (await ctx.measure(made, o)).height <= height + 1 ? made : text
}

/// 排版：每一页是一组图层。颜色先写名字，画的时候再换，几种样子不用各排一次
async function layout (list, size, font, ctx) {
  const pages = [], gap = size * 0.55
  let page = [], y = 0
  const flush = () => { if (page.length) pages.push(page); page = []; y = 0 }
  const measure = async (text, o) => (await ctx.measure(text, { font, ...o, color: undefined })).height
  const look = { text: { size, lineHeight: 1.65 }, item: { size, lineHeight: 1.6 }, heading: { size: size * 1.22, lineHeight: 1.4, bold: true }, code: { size: size * 0.74, lineHeight: 1.5, font: 'mono' } }

  for (let i = 0; i < list.length; i++) {
    const b = list[i]
    if (b.kind === 'image') {
      if (!b.part) continue
      // 比 3:2 宽、比 1:1 高的从中间裁一点
      const ratio = Math.min(1.5, Math.max(1, b.part.width / b.part.height)), words = b.caption && { text: b.caption, size: size * 0.74, lineHeight: 1.4, color: 'faint', font }
      let height = Math.round(WIDE / ratio), under = words ? 6 + await measure(words.text, { ...words, width: WIDE }) : 0
      if (y && y + height + under > TALL) {
        // 差一点就放得下的，裁矮一点，免得上一页空一大截
        const room = Math.floor(TALL - y - under)
        if (ratio < 1.5 && room >= WIDE / 1.5) height = room
        else flush()
      }
      // 紧跟着的列表或一段话差一点放不下时，图也裁矮一点，让它们待在一张上
      let ahead = 0
      for (let j = i + 1, n = 0; j < list.length && n < 6; j++, n++) {
        const next = list[j]
        if (next.kind !== 'item' && (n || next.kind !== 'text')) break
        ahead += await measure(next.runs, { ...look[next.kind], width: WIDE - (next.kind === 'item' ? size * 1.15 : 0) }) + (n ? size * 0.25 : 0)
        if (next.kind === 'text') break
      }
      const spare = Math.floor(TALL - y - under - gap - 3 - ahead)
      if (ahead && spare < height && spare >= WIDE / 1.5) height = spare
      page.push({ image: b.part, x: 0, y, width: WIDE, height, radius: 5 })
      if (words) page.push({ ...words, x: 0, y: y + height + 6, width: WIDE })
      y += height + under + gap + 3
      continue
    }
    if (b.kind === 'quote') {
      // 短的引用单独占一张，长的当普通段落
      if ([...wordsOf(b.runs)].length <= 80) {
        flush()
        let big = size * 1.4, height
        do { height = await measure(b.runs, { size: big, lineHeight: 1.6, bold: true, width: WIDE }); big *= height > TALL ? 0.88 : 1 } while (height > TALL)
        const o = { size: big, lineHeight: 1.6, bold: true, font }
        pages.push([{ ...o, text: await even(wordsOf(trim(b.runs)), { ...o, width: WIDE }, ctx), x: 0, y: Math.max(0, (H - height) / 2 - TOP), width: WIDE }])
        continue
      }
    }
    const kind = look[b.kind] ? b.kind : 'text', o = { font, ...look[kind] }, inset = kind === 'code' ? 12 : 0, left = kind === 'item' && b.mark ? size * (1.15 + b.depth) + (b.mark.length > 2 ? size * 0.4 : 0) : inset
    const after = kind === 'heading' ? size * 0.4 : kind === 'item' && !b.last ? size * 0.25 : gap
    let rest = trim(b.runs), isFirst = true
    while (rest.length) {
      const top = y + (kind === 'heading' && y && isFirst ? size * 0.5 : 0), room = TALL - top - inset * 2, width = WIDE - left - inset
      let take = rest, height = await measure(take, { ...o, width })
      // 小标题不能落在一页最后：后面至少还要放得下两行
      const needs = height + (kind === 'heading' && list[i + 1] ? size * 1.65 * 2 + after : 0)
      if (needs > room) {
        // 换一页就放得下，而且这一页已经差不多满了，就换页
        if (y && height <= TALL - inset * 2 && (kind === 'heading' || kind === 'item' || room < TALL * 0.4)) { flush(); continue }
        const parts = kind === 'code' ? rest[0].text.split('\n').map(t => [{ text: t + '\n' }]) : sentences(rest)
        let n = 0; take = []
        for (; n < parts.length; n++) { const more = [...take, ...parts[n]], h = await measure(trim(more).length ? trim(more) : more, { ...o, width }); if (h > room) break; take = more; height = h }
        if (!n) {
          if (y) { flush(); continue }
          // 一句话比一整页还长，只好从中间断开
          const all = [...wordsOf(parts[0])]
          let low = 1, high = all.length
          while (low < high) { const mid = Math.ceil((low + high) / 2); if (await measure(all.slice(0, mid).join(''), { ...o, width }) <= room) low = mid; else high = mid - 1 }
          take = [{ text: all.slice(0, low).join('') }]; height = await measure(take, { ...o, width })
          rest = trim([{ text: all.slice(low).join('') }, ...parts.slice(1).flat()])
        } else rest = trim(parts.slice(n).flat())
      } else rest = []
      if (kind === 'code') page.push({ fill: 'soft', x: 0, y: top, width: WIDE, height: height + inset * 2, radius: 6 })
      if (kind === 'item' && b.mark && isFirst) page.push({ ...o, text: b.mark, x: left - size * 1.15 - (b.mark.length > 2 ? size * 0.4 : 0), y: top, width: left })
      page.push({ ...o, text: kind === 'code' ? [{ text: wordsOf(take).replace(/\n$/, '') }] : trim(take), x: left, y: top + inset, width })
      y = top + height + inset * 2 + after
      isFirst = false
      if (rest.length) flush()
    }
  }
  const tail = y / TALL
  flush()
  return Object.assign(pages, { tail })
}
// 最后一张只剩一两行时，字小一点点，看能不能收进前一张
async function neat (list, size, font, ctx) {
  const pages = await layout(list, size, font, ctx)
  if (pages.length > 1 && pages.tail > 0 && pages.tail < 0.3) for (const k of [0.96, 0.92, 0.88]) { const less = await layout(list, size * k, font, ctx); if (less.length < pages.length) return less }
  return pages
}

async function front (head, font, center, ctx) {
  const top = head.image?.part ? H * 0.6 : 0, room = H - top - (top ? 36 : 110)
  let size = top ? 32 : 40, height
  do { height = (await ctx.measure(head.title, { font, bold: true, size, lineHeight: 1.3, width: WIDE })).height; if (height > room) size *= 0.92 } while (height > room && size > 10)
  const layers = [{ text: await even(head.title, { font, bold: true, size, lineHeight: 1.3, width: WIDE }, ctx), font, bold: true, size, lineHeight: 1.3, align: center ? 'center' : 'left', x: SIDE, y: top + (H - top - height) / 2, width: WIDE }]
  return top ? [{ image: head.image.part, x: 0, y: 0, width: W, height: top }, ...layers] : layers
}

async function run (clip, ctx) {
  const zh = /^zh/.test(ctx.language), tr = (a, b) => zh ? b : a
  const all = blocks(tokensOf(article(clip)))
  if (!all.some(b => b.kind !== 'image')) return ctx.fail(tr('There is no text to put on cards', '没有可以放进卡片的文字'))

  const pics = all.filter(b => b.kind === 'image')
  let lost = 0
  if (pics.length) ctx.progress(tr('Getting the pictures', '正在取文章里的图片'))
  await Promise.all(pics.map(async b => {
    try { const part = await ctx.picture(b.href); if (part.width >= 80 && part.height >= 80) b.part = part } catch (e) { lost++; console.log("lost " + b.href.slice(0, 200), String(e)) }
  }))
  const list = all.filter(b => b.kind !== 'image' || b.part), head = cover(list), body = head ? head.rest : list

  // 字先用大的，放不进 18 张就小一点
  let size, sets
  for (size of [21, 19, 17, 15]) {
    sets = { system: await neat(body, size, 'system', ctx) }
    if (sets.system.length + (head ? 1 : 0) <= MOST) break
  }
  const count = sets.system.length + (head ? 1 : 0)
  if (count > MOST) return ctx.fail(tr(`This is too long: it would take ${count} cards, and the limit is ${MOST}`, `文章太长了，要 ${count} 张，一次最多发 ${MOST} 张。请分几次复制`))
  sets.serif = await neat(body, size, 'serif', ctx)

  const name = [...(head ? head.title : wordsOf((body.find(b => b.runs) || { runs: [] }).runs))].slice(0, 20).join('').replace(/[\/:\n]/g, ' ').trim() || 'card'
  const choices = [], total = STYLES.reduce((n, s) => n + sets[s.font || 'system'].length + (head ? 1 : 0), 0)
  let done = 0
  for (const s of STYLES) {
    const font = s.font || 'system', pages = sets[font], cards = [], last = pages.length + (head ? 1 : 0)
    if (last > MOST) continue
    const shade = { faint: s.ink + '9E', soft: s.soft }
    const draw = async (background, layers, number) => {
      const isPhoto = layers.some(l => l.image)
      let part = await ctx.canvas({ width: W, height: H, scale: 3, background, layers: [
        ...layers.map(l => ({ ...l, color: shade[l.color] || s.ink, fill: shade[l.fill] })),
        ...(number > 1 ? [{ text: `${number} / ${last}`, size: 13, color: s.ink + '80', align: 'right', x: SIDE, y: H - 32, width: WIDE }] : [])
      ] })
      // 有照片的存成 JPEG，PNG 会大好几倍
      if (isPhoto) part = await part.convert({ to: 'jpeg', quality: 0.92 })
      cards.push({ name: `${name} ${number}.${isPhoto ? 'jpg' : 'png'}`, data: part })
      ctx.progress(++done / total)
    }
    if (head) await draw(s.cover || s.paper, await front(head, font, s.center, ctx), 1)
    for (const page of pages) await draw(s.paper, page.map(l => ({ ...l, x: l.x + SIDE, y: l.y + TOP })), cards.length + 1)
    choices.push({ title: s.title[zh ? 1 : 0] + (lost ? tr(` (pictures missing: ${lost})`, `（${lost} 张图片没取到）`) : ''), value: cards })
  }
  return ctx.choose(choices)
}
