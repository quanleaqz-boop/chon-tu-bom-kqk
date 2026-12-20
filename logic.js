// Logic chọn tủ và tính giá – dùng chung cho giao diện và tài liệu
const KQ = {};

KQ.TXT = {
  type: { E: 'Dòng E – cho bơm không có dây tín hiệu bảo vệ', B: 'Dòng B – cho bơm có dây tín hiệu rò nước, quá nhiệt' },
  mat: { PE: 'Nhựa PE, IP55', steel: 'Thép carbon sơn tĩnh điện' },
  panel: { PE: 'Màn hình hiển thị + phím bấm', btn: 'Nút nhấn, công tắc chọn, đèn báo', PCM820G: 'Bộ điều khiển PCM820G', PCM830G: 'Bộ điều khiển PCM830G' },
  cfg: { T: 'T – thông dụng (TENGEN, CHINT, DELIXI)', G: 'G – cao cấp (Schneider, Siemens, ABB)' }
};

KQ.fk = (x) => String(+(+x).toFixed(2)).replace('.', ',');
KQ.fm = (n) => n == null ? '' : Math.round(n).toLocaleString('vi-VN').replace(/,/g, '.');

// ----- tính giá -----
KQ.band = (kW) => kW <= 2.2 ? 0 : kW <= 7.5 ? 1 : 2;
KQ.margin = (r, P) => (r.cfg === 'G' ? P.mG : P.mT)[KQ.band(r.kW)] + ((r.ba || r.el) ? P.mOpt : 0);
KQ.ceil = (x, s) => Math.ceil(x / s - 1e-9) * s;
// ----- dòng điện tham khảo -----
KQ.estCurrent = (kW) => {
  const eta = kW <= 1.5 ? 0.78 : kW <= 4 ? 0.83 : kW <= 11 ? 0.87 : 0.9;
  return kW * 1000 / (Math.sqrt(3) * 380 * 0.85 * eta);
};
KQ.cable = (A) => {
  const T = [[16, '4×2,5'], [25, '4×4'], [32, '4×6'], [45, '4×10'], [60, '4×16'], [80, '4×25'], [100, '4×35'], [125, '4×50'], [160, '3×70+1×35'], [200, '3×95+1×50']];
  for (const [a, s] of T) if (A <= a) return s + ' mm²';
  return 'theo thiết kế';
};

// ----- chọn tủ -----
// R: {type, n, kW, mat:'any'|'PE'|'steel', panel:'any'|'btn'|'PCM', cfg:'T'|'G'|'any', ba, el}
KQ.select = (rows, R, S) => {
  const out = { err: null, list: [], best: null, notes: [], };
  if (!(R.kW > 0)) { out.err = 'Nhập công suất mỗi bơm.'; return out; }
  let L = rows.filter(r => r.type === R.type && r.n === R.n);
  if (R.mat !== 'any') L = L.filter(r => r.mat === R.mat);
  if (R.panel === 'btn') L = L.filter(r => r.panel === 'btn' || r.panel === 'PE');
  if (R.panel === 'PCM') L = L.filter(r => r.panel.startsWith('PCM'));
  if (R.cfg !== 'any') L = L.filter(r => r.cfg === R.cfg);
  const exact = r => r.ba === !!R.ba && r.el === !!R.el;
  const extra = r => (r.ba || !R.ba) && (r.el || !R.el) && !exact(r);
  const pool = L.filter(r => exact(r) || extra(r));
  if (!pool.length) {
    out.err = 'Catalog không có tổ hợp lựa chọn này.' + (R.ba || R.el ? ' Cổng BA và chống dòng rò (EL) chỉ có ở tủ dòng E vỏ PE (1 và 2 bơm).' : '') +
      (R.n === 3 && R.mat === 'PE' ? ' Tủ vỏ PE chỉ có loại 1 và 2 bơm.' : '') + (R.cfg === 'G' && R.mat === 'PE' ? ' Tủ vỏ PE chỉ có cấu hình T.' : '');
    return out;
  }
  // nhóm theo phiên bản, lấy nấc công suất nhỏ nhất >= yêu cầu
  const key = r => [r.mat, r.panel, r.cfg, r.ba, r.el].join('|');
  const groups = {};
  pool.forEach(r => { (groups[key(r)] = groups[key(r)] || []).push(r); });
  const cands = [];
  let maxKW = 0;
  for (const k in groups) {
    const g = groups[k].sort((a, b) => a.kW - b.kW);
    maxKW = Math.max(maxKW, g[g.length - 1].kW);
    const fit = g.filter(r => r.kW >= R.kW - 1e-9);
    if (!fit.length) continue;
    cands.push({ r: fit[0], exact: exact(fit[0]), note: '' });
  }
  if (!cands.length) {
    out.err = `Catalog không có tủ cho bơm ${KQ.fk(R.kW)} kW với lựa chọn này (lớn nhất ${KQ.fk(maxKW)} kW).` +
      (maxKW <= 7.5 ? ' Tủ dòng B vỏ PE, tủ 3 bơm và tủ PCM chỉ đến 7,5 kW (dòng B vỏ thép có thêm 11 và 15 kW theo bảng giá); tủ dòng E 1–2 bơm đến 22 kW.' : ' Trên 22 kW cần tủ khác, hỏi Kaiquan.');
    return out;
  }
  // Thứ tự đề xuất: đúng tùy chọn yêu cầu, nấc kW nhỏ nhất, linh kiện T, vỏ PE (gọn, nhiều chức năng sẵn), mặt nút nhấn trước PCM
  const panelRank = { PE: 0, btn: 1, PCM820G: 2, PCM830G: 2 };
  cands.sort((a, b) => (a.exact ? 0 : 1) - (b.exact ? 0 : 1) || a.r.kW - b.r.kW || (a.r.cfg === 'T' ? 0 : 1) - (b.r.cfg === 'T' ? 0 : 1) ||
    panelRank[a.r.panel] - panelRank[b.r.panel] || (a.r.outCat ? 1 : 0) - (b.r.outCat ? 1 : 0) || a.r.id - b.r.id);
  out.list = cands;
  out.best = cands[0];
  return out;
};

// lưu ý đặt hàng cho một tủ
KQ.notes = (r, needKW) => {
  const m = [];
  if (r.kW > needKW + 1e-9) m.push(`Catalog không có nấc ${KQ.fk(needKW)} kW, chọn nấc ${KQ.fk(r.kW)} kW gần nhất phía trên.`);
  if (r.mat === 'steel' && r.type === 'E' && r.n >= 2 && r.kW <= 7.5)
    m.push(`Mã ${r.code} dùng chung cho bản nút nhấn và bản ${r.n === 2 ? 'PCM820G' : 'PCM830G'} (kích thước khác nhau). Khi đặt hàng ghi rõ loại mặt tủ (${r.panel === 'btn' ? 'nút nhấn' : r.panel}), nếu không kho giao theo tồn kho.`);
  if (r.type === 'B' && r.mat === 'PE') m.push('Mã tủ dòng B vỏ PE trong catalog không có hậu tố -PE, trùng mã với tủ vỏ thép; ghi rõ "vỏ PE" khi đặt hàng.');
  if (r.outCat) m.push('Mã này có trong bảng giá nhưng không có trong catalog: kích thước vỏ và sơ đồ cần hỏi hãng (sơ đồ đính kèm là sơ đồ cùng loại tham khảo).');
  return m;
};

// ----- chức năng -----
// [tên, E-PE, E-thép, B-PE, B-thép] s = có sẵn, o = tuỳ chọn
KQ.FUNCS = [['Bảo vệ ngắn mạch', 's', 's', 's', 's'], ['Bảo vệ quá tải', 's', 's', 's', 's'], ['Bảo vệ mất pha', 's', 's', 's', 's'],
  ['Bảo vệ rò nước, quá nhiệt động cơ', '-', '-', 's', 's'], ['Tự chuyển bơm khi sự cố', 's', 's', 's', 's'], ['Luân phiên bơm', 's', 's', 's', 's'],
  ['Nhiều bơm chạy đồng thời', 's', 's', 's', 's'], ['Tra cứu sự cố', 's', 's', 's', 's'],
  ['Hiển thị dòng điện', 's', 'o', 's', 'o'], ['Hiển thị điện áp', 's', 'o', 's', 'o'], ['Bảo vệ chạy không tải (cạn nước)', 's', 'o', 's', 'o'],
  ['Chống kẹt (chạy tuần tra định kỳ)', 's', 'o', 's', 'o'], ['Bảo vệ quá áp, thấp áp', 's', 'o', 's', 'o'], ['Bảo vệ đấu sai phao', 's', 'o', 's', 'o'],
  ['Bảo vệ khởi động/dừng liên tục', 's', 'o', 's', 'o'], ['Bảo vệ kẹt rotor', 's', 'o', 's', 'o']];
KQ.funcs = (r) => {
  const col = (r.type === 'E' ? 1 : 3) + (r.mat === 'PE' ? 0 : 1);
  let F = KQ.FUNCS.filter(f => r.n > 1 || !/Luân phiên|đồng thời|Tự chuyển/.test(f[0])).map(f => [f[0], f[col]]);
  F = F.map(([f, v]) => {
    if (f.startsWith('Bảo vệ rò nước') && r.type === 'E' && r.kW >= 11) return ['Bảo vệ quá nhiệt động cơ (tủ dòng E 11–22 kW)', 's'];
    return [f, v];
  });
  if (r.mat === 'PE' && r.type === 'E') { F.push(['Tín hiệu phản hồi BA/BMS', r.ba ? 's' : 'o']); F.push(['Bảo vệ chống dòng rò', r.el ? 's' : 'o']); }
  return F;
};

// số tiền bằng chữ
KQ.words = (n) => {
  const D = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const r3 = (n, full) => {
    const t = Math.floor(n / 100), c = Math.floor(n / 10) % 10, u = n % 10, o = [];
    if (full || t) o.push(D[t], 'trăm');
    if (c === 0) { if (u && (full || t)) o.push('linh'); }
    else if (c === 1) o.push('mười'); else o.push(D[c], 'mươi');
    if (u) o.push(u === 1 && c > 1 ? 'mốt' : u === 5 && c > 0 ? 'lăm' : D[u]);
    return o.join(' ');
  };
  n = Math.round(n);
  if (n === 0) return 'Không đồng.';
  const gs = [Math.floor(n / 1e9), Math.floor(n / 1e6) % 1000, Math.floor(n / 1e3) % 1000, n % 1000], us = ['tỷ', 'triệu', 'nghìn', ''];
  const parts = []; let first = true;
  gs.forEach((g, i) => { if (g) { parts.push((r3(g, !first) + ' ' + us[i]).trim()); first = false; } });
  const t = parts.join(', ') + ' đồng.';
  return t[0].toUpperCase() + t.slice(1);
};

if (typeof module !== 'undefined') module.exports = KQ;
