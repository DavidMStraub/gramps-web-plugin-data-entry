/*
Reads a date as typed into the form: a year, year-month or year-month-day
(1850, 1850-03, 1850-03-12), or day.month.year (12.3.1850), optionally after
"abt"/"ca."/"~", "bef"/"<" or "aft"/">".
*/

// Gramps' date modifiers
const MOD_BEFORE = 1
const MOD_AFTER = 2
const MOD_ABOUT = 3

const PREFIXES = [
  [/^(abt\.?|about|ca\.?|circa|~)\s*/i, MOD_ABOUT],
  [/^(bef\.?|before|<)\s*/i, MOD_BEFORE],
  [/^(aft\.?|after|>)\s*/i, MOD_AFTER],
]

function readParts(text) {
  const iso = text.match(/^(\d{1,4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/)
  if (iso) {
    return [Number(iso[3] ?? 0), Number(iso[2] ?? 0), Number(iso[1])]
  }
  const dotted = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{1,4})$/)
  if (dotted) {
    return [Number(dotted[1]), Number(dotted[2]), Number(dotted[3])]
  }
  return null
}

function isValidDay(day, month, year) {
  if (month < 1 || month > 12) {
    return month === 0 && day === 0
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return day >= 0 && day <= daysInMonth
}

// {date, valid}: `date` is a Gramps date, or null for an empty field
export function parseDate(input) {
  let text = `${input ?? ''}`.trim()
  if (!text) {
    return {date: null, valid: true}
  }
  let modifier = 0
  const prefix = PREFIXES.find(([pattern]) => pattern.test(text))
  if (prefix) {
    text = text.replace(prefix[0], '')
    ;[, modifier] = prefix
  }
  const parts = readParts(text)
  if (!parts) {
    return {date: null, valid: false}
  }
  const [day, month, year] = parts
  if (year < 1 || !isValidDay(day, month, year)) {
    return {date: null, valid: false}
  }
  return {
    date: {
      _class: 'Date',
      calendar: 0,
      modifier,
      quality: 0,
      dateval: [day, month, year, false],
      newyear: 0,
      text: '',
      // the server works out the sort value
      sortval: 0,
    },
    valid: true,
  }
}
