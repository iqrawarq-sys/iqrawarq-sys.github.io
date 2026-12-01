// Iqra Warq Academy — English page script (no server calls, collects no data)
(function () {
  'use strict';
  var msg = encodeURIComponent('Assalamu alaikum, I would like to book a trial lesson at Iqra Warq Academy.');
  var url = 'https://wa.me/96875542204?text=' + msg;
  var links = document.querySelectorAll('.wa-link');
  for (var i = 0; i < links.length; i++) {
    links[i].href = url;
    links[i].target = '_blank';
    links[i].rel = 'noopener noreferrer';
  }
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = String(new Date().getFullYear());
})();
