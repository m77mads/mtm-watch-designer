/**
 * MTM — تصويت التصاميم (Google Apps Script)
 * يُلصق داخل الشيت «MTM — تصويت التصاميم»: الإضافات ← Apps Script.
 * ينشر كتطبيق ويب (Deploy ← New deployment ← Web app، Execute as: Me، Who has access: Anyone).
 * الرقم الكامل يبقى في الشيت فقط. الصفحة العامة تستلم الأرقام مخفية (آخر ٤ أرقام XXXX).
 */
var SHEET = 'الأصوات';
var DESIGNS = ['1', '2', '3']; // لازم يطابق DESIGNS في vote.html

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var d = JSON.parse(e.postData.contents || '{}');
    if (d.website) return json_({ ok: true }); // فخ السبام
    var design = String(d.design || '');
    var phone = String(d.phone || '').replace(/[^\d+]/g, '');
    if (DESIGNS.indexOf(design) < 0) return json_({ ok: false, error: 'design' });
    if (!/^\+\d{9,15}$/.test(phone)) return json_({ ok: false, error: 'phone' });

    var sh = SpreadsheetApp.getActive().getSheetByName(SHEET);
    var last = sh.getLastRow();
    if (last > 1) {
      var phones = sh.getRange(2, 4, last - 1, 1).getValues();
      for (var i = 0; i < phones.length; i++) {
        if (String(phones[i][0]).replace(/^'/, '') === phone) return json_({ ok: false, error: 'dup' });
      }
    }
    sh.appendRow([
      new Date(),
      design,
      clip_(d.name, 60),
      "'" + phone,
      clip_(d.story, 600),
      d.publish ? 'نعم' : 'لا',
      d.consent ? 'نعم' : 'لا',
      '', '', ''
    ]);
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  var sh = SpreadsheetApp.getActive().getSheetByName(SHEET);
  var last = sh.getLastRow();
  var rows = last > 1 ? sh.getRange(2, 1, last - 1, 9).getValues() : [];
  var counts = {};
  DESIGNS.forEach(function (k) { counts[k] = 0; });
  var masked = [], stories = [];
  rows.forEach(function (r) {
    var k = String(r[1]);
    if (counts.hasOwnProperty(k)) counts[k]++;
    masked.push(mask_(String(r[3]).replace(/^'/, '')));
    // القصة تنعرض فقط إذا صاحبها وافق، وأنت اخترت «نعم» في عمود النشر. بدون اسم.
    if (r[5] === 'نعم' && r[7] === 'نعم' && r[4]) {
      stories.push({ design: k, text: String(r[4]), best: r[8] === 'نعم' });
    }
  });
  return json_({ ok: true, total: rows.length, counts: counts, masked: masked.reverse().slice(0, 60), stories: stories.reverse() });
}

function mask_(p) {
  if (p.length < 8) return 'XXXX';
  return p.slice(0, -4) + 'XXXX';
}
function clip_(s, n) { return String(s || '').replace(/^[=+\-@]/, "'$&").slice(0, n); }
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
