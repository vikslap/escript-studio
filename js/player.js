/*!
 * eScript player — renders an eScript course for learners.
 * Used by the editor's preview and shipped inside every web export.
 * Plain script (no modules) so exported courses also open from a folder.
 */
(function () {
  'use strict';

  var P = (window.EScriptPlayer = {});

  // ---------------------------------------------------------------------------
  // helpers
  // ---------------------------------------------------------------------------
  var esc = (P.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  });

  var ALLOWED = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, A: 1, P: 1, BR: 1, UL: 1, OL: 1, LI: 1, SPAN: 0 };

  /** Keeps only simple formatting: bold, italic, underline, links, lists, paragraphs */
  var clean = (P.clean = function (html) {
    if (!html) return '';
    var doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) return;
        if (child.nodeType !== 1) return child.remove();
        walk(child);
        if (!ALLOWED[child.tagName]) {
          while (child.firstChild) child.parentNode.insertBefore(child.firstChild, child);
          child.remove();
          return;
        }
        Array.prototype.slice.call(child.attributes).forEach(function (a) {
          if (child.tagName === 'A' && a.name === 'href' && /^(https?:|mailto:|#)/i.test(a.value)) return;
          child.removeAttribute(a.name);
        });
        if (child.tagName === 'A') { child.setAttribute('target', '_blank'); child.setAttribute('rel', 'noopener'); }
      });
    };
    walk(doc.body.firstChild);
    return doc.body.firstChild.innerHTML;
  });

  var text = (P.text = function (html) {
    var d = document.createElement('div');
    d.innerHTML = html || '';
    return (d.textContent || '').trim();
  });

  var has = (P.has = function (html) { return !!text(html) || /<img/i.test(html || ''); });

  P.uid = function () { return Math.random().toString(36).slice(2, 10); };

  function qsa(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }

  // ---------------------------------------------------------------------------
  // blocks: view(block, ctx) -> html, mount(el, block, ctx) -> behaviour
  // ---------------------------------------------------------------------------
  var B = (P.blocks = {});

  function img(src, alt, cls, ctx) {
    if (!src) return '';
    return '<img class="' + (cls || '') + '" src="' + esc(ctx.media(src)) + '" alt="' + esc(alt || '') + '" loading="lazy">';
  }
  function rich(html, cls) { return has(html) ? '<div class="' + (cls || 'es-rich') + '">' + clean(html) + '</div>' : ''; }
  function heading(s, tag, cls) { return s ? '<' + tag + ' class="' + cls + '">' + esc(s) + '</' + tag + '>' : ''; }

  B.text = {
    view: function (b) {
      var d = b.data;
      var v = b.variant || 'paragraph';
      if (v === 'heading') return heading(d.heading, 'h2', 'es-h2');
      if (v === 'subheading') return heading(d.heading, 'h3', 'es-h3');
      if (v === 'columns') return '<div class="es-columns">' + rich(d.body) + rich(d.body2) + '</div>';
      return (v === 'heading-paragraph' ? heading(d.heading, 'h2', 'es-h2') : '') + rich(d.body);
    }
  };

  B.statement = {
    view: function (b) {
      return '<div class="es-statement is-' + esc(b.variant || 'a') + '">' +
        (b.variant === 'd' ? '<span class="es-statement-icon" aria-hidden="true">!</span>' : '') +
        rich(b.data.text, 'es-statement-text') + '</div>';
    }
  };

  B.quote = {
    view: function (b, ctx) {
      var d = b.data;
      var v = b.variant || 'plain';
      var bg = v === 'image' && d.background ? ' style="background-image:url(\'' + esc(ctx.media(d.background)) + '\')"' : '';
      return '<figure class="es-quote is-' + esc(v) + '"' + bg + '><div class="es-quote-inner">' +
        '<span class="es-quote-mark" aria-hidden="true">&ldquo;</span>' +
        '<blockquote>' + clean(d.text) + '</blockquote>' +
        ((d.name || d.avatar) ? '<figcaption>' + img(d.avatar, '', 'es-quote-avatar', ctx) +
          '<span><strong>' + esc(d.name) + '</strong>' + (d.role ? '<em>' + esc(d.role) + '</em>' : '') + '</span></figcaption>' : '') +
        '</div></figure>';
    }
  };

  B.list = {
    view: function (b) {
      var v = b.variant || 'bulleted';
      var tag = v === 'numbered' ? 'ol' : 'ul';
      return '<' + tag + ' class="es-list is-' + esc(v) + '">' + (b.data.items || []).map(function (it, i) {
        var marker = v === 'checkbox'
          ? '<input type="checkbox" class="es-check" id="' + esc(b.id + '-c' + i) + '"><label for="' + esc(b.id + '-c' + i) + '">' + clean(it.text) + '</label>'
          : '<span class="es-list-marker" aria-hidden="true">' + (v === 'numbered' ? i + 1 : '') + '</span><div>' + clean(it.text) + '</div>';
        return '<li>' + marker + '</li>';
      }).join('') + '</' + tag + '>';
    }
  };

  B.image = {
    view: function (b, ctx) {
      var d = b.data;
      var v = b.variant || 'centered';
      var pic = d.src ? '<figure class="es-figure">' + img(d.src, d.alt, 'es-img', ctx) + (has(d.caption) ? '<figcaption>' + clean(d.caption) + '</figcaption>' : '') + '</figure>' : '';
      if (v === 'text-left' || v === 'text-right') return '<div class="es-image-text is-' + v + '">' + pic + rich(d.text) + '</div>';
      return '<div class="es-image is-' + esc(v) + '">' + pic + '</div>';
    }
  };

  B.gallery = {
    view: function (b, ctx) {
      var items = b.data.items || [];
      if ((b.variant || 'carousel') === 'grid') {
        return '<div class="es-gallery-grid cols-' + esc(b.data.columns || 3) + '">' + items.map(function (it, i) {
          return '<button type="button" class="es-thumb" data-i="' + i + '" aria-label="Open image ' + (i + 1) + '">' + img(it.src, it.alt, '', ctx) + '</button>';
        }).join('') + '</div>';
      }
      return '<div class="es-carousel" aria-roledescription="carousel"><div class="es-slides">' + items.map(function (it, i) {
        return '<figure class="es-slide' + (i ? '' : ' is-active') + '">' + img(it.src, it.alt, '', ctx) + (has(it.caption) ? '<figcaption>' + clean(it.caption) + '</figcaption>' : '') + '</figure>';
      }).join('') + '</div>' + (items.length > 1 ? '<div class="es-carousel-nav"><button type="button" class="es-round" data-dir="-1" aria-label="Previous image">&#8249;</button>' +
        '<span class="es-dots">' + items.map(function (it, i) { return '<i class="' + (i ? '' : 'is-active') + '"></i>'; }).join('') + '</span>' +
        '<button type="button" class="es-round" data-dir="1" aria-label="Next image">&#8250;</button></div>' : '') + '</div>';
    },
    mount: function (el, b, ctx) {
      var items = b.data.items || [];
      var i = 0;
      var slides = qsa(el, '.es-slide');
      var dots = qsa(el, '.es-dots i');
      qsa(el, '[data-dir]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          i = (i + Number(btn.getAttribute('data-dir')) + slides.length) % slides.length;
          slides.forEach(function (s, n) { s.classList.toggle('is-active', n === i); });
          dots.forEach(function (d, n) { d.classList.toggle('is-active', n === i); });
        });
      });
      qsa(el, '.es-thumb').forEach(function (t) {
        t.addEventListener('click', function () { P.lightbox(items, Number(t.getAttribute('data-i')), ctx, t); });
      });
    }
  };

  P.lightbox = function (items, start, ctx, returnFocus) {
    var i = start;
    var box = document.createElement('div');
    box.className = 'es-lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.tabIndex = -1;
    var draw = function () {
      var it = items[i];
      box.innerHTML = '<button type="button" class="es-lb-close" aria-label="Close">&times;</button>' +
        (items.length > 1 ? '<button type="button" class="es-lb-prev" aria-label="Previous">&#8249;</button><button type="button" class="es-lb-next" aria-label="Next">&#8250;</button>' : '') +
        '<figure>' + img(it.src, it.alt, '', ctx) + (has(it.caption) ? '<figcaption>' + clean(it.caption) + '</figcaption>' : '') + '</figure>';
    };
    var close = function () { box.remove(); returnFocus && returnFocus.focus(); };
    var move = function (d) { i = (i + d + items.length) % items.length; draw(); };
    box.addEventListener('click', function (e) {
      if (e.target === box || e.target.closest('.es-lb-close')) close();
      if (e.target.closest('.es-lb-prev')) move(-1);
      if (e.target.closest('.es-lb-next')) move(1);
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    });
    draw();
    document.body.appendChild(box);
    box.focus();
  };

  B.video = {
    view: function (b, ctx) {
      var d = b.data;
      var url = String(d.url || '');
      var yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
      var vm = url.match(/vimeo\.com\/(\d+)/);
      var player = '';
      if (yt) player = '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(yt[1]) + '" title="Video" allowfullscreen loading="lazy"></iframe>';
      else if (vm) player = '<iframe src="https://player.vimeo.com/video/' + esc(vm[1]) + '" title="Video" allowfullscreen loading="lazy"></iframe>';
      else if (d.src) player = '<video controls preload="metadata" src="' + esc(ctx.media(d.src)) + '"></video>';
      else if (url) player = '<video controls preload="metadata" src="' + esc(url) + '"></video>';
      return '<figure class="es-video">' + (player ? '<div class="es-video-frame">' + player + '</div>' : '') + (has(d.caption) ? '<figcaption>' + clean(d.caption) + '</figcaption>' : '') + '</figure>';
    }
  };

  B.divider = {
    view: function (b) {
      var v = b.variant || 'line';
      if (v === 'continue') return '<div class="es-continue"><button type="button" class="es-btn es-continue-btn">' + esc(b.data.label || 'Continue') + '</button></div>';
      if (v === 'numbered') return '<div class="es-divider is-numbered"><span>' + esc(b.data.label || '1') + '</span></div>';
      if (v === 'dots') return '<div class="es-divider is-dots"><i></i><i></i><i></i></div>';
      return '<div class="es-divider is-' + esc(v) + '"></div>';
    }
  };

  B.button = {
    view: function (b) {
      var d = b.data;
      return '<div class="es-button-block">' + rich(d.text) + (d.url ? '<a class="es-btn" href="' + esc(/^(https?:|mailto:)/i.test(d.url) ? d.url : 'https://' + d.url) + '" target="_blank" rel="noopener">' + esc(d.label || 'Open link') + '</a>' : '') + '</div>';
    }
  };

  B.tabs = {
    view: function (b, ctx) {
      var items = b.data.items || [];
      return '<div class="es-tabs"><div class="es-tablist" role="tablist">' + items.map(function (it, i) {
        return '<button type="button" role="tab" class="es-tab' + (i ? '' : ' is-active') + '" aria-selected="' + (i ? 'false' : 'true') + '" tabindex="' + (i ? -1 : 0) + '" data-i="' + i + '">' + esc(it.title) + '</button>';
      }).join('') + '</div>' + items.map(function (it, i) {
        return '<div role="tabpanel" class="es-tabpanel' + (i ? '' : ' is-active') + '" data-i="' + i + '">' + rich(it.body) + img(it.src, it.alt, 'es-img', ctx) + '</div>';
      }).join('') + '</div>';
    },
    mount: function (el) {
      var tabs = qsa(el, '.es-tab');
      var panels = qsa(el, '.es-tabpanel');
      var select = function (i, focus) {
        tabs.forEach(function (t, n) { t.classList.toggle('is-active', n === i); t.setAttribute('aria-selected', n === i ? 'true' : 'false'); t.tabIndex = n === i ? 0 : -1; });
        panels.forEach(function (p, n) { p.classList.toggle('is-active', n === i); });
        if (focus) tabs[i].focus();
      };
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(i); });
        t.addEventListener('keydown', function (e) {
          var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (d) { e.preventDefault(); select((i + d + tabs.length) % tabs.length, true); }
        });
      });
    }
  };

  B.accordion = {
    view: function (b, ctx) {
      return '<div class="es-accordion">' + (b.data.items || []).map(function (it, i) {
        return '<div class="es-acc-item"><button type="button" class="es-acc-head" aria-expanded="false" data-i="' + i + '"><span>' + esc(it.title) + '</span><i aria-hidden="true"></i></button>' +
          '<div class="es-acc-body" hidden>' + rich(it.body) + img(it.src, it.alt, 'es-img', ctx) + '</div></div>';
      }).join('') + '</div>';
    },
    mount: function (el) {
      qsa(el, '.es-acc-head').forEach(function (h) {
        h.addEventListener('click', function () {
          var open = h.getAttribute('aria-expanded') !== 'true';
          h.setAttribute('aria-expanded', open ? 'true' : 'false');
          h.nextElementSibling.hidden = !open;
        });
      });
    }
  };

  B.process = {
    view: function (b, ctx) {
      var d = b.data;
      var items = d.items || [];
      var cards = ['<div class="es-pcard is-active is-center"><h3>' + esc(d.introTitle) + '</h3>' + rich(d.introBody) + '<button type="button" class="es-btn" data-go="1">' + esc(d.startLabel || 'Start') + '</button></div>']
        .concat(items.map(function (it, i) {
          return '<div class="es-pcard"><div class="es-kicker">Step ' + (i + 1) + ' of ' + items.length + '</div><h3>' + esc(it.title) + '</h3>' + rich(it.body) + img(it.src, it.alt, 'es-img', ctx) + '</div>';
        }))
        .concat(['<div class="es-pcard is-center"><div class="es-done" aria-hidden="true">&#10003;</div><h3>' + esc(d.summaryTitle || 'Summary') + '</h3>' + rich(d.summaryBody) + '<button type="button" class="es-btn is-ghost" data-go="1">Start again</button></div>']);
      return '<div class="es-process"><div class="es-progress"><i></i></div><div class="es-pcards">' + cards.join('') + '</div>' +
        '<div class="es-pnav" hidden><button type="button" class="es-round" data-step="-1" aria-label="Previous step">&#8249;</button><span class="es-pcount"></span><button type="button" class="es-round is-primary" data-step="1" aria-label="Next step">&#8250;</button></div></div>';
    },
    mount: function (el, b) {
      var cards = qsa(el, '.es-pcard');
      var n = (b.data.items || []).length;
      var nav = el.querySelector('.es-pnav');
      var bar = el.querySelector('.es-progress i');
      var at = 0;
      var go = function (i) {
        at = Math.max(0, Math.min(cards.length - 1, i));
        cards.forEach(function (c, k) { c.classList.toggle('is-active', k === at); });
        nav.hidden = !(at > 0 && at <= n);
        bar.style.width = Math.round(at / (n + 1) * 100) + '%';
        el.querySelector('.es-pcount').textContent = at + ' / ' + n;
        var h = cards[at].querySelector('h3');
        if (h) { h.tabIndex = -1; h.focus(); }
      };
      qsa(el, '[data-go]').forEach(function (btn) { btn.addEventListener('click', function () { go(1); }); });
      qsa(el, '[data-step]').forEach(function (btn) { btn.addEventListener('click', function () { go(at + Number(btn.getAttribute('data-step'))); }); });
    }
  };

  B.timeline = {
    view: function (b, ctx) {
      return '<ol class="es-timeline">' + (b.data.items || []).map(function (it) {
        return '<li><span class="es-tl-dot" aria-hidden="true"></span><div class="es-kicker">' + esc(it.date) + '</div><div class="es-card"><h3>' + esc(it.title) + '</h3>' + rich(it.body) + img(it.src, it.alt, 'es-img', ctx) + '</div></li>';
      }).join('') + '</ol>';
    }
  };

  B.flashcards = {
    view: function (b) {
      return '<div class="es-flashcards">' + (b.data.items || []).map(function (it, i) {
        return '<button type="button" class="es-flip" aria-label="Flashcard ' + (i + 1) + ', select to flip"><span class="es-flip-inner">' +
          '<span class="es-flip-face is-front">' + clean(it.front) + '</span><span class="es-flip-face is-back">' + clean(it.back) + '</span></span></button>';
      }).join('') + '</div>';
    },
    mount: function (el) {
      qsa(el, '.es-flip').forEach(function (c) { c.addEventListener('click', function () { c.classList.toggle('is-flipped'); }); });
    }
  };

  B.labeled = {
    view: function (b, ctx) {
      var d = b.data;
      return '<div class="es-labeled"><div class="es-labeled-stage">' + img(d.src, d.alt, 'es-img', ctx) + (d.items || []).map(function (it, i) {
        return '<button type="button" class="es-marker" style="left:' + Number(it.x || 50) + '%;top:' + Number(it.y || 50) + '%" data-i="' + i + '" aria-expanded="false" aria-label="' + esc((i + 1) + '. ' + (it.title || '')) + '">' + (i + 1) + '</button>';
      }).join('') + '<div class="es-marker-pop" hidden role="dialog"></div></div></div>';
    },
    mount: function (el, b) {
      var items = b.data.items || [];
      var pop = el.querySelector('.es-marker-pop');
      var markers = qsa(el, '.es-marker');
      var current = -1;
      var close = function () { pop.hidden = true; markers.forEach(function (m) { m.setAttribute('aria-expanded', 'false'); m.classList.remove('is-active'); }); if (markers[current]) markers[current].focus(); current = -1; };
      markers.forEach(function (m, i) {
        m.addEventListener('click', function () {
          if (current === i) return close();
          current = i;
          var it = items[i];
          markers.forEach(function (x) { x.classList.remove('is-active'); x.setAttribute('aria-expanded', 'false'); });
          m.classList.add('is-active', 'is-visited');
          m.setAttribute('aria-expanded', 'true');
          pop.innerHTML = '<button type="button" class="es-pop-close" aria-label="Close">&times;</button><h4>' + esc(it.title) + '</h4>' + rich(it.body);
          pop.style.left = it.x + '%';
          pop.style.top = it.y + '%';
          pop.className = 'es-marker-pop' + (it.x > 55 ? ' is-left' : '') + (it.y > 60 ? ' is-up' : '');
          pop.hidden = false;
          pop.querySelector('.es-pop-close').addEventListener('click', close);
        });
      });
      el.addEventListener('keydown', function (e) { if (e.key === 'Escape' && current > -1) close(); });
    }
  };

  B.quiz = {
    view: function (b) {
      var d = b.data;
      var multi = b.variant === 'multiple';
      return '<form class="es-quiz" novalidate><div class="es-kicker">Knowledge check</div>' + rich(d.question, 'es-question') +
        '<fieldset><legend class="es-sr">' + esc(text(d.question)) + '</legend>' + (d.items || []).map(function (it, i) {
          var id = b.id + '-o' + i;
          return '<label class="es-option" for="' + esc(id) + '"><input type="' + (multi ? 'checkbox' : 'radio') + '" name="' + esc(b.id) + '" id="' + esc(id) + '" value="' + i + '"><span class="es-option-mark" aria-hidden="true"></span><span>' + clean(it.text) + '</span></label>';
        }).join('') + '</fieldset>' +
        '<div class="es-feedback" role="status" hidden></div>' +
        '<div class="es-quiz-actions"><button type="submit" class="es-btn" disabled>Submit</button><button type="button" class="es-btn is-ghost es-retry" hidden>Try again</button></div></form>';
    },
    mount: function (el, b) {
      var form = el.querySelector('form');
      var submit = form.querySelector('[type=submit]');
      var retry = form.querySelector('.es-retry');
      var fb = form.querySelector('.es-feedback');
      var inputs = qsa(form, 'input');
      inputs.forEach(function (inp) { inp.addEventListener('change', function () { submit.disabled = !inputs.some(function (x) { return x.checked; }); }); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var items = b.data.items || [];
        var ok = items.every(function (it, i) { return !!it.correct === inputs[i].checked; });
        inputs.forEach(function (x, i) {
          x.disabled = true;
          x.parentNode.classList.toggle('is-right', !!items[i].correct);
          x.parentNode.classList.toggle('is-wrong', x.checked && !items[i].correct);
        });
        fb.className = 'es-feedback ' + (ok ? 'is-correct' : 'is-incorrect');
        fb.innerHTML = '<strong>' + (ok ? 'Correct' : 'Incorrect') + '</strong>' + rich(ok ? b.data.correctFeedback : b.data.incorrectFeedback);
        fb.hidden = false;
        submit.hidden = true;
        retry.hidden = false;
        retry.focus();
      });
      retry.addEventListener('click', function () {
        inputs.forEach(function (x) { x.disabled = false; x.checked = false; x.parentNode.classList.remove('is-right', 'is-wrong'); });
        fb.hidden = true;
        submit.hidden = false;
        submit.disabled = true;
        retry.hidden = true;
        inputs[0] && inputs[0].focus();
      });
    }
  };

  B.sorting = {
    view: function (b) {
      return '<div class="es-sorting"><div class="es-deck"></div><div class="es-piles cols-' + Math.min((b.data.piles || []).length, 4) + '">' + (b.data.piles || []).map(function (p, i) {
        return '<button type="button" class="es-pile" data-p="' + i + '"><span>' + esc(p.text) + '</span><b>0</b></button>';
      }).join('') + '</div><div class="es-sort-status" role="status"></div></div>';
    },
    mount: function (el, b) {
      var items = b.data.items || [];
      var piles = qsa(el, '.es-pile');
      var deckEl = el.querySelector('.es-deck');
      var status = el.querySelector('.es-sort-status');
      var deck, counts, missed;
      var reset = function () {
        deck = items.map(function (x, i) { return i; }).sort(function () { return Math.random() - 0.5; });
        counts = piles.map(function () { return 0; });
        missed = {};
        piles.forEach(function (p) { p.querySelector('b').textContent = '0'; p.disabled = false; });
        draw();
      };
      var draw = function () {
        if (!deck.length) {
          var right = items.length - Object.keys(missed).length;
          deckEl.innerHTML = '<div class="es-sort-done"><div class="es-done" aria-hidden="true">&#10003;</div><p>You sorted ' + right + ' of ' + items.length + ' cards correctly first time.</p><button type="button" class="es-btn is-ghost">Start again</button></div>';
          deckEl.querySelector('button').addEventListener('click', reset);
          piles.forEach(function (p) { p.disabled = true; });
          return;
        }
        deckEl.innerHTML = '<div class="es-sort-card" tabindex="0">' + esc(items[deck[0]].text) + '</div><div class="es-sort-left">' + deck.length + (deck.length === 1 ? ' card' : ' cards') + ' left</div>';
        drag(deckEl.querySelector('.es-sort-card'));
      };
      var sort = function (p) {
        var i = deck.shift();
        var ok = Number(items[i].pile) === p;
        if (ok) { counts[p]++; piles[p].querySelector('b').textContent = counts[p]; }
        else { missed[i] = true; deck.push(i); }
        piles[p].classList.remove('is-ok', 'is-bad');
        void piles[p].offsetWidth;
        piles[p].classList.add(ok ? 'is-ok' : 'is-bad');
        status.textContent = ok ? 'Correct' : 'Not quite. That card goes back in the deck.';
        draw();
      };
      var drag = function (card) {
        card.addEventListener('pointerdown', function (e) {
          var sx = e.clientX, sy = e.clientY, moved = false;
          var at = function (x, y) {
            card.style.visibility = 'hidden';
            var t = document.elementFromPoint(x, y);
            card.style.visibility = '';
            var pile = t && t.closest('.es-pile');
            return pile && el.contains(pile) ? Number(pile.getAttribute('data-p')) : -1;
          };
          var move = function (ev) {
            var dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < 6) return;
            moved = true;
            card.classList.add('is-dragging');
            card.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + Math.max(-8, Math.min(8, dx / 20)) + 'deg)';
            var p = at(ev.clientX, ev.clientY);
            piles.forEach(function (x, k) { x.classList.toggle('is-hover', k === p); });
          };
          var up = function (ev) {
            document.removeEventListener('pointermove', move);
            document.removeEventListener('pointerup', up);
            piles.forEach(function (x) { x.classList.remove('is-hover'); });
            card.classList.remove('is-dragging');
            card.style.transform = '';
            if (!moved) return;
            var p = at(ev.clientX, ev.clientY);
            if (p > -1) sort(p);
          };
          document.addEventListener('pointermove', move);
          document.addEventListener('pointerup', up);
        });
      };
      piles.forEach(function (p, i) { p.addEventListener('click', function () { if (deck.length) sort(i); }); });
      reset();
    }
  };

  B.scenario = {
    view: function (b, ctx) {
      var d = b.data;
      return '<div class="es-scenario"' + (d.background ? ' style="background-image:url(\'' + esc(ctx.media(d.background)) + '\')"' : '') + '><div class="es-scn-stage"></div></div>';
    },
    mount: function (el, b, ctx) {
      var d = b.data;
      var scenes = d.scenes || [];
      var stage = el.querySelector('.es-scn-stage');
      var history = [];
      var show = function (html) {
        stage.innerHTML = html;
        var f = stage.querySelector('[data-focus]');
        if (f) { f.tabIndex = -1; f.focus({ preventScroll: true }); }
      };
      var start = function () {
        history = [];
        show('<div class="es-scn-panel"><h3 data-focus>' + esc(d.title || 'Scenario') + '</h3>' + rich(d.intro) + '<button type="button" class="es-btn">' + esc(d.startLabel || 'Start') + '</button></div>');
        stage.querySelector('button').addEventListener('click', function () { scene(0); });
      };
      var character = function () {
        return d.character ? img(d.character, d.characterName, 'es-scn-character', ctx) : '';
      };
      var bubble = function (html) {
        return '<div class="es-scn-bubble">' + (d.characterName ? '<div class="es-kicker">' + esc(d.characterName) + '</div>' : '') + '<div data-focus>' + clean(html) + '</div></div>';
      };
      var scene = function (i) {
        var s = scenes[i];
        if (!s) return end('success');
        var choices = s.choices || [];
        var done = s.end || !choices.length;
        show('<div class="es-scn-scene">' + character() + '<div class="es-scn-talk">' + bubble(s.text) +
          (done ? '<button type="button" class="es-btn es-scn-next">Continue</button>' :
            '<div class="es-scn-choices">' + choices.map(function (c, k) { return '<button type="button" class="es-scn-choice" data-k="' + k + '">' + esc(c.text) + '</button>'; }).join('') + '</div>') +
          '</div></div>');
        if (done) {
          stage.querySelector('.es-scn-next').addEventListener('click', function () { end(s.end || (i + 1 < scenes.length ? null : 'success'), i); });
          return;
        }
        qsa(stage, '.es-scn-choice').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var c = choices[Number(btn.getAttribute('data-k'))];
            history.push(i);
            var next = function () {
              var target = c.goto ? scenes.findIndex(function (x) { return x.id === c.goto; }) : i + 1;
              scene(target < 0 ? i + 1 : target);
            };
            if (!has(c.reply)) return next();
            show('<div class="es-scn-scene">' + character() + '<div class="es-scn-talk"><div class="es-scn-you">' + esc(c.text) + '</div>' + bubble(c.reply) +
              '<button type="button" class="es-btn es-scn-next">Continue</button></div></div>');
            stage.querySelector('.es-scn-next').addEventListener('click', next);
          });
        });
      };
      var end = function (kind, i) {
        if (!kind) return scene(i + 1);
        var ok = kind !== 'retry';
        show('<div class="es-scn-panel"><div class="es-done' + (ok ? '' : ' is-retry') + '" aria-hidden="true">' + (ok ? '&#10003;' : '&#8635;') + '</div><h3 data-focus>' +
          esc(ok ? (d.successTitle || 'Well done') : (d.retryTitle || 'Try again')) + '</h3>' + rich(ok ? d.successBody : d.retryBody) +
          '<button type="button" class="es-btn' + (ok ? ' is-ghost' : '') + '">' + (ok ? 'Start again' : 'Try again') + '</button></div>');
        stage.querySelector('button').addEventListener('click', function () {
          if (ok) return start();
          var last = history.pop();
          scene(last === undefined ? 0 : last);
        });
      };
      start();
    }
  };

  // ---------------------------------------------------------------------------
  // course player
  // ---------------------------------------------------------------------------
  P.fonts = {
    lato: "'Lato', 'Segoe UI', Roboto, Arial, sans-serif",
    merriweather: "'Merriweather', Georgia, serif",
    sourcesans: "'Source Sans 3', 'Segoe UI', Roboto, Arial, sans-serif",
    poppins: "'Poppins', 'Segoe UI', Roboto, Arial, sans-serif"
  };

  P.themeStyle = function (course) {
    var t = course.theme || {};
    return '--es-accent:' + (t.accent || '#6c4cf5') + ';--es-font:' + (P.fonts[t.font] || P.fonts.lato) + ';';
  };

  /** Renders a list of blocks into a container and wires up their behaviour */
  P.renderBlocks = function (container, blocks, ctx) {
    container.innerHTML = blocks.map(function (b) {
      var def = B[b.type];
      var inner = '';
      try { inner = def ? def.view(b, ctx) : ''; } catch (e) { inner = ''; console.error('eScript block', b.type, e); }
      return '<section class="es-block es-b-' + esc(b.type) + (b.spacing ? ' sp-' + esc(b.spacing) : '') + (b.bg ? ' bg-' + esc(b.bg) : '') + '" data-id="' + esc(b.id) + '"><div class="es-wrap">' + inner + '</div></section>';
    }).join('');
    qsa(container, '.es-block').forEach(function (el, i) {
      var b = blocks[i];
      var def = B[b.type];
      if (def && def.mount) { try { def.mount(el, b, ctx); } catch (e) { console.error('eScript block', b.type, e); } }
    });
    // "Continue" dividers hide everything below them until clicked
    var gates = qsa(container, '.es-continue-btn');
    var lock = function () {
      var hiding = false;
      qsa(container, '.es-block').forEach(function (el) {
        el.hidden = hiding;
        var btn = el.querySelector('.es-continue-btn');
        if (btn && !btn.classList.contains('is-done')) hiding = true;
      });
      if (ctx.onGate) ctx.onGate(hiding);
    };
    gates.forEach(function (btn) {
      btn.addEventListener('click', function () {
        btn.classList.add('is-done');
        btn.parentNode.hidden = true;
        lock();
        var next = btn.closest('.es-block').nextElementSibling;
        if (next) next.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    lock();
  };

  /**
   * Mounts a full course: cover page, lesson sidebar and lessons.
   * opts.media(ref) -> url, opts.storageKey, opts.lessonId, opts.onExit
   */
  P.mount = function (root, course, opts) {
    opts = opts || {};
    var ctx = { media: opts.media || function (x) { return x; } };
    var lessons = course.lessons || [];
    var key = opts.storageKey || ('escript-progress-' + course.id);
    var progress = {};
    try { progress = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { progress = {}; }
    var save = function () { try { localStorage.setItem(key, JSON.stringify(progress)); } catch (e) {} };
    var done = function () { return lessons.filter(function (l) { return progress[l.id]; }).length; };

    root.classList.add('es-player');
    root.setAttribute('style', P.themeStyle(course));

    var nav = function () {
      var pct = lessons.length ? Math.round(done() / lessons.length * 100) : 0;
      return '<aside class="es-side" aria-label="Lessons"><div class="es-side-head"><button type="button" class="es-side-home">' + esc(course.title) + '</button>' +
        '<div class="es-side-progress"><span style="width:' + pct + '%"></span></div><div class="es-side-pct">' + pct + '% complete</div></div>' +
        '<ol class="es-side-list">' + lessons.map(function (l, i) {
          return '<li><a href="#" data-l="' + esc(l.id) + '" class="' + (progress[l.id] ? 'is-done' : '') + '"><span class="es-side-num">' + (progress[l.id] ? '&#10003;' : i + 1) + '</span>' + esc(l.title || 'Lesson ' + (i + 1)) + '</a></li>';
        }).join('') + '</ol></aside>';
    };

    var bind = function () {
      qsa(root, '[data-l]').forEach(function (a) {
        a.addEventListener('click', function (e) { e.preventDefault(); lesson(a.getAttribute('data-l')); });
      });
      var home = root.querySelector('.es-side-home');
      if (home) home.addEventListener('click', cover);
      var toggle = root.querySelector('.es-menu-toggle');
      if (toggle) toggle.addEventListener('click', function () { root.classList.toggle('is-menu-open'); });
      if (opts.onExit) qsa(root, '.es-exit').forEach(function (b) { b.addEventListener('click', opts.onExit); });
    };

    var exitBtn = opts.onExit ? '<button type="button" class="es-exit">Exit preview</button>' : '';

    var cover = function () {
      var first = lessons[0];
      var resume = lessons.filter(function (l) { return !progress[l.id]; })[0] || first;
      root.innerHTML = '<div class="es-cover">' + exitBtn +
        '<header class="es-cover-hero"' + (course.cover ? ' style="background-image:url(\'' + esc(ctx.media(course.cover)) + '\')"' : '') + '><div class="es-cover-inner">' +
          '<h1>' + esc(course.title) + '</h1>' + rich(course.description, 'es-cover-desc') +
          (first ? '<button type="button" class="es-btn is-big" data-l="' + esc(resume.id) + '">' + (done() ? 'Resume course' : 'Start course') + '</button>' : '') +
        '</div></header>' +
        '<div class="es-cover-lessons"><div class="es-cover-progress">' + done() + ' of ' + lessons.length + ' lessons complete</div><ol>' + lessons.map(function (l, i) {
          return '<li><a href="#" data-l="' + esc(l.id) + '"><span class="es-side-num' + (progress[l.id] ? ' is-done' : '') + '">' + (progress[l.id] ? '&#10003;' : i + 1) + '</span>' + esc(l.title) + '</a></li>';
        }).join('') + '</ol></div></div>';
      bind();
      root.scrollTop = 0;
      window.scrollTo(0, 0);
      if (opts.onNavigate) opts.onNavigate(null);
    };

    var lesson = function (id) {
      var i = lessons.findIndex(function (l) { return l.id === id; });
      if (i < 0) return cover();
      var l = lessons[i];
      var next = lessons[i + 1];
      root.classList.remove('is-menu-open');
      root.innerHTML = '<div class="es-shell">' + nav() + '<main class="es-lesson" tabindex="-1">' +
        '<div class="es-topline"><button type="button" class="es-menu-toggle" aria-label="Show lessons">&#9776;</button>' + exitBtn + '</div>' +
        '<header class="es-lesson-head"><div class="es-wrap"><div class="es-kicker">Lesson ' + (i + 1) + ' of ' + lessons.length + '</div><h1>' + esc(l.title) + '</h1>' + rich(l.intro, 'es-lesson-intro') + '</div></header>' +
        '<div class="es-blocks"></div>' +
        '<footer class="es-lesson-foot"><div class="es-wrap">' + (next
          ? '<button type="button" class="es-btn is-big es-next" data-l="' + esc(next.id) + '">Continue: ' + esc(next.title) + '</button>'
          : '<div class="es-finish"><div class="es-done" aria-hidden="true">&#10003;</div><h2>You\'ve reached the end</h2><button type="button" class="es-btn is-ghost es-back-cover">Back to start</button></div>') +
        '</div></footer></main></div>';
      var blocksEl = root.querySelector('.es-blocks');
      var foot = root.querySelector('.es-lesson-foot');
      ctx.onGate = function (locked) { foot.hidden = locked; if (!locked) markDone(); };
      P.renderBlocks(blocksEl, l.blocks || [], ctx);
      function markDone() {
        if (progress[l.id]) return;
        progress[l.id] = true;
        save();
        var a = root.querySelector('.es-side-list [data-l="' + l.id + '"]');
        if (a) { a.classList.add('is-done'); a.querySelector('.es-side-num').innerHTML = '&#10003;'; }
        var pct = Math.round(done() / lessons.length * 100);
        root.querySelector('.es-side-progress span').style.width = pct + '%';
        root.querySelector('.es-side-pct').textContent = pct + '% complete';
      }
      var back = root.querySelector('.es-back-cover');
      if (back) back.addEventListener('click', cover);
      var current = root.querySelector('.es-side-list [data-l="' + l.id + '"]');
      if (current) current.setAttribute('aria-current', 'page');
      bind();
      var main = root.querySelector('.es-lesson');
      main.scrollTop = 0;
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
      if (opts.onNavigate) opts.onNavigate(l.id);
    };

    if (opts.lessonId) lesson(opts.lessonId); else cover();
    return { cover: cover, lesson: lesson };
  };
})();
