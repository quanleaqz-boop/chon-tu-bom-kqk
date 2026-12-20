const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const A = 'assets/';
let DATA, S, CUR = null, SEL = null;

const today = () => new Date();
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parseMoney = s => +String(s).replace(/[^\d]/g, '') || 0;

function defaults() {
  const vat = today() <= new Date(2026, 11, 31, 23, 59) ? 0.08 : 0.1;
  return {
    params: { vat },
    company: { name: 'Công ty TNHH Q&F Việt Nam', short: 'Q&F Việt Nam', hotline: '0943 200 485', email: 'info@qf.com.vn', address: 'J03-L22 An Phú Shop Villa, Khu đô thị Dương Nội, Hà Đông, Hà Nội', city: 'Hà Nội', signer: '' },
    terms: { scope: 'Giá giao tại kho Q&F Hà Nội. Chưa bao gồm cáp, vật tư phụ, lắp đặt và vận chuyển đến công trình.', vatNote: vat === 0.08 ? 'Áp dụng cho hóa đơn xuất đến hết 31/12/2026; từ 01/01/2027 theo thuế suất hiện hành.' : '', delivery: 'Xác nhận khi đặt hàng.', warranty: '12 tháng kể từ ngày giao hàng, theo điều kiện bảo hành của nhà sản xuất.', payment: 'Chuyển khoản; tạm ứng 50 % khi đặt hàng, 50 % còn lại trước khi giao hàng.', validity: '15 ngày kể từ ngày báo giá.' },
    seq: { day: '', n: 0 }, lastDir: '', form: null, cart: []
  };
}
function merge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else if (b[k] !== undefined) a[k] = b[k]; } return a; }
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => window.api.setSettings(S), 300); };

// ---------------- tabs ----------------
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
  if (b.dataset.tab === 'sel') run();
});

// ---------------- form ----------------
const FORM_IDS = ['n', 'kW', 'I', 'app', 'Q', 'H', 'mat', 'cfg', 'panel', 'ba', 'el', 'cust', 'proj', 'qty', 'pnote', 'pname', 'pspec', 'pprice', 'pmodel', 'porigin', 'tag'];
function req() {
  return { type: document.querySelector('[name=type]:checked').value, n: +$('n').value, kW: +$('kW').value, mat: $('mat').value, panel: $('panel').value, cfg: $('cfg').value, ba: $('ba').checked, el: $('el').checked };
}
function constrain() {
  const R = req();
  const peOK = R.n < 3, beOK = true;
  $('mat').querySelector('[value=PE]').disabled = !peOK; if (!peOK && R.mat === 'PE') $('mat').value = 'any';
  $('panel').querySelector('[value=PCM]').disabled = !(R.type === 'E' && R.n >= 2);
  if ($('panel').value === 'PCM' && $('panel').querySelector('[value=PCM]').disabled) $('panel').value = 'any';
  const optOK = R.type === 'E' && R.n < 3 && $('mat').value !== 'steel' && $('panel').value !== 'PCM' && $('cfg').value !== 'G';
  ['ba', 'el'].forEach(k => { $(k).disabled = !optOK; if (!optOK) $(k).checked = false; });
  const h = [];
  if (!optOK) h.push('BA và chống dòng rò chỉ có ở tủ dòng E vỏ PE, linh kiện T, 1–2 bơm.');
  if (R.n === 3) h.push('Tủ 3 bơm chỉ có vỏ thép.');
  const I = +$('I').value, est = KQ.estCurrent(R.kW || 0);
  if (I > 0 && R.kW > 0 && (I / est < 0.6 || I / est > 1.6)) h.unshift(`Kiểm tra dòng định mức: ${String(I).replace('.', ',')} A không khớp với bơm ${KQ.fk(R.kW)} kW (thường khoảng ${est.toFixed(1).replace('.', ',')} A).`);
  $('hint').textContent = h.join(' ');
  // nấc công suất
  const ks = [...new Set(DATA.rows.filter(r => r.type === R.type && r.n === R.n).map(r => r.kW))].sort((a, b) => a - b);
  $('kwl').innerHTML = ks.map(k => `<option value="${k}">`).join('');
}

const descRow = r => `${r.type === 'E' ? 'Dòng E' : 'Dòng B'} · ${r.n} bơm · ${r.mat === 'PE' ? 'vỏ PE IP55' : 'vỏ thép'}${r.panel.startsWith('PCM') ? ' · ' + r.panel : r.mat === 'steel' ? ' · nút nhấn' : ''} · linh kiện ${r.cfg}${r.ba ? ' · BA' : ''}${r.el ? ' · EL' : ''}`;

function run() {
  constrain();
  const R = req();
  S.form = {}; FORM_IDS.forEach(k => S.form[k] = $(k).type === 'checkbox' ? $(k).checked : $(k).value); S.form.type = R.type; save();
  const x = KQ.select(DATA.rows, R, S);
  CUR = x;
  if (x.err) { SEL = null; $('res').innerHTML = `<div class="card bad"><h2>Không có tủ phù hợp</h2><p>${esc(x.err)}</p></div>`; $('alts').innerHTML = ''; $('exp').hidden = true; return; }
  if (!SEL || !x.list.some(c => c.r.id === SEL.r.id && c.note === SEL.note)) SEL = x.best;
  else SEL = x.list.find(c => c.r.id === SEL.r.id && c.note === SEL.note);
  renderSel(R);
}
function renderSel(R) {
  const c = SEL, r = c.r, x = CUR;
  const notes = KQ.notes(r, R.kW); if (c.note) notes.unshift(c.note);
  const isBest = c === x.best;
  const imgs = DOC.dgImgs(r.diag);
  const warn = '';
  $('res').innerHTML = `<div class="card res">
    <div class="rl">
      <div class="tag ${isBest ? 'ok' : ''}">${isBest ? 'Tủ đề xuất' : 'Phương án đang chọn'}</div>
      <div class="code">${esc(r.code)}${r.panel.startsWith('PCM') ? ' <small>(' + r.panel + ')</small>' : ''}</div>
      <div class="desc">${esc(descRow(r))}</div>
      <table class="spec">
        <tr><td>Loại tủ</td><td>${KQ.TXT.type[r.type]}</td></tr>
        <tr><td>Số bơm × nấc công suất</td><td>${r.n} × ${KQ.fk(r.kW)} kW${r.kW > R.kW + 1e-9 ? ` (bơm ${KQ.fk(R.kW)} kW)` : ''}</td></tr>
        <tr><td>Vỏ tủ</td><td>${KQ.TXT.mat[r.mat]}</td></tr>
        <tr><td>Mặt tủ</td><td>${KQ.TXT.panel[r.panel]}</td></tr>
        <tr><td>Linh kiện</td><td>${KQ.TXT.cfg[r.cfg]}</td></tr>
        <tr><td>Kích thước C×R×S</td><td><b>${esc(r.size || '–')}</b> mm</td></tr>
        <tr><td>Nguồn dữ liệu</td><td>Catalog KQK-E-B 2025/10, bảng ${esc(r.table)}</td></tr>
      </table>
      ${notes.length || warn ? `<ul class="notes">${warn}${notes.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
    </div>
    <div class="rm">
      <img class="ph" src="${A}img/${r.mat === 'PE' ? 'pe-hero.png' : r.photo}" alt="">
      <button type="button" class="dgb" id="dgOpen"><img src="${A}${imgs[0]}" alt=""><span>Sơ đồ điện (catalog trang ${r.diag}) – bấm để xem</span></button>
    </div>
  </div>`;
  $('dgOpen').onclick = () => { $('dvT').textContent = `Sơ đồ điện tham khảo ${r.code} – catalog KQK trang ${r.diag}`; $('dvI').innerHTML = imgs.map(s => `<img src="${A}${s}">`).join(''); $('dv').showModal(); };

  $('alts').innerHTML = `<div class="card"><h3>Các phương án đáp ứng (${x.list.length}) </h3><div class="tw"><table class="alt"><thead><tr><th></th><th>Mã model</th><th>Phiên bản</th><th>Nấc kW</th><th>Kích thước (mm)</th><th>Ghi chú</th></tr></thead><tbody>
    ${x.list.map((k, i) => `<tr data-i="${i}" class="${k === SEL ? 'sel' : ''}"><td>${k === x.best ? '★' : ''}</td><td><b>${esc(k.r.code)}</b></td><td>${esc(descRow(k.r).replace(/^Dòng [EB] · \d bơm · /, ''))}</td><td>${KQ.fk(k.r.kW)}</td><td>${esc(k.r.size)}</td><td class="sm">${esc(k.note || (k.exact ? '' : 'có thêm tùy chọn không yêu cầu'))}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  $('alts').querySelectorAll('tbody tr').forEach(tr => tr.onclick = () => { SEL = x.list[+tr.dataset.i]; renderSel(R); });
  $('exp').hidden = false;
  updUnit();
}

function updUnit() {}
['up', 'pprice'].forEach(k => $(k).addEventListener('change', () => { const v = parseMoney($(k).value); $(k).value = v ? KQ.fm(v) : ''; }));

// phụ kiện
function addExtra(x = { name: 'Công tắc phao', unit: 'Cái', qty: 0, price: 0 }) {
  const d = document.createElement('div'); d.className = 'xr';
  d.innerHTML = `<input class="xn" value="${esc(x.name)}" placeholder="Tên hàng"><input class="xu" value="${esc(x.unit)}" placeholder="ĐVT"><input class="xq" type="number" min="0" value="${x.qty}" title="Số lượng"><input class="xp" value="${x.price ? KQ.fm(x.price) : ''}" placeholder="Đơn giá (để trống)"><button type="button" class="ghost">✕</button>`;
  d.querySelector('button').onclick = () => d.remove();
  d.querySelector('.xp').onchange = e => { const v = parseMoney(e.target.value); e.target.value = v ? KQ.fm(v) : ''; };
  $('extras').appendChild(d);
}
$('addx').onclick = () => addExtra({ name: '', unit: 'Cái', qty: 1, price: 0 });
const extras = () => [...document.querySelectorAll('.xr')].map(d => ({ name: d.querySelector('.xn').value.trim(), unit: d.querySelector('.xu').value.trim(), qty: +d.querySelector('.xq').value, price: parseMoney(d.querySelector('.xp').value) || null }));

function nextNo() {
  const d = $('qdate').value ? new Date($('qdate').value) : today();
  const k = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const n = S.seq.day === k ? S.seq.n + 1 : 1;
  return { k, n, no: `BG-QF-${k}-${String(n).padStart(2, '0')}` };
}
function ctx() {
  const R = req();
  return { r: SEL.r, kW: R.kW, n: R.n, I: +$('I').value || 0, app: $('app').value.trim(), Q: $('Q').value.trim(), H: $('H').value.trim(),
    pumpNote: $('pnote').value.trim(), project: $('proj').value.trim(), customer: $('cust').value.trim(), notes: [SEL.note, ...KQ.notes(SEL.r, R.kW)].filter(Boolean),
    dateObj: $('qdate').value ? new Date($('qdate').value) : today() };
}
const fname = s => s.replace(/\//g, '-').replace(/\s+/g, '_');
// ---------------- danh sách báo giá ----------------
function groupFromForm() {
  const c = ctx(), cabQty = Math.max(1, +$('qty').value || 1);
  const { dateObj, project, customer, ...cc } = c;
  return { tag: $('tag').value.trim(), c: cc, pumpName: $('pname').value.trim(), pumpModel: $('pmodel').value.trim(), pumpOrigin: $('porigin').value.trim(),
    pumpSpec: $('pspec').value.trim(), pumpPrice: parseMoney($('pprice').value) || null, pumpQty: c.n * cabQty, cabQty, cabPrice: parseMoney($('up').value) || null };
}
const mIn = (v, cls, k) => `<input class="${cls}" data-k="${k}" value="${v ? KQ.fm(v) : ''}" placeholder="—">`;
function renderCart() {
  const L = S.cart;
  $('cartN').textContent = L.length ? L.length + ' hạng mục' : '';
  if (!L.length) { $('cartT').innerHTML = '<p class="empty">Chưa có hạng mục nào. Chọn tủ ở trên, điền thông tin bơm rồi bấm "+ Thêm vào báo giá". Nếu danh sách trống, nút xuất báo giá dùng hạng mục đang chọn.</p>'; return; }
  $('cartT').innerHTML = `<div class="tw"><table class="ct"><thead><tr><th>#</th><th>Hạng mục</th><th>Bơm (tên / model)</th><th>SL bơm</th><th>Đơn giá bơm</th><th>Tủ điều khiển</th><th>SL tủ</th><th>Đơn giá tủ</th><th></th></tr></thead><tbody>
  ${L.map((g, i) => `<tr data-i="${i}"><td>${i + 1}</td>
    <td><input data-k="tag" value="${esc(g.tag)}" placeholder="Hạng mục ${i + 1}"></td>
    <td><input data-k="pumpName" value="${esc(g.pumpName)}" placeholder="không có bơm"><input data-k="pumpModel" value="${esc(g.pumpModel)}" placeholder="model" style="margin-top:3px"></td>
    <td><input class="q" type="number" min="0" data-k="pumpQty" value="${g.pumpQty}"></td><td>${mIn(g.pumpPrice, 'm', 'pumpPrice')}</td>
    <td class="cd"><b>${esc(g.c.r.code)}</b><small>${esc(descRow(g.c.r))}</small><small>bơm ${KQ.fk(g.c.kW)} kW</small></td>
    <td><input class="q" type="number" min="1" data-k="cabQty" value="${g.cabQty}"></td><td>${mIn(g.cabPrice, 'm', 'cabPrice')}</td>
    <td class="ac"><button type="button" class="ghost" data-a="up" title="Lên">↑</button> <button type="button" class="ghost" data-a="doc" title="Tài liệu kỹ thuật">Tài liệu</button> <button type="button" class="ghost" data-a="del" title="Xóa">✕</button></td></tr>`).join('')}
  </tbody></table></div>`;
  $('cartT').querySelectorAll('tbody tr').forEach(tr => {
    const g = S.cart[+tr.dataset.i];
    tr.querySelectorAll('input').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.k;
      if (k === 'pumpPrice' || k === 'cabPrice') { g[k] = parseMoney(inp.value) || null; inp.value = g[k] ? KQ.fm(g[k]) : ''; }
      else if (k === 'pumpQty' || k === 'cabQty') g[k] = Math.max(k === 'cabQty' ? 1 : 0, +inp.value || 0);
      else g[k] = inp.value.trim();
      save();
    });
    tr.querySelectorAll('button').forEach(b => b.onclick = () => {
      const i = +tr.dataset.i;
      if (b.dataset.a === 'del') { S.cart.splice(i, 1); save(); renderCart(); }
      if (b.dataset.a === 'up' && i > 0) { [S.cart[i - 1], S.cart[i]] = [S.cart[i], S.cart[i - 1]]; save(); renderCart(); }
      if (b.dataset.a === 'doc') exportDoc({ ...g.c, project: $('proj').value.trim(), customer: $('cust').value.trim(), dateObj: qDate() }, $('msg'));
    });
  });
}
$('btnAdd').onclick = () => {
  if (!SEL) return;
  const g = groupFromForm(); S.cart.push(g); save(); renderCart();
  $('msg1').textContent = `Đã thêm hạng mục ${S.cart.length}: ${g.c.r.code}${g.pumpName ? ' + ' + g.pumpName : ''}.`;
  ['tag', 'pname', 'pmodel', 'pspec', 'pprice', 'up'].forEach(k => { $(k).value = ''; S.form[k] = ''; }); $('qty').value = 1; S.form.qty = 1; save();
};
$('btnClear').onclick = () => { if (S.cart.length && confirm('Xóa toàn bộ danh sách báo giá?')) { S.cart = []; save(); renderCart(); } };
const qDate = () => $('qdate').value ? new Date($('qdate').value) : today();

async function exportDoc(c, msgEl) {
  msgEl.textContent = 'Đang tạo PDF…';
  try {
    const res = await window.api.exportPdf({ html: DOC.tech(c, S), name: `Tai_lieu_tu_${c.r.n}_bom_${KQ.fk(c.kW)}kW_${fname(c.r.code)}.pdf`, dir: S.lastDir });
    if (res.ok) { S.lastDir = res.dir; save(); msgEl.textContent = 'Đã xuất: ' + res.path; } else msgEl.textContent = 'Đã hủy.';
  } catch (e) { console.error(e); msgEl.textContent = 'Lỗi xuất file: ' + e.message; }
}
function quoteInput() {
  const groups = S.cart.length ? S.cart : (SEL ? [groupFromForm()] : []);
  return { no: $('qno').value.trim() || nextNo().no, dateObj: qDate(), customer: $('cust').value.trim(), project: $('proj').value.trim(), groups, extras: extras() };
}
async function doExport(kind) {
  const q = quoteInput();
  if (!q.groups.length) { $('msg').textContent = 'Chưa có hạng mục nào để báo giá.'; return; }
  $('msg').textContent = kind === 'xlsx' ? 'Đang tạo file Excel…' : 'Đang tạo PDF…';
  try {
    const base = `Bao_gia_${fname(q.no)}` + (q.groups.length === 1 ? '_' + fname(q.groups[0].c.r.code) : '');
    const res = kind === 'xlsx' ? await window.api.exportXlsx({ data: DOC.quoteData(q, S), name: base + '.xlsx', dir: S.lastDir })
      : await window.api.exportPdf({ html: DOC.quote(q, S), name: base + '.pdf', dir: S.lastDir });
    if (res.ok) {
      S.lastDir = res.dir;
      const x = nextNo(); if ($('qno').value.trim() === x.no) { S.seq = { day: x.k, n: x.n }; } $('qno').value = nextNo().no;
      save(); $('msg').textContent = 'Đã xuất: ' + res.path;
    } else $('msg').textContent = 'Đã hủy.';
  } catch (e) { console.error(e); $('msg').textContent = 'Lỗi xuất file: ' + e.message; }
}
$('btnDoc').onclick = () => { if (SEL) exportDoc(ctx(), $('msg1')); };
$('btnQuote').onclick = () => doExport('quote');
$('btnXlsx').onclick = () => doExport('xlsx');

// ---------------- cài đặt ----------------
const PP = [['vat', 'Thuế GTGT bán ra (%)', 100]];
const CC = [['name', 'Tên công ty'], ['short', 'Tên ngắn (chân trang)'], ['hotline', 'Hotline'], ['email', 'Email'], ['address', 'Địa chỉ'], ['city', 'Nơi lập báo giá'], ['signer', 'Người ký báo giá (để trống nếu ký tay)']];
const TT = [['scope', 'Phạm vi giá'], ['vatNote', 'Ghi chú thuế GTGT'], ['delivery', 'Thời gian giao hàng'], ['warranty', 'Bảo hành'], ['payment', 'Thanh toán'], ['validity', 'Hiệu lực báo giá']];
const num = v => +String(v).replace(/\s/g, '').replace(',', '.');
const show = (v, k) => String(+(v * k).toFixed(4)).replace('.', ',');
function renderSettings() {
  $('pp').innerHTML = PP.map(([k, l, f]) => `<label><span>${l}</span><input data-p="${k}" data-f="${f}" value="${show(S.params[k], f)}"></label>`).join('');
  $('cc').innerHTML = CC.map(([k, l]) => `<label><span>${l}</span><input data-c="${k}" value="${esc(S.company[k])}"></label>`).join('');
  $('tt').innerHTML = TT.map(([k, l]) => `<label><span>${l}</span><input data-t="${k}" value="${esc(S.terms[k])}"></label>`).join('');
  document.querySelectorAll('[data-p]').forEach(i => i.onchange = () => { const v = num(i.value); if (!isNaN(v)) { S.params[i.dataset.p] = v / +i.dataset.f; save(); } i.value = show(S.params[i.dataset.p], +i.dataset.f); });
  document.querySelectorAll('[data-c]').forEach(i => i.onchange = () => { S.company[i.dataset.c] = i.value; save(); });
  document.querySelectorAll('[data-t]').forEach(i => i.onchange = () => { S.terms[i.dataset.t] = i.value; save(); });
}

// ---------------- khởi động ----------------
(async () => {
  DATA = await window.api.getData();
  S = defaults();
  const saved = await window.api.getSettings();
  if (saved) { delete saved.prices; delete saved.sell; if (saved.params) saved.params = { vat: saved.params.vat }; merge(S, saved); }
  if (S.form) {
    FORM_IDS.forEach(k => { if (S.form[k] !== undefined) { if ($(k).type === 'checkbox') $(k).checked = S.form[k]; else $(k).value = S.form[k]; } });
    const t = document.querySelector(`[name=type][value=${S.form.type || 'E'}]`); if (t) t.checked = true;
  }
  $('qdate').value = iso(today());
  $('qno').value = nextNo().no;
  addExtra();
  renderCart();
  renderSettings();
  ['n', 'kW', 'mat', 'cfg', 'panel', 'ba', 'el'].forEach(k => $(k).addEventListener(k === 'kW' ? 'input' : 'change', run));
  document.querySelectorAll('[name=type]').forEach(e => e.onchange = run);
  ['I', 'app', 'Q', 'H', 'cust', 'proj', 'qty', 'pnote', 'pname', 'pspec', 'pprice', 'pmodel', 'porigin', 'tag'].forEach(k => $(k).addEventListener('change', () => { S.form[k] = $(k).value; save(); if (k === 'I') constrain(); }));
  $('qdate').onchange = () => { $('qno').value = nextNo().no; };
  $('dvX').onclick = () => $('dv').close();
  run();
  if (window.__TEST__) window.__TEST__();
})();
