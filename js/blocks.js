/* eScript Studio — block catalog: defaults, styles and in-place editors */
(function () {
  'use strict';

  var P = window.EScriptPlayer;
  var esc = P.esc;
  var C = (window.EBlocks = {});

  /**
   * Editing helpers. Paths are relative to block.data, e.g. "items.2.title".
   * Editors reuse the player's CSS classes so the canvas looks like the course.
   */
  C.helpers = function (block, media) {
    var get = function (path) {
      return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, block.data);
    };
    var h = {
      get: get,
      plain: function (path, ph, cls, tag) {
        tag = tag || 'div';
        return '<' + tag + ' class="ed-f is-plain ' + (cls || '') + '" contenteditable="true" spellcheck="true" data-path="' + esc(path) + '" data-ph="' + esc(ph) + '" role="textbox" aria-label="' + esc(ph) + '">' + esc(get(path) || '') + '</' + tag + '>';
      },
      rich: function (path, ph, cls) {
        return '<div class="ed-f is-rich ' + (cls || '') + '" contenteditable="true" spellcheck="true" data-path="' + esc(path) + '" data-ph="' + esc(ph) + '" role="textbox" aria-multiline="true" aria-label="' + esc(ph) + '">' + P.clean(get(path) || '') + '</div>';
      },
      image: function (path, label, cls) {
        var src = get(path);
        return '<div class="ed-img ' + (src ? '' : 'is-empty ') + (cls || '') + '" data-img="' + esc(path) + '">' +
          (src ? '<img src="' + esc(media(src)) + '" alt="">' : '') +
          '<button type="button" class="ed-img-pick" data-pick="' + esc(path) + '">' + (src ? '&#8635; Replace ' : '+ Add ') + esc((label || 'image').toLowerCase()) + '</button>' +
          (src ? '<button type="button" class="ed-img-remove" data-unpick="' + esc(path) + '" aria-label="Remove ' + esc(label || 'image') + '">&times;</button>' : '') +
        '</div>';
      },
      /** Repeating items with remove buttons and an "Add" button */
      items: function (key, label, fn, opts) {
        opts = opts || {};
        var list = get(key) || [];
        return '<div class="ed-items ' + (opts.cls || '') + '">' + list.map(function (item, i) {
          return '<div class="ed-item ' + (opts.itemCls || '') + '" data-items="' + esc(key) + '" data-i="' + i + '">' +
            '<div class="ed-item-tools">' +
              (i > 0 ? '<button type="button" class="ed-mini" data-move-item="' + esc(key) + '" data-i="' + i + '" data-dir="-1" title="Move up" aria-label="Move ' + esc(label) + ' ' + (i + 1) + ' up">&#8593;</button>' : '') +
              '<button type="button" class="ed-mini is-danger" data-remove="' + esc(key) + '" data-i="' + i + '" title="Remove" aria-label="Remove ' + esc(label) + ' ' + (i + 1) + '">&times;</button>' +
            '</div>' + fn(item, i, key + '.' + i) + '</div>';
        }).join('') + '</div>' +
        '<button type="button" class="ed-add" data-add="' + esc(key) + '">+ Add ' + esc(label.toLowerCase()) + '</button>';
      },
      select: function (path, choices, label) {
        var v = get(path);
        return '<select class="ed-select" data-path="' + esc(path) + '" aria-label="' + esc(label) + '">' + choices.map(function (c) {
          return '<option value="' + esc(c[0]) + '"' + (String(v) === String(c[0]) ? ' selected' : '') + '>' + esc(c[1]) + '</option>';
        }).join('') + '</select>';
      }
    };
    return h;
  };

  // ---------------------------------------------------------------------------
  // catalog
  // ---------------------------------------------------------------------------
  var IMG = function () { return { src: '', alt: '' }; };

  C.list = [
    // ---- text
    { type: 'text', group: 'Text', name: 'Text', icon: 'T', desc: 'Paragraphs, headings or two columns',
      variants: [['paragraph', 'Paragraph'], ['heading-paragraph', 'Heading and paragraph'], ['heading', 'Heading'], ['subheading', 'Subheading'], ['columns', 'Two columns']],
      variant: 'heading-paragraph',
      data: function () { return { heading: 'Heading', body: '<p>Start writing here. Select text to make it bold, italic or a link.</p>', body2: '<p>Second column.</p>' }; },
      edit: function (b, h) {
        var v = b.variant;
        if (v === 'heading') return h.plain('heading', 'Heading', 'es-h2', 'h2');
        if (v === 'subheading') return h.plain('heading', 'Subheading', 'es-h3', 'h3');
        if (v === 'columns') return '<div class="es-columns">' + h.rich('body', 'Left column') + h.rich('body2', 'Right column') + '</div>';
        return (v === 'heading-paragraph' ? h.plain('heading', 'Heading', 'es-h2', 'h2') : '') + h.rich('body', 'Write something');
      } },
    { type: 'statement', group: 'Text', name: 'Statement', icon: '!', desc: 'One key message in large type',
      variants: [['a', 'Lines above and below'], ['b', 'Accent bar'], ['c', 'Filled card'], ['d', 'Note']], variant: 'a',
      data: function () { return { text: '<p>Clarity is kindness: say what you need, and by when.</p>' }; },
      edit: function (b, h) {
        return '<div class="es-statement is-' + esc(b.variant) + '">' + (b.variant === 'd' ? '<span class="es-statement-icon">!</span>' : '') + h.rich('text', 'Your statement', 'es-statement-text') + '</div>';
      } },
    { type: 'quote', group: 'Text', name: 'Quote', icon: '“', desc: 'A quote with name, role and photo',
      variants: [['plain', 'Plain'], ['card', 'Card'], ['image', 'Over a background image']], variant: 'card',
      data: function () { return { text: '<p>The single biggest problem in communication is the illusion that it has taken place.</p>', name: 'George Bernard Shaw', role: 'Playwright', avatar: '', background: '' }; },
      edit: function (b, h) {
        return '<figure class="es-quote is-' + esc(b.variant) + '"><div class="es-quote-inner"><span class="es-quote-mark">&ldquo;</span>' +
          h.rich('text', 'Quote', 'ed-quote-text') +
          '<figcaption>' + h.image('avatar', 'Photo', 'is-avatar') + '<span>' + h.plain('name', 'Name', 'ed-strong') + h.plain('role', 'Role', 'ed-em') + '</span></figcaption>' +
          (b.variant === 'image' ? '<div class="ed-bg-pick">' + h.image('background', 'Background', 'is-small') + '</div>' : '') +
          '</div></figure>';
      } },
    { type: 'list', group: 'Text', name: 'List', icon: '•', desc: 'Numbered, bulleted or checkbox list',
      variants: [['bulleted', 'Bulleted'], ['numbered', 'Numbered'], ['checkbox', 'Checkbox']], variant: 'bulleted',
      data: function () { return { items: [{ text: '<p>First point</p>' }, { text: '<p>Second point</p>' }, { text: '<p>Third point</p>' }] }; },
      item: { items: function () { return { text: '' }; } },
      edit: function (b, h) {
        var v = b.variant;
        return h.items('items', 'Item', function (it, i, p) {
          var marker = v === 'numbered' ? '<span class="es-list-marker">' + (i + 1) + '</span>' : v === 'checkbox' ? '<span class="ed-box"></span>' : '<span class="es-list-marker"></span>';
          return '<div class="es-list is-' + esc(v) + ' ed-list-row">' + marker + h.rich(p + '.text', 'List item') + '</div>';
        });
      } },
    { type: 'button', group: 'Text', name: 'Button', icon: '▸', desc: 'A link button with optional text',
      data: function () { return { text: '<p>Want to go further?</p>', label: 'Read the guide', url: 'https://' }; },
      edit: function (b, h) {
        return '<div class="es-button-block">' + h.rich('text', 'Text above the button') +
          '<div class="ed-btn-edit"><span class="es-btn">' + h.plain('label', 'Button label', 'ed-inline') + '</span>' +
          '<label class="ed-url">Link ' + h.plain('url', 'https://…', 'ed-inline') + '</label></div></div>';
      } },

    // ---- media
    { type: 'image', group: 'Images and media', name: 'Image', icon: '▣', desc: 'Centred, full width or beside text',
      variants: [['centered', 'Centred'], ['full', 'Full width'], ['text-right', 'Image left, text right'], ['text-left', 'Text left, image right']], variant: 'centered',
      data: function () { return { src: '', alt: '', caption: '', text: '<p>Text beside the image.</p>' }; },
      edit: function (b, h) {
        var fig = '<figure class="es-figure">' + h.image('src', 'Image') + h.plain('alt', 'Alt text (describe the image)', 'ed-alt') + h.rich('caption', 'Caption (optional)', 'ed-caption') + '</figure>';
        if (b.variant === 'text-left' || b.variant === 'text-right') return '<div class="es-image-text is-' + esc(b.variant) + '">' + fig + h.rich('text', 'Text') + '</div>';
        return '<div class="es-image is-' + esc(b.variant) + '">' + fig + '</div>';
      } },
    { type: 'gallery', group: 'Images and media', name: 'Gallery', icon: '▦', desc: 'Image carousel or grid',
      variants: [['carousel', 'Carousel'], ['grid', 'Grid']], variant: 'carousel',
      options: [{ key: 'columns', label: 'Grid columns', choices: [[2, '2'], [3, '3'], [4, '4']] }],
      data: function () { return { columns: 3, items: [IMG(), IMG(), IMG()].map(function (x) { x.caption = ''; return x; }) }; },
      item: { items: function () { return { src: '', alt: '', caption: '' }; } },
      edit: function (b, h) {
        return h.items('items', 'Image', function (it, i, p) {
          return h.image(p + '.src', 'Image') + h.plain(p + '.alt', 'Alt text', 'ed-alt') + h.rich(p + '.caption', 'Caption', 'ed-caption');
        }, { cls: 'ed-grid cols-' + esc(b.data.columns || 3) });
      } },
    { type: 'video', group: 'Images and media', name: 'Video', icon: '▶', desc: 'YouTube, Vimeo or an uploaded video',
      data: function () { return { url: '', src: '', caption: '' }; },
      edit: function (b, h, ctx) {
        var preview = (b.data.url || b.data.src) ? P.blocks.video.view(b, ctx) : '<div class="ed-video-empty">Paste a YouTube or Vimeo link, or upload a video file</div>';
        return '<div class="ed-video">' + preview + '</div>' +
          '<label class="ed-url">Video link ' + h.plain('url', 'https://www.youtube.com/watch?v=…', 'ed-inline') + '</label>' +
          '<div class="ed-row"><button type="button" class="ed-add" data-pick="src" data-accept="video/*">' + (b.data.src ? '&#8635; Replace uploaded video' : '+ Upload a video file') + '</button></div>' +
          h.rich('caption', 'Caption (optional)', 'ed-caption');
      } },

    // ---- interactive
    { type: 'tabs', group: 'Interactive', name: 'Tabs', icon: '⫧', desc: 'Content in switchable tabs',
      data: function () { return { items: [{ title: 'Plan', body: '<p>Block time at the start of each week.</p>', src: '', alt: '' }, { title: 'Coach', body: '<p>Ask before you tell.</p>', src: '', alt: '' }, { title: 'Follow through', body: '<p>Close the loop on every commitment.</p>', src: '', alt: '' }] }; },
      item: { items: function () { return { title: 'New tab', body: '', src: '', alt: '' }; } },
      edit: function (b, h) {
        return '<div class="es-tabs"><div class="es-tablist">' + (b.data.items || []).map(function (it, i) {
          return '<span class="es-tab' + (i ? '' : ' is-active') + '" data-ed-tab="' + i + '">' + esc(it.title || 'Tab ' + (i + 1)) + '</span>';
        }).join('') + '</div>' + h.items('items', 'Tab', function (it, i, p) {
          return '<div class="ed-label">Tab ' + (i + 1) + '</div>' + h.plain(p + '.title', 'Tab title', 'ed-strong') + h.rich(p + '.body', 'Tab content') + h.image(p + '.src', 'Image', 'is-small');
        }, { cls: 'ed-tabpanels' }) + '</div>';
      } },
    { type: 'accordion', group: 'Interactive', name: 'Accordion', icon: '≡', desc: 'Expandable sections',
      data: function () { return { items: [{ title: 'Goal', body: '<p>What do you want to achieve?</p>', src: '', alt: '' }, { title: 'Reality', body: '<p>Where are you now?</p>', src: '', alt: '' }, { title: 'Options', body: '<p>What could you do?</p>', src: '', alt: '' }] }; },
      item: { items: function () { return { title: 'New section', body: '', src: '', alt: '' }; } },
      edit: function (b, h) {
        return '<div class="es-accordion">' + h.items('items', 'Section', function (it, i, p) {
          return '<div class="es-acc-item ed-acc"><div class="es-acc-head">' + h.plain(p + '.title', 'Section title') + '<i></i></div><div class="es-acc-body">' + h.rich(p + '.body', 'Section content') + h.image(p + '.src', 'Image', 'is-small') + '</div></div>';
        }) + '</div>';
      } },
    { type: 'process', group: 'Interactive', name: 'Process', icon: '→', desc: 'Step-by-step walkthrough',
      data: function () { return { introTitle: 'Weekly planning in four steps', introBody: '<p>Use this routine every Monday.</p>', startLabel: 'Start', items: [{ title: 'Review last week', body: '<p>What landed and what slipped?</p>', src: '', alt: '' }, { title: 'Set three priorities', body: '<p>No more than three outcomes.</p>', src: '', alt: '' }, { title: 'Assign owners', body: '<p>One named owner each.</p>', src: '', alt: '' }], summaryTitle: 'You’re ready', summaryBody: '<p>Repeat weekly until it’s a habit.</p>' }; },
      item: { items: function () { return { title: 'New step', body: '', src: '', alt: '' }; } },
      edit: function (b, h) {
        return '<div class="ed-stack"><div class="es-pcard is-active is-center ed-pcard"><div class="ed-label">Intro</div>' + h.plain('introTitle', 'Intro title', 'ed-h3', 'h3') + h.rich('introBody', 'Intro text') + '<span class="es-btn">' + h.plain('startLabel', 'Start', 'ed-inline') + '</span></div>' +
          h.items('items', 'Step', function (it, i, p) {
            return '<div class="es-pcard is-active ed-pcard"><div class="es-kicker">Step ' + (i + 1) + '</div>' + h.plain(p + '.title', 'Step title', 'ed-h3', 'h3') + h.rich(p + '.body', 'Step text') + h.image(p + '.src', 'Image', 'is-small') + '</div>';
          }) +
          '<div class="es-pcard is-active is-center ed-pcard"><div class="ed-label">Summary</div>' + h.plain('summaryTitle', 'Summary title', 'ed-h3', 'h3') + h.rich('summaryBody', 'Summary text') + '</div></div>';
      } },
    { type: 'timeline', group: 'Interactive', name: 'Timeline', icon: '┇', desc: 'Dated events on a line',
      data: function () { return { items: [{ date: 'Week 1', title: 'Meet the team', body: '<p>One-to-ones with everyone.</p>', src: '', alt: '' }, { date: 'Month 1', title: 'Learn the numbers', body: '<p>Targets and pipeline.</p>', src: '', alt: '' }, { date: 'Day 90', title: 'Share your plan', body: '<p>Your next two quarters.</p>', src: '', alt: '' }] }; },
      item: { items: function () { return { date: '', title: 'New event', body: '', src: '', alt: '' }; } },
      edit: function (b, h) {
        return '<div class="es-timeline ed-timeline">' + h.items('items', 'Event', function (it, i, p) {
          return '<span class="es-tl-dot"></span>' + h.plain(p + '.date', 'Date', 'es-kicker') + '<div class="es-card">' + h.plain(p + '.title', 'Event title', 'ed-h3', 'h3') + h.rich(p + '.body', 'Event text') + h.image(p + '.src', 'Image', 'is-small') + '</div>';
        }) + '</div>';
      } },
    { type: 'flashcards', group: 'Interactive', name: 'Flashcards', icon: '⇄', desc: 'Cards that flip to reveal the back',
      data: function () { return { items: [{ front: '<p>GROW</p>', back: '<p>Goal, Reality, Options, Will</p>' }, { front: '<p>SMART</p>', back: '<p>Specific, Measurable, Achievable, Relevant, Time-bound</p>' }, { front: '<p>RACI</p>', back: '<p>Responsible, Accountable, Consulted, Informed</p>' }] }; },
      item: { items: function () { return { front: '', back: '' }; } },
      edit: function (b, h) {
        return h.items('items', 'Card', function (it, i, p) {
          return '<div class="ed-flash"><div class="es-flip-face is-front ed-face">' + h.rich(p + '.front', 'Front') + '</div><div class="es-flip-face is-back ed-face">' + h.rich(p + '.back', 'Back') + '</div></div>';
        }, { cls: 'ed-grid cols-3' });
      } },
    { type: 'labeled', group: 'Interactive', name: 'Labeled graphic', icon: '⊕', desc: 'An image with markers that reveal text',
      data: function () { return { src: '', alt: '', items: [{ title: 'First marker', body: '<p>Describe this part.</p>', x: 30, y: 40 }, { title: 'Second marker', body: '<p>Describe this part.</p>', x: 65, y: 60 }] }; },
      item: { items: function () { return { title: 'New marker', body: '', x: 50, y: 50 }; } },
      edit: function (b, h, ctx) {
        var d = b.data;
        var stage = d.src
          ? '<div class="es-labeled-stage ed-stage" data-stage="1"><img class="es-img" src="' + esc(ctx.media(d.src)) + '" alt="">' + (d.items || []).map(function (it, i) {
            return '<span class="es-marker ed-marker" data-marker="' + i + '" style="left:' + Number(it.x) + '%;top:' + Number(it.y) + '%" title="Drag to move">' + (i + 1) + '</span>';
          }).join('') + '</div><div class="ed-hint">Drag the numbered markers to position them.</div>'
          : '';
        var pick = d.src
          ? '<div class="ed-row is-center"><button type="button" class="ed-btn is-small is-outline" data-pick="src">&#8635; Replace image</button></div>'
          : h.image('src', 'Image');
        return stage + pick + h.plain('alt', 'Alt text', 'ed-alt') +
          h.items('items', 'Marker', function (it, i, p) {
            return '<div class="ed-marker-row"><span class="es-side-num">' + (i + 1) + '</span><div>' + h.plain(p + '.title', 'Marker title', 'ed-strong') + h.rich(p + '.body', 'Marker text') + '</div></div>';
          });
      } },

    // ---- knowledge check
    { type: 'quiz', group: 'Knowledge check', name: 'Multiple choice', icon: '?', desc: 'A question with one or more right answers',
      variants: [['single', 'One right answer'], ['multiple', 'Several right answers']], variant: 'single',
      data: function () { return { question: '<p>Which habit builds capability fastest?</p>', items: [{ text: '<p>Telling people what to do</p>', correct: false }, { text: '<p>Asking good questions</p>', correct: true }, { text: '<p>Doing it yourself</p>', correct: false }], correctFeedback: '<p>Yes. Questions build thinking.</p>', incorrectFeedback: '<p>Not quite. Try asking instead of telling.</p>' }; },
      item: { items: function () { return { text: '', correct: false }; } },
      edit: function (b, h) {
        var multi = b.variant === 'multiple';
        return '<div class="es-quiz"><div class="es-kicker">Knowledge check</div>' + h.rich('question', 'Question', 'es-question') +
          h.items('items', 'Answer', function (it, i, p) {
            return '<div class="es-option ed-option' + (it.correct ? ' is-right' : '') + '"><button type="button" class="ed-correct' + (multi ? ' is-multi' : '') + '" data-correct="' + i + '" aria-pressed="' + (it.correct ? 'true' : 'false') + '" title="Mark as correct" aria-label="Answer ' + (i + 1) + ' is correct">&#10003;</button>' + h.rich(p + '.text', 'Answer') + '</div>';
          }) +
          '<div class="ed-feedback"><div class="es-feedback is-correct"><strong>Correct feedback</strong>' + h.rich('correctFeedback', 'Shown when right') + '</div>' +
          '<div class="es-feedback is-incorrect"><strong>Incorrect feedback</strong>' + h.rich('incorrectFeedback', 'Shown when wrong') + '</div></div></div>';
      } },
    { type: 'sorting', group: 'Knowledge check', name: 'Sorting activity', icon: '☷', desc: 'Drag cards onto the right pile',
      data: function () { return { piles: [{ text: 'Do now' }, { text: 'Schedule' }], items: [{ text: 'Client escalation due today', pile: 0 }, { text: 'Quarterly team plan', pile: 1 }, { text: 'Server outage', pile: 0 }, { text: 'Learn a new skill', pile: 1 }] }; },
      item: { piles: function () { return { text: 'New pile' }; }, items: function () { return { text: 'New card', pile: 0 }; } },
      edit: function (b, h) {
        var piles = (b.data.piles || []).map(function (p, i) { return [i, p.text || 'Pile ' + (i + 1)]; });
        return '<div class="ed-label">Piles</div>' + h.items('piles', 'Pile', function (it, i, p) {
          return '<div class="es-pile ed-pile">' + h.plain(p + '.text', 'Pile name') + '</div>';
        }, { cls: 'ed-grid cols-' + Math.min(piles.length || 1, 4) }) +
          '<div class="ed-label">Cards</div>' + h.items('items', 'Card', function (it, i, p) {
            return '<div class="ed-sort-card">' + h.plain(p + '.text', 'Card text', 'ed-strong') + '<label class="ed-small">Goes in ' + h.select(p + '.pile', piles, 'Correct pile') + '</label></div>';
          }, { cls: 'ed-grid cols-2' });
      } },
    { type: 'scenario', group: 'Knowledge check', name: 'Scenario', icon: '✉', desc: 'A branching conversation with a character',
      data: function () {
        return { title: 'A missed deadline', intro: '<p>Priya has missed a key deadline. How will you handle it?</p>', startLabel: 'Start', characterName: 'Priya', character: '', background: '',
          scenes: [
            { id: 'start', text: '<p>Hi. You wanted to see me about the report?</p>', end: '', choices: [{ text: 'Yes. Can you walk me through what happened?', reply: '<p>Thanks for asking. The data arrived late and I didn’t flag it.</p>', goto: 'good' }, { text: 'This is the second time. It can’t happen again.', reply: '<p>Oh. OK. Sorry.</p>', goto: 'bad' }] },
            { id: 'good', text: '<p>Next time I’ll raise a flag as soon as something’s at risk.</p>', end: 'success', choices: [] },
            { id: 'bad', text: '<p>Priya looks deflated and doesn’t share what went wrong.</p>', end: 'retry', choices: [] }],
          successTitle: 'Well done', successBody: '<p>Asking first got you the real story.</p>', retryTitle: 'Try again', retryBody: '<p>Leading with blame shut the conversation down.</p>' };
      },
      item: { scenes: function () { return { id: 'scene' + Math.floor(Math.random() * 900 + 100), text: '', end: '', choices: [] }; }, choices: function () { return { text: 'New response', reply: '', goto: '' }; } },
      edit: function (b, h) {
        var d = b.data;
        var targets = [['', 'Next scene']].concat((d.scenes || []).map(function (s) { return [s.id, 'Scene: ' + s.id]; }));
        return '<div class="ed-scenario"><div class="es-scn-panel ed-scn-start"><div class="ed-label">Start screen</div>' + h.plain('title', 'Title', 'ed-h3', 'h3') + h.rich('intro', 'Introduction') + '<span class="es-btn">' + h.plain('startLabel', 'Start', 'ed-inline') + '</span></div>' +
          '<div class="ed-scn-cast">' + h.image('character', 'Character', 'is-small') + '<div>' + h.plain('characterName', 'Character name', 'ed-strong') + '<div class="ed-small">Background</div>' + h.image('background', 'Background', 'is-small') + '</div></div>' +
          h.items('scenes', 'Scene', function (s, i, p) {
            return '<div class="ed-scene"><div class="ed-scene-head"><span class="ed-label">Scene</span>' + h.plain(p + '.id', 'scene id', 'ed-chip') +
              '<label class="ed-small">Ending ' + h.select(p + '.end', [['', 'Not an ending'], ['success', 'Success ending'], ['retry', 'Try-again ending']], 'Ending') + '</label></div>' +
              '<div class="es-scn-bubble">' + h.plain('characterName', 'Character', 'es-kicker') + h.rich(p + '.text', 'What the character says') + '</div>' +
              (s.end ? '' : h.items(p + '.choices', 'Response', function (c, k, cp) {
                return '<div class="ed-choice">' + h.plain(cp + '.text', 'Learner response', 'ed-strong') + h.rich(cp + '.reply', 'Character replies (optional)', 'ed-reply') +
                  '<label class="ed-small">Then go to ' + h.select(cp + '.goto', targets, 'Go to') + '</label></div>';
              })) + '</div>';
          }) +
          '<div class="ed-endings"><div class="es-scn-panel"><div class="ed-label">Success ending</div>' + h.plain('successTitle', 'Title', 'ed-h3', 'h3') + h.rich('successBody', 'Text') + '</div>' +
          '<div class="es-scn-panel"><div class="ed-label">Try-again ending</div>' + h.plain('retryTitle', 'Title', 'ed-h3', 'h3') + h.rich('retryBody', 'Text') + '</div></div></div>';
      } },

    // ---- structure
    { type: 'divider', group: 'Structure', name: 'Divider', icon: '—', desc: 'A line, number, space or Continue button',
      variants: [['line', 'Line'], ['numbered', 'Numbered'], ['dots', 'Dots'], ['space', 'Space'], ['continue', 'Continue button']], variant: 'line',
      data: function () { return { label: '' }; },
      edit: function (b, h) {
        var v = b.variant;
        if (v === 'continue') return '<div class="es-continue"><span class="es-btn">' + h.plain('label', 'Continue', 'ed-inline') + '</span><div class="ed-hint">Learners must select this to see what follows.</div></div>';
        if (v === 'numbered') return '<div class="es-divider is-numbered"><span>' + h.plain('label', '1', 'ed-inline') + '</span></div>';
        return P.blocks.divider.view(b);
      } }
  ];

  C.byType = {};
  C.list.forEach(function (d) { C.byType[d.type] = d; });
  C.groups = ['Text', 'Images and media', 'Interactive', 'Knowledge check', 'Structure'];

  C.create = function (type) {
    var d = C.byType[type];
    return { id: 'b' + P.uid(), type: type, variant: d.variant || '', data: d.data() };
  };

  /** Default for a new item in a list such as "items" or "scenes.0.choices" */
  C.newItem = function (block, key) {
    var d = C.byType[block.type];
    var last = key.split('.').pop();
    var make = d.item && d.item[last];
    return make ? make() : {};
  };
})();
