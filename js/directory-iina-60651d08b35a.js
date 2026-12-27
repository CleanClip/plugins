// @cleanclip-plugin
// @id        directory.iina
// @name      Play in IINA
// @name:zh   用 IINA 播放
// @about     Opens a copied video link in the IINA player
// @about:zh  用 IINA 播放器打开复制的视频链接
// @version   1.0
// @accepts   text/plain
// @match     https?://\S+

function run (clip, ctx) {
  return ctx.open(clip.text.match(/https?:\/\/\S+/)[0], { app: 'com.colliderli.iina' })
}
