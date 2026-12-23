// Weekly test results of the payment model (reports/payment_runs.md in the project repo).
const WEEKS = window.WEEKS = [
  {"day": "17 Oct", "paid": 1018, "listed": 326, "caught": 188},
  {"day": "24 Oct", "paid": 8157, "listed": 9156, "caught": 5775},
  {"day": "31 Oct", "paid": 1620, "listed": 3311, "caught": 1113},
  {"day": "7 Nov", "paid": 5926, "listed": 4990, "caught": 3597},
  {"day": "14 Nov", "paid": 978, "listed": 300, "caught": 178},
  {"day": "21 Nov", "paid": 890, "listed": 339, "caught": 110},
  {"day": "28 Nov", "paid": 8312, "listed": 9101, "caught": 5486},
  {"day": "5 Dec", "paid": 7181, "listed": 4831, "caught": 3433},
  {"day": "12 Dec", "paid": 1241, "listed": 76, "caught": 41},
  {"day": "19 Dec", "paid": 106, "listed": 135, "caught": 0},
  {"day": "26 Dec", "paid": 51, "listed": 8785, "caught": 32},
  {"day": "2 Jan", "paid": 9769, "listed": 65, "caught": 0},
  {"day": "9 Jan", "paid": 6284, "listed": 5661, "caught": 3337},
];
const isThai = () => document.documentElement.lang === 'th';
const TH_MONTH = { Oct: 'ต.ค.', Nov: 'พ.ย.', Dec: 'ธ.ค.', Jan: 'ม.ค.' };
const day = w => (isThai() ? w.day.replace(/[A-Z][a-z]+/, m => TH_MONTH[m]) : w.day);

const chart = new Chart(document.getElementById('weeks'), {
  type: 'bar',
  data: { labels: [], datasets: [
    { data: WEEKS.map(w => w.caught), backgroundColor: '#6fa062' },
    // red only where a big week was missed almost entirely
    { data: WEEKS.map(w => w.paid - w.caught), backgroundColor: WEEKS.map(w => (w.paid > 5000 && w.caught / w.paid < 0.05 ? '#c25a62' : '#cdd5e1')) },
  ] },
  options: {
    maintainAspectRatio: false,
    animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 500 },
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: { stacked: true, ticks: { maxTicksLimit: 5, callback: v => v.toLocaleString() } },
    },
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 14 } },
      tooltip: { callbacks: { footer: items => {
        const w = WEEKS[items[0].dataIndex];
        return isThai() ? `จ่ายจริง ${w.paid.toLocaleString()} · ระบบทายไว้ ${w.listed.toLocaleString()}`
          : `Paid ${w.paid.toLocaleString()}, system predicted ${w.listed.toLocaleString()}`;
      } } },
    },
  },
});

// Train map: picking a line shows how fast prices fall along it.
const map = document.querySelector('.map svg');
const rate = document.getElementById('rate');
const hint = rate.innerHTML;
const chips = [...document.querySelectorAll('#lines button')];
let picked = null;
function pick(chip) {
  picked = chip;
  document.dispatchEvent(new CustomEvent('line', { detail: chip?.dataset.l }));
  map.classList.toggle('sel', Boolean(chip));
  map.querySelectorAll('g.l').forEach(g => g.classList.toggle('on', g.dataset.l === chip?.dataset.l));
  chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
  if (!chip) { rate.innerHTML = hint; return; }
  const { name, drop, few } = chip.dataset;
  rate.textContent = isThai()
    ? `${name}: ราคาลดลง ${drop}% ทุก 1 กม. ที่ไกลสถานีออกไป` + (few ? ` (มีแค่ ${few} ประกาศ)` : '')
    : `${name}: prices fall ${drop}% for each km from a station` + (few ? ` (only ${few} listings)` : '');
}
chips.forEach(c => c.addEventListener('click', () => pick(c === picked ? null : c)));

function setLanguage(lang) {
  document.documentElement.lang = lang;
  try { localStorage.setItem('lang', lang); } catch { /* private mode: the choice lasts for this visit */ }
  document.querySelectorAll('#langs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === lang)));
  Chart.defaults.font.family = 'Plex, sans-serif';
  Chart.defaults.font.size = 14;
  chart.data.labels = WEEKS.map(day);
  chart.data.datasets[0].label = isThai() ? 'ทายถูก' : 'Paid and predicted';
  chart.data.datasets[1].label = isThai() ? 'จ่ายจริง แต่ระบบไม่ได้ทายไว้' : 'Paid but not predicted';
  chart.update();
  pick(picked);
}
document.querySelectorAll('#langs button').forEach(b => b.addEventListener('click', () => setLanguage(b.dataset.set)));
document.fonts.ready.then(() => chart.update());
setLanguage(document.documentElement.lang);

// Screenshots open larger: their text is too small to read on a phone.
const big = document.getElementById('big');
document.querySelectorAll('.zoom').forEach(button => button.addEventListener('click', () => {
  const from = button.querySelector('img');
  const img = big.querySelector('img');
  img.src = from.src; img.alt = from.alt;
  img.className = from.width < from.height ? 'tall' : '';
  big.showModal();
}));
big.addEventListener('click', event => { if (event.target === big) big.close(); });
