// @cleanclip-plugin
// @id        directory.time-zones
// @name      Convert time zones
// @name:zh   时区换算
// @about     Adds what time it is for the other person after the time in your message
// @about:zh  在时间后面写上对方那边几点
// @version   1.0
// @accepts   text/plain
// @match     ^(?=[\s\S]{1,300}$)(?!\s*[\d:.,\[\]]+\s*$)[\s\S]*?((?<![\d:])([01]?\d|2[0-4])[:：][0-5]\d(?![:：\d])|(?i:(?<![\d:])(1[0-2]|0?[1-9])\s?[ap]\.?m\b)|(?<!了 )(?<![\d.这那第有共前后几以下了])([01]?\d|2[0-4])\s?点(?!\d|[一二三四五六七八九十]?[个些])|(上午|早上|中午|下午|晚上|今晚|明晚|凌晨|傍晚)[一二两三四五六七八九十]{1,3}点)

const CITIES = [['America/Los_Angeles', '洛杉矶', 'Los Angeles'], ['America/New_York', '纽约', 'New York'], ['Europe/London', '伦敦', 'London'], ['Europe/Paris', '巴黎', 'Paris'], ['Asia/Dubai', '迪拜', 'Dubai'], ['Asia/Kolkata', '新德里', 'New Delhi'], ['Asia/Shanghai', '北京', 'Beijing'], ['Asia/Tokyo', '东京', 'Tokyo'], ['Australia/Sydney', '悉尼', 'Sydney']]
// 写明了是哪里的时间。CST 在中文里是北京，在英文里是芝加哥
const ZONES = [[/北京时间|中国时间|东八区|台北时间|\bBeijing time\b/i, 'Asia/Shanghai'], [/香港时间|\bHKT\b/, 'Asia/Hong_Kong'], [/新加坡时间|\bSGT\b/, 'Asia/Singapore'], [/东京时间|日本时间|\bJST\b/, 'Asia/Tokyo'], [/首尔时间|韩国时间|\bKST\b/, 'Asia/Seoul'], [/纽约时间|美东|东部时间|\bE[SD]?T\b|\bEastern\b/, 'America/New_York'], [/洛杉矶时间|旧金山时间|美西|太平洋时间|\bP[SD]?T\b|\bPacific\b/, 'America/Los_Angeles'], [/芝加哥时间|美中|\bCDT\b|\bCT\b/, 'America/Chicago'], [/\bM[SD]T\b/, 'America/Denver'], [/伦敦时间|英国时间|\bBST\b/, 'Europe/London'], [/巴黎时间|柏林时间|欧洲中部|\bCES?T\b/, 'Europe/Paris'], [/悉尼时间|\bAE[SD]T\b/, 'Australia/Sydney'], [/印度时间|\bIST\b/, 'Asia/Kolkata'], [/迪拜时间|\bGST\b/, 'Asia/Dubai']]
const HAN = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 日: 0, 天: 0 }
const number = s => /^\d+$/.test(s) ? Number(s) : s.includes('十') ? (HAN[s[0]] || 1) * 10 + (s.at(-1) === '十' ? 0 : HAN[s.at(-1)]) : HAN[s]
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function wall (instant, zone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(instant)).map(x => [x.type, Number(x.value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)
}
// 那个地方的钟走到这一刻，是哪个时间点。前后各差一次，夏令时交界也对
function instant (clock, zone, offset) {
  if (offset != null) return clock - offset * 60000
  let t = clock
  for (let i = 0; i < 3; i++) t += clock - wall(t, zone)
  return t
}

const TIME = /(凌晨|清晨|早上|早晨|上午|中午|下午|傍晚|今晚|明晚|晚上|晚)?\s?(?:(?<![\d:])([01]?\d|2[0-4])[:：]([0-5]\d)(?![:：\d])|(?<![\d.这那第有共前后几以])(\d{1,2}|[一二两三四五六七八九十]{1,3})\s?点(?!\d*[个些])(?:\s?(半|一刻|三刻|[0-5]?\d(?=\s?分)|[0-5]\d)(?:\s?分)?)?)(?:\s?([ap])\.?m\b\.?)?|(?<![\d:])(1[0-2]|0?[1-9])\s?([ap])\.?m\b\.?/i

function run (clip, ctx) {
  const t = (zh, en) => /^zh/.test(ctx.language) ? zh : en
  const text = clip.text, m = text.match(TIME)
  if (!m) return ctx.fail(t('没有认出时间', 'No time found'))
  const isChinese = /[\u4e00-\u9fff]/.test(text)
  let hour = number(m[2] ?? m[4] ?? m[7]), minute = m[3] ? Number(m[3]) : { 半: 30, 一刻: 15, 三刻: 45 }[m[5]] ?? (m[5] ? Number(m[5]) : 0)
  const half = (m[6] || m[8] || '').toLowerCase(), part = m[1] || ''
  if (hour < 12 && (half === 'p' || /下午|傍晚|晚/.test(part) || part === '中午' && hour < 6)) hour += 12
  if (hour === 12 && (half === 'a' || /凌晨/.test(part) || /晚/.test(part))) hour = /晚/.test(part) ? 24 : 0
  if (!(hour <= 24)) return ctx.fail(t('没有认出时间', 'No time found'))

  // 哪里的时间。没写就是这台设备所在的地方
  const gmt = text.match(/\b(?:UTC|GMT)(?:\s?([+\-−])\s?(\d{1,2})(?::?(\d{2}))?)?/i)
  const offset = gmt ? (gmt[2] ? (gmt[1] === '+' ? 1 : -1) * (Number(gmt[2]) * 60 + Number(gmt[3] || 0)) : 0) : null
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone
  const named = offset == null ? ZONES.find(([p]) => p.test(text))?.[1] ?? (/\bCST\b/.test(text) ? (isChinese ? 'Asia/Shanghai' : 'America/Chicago') : null) : 'UTC'
  const zone = named || local

  // 哪一天。没写就是今天
  const now = Date.now(), today = Math.floor((offset == null ? wall(now, zone) : now + offset * 60000) / 86400000)
  let day = today, isDated = true
  const date = text.match(/(?:(\d{4})\s?[-/.年]\s?)?(?<!\d)(1[0-2]|0?[1-9])\s?(?:[-/]|月)\s?(3[01]|[12]\d|0?[1-9])(?!\d|[:：])\s?[日号]?/), word = text.match(new RegExp('\\b(' + MONTHS.join('|') + ')[a-z]*\\.? (\\d{1,2})(?!\\d|:)|(?<![\\d:])(\\d{1,2}) (' + MONTHS.join('|') + ')', 'i'))
  const week = text.match(/(下)?(?:个)?(?:周|星期|礼拜)([一二三四五六日天])/), weekday = text.match(/\b(next )?(sun|mon|tue|wed|thu|fri|sat)(?:day|sday|nesday|rsday|urday|s|r|rs)?\b/i)
  const numbers = date && (/[月年]/.test(date[0]) || date[1] || !isChinese) ? [date[1], Number(date[2]) - 1, Number(date[3])] : word ? [null, MONTHS.indexOf((word[1] || word[4]).toLowerCase()), Number(word[2] || word[3])] : null
  if (numbers) {
    const year = numbers[0] ? Number(numbers[0]) : new Date(today * 86400000).getUTCFullYear()
    day = Date.UTC(year, numbers[1], numbers[2]) / 86400000
    if (!numbers[0] && day < today - 180) day = Date.UTC(year + 1, numbers[1], numbers[2]) / 86400000
  } else if (/大后天/.test(text)) day += 3
  else if (/后天|day after tomorrow/i.test(text)) day += 2
  else if (/明天|明早|明晚|tomorrow/i.test(text)) day += 1
  else if (week || weekday) {
    const want = week ? HAN[week[2]] : DAYS.indexOf(weekday[2].toLowerCase()), current = new Date(today * 86400000).getUTCDay()
    // 中文的「下周三」是下一个星期里的周三，一周从周一开始
    if (week && week[1]) day += (want + 6) % 7 - (current + 6) % 7 + 7
    else { day += (want - current + 7) % 7; if (weekday && weekday[1] && day === today) day += 7 }
  } else isDated = /今天|今晚|today|tonight/i.test(text)

  const clock = day * 86400000 + (hour * 60 + minute) * 60000, when = instant(clock, zone, offset)
  const say = (target, zh, en) => {
    const there = wall(when, target), d = new Date(there), days = Math.floor(there / 86400000) - Math.floor(clock / 86400000), two = n => String(n).padStart(2, '0')
    if (isChinese) return (zh ? zh + '时间' : '我这里') + (isDated ? '周' + '日一二三四五六'[d.getUTCDay()] + ' ' : days > 0 ? '第二天 ' : days < 0 ? '前一天 ' : ' ') + two(d.getUTCHours()) + ':' + two(d.getUTCMinutes())
    const h = d.getUTCHours()
    return (h % 12 || 12) + (d.getUTCMinutes() ? ':' + two(d.getUTCMinutes()) : '') + (h < 12 ? ' AM' : ' PM') + (isDated ? ' ' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] : days > 0 ? ' the next day' : days < 0 ? ' the day before' : '') + (en ? ' in ' + en : ' my time')
  }
  // 换算写在那个时间后面，原话不动。时区缩写紧跟着时间时，写在缩写后面
  const start = m.index + m[0].length, tail = text.slice(start).match(/^\s?\(?(?:[A-Z]{2,4}(?:\s?[+\-−]\s?\d{1,2}(?::?\d{2})?)?|Beijing time|Eastern|Pacific)\b\)?/i), at = start + (tail && /\b(?:UTC|GMT|[A-Z]{1,3}T|Beijing time|Eastern|Pacific)\b/.test(tail[0]) ? tail[0].length : 0)
  const day2 = text.slice(at).match(/^,? (?:on )?(?:(?:next )?(?:mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday|s|r|rs)?|today|tomorrow)\b/i), end = at + (day2 ? day2[0].length : 0)
  const insert = s => text.slice(0, end) + (isChinese ? '（' + s + '）' : ' (' + s + ')') + text.slice(end)
  const isSame = target => wall(when, target) === clock
  const list = CITIES.filter(([z]) => !isSame(z)).map(([z, zh, en]) => ({ title: t(zh, en), value: insert(say(z, zh, en)), z }))
  // 对方写明了时区时，最想知道的是自己这边几点
  if (named && !isSame(local)) {
    const first = { title: t('我这里', 'My time'), value: insert(say(local)) }
    return ctx.choose([first, ...list.filter(c => c.z !== local).map(({ title, value }) => ({ title, value }))])
  }
  return ctx.choose(list.map(({ title, value }) => ({ title, value })))
}
