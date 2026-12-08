const API = 'https://api.frankfurter.dev/v1';
const FLAGS = {AUD:'au',BGN:'bg',BRL:'br',CAD:'ca',CHF:'ch',CNY:'cn',CZK:'cz',DKK:'dk',EUR:'eu',GBP:'gb',HKD:'hk',HUF:'hu',IDR:'id',ILS:'il',INR:'in',ISK:'is',JPY:'jp',KRW:'kr',MXN:'mx',MYR:'my',NOK:'no',NZD:'nz',PHP:'ph',PLN:'pl',RON:'ro',SEK:'se',SGD:'sg',THB:'th',TRY:'tr',USD:'us',ZAR:'za'};

const $ = id => document.getElementById(id);
const fromSel = $('fromCur'), toSel = $('toCur'), amountEl = $('amount'), resultEl = $('result');
let rate = null, timer;
let names = {};

const flagUrl = c => `https://flagcdn.com/w80/${FLAGS[c] || 'un'}.png`;
const fmt = n => n.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}).replace(/,/g, '');
const parseAmount = () => parseFloat(amountEl.value.replace(',', '.')) || 0;

function showError(msg) {
  $('rateText').textContent = msg;
  $('rateText').parentElement.classList.add('err');
}

function render() {
  syncPickers();
  $('fromFlag').src = flagUrl(fromSel.value);
  $('toFlag').src = flagUrl(toSel.value);
  renderFavState();
  if (rate === null) return;
  resultEl.textContent = fmt(parseAmount() * rate);
  const shown = rate >= 1 ? rate.toFixed(2) : rate.toFixed(4);
  $('rateText').textContent = `1 ${fromSel.value} = ${shown} ${toSel.value}`;
  $('rateText').parentElement.classList.remove('err');
}

async function loadRate() {
  const from = fromSel.value, to = toSel.value;
  if (from === to) { rate = 1; return render(); }
  try {
    const res = await fetch(`${API}/latest?base=${from}&symbols=${to}`);
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    rate = data.rates[to];
    render();
  } catch (e) {
    rate = null;
    resultEl.textContent = '—';
    showError('Could not load the rate. Check your connection and try again.');
  }
}

async function init() {
  try {
    const res = await fetch(`${API}/currencies`);
    const list = await res.json();
    names = list;
    const options = Object.keys(list).map(c => `<option value="${c}">${c}</option>`).join('');
    fromSel.innerHTML = toSel.innerHTML = options;
  } catch (e) {
    const options = Object.keys(FLAGS).map(c => `<option value="${c}">${c}</option>`).join('');
    fromSel.innerHTML = toSel.innerHTML = options;
  }
  buildPickers();
  fromSel.value = 'SGD';
  toSel.value = 'USD';
  render();
  loadRate();
}

[fromSel, toSel].forEach(s => s.addEventListener('change', () => { render(); loadRate(); }));

$('swap').addEventListener('click', () => {
  [fromSel.value, toSel.value] = [toSel.value, fromSel.value];
  render();
  loadRate();
});

amountEl.addEventListener('input', () => {
  amountEl.value = amountEl.value.replace(/[^0-9.,]/g, '');
  render();
});
amountEl.addEventListener('blur', () => { amountEl.value = fmt(parseAmount()); render(); });

// ---------- Currency pickers (flag + code + name) ----------
function buildPickers() {
  [fromSel, toSel].forEach(sel => {
    const picker = sel.parentElement;
    sel.style.display = 'none';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cur-btn';
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="cur-code"></span>';
    const list = document.createElement('ul');
    list.className = 'cur-list';
    list.hidden = true;
    list.innerHTML = [...sel.options].map(o => `<li><button type="button" class="cur-item" data-code="${o.value}">
        <img class="flag sm" loading="lazy" src="${flagUrl(o.value)}" alt="">
        <strong>${o.value}</strong><span>${names[o.value] || ''}</span></button></li>`).join('');
    sel.after(btn, list);

    btn.addEventListener('click', () => {
      const open = list.hidden;
      closePickers();
      list.hidden = !open;
      btn.setAttribute('aria-expanded', open);
      if (open) list.querySelector('.selected')?.scrollIntoView({block: 'center'});
    });
    list.addEventListener('click', e => {
      const item = e.target.closest('.cur-item');
      if (!item) return;
      sel.value = item.dataset.code;
      sel.dispatchEvent(new Event('change'));
      closePickers();
      btn.focus();
    });
  });
}

function closePickers() {
  document.querySelectorAll('.cur-list').forEach(l => { l.hidden = true; });
  document.querySelectorAll('.cur-btn').forEach(b => b.setAttribute('aria-expanded', 'false'));
}

function syncPickers() {
  document.querySelectorAll('.picker').forEach(p => {
    const sel = p.querySelector('select'), code = p.querySelector('.cur-code');
    if (!code) return;
    code.textContent = sel.value;
    p.querySelectorAll('.cur-item').forEach(i => i.classList.toggle('selected', i.dataset.code === sel.value));
  });
}

document.addEventListener('click', e => { if (!e.target.closest('.picker')) closePickers(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePickers(); });

// ---------- Favorites ----------
const KEY = 'cc-favorites';
const pairKey = (f, t) => `${f}/${t}`;
let favorites = [];

try { favorites = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { favorites = []; }
const saveFavs = () => { try { localStorage.setItem(KEY, JSON.stringify(favorites)); } catch (e) {} };

function renderFavState() {
  const on = favorites.includes(pairKey(fromSel.value, toSel.value));
  const btn = $('fav');
  btn.setAttribute('aria-pressed', on);
  btn.setAttribute('aria-label', on ? 'Remove from favorites' : 'Add to favorites');
}

function renderFavs() {
  const list = $('favList');
  if (!favorites.length) {
    list.innerHTML = '<li class="empty">No favorites yet. Tap the star to save the current pair.</li>';
    return;
  }
  list.innerHTML = favorites.map(k => {
    const [f, t] = k.split('/');
    return `<li>
      <button class="fav-pick" type="button" data-pair="${k}">
        <img class="flag sm" src="${flagUrl(f)}" alt=""><span>${f}</span>
        <span class="arrow">→</span>
        <img class="flag sm" src="${flagUrl(t)}" alt=""><span>${t}</span>
      </button>
      <button class="fav-del" type="button" data-del="${k}" aria-label="Remove ${f} to ${t} from favorites">×</button>
    </li>`;
  }).join('');
}

$('fav').addEventListener('click', () => {
  const k = pairKey(fromSel.value, toSel.value);
  favorites = favorites.includes(k) ? favorites.filter(x => x !== k) : [k, ...favorites];
  saveFavs();
  renderFavs();
  renderFavState();
});

$('favList').addEventListener('click', e => {
  const del = e.target.closest('[data-del]');
  const pick = e.target.closest('[data-pair]');
  if (del) {
    favorites = favorites.filter(x => x !== del.dataset.del);
    saveFavs(); renderFavs(); renderFavState();
  } else if (pick) {
    const [f, t] = pick.dataset.pair.split('/');
    fromSel.value = f; toSel.value = t;
    render(); loadRate();
  }
});

renderFavs();
init();
