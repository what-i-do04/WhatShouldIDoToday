/* =========================================================
   첫 화면 인트로 (v0.4.1, 단순하게)
   검은 화면 → 흰 글씨 OTHER SPACE가 크게 천천히 나타남 → 잠시 머문 뒤 사라짐
   → 가운데에 '입장하기' 버튼 하나 → 누르면 홈 화면
   - 이 탭에서 처음 HOME 으로 들어올 때 한 번만 보여요. 푸터의 '인트로 다시 보기'로 다시 볼 수 있어요.
   - 이전의 사진 조각 인트로는 Git 기록(v0.3.x)에 남아 있어요.
   ========================================================= */
window.OS_INTRO = (function () {
  var KEY = 'os-intro-seen', el = null, timers = [];
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  /* 시간표 (ms): 나타남 시작 → 사라짐 시작 → 버튼 */
  var T = reduce ? { show: 50, hide: 1600, btn: 2300 } : { show: 300, hide: 3400, btn: 4900 };

  function play() {
    if (el) return;
    timers.forEach(clearTimeout); timers = [];
    el = document.createElement('div'); el.className = 'intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'OTHER SPACE 입장');
    el.innerHTML = '<h1 class="intro-word">OTHER SPACE</h1><button class="intro-enter" type="button" hidden>입장하기</button>';
    document.body.appendChild(el); document.documentElement.classList.add('intro-on');
    var word = el.querySelector('.intro-word'), btn = el.querySelector('.intro-enter');
    btn.addEventListener('click', enter);
    later(function () { word.classList.add('on'); }, T.show);
    later(function () { word.classList.add('off'); }, T.hide);
    later(function () { word.remove(); btn.hidden = false; requestAnimationFrame(function () { requestAnimationFrame(function () { btn.classList.add('on'); }); }); }, T.btn);
  }

  function enter() {
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    if (window.OS_BGM) OS_BGM.start(); /* 입장하면서 배경음악 시작 */
    if (!el) return; var x = el; el = null; timers.forEach(clearTimeout);
    x.classList.add('out'); document.documentElement.classList.remove('intro-on');
    setTimeout(function () { x.remove(); var m = document.getElementById('main'); if (m) m.focus({ preventScroll: true }); }, reduce ? 50 : 1100);
  }

  function seen() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  /* 처음 HOME 으로 들어올 때만 */
  var h = (location.hash || '').replace(/^#\/?/, '');
  if (!seen() && !h) play();

  return { play: play };
})();
