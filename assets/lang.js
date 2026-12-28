// Switches the pages between English and German.
// The pages are written in English. The German texts are in de.js, next to the English text they replace.
// Anything without a German text simply stays in English.
(() => {
  const root = document.documentElement;
  root.classList.add('js');

  const FIXED = '[lang="zh-CN"], .pinyin, .credits td, br, script, [translate="no"]';
  const units = [];
  let buttons = [];
  let dictionary;

  // Storage can be unavailable in private browsing; the choice then lasts for one page only.
  const saved = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
  const save = (value) => { try { localStorage.setItem('lang', value); } catch { /* not saved */ } };

  // A link such as index.html?lang=de opens the site in German straight away.
  const asked = new URLSearchParams(location.search).get('lang');
  const valid = asked === 'de' || asked === 'en';
  if (valid) save(asked);
  let wanted = (valid ? asked : saved()) === 'de' ? 'de' : 'en';

  function loadGerman() {
    dictionary ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/de.js';
      script.onload = () => resolve(window.siteGerman);
      script.onerror = () => { dictionary = null; reject(new Error('de.js could not be loaded')); };
      document.head.append(script);
    });
    return dictionary;
  }

  // Turns an element into a text key: <1>…</1> stands for a link or bold text, {2} for Chinese text or a line break.
  function encode(el) {
    const tags = [];
    const walk = (node) => [...node.childNodes].map((child) => {
      if (child.nodeType === Node.TEXT_NODE) return child.data;
      if (child.nodeType !== Node.ELEMENT_NODE) return '';
      const n = tags.push(child);
      return child.matches(FIXED) ? `{${n}}` : `<${n}>${walk(child)}</${n}>`;
    }).join('');
    return { key: walk(el).replace(/\s+/g, ' ').trim(), tags };
  }

  function decode(text, tags) {
    const top = document.createDocumentFragment();
    const open = [top];
    for (const part of text.split(/(<\/?\d+>|\{\d+\})/)) {
      const [, close, tag, fixed] = /^(?:<(\/?)(\d+)>|\{(\d+)\})$/.exec(part) || [];
      if (fixed) open[0].append(tags[fixed - 1].cloneNode(true));
      else if (close) open.shift();
      else if (tag) {
        const el = tags[tag - 1].cloneNode(false);
        open[0].append(el);
        open.unshift(el);
      } else open[0].append(part);
    }
    return top;
  }

  function add(key, show) {
    if (/\p{L}/u.test(key)) units.push({ key, show });
  }

  function mark(el, untranslated) {
    if (untranslated) el.lang = 'en';
    else el.removeAttribute('lang');
  }

  function collect(el) {
    if (el.matches(FIXED)) return;
    const texts = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.data.trim());
    if (el.matches('.sources p')) {
      // Source lists change often, so each name is translated on its own.
      texts.forEach((node) => {
        const original = node.data;
        const key = original.replace(/\s+/g, ' ').trim();
        add(key, (text) => { node.data = text ? original.replace(original.trim(), () => text) : original; });
      });
      [...el.children].forEach(collect);
    } else if (texts.length) {
      const { key, tags } = encode(el);
      const original = [...el.childNodes];
      add(key, (text, german) => {
        el.replaceChildren(...(text ? [decode(text, tags)] : original));
        mark(el, german && !text);
      });
    } else {
      [...el.children].forEach(collect);
    }
  }

  function collectAll() {
    collect(document.body);
    document.querySelectorAll('[alt], [aria-label]').forEach((el) => {
      if (el.matches(FIXED)) return;
      const name = el.hasAttribute('alt') ? 'alt' : 'aria-label';
      const original = el.getAttribute(name);
      add(original, (text) => el.setAttribute(name, text || original));
    });
    const title = document.title;
    add(title, (text) => { document.title = text || title; });
  }

  // German texts are longer, so the page would jump without this.
  function keepPlace(change) {
    const spot = scrollY > 0 && document.elementFromPoint(innerWidth / 2, 120)?.closest('h2, h3, p, li, tr, figure, section');
    const before = spot && spot.getBoundingClientRect().top;
    change();
    if (spot) scrollBy({ top: spot.getBoundingClientRect().top - before, behavior: 'instant' });
  }

  function highlight(lang) {
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.lang === lang)));
  }

  async function show(lang) {
    wanted = lang;
    highlight(lang);
    let texts = null;
    if (lang === 'de') {
      try { texts = await loadGerman(); } catch { /* the page stays in English */ }
      // English may have been pressed again while the German texts were loading.
      if (wanted !== 'de') return;
      if (!texts) {
        wanted = 'en';
        highlight('en');
      }
    }
    keepPlace(() => {
      units.forEach((unit) => unit.show(texts?.[unit.key], Boolean(texts)));
      root.lang = texts ? 'de-CH' : 'en';
    });
    root.classList.remove('translating');
  }

  if (wanted === 'de') {
    root.classList.add('translating');
    setTimeout(() => root.classList.remove('translating'), 2500);
    loadGerman().catch(() => {});
  }

  document.addEventListener('DOMContentLoaded', async () => {
    buttons = [...document.querySelectorAll('.lang-switch button')];
    collectAll();
    buttons.forEach((button) => button.addEventListener('click', () => {
      if (button.lang === wanted) return;
      save(button.lang);
      if (asked) try { history.replaceState(null, '', location.pathname + location.hash); } catch { /* local file */ }
      show(button.lang);
    }));
    if (wanted === 'de') {
      await show('de');
      if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    }
  });

  // Coming back with the browser's back button can show an older copy of the page.
  addEventListener('pageshow', (event) => {
    const latest = saved() === 'de' ? 'de' : 'en';
    if (event.persisted && latest !== wanted) show(latest);
  });
})();
