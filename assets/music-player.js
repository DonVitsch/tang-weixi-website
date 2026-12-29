/* 首页嵌入、内页浮动。每个标签页独立保存播放状态。 */
(function () {
  'use strict';

  // 后台 / 编辑页：不碰音乐
  var path = (location.pathname || '').toLowerCase();
  if (/admin\.html$/.test(path) || document.body.classList.contains('admin')) return;

  var list = Array.isArray(window.MUSIC_LIST) ? window.MUSIC_LIST.filter(function (track) {
    return track && typeof track.file === 'string' && track.file.trim();
  }) : [];
  if (!list.length) return;

  var STATE_KEY = 'jazz-player-state-v1';
  // ---- 构建 / 挂载 UI ----
  function playerHTML() {
    return (
      '<div class="jp-art" aria-hidden="true">' +
        '<img class="jp-cover" alt="" width="140" height="140" draggable="false">' +
        '<div class="jp-cover-fallback"></div>' +
        '<div class="jp-art-glow"></div>' +
      '</div>' +
      '<div class="jp-body">' +
        '<div class="jp-meta">' +
          '<button type="button" class="jp-list" aria-haspopup="dialog">' +
            '<span class="jp-title"></span>' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h12"/></svg>' +
          '</button>' +
          '<span class="jp-artist" role="status">经典爵士乐</span>' +
        '</div>' +
        '<div class="jp-scrub" role="slider" aria-label="播放进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0">' +
          '<div class="jp-progress"><div class="jp-filled"></div><div class="jp-knob"></div></div>' +
          '<div class="jp-time-row"><span class="jp-cur">0:00</span><span class="jp-dur">–:–</span></div>' +
        '</div>' +
        '<div class="jp-controls">' +
          '<button class="jp-btn jp-prev" aria-label="上一首" title="上一首">' +
            '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zM9.5 12l8.5 6V6z"/></svg>' +
          '</button>' +
          '<button class="jp-btn jp-play" aria-label="播放/暂停" title="播放爵士乐">' +
            '<svg class="jp-ico-play" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>' +
            '<svg class="jp-ico-pause" viewBox="0 0 24 24" fill="currentColor" style="display:none"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>' +
          '</button>' +
          '<button class="jp-btn jp-next" aria-label="下一首" title="下一首">' +
            '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6zM16 6h2v12h-2z"/></svg>' +
          '</button>' +
          '<button class="jp-btn jp-shuffle" aria-label="随机播放" title="随机 / 顺序" aria-pressed="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="M4 4l5 5"/></svg>' +
          '</button>' +
          '<button class="jp-btn jp-vol" aria-label="静音切换" title="静音 / 恢复">' +
            '<svg class="jp-ico-vol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/></svg>' +
            '<svg class="jp-ico-mute" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>'
    );
  }

  var root = document.getElementById('jazzBar');
  if (!root) {
    // 非首页：浮层迷你播放器
    root = document.createElement('div');
    root.id = 'jazzBar';
    root.className = 'jazz-player jazz-player--float';
    root.hidden = true;
    document.body.appendChild(root);
  }
  root.innerHTML = playerHTML();

  // ---- DOM ----
  var playBtn    = root.querySelector('.jp-play');
  var prevBtn    = root.querySelector('.jp-prev');
  var nextBtn    = root.querySelector('.jp-next');
  var shuffleBtn = root.querySelector('.jp-shuffle');
  var titleEl    = root.querySelector('.jp-title');
  var artistEl   = root.querySelector('.jp-artist');
  var scrubEl    = root.querySelector('.jp-scrub');
  var progressEl = root.querySelector('.jp-progress');
  var filledEl   = root.querySelector('.jp-filled');
  var knobEl     = root.querySelector('.jp-knob');
  var curEl      = root.querySelector('.jp-cur');
  var durEl      = root.querySelector('.jp-dur');
  var coverEl    = root.querySelector('.jp-cover');
  var volBtn     = root.querySelector('.jp-vol');
  var volIco     = root.querySelector('.jp-ico-vol');
  var muteIco    = root.querySelector('.jp-ico-mute');
  var playIco    = root.querySelector('.jp-ico-play');
  var pauseIco   = root.querySelector('.jp-ico-pause');
  var artEl      = root.querySelector('.jp-art');

  // ---- Audio ----
  var audio = document.createElement('audio');
  audio.setAttribute('playsinline', '');
  audio.setAttribute('webkit-playsinline', '');
  audio.style.cssText = 'position:fixed;width:0;height:0;opacity:0;pointer-events:none;left:0;top:0;';
  document.body.appendChild(audio);
  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60);
    var s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  var listBtn = root.querySelector('.jp-list');
  var idx, shouldPlay, shuffleOn, queue, history, lastVol;
  var pendingSeek = null;
  var pointer = null;
  var requestId = 0;
  var blocked = false;
  // 一次连续故障中每首只试一次，避免刚能播放又解码失败时循环换源。
  var failed = new Set();
  var leaving = false;
  var saveTimer;
  var media = navigator.mediaSession;

  function label(el, text) {
    el.title = text;
    el.setAttribute('aria-label', text);
  }

  function tr(zh, en) {
    return document.documentElement.lang.startsWith('en') ? en : zh;
  }

  function syncUI() {
    var track = list[idx];
    var active = !audio.paused && !audio.ended && !audio.error;
    var muted = audio.muted || audio.volume === 0;
    root.classList.toggle('is-playing', active);
    playIco.style.display = active ? 'none' : '';
    pauseIco.style.display = active ? '' : 'none';
    volIco.style.display = muted ? 'none' : '';
    muteIco.style.display = muted ? '' : 'none';
    volBtn.classList.toggle('muted', muted);
    shuffleBtn.classList.toggle('is-active', shuffleOn);
    shuffleBtn.setAttribute('aria-pressed', String(shuffleOn));
    label(shuffleBtn, tr('随机播放', 'Shuffle'));
    label(volBtn, muted ? tr('取消静音', 'Unmute') : tr('静音', 'Mute'));
    label(prevBtn, tr('上一首', 'Previous'));
    label(nextBtn, tr('下一首', 'Next'));
    label(playBtn, audio.error ? tr('重试', 'Retry') : active ? tr('暂停', 'Pause') : tr('播放', 'Play'));
    label(listBtn, tr('播放列表', 'Playlist') + ' · ' + titleEl.textContent);
    artistEl.textContent = audio.error ? tr('无法播放，点击播放重试', 'Unavailable · Press play to retry')
      : blocked ? tr('点击播放继续', 'Press play to continue')
      : active && audio.readyState < 3 ? tr('缓冲中…', 'Buffering…') : track.artist || '';
    artistEl.title = track.artist || '';
    scrubEl.setAttribute('aria-label', tr('播放进度', 'Position'));
    if (media) media.playbackState = active ? 'playing' : 'paused';
  }

  function hasDuration() {
    return Number.isFinite(audio.duration) && audio.duration > 0;
  }

  function showTime(seconds) {
    var pct = hasDuration() ? Math.min(100, seconds / audio.duration * 100) : 0;
    curEl.textContent = fmt(seconds);
    durEl.textContent = hasDuration() ? fmt(audio.duration) : '–:–';
    filledEl.style.width = knobEl.style.left = pct + '%';
    scrubEl.setAttribute('aria-valuenow', String(Math.round(pct)));
    scrubEl.setAttribute('aria-valuetext', curEl.textContent + ' / ' + durEl.textContent);
    scrubEl.setAttribute('aria-disabled', String(!hasDuration()));
  }

  // 用文件名恢复，歌单调整顺序后仍能接上原曲。兼容只存索引的旧记录。
  var files = list.map(function (track) { return track.file; });

  function persist() {
    if (leaving) return;
    try {
      sessionStorage.setItem(STATE_KEY, JSON.stringify({
        idx: idx, file: files[idx], time: pendingSeek ?? audio.currentTime,
        playing: shouldPlay, muted: audio.muted || !audio.volume, volume: lastVol, shuffle: shuffleOn,
        queue: queue.map(function (i) { return files[i]; }),
        history: history.map(function (i) { return files[i]; })
      }));
    } catch (_) { /* 禁用存储时仍可播放 */ }
  }

  function indices(names) {
    if (!Array.isArray(names)) return [];
    return names.map(function (name) { return files.indexOf(name); }).filter(function (i) { return i >= 0; });
  }

  function restore() {
    var s;
    try { s = JSON.parse(sessionStorage.getItem(STATE_KEY)); } catch (_) {}
    s = s || {};
    var i = s.file ? files.indexOf(s.file) : s.idx;
    var valid = Number.isInteger(i) && i >= 0 && i < list.length;
    idx = valid ? i : Math.floor(Math.random() * list.length);
    lastVol = Number.isFinite(s.volume) && s.volume > 0 && s.volume <= 1 ? s.volume : 0.75;
    audio.volume = lastVol;
    audio.muted = s.muted === true || s.volume === 0;
    shuffleOn = s.shuffle !== false;
    shouldPlay = s.playing !== false;
    history = valid ? indices(s.history).slice(-50) : [];
    queue = valid ? indices(s.queue).filter(function (n) { return n !== idx; }) : [];
    failed.clear();
    load(idx, valid && Number.isFinite(s.time) && s.time > 0 ? s.time : 0);
  }

  var base = (window.MUSIC_BASE || 'uploads/music/').replace(/\/?$/, '/');
  function url(file, folder) {
    return /^(https?:|\/)/i.test(file) ? file : base + (folder || '') + file;
  }

  function load(i, seconds) {
    requestId++;
    cancelScrub();
    idx = i;
    blocked = false;
    pendingSeek = seconds || null;
    var track = list[i];
    titleEl.textContent = track.title || track.file;
    artEl.style.setProperty('--cover-tint', track.tint || '#c48a4a');
    coverEl.classList.remove('is-loaded');
    if (track.cover) coverEl.src = url(track.cover, 'covers/');
    else coverEl.removeAttribute('src');
    updatePosition();
    if (media && window.MediaMetadata) {
      media.metadata = new MediaMetadata({
        title: titleEl.textContent, artist: track.artist || '', album: track.album || '',
        artwork: track.cover ? [{src: coverEl.src}] : []
      });
    }
    audio.preload = shouldPlay ? 'auto' : 'metadata';
    audio.src = url(track.file);
    audio.load();
    if (pendingSeek !== null) audio.currentTime = pendingSeek;
    showTime(seconds || 0);
    syncUI();
    syncRows();
    if (shouldPlay) play();
    else persist();
  }

  coverEl.addEventListener('load', function () {
    if (coverEl.naturalWidth) coverEl.classList.add('is-loaded');
  });

  // 每次暂停或换源都作废旧的 play() 回调，避免异步失败覆盖新操作。
  async function play() {
    if (leaving) return;
    shouldPlay = true;
    blocked = false;
    if (audio.error) {
      failed.clear();
      load(idx);
      return;
    }
    var id = ++requestId;
    try {
      var attempt = audio.play();
      syncUI();
      persist();
      await attempt;
    } catch (err) {
      if (id !== requestId || leaving || audio.error) return;
      blocked = err.name === 'NotAllowedError';
      shouldPlay = blocked;
      syncUI();
      persist();
    }
  }

  function pause() {
    requestId++;
    blocked = shouldPlay = false;
    audio.pause();
    syncUI();
    persist();
  }

  function toggle() {
    if (audio.paused || audio.ended || audio.error) play();
    else pause();
  }

  function pickNext() {
    if (!shuffleOn) {
      for (var step = 1; step <= list.length; step++) {
        var n = (idx + step) % list.length;
        if (!failed.has(n)) return n;
      }
    }
    queue = queue.filter(function (i) { return i !== idx && !failed.has(i); });
    if (!queue.length) {
      for (var i = 0; i < list.length; i++) {
        if (i !== idx && !failed.has(i)) queue.push(i);
      }
      for (var j = queue.length - 1; j > 0; j--) {
        var r = Math.floor(Math.random() * (j + 1));
        [queue[j], queue[r]] = [queue[r], queue[j]];
      }
    }
    return queue.shift() ?? idx;
  }

  function select(i) {
    if (idx !== i && !audio.error) {
      history.push(idx);
      if (history.length > 50) history.shift();
    }
    queue = queue.filter(function (n) { return n !== i; });
    failed.clear();
    shouldPlay = true;
    load(i);
  }

  function next() {
    select(pickNext());
  }

  function prev() {
    if ((pendingSeek ?? audio.currentTime) > 3 && !audio.error) {
      seek(0);
      return;
    }
    var i = history.pop() ?? (idx - 1 + list.length) % list.length;
    if (shuffleOn && idx !== i) {
      queue = queue.filter(function (n) { return n !== i; });
      queue.unshift(idx);
    }
    failed.clear();
    shouldPlay = true;
    load(i);
  }

  function seek(seconds) {
    if (!Number.isFinite(seconds)) return;
    seconds = Math.max(0, hasDuration() ? Math.min(seconds, audio.duration) : seconds);
    pendingSeek = hasDuration() ? null : seconds;
    audio.currentTime = seconds;
    showTime(seconds);
    persist();
  }

  // 拖动时只预览，松手才向音频源发起一次定位，避免连续请求远程分片。
  function position(e) {
    var rect = progressEl.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * audio.duration;
  }
  function cancelScrub() {
    pointer = null;
    scrubEl.classList.remove('is-dragging');
  }
  scrubEl.addEventListener('pointerdown', function (e) {
    if (!hasDuration() || !e.isPrimary || e.button !== 0) return;
    scrubEl.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    scrubEl.classList.add('is-dragging');
    showTime(position(e));
  });
  scrubEl.addEventListener('pointermove', function (e) {
    if (pointer === e.pointerId) showTime(position(e));
  });
  scrubEl.addEventListener('pointerup', function (e) {
    if (pointer !== e.pointerId) return;
    cancelScrub();
    seek(position(e));
  });
  function abortScrub(e) {
    if (pointer !== e.pointerId) return;
    cancelScrub();
    showTime(audio.currentTime);
  }
  scrubEl.addEventListener('pointercancel', abortScrub);
  scrubEl.addEventListener('lostpointercapture', abortScrub);
  scrubEl.addEventListener('keydown', function (e) {
    if (!hasDuration()) return;
    var t = audio.currentTime;
    var targets = {ArrowRight:t+5, ArrowUp:t+5, ArrowLeft:t-5, ArrowDown:t-5, Home:0, End:audio.duration};
    if (Number.isFinite(targets[e.key])) {
      e.preventDefault();
      seek(targets[e.key]);
    }
  });

  playBtn.addEventListener('click', toggle);
  artEl.addEventListener('click', toggle);
  nextBtn.addEventListener('click', next);
  prevBtn.addEventListener('click', prev);
  shuffleBtn.addEventListener('click', function () {
    shuffleOn = !shuffleOn;
    queue = [];
    history = [];
    syncUI();
    persist();
  });
  volBtn.addEventListener('click', function () {
    if (!audio.volume) {
      audio.volume = lastVol;
      audio.muted = false;
    } else {
      audio.muted = !audio.muted;
    }
    syncUI();
    persist();
  });

  // 歌单按需构建，保持迷你播放器的尺寸。
  var dialog = document.createElement('dialog');
  dialog.className = 'jp-dialog';
  dialog.setAttribute('aria-labelledby', 'jp-heading');
  dialog.innerHTML = '<header><strong id="jp-heading"></strong><button type="button">×</button></header>' +
    '<label><span></span><input type="range" min="0" max="100"><output></output></label>' +
    '<div class="jp-tracks"></div>';
  document.body.appendChild(dialog);
  var rows = dialog.querySelector('.jp-tracks');
  var volume = dialog.querySelector('input');
  function syncRows() {
    if (!dialog.open) return;
    Array.from(rows.children).forEach(function (row, i) {
      row.setAttribute('aria-current', String(idx === i));
    });
    volume.value = audio.muted ? 0 : Math.round(audio.volume * 100);
    dialog.querySelector('output').textContent = volume.value + '%';
  }
  volume.addEventListener('input', function () {
    var level = volume.valueAsNumber / 100;
    if (level) {
      audio.volume = level;
      lastVol = audio.volume;
    }
    audio.muted = !level;
    syncRows();
    syncUI();
    persist();
  });
  listBtn.addEventListener('click', function () {
    dialog.querySelector('strong').textContent = tr('播放列表', 'Playlist') + ' · ' + list.length;
    dialog.querySelector('span').textContent = tr('音量', 'Volume');
    label(dialog.querySelector('button'), tr('关闭', 'Close'));
    if (!rows.childElementCount) {
      list.forEach(function (track, i) {
        var row = document.createElement('button');
        row.innerHTML = '<span></span><strong></strong><small></small>';
        row.firstChild.textContent = String(i + 1).padStart(2, '0');
        row.children[1].textContent = track.title || track.file;
        row.lastChild.textContent = track.artist || '';
        row.addEventListener('click', function () {
          dialog.close();
          if (idx !== i) select(i);
          else if (audio.paused || audio.error) play();
        });
        rows.appendChild(row);
      });
    }
    dialog.showModal();
    syncRows();
    rows.children[idx].scrollIntoView({block:'center'});
  });
  dialog.querySelector('button').onclick = function () { dialog.close(); };
  dialog.addEventListener('click', function (e) {
    if (e.target !== dialog) return;
    var r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  function metadata() {
    if (!hasDuration()) return;
    if (pendingSeek !== null) seek(pendingSeek >= audio.duration ? 0 : pendingSeek);
    if (pointer === null) showTime(audio.currentTime);
  }
  function updatePosition(state) {
    if (!media || !media.setPositionState) return;
    try { media.setPositionState(state); } catch (_) { /* 系统进度同步失败不影响网页播放 */ }
  }
  function syncPosition() {
    if (hasDuration() && audio.playbackRate > 0) {
      updatePosition({
        duration: audio.duration, position: Math.min(audio.currentTime, audio.duration),
        playbackRate: audio.playbackRate
      });
    }
  }
  ['playing', 'pause', 'seeked', 'durationchange', 'ratechange'].forEach(function (name) {
    audio.addEventListener(name, syncPosition);
  });
  audio.addEventListener('volumechange', function () {
    if (audio.volume > 0) lastVol = audio.volume;
    syncRows();
    syncUI();
    persist();
  });
  audio.addEventListener('loadedmetadata', metadata);
  audio.addEventListener('durationchange', metadata);
  audio.addEventListener('timeupdate', function () {
    if (pointer === null && pendingSeek === null) showTime(audio.currentTime);
    if (!saveTimer && !leaving) {
      saveTimer = setTimeout(function () {
        saveTimer = null;
        persist();
      }, 500);
    }
  });
  ['play','waiting','canplay','playing'].forEach(function (name) {
    audio.addEventListener(name, syncUI);
  });
  audio.addEventListener('playing', function () {
    if (!audio.paused && !leaving) {
      shouldPlay = true;
      blocked = false;
      persist();
    }
  });
  audio.addEventListener('pause', function () {
    if (leaving || !audio.paused || audio.ended || audio.error || blocked) return;
    shouldPlay = false;
    syncUI();
    persist();
  });
  audio.addEventListener('ended', function () {
    if (audio.ended && shouldPlay && !leaving) next();
  });
  audio.addEventListener('error', function () {
    if (!audio.error || leaving) return;
    failed.add(idx);
    if (shouldPlay && failed.size < list.length) {
      load(pickNext());
    } else {
      pause();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.code !== 'Space' || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey ||
        e.target.isContentEditable || e.target.closest('button,input,textarea,select,a,summary,dialog,[role="button"]')) return;
    e.preventDefault();
    if (!e.repeat) toggle();
  });
  // 仅在浏览器拒绝自动播放后等待可信手势，手动暂停不会被页面点击覆盖。
  document.addEventListener('click', function (e) {
    if (blocked && e.isTrusted && !root.contains(e.target) && !dialog.contains(e.target)) play();
  }, true);

  if (media) {
    var actions = {
      play: play, pause: pause, previoustrack: prev, nexttrack: next,
      seekto: function (e) { seek(e.seekTime); },
      seekbackward: function (e) { seek(audio.currentTime - (e.seekOffset || 10)); },
      seekforward: function (e) { seek(audio.currentTime + (e.seekOffset || 10)); }
    };
    Object.keys(actions).forEach(function (action) {
      try { media.setActionHandler(action, actions[action]); } catch (_) { /* 部分浏览器不支持快进等操作 */ }
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) persist();
  });
  window.addEventListener('pagehide', function () {
    persist();
    leaving = true;
    requestId++;
    clearTimeout(saveTimer);
    saveTimer = null;
    audio.pause();
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) {
      leaving = false;
      restore();
    }
  });
  new MutationObserver(syncUI).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  restore();
  root.hidden = false;
  requestAnimationFrame(function () { root.classList.add('is-ready'); });
})();
