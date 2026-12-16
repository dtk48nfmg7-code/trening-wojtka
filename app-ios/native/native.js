// Dodatki tylko dla apki natywnej (nie ładowane w PWA).
// 1) Kopia danych w natywnym magazynie (Preferences), którego iOS nie czyści.
// 2) Ekran nie gaśnie, gdy apka jest otwarta (trening z telefonem na macie).
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var P = C.Plugins || {};
  var KEY = 'trening-wojtka-v1';

  // Kopia przy każdym zapisie apki.
  try {
    var orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      orig.apply(this, arguments);
      if (this === window.localStorage && k === KEY && P.Preferences) {
        P.Preferences.set({ key: KEY, value: String(v) }).catch(function () {});
      }
    };
  } catch (e) {}

  // Odtworzenie, gdy WebView stracił localStorage, a kopia istnieje.
  if (P.Preferences && !localStorage.getItem(KEY)) {
    P.Preferences.get({ key: KEY }).then(function (r) {
      if (r && r.value && !localStorage.getItem(KEY)) {
        localStorage.setItem(KEY, r.value);
        location.reload();
      }
    }).catch(function () {});
  }

  function awake() { if (P.KeepAwake) P.KeepAwake.keepAwake().catch(function () {}); }
  awake();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) awake(); });
})();
