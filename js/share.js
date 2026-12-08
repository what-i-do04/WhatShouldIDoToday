/* =========================================================
   작품 공유 + 워터마크
   - 작품 상세(전시 작품, 오픈 갤러리 작품)의 "공유" 버튼에서 열려요.
   - 공유·저장되는 이미지에는 캔버스에서 OTHER SPACE 워터마크와
     작가 이름을 합성해요. 원본 이미지는 바뀌지 않아요.
   - 카카오톡 · X · 인스타그램 버튼 (아래 SNS 설명), 그 아래 워터마크 이미지 저장 · 링크 복사.
   - 카카오톡: OS_CONFIG.kakaoKey(카카오 JavaScript 키)를 넣으면 카카오 SDK로 워터마크 이미지가 들어간
     카드를 바로 보내요. 키가 없으면 휴대폰은 공유 시트(카카오톡 선택), PC는 링크를 복사해 붙여넣게 안내해요.
   - X: 휴대폰은 공유 시트로 워터마크 이미지째, PC는 X 글쓰기 창을 작품 링크와 함께 열어요.
   - 인스타그램: 웹에서 바로 올리는 공식 방법이 없어서, 휴대폰은 공유 시트로 이미지를 넘기고
     PC는 워터마크 이미지를 저장한 뒤 인스타그램을 열어요.
   ========================================================= */
window.OS_CONFIG = window.OS_CONFIG || {
  kakaoKey: 'b255904239c7a3b09aa6cf40e3f4e8ef' // 카카오 디벨로퍼스 → 앱 → 플랫폼 키 → JavaScript 키 (웹사이트용 공개 키). JavaScript SDK 도메인과 제품 링크 관리 > 웹 도메인에 사이트 주소 등록 필요
};
window.OS_SHARE = (function () {
  var MAX = 1600; // 공유 이미지 긴 변(px)
  var state = null; // { w, canvas, blob, file, url }

  function link(w) { return location.href.split('#')[0] + Q.workHref(w); }
  function fileName(w, u) { return ('OTHER-SPACE_' + w.title + '_' + (u ? u.nickname : '')).replace(/[\\/:*?"<>|\s]+/g, '-').replace(/-+$/, '') + '.png'; }

  /* 작품 이미지를 <img>로 불러오기 (생성 이미지는 SVG로, 실제 이미지는 주소로) */
  function loadImage(w) {
    var src = Q.imageOf(w);
    return new Promise(function (ok, no) {
      var img = new Image(), W, H;
      img.onload = function () { ok({ img: img, w: W || img.naturalWidth, h: H || img.naturalHeight }); };
      img.onerror = function () { no(new Error('load')); };
      if (typeof src === 'string') {
        if (!/^data:|^blob:/.test(src)) img.crossOrigin = 'anonymous';
        img.src = src;
      } else {
        var wh = ratioWH(w.ratio); W = wh.w * 3; H = wh.h * 3;
        var svg = OS_ART(src, W, H).replace('<svg ', '<svg width="' + W + '" height="' + H + '" ');
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      }
    });
  }

  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var t = new Promise(function (r) { setTimeout(r, 1500); });
    return Promise.race([Promise.all([document.fonts.load('300 40px "Cormorant Garamond"'), document.fonts.load('500 20px Pretendard')]), t]).catch(function () {});
  }

  /* 워터마크 합성: 아래쪽 어둡게 깔고, 왼쪽에 OTHER SPACE 로고, 오른쪽에 작품명·작가 이름 */
  function compose(w, im) {
    var u = Q.user(w.artistId), s = Math.min(1, MAX / Math.max(im.w, im.h)),
      cw = Math.round(im.w * s), ch = Math.round(im.h * s),
      c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = cw; c.height = ch;
    x.fillStyle = '#111'; x.fillRect(0, 0, cw, ch);
    x.drawImage(im.img, 0, 0, cw, ch);

    var k = Math.min(cw, ch) / 1000, pad = Math.round(44 * k), base = ch - pad;
    var g = x.createLinearGradient(0, ch - 220 * k, 0, ch);
    g.addColorStop(0, 'rgba(10,10,10,0)'); g.addColorStop(1, 'rgba(10,10,10,.62)');
    x.fillStyle = g; x.fillRect(0, ch - 220 * k, cw, 220 * k);

    x.textBaseline = 'alphabetic';
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 6 * k;
    // 왼쪽: 로고
    x.fillStyle = 'rgba(242,240,234,.92)'; x.textAlign = 'left';
    x.font = '400 ' + Math.round(40 * k) + 'px "Cormorant Garamond", Georgia, serif';
    if ('letterSpacing' in x) x.letterSpacing = Math.round(6 * k) + 'px';
    x.fillText('OTHER SPACE', pad, base - 26 * k);
    if ('letterSpacing' in x) x.letterSpacing = Math.round(1.5 * k) + 'px';
    x.fillStyle = 'rgba(242,240,234,.62)';
    x.font = 'italic 300 ' + Math.round(20 * k) + 'px "Cormorant Garamond", Georgia, serif';
    x.fillText('Beyond the Ordinary.', pad, base);
    // 오른쪽: 작품명 / © 작가 이름
    if ('letterSpacing' in x) x.letterSpacing = '0px';
    x.textAlign = 'right';
    var maxW = cw / 2 - pad;
    x.fillStyle = 'rgba(242,240,234,.92)';
    x.font = '600 ' + Math.round(24 * k) + 'px Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    x.fillText(fit(x, w.title, maxW), cw - pad, base - 30 * k);
    x.fillStyle = 'rgba(242,240,234,.7)';
    x.font = '400 ' + Math.round(19 * k) + 'px Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    x.fillText(fit(x, '© ' + (u ? u.nickname : '') + ' · OTHER SPACE', maxW), cw - pad, base);
    return c;
  }
  function fit(x, t, max) { if (x.measureText(t).width <= max) return t; while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; }

  function toBlob(c) { return new Promise(function (ok, no) { try { c.toBlob(function (b) { b ? ok(b) : no(new Error('blob')); }, 'image/png'); } catch (e) { no(e); } }); }

  function canShareFile(f) { try { return !!(f && navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } }

  var ICON = {
    kakao: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 6l-.9 3.4c-.1.3.3.6.6.4l4-2.7c.4 0 .7.1 1.1.1 5 0 9-3.1 9-7S17 4 12 4z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.8 3.5h3l-6.6 7.5 7.7 9.5h-6l-4.7-6-5.4 6h-3l7-8L2.4 3.5h6.1l4.3 5.5zm-1 15.3h1.7L7.3 5.1H5.5z"/></svg>',
    insta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none"/></svg>'
  };

  function body(w) {
    var u = Q.user(w.artistId);
    return '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mdT"><div class="mbox shbox">' +
      '<div class="shhead"><h2 id="mdT">작품 공유하기</h2><button class="shx" data-act="modal-close" aria-label="닫기">×</button></div>' +
      '<p class="muted small">' + esc(w.title) + ' · ' + esc(u ? u.nickname : '') + '</p>' +
      '<div class="shprev" id="shPrev"><span class="muted small">워터마크를 넣는 중…</span></div>' +
      '<p class="small shnote">공유하거나 저장하는 이미지에는 <b>OTHER SPACE</b> 워터마크와 작가 이름이 함께 들어가요. 사이트에 걸린 원본 작품은 그대로예요.</p>' +
      '<div class="shbtns">' +
        '<div class="shsns" role="group" aria-label="SNS로 공유">' +
          '<button class="shsn" data-act="share-sns" data-to="kakao">' + ICON.kakao + '<span>카카오톡</span></button>' +
          '<button class="shsn" data-act="share-sns" data-to="x">' + ICON.x + '<span>X</span></button>' +
          '<button class="shsn" data-act="share-sns" data-to="insta">' + ICON.insta + '<span>인스타그램</span></button>' +
        '</div>' +
        '<button class="btn ghost" data-act="share-download" id="shDown" disabled>워터마크 이미지 저장</button>' +
        '<button class="btn ghost" data-act="share-link">링크 복사</button>' +
      '</div></div></div>';
  }

  function open(id) {
    var w = Q.work(id); if (!w) return;
    lastFocus = document.activeElement;
    var m = $('#modal'); m.innerHTML = body(w); m.hidden = false; lock(true);
    var my = state = { w: w };
    $('#modal [data-act="share-link"]').focus();
    Promise.all([loadImage(w), fontsReady()]).then(function (r) {
      if (state !== my) return;
      var c = compose(w, r[0]); my.canvas = c;
      return toBlob(c).then(function (b) {
        if (state !== my) return;
        my.blob = b; my.url = URL.createObjectURL(b);
        try { my.file = new File([b], fileName(w, Q.user(w.artistId)), { type: 'image/png' }); } catch (e) {}
        var p = $('#shPrev'); p.innerHTML = ''; c.setAttribute('role', 'img'); c.setAttribute('aria-label', w.title + ' 워터마크 미리보기'); p.appendChild(c);
        $('#shDown').disabled = false;
        if (OS_CONFIG.kakaoKey) prepKakao(my);
      });
    }).catch(function () {
      if (state !== my) return;
      my.failed = true;
      $('#shPrev').innerHTML = '<span class="muted small">이 이미지에는 워터마크를 넣을 수 없어서 링크만 공유할 수 있어요.</span>';
    });
  }

  function close() { if (state && state.url) URL.revokeObjectURL(state.url); state = null; }

  function texts(w) { var u = Q.user(w.artistId), n = u ? u.nickname : '';
    return { title: w.title + ' — ' + n + ' | OTHER SPACE', text: '“' + w.title + '” · ' + n + ' — OTHER SPACE에서 감상해 보세요.', url: link(w) }; }
  function openUrl(u) { var a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
  /* 워터마크 이미지가 아직 만들어지는 중이면 잠깐 기다려요 */
  function ready() { var my = state; return new Promise(function (ok) { (function wait(n) { if (!my || my !== state || my.file || my.failed || n > 40) return ok(my); setTimeout(function () { wait(n + 1); }, 100); })(0); }); }
  /* 휴대폰 공유 시트로 워터마크 이미지 넘기기 (지원하면 true) */
  function sheet(my, withText, hint) {
    if (!my || !canShareFile(my.file)) return false;
    var t = texts(my.w), data = { files: [my.file] }; if (withText) { data.title = t.title; data.text = t.text + ' ' + t.url; }
    toast(hint);
    navigator.share(data).catch(function (e) { if (e && e.name !== 'AbortError') toast('공유하지 못했어요. 이미지 저장이나 링크 복사를 이용해 주세요.'); });
    return true;
  }

  function sns(to) {
    if (!state) return;
    /* 공유 시트는 누른 직후에 불러야 해서, 이미지가 준비돼 있으면 바로 실행 */
    if (state.file || state.failed) run(state); else ready().then(run);
    function run(my) { if (!my || my !== state) return; var t = texts(my.w);
      if (to === 'kakao') {
        if (OS_CONFIG.kakaoKey) return kakao(my, t);
        if (sheet(my, true, '공유할 앱에서 카카오톡을 골라 주세요.')) return;
        return copyText(t.url, '링크를 복사했어요. 카카오톡 대화창에 붙여넣어 주세요.');
      }
      if (to === 'x') {
        if (sheet(my, true, '공유할 앱에서 X를 골라 주세요.')) return;
        return openUrl('https://x.com/intent/tweet?text=' + encodeURIComponent(t.text) + '&url=' + encodeURIComponent(t.url));
      }
      if (to === 'insta') {
        if (sheet(my, false, '공유할 앱에서 인스타그램을 골라 주세요.')) return;
        if (my.url) { save(my); toast('워터마크 이미지를 저장했어요. 인스타그램에서 새 게시물로 올려 주세요.'); }
        else toast('인스타그램은 이미지로만 올릴 수 있어서, 이 작품은 링크 복사를 이용해 주세요.');
        openUrl('https://www.instagram.com/');
      }
    }
  }

  /* 카카오톡 SDK: 키가 있을 때만 불러와요 */
  var kakaoLoading = null;
  function kakaoSdk() {
    if (window.Kakao && Kakao.Share) return Promise.resolve(Kakao);
    return kakaoLoading || (kakaoLoading = new Promise(function (ok, no) {
      var sc = document.createElement('script'); sc.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js'; sc.crossOrigin = 'anonymous';
      sc.onload = function () { window.Kakao ? ok(Kakao) : no(new Error('kakao')); }; sc.onerror = function () { kakaoLoading = null; no(new Error('kakao')); };
      document.head.appendChild(sc);
    }));
  }
  /* 공유 창이 열리면 미리 카카오 SDK를 불러오고 워터마크 이미지를 카카오 서버에 올려 둬요
     (누르는 순간 바로 보내야 PC 팝업 차단을 피할 수 있어요). 올린 이미지는 카카오 서버에 최대 100일 보관돼요. */
  function prepKakao(my) {
    my.kakaoImg = kakaoSdk().then(function (K) {
      if (!K.isInitialized()) K.init(OS_CONFIG.kakaoKey);
      return my.file ? K.Share.uploadImage({ file: [my.file] }).then(function (r) { return my.kakaoUrl = r.infos.original.url; }) : '';
    }).catch(function () { return ''; });
  }
  function kakaoSend(K, my, t) { var lk = { mobileWebUrl: t.url, webUrl: t.url };
    K.Share.sendDefault(my.kakaoUrl
      ? { objectType: 'feed', content: { title: t.title, description: 'Beyond the Ordinary.', imageUrl: my.kakaoUrl, link: lk }, buttons: [{ title: '작품 보기', link: lk }] }
      : { objectType: 'text', text: t.text, link: lk, buttonTitle: '작품 보기' }); }
  function kakao(my, t) {
    var fail = function () { copyText(t.url, '카카오톡을 불러오지 못해서 링크를 복사했어요. 대화창에 붙여넣어 주세요.'); };
    if (window.Kakao && Kakao.isInitialized && Kakao.isInitialized() && (my.kakaoUrl || my.failed)) { try { return kakaoSend(Kakao, my, t); } catch (e) { return fail(); } }
    toast('카카오톡을 준비하고 있어요…');
    (my.kakaoImg || (prepKakao(my), my.kakaoImg)).then(function () { return kakaoSdk(); }).then(function (K) { if (!K.isInitialized()) K.init(OS_CONFIG.kakaoKey); kakaoSend(K, my, t); }).catch(fail);
  }


  function save(my) { var a = document.createElement('a'); a.href = my.url; a.download = my.file ? my.file.name : 'OTHER-SPACE.png'; document.body.appendChild(a); a.click(); a.remove(); }
  function download() { if (!state || !state.url) return; save(state); toast('워터마크가 들어간 이미지를 저장했어요.'); }

  function copy() { if (state) copyText(link(state.w), '작품 링크를 복사했어요.'); }
  function copyText(t, msg) {
    var done = function () { toast(msg); };
    var legacy = function () { var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); ok ? done() : toast('복사하지 못했어요. 주소창의 링크를 이용해 주세요.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, legacy); else legacy();
  }

  return { open: open, close: close, sns: sns, download: download, copy: copy, compose: compose, loadImage: loadImage };
})();
