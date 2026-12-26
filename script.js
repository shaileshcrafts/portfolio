(() => {
  'use strict';
  const { profile, groups, videos, resources, tools } = window.PORTFOLIO;
  const $ = (id) => document.getElementById(id);
  const desktop = $('desktop');
  const phone = matchMedia('(max-width: 959px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const canEmbed = location.protocol !== 'file:';   // YouTube refuses to embed in a page opened from disk

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const watch = (v) => (v.vertical ? `https://www.youtube.com/shorts/${v.id}` : `https://youtu.be/${v.id}`);
  const small = (v, n = 2) => `https://i.ytimg.com/vi/${v.id}/mq${n}.jpg`;
  const large = (v, n = 2) => `https://i.ytimg.com/vi/${v.id}/${v.vertical ? 'oar' : 'maxres'}${n}.jpg`;
  const frameAt = (fraction) => (fraction < .375 ? 1 : fraction < .625 ? 2 : 3);   // YouTube keeps stills at 25, 50 and 75 %
  const inGroup = (id) => videos.filter((v) => v.group === id || v.also === id);
  const groupName = (id) => groups.find((g) => g.id === id)?.name || '';

  let toastTimer;
  function toast(text) {
    $('toast').textContent = text; $('toast').classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2000);
  }

  /* ---------- window manager ---------- */
  const viewer = $('viewer');
  const open = new Map();   // key -> { el, title, chip, onClose }
  let layer = 20;

  function focus(el) {
    document.querySelectorAll('.window.is-active').forEach((w) => w.classList.remove('is-active'));
    el.classList.add('is-active'); el.style.zIndex = ++layer;
  }
  function focusTop() {
    const top = [...document.querySelectorAll('.window:not(.is-min):not([hidden])')].sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
    if (top) focus(top);
  }
  const syncSheet = () => document.body.classList.toggle('sheet-open', phone.matches && open.size > 0);

  function restore(win) {
    win.chip?.remove(); win.chip = null;
    win.el.classList.remove('is-min'); focus(win.el);
  }
  function closeWin(key) {
    const win = open.get(key); if (!win) return;
    win.chip?.remove(); win.el.remove(); open.delete(key);
    win.onClose?.(); syncSheet(); focusTop();
    if (win.opener?.isConnected) win.opener.focus({ preventScroll: true });
  }
  function minimize(win) {
    win.el.classList.add('is-min');
    win.chip = document.createElement('button');
    win.chip.type = 'button'; win.chip.textContent = win.title();
    win.chip.onclick = () => restore(win);
    $('tray').append(win.chip); focusTop();
  }

  const lights = `<div class="lights"><button class="light red" type="button" data-act="close" aria-label="Close"></button><button class="light yellow" type="button" data-act="min" aria-label="Minimize"></button><button class="light green" type="button" data-act="max" aria-label="Zoom"></button></div>`;

  /** Opens a window, or brings it forward if that key is already open. */
  function openWin(key, { className, title, tools: extra = '', body, onClose, place }) {
    const have = open.get(key);
    if (have) { restore(have); return { win: have, isNew: false }; }
    const el = document.createElement('section');
    el.className = `window opening ${className}`;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title); el.tabIndex = -1;
    el.innerHTML = `<header class="titlebar" data-drag>${lights}<h2 class="window-title">${esc(title)}</h2>${extra}</header>${body}`;
    desktop.append(el);
    const win = { el, onClose, chip: null, opener: document.activeElement, title: () => el.querySelector('.window-title').textContent };
    open.set(key, win);
    if (!phone.matches) {
      const step = ((open.size - 1) % 6) * 26, W = desktop.clientWidth, H = desktop.clientHeight;
      const x = place === 'right' ? W - el.offsetWidth - 150 - step : (W - el.offsetWidth) / 2 + step;
      el.style.left = `${clamp(x, 8, Math.max(8, W - el.offsetWidth - 8))}px`;
      el.style.top = `${clamp((H - el.offsetHeight) / 2 + step, 8, Math.max(8, H - el.offsetHeight - 8))}px`;
    }
    el.addEventListener('animationend', () => el.classList.remove('opening'), { once: true });
    el.addEventListener('pointerdown', () => focus(el), true);
    el.querySelector('[data-act="close"]').onclick = () => closeWin(key);
    el.querySelector('[data-act="min"]').onclick = () => minimize(win);
    el.querySelector('[data-act="max"]').onclick = () => el.classList.toggle('is-max');
    drag(el); focus(el); el.focus({ preventScroll: true }); syncSheet();
    return { win, isNew: true };
  }

  function drag(el) {
    el.querySelectorAll('[data-drag]').forEach((bar) => {
      let from = null;
      bar.addEventListener('pointerdown', (e) => {
        if (phone.matches || e.button || e.target.closest('button, a, input') || el.classList.contains('is-max')) return;
        const r = el.getBoundingClientRect(), d = desktop.getBoundingClientRect();
        from = { x: e.clientX, y: e.clientY, left: r.left - d.left, top: r.top - d.top };
        bar.setPointerCapture(e.pointerId);
      });
      bar.addEventListener('pointermove', (e) => {
        if (!from) return;
        el.classList.add('free');
        el.style.left = `${clamp(from.left + e.clientX - from.x, 80 - el.offsetWidth, desktop.clientWidth - 80)}px`;
        el.style.top = `${clamp(from.top + e.clientY - from.y, 0, desktop.clientHeight - 40)}px`;
      });
      const stop = () => { from = null; };
      bar.addEventListener('pointerup', stop); bar.addEventListener('pointercancel', stop);
      bar.addEventListener('dblclick', (e) => { if (!phone.matches && !e.target.closest('button, a')) el.classList.toggle('is-max'); });
    });
  }

  /* ---------- the reel: Camera window + timeline ---------- */
  const still = $('still'), track = $('tlTrack'), head = $('tlHead'), scroller = $('tlScroll'), inner = $('tlInner');
  const lineup = groups.filter((g) => g.onTimeline !== false).flatMap((g) => videos.filter((v) => v.group === g.id));
  const reel = { index: 0, time: 0, playing: false, muted: true, ready: false, scrubbing: false };
  let player = null, loadedId = null, coverTimer, clips = [], browsingUntil = 0;

  function buildTimeline() {
    track.innerHTML = groups.filter((g) => g.onTimeline !== false).map((g) => `
      <div class="tl-group"><button class="tl-label" type="button" data-folder="${g.id}">${esc(g.name)}</button>
      <div class="tl-clips">${lineup.map((v, i) => (v.group === g.id ? `<button class="tl-clip" type="button" data-i="${i}" style="--i:${i}" aria-label="${esc(v.title)}, ${clock(v.seconds)}"></button>` : '')).join('')}</div></div>`).join('');
    clips = [...track.querySelectorAll('.tl-clip')].sort((a, b) => a.dataset.i - b.dataset.i);
    track.querySelectorAll('[data-folder]').forEach((b) => { b.onclick = () => openFinder(b.dataset.folder); });
    clips.forEach((c, i) => {   // the pointer is handled by the scrubber; this is for the keyboard
      c.addEventListener('click', (e) => { if (e.detail === 0) cue(i, 0, true); });
    });
  }

  function layoutTimeline() {
    const total = lineup.reduce((s, v) => s + v.seconds, 0), groupCount = track.children.length;
    const gaps = (groupCount - 1) * 10 + (lineup.length - groupCount) * 2;
    // Widths follow the real durations, except that very short clips stay wide enough to hit.
    const least = phone.matches ? 44 : 26, room = scroller.clientWidth - 32 - gaps;
    let perSecond = phone.matches ? 7 : room / total;
    if (!phone.matches) for (let n = 0; n < 4; n++) {
      const short = lineup.filter((v) => v.seconds * perSecond < least);
      perSecond = (room - short.length * least) / (total - short.reduce((s, v) => s + v.seconds, 0));
    }
    const widthOf = (v) => Math.max(least, v.seconds * perSecond);
    lineup.forEach((v, i) => {
      const width = widthOf(v), tile = v.vertical ? 35 : 110, count = Math.max(1, Math.ceil(width / tile));
      clips[i].style.width = `${width}px`;
      clips[i].innerHTML = Array.from({ length: count }, (_, n) => `<i style="width:${tile}px;background-image:url(${small(v, frameAt((n + .5) / count))})"></i>`).join('');
    });
    let elapsed = 0;
    $('tlRuler').innerHTML = lineup.map((v, i) => {
      const x = clips[i].getBoundingClientRect().left - inner.getBoundingClientRect().left, at = elapsed; elapsed += v.seconds;
      return widthOf(v) < 38 && i ? '' : `<span style="left:${x}px">${clock(at)}</span>`;
    }).join('');
    paintHead(true);
  }

  function paintHead(jump) {
    const clip = clips[reel.index]; if (!clip) return;
    const x = clip.getBoundingClientRect().left - inner.getBoundingClientRect().left + clip.offsetWidth * clamp(reel.time / lineup[reel.index].seconds, 0, 1);
    head.style.transform = `translateX(${x}px)`;
    if (phone.matches && (jump || performance.now() > browsingUntil)) {
      const view = scroller.scrollLeft, w = scroller.clientWidth;
      if (x < view + 20 || x > view + w * .8) scroller.scrollTo({ left: x - w * .3, behavior: calm.matches ? 'auto' : 'smooth' });
    }
    $('timecode').textContent = `${clock(reel.time)} / ${clock(lineup[reel.index].seconds)}`;
  }

  function show(i) {
    const v = lineup[i];
    reel.index = i;
    viewer.dataset.shape = v.vertical ? 'tall' : 'wide';
    $('viewerTitle').textContent = v.title;
    clips.forEach((c, n) => { c.classList.toggle('on', n === i); if (n === i) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
    $('stageLink').href = watch(v);
  }
  function cover(on, frame) {
    clearTimeout(coverTimer);
    if (frame && still.src !== frame) still.src = frame;
    still.classList.toggle('off', !on);
  }
  still.onerror = () => { const v = lineup[reel.index], next = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`; if (still.src !== next) still.src = next; };

  /** Put a moment of the reel on screen, and play it unless told not to. */
  function cue(i, time, play) {
    const v = lineup[i], same = loadedId === v.id;
    show(i); reel.time = clamp(time, 0, v.seconds - .3); paintHead(true);
    if (!same) cover(true, large(v, frameAt(reel.time / v.seconds)));
    if (!reel.ready) { reel.wantPlay = play; return; }
    if (same) { player.seekTo(reel.time, true); play ? player.playVideo() : player.pauseVideo(); }
    else { loadedId = v.id; player[play ? 'loadVideoById' : 'cueVideoById']({ videoId: v.id, startSeconds: reel.time }); }
  }
  const step = (by) => cue((reel.index + by + lineup.length) % lineup.length, 0, true);
  const showViewer = () => { viewer.hidden = false; $('cameraIcon').hidden = true; focus(viewer); };

  function toggle() {
    if (!reel.ready) { if (!canEmbed || reel.failed) window.open(watch(lineup[reel.index]), '_blank', 'noopener'); return; }
    if ([1, 3].includes(player.getPlayerState())) player.pauseVideo(); else if (loadedId) player.playVideo();   // 1 playing, 3 buffering else cue(reel.index, reel.time, true);
  }
  function setPlaying(on) {
    reel.playing = on; viewer.classList.toggle('playing', on);
    $('playBtn').setAttribute('aria-label', on ? 'Pause' : 'Play');
    if (on) requestAnimationFrame(tick);
  }
  function setMuted(on) {
    reel.muted = on; $('soundBtn').setAttribute('aria-pressed', String(!on));
    $('soundBtn').setAttribute('aria-label', on ? 'Turn sound on' : 'Turn sound off');
    $('soundLabel').textContent = on ? 'Sound off' : 'Sound on';
  }
  function tick() {
    if (!reel.playing) return;
    if (!reel.scrubbing && loadedId === lineup[reel.index].id) { reel.time = player.getCurrentTime?.() || reel.time; paintHead(); }
    requestAnimationFrame(tick);
  }

  // Muted autoplay makes YouTube switch captions on by itself; they would sit on top of the work.
  function noCaptions() { try { player.setOption('captions', 'track', {}); player.unloadModule('captions'); } catch { /* none on this one */ } }

  function noPlayer() { reel.failed = true; $('stageLink').hidden = false; }
  function startPlayer() {
    if (!canEmbed) return noPlayer();
    const tag = document.createElement('script'), giveUp = setTimeout(noPlayer, 12000);
    tag.src = 'https://www.youtube.com/iframe_api'; tag.onerror = () => { clearTimeout(giveUp); noPlayer(); };
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('player', {
        host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
        playerVars: { controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, mute: 1, origin: location.origin },
        events: {
          onReady() {
            clearTimeout(giveUp); reel.failed = false; $('stageLink').hidden = true; reel.ready = true; player.mute();
            const frame = player.getIframe(); frame.title = 'Portfolio video'; frame.tabIndex = -1;
            cue(reel.index, reel.time, reel.wantPlay ?? !calm.matches);
          },
          onApiChange: noCaptions,
          onStateChange({ data }) {
            if (data === 1) { setPlaying(true); noCaptions(); setTimeout(noCaptions, 400); coverTimer = setTimeout(() => { if (!reel.scrubbing) cover(false); }, 500); }
            if (data === 2 || data === 5) setPlaying(false);
            if (data === 0) { setPlaying(false); if (!reel.scrubbing) step(1); }
          },
          onError() { setPlaying(false); cover(true); $('stageLink').hidden = false; }
        }
      });
    };
    document.head.append(tag);
  }

  // Scrubbing: press or drag anywhere on the strip.
  function momentAt(clientX) {
    let best = 0, gap = Infinity;
    clips.forEach((c, i) => {
      const r = c.getBoundingClientRect(), d = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
      if (d < gap) { gap = d; best = i; }
    });
    const r = clips[best].getBoundingClientRect();
    return { i: best, time: clamp((clientX - r.left) / r.width, 0, 1) * lineup[best].seconds };
  }
  let press = null, lastSeek = 0;
  function scrubTo(clientX) {
    const { i, time } = momentAt(clientX), v = lineup[i];
    if (i !== reel.index) show(i);
    reel.time = Math.min(time, v.seconds - .3); paintHead();
    if (reel.ready && loadedId === v.id) {
      if (performance.now() - lastSeek > 120) { lastSeek = performance.now(); player.seekTo(reel.time, false); }
      cover(false);
    } else cover(true, large(v, frameAt(time / v.seconds)));
  }
  inner.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('.tl-label')) return;
    press = { x: e.clientX, touch: e.pointerType === 'touch' };
    browsingUntil = performance.now() + 8000;   // let the visitor scroll the strip in peace
    if (press.touch) return;            // on a touch screen a drag scrolls the strip and a tap jumps
    inner.setPointerCapture(e.pointerId); reel.scrubbing = true; showViewer();
    scrubTo(e.clientX);   // keep playing: a pause makes YouTube bring its title bar up
  });
  inner.addEventListener('pointermove', (e) => { if (press && !press.touch) scrubTo(e.clientX); tip(e); });
  inner.addEventListener('pointerup', (e) => {
    if (!press) return;
    const { i, time } = momentAt(e.clientX); reel.scrubbing = false; press = null;
    cue(i, time, true);
  });
  inner.addEventListener('pointercancel', () => { press = null; reel.scrubbing = false; });
  function tip(e) {
    const t = $('tlTip');
    if (e.pointerType === 'touch' || e.target.closest?.('.tl-label')) { t.hidden = true; return; }
    const v = lineup[momentAt(e.clientX).i]; t.hidden = false;
    t.innerHTML = `${esc(v.title)}<b>${clock(v.seconds)}</b>`;
    t.style.left = `${clamp(e.clientX - t.offsetWidth / 2, 8, innerWidth - t.offsetWidth - 8)}px`;
  }
  inner.addEventListener('pointerleave', () => { $('tlTip').hidden = true; });

  $('stageHit').onclick = $('playBtn').onclick = toggle;
  $('prevBtn').onclick = () => step(-1);
  $('nextBtn').onclick = () => step(1);
  $('soundBtn').onclick = () => {
    if (!reel.ready) return;
    setMuted(!reel.muted); reel.muted ? player.mute() : (player.unMute(), player.setVolume(100));
    if (!reel.muted && !reel.playing) toggle();
  };
  const looks = ['Original', 'Soft', 'Warm', 'Mono'];
  $('looks').innerHTML = looks.map((l, i) => `<button type="button" role="menuitemradio" aria-checked="${!i}">${l}</button>`).join('');
  const showLooks = (on) => { $('looks').hidden = !on; $('looksBtn').setAttribute('aria-expanded', String(on)); };
  $('looksBtn').onclick = () => showLooks($('looks').hidden);
  $('looks').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $('stage').dataset.look = b.textContent;
    [...$('looks').children].forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    showLooks(false); $('looksBtn').focus();
  };
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#looks, #looksBtn')) showLooks(false); });

  const hideViewer = () => { if (reel.playing) player.pauseVideo(); viewer.hidden = true; viewer.classList.remove('is-max'); $('cameraIcon').hidden = false; focusTop(); };
  viewer.querySelector('[data-act="close"]').onclick = hideViewer;
  viewer.querySelector('[data-act="min"]').onclick = hideViewer;
  viewer.querySelector('[data-act="max"]').onclick = () => viewer.classList.toggle('is-max');
  viewer.addEventListener('pointerdown', () => focus(viewer), true);
  drag(viewer);

  /* ---------- floating players: open as many as you like ---------- */
  function openVideo(v) {
    const key = `video:${v.id}`;
    if (reel.playing) player.pauseVideo();
    const src = `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1&origin=${encodeURIComponent(location.origin)}`;
    openWin(key, {
      className: `media${v.vertical ? ' tall' : ''}`, title: v.title, place: 'right',
      tools: `<a href="${watch(v)}" target="_blank" rel="noopener noreferrer">YouTube</a>`,
      body: `<div class="frame">${canEmbed
        ? `<iframe src="${src}" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`
        : `<a class="fallback" href="${watch(v)}" target="_blank" rel="noopener noreferrer" style="background-image:url(${large(v)})">Watch on YouTube</a>`}</div>`
    });
  }

  /* ---------- Finder ---------- */
  const folder = '<img src="assets/folder.svg" alt="">';
  const places = () => [
    { id: 'all', name: 'All videos', count: videos.length },
    ...groups.map((g) => ({ id: g.id, name: g.name, count: inGroup(g.id).length })),
    { id: 'resources', name: 'Resources', count: resources.length },
    { id: 'tools', name: 'Tools', count: tools.length }
  ];
  const videoFile = (v) => `<button class="file" type="button" data-video="${v.id}">
      <span class="thumb"><span class="${v.vertical ? 'tall' : 'wide'}" style="background-image:url(${small(v)})"></span></span>
      <strong>${esc(v.title)}</strong><small>${clock(v.seconds)}</small></button>`;
  const contents = (id) => {
    if (id === 'resources') return resources.map((r) => `<a class="file" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer"><span class="thumb">${folder}</span><strong>${esc(r.name)}</strong><small>${esc(r.detail)}</small></a>`);
    if (id === 'tools') return tools.map((t) => `<div class="file"><span class="thumb"><img src="${esc(t.icon)}" alt=""></span><strong>${esc(t.name)}</strong><small>${esc(t.detail)}</small></div>`);
    return (id === 'all' ? lineup : inGroup(id)).map(videoFile);
  };

  let finderCount = 0;
  function openFinder(start = 'all') {
    for (const [key, win] of open) if (win.place === start) { restore(win); return key; }
    const key = `finder:${++finderCount}`;
    const side = places().map((p) => `${p.id === 'all' ? '<h3>Projects</h3>' : p.id === 'resources' ? '<h3>More</h3>' : ''}<button type="button" data-place="${p.id}">${p.id === 'tools' ? '<img src="assets/icons/ssd.png" alt="">' : folder}<span>${esc(p.name)}</span><small>${p.count}</small></button>`).join('');
    const { win } = openWin(key, {
      className: 'finder', title: '',
      tools: `<div class="finder-tools"><button type="button" data-view="grid" aria-label="Icons" aria-pressed="true"><svg viewBox="0 0 20 20"><path d="M3.500 3.500h5v5h-5zM11.500 3.500h5v5h-5zM3.500 11.500h5v5h-5zM11.500 11.500h5v5h-5z"/></svg></button><button type="button" data-view="list" aria-label="List" aria-pressed="false"><svg viewBox="0 0 20 20"><path d="M4 5.500h12M4 10h12M4 14.500h12"/></svg></button><button type="button" data-find aria-label="Search"><svg viewBox="0 0 20 20"><circle cx="8.600" cy="8.600" r="5.400"/><path d="M12.700 12.700 17 17"/></svg></button></div>`,
      body: `<div class="finder-body"><nav class="side" aria-label="Folders">${side}</nav><div class="files"><div class="grid"></div></div></div>`
    });
    const el = win.el, files = el.querySelector('.files');
    const go = (id) => {
      win.place = id;
      const p = places().find((x) => x.id === id);
      el.querySelector('.window-title').textContent = p.name; el.setAttribute('aria-label', p.name);
      el.querySelectorAll('[data-place]').forEach((b) => { if (b.dataset.place === id) { b.setAttribute('aria-current', 'true'); b.scrollIntoView({ block: 'nearest', inline: 'center' }); } else b.removeAttribute('aria-current'); });
      files.scrollTop = 0; files.firstElementChild.innerHTML = contents(id).join('');
      files.querySelectorAll('[data-video]').forEach((b) => {
        const v = videos.find((x) => x.id === b.dataset.video), pic = b.querySelector('.thumb span'); let timer, n = 2;
        b.onclick = () => openVideo(v);
        b.onpointerenter = (e) => { if (e.pointerType !== 'touch' && !calm.matches) timer = setInterval(() => { n = (n % 3) + 1; pic.style.backgroundImage = `url(${small(v, n)})`; }, 420); };
        b.onpointerleave = () => { clearInterval(timer); n = 2; pic.style.backgroundImage = `url(${small(v)})`; };
      });
    };
    el.querySelectorAll('[data-place]').forEach((b) => { b.onclick = () => go(b.dataset.place); });
    el.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => {
      files.classList.toggle('list', b.dataset.view === 'list');
      el.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }; });
    el.querySelector('[data-find]').onclick = openSearch;
    go(start); return key;
  }

  /* ---------- Notes ---------- */
  const notes = [
    { id: 'about-me', title: 'About me', preview: profile.role, render: aboutPage },
    { id: 'skills', title: 'Skills & tools', preview: 'The software behind the work', render: () => `<h1>Skills &amp; tools</h1><p>The software behind the work.</p><ul class="note-tools">${tools.map((t) => `<li><img src="${esc(t.icon)}" alt=""><span><strong>${esc(t.name)}</strong><small>${esc(t.detail)}</small></span></li>`).join('')}</ul>` },
    { id: 'hello', title: 'Say hello', preview: 'Email and Instagram', render: () => `<h1>Say hello</h1><p>Available for motion design and video editing, especially SaaS explainers, short-form and long-form content.</p><p><button class="link" type="button" data-open="contact">Write me an email</button> or find me on Instagram at <a class="link" href="https://instagram.com/${esc(profile.instagram)}" target="_blank" rel="noopener noreferrer">@${esc(profile.instagram)}</a>.</p><img class="notes-pic" src="assets/about/shailesh-crafts-banner.jpg" width="1400" height="467" alt="Shailesh Crafts Content banner">` }
  ];
  function openNotes(id = 'about-me') {
    const { win, isNew } = openWin('notes', {
      className: 'notes', title: 'Notes',
      body: `<div class="notes-body"><nav class="notes-list" aria-label="Notes">${notes.map((n) => `<button class="note-row" type="button" data-note="${n.id}"><strong>${esc(n.title)}</strong><span>${esc(n.preview)}</span></button>`).join('')}</nav><article class="notes-document"></article></div>`
    });
    const doc = win.el.querySelector('.notes-document');
    const go = (key) => {
      const note = notes.find((n) => n.id === key);
      win.el.querySelectorAll('[data-note]').forEach((b) => { if (b.dataset.note === key) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      doc.innerHTML = note.render(); doc.classList.toggle('is-about-document', key === 'about-me'); doc.scrollTop = 0;
      if (key === 'about-me') kineticType(doc);
      doc.querySelector('[data-top]')?.addEventListener('click', () => doc.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }));
    };
    if (isNew) win.el.querySelectorAll('[data-note]').forEach((b) => { b.onclick = () => go(b.dataset.note); });
    if (isNew || id !== 'about-me') go(id);
  }

  function aboutPage() {
    return `<div class="about-page">
      <header class="about-masthead"><span class="about-wordmark">SJ <i>/ ABOUT</i></span><span class="about-masthead-note">A PERSONAL INDEX<br>OF WHAT MOVES ME</span><button class="about-top-link" type="button" data-open="work">SEE THE WORK</button></header>
      <section class="about-hero"><div class="about-vertical-label">AUGUST</div><div class="about-number about-hero-number" aria-label="08">08</div>
        <div class="about-intro"><p class="about-eyebrow">A LITTLE ABOUT ME</p><h1>Shailesh<br>Jaiswal<span>.</span></h1><p class="about-role">MOTION DESIGNER &amp; EDITOR</p>
          <div class="about-intro-copy"><p>I work with ideas and turn them into things people can understand, feel and remember.</p><p>From SaaS infographics and short-form reels to long-form edits, my work sits where visual thinking meets clear communication.</p></div>
          <span class="about-caption">BASED AROUND IDEAS, DETAIL &amp; MOVEMENT</span></div></section>
      <section class="about-middle"><div class="about-middle-copy"><p class="about-eyebrow">THE WAY I SEE IT</p><h2>Good work<br>communicates<br>before it decorates.</h2>
          <p class="about-body-copy">I like finding the clearest way to explain an idea. That means asking the right questions, keeping the structure intentional and making each visual choice do a job.</p>
          <p class="about-body-copy">Efficiency matters, but not at the cost of thought. The aim is simple: creative work with a clear point.</p></div>
        <div class="about-date-block"><span class="about-date-kicker">A MARKER IN THE TIMELINE</span><div class="about-number about-date-number" aria-label="24">24</div><div class="about-date-footer"><span>AUG</span><span>2024</span></div></div></section>
      <section class="about-bottom-grid"><div class="about-interests"><div class="about-vertical-label about-vertical-bottom">AFTER HOURS</div><div class="about-number about-interest-number" aria-label="03">03</div>
          <div class="about-interest-content"><p class="about-eyebrow">OUTSIDE THE TIMELINE</p><h2>Curiosity<br>has side quests.</h2><ul class="about-interest-list"><li><span>01</span> Chess</li><li><span>02</span> Editing</li><li><span>03</span> Coding</li></ul></div></div>
        <div class="about-work-link"><p class="about-eyebrow">THE WORK, NOT JUST THE WORDS</p><h2>See what<br>I've been making.</h2><p class="about-body-copy">A collection of projects, experiments and visual problem-solving.</p><button class="about-portfolio-link" type="button" data-open="work">OPEN THE PROJECTS FOLDER</button></div></section>
      <footer class="about-footer"><span>SHAILESH JAISWAL</span><span>MADE WITH INTENTION · STILL IN PROGRESS</span><button type="button" data-top>BACK TO TOP</button></footer></div>`;
  }

  // The big type on the About page sways slightly and leans away from the pointer.
  function kineticType(root) {
    if (calm.matches) return;
    let n = 0;
    root.querySelectorAll('.about-number, .about-page h1, .about-page h2').forEach((target) => {
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT), texts = [];
      while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) texts.push(walker.currentNode);
      texts.forEach((text) => {
        const out = document.createDocumentFragment();
        text.nodeValue.match(/\s+|\S+/g).forEach((piece) => {
          if (!piece.trim()) { out.append(piece); return; }
          const word = document.createElement('span'); word.className = 'about-kinetic-word';
          [...piece].forEach((ch) => {
            const time = 5.2 + (n % 6) * .28;
            word.insertAdjacentHTML('beforeend', `<span class="about-kinetic-glyph" style="--about-sway-duration:${time}s;--about-sway-delay:${-(n++ * .19) % time}s"><span class="about-kinetic-offset">${esc(ch)}</span></span>`);
          });
          out.append(word);
        });
        text.replaceWith(out);
      });
      const glyphs = [...target.querySelectorAll('.about-kinetic-offset')];
      target.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        glyphs.map((g) => g.getBoundingClientRect()).forEach((r, i) => {
          const dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY, d = Math.hypot(dx, dy) || 1;
          const push = d < 118 ? 5.5 * (1 - d / 118) ** 1.7 : 0;
          glyphs[i].style.setProperty('--about-repel-x', `${(dx / d) * push}px`); glyphs[i].style.setProperty('--about-repel-y', `${(dy / d) * push}px`);
        });
      }, { passive: true });
      target.addEventListener('pointerleave', () => glyphs.forEach((g) => { g.style.setProperty('--about-repel-x', '0px'); g.style.setProperty('--about-repel-y', '0px'); }));
    });
  }

  /* ---------- Contact ---------- */
  function openContact() {
    const { win, isNew } = openWin('contact', {
      className: 'contact', title: 'New message',
      body: `<form class="mail">
        <div class="mail-row"><span>To</span><span class="mail-address">${esc(profile.email)}</span><button class="mini" type="button" data-copy>Copy</button></div>
        <div class="mail-row"><label for="mailSubject">Subject</label><input id="mailSubject" autocomplete="off"></div>
        <div class="chips" aria-label="Suggested subjects">${['SaaS video', 'Short-form edits', 'Explainer', 'Something else'].map((s) => `<button type="button">${s}</button>`).join('')}</div>
        <textarea id="mailBody" aria-label="Message" placeholder="What are you making, and when do you need it?"></textarea>
        <div class="mail-foot"><button class="btn btn-solid" type="submit">Open in my email app</button><a class="link" href="https://instagram.com/${esc(profile.instagram)}" target="_blank" rel="noopener noreferrer">Instagram</a><a class="link" href="${esc(profile.youtube)}" target="_blank" rel="noopener noreferrer">YouTube</a></div>
      </form>`
    });
    if (!isNew) return;
    const subject = win.el.querySelector('#mailSubject'), body = win.el.querySelector('#mailBody');
    win.el.querySelectorAll('.chips button').forEach((b) => { b.onclick = () => { subject.value = b.textContent === 'Something else' ? '' : b.textContent; (subject.value ? body : subject).focus(); }; });
    win.el.querySelector('[data-copy]').onclick = () => navigator.clipboard?.writeText(profile.email).then(() => toast('Email address copied'), () => toast(profile.email));
    win.el.querySelector('form').onsubmit = (e) => { e.preventDefault(); location.href = `mailto:${profile.email}?subject=${encodeURIComponent(subject.value || 'Project')}&body=${encodeURIComponent(body.value)}`; };
  }

  /* ---------- search ---------- */
  let hits = [], selected = 0, searchFrom = null;
  const index = [
    ...videos.map((v) => ({ name: v.title, detail: `${groupName(v.group)}, ${clock(v.seconds)}`, img: small(v), words: `${groupName(v.group)} ${groupName(v.also)} ${groups.filter((g) => g.id === v.group || g.id === v.also).map((g) => g.keywords).join(' ')} video`, run: () => openVideo(v) })),
    ...groups.map((g) => ({ name: g.name, detail: 'Folder', img: 'assets/folder.svg', words: `${g.keywords} projects folder`, run: () => openFinder(g.id) })),
    ...resources.map((r) => ({ name: r.name, detail: r.detail, img: 'assets/folder.svg', words: 'resources download free drive', run: () => window.open(r.url, '_blank', 'noopener') })),
    ...tools.map((t) => ({ name: t.name, detail: t.detail, img: t.icon, words: 'tools software app', run: () => openFinder('tools') })),
    ...notes.map((n) => ({ name: n.title, detail: 'Note', img: 'assets/notes-icon.svg', words: `${n.preview} notes`, run: () => openNotes(n.id) })),
    { name: 'Contact', detail: 'Write an email', img: 'assets/mail-icon.svg', words: 'email hire message instagram hello', run: openContact }
  ];
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function renderSearch() {
    const terms = plain($('spotInput').value).split(/\s+/).filter(Boolean);
    hits = terms.length ? index.filter((x) => { const t = plain(`${x.name} ${x.detail} ${x.words}`); return terms.every((q) => t.includes(q)); })
      .sort((a, b) => plain(b.name).includes(terms[0]) - plain(a.name).includes(terms[0])) : [];
    selected = 0;
    $('spotList').innerHTML = hits.length ? hits.map((x, i) => `<button type="button" tabindex="-1" data-hit="${i}"><img${x.img.startsWith('assets') ? ' class="app"' : ''} src="${esc(x.img)}" alt=""><strong>${esc(x.name)}</strong><small>${esc(x.detail)}</small></button>`).join('') : terms.length ? '<p>Nothing matches. Try SaaS, shorts, plugins or After Effects.</p>' : '';
    $('spotList').querySelectorAll('[data-hit]').forEach((b) => { b.onclick = () => pick(+b.dataset.hit); b.onpointermove = () => mark(+b.dataset.hit); });
    mark(0);
  }
  function mark(i) { selected = i; $('spotList').querySelectorAll('[data-hit]').forEach((b, n) => { b.classList.toggle('sel', n === i); if (n === i) b.scrollIntoView({ block: 'nearest' }); }); }
  function pick(i) { const hit = hits[i]; if (hit) { closeSearch(); hit.run(); } }
  function openSearch() { searchFrom = document.activeElement; $('spotlight').hidden = false; $('spotInput').value = ''; renderSearch(); $('spotInput').focus(); }
  function closeSearch() { $('spotlight').hidden = true; searchFrom?.focus?.({ preventScroll: true }); }
  $('spotInput').addEventListener('input', renderSearch);
  $('spotlight').addEventListener('pointerdown', (e) => { if (e.target.id === 'spotlight') closeSearch(); });
  $('spotInput').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) mark((selected + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length); }
    if (e.key === 'Enter') pick(selected);
    if (e.key === 'Tab') e.preventDefault();
  });

  /* ---------- launchers, desktop icons, keyboard ---------- */
  const launch = { work: () => openFinder('all'), resources: () => openFinder('resources'), tools: () => openFinder('tools'), notes: () => openNotes(), contact: openContact, search: openSearch, camera: () => { showViewer(); if (reel.ready) player.playVideo(); } };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && !b.dataset.moved) launch[b.dataset.open]?.();
  });

  const iconStore = 'portfolio-icons-v2', iconEls = [...document.querySelectorAll('.icon-item')];
  function placeIcons() {
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(iconStore)) || {}; } catch { /* private mode */ }
    iconEls.forEach((el) => {
      const p = saved[el.dataset.key];
      Object.assign(el.style, p && !phone.matches ? { left: `${p.x * (desktop.clientWidth - 92)}px`, top: `${p.y * (desktop.clientHeight - 90)}px`, right: 'auto' } : { left: '', top: '', right: '' });
    });
  }
  iconEls.forEach((el) => {
    let from = null;
    el.addEventListener('pointerdown', (e) => { if (!phone.matches && !e.button) { from = { x: e.clientX, y: e.clientY, left: el.offsetLeft, top: el.offsetTop }; el.setPointerCapture(e.pointerId); } });
    el.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!el.dataset.moved && Math.hypot(dx, dy) < 6) return;
      el.dataset.moved = '1'; el.classList.add('dragging');
      Object.assign(el.style, { left: `${clamp(from.left + dx, 0, desktop.clientWidth - 92)}px`, top: `${clamp(from.top + dy, 0, desktop.clientHeight - 90)}px`, right: 'auto' });
    });
    const end = () => {
      from = null; el.classList.remove('dragging'); if (!el.dataset.moved) return;
      try { const s = JSON.parse(localStorage.getItem(iconStore)) || {}; s[el.dataset.key] = { x: el.offsetLeft / (desktop.clientWidth - 92), y: el.offsetTop / (desktop.clientHeight - 90) }; localStorage.setItem(iconStore, JSON.stringify(s)); } catch { /* private mode */ }
      setTimeout(() => { delete el.dataset.moved; }, 0);
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('spotlight').hidden ? openSearch() : closeSearch(); return; }
    if (e.key === 'Escape') {
      if (!$('spotlight').hidden) return closeSearch();
      if (!$('looks').hidden) { showLooks(false); $('looksBtn').focus(); return; }
      for (const [key, win] of open) if (win.el.classList.contains('is-active')) return closeWin(key);
      viewer.classList.remove('is-max'); return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea') || !$('spotlight').hidden || !viewer.classList.contains('is-active')) return;
    if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); toggle(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });

  const time = new Intl.DateTimeFormat('en-US', { timeZone: profile.timeZone, hour: 'numeric', minute: '2-digit' });
  const setClock = () => { $('clock').textContent = `${time.format(new Date())} in ${profile.place}`; };
  setClock(); setInterval(setClock, 10000);

  document.body.classList.add('booting'); setTimeout(() => document.body.classList.remove('booting'), 1300);
  buildTimeline(); layoutTimeline(); placeIcons();
  show(0); cover(true, large(lineup[0], 2)); setMuted(true); focus(viewer); startPlayer();
  let resizeTimer;
  addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { layoutTimeline(); placeIcons(); syncSheet(); }, 120); });
  phone.addEventListener('change', () => { viewer.hidden = false; $('cameraIcon').hidden = true; viewer.classList.remove('free', 'is-max'); viewer.style.left = viewer.style.top = ''; });
})();
