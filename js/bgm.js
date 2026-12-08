/* =========================================================
   배경음악 (잔잔한 미술관 분위기)
   - 저작권 걱정이 없도록 브라우저(Web Audio)가 직접 만드는 음악이에요.
     느린 화음 + 가끔 울리는 맑은 음 + 넓은 울림(리버브). 매번 조금씩 다르게 흘러가요.
   - 실제 음원을 쓰고 싶으면 OS_BGM_URL 에 mp3 주소를 넣으면 그 파일을 반복 재생해요.
   - 브라우저 정책상 소리는 누른 뒤에만 나올 수 있어서, 인트로의 '입장하기'를 누를 때 시작해요.
     상단 음표 버튼으로 켜고 끌 수 있고, 선택은 이 브라우저에 기억돼요.
   - 작품의 소리를 듣는 동안에는 배경음악이 잠시 줄어들었다가 다시 돌아와요.
   ========================================================= */
window.OS_BGM_URL = window.OS_BGM_URL || '';
window.OS_BGM = (function () {
  var KEY = 'os-bgm', VOL = 1.3, ctx = null, master = null, duck = null, on = false, timers = [], audio = null, step = 0;

  function pref() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setPref(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function ac() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C();
      master = ctx.createGain(); master.gain.value = 0; duck = ctx.createGain(); duck.gain.value = 1;
      var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
      master.connect(duck); duck.connect(comp); comp.connect(ctx.destination);
      rev = reverb(); rev.connect(master); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* 넓은 전시실 같은 울림: 잡음이 천천히 사라지는 임펄스 */
  var rev = null;
  function reverb() {
    var len = ctx.sampleRate * 5, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    var input = ctx.createGain(), cv = ctx.createConvolver(); input.gain.value = 0.9; cv.buffer = b; input.connect(cv);
    return { input: input, connect: function (n) { cv.connect(n); } };
  }
  function bus(dry, wet) { var g = ctx.createGain(); g.gain.value = 1; var d = ctx.createGain(); d.gain.value = dry; var w = ctx.createGain(); w.gain.value = wet;
    g.connect(d); d.connect(master); g.connect(w); w.connect(rev.input); return g; }

  var mtof = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  /* 화음 진행 (D 장조 근처, 열린 화음): Dmaj9 → Bm11 → Gmaj7(#11) → A6sus */
  var CHORDS = [[50, 57, 62, 64, 66, 69], [47, 54, 61, 62, 64, 66], [43, 50, 57, 59, 61, 66], [45, 52, 59, 62, 64, 66]];
  var BELL = [74, 76, 78, 81, 83, 86, 88]; /* 맑은 음: D 펜타토닉 */

  /* 느린 화음 하나 (약 10초) */
  function pad(t, notes, dur) {
    var out = bus(0.55, 0.6), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1100, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(600, t + dur); lp.Q.value = 0.3; lp.connect(out);
    notes.forEach(function (m, i) {
      [-4, 4].forEach(function (det) {
        var o = ctx.createOscillator(), g = ctx.createGain(); o.type = i === 0 ? 'sine' : 'triangle'; o.frequency.value = mtof(m); o.detune.value = det + (Math.random() * 4 - 2);
        var v = (i === 0 ? 0.05 : 0.022) * (0.8 + Math.random() * 0.4);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.35); g.gain.setValueAtTime(v, t + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur + 3);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 3.2);
      });
    });
  }
  /* 맑은 음 하나 (유리·종 같은 소리, 길게 울림) */
  function bell(t, m, v) {
    var out = bus(0.35, 0.9), f = mtof(m);
    [[1, 1], [2.01, 0.28], [3.98, 0.08]].forEach(function (p) {
      var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * p[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * p[1], t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5 / p[0] + 1);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 6);
    });
  }

  var BAR = 10; // 화음 하나 길이(초)
  function schedule() {
    if (!on) return;
    var t = ctx.currentTime + 0.1, ch = CHORDS[step % CHORDS.length]; step++;
    pad(t, ch, BAR);
    var n = 2 + (Math.random() * 3 | 0), last = -1;
    for (var i = 0; i < n; i++) { var k; do { k = Math.random() * BELL.length | 0; } while (k === last); last = k;
      bell(t + 1 + Math.random() * (BAR - 2), BELL[k] - (Math.random() < 0.3 ? 12 : 0), 0.035 + Math.random() * 0.025); }
    timers.push(setTimeout(schedule, (BAR - 2.5) * 1000)); /* 화음이 겹치며 이어지도록 */
  }

  function start() {
    if (on) return true;
    if (OS_BGM_URL) {
      if (!audio) { audio = new Audio(OS_BGM_URL); audio.loop = true; audio.volume = 0; }
      on = true; var p = audio.play(); if (p && p.catch) p.catch(function () { on = false; ui(); });
      fadeAudio(VOL * 0.6); ui(); return true;
    }
    if (!ac()) return false;
    on = true; step = Math.random() * CHORDS.length | 0;
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(VOL, ctx.currentTime + 5);
    schedule(); ui(); return true;
  }
  function stop() {
    if (!on) return; on = false; timers.forEach(clearTimeout); timers = [];
    if (audio) fadeAudio(0, function () { audio.pause(); });
    if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5); }
    ui();
  }
  function fadeAudio(to, done) { var from = audio.volume, t0 = Date.now(); (function f() { var k = Math.min(1, (Date.now() - t0) / 1500); audio.volume = from + (to - from) * k; if (k < 1) requestAnimationFrame(f); else if (done) done(); })(); }

  function toggle() { if (on) { stop(); setPref('off'); toast && toast('배경음악을 껐어요.'); } else if (start()) { setPref('on'); } else toast('이 브라우저에서는 소리를 재생할 수 없어요.'); }

  /* 작품 소리를 듣는 동안 배경음악 줄이기 */
  function ducked(x) {
    if (audio) { if (on) fadeAudio(x ? 0.05 : VOL * 0.6); return; }
    if (!ctx) return; duck.gain.cancelScheduledValues(ctx.currentTime); duck.gain.setValueAtTime(duck.gain.value, ctx.currentTime); duck.gain.linearRampToValueAtTime(x ? 0.08 : 1, ctx.currentTime + (x ? 0.6 : 2));
  }
  if (window.OS_SOUND) { var p0 = OS_SOUND.play, s0 = OS_SOUND.stop;
    OS_SOUND.play = function () { var r = p0.apply(this, arguments); if (r) ducked(true); return r; };
    OS_SOUND.stop = function () { var r = s0.apply(this, arguments); ducked(false); return r; }; }

  /* 상단 버튼 모양 맞추기 */
  function ui() { [].forEach.call(document.querySelectorAll('[data-act="bgm"]'), function (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); var l = on ? '배경음악 끄기' : '배경음악 켜기'; b.setAttribute('aria-label', l); b.title = l; }); }

  /* 전에 켜 두었던 사람은, 인트로 없이 들어와도 첫 클릭·키 입력에서 이어서 재생 */
  function resumeOnGesture() {
    if (pref() !== 'on') return;
    var go = function (e) { if (e.target.closest && e.target.closest('[data-act="bgm"]')) return cleanup(); if (!on) start(); cleanup(); };
    var cleanup = function () { removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); };
    addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
  }
  resumeOnGesture();

  return {
    start: function () { if (pref() !== 'off') { start(); } }, /* 입장하기에서 호출: 끄기로 해 둔 사람은 켜지 않아요 */
    toggle: toggle, stop: stop, ui: ui, playing: function () { return on; }
  };
})();
