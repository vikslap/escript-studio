/* eScript Studio — sample course that uses every block */
(function () {
  'use strict';

  function svg(body, w, h) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (w || 800) + ' ' + (h || 450) + '">' + body + '</svg>');
  }
  var ART = {
    cover: svg('<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6c4cf5"/><stop offset="1" stop-color="#1d1b2c"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><circle cx="1250" cy="200" r="260" fill="#ff7a59" opacity=".85"/><circle cx="1050" cy="640" r="180" fill="#8b74f7" opacity=".7"/><rect x="180" y="560" width="520" height="40" rx="20" fill="#fff" opacity=".15"/><rect x="180" y="630" width="360" height="40" rx="20" fill="#fff" opacity=".12"/>', 1600, 900),
    desk: svg('<rect width="800" height="450" fill="#efeafe"/><rect y="330" width="800" height="120" fill="#d9d1fb"/><rect x="230" y="110" width="340" height="200" rx="14" fill="#1d1b2c"/><rect x="246" y="126" width="308" height="168" rx="6" fill="#6c4cf5"/><rect x="190" y="310" width="420" height="22" rx="8" fill="#47435e"/><rect x="80" y="262" width="70" height="70" rx="8" fill="#fff"/><rect x="90" y="276" width="50" height="5" fill="#c9c3e6"/><rect x="90" y="290" width="40" height="5" fill="#c9c3e6"/><circle cx="680" cy="250" r="45" fill="#2e9e5b"/><rect x="660" y="282" width="40" height="50" rx="6" fill="#ff7a59"/>'),
    team: svg('<rect width="800" height="450" fill="#fff4ef"/><circle cx="250" cy="190" r="60" fill="#ff7a59"/><rect x="170" y="260" width="160" height="150" rx="70" fill="#ff7a59"/><circle cx="400" cy="170" r="66" fill="#6c4cf5"/><rect x="312" y="246" width="176" height="170" rx="80" fill="#6c4cf5"/><circle cx="550" cy="190" r="60" fill="#1d1b2c"/><rect x="470" y="260" width="160" height="150" rx="70" fill="#1d1b2c"/>'),
    plan: svg('<rect width="800" height="450" fill="#eef6ff"/><rect x="120" y="70" width="560" height="310" rx="16" fill="#fff" stroke="#c9d8ee" stroke-width="4"/><rect x="160" y="120" width="140" height="22" rx="11" fill="#6c4cf5"/><rect x="160" y="170" width="480" height="14" rx="7" fill="#dfe7f3"/><rect x="160" y="200" width="420" height="14" rx="7" fill="#dfe7f3"/><rect x="160" y="250" width="120" height="90" rx="10" fill="#ff7a59"/><rect x="300" y="250" width="120" height="90" rx="10" fill="#8b74f7"/><rect x="440" y="250" width="120" height="90" rx="10" fill="#2e9e5b"/>'),
    office: svg('<defs><linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b74f7"/><stop offset="1" stop-color="#2a2550"/></linearGradient></defs><rect width="800" height="450" fill="url(#o)"/><rect x="40" y="250" width="90" height="200" fill="#1d1b2c" opacity=".6"/><rect x="150" y="190" width="110" height="260" fill="#1d1b2c" opacity=".6"/><rect x="290" y="230" width="80" height="220" fill="#1d1b2c" opacity=".6"/><rect x="560" y="170" width="120" height="280" fill="#1d1b2c" opacity=".6"/><rect x="700" y="240" width="80" height="210" fill="#1d1b2c" opacity=".6"/>'),
    priya: svg('<circle cx="150" cy="120" r="70" fill="#f1c2a0"/><path d="M80 110 Q150 20 220 110 Q210 60 150 50 Q90 60 80 110Z" fill="#2b2020"/><circle cx="125" cy="125" r="7" fill="#2b2020"/><circle cx="175" cy="125" r="7" fill="#2b2020"/><path d="M128 155 Q150 172 172 155" stroke="#9a4b4b" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="40" y="200" width="220" height="300" rx="100" fill="#ff7a59"/><rect x="130" y="180" width="40" height="40" fill="#f1c2a0"/>', 300, 480)
  };

  var id = function (p) { return p + Math.random().toString(36).slice(2, 10); };
  var B = function (type, variant, data, extra) { var b = { id: id('b'), type: type, variant: variant || '', data: data }; for (var k in extra || {}) b[k] = extra[k]; return b; };

  window.ESample = function () {
    var E = window.EBlocks;
    var d = function (type) { return E.byType[type].data(); };
    return {
      id: id('c'),
      title: 'Leading your team',
      description: '<p>Practical habits for first-time managers: plan the week, coach instead of tell, and handle difficult conversations.</p>',
      cover: ART.cover,
      theme: { accent: '#6c4cf5', font: 'lato' },
      lessons: [
        { id: id('l'), title: 'Plan your week', intro: '<p>Great weeks start with a plan your team understands.</p>', blocks: [
          B('text', 'heading-paragraph', { heading: 'Why plan?', body: '<p>Teams that agree priorities on Monday spend <strong>far less time firefighting</strong> by Friday.</p>' }),
          B('image', 'text-right', { src: ART.plan, alt: 'A weekly planning board', caption: '', text: '<p>A visible plan gives everyone the same picture of what matters this week, and what can wait.</p>' }),
          B('statement', 'a', { text: '<p>Clarity is kindness: say what you need, and by when.</p>' }),
          B('process', '', d('process')),
          B('list', 'checkbox', { items: [{ text: '<p>Calendar invite sent</p>' }, { text: '<p>Last week’s results ready</p>' }, { text: '<p>Three priorities drafted</p>' }] }),
          B('divider', 'continue', { label: 'Continue' }),
          B('quiz', 'single', d('quiz'))
        ] },
        { id: id('l'), title: 'Coach, don’t tell', intro: '<p>Questions build capability faster than instructions.</p>', blocks: [
          B('tabs', '', d('tabs')),
          B('accordion', '', d('accordion')),
          B('quote', 'card', { text: '<p>The single biggest problem in communication is the illusion that it has taken place.</p>', name: 'George Bernard Shaw', role: 'Playwright', avatar: '', background: '' }),
          B('flashcards', '', d('flashcards')),
          B('timeline', '', d('timeline')),
          B('gallery', 'grid', { columns: 3, items: [{ src: ART.team, alt: 'Team', caption: '<p>Your team</p>' }, { src: ART.desk, alt: 'Desk', caption: '<p>Your space</p>' }, { src: ART.plan, alt: 'Plan', caption: '<p>Your plan</p>' }] }),
          B('labeled', '', { src: ART.desk, alt: 'A tidy desk', items: [{ title: 'Screen at eye level', body: '<p>Top of the screen in line with your eyes.</p>', x: 50, y: 30 }, { title: 'Notepad', body: '<p>Keep one handy for quick actions.</p>', x: 14, y: 66 }, { title: 'A little green', body: '<p>Plants help focus and mood.</p>', x: 85, y: 56 }] })
        ] },
        { id: id('l'), title: 'Difficult conversations', intro: '<p>Practise a tricky conversation in a safe space.</p>', blocks: [
          B('statement', 'd', { text: '<p>Tip: open with a question, not a verdict.</p>' }),
          B('scenario', '', (function () { var s = d('scenario'); s.character = ART.priya; s.background = ART.office; return s; })()),
          B('sorting', '', d('sorting')),
          B('divider', 'numbered', { label: 'Next' }),
          B('video', '', { url: '', src: '', caption: '<p>Paste a YouTube or Vimeo link here, or upload a video file.</p>' }),
          B('button', '', { text: '<p>Want to go further?</p>', label: 'Read the coaching guide', url: 'https://www.example.com' })
        ] }
      ]
    };
  };
})();
