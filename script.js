// أكاديمية اقرأ وارق — سكربت الصفحة (لا يتصل بأي خادم، ولا يجمع أي بيانات)
(function () {
  'use strict';
  var msg = encodeURIComponent('السلام عليكم، أرغب في حجز الحصة التجريبية في أكاديمية اقرأ وارق.');
  var url = 'https://wa.me/96875542204?text=' + msg;
  var links = document.querySelectorAll('.wa-link');
  for (var i = 0; i < links.length; i++) {
    links[i].href = url;
    links[i].target = '_blank';
    links[i].rel = 'noopener noreferrer';
  }
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = String(new Date().getFullYear());
  // يفتح القائمة المطوية عند الوصول إليها برابط مثل prices.html#international
  function openTarget() {
    var el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (el && el.tagName === 'DETAILS') { el.open = true; el.scrollIntoView(); }
  }
  window.addEventListener('hashchange', openTarget);
  openTarget();

  // زر التشغيل الكبير فوق غلاف فيديو الهدف
  document.querySelectorAll('.gp').forEach(function (b) {
    var v = b.parentNode.querySelector('video');
    v.controls = false; b.hidden = false;
    v.addEventListener('play', function () { b.hidden = true; v.controls = true; });
    b.addEventListener('click', function () { b.hidden = true; v.controls = true; v.play().catch(function () {}); v.focus({ preventScroll: true }); });
  });
})();
