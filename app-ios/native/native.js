// Dodatki tylko dla apki natywnej (nie ładowane w PWA).
// 1) Kopia danych w natywnym magazynie (Preferences), którego iOS nie czyści.
// 2) Ekran nie gaśnie, gdy apka jest otwarta (trening z telefonem na macie).
// 3) Puls z Apple Watcha: po treningu odczyt tętna ze Zdrowia (HealthKit).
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

  // ---------- 3) Puls ze Zdrowia po treningu ----------
  var H = P.Health;
  if (!H) return;
  var css = document.createElement('style');
  css.textContent = '.hr{margin:18px auto 0;max-width:340px;background:var(--card2);border-radius:16px;padding:12px 14px;text-align:left}' +
    '.hr .t{display:flex;align-items:baseline;gap:14px}.hr .t b{font-size:26px;font-weight:800;color:#ff375f}.hr .t span{font-size:13px;color:var(--mute)}' +
    '.hr .z{display:flex;height:8px;border-radius:4px;overflow:hidden;margin-top:10px;background:var(--card)}.hr .z i{display:block;height:100%}' +
    '.hr .zl{display:flex;justify-content:space-between;font-size:11px;color:var(--mute);margin-top:4px}' +
    '.hr .m{font-size:13px;color:var(--mute)}.hr button{margin-top:8px;font:inherit;font-size:14px;color:#0a84ff;background:none;border:0;padding:0}';
  document.head.appendChild(css);

  var ZC = ['#8e8e93', '#0a84ff', '#30d158', '#ff9f0a', '#ff375f'];
  var HRK = 'trening-wojtka-hr'; // puls z treningów: osobno, żeby nie ruszać danych PWA
  KEYS.push(HRK);
  var t0 = null;

  // Aktualny profil: format {v:2, cur, users:{id:dane}} (starszy: dane wprost).
  function curUser() {
    var st = {}; try { st = JSON.parse(localStorage.getItem(KEYS[0])) || {}; } catch (e) {}
    if (st.users) return { id: st.cur, d: st.users[st.cur] || {} };
    return { id: 'u1', d: st };
  }

  function hrMax() {
    var age = null;
    try { var u = curUser(); age = u.d && u.d.profile && u.d.profile.age; } catch (e) {}
    return 220 - (+age || 14);
  }

  function read(t0, t1) {
    return H.requestAuthorization({ read: ['heartRate'] }).then(function () {
      return H.readSamples({ dataType: 'heartRate', startDate: new Date(t0).toISOString(), endDate: new Date(t1).toISOString(), limit: 2000, ascending: true });
    }).then(function (r) { return (r && r.samples) || []; });
  }

  function summary(samples, t1) {
    var v = samples.map(function (x) { return x.value; }).filter(function (x) { return x > 30 && x < 250; });
    if (!v.length) return null;
    var avg = Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length), max = Math.round(Math.max.apply(null, v));
    var mx = hrMax(), z = [0, 0, 0, 0, 0];
    samples.forEach(function (x, i) {
      var t = Date.parse(x.startDate), nx = i + 1 < samples.length ? Date.parse(samples[i + 1].startDate) : t1;
      var dt = Math.min(Math.max(0, nx - t), 5 * 60000), pc = x.value / mx;
      z[pc < .6 ? 0 : pc < .7 ? 1 : pc < .8 ? 2 : pc < .9 ? 3 : 4] += dt;
    });
    return { avg: avg, max: max, z: z, n: v.length };
  }

  function render(box, t1) {
    box.innerHTML = '<div class="m">Puls z Apple Watcha: czytam ze Zdrowia…</div>';
    read(t0, t1).then(function (smp) {
      var s = summary(smp, t1);
      if (!s) {
        box.innerHTML = '<div class="m">Brak pulsu z tego treningu. Na zegarku włącz trening (np. „Trening siłowy funkcjonalny”), a dane mogą dojść ze Zdrowia po chwili.</div><button type="button">Sprawdź ponownie</button>';
      } else {
        var tot = s.z.reduce(function (a, b) { return a + b; }, 0) || 1;
        box.innerHTML = '<div class="m" style="margin-bottom:4px">♥ Puls z Apple Watcha (Zdrowie)</div><div class="t"><div><b>' + s.avg + '</b> <span>śr. puls</span></div><div><b>' + s.max + '</b> <span>maks.</span></div></div>' +
          '<div class="z">' + s.z.map(function (ms, i) { return '<i style="width:' + (100 * ms / tot) + '%;background:' + ZC[i] + '"></i>'; }).join('') + '</div>' +
          '<div class="zl"><span>strefy 1–5</span><span>' + Math.round(100 * (s.z[3] + s.z[4]) / tot) + '% w strefie 4–5</span></div>';
        var rec = {}; try { rec = JSON.parse(localStorage.getItem(HRK)) || {}; } catch (e) {}
        rec[new Date(t0).toISOString()] = { user: curUser().id, avg: s.avg, max: s.max, min: Math.round((t1 - t0) / 60000) };
        localStorage.setItem(HRK, JSON.stringify(rec));
      }
      var b = box.querySelector('button');
      if (b) b.addEventListener('click', function (e) { e.stopPropagation(); render(box, Date.now()); });
    }).catch(function () {
      box.innerHTML = '<div class="m">Brak dostępu do Zdrowia. Włącz go w Ustawieniach → Zdrowie → Dostęp do danych → Trening Wojtka.</div>';
    });
  }

  function onFinish(play) {
    if (!t0 || play.querySelector('.hr')) return;
    var fin = play.querySelector('.fin');
    if (!fin) return;
    var box = document.createElement('div'); box.className = 'hr';
    fin.insertAdjacentElement('afterend', box);
    render(box, Date.now());
  }

  function hook() {
    var play = document.getElementById('play');
    if (!play) return setTimeout(hook, 200);
    new MutationObserver(function () {
      if (play.hidden) { t0 = null; return; }
      if (!t0) t0 = Date.now(); // start treningu = otwarcie odtwarzacza
      if (play.querySelector('.fin')) onFinish(play);
    }).observe(play, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
