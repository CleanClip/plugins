// @cleanclip-plugin
// @id        directory.send-to-slack
// @name      Send to Slack
// @name:zh   发到 Slack
// @about     Posts the text to a channel through an incoming webhook
// @about:zh  通过群机器人的 Webhook 把文字发到群里
// @version   1.1
// @accepts   text/plain
// @network   hooks.slack.com
// @setting   hook secret "Webhook URL 地址"

async function run (clip, ctx) {
  const hook = (ctx.settings.hook || '').trim()
  if (!hook.startsWith('https://hooks.slack.com/')) return ctx.fail('Fill in a webhook address that starts with https://hooks.slack.com/ 请先填写以 https://hooks.slack.com/ 开头的 Webhook 地址')
  const r = await ctx.fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: clip.text }) })
  return r.ok ? ctx.done('Sent to Slack. 已发到 Slack') : ctx.fail('Slack: ' + r.status + ' ' + (await r.text()).slice(0, 100))
}
