// أكاديمية اقرأ وارق — المصحف المعلِّم
// النص والخط: الإصدار الرسمي لمجمع الملك فهد لطباعة المصحف الشريف (خط حفص العثماني، الإصدار 18، hafsData_v18)
// يُعرض نص كل آية كما ورد في ملف المجمع حرفًا بحرف دون أي تعديل، ومن خادم الموقع نفسه — التلاوات: everyayah.com
// توزيع السطور (عرض «مطابق للمصحف»): من ملف الوورد الرسمي للمجمع (uthmanic_hafs_v2-0.docx) — ١٥ سطرًا في كل صفحة،
// وقد طوبق آليًّا مع بيانات المجمع (رقم الصفحة وأول سطر وآخر سطر لكل آية) فتطابق في الآيات كلها.
// لا يُجمع أي بيانات؛ التقدّم يُحفظ في متصفح الطالب فقط.
(function () {
  'use strict';

  var DATA = 'data/hafs/';
  var AUDIO = 'https://everyayah.com/data/';
  var SITE = 'https://iqrawarq.com/mushaf.html';
  var BASMALA = null; // تُؤخذ حرفيًّا من نص الفاتحة ١ في ملف المجمع

  var $ = function (id) { return document.getElementById(id); };

  // ---------- أدوات ----------
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('iw_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('iw_' + k, JSON.stringify(v)); } catch (e) { /* التخزين غير متاح */ } }
  };
  function ar(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function pad3(n) { return ('00' + n).slice(-3); }
  function cmp(a, b) { return a[0] - b[0] || a[1] - b[1]; }
  function sname(name) { // اسم السورة بلا تشكيل — لواجهة الموقع
    return String(name || '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/\u0671/g, 'ا').trim();
  }
  function qname(name) { return String(name || ''); }
  function today(off) { var d = new Date(); d.setDate(d.getDate() + (off || 0)); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var toastT;
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2600); }

  var JUZ = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
    'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];


  // ---------- الحالة ----------
  var meta = null;          // {surahs:[{n,name,count}], pages:[[s,a]], juzs:[[s,a]]}
  var page = 1, ayahs = [], cache = {};
  var selIdx = -1, popRule = '';
  var prefs = store.get('prefs', { hide: false, qs: 0, rec: 'Husary_Muallim_128kbps', rep: '1', rate: '1' });
  if (prefs.mode !== 'flow') prefs.mode = 'page';
  var LINES = null; // توزيع سطور الصفحات الـ٦٠٤
  var readerOn = false; // وضع القراءة بملء الشاشة

  // ---------- البيانات ----------
  function getJSON(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function loadMeta() {
    if (meta) return Promise.resolve(meta);
    return getJSON(DATA + 'meta.json').then(function (d) {
      if (!d || !d.surahs || d.surahs.length !== 114 || d.pages.length !== 604) throw new Error('meta');
      meta = d; BASMALA = d.basmala;
      return meta;
    });
  }

  function findIdx(list, key) { // آخر عنصر يبدأ قبل المفتاح أو عنده
    var lo = 0, hi = list.length - 1, ans = 0;
    while (lo <= hi) { var mid = (lo + hi) >> 1; if (cmp(list[mid], key) <= 0) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }
  function pageOf(s, a) { return meta ? findIdx(meta.pages, [s, a]) + 1 : 1; }

  function loadLines() {
    if (LINES) return Promise.resolve(LINES);
    return getJSON(DATA + 'lines.json').then(function (d) {
      if (!d || d.length !== 604) throw new Error('lines');
      LINES = d; return d;
    });
  }

  var juzCache = {};
  function loadJuz(j) {
    if (!juzCache[j]) juzCache[j] = getJSON(DATA + 'j' + ('0' + j).slice(-2) + '.json').catch(function (e) { delete juzCache[j]; throw e; });
    return juzCache[j];
  }
  function loadPage(p) {
    if (cache[p]) return Promise.resolve(cache[p]);
    return loadMeta().then(function () {
      var j = meta.pj[p - 1];
      // الصفحة التي يبدأ فيها الجزء التالي تُكمَل من ملفه (مثل صفحة ١٢١: آخر الجزء السادس وأول السابع)
      var js = [j];
      if (j < 30 && pageOf(meta.juzs[j][0], meta.juzs[j][1]) === p) js.push(j + 1);
      return Promise.all(js.map(loadJuz)).then(function (parts) {
        var rows = [].concat.apply([], parts);
        var list = [];
        rows.forEach(function (r) {
          if (r[2] === p) { var t = String(r[3] || ''); list.push({ s: r[0], sn: meta.surahs[r[0] - 1].name, a: r[1], j: j, t: t, plain: splitNum(t).body.trim() }); }
        });
        if (!list.length) throw new Error('page');
        cache[p] = list;
        return list;
      });
    });
  }
  // فصل رقم الآية عن نصها: الرقم في آخر نص المجمع، ويرسمه خط المجمع داخل زخرفة نهاية الآية
  function splitNum(t) {
    var m = /\s*([\u0660-\u0669]+)$/.exec(t);
    return m ? { body: t.slice(0, m.index), num: m[1] } : { body: t, num: '' };
  }

  // تحويل علامات التجويد [x[نص] أو [x:رقم[نص] إلى مقاطع
  function parse(t) {
    var out = [], re = /\[([a-z])(?::\d+)?\[([^\]]*)\]/g, last = 0, m;
    while ((m = re.exec(t))) {
      if (m.index > last) out.push({ c: '', x: t.slice(last, m.index) });
      out.push({ c: m[1], x: m[2] });
      last = re.lastIndex;
    }
    if (last < t.length) out.push({ c: '', x: t.slice(last) });
    return out;
  }
  function plain(segs) { return segs.map(function (g) { return g.x; }).join(''); }
  function stripBasmala(segs, ay) {
    var p = plain(segs);
    if (p.indexOf('بِسْمِ') !== 0) return segs;
    var cut = -1, sp = 0;
    for (var i = 0; i < p.length; i++) { if (p[i] === ' ' && ++sp === 4) { cut = i + 1; break; } }
    if (cut < 0) return segs;
    ay.basm = p.slice(0, cut).trim(); // البسملة كما وردت في المصدر حرفيًّا
    var out = [], pos = 0;
    segs.forEach(function (g) {
      var end = pos + g.x.length;
      if (end > cut) out.push({ c: g.c, x: g.x.slice(Math.max(0, cut - pos)) });
      pos = end;
    });
    return out;
  }

  // ---------- العرض ----------
  var qt = $('qtext');

  function showLoading() {
    qt.textContent = '';
    var d = el('div', 'loading'); d.appendChild(el('div', 'spin')); d.appendChild(document.createTextNode('جارٍ تحميل الصفحة…'));
    qt.appendChild(d);
  }
  function showError(p) {
    qt.textContent = '';
    var d = el('div', 'err', 'تعذّر تحميل الصفحة. تحقّق من اتصالك بالإنترنت.');
    var b = el('button', 'btn btn-gold', 'إعادة المحاولة'); b.type = 'button'; b.style.marginTop = '14px'; b.style.display = 'flex'; b.style.marginInline = 'auto';
    b.addEventListener('click', function () { goPage(p); });
    d.appendChild(b); qt.appendChild(d);
  }

  // ---------- العرض المطابق للمصحف: ١٥ سطرًا كما في مصحف المدينة ----------
  function words(t) { return t.trim().split(' ').filter(function (x) { return x; }); }
  function renderPage(L) {
    qt.textContent = '';
    var idx = {}, W = {};
    ayahs.forEach(function (ay, i) { idx[ay.s + ':' + ay.a] = i; W[i] = words(ay.t); });
    var frag = document.createDocumentFragment();
    L.forEach(function (ln) {
      if (ln[0] === 'h') { var h = el('div', 'ln lh'); h.appendChild(el('div', 'sbanner', ln[2])); frag.appendChild(h); return; }
      if (ln[0] === 'b') { frag.appendChild(el('div', 'ln basm', BASMALA)); return; }
      var row = el('div', 'ln' + (ln[7] ? ' c' : '')); row.dataset.em = ln[6] / 100;
      var i = idx[ln[0] + ':' + ln[1]], k = ln[2];
      var iEnd = idx[ln[3] + ':' + ln[4]], kEnd = ln[5];
      if (i == null || iEnd == null) throw new Error('layout');
      while (true) {
        var ay = ayahs[i], ws = W[i];
        var stop = (i === iEnd) ? kEnd : ws.length - 1;
        var sp = el('span', 'ay'); sp.dataset.i = i; sp.tabIndex = -1;
        if (k === 0 || !row.childNodes.length) { sp.tabIndex = 0; sp.setAttribute('role', 'button'); sp.setAttribute('aria-label', 'الآية ' + ar(ay.a) + ' من سورة ' + sname(ay.sn)); }
        var body = [], num = '';
        for (var x = k; x <= stop; x++) {
          var wd = ws[x], m = /\u00a0([\u0660-\u0669]+)$/.exec(wd);
          if (m) { body.push(wd.slice(0, m.index)); num = m[1]; } else body.push(wd);
        }
        sp.appendChild(el('span', 'w', body.join(' ')));
        if (num) { sp.appendChild(document.createTextNode('\u00a0')); sp.appendChild(el('span', 'an', num)); }
        if (row.childNodes.length) row.appendChild(document.createTextNode(' '));
        row.appendChild(sp);
        if (i === iEnd) break;
        i++; k = 0;
        if (i >= ayahs.length) throw new Error('layout');
      }
      frag.appendChild(row);
    });
    qt.appendChild(frag);
    fitPage();
  }
  // حجم الخط: يملأ أطول سطرٍ معتاد عرضَ الصفحة، ويُصغَّر السطر الأطول وحده حتى لا يخرج عن الإطار
  var REF = 18.6, LH = 2.05;
  var mp = document.querySelector('.mpage'), pw = document.querySelector('.pagewrap');
  function fitPage() {
    var pg = qt.classList.contains('pg');
    mp.classList.toggle('scroll', readerOn && !pg);
    if (!readerOn || !pg) { mp.style.width = ''; qt.style.width = ''; }
    if (!pg) return;
    if (readerOn) { fitReader(); return; }
    var Wd = qt.clientWidth; if (!Wd) return;
    var fs = Math.min(42, Wd / REF);
    qt.style.fontSize = fs.toFixed(2) + 'px';
    fitLines();
  }
  // وضع القراءة: أكبر خط تتسع معه الصفحة كاملة (١٥ سطرًا) في الشاشة عرضًا وارتفاعًا، دون تمرير
  function fitReader() {
    var cs = getComputedStyle(pw);
    var aw = pw.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var ah = pw.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (aw < 50 || ah < 50) return;
    if (window.innerWidth > 700) aw -= 140; // مساحة سهمي التقليب على جانبي الصفحة
    // قياس الهوامش بخط صغير يتسع حتمًا، والصفحة بعرضها المتاح حتى لا ينكسر سطر العنوان أثناء القياس
    qt.style.fontSize = '10px'; qt.style.width = (10 * REF) + 'px'; mp.style.width = Math.min(aw, 1000) + 'px';
    var probeW = mp.offsetWidth;
    var fr = qt.parentNode, fcs = getComputedStyle(fr);
    var cx = probeW - (fr.clientWidth - parseFloat(fcs.paddingLeft) - parseFloat(fcs.paddingRight)); // الهوامش الأفقية حول النص
    var cy = mp.offsetHeight - qt.offsetHeight;
    mp.style.width = '';
    var fs = Math.min(64, (aw - cx) / REF, (ah - cy) / (15 * LH));
    for (var k = 0; k < 3; k++) {
      fs = Math.floor(fs * 100) / 100;
      qt.style.fontSize = fs + 'px';
      qt.style.width = (fs * REF) + 'px';
      fitLines();
      var over = mp.offsetHeight - ah;
      if (over <= 0) break;
      fs = fs * (ah - cy) / (ah - cy + over) - 0.05;
    }
  }
  function fitLines() {
    qt.querySelectorAll('.ln').forEach(function (r) {
      r.style.fontSize = '';
      var em = parseFloat(r.dataset.em || 0);
      if (em > REF * 0.985) r.style.fontSize = (REF * 0.985 / em).toFixed(4) + 'em';
      if (r.scrollWidth > r.clientWidth + 1) r.style.fontSize = ((parseFloat(r.style.fontSize) || 1) * r.clientWidth / r.scrollWidth * 0.99).toFixed(4) + 'em';
    });
  }
  var fitT; window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(fitPage, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPage);

  function headInfo() {
    var f = ayahs[0];
    var names = [];
    ayahs.forEach(function (a) { var n = sname(a.sn); if (names.indexOf(n) < 0) names.push(n); });
    $('topSurah').textContent = 'سورة ' + names.join(' • ');
    $('topJuz').textContent = 'الجزء ' + (JUZ[f.j - 1] || ar(f.j));
    $('footPage').textContent = ar(page);
    $('inPage').value = page;
    // السورة في القائمة: أول سورة تبدأ في هذه الصفحة، وإلا السورة التي تستمر فيها
    var st = null; ayahs.forEach(function (a) { if (!st && a.a === 1) st = a; });
    $('selSurah').value = String((st || f).s);
    $('selJuz').value = String(f.j);
    $('rSurahV').textContent = NAMES ? NAMES.surahs[(st || f).s - 1] : sname((st || f).sn);
    $('rJuzV').textContent = ar(f.j);
    markPlaying();
  }

  function render() {
    qt.classList.toggle('pg', prefs.mode === 'page');
    if (prefs.mode === 'page' && LINES) {
      try { renderPage(LINES[page - 1]); headInfo(); return; } catch (e) { qt.classList.remove('pg'); }
    }
    qt.style.fontSize = ''; qt.style.width = ''; mp.style.width = '';
    mp.classList.toggle('scroll', readerOn);
    qt.textContent = '';
    var frag = document.createDocumentFragment();
    var flow = null;
    function newFlow() { flow = el('div', 'flow'); frag.appendChild(flow); }
    newFlow();
    ayahs.forEach(function (ay, i) {
      var parts = splitNum(ay.t);
      var segs = [{ c: '', x: parts.body }];
      if (ay.a === 1) {
        frag.appendChild(el('div', 'sbanner', 'سُورَةُ ' + qname(ay.sn)));
        var bs = BASMALA;
        if (ay.s !== 1 && ay.s !== 9 && bs) frag.appendChild(el('div', 'basm', bs));
        newFlow();
      }
      var sp = el('span', 'ay'); sp.dataset.i = i; sp.tabIndex = 0;
      sp.setAttribute('role', 'button');
      sp.setAttribute('aria-label', 'الآية ' + ar(ay.a) + ' من سورة ' + sname(ay.sn));
      var w = el('span', 'w');
      segs.forEach(function (g) {
        if (!g.x) return;
        if (g.c) { var t = el('span', 't-' + g.c, g.x); t.dataset.r = g.c; w.appendChild(t); }
        else w.appendChild(document.createTextNode(g.x));
      });
      sp.appendChild(w);
      sp.appendChild(document.createTextNode(' '));
      sp.appendChild(el('span', 'an', parts.num || ar(ay.a)));
      flow.appendChild(sp);
      flow.appendChild(document.createTextNode(' '));
    });
    qt.appendChild(frag);
    headInfo();
  }

  function stopPlay() { if (playing) { audio.pause(); playing = false; setIcon(); } cur = -1; loopOne = false; markPlaying(); nowInfo(); }
  function goPage(p, after, fromPlayer) {
    p = Math.max(1, Math.min(604, parseInt(p, 10) || 1));
    if (!fromPlayer && p !== page && typeof stopPlay === 'function' && audio) stopPlay();
    var changed = p !== page || !ayahs.length;
    page = p;
    store.set('last', p);
    try { history.replaceState(history.state, '', '#p=' + p); } catch (e) { /* */ }
    closePop();
    if (changed) showLoading();
    return Promise.all([loadPage(p), loadLines().catch(function () { return null; })]).then(function (res) {
      var list = res[0];
      if (page !== p) return;
      ayahs = list; render();
      if (changed && !after && !readerOn) { var tb = document.querySelector('.tools'), hh = (document.querySelector('header') || {}).offsetHeight || 0; var top = document.querySelector('.mpage').getBoundingClientRect().top + window.scrollY - hh - (tb ? tb.offsetHeight : 0) - 24; if (window.scrollY > top) window.scrollTo({ top: top, behavior: 'smooth' }); }
      if (after) after();
      if (p < 604) loadPage(p + 1).catch(function () { });
      updateWird();
    }).catch(function () { if (page === p) showError(p); });
  }

  function ayEl(i) { return qt.querySelector('.ay[data-i="' + i + '"]'); }
  function ayAll(i) { return qt.querySelectorAll('.ay[data-i="' + i + '"]'); }
  function select(i, scroll) {
    qt.querySelectorAll('.ay.picked').forEach(function (o) { o.classList.remove('picked'); });
    selIdx = i; var e = ayEl(i);
    ayAll(i).forEach(function (x) { x.classList.add('picked'); });
    if (e && scroll && !(readerOn && qt.classList.contains('pg'))) e.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (ayahs[i]) $('selSurah').value = String(ayahs[i].s);
  }

  // ---------- نافذة الآية ----------
  var pop = $('pop');
  function openPop(i) {
    var ay = ayahs[i]; if (!ay) return;
    select(i);
    $('popRef').textContent = 'سورة ' + sname(ay.sn) + ' — الآية ' + ar(ay.a);
    pop.classList.add('open');
  }
  function closePop() { pop.classList.remove('open'); }
  $('popX').addEventListener('click', closePop);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePop();
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (e.key === 'ArrowLeft') goPage(page + 1);
    if (e.key === 'ArrowRight') goPage(page - 1);
  });
  document.addEventListener('click', function (e) {
    if (pop.classList.contains('open') && !pop.contains(e.target) && !e.target.closest('.ay')) closePop();
  });

  qt.addEventListener('click', function (e) {
    var a = e.target.closest('.ay'); if (!a) return;
    var i = +a.dataset.i;
    if (prefs.hide && !a.classList.contains('show')) { ayAll(i).forEach(function (x) { x.classList.add('show'); }); select(i); return; }
    if (tf.classList.contains('open')) { openTafsir(i); return; }
    openPop(i);
  });
  qt.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('ay')) { e.preventDefault(); e.target.click(); }
  });

  $('aPlay').addEventListener('click', function () { closePop(); loopOne = false; playAt(selIdx); });
  $('aOne').addEventListener('click', function () { closePop(); loopOne = true; playAt(selIdx); toast('تكرار الآية مستمر — اضغط إيقاف أو التالي للخروج'); });
  $('aShare').addEventListener('click', function () {
    var ay = ayahs[selIdx]; if (!ay) return;
    var link = SITE + '#s=' + ay.s + ':' + ay.a;
    var text = '﴿' + ay.plain + '﴾ [' + sname(ay.sn) + ': ' + ar(ay.a) + ']\n\nاستمع إليها بصوت الشيخ الحصري في «المصحف المعلِّم» من أكاديمية اقرأ وارق:';
    share(text, link);
    closePop();
  });

  function share(text, link) {
    if (navigator.share) {
      navigator.share({ text: text, url: link }).catch(function () { });
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text + '\n' + link).then(function () { toast('نُسخ النص مع الرابط ✓'); }, function () { toast('تعذّر النسخ'); });
    }
  }

  // ---------- التلاوة ----------
  var audio = $('audio'), cur = -1, reps = 0, loopOne = false, playing = false;
  var preloader = new Audio(); preloader.preload = 'auto';

  function url(s, a) { return AUDIO + prefs.rec + '/' + pad3(s) + pad3(a) + '.mp3'; }
  function needsBasmala(ay) { return ay.a === 1 && ay.s !== 1 && ay.s !== 9; }
  function recName() { var o = $('selRec').selectedOptions[0]; return o ? o.textContent : ''; }

  function markPlaying() {
    qt.querySelectorAll('.ay.play').forEach(function (o) { o.classList.remove('play'); });
    if (cur >= 0 && playing) ayAll(cur).forEach(function (x) { x.classList.add('play'); });
  }
  function setIcon() {
    $('pIcon').setAttribute('href', playing ? '#i-pause' : '#i-play');
    $('pPlay').setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل');
  }
  function nowInfo() {
    var ay = ayahs[cur];
    $('nowRef').textContent = ay ? ('سورة ' + sname(ay.sn) + ' — الآية ' + ar(ay.a)) : 'اختر آية أو اضغط تشغيل';
    $('nowRec').textContent = recName() + (loopOne ? ' • تكرار مستمر' : '');
    if (ay && 'mediaSession' in navigator && window.MediaMetadata) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: 'سورة ' + sname(ay.sn) + ' — ' + ar(ay.a), artist: recName(), album: 'المصحف المعلِّم — اقرأ وارق', artwork: [{ src: 'assets/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }] }); } catch (e) { }
    }
  }

  // تشغيل آية في عنصر الصوت نفسه دائمًا ودون انتظار: هكذا يسمح الجوال باستمرار التلاوة والشاشة مطفأة
  function startAudio(ay) {
    var basm = needsBasmala(ay);
    audio.dataset.basm = basm ? '1' : '';
    audio.src = basm ? AUDIO + prefs.rec + '/001001.mp3' : url(ay.s, ay.a);
    audio.playbackRate = parseFloat(prefs.rate) || 1;
    playing = true; setIcon();
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = 'playing'; } catch (e) { } }
    var pr = audio.play();
    if (pr && pr.catch) pr.catch(function (err) {
      // إن منع الجهازُ التشغيلَ والشاشة مطفأة، نُبقي التلاوة معلّقة لتُستأنف عند فتح الصفحة
      if (err && err.name === 'NotAllowedError' && document.visibilityState !== 'hidden') { playing = false; setIcon(); }
    });
  }
  // تجهيز الآية التالية مسبقًا، ولو كانت في الصفحة التالية
  function preloadAfter(i) {
    var nx = ayahs[i + 1];
    if (!nx && page < 604 && cache[page + 1]) nx = cache[page + 1][0];
    if (nx) preloader.src = url(nx.s, nx.a);
    else if (page < 604) loadPage(page + 1).then(function (l) { if (playing && cur === ayahs.length - 1 && l[0]) preloader.src = url(l[0].s, l[0].a); }).catch(function () { });
  }
  function playAt(i) {
    var ay = ayahs[i]; if (!ay) return;
    cur = i; reps = 0;
    select(i, true);
    startAudio(ay);
    markPlaying(); nowInfo();
    preloadAfter(i);
  }

  audio.addEventListener('ended', function () {
    if (audio.dataset.basm === '1') { var ay = ayahs[cur]; audio.dataset.basm = ''; audio.src = url(ay.s, ay.a); audio.playbackRate = parseFloat(prefs.rate) || 1; audio.play(); return; }
    reps++;
    var want = parseInt(prefs.rep, 10);
    if (loopOne || want === 0 || reps < want) { audio.currentTime = 0; audio.play(); return; }
    next();
  });
  audio.addEventListener('error', function () {
    if (!audio.src) return;
    playing = false; setIcon(); markPlaying();
    toast('تعذّر تشغيل التلاوة. تحقّق من الاتصال وحاول مجددًا.');
  });

  function next() {
    loopOne = false;
    if (cur + 1 < ayahs.length) { playAt(cur + 1); return; }
    if (page < 604 && cache[page + 1]) {
      // الصفحة التالية جاهزة: نبدأ تلاوتها فورًا، ثم نعرضها
      var first = cache[page + 1][0]; cur = 0; reps = 0;
      startAudio(first);
      goPage(page + 1, function () { cur = 0; select(0, true); markPlaying(); nowInfo(); preloadAfter(0); }, true);
      return;
    }
    if (page < 604) { goPage(page + 1, function () { playAt(0); }, true); }
    else { playing = false; setIcon(); markPlaying(); toast('صدق الله العظيم'); }
  }
  function prev() {
    loopOne = false;
    if (cur > 0) { playAt(cur - 1); return; }
    if (page > 1) { goPage(page - 1, function () { playAt(ayahs.length - 1); }, true); }
  }
  function toggle() {
    if (playing) { audio.pause(); playing = false; setIcon(); markPlaying(); if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = 'paused'; } catch (e) { } } return; }
    if (cur < 0 || !audio.src || !ayahs[cur]) { playAt(selIdx >= 0 ? selIdx : 0); return; }
    playing = true; setIcon(); markPlaying(); audio.play();
  }
  $('pPlay').addEventListener('click', toggle);
  $('pSet').addEventListener('click', function () {
    var pl = document.querySelector('.player'); var o = pl.classList.toggle('open');
    this.setAttribute('aria-expanded', String(o));
  });
  $('pNext').addEventListener('click', next);
  $('pPrev').addEventListener('click', prev);
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('nexttrack', next);
      navigator.mediaSession.setActionHandler('previoustrack', prev);
      navigator.mediaSession.setActionHandler('play', toggle);
      navigator.mediaSession.setActionHandler('pause', toggle);
    } catch (e) { }
  }
  // إن أوقف الجهازُ التلاوة أثناء إطفاء الشاشة، تُستأنف تلقائيًّا عند العودة إلى الصفحة
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || !playing || !audio.paused || !audio.src) return;
    if (audio.ended) { audio.dispatchEvent(new Event('ended')); return; }
    var pr = audio.play(); if (pr && pr.catch) pr.catch(function () { playing = false; setIcon(); markPlaying(); });
  });
  // إن أوقف النظامُ الصوتَ (مكالمة أو تطبيق آخر) نحدّث الزر بدل أن يبقى معلّقًا
  audio.addEventListener('pause', function () {
    if (playing && audio.paused && !audio.ended && document.visibilityState === 'visible') { playing = false; setIcon(); markPlaying(); }
  });

  // ---------- الإعدادات ----------
  // قارئ يحدده الرابط (مثل ‎#s=18:1&r=husary) لهذه الزيارة فقط، دون تغيير اختيار الزائر المحفوظ
  var LINK_REC = { husary: 'Husary_128kbps', muallim: 'Husary_Muallim_128kbps' }, keptRec = null;
  (function () { var m = /[#&]r=([a-z]+)/.exec(location.hash); if (m && LINK_REC.hasOwnProperty(m[1])) { keptRec = prefs.rec; prefs.rec = LINK_REC[m[1]]; } })();
  function savePrefs() {
    var p = {}; for (var k in prefs) p[k] = prefs[k];
    if (keptRec) p.rec = keptRec;
    store.set('prefs', p);
  }
  function applyPrefs() {
    qt.classList.toggle('hide', !!prefs.hide); $('btnHide').setAttribute('aria-pressed', String(!!prefs.hide));
    if (prefs.qs) qt.style.setProperty('--qs', prefs.qs + 'px'); else qt.style.removeProperty('--qs');
    $('selRec').value = prefs.rec; if (!$('selRec').value) { prefs.rec = 'Husary_Muallim_128kbps'; $('selRec').value = prefs.rec; }
    $('selRep').value = prefs.rep; $('selRate').value = prefs.rate;
  }
  $('btnHide').addEventListener('click', function () {
    prefs.hide = !prefs.hide;
    qt.querySelectorAll('.ay.show').forEach(function (e) { e.classList.remove('show'); });
    applyPrefs(); savePrefs();
    toast(prefs.hide ? 'وضع التسميع: اقرأ الآية من حفظك ثم اضغط عليها لتتحقق' : 'عادت الآيات ظاهرة');
  });
  function setMode(m) {
    prefs.mode = m; savePrefs();
    $('btnMode').setAttribute('aria-pressed', String(m === 'page'));
    if (ayahs.length) { var keep = selIdx; render(); if (keep >= 0) select(keep); }
  }
  $('btnMode').addEventListener('click', function () {
    setMode(prefs.mode === 'page' ? 'flow' : 'page');
    toast(prefs.mode === 'page' ? 'عرض مطابق لمصحف المدينة: ١٥ سطرًا في الصفحة' : 'عرض مكبّر: الآيات بخط أكبر دون التقيّد بسطور المصحف');
  });
  $('btnMode').setAttribute('aria-pressed', String(prefs.mode === 'page'));
  function fontStep(d) {
    if (prefs.mode === 'page') { setMode('flow'); toast('انتقلنا إلى العرض المكبّر لتكبير الخط'); }
    var curPx = prefs.qs || parseFloat(getComputedStyle(qt).fontSize) || 28;
    prefs.qs = Math.max(18, Math.min(46, Math.round(curPx + d)));
    applyPrefs(); savePrefs();
  }
  $('btnBig').addEventListener('click', function () { fontStep(3); });
  $('btnSmall').addEventListener('click', function () { fontStep(-3); });
  $('selRec').addEventListener('change', function () {
    keptRec = null; prefs.rec = this.value; savePrefs(); nowInfo();
    if (playing && cur >= 0) playAt(cur);
  });
  $('selRep').addEventListener('change', function () { prefs.rep = this.value; savePrefs(); });
  $('selRate').addEventListener('change', function () { prefs.rate = this.value; audio.playbackRate = parseFloat(this.value) || 1; savePrefs(); });

  $('inPage').addEventListener('change', function () { goPage(this.value); });
  $('btnNextPage').addEventListener('click', function () { goPage(page + 1); });
  $('btnPrevPage').addEventListener('click', function () { goPage(page - 1); });

  function fillSelects() {
    var ss = $('selSurah'); ss.textContent = '';
    meta.surahs.forEach(function (s) { var o = el('option', null, ar(s.n) + '. ' + sname(s.name)); o.value = s.n; ss.appendChild(o); });
    var dl = $('dlSurah'); dl.textContent = '';
    meta.surahs.forEach(function (s) { var o = document.createElement('option'); o.value = sname(s.name); dl.appendChild(o); });
    var sj = $('selJuz'); sj.textContent = '';
    for (var j = 1; j <= 30; j++) { var o = el('option', null, 'الجزء ' + JUZ[j - 1]); o.value = j; sj.appendChild(o); }
    ss.addEventListener('change', function () { var s = +this.value; goPage(pageOf(s, 1), function () { selectKey(s, 1); }); });
    sj.addEventListener('change', function () { var r = meta.juzs[+this.value - 1]; goPage(pageOf(r[0], r[1]), function () { selectKey(r[0], r[1]); }); });
  }
  function selectKey(s, a) {
    for (var i = 0; i < ayahs.length; i++) if (ayahs[i].s === s && ayahs[i].a === a) { select(i, true); return; }
  }

  // ---------- الورد اليومي ----------
  var wird = store.get('wird', { amt: 1, pos: 1, done: 0, kh: 0, streak: 0, last: '' });
  function liveStreak() { return (wird.last === today() || wird.last === today(-1)) ? wird.streak : 0; }
  function updateWird() {
    var to = Math.min(604, wird.pos + wird.amt - 1);
    var txt = wird.pos === to ? ('صفحة ' + ar(wird.pos)) : ('من صفحة ' + ar(wird.pos) + ' إلى ' + ar(to));
    if (meta) { var r = meta.pages[wird.pos - 1]; var s = r && meta.surahs[r[0] - 1]; if (s) txt += ' — سورة ' + sname(s.name); }
    $('wToday').textContent = (wird.last === today() ? 'وردك التالي: ' : 'ورد اليوم: ') + txt;
    var pct = Math.round((wird.pos - 1) / 604 * 100);
    $('wBar').style.width = pct + '%';
    $('wPct').textContent = 'تقدّمك في الختمة: ' + ar(pct) + '٪';
    $('wStreak').textContent = ar(liveStreak());
    $('wDone').textContent = ar(wird.done);
    $('wKh').textContent = ar(wird.kh);
    $('wAmt').value = String(wird.amt);
    $('wGo').textContent = (page >= wird.pos && page <= to) ? 'أنت في وردك الآن ✓' : 'افتح ورد اليوم';
  }
  function saveWird() { store.set('wird', wird); updateWird(); }
  $('wGo').addEventListener('click', function () { goPage(wird.pos, function () { select(0, true); }); });
  $('wAmt').addEventListener('change', function () { wird.amt = parseInt(this.value, 10) || 1; saveWird(); });
  $('wHere').addEventListener('click', function () { wird.pos = page; saveWird(); toast('سيبدأ وردك من صفحة ' + ar(page)); });
  $('wFinish').addEventListener('click', function () {
    var first = wird.last !== today();
    if (first) wird.streak = (wird.last === today(-1)) ? wird.streak + 1 : 1;
    wird.last = today();
    var n = Math.min(wird.amt, 605 - wird.pos);
    wird.done += n; wird.pos += n;
    var khatma = false;
    if (wird.pos > 604) { wird.pos = 1; wird.kh += 1; khatma = true; }
    saveWird();
    var m = $('wMsg'); m.textContent = '';
    var msg = khatma ? 'مباركٌ ختمُ القرآن الكريم! تقبّل الله منك، وجعله حجةً لك. 🌙'
      : first ? ('أحسنت! أتممت ورد اليوم، وهذا يومك ' + ar(wird.streak) + ' على التوالي. نلقاك غدًا بإذن الله 🌿')
        : 'زادك الله حرصًا! أضفنا ما قرأت إلى ختمتك.';
    m.appendChild(document.createTextNode(msg + ' '));
    var b = el('button', 'btn btn-soft', 'شارك إنجازك'); b.type = 'button'; b.style.marginTop = '8px'; b.style.minHeight = '38px'; b.style.fontSize = '15px';
    b.addEventListener('click', function () {
      share(khatma ? 'أتممتُ ختمة القرآن الكريم مع «المصحف المعلِّم» من أكاديمية اقرأ وارق 🌙 جرّبه معي:'
        : 'أتممتُ وردي القرآني اليوم (اليوم ' + ar(wird.streak) + ' على التوالي) مع «المصحف المعلِّم» من أكاديمية اقرأ وارق 🌿 ابدأ وردك معي:', SITE);
    });
    m.appendChild(b);
    m.classList.add('on');
    if (!khatma) goPage(wird.pos);
  });

  // ---------- البحث عن سورة ----------
  function norm(t) {
    return String(t || '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A')
      .replace(/^\s*\u0633\u0648\u0631\u0647\s+/, '').replace(/[\u0660-\u0669]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).trim();
  }
  function findSurah(q) {
    q = norm(q); if (!q || !meta) return 0;
    if (/^\d+$/.test(q)) { var n = +q; return n >= 1 && n <= 114 ? n : 0; }
    var bare = q.replace(/^\u0627\u0644/, '');
    var hit = 0;
    meta.surahs.forEach(function (s) { if (!hit && norm(s.name) === q) hit = s.n; });
    meta.surahs.forEach(function (s) { if (!hit && norm(s.name).replace(/^\u0627\u0644/, '') === bare) hit = s.n; });
    meta.surahs.forEach(function (s) { if (!hit && norm(s.name).indexOf(bare) >= 0) hit = s.n; });
    return hit;
  }
  function doFind() {
    var inp = $('inFind'), n = findSurah(inp.value);
    if (!inp.value.trim()) return;
    if (!n) { toast('لم نجد سورة بهذا الاسم'); return; }
    inp.value = ''; inp.blur();
    goPage(pageOf(n, 1), function () { selectKey(n, 1); });
  }
  $('inFind').addEventListener('change', doFind);
  $('inFind').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doFind(); } });

  // ---------- تقليب الصفحات بالسحب (كالمصحف الورقي: السحب يمينًا = الصفحة التالية) ----------
  (function () {
    var box = document.querySelector('.mpage'), x0 = 0, y0 = 0, t0 = 0, on = false;
    if (!box) return;
    box.addEventListener('touchstart', function (e) { if (e.touches.length !== 1) { on = false; return; } on = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (!on) return; on = false;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - t0 < 700) goPage(page + (dx > 0 ? 1 : -1));
    }, { passive: true });
  })();

  // ---------- ارتفاع الشريط العلوي (لتثبيت شريط الأدوات تحته) ----------
  function setHH() { var h = document.querySelector('header'); if (h) document.documentElement.style.setProperty('--hh', h.offsetHeight + 'px'); }
  setHH(); window.addEventListener('resize', setHH);

  // ---------- قوائم الاختيار (السورة، الجزء، القارئ) بخط مصحف المدينة ----------
  var NAMES = null;
  function loadNames() {
    if (NAMES) return Promise.resolve(NAMES);
    return getJSON(DATA + 'names.json').then(function (d) { NAMES = d; return d; }).catch(function () { return null; });
  }
  var sheet = $('sheet'), shList = $('shList'), shFind = $('shFind'), shOpener = null;
  function closeSheet() {
    if (!sheet.classList.contains('open')) return;
    sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('noscroll');
    if (shOpener) { try { shOpener.focus(); } catch (e) { } }
  }
  $('shX').addEventListener('click', closeSheet);
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeSheet(); closeTafsir(); } });

  function makePicker(sel, cfg) {
    var btn = el('button', 'pick' + (cfg.cls ? ' ' + cfg.cls : '')); btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog');
    var lab = el('span', 'pk-l'), val = el('span', 'pk-v' + (cfg.qfont ? ' qf' : ''));
    if (cfg.cap) lab.textContent = cfg.cap;
    btn.appendChild(lab); btn.appendChild(val);
    btn.insertAdjacentHTML('beforeend', '<svg class="pk-c" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>');
    var wrap = sel.closest('label') || sel;
    wrap.parentNode.insertBefore(btn, wrap.nextSibling);
    wrap.classList.add('sel-hidden');
    function refresh() {
      var o = sel.selectedOptions && sel.selectedOptions[0];
      val.textContent = o ? cfg.short(o) : '';
      btn.setAttribute('aria-label', (cfg.title || '') + ': ' + (o ? o.textContent : ''));
    }
    // تحديث الزر كلما تغيّرت القيمة برمجيًّا
    var desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    try {
      Object.defineProperty(sel, 'value', { configurable: true, get: function () { return desc.get.call(this); }, set: function (v) { desc.set.call(this, v); refresh(); } });
    } catch (e) { }
    sel.addEventListener('change', refresh);
    btn.addEventListener('click', function () {
      shOpener = btn;
      $('shTitle').textContent = cfg.title;
      shList.textContent = ''; shList.className = 'sh-list ' + (cfg.grid ? 'grid' : '');
      shFind.value = ''; shFind.parentNode.hidden = !cfg.search;
      var cur = sel.value, curEl = null;
      var groups = sel.querySelectorAll('optgroup');
      function addOpt(o) {
        var b = el('button', 'sh-it'); b.type = 'button'; b.setAttribute('role', 'option');
        b.dataset.v = o.value; b.dataset.k = norm(o.textContent);
        cfg.item(o, b);
        if (o.value === cur) { b.setAttribute('aria-selected', 'true'); curEl = b; }
        b.addEventListener('click', function () {
          closeSheet();
          if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('change')); }
          else if (cfg.reselect) sel.dispatchEvent(new Event('change'));
        });
        shList.appendChild(b);
      }
      if (groups.length) Array.prototype.forEach.call(groups, function (g) {
        shList.appendChild(el('div', 'sh-g', g.label));
        Array.prototype.forEach.call(g.children, addOpt);
      });
      else Array.prototype.forEach.call(sel.options, addOpt);
      sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
      document.body.classList.add('noscroll');
      setTimeout(function () {
        if (curEl) curEl.scrollIntoView({ block: 'center' });
        if (cfg.search && window.matchMedia('(hover:hover)').matches) shFind.focus(); else (curEl || shList.querySelector('button') || $('shX')).focus();
      }, 30);
    });
    refresh();
    return { refresh: refresh };
  }
  shFind.addEventListener('input', function () {
    var q = norm(this.value);
    shList.querySelectorAll('.sh-it').forEach(function (b) {
      b.hidden = !!q && b.dataset.k.indexOf(q) < 0 && b.dataset.v !== q;
    });
  });
  shFind.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); var f = shList.querySelector('.sh-it:not([hidden])'); if (f) f.click(); }
  });

  function initPickers() {
    loadNames().then(function (N) {
      makePicker($('selSurah'), {
        title: 'اختر السورة', cap: 'السورة', qfont: true, search: true, reselect: true,
        short: function (o) { var n = +o.value; return N ? N.surahs[n - 1] : sname(meta.surahs[n - 1].name); },
        item: function (o, b) {
          var n = +o.value, s = meta.surahs[n - 1];
          b.appendChild(el('span', 'no', ar(n)));
          b.appendChild(el('span', 'nm qf', N ? N.surahs[n - 1] : qname(s.name)));
          b.appendChild(el('small', 'mt', ar(s.count) + ' آية · ص ' + ar(pageOf(n, 1))));
        }
      });
      makePicker($('selJuz'), {
        title: 'اختر الجزء', cap: 'الجزء', grid: true, reselect: true,
        short: function (o) { return ar(+o.value); },
        item: function (o, b) {
          var j = +o.value;
          b.appendChild(el('span', 'no', ar(j)));
          b.appendChild(el('span', 'nm', 'الجزء ' + JUZ[j - 1]));
          if (N) b.appendChild(el('small', 'mt qf', N.juz[j - 1]));
        }
      });
      if (ayahs.length) headInfo();
      makePicker($('selRec'), {
        title: 'اختر القارئ', cls: 'pick-rec',
        short: function (o) { return o.textContent; },
        item: function (o, b) {
          b.appendChild(el('span', 'nm', o.textContent));
          if (o.dataset.d) b.appendChild(el('small', 'mt', o.dataset.d));
        }
      });
    });
  }

  // ---------- التفسير ومعاني الكلمات والإعراب والترجمة ----------
  var BOOKS = {
    gharib: { t: 'معاني الكلمات', src: 'الميسَّر في غريب القرآن الكريم — مركز الدراسات القرآنية بمجمع الملك فهد لطباعة المصحف الشريف (١٤٣٣هـ)، أُعدّ لطلاب حلقات التحفيظ.' },
    saadi: { t: 'تفسير السعدي', src: 'تيسير الكريم الرحمن في تفسير كلام المنّان — الشيخ عبد الرحمن بن ناصر السعدي (ت ١٣٧٦هـ).' },
    irab: { t: 'الإعراب', src: 'إعراب القرآن الكريم — أحمد عبيد الدعّاس، وأحمد محمد حميدان، وإسماعيل محمود القاسم.' },
    en: { t: 'English', src: 'Saheeh International — translation of the meanings, from QuranEnc.com (version 1.1.2), republished verbatim with permission.', ltr: true }
  };
  var tfCache = {}, tfIdx = -1;
  if (!BOOKS[prefs.tf]) prefs.tf = 'gharib';
  var tf = $('tf');
  function tfData(book, p) { // p = رقم الجزء: ملف واحد لكل جزء
    var k = book + p;
    if (!tfCache[k]) tfCache[k] = getJSON('data/tafsir/' + book + '/' + p + '.json').catch(function (e) { delete tfCache[k]; throw e; });
    return tfCache[k];
  }
  // تحويل النص إلى عناصر آمنة: ﴿…﴾ و{…} تُميَّز، و{١٢ ـ ١٣} أرقام آيات
  function richText(t, box, ltr) {
    String(t).split(/\n+/).forEach(function (para) {
      if (!para.trim()) return;
      var p = el('p', ltr ? 'en' : null);
      var re = ltr ? /(\[\d+\])/g : /(﴿[^﴾]*﴾|\{[^{}]*\})/g, last = 0, m;
      while ((m = re.exec(para))) {
        if (m.index > last) p.appendChild(document.createTextNode(para.slice(last, m.index)));
        var x = m[1];
        if (ltr) p.appendChild(el('sup', 'fn', x));
        else if (/^\{[\d\sـ\-–]+\}$/.test(x)) p.appendChild(el('span', 'tn', ar(x.slice(1, -1).replace(/\s*[ـ\-–]+\s*/g, '–'))));
        else if (x[0] === '﴿') p.appendChild(el('span', 'tq', x));
        else p.appendChild(el('span', 'tq', '﴿' + x.slice(1, -1) + '﴾'));
        last = re.lastIndex;
      }
      if (last < para.length) p.appendChild(document.createTextNode(para.slice(last)));
      box.appendChild(p);
    });
  }
  function gharibList(t, box) {
    var dl = el('dl', 'gh');
    String(t).split(/\n{2,}/).forEach(function (row) {
      var m = /^\s*﴿([^﴾]+)﴾\s*:?\s*([\s\S]*)$/.exec(row);
      if (m) { dl.appendChild(el('dt', 'qf', m[1])); var dd = el('dd'); richText(m[2], dd); dl.appendChild(dd); }
      else if (row.trim()) { var d2 = el('dd'); richText(row, d2); dl.appendChild(d2); }
    });
    box.appendChild(dl);
  }
  function tfRender() {
    var ay = ayahs[tfIdx]; if (!ay) return;
    var book = prefs.tf, B = BOOKS[book];
    $('tfRef').textContent = 'سورة ' + sname(ay.sn) + ' — الآية ' + ar(ay.a);
    $('tfAy').textContent = ay.plain + '\u00a0' + ar(ay.a);
    tf.querySelectorAll('.tab').forEach(function (b) { var on = b.dataset.b === book; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    var body = $('tfBody'); body.textContent = ''; body.dir = B.ltr ? 'ltr' : 'rtl';
    body.appendChild(el('div', 'loading', 'جارٍ التحميل…'));
    $('tfSrc').textContent = B.src;
    var want = tfIdx;
    tfData(book, meta ? meta.pj[page - 1] : 1).then(function (rows) {
      if (want !== tfIdx || book !== prefs.tf) return;
      body.textContent = '';
      var r = null;
      rows.forEach(function (x) { if (!r && x[0] === ay.s && x[1] <= ay.a && ay.a <= x[2]) r = x; });
      if (!r) {
        body.appendChild(el('p', 'empty', book === 'gharib' ? 'لا توجد في هذه الآية كلمات غريبة شرحها الكتاب؛ معانيها واضحة.' : 'لا يوجد لهذه الآية نص في المصدر المعتمد.'));
        return;
      }
      if (r[1] !== r[2]) body.appendChild(el('div', 'rng', B.ltr ? '' : ('الآيات ' + ar(r[1]) + '–' + ar(r[2]) + ' معًا')));
      if (book === 'gharib') gharibList(r[3], body);
      else richText(r[3], body, B.ltr);
      if (book === 'en' && r[4]) {
        var det = el('details', 'fns'); det.appendChild(el('summary', null, 'Footnotes'));
        richText(r[4], det, true); body.appendChild(det);
      }
      body.scrollTop = 0;
    }).catch(function () {
      body.textContent = ''; body.appendChild(el('p', 'empty', 'تعذّر التحميل. تحقّق من اتصالك ثم أعد المحاولة.'));
    });
  }
  function openTafsir(i) {
    if (!ayahs[i]) return;
    tfIdx = i; select(i);
    tf.classList.add('open'); tf.setAttribute('aria-hidden', 'false');
    document.body.classList.add('tf-on');
    tfRender();
    setTimeout(function () { var t = tf.querySelector('.tab[aria-selected="true"]'); if (t) t.focus(); }, 30);
  }
  function closeTafsir() {
    if (!tf.classList.contains('open')) return;
    tf.classList.remove('open'); tf.setAttribute('aria-hidden', 'true'); document.body.classList.remove('tf-on');
  }
  function tfStep(d) {
    var n = tfIdx + d;
    if (n >= 0 && n < ayahs.length) { tfIdx = n; select(n, true); tfRender(); return; }
    var np = page + d; if (np < 1 || np > 604) return;
    goPage(np, function () { tfIdx = d > 0 ? 0 : ayahs.length - 1; select(tfIdx, true); tfRender(); });
  }
  tf.querySelectorAll('.tab').forEach(function (b) {
    b.addEventListener('click', function () { prefs.tf = b.dataset.b; savePrefs(); tfRender(); });
    b.addEventListener('keydown', function (e) {
      var tabs = Array.prototype.slice.call(tf.querySelectorAll('.tab')), i = tabs.indexOf(b);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        var n = tabs[(i + (e.key === 'ArrowLeft' ? 1 : -1) + tabs.length) % tabs.length];
        n.click(); n.focus();
      }
    });
  });
  $('tfX').addEventListener('click', closeTafsir);
  $('tfNext').addEventListener('click', function () { tfStep(1); });
  $('tfPrev').addEventListener('click', function () { tfStep(-1); });
  $('tfPlay').addEventListener('click', function () { loopOne = false; playAt(tfIdx); });
  $('aTafsir').addEventListener('click', function () { closePop(); openTafsir(selIdx); });

  // ---------- وضع القراءة بملء الشاشة ----------
  // يُخفي كل ما حول المصحف ويعرض الصفحة كاملة في الشاشة، ويتذكّره الجهاز للمرة القادمة
  function setBars() {
    var rb = $('rbar'), pl = document.querySelector('.player');
    var root = document.documentElement.style;
    if (rb && rb.offsetHeight) root.setProperty('--rbh', rb.offsetHeight + 'px');
    if (pl && pl.offsetHeight) root.setProperty('--pbh', pl.offsetHeight + 'px');
  }
  function enterReader(push) {
    if (readerOn) return;
    readerOn = true; store.set('reader', true);
    try { history.scrollRestoration = 'manual'; } catch (e) { } // حتى لا يُرجع المتصفحُ الصفحةَ إلى أعلاها عند الخروج
    document.body.classList.add('reader');
    closePop();
    if (push !== false) { try { history.pushState({ r: 1 }, '', location.hash); } catch (e) { } }
    setBars(); fitPage();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setBars(); fitPage(); });
    var e = ayEl(cur >= 0 ? cur : 0); if (e) { try { e.focus({ preventScroll: true }); } catch (x) { } }
  }
  function exitReader(fromHistory) {
    if (!readerOn) return;
    readerOn = false; store.set('reader', false);
    document.body.classList.remove('reader', 'rtools');
    $('rTools').setAttribute('aria-expanded', 'false');
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () { });
    fitPage();
    if (!fromHistory && history.state && history.state.r) { try { history.back(); } catch (e) { } }
    requestAnimationFrame(function () { // الرجوع إلى المصحف نفسه في الصفحة العادية
      var tb = document.querySelector('.tools'), hh = (document.querySelector('header') || {}).offsetHeight || 0;
      var top = mp.getBoundingClientRect().top + window.scrollY - hh - (tb ? tb.offsetHeight : 0) - 24;
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
    });
  }
  window.addEventListener('popstate', function () { if (readerOn && !(history.state && history.state.r)) exitReader(true); });
  $('btnReader').addEventListener('click', function () { enterReader(); });
  $('btnReader2').addEventListener('click', function () { enterReader(); });
  $('rExit').addEventListener('click', function () { exitReader(); });
  $('rNext').addEventListener('click', function () { goPage(page + 1); });
  $('rPrev').addEventListener('click', function () { goPage(page - 1); });
  function clickPicker(id) { var w = $(id).closest('label'), b = w && w.nextElementSibling; if (b && b.classList.contains('pick')) b.click(); }
  $('rSurah').addEventListener('click', function () { clickPicker('selSurah'); });
  $('rJuz').addEventListener('click', function () { clickPicker('selJuz'); });
  $('rHide').addEventListener('click', function () { $('btnHide').click(); });
  $('rTools').addEventListener('click', function () {
    var o = document.body.classList.toggle('rtools');
    this.setAttribute('aria-expanded', String(o));
  });
  document.addEventListener('click', function (e) {
    if (document.body.classList.contains('rtools') && !e.target.closest('.tools') && !e.target.closest('#rTools') && !e.target.closest('.sheet')) {
      document.body.classList.remove('rtools'); $('rTools').setAttribute('aria-expanded', 'false');
    }
  });
  new MutationObserver(function () { $('rHide').setAttribute('aria-pressed', $('btnHide').getAttribute('aria-pressed')); })
    .observe($('btnHide'), { attributes: true, attributeFilter: ['aria-pressed'] });
  $('rHide').setAttribute('aria-pressed', $('btnHide').getAttribute('aria-pressed'));
  // ملء شاشة الجهاز كله (الحاسوب وأجهزة أندرويد؛ لا يتوفر في آيفون)
  var de = document.documentElement;
  if (de.requestFullscreen && document.fullscreenEnabled) {
    $('rFull').hidden = false;
    $('rFull').addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () { });
      else de.requestFullscreen().catch(function () { toast('تعذّر ملء الشاشة في هذا المتصفح'); });
    });
    document.addEventListener('fullscreenchange', function () {
      $('rFull').setAttribute('aria-pressed', String(!!document.fullscreenElement));
      setTimeout(function () { setBars(); fitPage(); }, 150);
    });
  }
  window.addEventListener('resize', function () { if (readerOn) setBars(); });
  if (store.get('reader', false)) enterReader(false);

  // ---------- البدء ----------
  function fromHash() {
    var h = location.hash;
    var m1 = /#s=(\d+):(\d+)/.exec(h); if (m1) return { s: +m1[1], a: +m1[2] };
    var m2 = /#p=(\d+)/.exec(h); if (m2) return { p: +m2[1] };
    return null;
  }
  applyPrefs();
  updateWird();
  loadMeta().then(function () {
    fillSelects(); initPickers(); updateWird();
    var h = fromHash();
    if (h && h.s) goPage(pageOf(h.s, h.a), function () { selectKey(h.s, h.a); });
    else goPage(h && h.p ? h.p : store.get('last', 1));
  }).catch(function () {
    var h = fromHash();
    goPage(h && h.p ? h.p : store.get('last', 1));
  });
})();
