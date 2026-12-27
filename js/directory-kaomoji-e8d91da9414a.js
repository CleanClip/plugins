// @cleanclip-plugin
// @id        directory.kaomoji
// @name      Add a kaomoji
// @name:zh   加颜文字
// @about     Reads the mood of a short message and offers a few faces to end it with, like (≧▽≦)
// @about:zh  看这句话的语气，给几个颜文字放在后面，例如 (≧▽≦)
// @version   1.0
// @accepts   text/plain
// @match     ^(?=[\s\S]{1,200}$)(?!\s*\w+:\/\/)[\s\S]*\p{L}

// 从上往下，先对上的先用。「不开心」要排在「开心」前面
const MOODS = [
  [/对不起|抱歉|不好意思|我错了|\b(sorry|apolog|my bad)/i, ['(｡•́︿•̀｡)', 'm(_ _)m', '(´；ω；`)', '(>人<;)', '(シ_ _)シ', '(˃̣̣̥᷄⌓˂̣̣̥᷅)']],
  [/谢谢|多谢|感谢|感恩|辛苦|\b(thank|thx|appreciate)/i, ['(*´▽`*)', '(｡♥‿♥｡)', '٩(ˊᗜˋ*)و', '(⁎⁍̴̛ᴗ⁍̴̛⁎)', '(人´∀`)', 'ヾ(＾∇＾)']],
  [/不开心|不高兴|难过|伤心|哭|呜|失望|想家|\b(sad|cry|miss you|heartbroken|disappoint)/i, ['(╥﹏╥)', '(ಥ_ಥ)', '(｡•́︿•̀｡)', '(っ˘̩╭╮˘̩)っ', '( ´•̥̥̥ω•̥̥̥` )', '(´；ω；`)']],
  [/生气|气死|烦死|讨厌|可恶|过分|\b(angry|mad|annoy|hate|ugh)/i, ['(╯°□°)╯︵ ┻━┻', '(｀Д´)', '(¬_¬)', '٩(๑`^´๑)۶', '(ಠ_ಠ)', '(#`皿´)']],
  [/累|困|晚安|睡|加班|不想上班|摸鱼|\b(tired|sleepy|good ?night|exhausted|bed)/i, ['(－_－) zzZ', '(´-ω-`)', '_(:3」∠)_', '(˘ω˘)', '(ᴗ˳ᴗ)', '( ˘ω˘ )スヤァ']],
  [/震惊|天哪|天啊|竟然|居然|真的假的|不会吧|什么[？?！!]|\b(wow|omg|what[?!]|no way|really\?)/i, ['(⊙_⊙)', 'Σ(°△°|||)', '(°ロ°)', '∑(O_O;)', '(;ﾟДﾟ)', 'w(ﾟДﾟ)w']],
  [/加油|冲|努力|可以的|相信你|\b(good luck|you can|go for it|fighting)/i, ['(ง •̀_•́)ง', '٩(◕‿◕)۶', '(๑•̀ㅂ•́)و✧', 'ᕙ(⇀‸↼‶)ᕗ', '(*•̀ᴗ•́*)و', '\\(•̀ᴗ•́)/']],
  [/爱你|喜欢|想你|亲亲|抱抱|宝贝|\b(love|xoxo|hug|kiss)/i, ['(づ￣ ³￣)づ', '(♡˙︶˙♡)', '(っ˘з(˘⌣˘ )', '♡(ӦｖӦ｡)', '(づ｡◕‿‿◕｡)づ', '(灬º‿º灬)♡']],
  [/无语|随便|算了|呵呵|不知道|\b(whatever|idk|dunno|meh)/i, ['¯\\_(ツ)_/¯', '(－‸ლ)', '(￣ヘ￣)', '┐(´д`)┌', '(→_→)', '╮(╯▽╰)╭']],
  [/生日|恭喜|祝贺|新年|节日快乐|庆祝|\b(birthday|congrat|happy new|celebrate|cheers)/i, ['ヽ(>∀<☆)ノ', '٩(ˊᗜˋ*)و♪', '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧', '\\(^o^)/', '✧*｡٩(ˊωˋ*)و✧*｡', '(*^▽^*)']],
  [/你好|早|嗨|哈喽|大家好|拜拜|再见|\b(hi|hello|hey|morning|bye|see you)\b/i, ['(｡･ω･)ﾉﾞ', 'ヾ(＾∇＾)', '(*・ω・)ﾉ', '( ´ ▽ ` )ﾉ', '(^_^)/~~', 'ヾ(•ω•`)o']],
]
const HAPPY = ['(≧▽≦)', '(*^▽^*)', '(๑˃̵ᴗ˂̵)', '(´▽`)', '(•‿•)', 'ヽ(✿ﾟ▽ﾟ)ノ', '(｡◕‿◕｡)', '(￣▽￣)~*']

function run (clip, ctx) {
  const text = clip.text.trim(), mood = MOODS.find(([p]) => p.test(text))
  return ctx.choose((mood ? [...mood[1], ...HAPPY.slice(0, 3)] : HAPPY).map(face => text + ' ' + face))
}
