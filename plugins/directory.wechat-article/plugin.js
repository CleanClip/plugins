// @cleanclip-plugin
// @id        directory.wechat-article
// @name      Format for WeChat articles
// @name:zh   公众号排版
// @about     Turns Markdown, AI answers and web pages into a styled article. Pick one of four looks and paste it into the WeChat editor
// @about:zh  把 Markdown、AI 写的文章和网页内容排好版，四种样子选一种，在公众号后台直接粘贴
// @version   1.0
// @accepts   text/plain, text/html
// @match     ^[\s\S]{60}
// @use       marked, turndown

const STYLES = [
  { title: ['Simple', '简洁'],
    p: 'margin:0 0 16px;color:#333', h: 'margin:28px 0 12px;font-size:18px;font-weight:bold;color:#1a1a1a', b: 'font-weight:bold;color:#1a1a1a', quote: 'margin:20px 0;padding:14px 16px;background-color:#f6f6f7;color:#555;border-radius:6px', code: 'background-color:#f6f6f7;color:#333', img: 'border-radius:4px' },
  { title: ['Blue', '蓝色'],
    p: 'margin:0 0 16px;color:#333', h: 'margin:28px 0 12px;padding-bottom:6px;border-bottom:1px solid #cfe0f7;font-size:17px;font-weight:bold;color:#0a66d6', b: 'font-weight:bold;color:#0a66d6', quote: 'margin:20px 0;padding:14px 16px;background-color:#eef5fe;color:#2f4b73;border-radius:6px', code: 'background-color:#1f2937;color:#e5e7eb', img: 'border-radius:10px' },
  { title: ['Magazine', '杂志'],
    p: 'margin:0 0 22px;color:#3f3f3f;letter-spacing:0.6px;line-height:2', h: 'margin:38px 0 20px;font-size:18px;font-weight:bold;color:#1a1a1a;text-align:center;letter-spacing:2px', b: 'font-weight:bold;color:#1a1a1a', quote: 'margin:30px 0;padding:0 18px;text-align:center;font-size:17px;color:#1a1a1a;letter-spacing:1px', code: 'background-color:#f6f6f7;color:#333', img: '' },
  { title: ['Bold', '醒目'],
    p: 'margin:0 0 16px;color:#333', h: 'margin:26px 0 12px', tag: 'display:inline-block;padding:4px 12px;font-size:16px;font-weight:bold;color:#1a1a1a;background-color:#ffd60a;border-radius:4px', b: 'font-weight:bold;color:#1a1a1a;background-color:#ffef9e', quote: 'margin:20px 0;padding:14px 16px;background-color:#fff9dc;color:#5c4e12;border-radius:6px', code: 'background-color:#1d1d1f;color:#f2f2f4', img: 'border-radius:6px' }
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
const safe = s => plain(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// 公众号会去掉 class 和 <style>，样式都要写在每个标签上
function render (tokens, s, zh) {
  const links = []
  const inline = list => (list || []).map(t => {
    switch (t.type) {
      case 'strong': return `<strong style="${s.b}">${inline(t.tokens)}</strong>`
      case 'em': return `<em>${inline(t.tokens)}</em>`
      case 'del': return `<span style="text-decoration:line-through">${inline(t.tokens)}</span>`
      case 'codespan': return `<span style="padding:2px 5px;border-radius:4px;font-family:Menlo,Consolas,monospace;font-size:14px;background-color:#f2f2f4;color:#c7254e">${safe(t.text)}</span>`
      case 'br': return '<br>'
      case 'image': return image(t)
      case 'link': {
        // 公众号文章里只能点开公众号的链接，别的列在文末
        if (/^https?:\/\/mp\.weixin\.qq\.com\//.test(t.href)) return `<a href="${safe(t.href)}" style="color:#576b95">${inline(t.tokens)}</a>`
        if (!/^https?:/.test(t.href) || plain(t.text) === t.href) return inline(t.tokens)
        let n = links.indexOf(t.href) + 1
        if (!n) n = links.push(t.href)
        return `${inline(t.tokens)}<sup style="font-size:11px;color:#8a8a8e">[${n}]</sup>`
      }
      default: return t.tokens ? inline(t.tokens) : safe(t.text ?? t.raw ?? '').replace(/\n/g, '<br>')
    }
  }).join('')
  const image = t => {
    const words = caption(t)
    return `<section style="margin:0 0 ${words ? 8 : 20}px;text-align:center"><img src="${safe(address(t.href))}" style="display:block;width:100%;max-width:100%;height:auto;${s.img}"></section>` + (words ? `<p style="margin:0 0 20px;font-size:13px;line-height:1.5;text-align:center;color:#8a8a8e">${safe(words)}</p>` : '')
  }
  const block = t => {
    const only = pictures(t)
    if (only) return only.map(image).join('')
    switch (t.type) {
      case 'heading': return s.tag ? `<section style="${s.h}"><span style="${s.tag}">${inline(t.tokens)}</span></section>` : `<section style="${s.h}">${inline(t.tokens)}</section>`
      case 'paragraph': return `<p style="${s.p}">${inline(t.tokens)}</p>`
      case 'blockquote': return `<section style="${s.quote}${plain(t.text).length > 60 ? ';text-align:left' : ''}">${t.tokens.filter(x => x.type !== 'space').map((x, i, all) => x.type === 'paragraph' ? `<p style="margin:0${i < all.length - 1 ? ' 0 8px' : ''}">${inline(x.tokens)}</p>` : block(x)).join('')}</section>`
      case 'list': {
        const tag = t.ordered ? 'ol' : 'ul'
        return `<${tag}${t.ordered && t.start > 1 ? ` start="${t.start}"` : ''} style="margin:0 0 16px;padding-left:22px;list-style-type:${t.items.every(i => i.task) ? 'none' : t.ordered ? 'decimal' : 'disc'}">` + t.items.map(i => `<li style="margin:0 0 6px;color:#333"><section>${i.task ? (i.checked ? '☑ ' : '☐ ') : ''}${i.tokens.map(x => x.type === 'text' || x.type === 'paragraph' ? inline(x.tokens || [x]) : block(x)).join('')}</section></li>`).join('') + `</${tag}>`
      }
      // 后台会把连着的空格并成一个，换行也不认，都换成看得见的写法
      case 'code': return `<section style="margin:0 0 16px;padding:12px 14px;border-radius:6px;font-family:Menlo,Consolas,monospace;font-size:13px;line-height:1.6;overflow-x:auto;${s.code}">${t.text.split('\n').map(l => safe(l).replace(/^\s+|\s{2,}/g, x => '&nbsp;'.repeat(x.replace(/\t/g, '    ').length))).join('<br>')}</section>`
      case 'table': {
        const cell = (c, tag) => `<${tag} style="padding:7px 10px;border:1px solid #dcdce0;text-align:${c.align || 'left'};${tag === 'th' ? 'font-weight:bold;background-color:#f6f6f7' : ''}">${inline(c.tokens)}</${tag}>`
        return `<section style="margin:0 0 16px;overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-size:14px;line-height:1.5;color:#333"><tbody><tr>${t.header.map(c => cell(c, 'th')).join('')}</tr>${t.rows.map(r => `<tr>${r.map(c => cell(c, 'td')).join('')}</tr>`).join('')}</tbody></table></section>`
      }
      case 'hr': return '<section style="margin:28px auto;width:64px;border-top:1px solid #d2d2d7"></section>'
      case 'text': return `<p style="${s.p}">${inline(t.tokens || [t])}</p>`
      case 'html': { const words = plain(t.text).trim(); return words && !/^<!--/.test(t.text) ? `<p style="${s.p}">${safe(words)}</p>` : '' }
      default: return ''
    }
  }
  const body = tokens.map(block).join('')
  const list = links.length ? `<p style="margin:32px 0 6px;font-size:14px;font-weight:bold;color:#8a8a8e">${zh ? '文中链接' : 'Links'}</p>` + links.map((l, i) => `<p style="margin:0 0 4px;font-size:13px;line-height:1.5;color:#8a8a8e;word-break:break-all">[${i + 1}] ${safe(l)}</p>`).join('') : ''
  return `<section style="font-size:15px;line-height:1.75;text-align:left;word-wrap:break-word">${body}${list}</section>`
}

function run (clip, ctx) {
  const zh = /^zh/.test(ctx.language), tokens = tokensOf(article(clip)).filter(t => t.type !== 'space' && t.type !== 'def')
  // 公众号的标题填在标题栏里，正文不再放一遍
  if (tokens.length > 1 && tokens[0].type === 'heading' && tokens[0].depth === 1) tokens.shift()
  if (!tokens.length) return ctx.fail(zh ? '没有可以排版的文字' : 'There is no text to format')
  return ctx.choose(STYLES.map(s => ({ title: s.title[zh ? 1 : 0], value: { html: render(tokens, s, zh), text: clip.text || undefined } })))
}
