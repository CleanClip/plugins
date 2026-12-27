// @cleanclip-plugin
// @id        directory.openai-transcribe
// @name      Transcribe with OpenAI
// @name:zh   用 OpenAI 把录音转成文字
// @about     Turns the speech in a recording or video into text. Needs an OpenAI API key
// @about:zh  把录音或视频里说的话转成文字。需要 OpenAI 的 API 密钥
// @version   1.0
// @accepts   audio/*, video/*
// @network   api.openai.com
// @timeout   5m
// @setting   key secret "OpenAI API key 密钥"

async function run (clip, ctx) {
  const key = (ctx.settings.key || '').trim()
  if (!key) return ctx.fail('Fill in your OpenAI API key first. 请先填写 OpenAI 的 API 密钥')
  const form = new FormData()
  // Only the sound is sent, even for a video. 视频也只发送声音
  form.append('file', await clip.parts[0].convert({ to: 'audio/mp4' }))
  form.append('model', 'whisper-1')
  ctx.progress('…')
  const r = await ctx.fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: form })
  if (!r.ok) return ctx.fail('OpenAI: ' + r.status + ' ' + (await r.text()).slice(0, 100))
  return (await r.json()).text
}
