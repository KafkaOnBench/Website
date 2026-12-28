const nav = document.querySelector('.site-nav');
const button = document.querySelector('.menu-button');

button.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  button.setAttribute('aria-expanded', String(open));
});

// Storage can be unavailable in private browsing; the checklist still works without it.
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* not saved */ } },
};

document.querySelectorAll('.checklist input').forEach((box) => {
  box.checked = store.get(box.id) === '1';
  box.addEventListener('change', () => store.set(box.id, box.checked ? '1' : '0'));
});
