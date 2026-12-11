/**
 * 김해공유냉장고 웹앱 — 구글 시트 저장소
 * 스프레드시트: 김해공유냉장고_웹앱_데이터
 *   1NrNJT3kclb-nuorrG1ivr4xiS0eFQNJXO_Nk6iFw1gQ
 * 탭: config(key,value) / places(id,bub,name,addr,who,town,order) / notes(id,place,text,created_at)
 *
 * 배포 방법
 *  1. sheet.google.com 에서 위 스프레드시트(또는 새 스크립트)를 열고 확장프로그램 > Apps Script
 *  2. 이 파일 내용을 Code.gs 에 붙여 넣고 저장
 *  3. 배포 > 새 배포 > 유형 '웹앱'
 *     - 설명: 김해공유냉장고 웹앱 API
 *     - 실행 대상: 나
 *     - 액세스 권한: 모든 사용자(익명 포함)
 *  4. 나오는 웹앱 URL(.../exec)을 index.html 의 APPS_SCRIPT_URL 에 붙여 넣고 다시 올린다.
 */

var SHEET_ID = '1NrNJT3kclb-nuorrG1ivr4xiS0eFQNJXO_Nk6iFw1gQ';
var T_CONFIG = 'config';
var T_PLACES = 'places';
var T_NOTES = 'notes';
var PIN_SALT = 'gimhae-shared-fridge';  // 비밀번호 해시에 섞는 값
var MAX_NOTES = 60;                    // 쪽지는 최근 60개만 남긴다

/* ── 진입점 ────────────────────────────────────────────── */
function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    // GET 방식 쓰기(프리플라이트를 막는 환경용)
    if (p.action) {
      var payload = {};
      if (p.data) { try { payload = JSON.parse(p.data); } catch (err) { payload = {}; } }
      payload.action = p.action;
      return json(handle(payload));
    }
    return json(snapshot());
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var payload = {};
  try {
    payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json({ ok: false, error: 'bad_request' });
  }
  try {
    return json(handle(payload));
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ── 요청 처리 ─────────────────────────────────────────── */
function handle(req) {
  var action = String((req && req.action) || '');
  var pin = String((req && req.pin) || '');

  if (action === 'verify') {
    if (!checkPin(pin)) return { ok: false, error: 'auth' };
    var snap = snapshot();
    return snap;
  }

  if (action === 'setPin') {
    var newPin = String(req.newPin || '');
    if (newPin.length < 4) return { ok: false, error: 'pin_too_short' };
    if (pinHashExists() && !checkPin(pin)) return { ok: false, error: 'auth' };
    var lock0 = LockService.getScriptLock();
    lock0.waitLock(20000);
    try {
      setConfig('pin_hash', hashPin(newPin));
    } finally {
      lock0.releaseLock();
    }
    return snapshot();
  }

  var WRITES = { saveNotice: 1, savePlace: 1, deletePlace: 1, addNote: 1, deleteNote: 1 };
  if (!WRITES[action]) return { ok: false, error: 'unknown_action' };
  if (!checkPin(pin)) return { ok: false, error: 'auth' };

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (action === 'saveNotice') saveNotice(req.notice);
    else if (action === 'savePlace') savePlace(req.place || {});
    else if (action === 'deletePlace') deletePlace(req.id);
    else if (action === 'addNote') addNote(req.place, req.text);
    else if (action === 'deleteNote') deleteNote(req.id);
  } finally {
    lock.releaseLock();
  }
  return snapshot();
}

/* ── 비밀번호 ──────────────────────────────────────────── */
function hashPin(pin) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, PIN_SALT + '|' + pin, Utilities.Charset.UTF_8);
  return 's' + raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function pinHashExists() {
  return !!getConfig('pin_hash');
}

function checkPin(pin) {
  var stored = getConfig('pin_hash');
  if (!stored) return false;
  if (!pin) return false;
  return hashPin(pin) === stored;
}

/* ── 시트 읽기 도구 ────────────────────────────────────── */
function sheet(name) {
  var sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(name);
  if (!sh) throw new Error('시트가 없습니다: ' + name);
  return sh;
}

function readTable(name) {
  var sh = sheet(name);
  var values = sh.getDataRange().getValues();
  if (!values.length) return { sh: sh, head: [], rows: [] };
  var head = values[0].map(function (h) { return String(h).trim(); });
  return { sh: sh, head: head, rows: values.slice(1) };
}

function rowToObj(head, row) {
  var o = {};
  for (var i = 0; i < head.length; i++) {
    if (!head[i]) continue;
    var v = row[i];
    o[head[i]] = (v === null || v === undefined) ? '' : v;
  }
  return o;
}

function objToRow(head, obj) {
  return head.map(function (h) {
    if (!h) return '';
    var v = obj[h];
    return (v === null || v === undefined) ? '' : v;
  });
}

/* ── config ───────────────────────────────────────────── */
function getConfig(key) {
  var t = readTable(T_CONFIG);
  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i][0]).trim() === key) {
      var v = t.rows[i][1];
      return (v === null || v === undefined) ? '' : String(v);
    }
  }
  return '';
}

function setConfig(key, value) {
  var t = readTable(T_CONFIG);
  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i][0]).trim() === key) {
      t.sh.getRange(i + 2, 2).setValue(value);
      return;
    }
  }
  t.sh.appendRow([key, value]);
}

/* ── snapshot ─────────────────────────────────────────── */
function snapshot() {
  var places = readPlaces();
  var notes = readNotes();
  var out = {
    ok: true,
    notice: getConfig('notice'),
    pin_set: pinHashExists(),
    places: places,
    notes: notes
  };
  return out;
}

function readPlaces() {
  var t = readTable(T_PLACES);
  var out = [];
  for (var i = 0; i < t.rows.length; i++) {
    var o = rowToObj(t.head, t.rows[i]);
    if (!String(o.id).trim() || !String(o.name).trim()) continue;
    out.push({
      id: String(o.id).trim(),
      bub: String(o.bub || ''),
      name: String(o.name),
      addr: String(o.addr || ''),
      who: String(o.who || ''),
      town: String(o.town || ''),
      order: (o.order === '' || isNaN(Number(o.order))) ? i : Number(o.order)
    });
  }
  out.sort(function (a, b) { return a.order - b.order; });
  return out;
}

function readNotes() {
  var t = readTable(T_NOTES);
  var out = [];
  for (var i = 0; i < t.rows.length; i++) {
    var o = rowToObj(t.head, t.rows[i]);
    if (!String(o.text).trim()) continue;
    var d = o.created_at;
    if (d instanceof Date) d = Utilities.formatDate(d, 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm:ssXXX");
    out.push({
      id: String(o.id || ''),
      place: String(o.place || ''),
      text: String(o.text),
      created_at: String(d || '')
    });
  }
  out.sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); });
  return out.slice(0, MAX_NOTES);
}

/* ── 쓰기 동작 ────────────────────────────────────────── */
function nowISO() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm:ssXXX");
}

function saveNotice(notice) {
  setConfig('notice', String(notice || '').trim().slice(0, 200));
}

function savePlace(p) {
  var t = readTable(T_PLACES);
  var id = String(p.id || '').trim();
  var name = String(p.name || '').trim();
  if (!name) throw new Error('이름이 없습니다');
  if (!id) id = 'c_' + Date.now();

  var head = t.head.length ? t.head : ['id', 'bub', 'name', 'addr', 'who', 'town', 'order'];
  var order = (p.order === '' || p.order === null || p.order === undefined || isNaN(Number(p.order)))
    ? t.rows.length : Number(p.order);

  var rec = {
    id: id,
    bub: String(p.bub || '').trim(),
    name: name,
    addr: String(p.addr || '').trim(),
    who: String(p.who || '').trim(),
    town: String(p.town || '').trim(),
    order: order
  };

  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i][0]).trim() === id) {
      t.sh.getRange(i + 2, 1, 1, head.length).setValues([objToRow(head, rec)]);
      return;
    }
  }
  t.sh.appendRow(objToRow(head, rec));
}

function deletePlace(id) {
  id = String(id || '').trim();
  if (!id) return;
  var t = readTable(T_PLACES);
  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i][0]).trim() === id) {
      t.sh.deleteRow(i + 2);
      return;
    }
  }
}

function addNote(place, text) {
  text = String(text || '').trim().slice(0, 200);
  if (!text) return;
  var t = readTable(T_NOTES);
  var head = t.head.length ? t.head : ['id', 'place', 'text', 'created_at'];
  var rec = {
    id: 'n_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    place: String(place || '').trim().slice(0, 30),
    text: text,
    created_at: nowISO()
  };
  t.sh.appendRow(objToRow(head, rec));

  // 오래된 쪽지는 지워 최근 MAX_NOTES 개만 남긴다
  var over = (t.rows.length + 1) - MAX_NOTES;
  while (over > 0) {
    t.sh.deleteRow(2);
    over--;
  }
}

function deleteNote(id) {
  id = String(id || '').trim();
  if (!id) return;
  var t = readTable(T_NOTES);
  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i][0]).trim() === id) {
      t.sh.deleteRow(i + 2);
      return;
    }
  }
}
