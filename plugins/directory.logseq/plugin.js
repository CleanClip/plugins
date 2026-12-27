// @cleanclip-plugin
// @id        directory.logseq
// @name      Save to Logseq
// @name:zh   存到 Logseq
// @about     Adds the text to Logseq with quick capture, along with the page it came from
// @about:zh  用快速收集把文字存进 Logseq，连同来源网页
// @version   1.0
// @accepts   text/plain

function run (clip, ctx) {
  const fields = { content: clip.text, url: clip.sourceURL || '', title: clip.text.trim().split('\n')[0].slice(0, 100) }
  return ctx.open('logseq://x-callback-url/quickCapture?' + Object.entries(fields).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&'))
}
