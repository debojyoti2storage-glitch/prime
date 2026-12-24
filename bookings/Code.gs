/**
 * Booking list and enquiries of the flat website. It lives inside a Google Sheet: the website reads the statuses
 * from it, staff change them with the password, and customers' enquiries are added to the tab "Enquiries". Run "npm run staff-setup": it writes private/Code.gs, this script
 * with the password and today's statuses filled in, ready to paste into Google.
 */
var PASSWORD = '__PASSWORD__'
var START = __START__
var TO_SITE = { open: 'available', available: 'available', 'on hold': 'on-hold', booked: 'sold', sold: 'sold' }
var TO_SHEET = { available: 'Open', 'on-hold': 'On hold', sold: 'Booked' }
var MOST_WRONG = 10
var WAIT_SECONDS = 600
var MOST_ENQUIRIES = 30

/** Anyone may read the statuses; there is nothing else in the answer. */
function doGet() {
  var cache = CacheService.getScriptCache()
  var kept = cache.get('statuses')
  if (kept) return answer_({ ok: true, statuses: JSON.parse(kept) })
  return locked_(function () {
    var statuses = read_(flats_())
    cache.put('statuses', JSON.stringify(statuses), 20)
    return { ok: true, statuses: statuses }
  })
}

/** From staff {"password": "...", "flat": "7C", "status": "sold"}, from customers {"enquiry": {...}} */
function doPost(e) {
  return locked_(function () {
    var ask = JSON.parse(e.postData.contents)
    if (ask.enquiry) return enquire_(ask.enquiry)
    var cache = CacheService.getScriptCache()
    var wrong = Number(cache.get('wrong') || 0)
    if (wrong >= MOST_WRONG) return { ok: false, error: 'wait' }
    if (ask.password !== PASSWORD) {
      cache.put('wrong', String(wrong + 1), WAIT_SECONDS)
      return { ok: false, error: 'password' }
    }
    var sheet = flats_()
    var rows = sheet.getDataRange().getValues()
    var to = TO_SHEET.hasOwnProperty(ask.status) ? TO_SHEET[ask.status] : null
    for (var i = 1; i < rows.length; i++) {
      if (!to || String(rows[i][0]) !== ask.flat) continue
      var now = new Date()
      sheet.getRange(i + 1, 2, 1, 2).setValues([[to, now]])
      sheet_('Changes', ['When', 'Flat', 'From', 'To']).appendRow([now, ask.flat, rows[i][1], to])
      SpreadsheetApp.flush()
      cache.remove('statuses')
      return { ok: true, statuses: read_(sheet) }
    }
    return { ok: false, error: 'failed' }
  })
}

/** Adds a customer's enquiry. Nothing the website asks for ever gives it back. */
function enquire_(e) {
  var cache = CacheService.getScriptCache()
  var many = Number(cache.get('enquiries') || 0)
  if (many >= MOST_ENQUIRIES) return { ok: false, error: 'wait' }
  var name = short_(e.name, 100)
  var question = short_(e.question || '', 1000)
  var phone = String(e.phone)
  var fits = name && question !== null && /^\+[1-9]\d{7,14}$/.test(phone) && e.consent === true && Array.isArray(e.flats)
  if (!fits) return { ok: false, error: 'failed' }
  var flats = e.flats.filter(function (id) { return START.hasOwnProperty(id) }).join(', ')
  var day = /^\d{4}-\d\d-\d\d$/.test(e.visitDate) ? e.visitDate : ''
  var time = ['morning', 'afternoon', 'evening'].indexOf(e.visitTime) >= 0 ? e.visitTime : ''
  var titles = ['When', 'Name', 'Phone', 'Flats', 'Question', 'Visit date', 'Time of day', 'Answered by']
  sheet_('Enquiries', titles).appendRow([new Date()].concat([name, phone, flats, question, day, time].map(text_), ['']))
  SpreadsheetApp.flush()
  cache.put('enquiries', String(many + 1), WAIT_SECONDS)
  return { ok: true }
}

function short_(value, most) {
  var s = String(value).trim()
  return s.length <= most ? s : null
}

/** The mark in front keeps it as text: otherwise "=..." typed by a stranger would run as a formula. */
function text_(s) {
  return s ? "'" + s : ''
}

/** One request at a time, so two people saving together cannot undo each other. */
function locked_(work) {
  var lock = LockService.getScriptLock()
  try {
    lock.waitLock(10000)
    return answer_(work())
  } catch (err) {
    return answer_({ ok: false, error: 'failed' })
  } finally {
    lock.releaseLock()
  }
}

function answer_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON)
}

function sheet_(name, titles) {
  var book = SpreadsheetApp.getActiveSpreadsheet()
  var sheet = book.getSheetByName(name)
  if (sheet) return sheet
  sheet = book.insertSheet(name)
  // As text: otherwise Google may read a flat name as a number or a time.
  if (name !== 'Enquiries') sheet.getRange(1, name === 'Flats' ? 1 : 2, 500, 1).setNumberFormat('@')
  sheet.getRange(1, 1, 1, titles.length).setValues([titles])
  sheet.setFrozenRows(1)
  return sheet
}

function flats_() {
  var sheet = sheet_('Flats', ['Flat', 'Status', 'Last changed'])
  if (sheet.getDataRange().getValues().length > 1) return sheet
  var rows = Object.keys(START).map(function (id) {
    return [id, START[id]]
  })
  sheet.getRange(2, 1, rows.length, 2).setValues(rows)
  var choice = SpreadsheetApp.newDataValidation().requireValueInList(['Open', 'On hold', 'Booked'], true).setAllowInvalid(false).build()
  sheet.getRange(2, 2, rows.length, 1).setDataValidation(choice)
  return sheet
}

function read_(sheet) {
  var out = {}
  sheet.getDataRange().getValues().slice(1).forEach(function (row) {
    var status = TO_SITE[String(row[1]).trim().toLowerCase()]
    if (status) out[String(row[0])] = status
  })
  return out
}
