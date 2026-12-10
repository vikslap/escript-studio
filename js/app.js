/* eScript Studio — the editor app: dashboard, course outline, lesson editor */
(function () {
  'use strict';

  var P = window.EScriptPlayer;
  var S = window.EStore;
  var C = window.EBlocks;
  var esc = P.esc;
  var app = document.getElementById('app');
  var media = function (ref) { return S.url(ref); };

  var state = { course: null, view: null, lessonId: null };

  // ---------------------------------------------------------------------------
  // small utilities
  // ---------------------------------------------------------------------------
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj); }
  function setPath(obj, path, value) {
    var keys = path.split('.');
    var last = keys.pop();
    var target = keys.reduce(function (o, k) { return o[k]; }, obj);
    target[last] = value;
  }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function slug(s) { return String(s || 'course').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'course'; }
  function lesson() { return state.course && state.course.lessons.filter(function (l) { return l.id === state.lessonId; })[0]; }

  function toast(msg, kind) {
    var t = document.createElement('div');
    t.className = 'ed-toast' + (kind ? ' is-' + kind : '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('is-out'); setTimeout(function () { t.remove(); }, 300); }, 2600);
  }

  function confirmBox(title, text, okLabel) {
    return new Promise(function (resolve) {
      var box = document.createElement('div');
      box.className = 'ed-modal';
      box.innerHTML = '<div class="ed-modal-panel is-small" role="alertdialog" aria-modal="true" aria-labelledby="ed-confirm-t"><h2 id="ed-confirm-t">' + esc(title) + '</h2><p>' + esc(text) + '</p>' +
        '<div class="ed-modal-actions"><button type="button" class="ed-btn is-quiet" data-no>Cancel</button><button type="button" class="ed-btn is-danger" data-yes>' + esc(okLabel || 'Delete') + '</button></div></div>';
      document.body.appendChild(box);
      var done = function (v) { box.remove(); resolve(v); };
      box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('[data-no]')) done(false); if (e.target.closest('[data-yes]')) done(true); });
      box.addEventListener('keydown', function (e) { if (e.key === 'Escape') done(false); });
      $('[data-yes]', box).focus();
    });
  }

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  // ---- saving ------------------------------------------------------------------
  var saveTimer = null;
  function markSaving() {
    var s = $('.ed-save-state');
    if (s) { s.textContent = 'Saving…'; s.classList.remove('is-saved'); }
  }
  function save(now) {
    markSaving();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      var course = state.course;
      if (!course) return;
      S.saveCourse(course).then(function () {
        var s = $('.ed-save-state');
        if (s) { s.textContent = 'All changes saved'; s.classList.add('is-saved'); }
      }).catch(function (err) {
        toast('Couldn’t save: ' + err.message, 'error');
      });
    }, now ? 0 : 400);
  }
  window.addEventListener('beforeunload', function () { if (saveTimer && state.course) S.saveCourse(state.course); });

  // ---------------------------------------------------------------------------
  // routing: #/  #/course/:id  #/course/:id/lesson/:lid
  // ---------------------------------------------------------------------------
  function route() {
    closeFloating();
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    if (parts[0] === 'course' && parts[1]) {
      var id = parts[1];
      var load = state.course && state.course.id === id ? Promise.resolve(state.course) : S.getCourse(id);
      return load.then(function (course) {
        if (!course) { location.hash = '#/'; return; }
        state.course = course;
        return S.preload(course).then(function () {
          if (parts[2] === 'lesson' && parts[3]) { state.lessonId = parts[3]; renderLesson(); }
          else { state.lessonId = null; renderOutline(); }
        });
      }).catch(fatal);
    }
    state.course = null;
    renderDashboard();
  }
  window.addEventListener('hashchange', route);

  function fatal(err) {
    app.innerHTML = '<div class="ed-fatal"><h1>Something went wrong</h1><p>' + esc(err && err.message || err) + '</p><p><a href="#/">Back to your courses</a></p></div>';
  }

  // ---------------------------------------------------------------------------
  // top bar
  // ---------------------------------------------------------------------------
  function topbar(opts) {
    opts = opts || {};
    return '<header class="ed-top"><a class="ed-brand" href="#/" aria-label="eScript Studio, all courses"><span class="ed-mark">e</span><span class="ed-brand-name">eScript <b>Studio</b></span></a>' +
      (opts.crumb ? '<div class="ed-crumbs">' + opts.crumb + '</div>' : '<div class="ed-crumbs"></div>') +
      '<div class="ed-top-actions">' + (opts.course ? '<span class="ed-save-state is-saved" aria-live="polite">All changes saved</span>' +
        '<button type="button" class="ed-btn is-quiet" data-act="theme">Theme</button>' +
        '<button type="button" class="ed-btn is-outline" data-act="preview">Preview</button>' +
        '<button type="button" class="ed-btn is-primary" data-act="export">Export</button>' : '') + '</div></header>';
  }

  // ---------------------------------------------------------------------------
  // dashboard
  // ---------------------------------------------------------------------------
  function renderDashboard() {
    state.view = 'dashboard';
    document.title = 'eScript Studio';
    S.listCourses().then(function (courses) {
      app.innerHTML = topbar() + '<main class="ed-dash"><div class="ed-dash-head"><div><h1>Your courses</h1><p>Everything is saved in this browser. Download a backup to move a course or keep it safe.</p></div>' +
        '<div class="ed-dash-actions"><label class="ed-btn is-outline ed-file">Import course<input type="file" accept=".escript,.json,application/json" data-import></label>' +
        '<button type="button" class="ed-btn is-primary" data-new>+ New course</button></div></div>' +
        (courses.length ? '<div class="ed-cards">' + courses.map(function (c) {
          var accent = (c.theme && c.theme.accent) || '#6c4cf5';
          var cover = c.cover && S.url(c.cover);
          return '<article class="ed-card" data-id="' + esc(c.id) + '"><a class="ed-card-cover" href="#/course/' + esc(c.id) + '" style="background-color:' + esc(accent) + (cover ? ';background-image:url(\'' + esc(cover) + '\')' : '') + '"><span>' + esc(c.title) + '</span></a>' +
            '<div class="ed-card-body"><a class="ed-card-title" href="#/course/' + esc(c.id) + '">' + esc(c.title) + '</a><div class="ed-card-meta">' + c.lessons.length + (c.lessons.length === 1 ? ' lesson' : ' lessons') + ' &middot; edited ' + esc(new Date(c.updatedAt || Date.now()).toLocaleDateString()) + '</div>' +
            '<div class="ed-card-actions"><button type="button" class="ed-btn is-small is-quiet" data-card="backup">Download backup</button><button type="button" class="ed-btn is-small is-quiet" data-card="duplicate">Duplicate</button><button type="button" class="ed-btn is-small is-quiet is-danger-text" data-card="delete">Delete</button></div></div></article>';
        }).join('') + '</div>' : '<div class="ed-empty"><div class="ed-empty-art" aria-hidden="true"></div><h2>Create your first course</h2><p>Start from a sample that shows every block, or a blank course.</p><div class="ed-row is-center"><button type="button" class="ed-btn is-primary" data-sample>Start from the sample</button><button type="button" class="ed-btn is-outline" data-new>Blank course</button></div></div>') +
        '</main>';
      Promise.all(courses.map(S.preload)).then(function () {
        $$('.ed-card').forEach(function (card) {
          var c = courses.filter(function (x) { return x.id === card.getAttribute('data-id'); })[0];
          if (c && c.cover) $('.ed-card-cover', card).style.backgroundImage = 'url(\'' + S.url(c.cover) + '\')';
        });
      });
    }).catch(fatal);
  }

  function newCourse(sample) {
    var course = sample ? window.ESample() : {
      id: 'c' + P.uid(), title: 'Untitled course', description: '<p>What will learners get from this course?</p>', cover: '',
      theme: { accent: '#6c4cf5', font: 'lato' }, lessons: [{ id: 'l' + P.uid(), title: 'Lesson 1', intro: '', blocks: [] }]
    };
    S.saveCourse(course).then(function () { location.hash = '#/course/' + course.id; }).catch(fatal);
  }

  // ---------------------------------------------------------------------------
  // course outline
  // ---------------------------------------------------------------------------
  function renderOutline() {
    var c = state.course;
    state.view = 'outline';
    document.title = c.title + ' – eScript Studio';
    var coverUrl = c.cover ? media(c.cover) : '';
    app.innerHTML = topbar({ course: true, crumb: '<span class="ed-crumb-title">' + esc(c.title) + '</span>' }) +
      '<main class="ed-main es-player es-player-canvas" style="' + P.themeStyle(c) + '">' +
        '<section class="ed-hero"' + (coverUrl ? ' style="background-image:url(\'' + esc(coverUrl) + '\')"' : '') + '><div class="ed-hero-inner">' +
          '<div class="es-kicker">Course</div>' +
          '<h1 class="ed-f is-plain ed-hero-title" contenteditable="true" data-course="title" data-ph="Course title" role="textbox" aria-label="Course title">' + esc(c.title) + '</h1>' +
          '<div class="ed-f is-rich ed-hero-desc" contenteditable="true" data-course="description" data-ph="Course description" role="textbox" aria-multiline="true" aria-label="Course description">' + P.clean(c.description) + '</div>' +
          '<div class="ed-row"><button type="button" class="ed-btn is-glass" data-pick-cover>' + (c.cover ? '&#8635; Replace cover image' : '+ Add a cover image') + '</button>' + (c.cover ? '<button type="button" class="ed-btn is-glass" data-unpick-cover>Remove cover</button>' : '') + '</div>' +
        '</div></section>' +
        '<section class="ed-outline"><div class="ed-outline-head"><h2>Lessons</h2><span class="ed-count">' + c.lessons.length + '</span></div><ol class="ed-lessons">' +
        c.lessons.map(function (l, i) {
          return '<li class="ed-lesson-row" data-lid="' + esc(l.id) + '"><span class="es-side-num">' + (i + 1) + '</span>' +
            '<div class="ed-f is-plain ed-lesson-title" contenteditable="true" data-lesson-title="' + esc(l.id) + '" data-ph="Lesson title" role="textbox" aria-label="Lesson ' + (i + 1) + ' title">' + esc(l.title) + '</div>' +
            '<span class="ed-lesson-meta">' + l.blocks.length + (l.blocks.length === 1 ? ' block' : ' blocks') + '</span>' +
            '<div class="ed-row-tools">' +
              iconBtn('lesson-up', '&#8593;', 'Move up', i === 0) + iconBtn('lesson-down', '&#8595;', 'Move down', i === c.lessons.length - 1) +
              iconBtn('lesson-dup', '&#10697;', 'Duplicate') + iconBtn('lesson-del', '&#128465;', 'Delete', c.lessons.length < 2, true) +
            '</div><a class="ed-btn is-small is-outline" href="#/course/' + esc(c.id) + '/lesson/' + esc(l.id) + '">Edit content &rsaquo;</a></li>';
        }).join('') + '</ol><button type="button" class="ed-add-lesson" data-add-lesson>+ Add lesson</button></section></main>';
  }

  function iconBtn(act, icon, label, disabled, danger) {
    return '<button type="button" class="ed-icon' + (danger ? ' is-danger' : '') + '" data-act="' + act + '" title="' + esc(label) + '" aria-label="' + esc(label) + '"' + (disabled ? ' disabled' : '') + '>' + icon + '</button>';
  }

  // ---------------------------------------------------------------------------
  // lesson editor
  // ---------------------------------------------------------------------------
  function renderLesson() {
    var c = state.course;
    var l = lesson();
    if (!l) { location.hash = '#/course/' + c.id; return; }
    state.view = 'lesson';
    document.title = l.title + ' – eScript Studio';
    var i = c.lessons.indexOf(l);
    var prev = c.lessons[i - 1];
    var next = c.lessons[i + 1];
    app.innerHTML = topbar({ course: true, crumb: '<a class="ed-crumb" href="#/course/' + esc(c.id) + '">&lsaquo; Outline</a><span class="ed-crumb-title">' + esc(c.title) + '</span>' }) +
      '<main class="ed-main es-player es-player-canvas" style="' + P.themeStyle(c) + '">' +
        '<header class="es-lesson-head ed-lesson-head"><div class="es-wrap"><div class="es-kicker">Lesson ' + (i + 1) + ' of ' + c.lessons.length + '</div>' +
          '<h1 class="ed-f is-plain" contenteditable="true" data-lesson-field="title" data-ph="Lesson title" role="textbox" aria-label="Lesson title">' + esc(l.title) + '</h1>' +
          '<div class="ed-f is-rich es-lesson-intro" contenteditable="true" data-lesson-field="intro" data-ph="Lesson introduction (optional)" role="textbox" aria-multiline="true" aria-label="Lesson introduction">' + P.clean(l.intro) + '</div>' +
        '</div></header>' +
        '<div class="ed-blocks">' + insertBar(0) + l.blocks.map(function (b, k) { return blockShell(b, k, l.blocks.length) + insertBar(k + 1); }).join('') + '</div>' +
        (l.blocks.length ? '' : '<div class="ed-empty-lesson"><p>This lesson is empty.</p><button type="button" class="ed-btn is-primary" data-insert="0">+ Add your first block</button></div>') +
        '<nav class="ed-lesson-nav">' + (prev ? '<a class="ed-btn is-outline" href="#/course/' + esc(c.id) + '/lesson/' + esc(prev.id) + '">&lsaquo; ' + esc(prev.title) + '</a>' : '<span></span>') +
          (next ? '<a class="ed-btn is-outline" href="#/course/' + esc(c.id) + '/lesson/' + esc(next.id) + '">' + esc(next.title) + ' &rsaquo;</a>' : '<button type="button" class="ed-btn is-outline" data-add-lesson>+ Add next lesson</button>') + '</nav>' +
      '</main>';
  }

  function insertBar(index) {
    return '<div class="ed-insert"><button type="button" class="ed-insert-btn" data-insert="' + index + '" aria-label="Insert a block here" title="Insert a block here">+</button></div>';
  }

  function blockShell(b, index, count) {
    var def = C.byType[b.type];
    return '<section class="es-block ed-block' + (b.spacing ? ' sp-' + esc(b.spacing) : '') + (b.bg ? ' bg-' + esc(b.bg) : '') + '" data-bid="' + esc(b.id) + '" data-type="' + esc(b.type) + '">' +
      '<div class="ed-block-bar" role="toolbar" aria-label="' + esc(def.name) + ' block">' +
        '<span class="ed-block-name">' + esc(def.name) + '</span>' +
        (def.variants ? '<label class="ed-sr" for="v-' + esc(b.id) + '">Style</label><select class="ed-variant" id="v-' + esc(b.id) + '" data-variant aria-label="Style">' + def.variants.map(function (v) {
          return '<option value="' + esc(v[0]) + '"' + (v[0] === b.variant ? ' selected' : '') + '>' + esc(v[1]) + '</option>';
        }).join('') + '</select>' : '') +
        iconBtn('block-opts', '&#9881;', 'Block settings') +
        iconBtn('block-up', '&#8593;', 'Move up', index === 0) + iconBtn('block-down', '&#8595;', 'Move down', index === count - 1) +
        iconBtn('block-dup', '&#10697;', 'Duplicate') + iconBtn('block-del', '&#128465;', 'Delete', false, true) +
      '</div><div class="es-wrap ed-block-body">' + blockEditor(b) + '</div></section>';
  }

  function blockEditor(b) {
    var def = C.byType[b.type];
    try {
      return def.edit(b, C.helpers(b, media), { media: media });
    } catch (e) {
      console.error(e);
      return '<p class="ed-error">This block couldn’t be shown: ' + esc(e.message) + '</p>';
    }
  }

  function findBlock(id) {
    var l = lesson();
    for (var i = 0; i < l.blocks.length; i++) if (l.blocks[i].id === id) return { block: l.blocks[i], index: i, list: l.blocks };
    return null;
  }

  function refreshBlock(id, focusPath) {
    var found = findBlock(id);
    var el = $('.ed-block[data-bid="' + id + '"]');
    if (!found || !el) return;
    var body = $('.ed-block-body', el);
    body.innerHTML = blockEditor(found.block);
    if (focusPath) {
      var f = $('[data-path="' + focusPath + '"]', body);
      if (f) placeCaretEnd(f);
    }
  }

  function placeCaretEnd(el) {
    el.focus();
    var r = document.createRange();
    r.selectNodeContents(el);
    r.collapse(false);
    var s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }

  function rerenderLessonKeepScroll(focusId) {
    var main = $('.ed-main');
    var y = main ? main.scrollTop : 0;
    renderLesson();
    main = $('.ed-main');
    if (main) main.scrollTop = y;
    if (focusId) {
      var el = $('.ed-block[data-bid="' + focusId + '"]');
      if (el) {
        el.classList.add('is-new');
        el.scrollIntoView({ block: 'center' });
        var f = $('.ed-f', el);
        if (f) placeCaretEnd(f);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // block library
  // ---------------------------------------------------------------------------
  function openLibrary(index, returnFocus) {
    closeFloating();
    var box = document.createElement('div');
    box.className = 'ed-modal';
    box.innerHTML = '<div class="ed-modal-panel ed-library" role="dialog" aria-modal="true" aria-labelledby="ed-lib-t">' +
      '<div class="ed-lib-head"><h2 id="ed-lib-t">Block library</h2><input type="search" class="ed-input" placeholder="Search blocks" aria-label="Search blocks" data-lib-search><button type="button" class="ed-icon" data-close aria-label="Close">&times;</button></div>' +
      '<div class="ed-lib-body">' + C.groups.map(function (g) {
        return '<section class="ed-lib-group"><h3>' + esc(g) + '</h3><div class="ed-lib-grid">' + C.list.filter(function (d) { return d.group === g; }).map(function (d) {
          return '<button type="button" class="ed-lib-item" data-type="' + esc(d.type) + '" data-search="' + esc((d.name + ' ' + d.desc + ' ' + g).toLowerCase()) + '"><span class="ed-lib-icon" aria-hidden="true">' + esc(d.icon) + '</span><span><b>' + esc(d.name) + '</b><small>' + esc(d.desc) + '</small></span></button>';
        }).join('') + '</div></section>';
      }).join('') + '</div></div>';
    document.body.appendChild(box);
    var close = function () { box.remove(); if (returnFocus && document.body.contains(returnFocus)) returnFocus.focus(); };
    box.addEventListener('click', function (e) {
      if (e.target === box || e.target.closest('[data-close]')) return close();
      var item = e.target.closest('.ed-lib-item');
      if (!item) return;
      box.remove();
      var b = C.create(item.getAttribute('data-type'));
      lesson().blocks.splice(index, 0, b);
      save();
      rerenderLessonKeepScroll(b.id);
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var search = $('[data-lib-search]', box);
    search.addEventListener('input', function () {
      var term = search.value.toLowerCase().trim();
      $$('.ed-lib-item', box).forEach(function (it) { it.hidden = !!term && it.getAttribute('data-search').indexOf(term) < 0; });
      $$('.ed-lib-group', box).forEach(function (g) { g.hidden = !$$('.ed-lib-item:not([hidden])', g).length; });
    });
    search.focus();
  }

  // ---------------------------------------------------------------------------
  // block settings drawer and theme drawer
  // ---------------------------------------------------------------------------
  function openDrawer(title, html, onChange) {
    closeFloating();
    var d = document.createElement('aside');
    d.className = 'ed-drawer';
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', title);
    d.innerHTML = '<div class="ed-drawer-head"><h2>' + esc(title) + '</h2><button type="button" class="ed-icon" data-close aria-label="Close">&times;</button></div><div class="ed-drawer-body">' + html + '</div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeFloating(); });
    d.addEventListener('input', function (e) { onChange(e.target, d); });
    d.addEventListener('change', function (e) { onChange(e.target, d); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeFloating(); });
    var first = $('select, input', d);
    if (first) first.focus();
  }

  function closeFloating() {
    $$('.ed-drawer, .ed-modal').forEach(function (x) { x.remove(); });
    hideFormatBar();
  }

  function field(label, control) { return '<label class="ed-field"><span>' + esc(label) + '</span>' + control + '</label>'; }
  function selectHtml(name, choices, value) {
    return '<select class="ed-input" name="' + esc(name) + '">' + choices.map(function (c) {
      return '<option value="' + esc(c[0]) + '"' + (String(c[0]) === String(value) ? ' selected' : '') + '>' + esc(c[1]) + '</option>';
    }).join('') + '</select>';
  }

  function openBlockSettings(id) {
    var found = findBlock(id);
    if (!found) return;
    var b = found.block;
    var def = C.byType[b.type];
    var html = (def.variants ? field('Style', selectHtml('variant', def.variants, b.variant)) : '') +
      (def.options || []).map(function (o) { return field(o.label, selectHtml('data.' + o.key, o.choices, b.data[o.key])); }).join('') +
      field('Background', selectHtml('bg', [['', 'White'], ['soft', 'Soft tint'], ['accent', 'Accent colour'], ['dark', 'Dark']], b.bg || '')) +
      field('Spacing', selectHtml('spacing', [['', 'Normal'], ['tight', 'Tight'], ['loose', 'Roomy']], b.spacing || '')) +
      '<p class="ed-help">Changes apply straight away.</p>';
    openDrawer(def.name + ' settings', html, function (input) {
      var name = input.name;
      if (!name) return;
      var value = input.value;
      if (name.indexOf('data.') === 0) b.data[name.slice(5)] = isNaN(value) || value === '' ? value : Number(value);
      else b[name] = value;
      save();
      var el = $('.ed-block[data-bid="' + id + '"]');
      if (el) el.outerHTML = blockShell(b, found.index, found.list.length);
    });
  }

  function openTheme() {
    var c = state.course;
    var t = c.theme || (c.theme = {});
    var swatches = ['#6c4cf5', '#1f6feb', '#0f8a6b', '#d9822b', '#d64545', '#c2185b', '#1d1b2c'];
    var html = '<div class="ed-field"><span>Accent colour</span><div class="ed-swatches">' + swatches.map(function (s) {
      return '<button type="button" class="ed-swatch' + (s === t.accent ? ' is-on' : '') + '" style="background:' + s + '" data-swatch="' + s + '" aria-label="Use colour ' + s + '"></button>';
    }).join('') + '<input type="color" name="accent" value="' + esc(t.accent || '#6c4cf5') + '" aria-label="Custom colour"></div></div>' +
      field('Font', selectHtml('font', [['lato', 'Lato (clean sans-serif)'], ['sourcesans', 'Source Sans (friendly)'], ['poppins', 'Poppins (rounded)'], ['merriweather', 'Merriweather (serif)']], t.font || 'lato')) +
      '<p class="ed-help">The theme applies to every lesson, the preview and the export.</p>';
    openDrawer('Course theme', html, function (input) {
      if (input.name === 'accent') t.accent = input.value;
      if (input.name === 'font') t.font = input.value;
      apply();
    });
    var drawer = $('.ed-drawer');
    drawer.addEventListener('click', function (e) {
      var sw = e.target.closest('[data-swatch]');
      if (!sw) return;
      t.accent = sw.getAttribute('data-swatch');
      $$('.ed-swatch', drawer).forEach(function (x) { x.classList.toggle('is-on', x === sw); });
      $('input[type=color]', drawer).value = t.accent;
      apply();
    });
    function apply() {
      var main = $('.ed-main');
      if (main) main.setAttribute('style', P.themeStyle(c));
      save();
    }
  }

  // ---------------------------------------------------------------------------
  // rich text formatting bar
  // ---------------------------------------------------------------------------
  var formatBar = null;
  function showFormatBar(field) {
    if (!formatBar) {
      formatBar = document.createElement('div');
      formatBar.className = 'ed-format';
      formatBar.setAttribute('role', 'toolbar');
      formatBar.setAttribute('aria-label', 'Text formatting');
      formatBar.innerHTML = [['bold', '<b>B</b>', 'Bold'], ['italic', '<i>I</i>', 'Italic'], ['underline', '<u>U</u>', 'Underline'], ['link', '&#128279;', 'Link'], ['insertUnorderedList', '&#8226;', 'Bulleted list'], ['insertOrderedList', '1.', 'Numbered list'], ['removeFormat', '&#10005;', 'Clear formatting']]
        .map(function (x) { return '<button type="button" data-cmd="' + x[0] + '" title="' + x[2] + '" aria-label="' + x[2] + '">' + x[1] + '</button>'; }).join('');
      formatBar.addEventListener('mousedown', function (e) { e.preventDefault(); });
      formatBar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-cmd]');
        if (!btn) return;
        var cmd = btn.getAttribute('data-cmd');
        if (cmd === 'link') {
          var url = window.prompt('Link address', 'https://');
          if (url) document.execCommand('createLink', false, url);
        } else {
          document.execCommand(cmd, false, null);
        }
        var f = formatBar._field;
        if (f) f.dispatchEvent(new Event('input', { bubbles: true }));
      });
      document.body.appendChild(formatBar);
    }
    formatBar._field = field;
    var r = field.getBoundingClientRect();
    formatBar.style.display = 'flex';
    formatBar.style.top = Math.max(70, r.top + window.scrollY - 46) + 'px';
    formatBar.style.left = Math.max(8, r.left + window.scrollX) + 'px';
  }
  function hideFormatBar() { if (formatBar) formatBar.style.display = 'none'; }

  // ---------------------------------------------------------------------------
  // events (delegated)
  // ---------------------------------------------------------------------------
  function valueOf(el) {
    if (el.classList.contains('is-rich')) return P.clean(el.innerHTML);
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  app.addEventListener('input', function (e) {
    var el = e.target;
    var c = state.course;
    if (!c) return;
    if (el.matches('[data-course]')) {
      c[el.getAttribute('data-course')] = valueOf(el);
      var crumb = $('.ed-crumb-title');
      if (el.getAttribute('data-course') === 'title' && crumb) crumb.textContent = c.title;
      return save();
    }
    if (el.matches('[data-lesson-title]')) {
      var l = c.lessons.filter(function (x) { return x.id === el.getAttribute('data-lesson-title'); })[0];
      if (l) { l.title = valueOf(el); save(); }
      return;
    }
    if (el.matches('[data-lesson-field]')) {
      lesson()[el.getAttribute('data-lesson-field')] = valueOf(el);
      return save();
    }
    var blockEl = el.closest('.ed-block');
    if (!blockEl) return;
    var found = findBlock(blockEl.getAttribute('data-bid'));
    if (!found) return;
    if (el.matches('[data-path]')) {
      var path = el.getAttribute('data-path');
      var v = el.tagName === 'SELECT' ? (isNaN(el.value) || el.value === '' ? el.value : Number(el.value)) : valueOf(el);
      setPath(found.block.data, path, v);
      save();
      // a few edits change what else is shown
      if (el.tagName === 'SELECT' || /\.id$|^url$|\.end$|^characterName$/.test(path) || (found.block.type === 'tabs' && /\.title$/.test(path)) || (found.block.type === 'sorting' && /^piles/.test(path))) {
        if (el.tagName === 'SELECT') refreshBlock(found.block.id);
        else syncLight(found.block, blockEl, path);
      }
    }
  });

  /** Updates labels that mirror a field (tab names, pile names) without losing the caret */
  function syncLight(block, blockEl, path) {
    if (block.type === 'tabs') {
      var i = Number(path.split('.')[1]);
      var tab = $('[data-ed-tab="' + i + '"]', blockEl);
      if (tab) tab.textContent = block.data.items[i].title || 'Tab ' + (i + 1);
    }
    if (block.type === 'sorting') {
      $$('select[data-path$=".pile"]', blockEl).forEach(function (sel) {
        Array.prototype.forEach.call(sel.options, function (o, k) { o.textContent = (block.data.piles[k] || {}).text || 'Pile ' + (k + 1); });
      });
    }
    if (block.type === 'scenario' && /\.id$/.test(path)) {
      clearTimeout(syncLight._t);
      syncLight._t = setTimeout(function () {
        var active = document.activeElement && document.activeElement.getAttribute('data-path');
        refreshBlock(block.id, active);
      }, 900);
    }
    if (block.type === 'video' && path === 'url') {
      clearTimeout(syncLight._v);
      syncLight._v = setTimeout(function () { refreshBlock(block.id, 'url'); }, 800);
    }
  }

  app.addEventListener('change', function (e) {
    var el = e.target;
    if (el.matches('[data-variant]')) {
      var found = findBlock(el.closest('.ed-block').getAttribute('data-bid'));
      found.block.variant = el.value;
      save();
      refreshBlock(found.block.id);
    }
    if (el.matches('[data-import]') && el.files[0]) {
      S.restore(el.files[0]).then(function (course) { toast('Imported “' + course.title + '”'); renderDashboard(); })
        .catch(function (err) { toast(err.message, 'error'); });
    }
  });

  app.addEventListener('keydown', function (e) {
    var el = e.target;
    if (el.classList && el.classList.contains('is-plain') && e.key === 'Enter') { e.preventDefault(); el.blur(); }
  });

  app.addEventListener('paste', function (e) {
    var el = e.target.closest && e.target.closest('.ed-f');
    if (!el) return;
    e.preventDefault();
    var txt = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
    if (el.classList.contains('is-plain')) txt = txt.replace(/\s*\n\s*/g, ' ');
    document.execCommand('insertText', false, txt);
  });

  document.addEventListener('focusin', function (e) {
    var el = e.target;
    if (el.classList && el.classList.contains('is-rich')) showFormatBar(el);
    else if (!(el.closest && el.closest('.ed-format'))) hideFormatBar();
  });

  app.addEventListener('focusout', function (e) {
    var el = e.target;
    if (el.classList && el.classList.contains('ed-f') && el.classList.contains('is-plain')) {
      // tidy whitespace once editing ends
      var v = valueOf(el);
      if (el.textContent !== v) el.textContent = v;
    }
  });

  app.addEventListener('click', function (e) {
    var t = e.target;
    var c = state.course;
    var btn;

    // dashboard
    if (t.closest('[data-new]')) return newCourse(false);
    if (t.closest('[data-sample]')) return newCourse(true);
    if ((btn = t.closest('[data-card]'))) return cardAction(btn.getAttribute('data-card'), btn.closest('.ed-card').getAttribute('data-id'));

    // top bar
    if ((btn = t.closest('[data-act="preview"]'))) return preview();
    if ((btn = t.closest('[data-act="export"]'))) return exportCourse(c);
    if ((btn = t.closest('[data-act="theme"]'))) return openTheme();

    // outline
    if (t.closest('[data-add-lesson]')) {
      var nl = { id: 'l' + P.uid(), title: 'Lesson ' + (c.lessons.length + 1), intro: '', blocks: [] };
      var at = state.view === 'lesson' ? c.lessons.indexOf(lesson()) + 1 : c.lessons.length;
      c.lessons.splice(at, 0, nl);
      save(true);
      location.hash = '#/course/' + c.id + '/lesson/' + nl.id;
      return;
    }
    if ((btn = t.closest('[data-act^="lesson-"]'))) {
      var lid = btn.closest('[data-lid]').getAttribute('data-lid');
      var li = c.lessons.findIndex(function (x) { return x.id === lid; });
      var act = btn.getAttribute('data-act');
      if (act === 'lesson-up' || act === 'lesson-down') {
        var j = li + (act === 'lesson-up' ? -1 : 1);
        var tmp = c.lessons[li]; c.lessons[li] = c.lessons[j]; c.lessons[j] = tmp;
        save(); renderOutline();
        var moved = $('[data-lid="' + lid + '"] [data-act="' + act + '"]');
        if (moved && !moved.disabled) moved.focus();
      }
      if (act === 'lesson-dup') {
        var copy = clone(c.lessons[li]);
        copy.id = 'l' + P.uid();
        copy.title = copy.title + ' (copy)';
        copy.blocks.forEach(function (b) { b.id = 'b' + P.uid(); });
        c.lessons.splice(li + 1, 0, copy);
        save(); renderOutline();
      }
      if (act === 'lesson-del') {
        confirmBox('Delete lesson?', '“' + c.lessons[li].title + '” and all of its blocks will be deleted.').then(function (yes) {
          if (!yes) return;
          c.lessons.splice(li, 1);
          save(true); renderOutline();
        });
      }
      return;
    }
    if (t.closest('[data-pick-cover]')) return pickFile('image/*').then(function (ref) { if (!ref) return; c.cover = ref; save(); renderOutline(); });
    if (t.closest('[data-unpick-cover]')) { c.cover = ''; save(); return renderOutline(); }

    // lesson
    if ((btn = t.closest('[data-insert]'))) return openLibrary(Number(btn.getAttribute('data-insert')), btn);
    var blockEl = t.closest('.ed-block');
    if (!blockEl) return;
    var found = findBlock(blockEl.getAttribute('data-bid'));
    if (!found) return;
    var b = found.block;

    if ((btn = t.closest('[data-act^="block-"]'))) {
      var a = btn.getAttribute('data-act');
      if (a === 'block-opts') return openBlockSettings(b.id);
      if (a === 'block-up' || a === 'block-down') {
        var k = found.index + (a === 'block-up' ? -1 : 1);
        found.list.splice(found.index, 1);
        found.list.splice(k, 0, b);
        save(); rerenderLessonKeepScroll();
        var again = $('.ed-block[data-bid="' + b.id + '"] [data-act="' + a + '"]');
        if (again && !again.disabled) again.focus();
        return;
      }
      if (a === 'block-dup') {
        var dup = clone(b);
        dup.id = 'b' + P.uid();
        found.list.splice(found.index + 1, 0, dup);
        save(); return rerenderLessonKeepScroll(dup.id);
      }
      if (a === 'block-del') {
        return confirmBox('Delete block?', 'This ' + C.byType[b.type].name.toLowerCase() + ' block will be deleted.').then(function (yes) {
          if (!yes) return;
          found.list.splice(found.index, 1);
          save(true); rerenderLessonKeepScroll();
        });
      }
    }
    if ((btn = t.closest('[data-add]'))) {
      var key = btn.getAttribute('data-add');
      var list = getPath(b.data, key) || [];
      if (!getPath(b.data, key)) setPath(b.data, key, list);
      list.push(C.newItem(b, key));
      save();
      refreshBlock(b.id);
      var added = $$('.ed-block[data-bid="' + b.id + '"] [data-items="' + key + '"]');
      var last = added[added.length - 1];
      if (last) { var f = $('.ed-f', last); if (f) placeCaretEnd(f); }
      return;
    }
    if ((btn = t.closest('[data-remove]'))) {
      var rk = btn.getAttribute('data-remove');
      var rl = getPath(b.data, rk);
      rl.splice(Number(btn.getAttribute('data-i')), 1);
      save(); return refreshBlock(b.id);
    }
    if ((btn = t.closest('[data-move-item]'))) {
      var mk = btn.getAttribute('data-move-item');
      var ml = getPath(b.data, mk);
      var mi = Number(btn.getAttribute('data-i'));
      var it = ml.splice(mi, 1)[0];
      ml.splice(mi - 1, 0, it);
      save(); return refreshBlock(b.id);
    }
    if ((btn = t.closest('[data-correct]'))) {
      var ci = Number(btn.getAttribute('data-correct'));
      var items = b.data.items;
      var on = !items[ci].correct;
      items.forEach(function (x, n) { if (n === ci) x.correct = on; else if (b.variant !== 'multiple' && on) x.correct = false; });
      save(); refreshBlock(b.id);
      var again2 = $('.ed-block[data-bid="' + b.id + '"] [data-correct="' + ci + '"]');
      if (again2) again2.focus();
      return;
    }
    if ((btn = t.closest('[data-pick]'))) {
      var pp = btn.getAttribute('data-pick');
      return pickFile(btn.getAttribute('data-accept') || 'image/*').then(function (ref) {
        if (!ref) return;
        setPath(b.data, pp, ref);
        save(); refreshBlock(b.id);
      });
    }
    if ((btn = t.closest('[data-unpick]'))) {
      setPath(b.data, btn.getAttribute('data-unpick'), '');
      save(); return refreshBlock(b.id);
    }
    if ((btn = t.closest('[data-ed-tab]'))) {
      var ti = Number(btn.getAttribute('data-ed-tab'));
      var panel = $$('[data-items="items"]', blockEl)[ti];
      if (panel) { panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); var pf = $('.ed-f', panel); if (pf) pf.focus(); }
    }
  });

  // drag labeled-graphic markers
  app.addEventListener('pointerdown', function (e) {
    var m = e.target.closest && e.target.closest('[data-marker]');
    if (!m) return;
    e.preventDefault();
    var stage = m.closest('[data-stage]');
    var found = findBlock(m.closest('.ed-block').getAttribute('data-bid'));
    var item = found.block.data.items[Number(m.getAttribute('data-marker'))];
    var move = function (ev) {
      var r = stage.getBoundingClientRect();
      item.x = Math.round(Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100)));
      item.y = Math.round(Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100)));
      m.style.left = item.x + '%';
      m.style.top = item.y + '%';
    };
    var up = function () {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      save();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  });

  function pickFile(accept) {
    return new Promise(function (resolve) {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;
      input.addEventListener('change', function () {
        var file = input.files[0];
        if (!file) return resolve(null);
        if (file.size > 50 * 1024 * 1024) { toast('That file is over 50 MB. Please use a smaller one.', 'error'); return resolve(null); }
        S.addMedia(file).then(resolve).catch(function (err) { toast('Couldn’t store the file: ' + err.message, 'error'); resolve(null); });
      });
      input.click();
    });
  }

  function cardAction(act, id) {
    S.getCourse(id).then(function (c) {
      if (!c) return;
      if (act === 'backup') return S.backup(c).then(function (blob) { download(blob, slug(c.title) + '.escript'); toast('Backup downloaded'); });
      if (act === 'duplicate') {
        var copy = clone(c);
        copy.id = 'c' + P.uid();
        copy.title = c.title + ' (copy)';
        return S.saveCourse(copy).then(renderDashboard);
      }
      if (act === 'delete') {
        return confirmBox('Delete course?', '“' + c.title + '” will be deleted from this browser. Download a backup first if you might need it.').then(function (yes) {
          if (yes) S.deleteCourse(id).then(renderDashboard);
        });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // preview
  // ---------------------------------------------------------------------------
  function preview() {
    var c = state.course;
    clearTimeout(saveTimer);
    S.saveCourse(c);
    var overlay = document.createElement('div');
    overlay.className = 'ed-preview';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Course preview');
    document.body.appendChild(overlay);
    document.documentElement.classList.add('ed-previewing');
    var close = function () {
      overlay.remove();
      document.documentElement.classList.remove('ed-previewing');
      var b = $('[data-act="preview"]');
      if (b) b.focus();
    };
    P.mount(overlay, clone(c), {
      media: media,
      storageKey: 'escript-preview-' + c.id + '-' + Date.now(),
      lessonId: state.view === 'lesson' ? state.lessonId : null,
      onExit: close
    });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !document.querySelector('.es-lightbox')) close(); });
  }

  // ---------------------------------------------------------------------------
  // web export: a zip with index.html, the player, course data and media
  // ---------------------------------------------------------------------------
  var EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/mpeg': 'mp3' };

  function exportCourse(c) {
    if (!window.JSZip) return toast('Export needs an internet connection the first time (to load the zip library).', 'error');
    var btn = $('[data-act="export"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Exporting…'; }
    clearTimeout(saveTimer);
    var zip = new window.JSZip();
    var data = clone(c);
    var ids = S.mediaIds(c);
    var files = {};
    Promise.all([
      fetch('js/player.js').then(function (r) { return r.text(); }),
      fetch('css/player.css').then(function (r) { return r.text(); })
    ].concat(ids.map(function (id) {
      return S.getMedia(id).then(function (rec) {
        if (!rec) return;
        var ext = EXT[rec.type] || (String(rec.name).split('.').pop() || 'bin').toLowerCase();
        files[id] = 'media/' + id + '.' + ext;
        zip.file(files[id], rec.blob);
      });
    }))).then(function (res) {
      var json = JSON.stringify(data, function (k, v) {
        return (typeof v === 'string' && v.indexOf('media:') === 0) ? (files[v.slice(6)] || '') : v;
      });
      zip.file('player.js', res[0]);
      zip.file('player.css', res[1]);
      zip.file('course.js', 'window.ESCRIPT_COURSE = ' + json.replace(/</g, '\\u003c') + ';\n');
      zip.file('index.html', exportHtml(c));
      return zip.generateAsync({ type: 'blob' });
    }).then(function (blob) {
      download(blob, slug(c.title) + '-web.zip');
      toast('Exported. Unzip it and open index.html, or upload the folder to any web host.');
    }).catch(function (err) {
      toast('Export failed: ' + err.message, 'error');
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Export'; }
    });
  }

  function exportHtml(c) {
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + esc(c.title) + '</title>\n' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700;900&family=Merriweather:wght@400;700;900&family=Poppins:wght@400;600;800&family=Source+Sans+3:wght@400;700;900&display=swap">\n' +
      '<link rel="stylesheet" href="player.css">\n<style>html,body{margin:0;height:100%}</style>\n</head>\n<body>\n<div id="course"></div>\n' +
      '<script src="player.js"></script>\n<script src="course.js"></script>\n' +
      '<script>EScriptPlayer.mount(document.getElementById("course"), window.ESCRIPT_COURSE);</script>\n</body>\n</html>\n';
  }

  // ---------------------------------------------------------------------------
  // start
  // ---------------------------------------------------------------------------
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(true); }
  });

  S.listCourses().then(route).catch(fatal);
})();
