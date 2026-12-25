/**
 * 일본 여행 지도: 장소 목록 저장소
 * 구글 시트 > 확장 프로그램 > Apps Script 에 이 파일 내용을 붙여넣는다.
 */

// 일행에게만 알려줄 비밀번호. 반드시 바꿔서 쓴다.
const PASSCODE = '여기에-비밀번호';

const SHEET = '장소';
const FIELDS = ['id', 'placeId', 'name', 'city', 'category', 'sub', 'link', 'chain', 'brand', 'lat', 'lng', 'coordAt', 'addedAt'];
const COORD_DAYS = 29; // 구글 정책: 좌표는 30일까지만 저장할 수 있다.
const MAX_TRIES = 10;
const LOCK_SECONDS = 600;

function doGet() {
  return withLock_(function () {
    const sheet = sheet_();
    dropOldCoords_(sheet);
    return { ok: true, places: read_(sheet) };
  });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'invalid' });
  }
  return withLock_(function () {
    const denied = checkPasscode_(body.passcode);
    if (denied) return { ok: false, error: denied };
    const sheet = sheet_();
    switch (body.action) {
      case 'check': return { ok: true };
      case 'add': return add_(sheet, body.place);
      case 'update': return update_(sheet, body.id, body.place);
      case 'delete': return remove_(sheet, body.id);
      case 'coords': return coords_(sheet, body.id, body.lat, body.lng);
      default: return { ok: false, error: 'invalid' };
    }
  });
}

function withLock_(work) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }
  try {
    return json_(work());
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function checkPasscode_(given) {
  if (!PASSCODE || PASSCODE.indexOf('여기에') === 0) return 'setup';
  const cache = CacheService.getScriptCache();
  const tries = Number(cache.get('tries') || 0);
  if (tries >= MAX_TRIES) return 'locked';
  if (String(given || '') !== PASSCODE) {
    cache.put('tries', String(tries + 1), LOCK_SECONDS);
    return 'passcode';
  }
  return null;
}

function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET);
  if (!sheet) sheet = book.insertSheet(SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, sheet.getMaxRows(), FIELDS.length).setNumberFormat('@');
    sheet.appendRow(FIELDS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function read_(sheet) {
  return sheet.getDataRange().getValues().slice(1).filter(function (r) { return r[0]; }).map(toPlace_);
}

function toPlace_(row) {
  const p = {};
  FIELDS.forEach(function (f, i) { p[f] = row[i] === undefined ? '' : row[i]; });
  ['id', 'placeId', 'name', 'city', 'category', 'sub', 'link', 'brand'].forEach(function (f) {
    p[f] = String(p[f]).replace(/^'/, '');
  });
  p.chain = String(p.chain).toLowerCase() === 'true';
  p.lat = number_(p.lat);
  p.lng = number_(p.lng);
  p.coordAt = date_(p.coordAt);
  p.addedAt = date_(p.addedAt);
  return p;
}

function toRow_(p) {
  return FIELDS.map(function (f) {
    const v = p[f];
    if (v === null || v === undefined) return '';
    if (typeof v === 'string' && /^[=+\-@']/.test(v)) return "'" + v;
    return typeof v === 'boolean' ? String(v) : v;
  });
}

function number_(v) {
  const n = parseFloat(v);
  return isFinite(n) ? n : null;
}

function date_(v) {
  if (!v) return '';
  const d = new Date(v);
  return isNaN(d) ? '' : d.toISOString();
}

function text_(v, max) {
  return String(v === null || v === undefined ? '' : v).trim().slice(0, max);
}

/** 저장할 수 있는 값만 골라낸다. 잘못된 값이면 null. */
function clean_(input) {
  if (!input || typeof input !== 'object') return null;
  const p = {
    placeId: text_(input.placeId, 300),
    name: text_(input.name, 80),
    city: text_(input.city, 30),
    category: text_(input.category, 10),
    sub: text_(input.sub, 30),
    link: text_(input.link, 500),
    chain: input.chain === true,
    brand: text_(input.brand, 60),
    lat: number_(input.lat),
    lng: number_(input.lng),
    coordAt: date_(input.coordAt),
  };
  if (!p.placeId || !p.name || !p.city) return null;
  if (['food', 'shop', 'sight'].indexOf(p.category) < 0) return null;
  if (p.link && !/^https?:\/\//i.test(p.link)) return null;
  return p;
}

function indexOf_(sheet, id) {
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) if (id && String(rows[i][0]) === String(id)) return i + 1;
  return 0;
}

function write_(sheet, rowNumber, p) {
  sheet.getRange(rowNumber, 1, 1, FIELDS.length).setValues([toRow_(p)]);
}

function add_(sheet, input) {
  const p = clean_(input);
  if (!p) return { ok: false, error: 'invalid' };
  if (read_(sheet).some(function (x) { return x.placeId === p.placeId; })) return { ok: false, error: 'duplicate' };
  p.id = Utilities.getUuid();
  p.addedAt = new Date().toISOString();
  sheet.appendRow(toRow_(p));
  return { ok: true, place: p };
}

function update_(sheet, id, input) {
  const p = clean_(input);
  if (!p) return { ok: false, error: 'invalid' };
  const n = indexOf_(sheet, id);
  if (!n) return { ok: false, error: 'not_found' };
  const all = read_(sheet);
  if (all.some(function (x) { return x.placeId === p.placeId && x.id !== id; })) return { ok: false, error: 'duplicate' };
  p.id = id;
  p.addedAt = all.filter(function (x) { return x.id === id; })[0].addedAt;
  write_(sheet, n, p);
  return { ok: true, place: p };
}

function remove_(sheet, id) {
  const n = indexOf_(sheet, id);
  if (!n) return { ok: false, error: 'not_found' };
  sheet.deleteRow(n);
  return { ok: true };
}

function coords_(sheet, id, lat, lng) {
  const n = indexOf_(sheet, id);
  if (!n) return { ok: false, error: 'not_found' };
  if (number_(lat) === null || number_(lng) === null) return { ok: false, error: 'invalid' };
  const p = read_(sheet).filter(function (x) { return x.id === id; })[0];
  p.lat = number_(lat);
  p.lng = number_(lng);
  p.coordAt = new Date().toISOString();
  write_(sheet, n, p);
  return { ok: true, place: p };
}

function dropOldCoords_(sheet) {
  const limit = Date.now() - COORD_DAYS * 86400000;
  read_(sheet).forEach(function (p) {
    if (p.lat === null && p.lng === null) return;
    if (p.coordAt && new Date(p.coordAt).getTime() > limit) return;
    p.lat = null;
    p.lng = null;
    p.coordAt = '';
    write_(sheet, indexOf_(sheet, p.id), p);
  });
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
