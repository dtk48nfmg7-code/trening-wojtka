// Dodatki tylko dla apki natywnej (nie ładowane w PWA).
// 1) Kopia danych w natywnym magazynie (Preferences), którego iOS nie czyści.
// 2) Ekran nie gaśnie, gdy apka jest otwarta (trening z telefonem na macie).
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var P = C.Plugins || {};
  var KEYS = ['trening-wojtka-v1', 'trening-wojtka-sync']; // dane + kod rodziny do synchronizacji

  // Kopia przy każdym zapisie apki.
  try {
    var orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      orig.apply(this, arguments);
      if (this === window.localStorage && KEYS.indexOf(k) >= 0 && P.Preferences) {
        P.Preferences.set({ key: k, value: String(v) }).catch(function () {});
      }
    };
  } catch (e) {}

  // Odtworzenie, gdy WebView stracił localStorage, a kopia istnieje.
  if (P.Preferences) {
    var missing = KEYS.filter(function (k) { return !localStorage.getItem(k); });
    if (missing.length) {
      Promise.all(missing.map(function (k) { return P.Preferences.get({ key: k }); })).then(function (rs) {
        var restored = false;
        rs.forEach(function (r, i) {
          if (r && r.value && !localStorage.getItem(missing[i])) { localStorage.setItem(missing[i], r.value); restored = true; }
        });
        if (restored) location.reload();
      }).catch(function () {});
    }
  }

  function awake() { if (P.KeepAwake) P.KeepAwake.keepAwake().catch(function () {}); }
  awake();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) awake(); });
})();
