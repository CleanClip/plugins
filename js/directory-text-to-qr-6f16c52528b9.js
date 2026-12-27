// @cleanclip-plugin
// @id        directory.text-to-qr
// @name      Make a QR code
// @name:zh   转成二维码
// @about     Copy a link, paste a QR code
// @about:zh  复制链接，贴出二维码
// @version   1.0
// @accepts   text/plain
// @match     (?i)^\s*((https?|ftp|mailto|tel|sms|weixin|alipays?|otpauth|geo):\S+|WIFI:[^\n]+|www\.\S+|BEGIN:(VCARD|VEVENT)[\s\S]{1,2000})\s*$

function run (clip, ctx) {
  const text = clip.text.trim()
  return ctx.qr(/^www\./i.test(text) ? 'https://' + text : text)
}
