// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
var PASSWORD = '__PASSWORD__'
var START = __START__
var TO_SITE = { open: 'available', available: 'available', 'on hold': 'on-hold', booked: 'sold', sold: 'sold' }
var TO_SHEET = { available: 'Open', 'on-hold': 'On hold', sold: 'Booked' }
var MOST_WRONG = 10
var WAIT_SECONDS = 600
var MOST_ENQUIRIES = 30

function doGet(e) {
  var visit = e && e.parameter && e.parameter.visit
  if (visit) return locked_(function () { return visits_(visit === 'new') })
  var cache = CacheService.getScriptCache()
  var kept = cache.get('statuses')
  if (kept) return answer_({ ok: true, statuses: JSON.parse(kept) })
  return locked_(function () {
    var statuses = read_(flats_())
    cache.put('statuses', JSON.stringify(statuses), 20)
    return { ok: true, statuses: statuses }
  })
}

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

function visits_(more) {
  var store = PropertiesService.getScriptProperties()
  var visits = Number(store.getProperty('visits') || 0)
  if (more) store.setProperty('visits', String(++visits))
  return { ok: true, visits: visits }
}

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

function text_(s) {
  return s ? "'" + s : ''
}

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
