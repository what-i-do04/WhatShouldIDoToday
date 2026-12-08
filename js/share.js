/* =========================================================
   작품 공유 + 워터마크
   - 작품 상세(전시 작품, 오픈 갤러리 작품)의 "공유" 버튼에서 열려요.
   - 공유·저장되는 이미지에는 캔버스에서 OTHER SPACE 워터마크와
     작가 이름을 합성해요. 원본 이미지는 바뀌지 않아요.
   - 이미지 공유: Web Share API(파일 공유)를 지원하는 기기(주로 모바일)에서만.
     지원하지 않으면 이미지 저장 + 링크 복사로 대신해요.
   ========================================================= */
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

  function body(w) {
    var u = Q.user(w.artistId);
    return '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mdT"><div class="mbox shbox">' +
      '<div class="shhead"><h2 id="mdT">작품 공유하기</h2><button class="shx" data-act="modal-close" aria-label="닫기">×</button></div>' +
      '<p class="muted small">' + esc(w.title) + ' · ' + esc(u ? u.nickname : '') + '</p>' +
      '<div class="shprev" id="shPrev"><span class="muted small">워터마크를 넣는 중…</span></div>' +
      '<p class="small shnote">공유하거나 저장하는 이미지에는 <b>OTHER SPACE</b> 워터마크와 작가 이름이 함께 들어가요. 사이트에 걸린 원본 작품은 그대로예요.</p>' +
      '<div class="shbtns">' +
        '<button class="btn pri" data-act="share-native" id="shNative" disabled>이미지 공유하기</button>' +
        '<button class="btn ghost" data-act="share-download" id="shDown" disabled>워터마크 이미지 저장</button>' +
        '<button class="btn ghost" data-act="share-link">링크 복사</button>' +
      '</div></div></div>';
  }

  function open(id) {
    var w = Q.work(id); if (!w) return;
    lastFocus = document.activeElement;
    var m = $('#modal'); m.innerHTML = body(w); m.hidden = false; lock(true);
    var my = state = { w: w };
    var nb = $('#shNative'); if (!navigator.share) nb.hidden = true;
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
        if (navigator.share) { nb.disabled = false; if (!canShareFile(my.file)) nb.textContent = '링크로 공유하기'; }
      });
    }).catch(function () {
      if (state !== my) return;
      $('#shPrev').innerHTML = '<span class="muted small">이 이미지에는 워터마크를 넣을 수 없어서 링크만 공유할 수 있어요.</span>';
      if (navigator.share) { nb.disabled = false; nb.textContent = '링크로 공유하기'; }
    });
  }

  function close() { if (state && state.url) URL.revokeObjectURL(state.url); state = null; }

  function native() {
    if (!state) return; var w = state.w, u = Q.user(w.artistId),
      data = { title: w.title + ' — ' + (u ? u.nickname : '') + ' | OTHER SPACE', text: '“' + w.title + '” · ' + (u ? u.nickname : '') + ' — OTHER SPACE에서 감상해 보세요.', url: link(w) };
    if (canShareFile(state.file)) data.files = [state.file];
    navigator.share(data).then(function () { toast(data.files ? '워터마크가 들어간 이미지를 공유했어요.' : '링크를 공유했어요.'); })
      .catch(function (e) { if (e && e.name !== 'AbortError') toast('공유하지 못했어요. 링크 복사를 이용해 주세요.'); });
  }

  function download() {
    if (!state || !state.url) return;
    var a = document.createElement('a'); a.href = state.url; a.download = state.file ? state.file.name : 'OTHER-SPACE.png';
    document.body.appendChild(a); a.click(); a.remove();
    toast('워터마크가 들어간 이미지를 저장했어요.');
  }

  function copy() {
    if (!state) return; var t = link(state.w);
    var done = function () { toast('작품 링크를 복사했어요.'); };
    var legacy = function () { var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); ok ? done() : toast('복사하지 못했어요. 주소창의 링크를 이용해 주세요.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, legacy); else legacy();
  }

  return { open: open, close: close, native: native, download: download, copy: copy, compose: compose, loadImage: loadImage };
})();
