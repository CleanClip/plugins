// @cleanclip-plugin
// @id        directory.send-to-feishu
// @name      Send to Feishu
// @name:zh   发到飞书
// @about     Posts the text to a channel through an incoming webhook
// @about:zh  通过群机器人的 Webhook 把文字发到群里
// @version   1.1
// @accepts   text/plain
// @network   open.feishu.cn
// @setting   hook secret "Webhook URL 地址"

async function run (clip, ctx) {
  const hook = (ctx.settings.hook || '').trim()
  if (!hook.startsWith('https://open.feishu.cn/')) return ctx.fail('Fill in a webhook address that starts with https://open.feishu.cn/ 请先填写以 https://open.feishu.cn/ 开头的 Webhook 地址')
  const r = await ctx.fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ msg_type: 'text', content: { text: clip.text } }) })
  // 飞书出错时状态码也是 200，要看 code
  const reply = await r.json().catch(() => ({}))
  return r.ok && !reply.code ? ctx.done('Sent to Feishu. 已发到飞书') : ctx.fail('Feishu: ' + (reply.msg || r.status))
}
