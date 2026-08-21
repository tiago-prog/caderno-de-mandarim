const state = {
  words: [], texts: [], view: 'dashboard',
  streakCount: 0,
  stats: { wordsReviewedToday: 0, wordsReviewedThisWeek: 0 }
};

const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
function now(){ return Date.now(); }

function showToast(msg){
  const t = $('#toast');
  t.textContent = msg;

  t.classList.add('show');
  clearTimeout(showToast._h);

  showToast._h = setTimeout(() => t.classList.remove('show'), 2600);
}

$$('.navitem').forEach(item => {
  item.addEventListener('click', () => {
    $$('.navitem').forEach(i => i.classList.remove('active'));

    item.classList.add('active');

    const view = item.dataset.view;

    state.view = view;

    $$('.view').forEach(v => v.classList.remove('active'));

    $('#view-' + view).classList.add('active');
  });
});