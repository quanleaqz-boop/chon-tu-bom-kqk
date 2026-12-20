// Sinh HTML tài liệu kỹ thuật và báo giá (in ra PDF qua Chromium)
const DOC = {};
(function () {
  const fk = KQ.fk, fm = KQ.fm;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fa = (x, d = 1) => (+x).toFixed(d).replace('.', ',');

  function fontCss() {
    let ff = '';
    const rng = {
      latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD,U+00D7,U+2264,U+2265,U+00B0,U+2192,U+25CF,U+25CB,U+2013',
      vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'
    };
    for (const w of [400, 600, 700, 800]) for (const s in rng)
      ff += `@font-face{font-family:BVP;font-weight:${w};src:url(fonts/be-vietnam-pro-${s}-${w}-normal.woff2) format('woff2');unicode-range:${rng[s]}}\n`;
    return ff;
  }
  const EXTRA = `.brand{align-items:center}.brand .bq{display:flex;flex-direction:column;color:#fff;font-size:11pt}.brand .bq i{font-style:normal;font-weight:400;font-size:8.5pt;color:#bcd3f5}.kql{height:13mm}.kqh{position:absolute;top:7.5mm;right:15mm;height:6.5mm}.kqb{height:16mm;margin-bottom:6mm}.cover .hero.st{right:15mm;top:112mm;width:100mm;max-height:120mm;object-fit:contain;border-radius:2mm;filter:none;box-shadow:0 6mm 14mm #0008}.one{display:grid;grid-template-columns:66mm 1fr;gap:6mm;align-items:start}.one img{width:100%;border:.25mm solid var(--line);border-radius:1.5mm}
.cover h1{font-size:29pt}.cover .hero{top:112mm;width:118mm}.cspec{top:118mm}
.op{margin:0;padding-left:5mm}.op li{margin-bottom:1.3mm;text-align:justify}
.dgw.sm{height:150mm}.fn{font-size:8.6pt}.fn td,.fn th{padding:1mm 2mm}
.kv td{font-size:8.8pt}.tight .kv td{padding:.9mm 2mm}.tight h2.mt6{margin-top:4mm}.tight p{margin-bottom:1.6mm}
.fl2.f1{grid-template-columns:1fr}.fl2.f1 figure{max-width:95mm;margin:0 auto}`;

  const kv = (rows, head) => '<table class="kv">' + (head ? '<tr>' + head.map(x => `<th>${x}</th>`).join('') + '</tr>' : '') +
    rows.map(r => '<tr>' + r.map(x => `<td>${x}</td>`).join('') + '</tr>').join('') + '</table>';

  // sơ đồ phao: k = số phao
  function floatsvg(k, single) {
    const lv = k === 1 ? [['Mức cao – khởi động bơm', 150], ['Mức thấp – dừng bơm', 205]]
      : k === 2 ? [['Khởi động bơm bổ sung', 70], ['Dừng bơm bổ sung', 112], ['Mức cao – khởi động bơm', 170], ['Mức thấp – dừng bơm', 212]]
        : [['Khởi động bơm thứ ba', 52], ['Dừng bơm thứ ba', 84], ['Khởi động bơm thứ hai', 118], ['Dừng bơm thứ hai', 150], ['Mức cao – khởi động bơm', 184], ['Mức thấp – dừng bơm', 216]];
    let s = '<svg viewBox="-60 0 350 290" class="fl">';
    s += '<rect x="120" y="30" width="160" height="240" fill="none" stroke="#0d1526" stroke-width="1.5"/>';
    s += `<rect x="121" y="${k === 1 ? 135 : 150}" width="158" height="${k === 1 ? 134 : 119}" fill="#d6ecfa"/>`;
    s += '<line x1="140" y1="12" x2="140" y2="270" stroke="#0d1526" stroke-width="3"/><text x="146" y="20" font-size="10">Cột treo phao</text>';
    s += '<text x="258" y="250" font-size="10" text-anchor="middle">Hố</text><text x="258" y="263" font-size="10" text-anchor="middle">thu</text>';
    for (const [t, y] of lv) s += `<line x1="100" y1="${y}" x2="250" y2="${y}" stroke="#4a5670" stroke-dasharray="4 3"/><text x="96" y="${y + 3}" font-size="9" text-anchor="end">${t}</text>`;
    const fl = (y0, y1, lab) => `<path d="M140 ${(y0 + y1) / 2} L190 ${y0}" stroke="#4a5670" stroke-dasharray="3 3" fill="none"/><path d="M140 ${(y0 + y1) / 2} L190 ${y1}" stroke="#0d1526" fill="none"/><ellipse cx="195" cy="${y1}" rx="9" ry="4" fill="#0b4ea2" transform="rotate(-25 195 ${y1})"/><ellipse cx="195" cy="${y0}" rx="9" ry="4" fill="none" stroke="#0b4ea2" transform="rotate(25 195 ${y0})"/><text x="208" y="${y1 + 3}" font-size="9">${lab}</text>`;
    for (let i = 0; i < k; i++) { const a = lv[lv.length - 2 - 2 * i], b = lv[lv.length - 1 - 2 * i]; s += fl(a[1], b[1], single ? 'Phao' : 'Phao ' + (i + 1)); }
    return s + '</svg>';
  }

  // mô tả sơ đồ theo trang catalog
  const DG = {
    15: ['Tủ 1 bơm dòng E, vỏ PE, 0,37–7,5 kW', [['Mạch động lực', 'Nguồn L1, L2, L3, N, GND → áptômát QF → công tắc tơ KM → biến dòng CT1 → U, V, W → động cơ bơm M.'], ['Bo điều khiển', 'Nguồn bo lấy qua cổng R, S; ngõ ra 1A cấp cuộn hút KM (A1–A2). CT1 đưa tín hiệu dòng về CN5. Phao đấu vào ngõ vào GND – DI4. Bo hiển thị nối CN1 – JP1.']]],
    16: ['Tủ 1 bơm dòng E, vỏ PE, 11–22 kW', [['Mạch động lực', 'Nguồn 380 V AC → QF → KM → CT1 → bơm.'], ['Bo điều khiển', 'Ngõ ra 1A điều khiển KM; ngõ vào DI1–DI5 nhận tín hiệu phao và tín hiệu quá nhiệt bơm; CT1 về CN5; bo hiển thị nối cáp riêng.']]],
    17: ['Tủ 2 bơm dòng E, vỏ PE, 0,37–7,5 kW', [['Mạch động lực', 'Nguồn L1, L2, L3, N, GND → áptômát tổng QF → KM1 → CT1 → U1, V1, W1 → bơm 1 (M1); KM2 → CT2 → U2, V2, W2 → bơm 2 (M2).'], ['Bo điều khiển', 'Nguồn bo qua R, S. Ngõ ra 1A, 2A cấp cuộn hút KM1, KM2. CT1 về CN5, CT2 về CN4.'], ['Ngõ vào ngoài', 'Phao 1 đấu GND – DI4, phao 2 đấu GND – DI5. Phao là tiếp điểm khô thường mở.'], ['Bo hiển thị', 'Nối bo điều khiển qua cáp dẹt CN1 – JP1; hiển thị, cài đặt, tra cứu sự cố.']]],
    18: ['Tủ 2 bơm dòng E, vỏ PE, 11–22 kW', [['Mạch động lực', 'Nguồn 380 V AC → QF → KM1/CT1 → bơm 1; KM2/CT2 → bơm 2.'], ['Bo điều khiển', 'Ngõ ra 1A, 2A điều khiển KM1, KM2; ngõ vào DI1–DI5 nhận phao và tín hiệu quá nhiệt; CT1, CT2 về CN5, CN4.']]],
    19: ['Tủ 1 bơm dòng B, vỏ PE', [['Mạch động lực', 'Nguồn → QF → KM → CT1 → động cơ bơm M.'], ['Bo điều khiển', 'Ngoài ngõ vào phao GND – DI4, bo có ngõ vào R1, R2, K1 nhận tín hiệu rò nước, quá nhiệt từ bơm.']]],
    20: ['Tủ 2 bơm dòng B, vỏ PE', [['Mạch động lực', 'Nguồn 380 V AC → QF → KM1/CT1 → bơm 1; KM2/CT2 → bơm 2.'], ['Bo điều khiển', 'Ngõ vào R1, R2, K1 của từng bơm nhận tín hiệu bảo vệ; phao 1, phao 2 đấu DI4, DI5; ngõ ra 1A, 2A điều khiển KM1, KM2.']]],
    21: ['Tủ 1 bơm dòng E, vỏ thép, 0,37–7,5 kW', [['Mạch động lực', 'Cầu đấu D1-1…D1-4 (L1, L2, L3, N), PE → QF1 → KM1 → rơ le nhiệt FR1 → D2-1…3 → bơm M1.'], ['Mạch điều khiển', 'Công tắc Tay – Dừng – Tự động, nút khởi động tay, đèn nguồn, chạy, sự cố; phao điều khiển KM1. Sơ đồ mạch điều khiển chi tiết giao kèm tủ.']]],
    22: ['Tủ 1 bơm dòng E, vỏ thép, 11–22 kW', [['Mạch động lực', 'D1 → QF1 → KM1 → FR1 → D2 → bơm M1.'], ['Mạch điều khiển', 'FU1, FU2 bảo vệ mạch điều khiển. SA1 chọn Tay/Tự động; SA2 khởi động tay; phao đấu D3-1/D3-2 qua KA2 điều khiển KM. Tín hiệu quá nhiệt (D3) và FR1 qua KA báo sự cố. Đèn HR1 nguồn, HG1 chạy, HR2 sự cố.']]],
    23: ['Tủ 1 bơm dòng B, vỏ thép', [['Mạch động lực', 'D1 → QF1 → KM1 → FR1 → D2 → bơm M.'], ['Rơ le bảo vệ bơm', 'Rơ le KQ510 (LS1) cấp nguồn L, N qua FU1; ngõ vào R1, R2, R3, K1, COM đấu cầu D3-4…7 tới dây tiếp địa, cảm biến khoang dầu, khoang động cơ, hộp đấu dây, dây quá nhiệt của bơm; tiếp điểm J1, J2 đưa vào mạch điều khiển.']]],
    24: ['Tủ 2 bơm dòng E, vỏ thép, 0,37–7,5 kW', [['Mạch động lực', 'D1 → QF1 → KM1 → FR1 → D2-1…3 → bơm M1; QF2 → KM2 → FR2 → D2-4…6 → bơm M2.'], ['Mạch điều khiển', 'Công tắc Tay – Dừng – Tự động, nút khởi động tay, đèn nguồn, chạy, sự cố cho từng bơm; logic phao và luân phiên. Sơ đồ mạch điều khiển chi tiết giao kèm tủ.']]],
    25: ['Tủ 2 bơm dòng E, vỏ thép, 11–22 kW', [['Mạch động lực', 'D1 → QF1/KM1/FR1 → bơm M1; QF2/KM2/FR2 → bơm M2. FU1 lấy nguồn điều khiển 01–02.'], ['Mạch điều khiển', 'Mỗi bơm: FU2/FU3, SA1 Tay – Dừng – Tự động, SA2/SA3 khởi động tay, KA1/KA2 lệnh tự động, KA8/KA9 khóa khi sự cố.'], ['Mạch tín hiệu', 'Phao D3-1…D3-4 qua KA2, KA4 (lệnh chạy 1 bơm, 2 bơm), KA3/KA5 luân phiên; quá nhiệt D3-5…D3-8, FR1/FR2 qua KA6, KA7 báo sự cố. Đèn HR1 nguồn, HG1/HG2 chạy, HR2/HR3 sự cố.']]],
    26: ['Tủ 2 bơm dòng B, vỏ thép', [['Mạch động lực', 'Cầu đấu D1-1…D1-4 (L1, L2, L3, N), PE → QF1 → KM1 → FR1 → D2-1…3 → bơm 1; QF2 → KM2 → FR2 → D2-4…6 → bơm 2.'], ['Rơ le bảo vệ bơm', 'Hai rơ le KQ510 (LS1, LS2), nguồn L3 – N qua FU1. Ngõ vào: COM nối đất, R1 rò nước khoang dầu, R2 rò nước khoang động cơ, R3 rò nước hộp đấu dây, K1 quá nhiệt.'], ['Đấu tín hiệu bơm', 'Bơm 1: cầu D3-6…9. Bơm 2: cầu D3-11…14. Tiếp điểm J1…J4 của KQ510 đưa vào mạch điều khiển để dừng bơm và báo sự cố.']]],
    27: ['Tủ 2 bơm dòng E, vỏ thép, bộ điều khiển PCM820G', [['Mạch động lực', 'D1 → QF1/KM1/FR1 → bơm M1; QF2/KM2/FR2 → bơm M2.'], ['Bộ điều khiển PCM820G', 'Nguồn AC220 V (13–14) qua FU1; ngõ vào phao 1#, 2# (6–7); phát hiện sự cố bơm 1, bơm 2 (9–10) từ FR và tín hiệu quá nhiệt D3; ngõ ra điều khiển (11–12) cấp KM1, KM2.']]],
    28: ['Tủ 3 bơm dòng E, vỏ thép', [['Mạch động lực', 'D1 → QF1…QF3 → KM1…KM3 → FR1…FR3 → D2-1…9 → bơm M1…M3.'], ['Mạch điều khiển', 'Công tắc Tay – Dừng – Tự động, nút khởi động tay, đèn báo cho từng bơm; logic phao và luân phiên. Sơ đồ mạch điều khiển chi tiết giao kèm tủ.']]],
    29: ['Tủ 3 bơm dòng B, vỏ thép', [['Mạch động lực', 'D1 → QF1…QF3/KM1…KM3/FR1…FR3 → bơm M1…M3.'], ['Rơ le bảo vệ bơm', 'Ba rơ le KQ510 (LS1…LS3) nhận tín hiệu bảo vệ của ba bơm qua cầu D4; tiếp điểm J1…J3 đưa vào mạch điều khiển.']]],
    30: ['Tủ 3 bơm dòng E, vỏ thép, bộ điều khiển PCM830G', [['Mạch động lực', 'D1 → QF1…QF3/KM1…KM3/FR1…FR3 → bơm M1…M3.'], ['Bộ điều khiển PCM830G', 'Nguồn AC220 V (19–20); ngõ vào phao 1#, 2#, 3#; phát hiện sự cố bơm 1, 2, 3 từ FR1…FR3; ngõ ra điều khiển cấp KM1…KM3.']]]
  };
  DOC.dgImgs = d => d === 25 ? ['img/dg/d25a.png', 'img/dg/d25b.png', 'img/dg/d25c.png'] : [`img/dg/d${d}.png`];

  const nb = n => n === 1 ? '1 bơm' : n === 2 ? '2 bơm' : '3 bơm';
  const opMode = n => n === 1 ? 'Chạy, dừng theo phao' : n === 2 ? '1 bơm chạy, 1 bơm dự phòng, luân phiên tự động; 2 bơm chạy đồng thời khi nước lên mức cao' : 'Luân phiên tự động; gọi thêm bơm thứ hai, thứ ba khi nước lên các mức cao hơn';
  const pumpWord = (c) => c.app || 'bơm chìm';
  const pumps = (n, app) => { app = (app || 'bơm chìm').trim(); return n + ' ' + (/^bơm/i.test(app) ? app : 'bơm ' + app); };

  function protList(r) {
    const p = ['Ngắn mạch', 'Quá tải', 'Mất pha'];
    if (r.type === 'B') p.push('Rò nước khoang dầu', 'Rò nước khoang động cơ', ...(r.mat === 'PE' ? [] : ['Rò nước hộp đấu dây']), 'Quá nhiệt cuộn dây');
    else if (r.kW >= 11) p.push('Quá nhiệt động cơ');
    if (r.mat === 'PE') p.push('Quá áp, thấp áp', 'Chạy khô (cạn nước)', 'Kẹt rotor');
    if (r.el) p.push('Chống dòng rò');
    if (r.n > 1) p.push('Tự chuyển bơm khi sự cố');
    return p.slice(0, 8);
  }

  // ===================== TÀI LIỆU KỸ THUẬT =====================
  DOC.tech = function (c, S) {
    const r = c.r, n = r.n, PE = r.mat === 'PE', B = r.type === 'B', PCM = r.panel.startsWith('PCM');
    const Ival = c.I > 0 ? +c.I : KQ.estCurrent(c.kW), Iest = !(c.I > 0);
    const Itxt = (Iest ? '≈ ' : '') + fa(Ival) + ' A';
    const Co = S.company;
    const title = `Tủ điều khiển ${esc(pumps(n, c.app))} ${fk(c.kW)} kW`;
    const matTxt = PE ? 'vỏ PE' : 'vỏ thép';
    const pages = []; let pn = 1;
    const page = (body, cls = '') => { pn++; pages.push(`<section class="pg ${cls}"><img class="kqh" src="img/kq-logo.png">${body}<div class="foot"><span><b>${esc(Co.short)}</b> · ${title} · ${esc(r.code)}, ${matTxt}</span><span>${pn}</span></div></section>`); };
    const photo = 'img/' + (PE ? 'pe-hero.png' : r.photo);
    const prot = protList(r);

    // bìa
    pages.push(`<section class="pg cover">
 <div class="top"><div class="brand"><span class="bq">${esc(Co.name.toUpperCase())}<i>Hotline ${esc(Co.hotline)} · ${esc(Co.email)}</i></span><img class="kql" src="img/kq-logo-w.png"></div>
 <div class="ctag">TÀI LIỆU KỸ THUẬT</div>
 <h1>${title}</h1>
 <p class="sub">Tủ điều khiển bơm Kaiquan · Model ${esc(r.code)}${PCM ? ' (' + r.panel + ')' : ''} · ${n === 1 ? 'tự động chạy, dừng theo phao' : n === 2 ? '1 bơm chạy, 1 bơm dự phòng, tự động luân phiên' : '3 bơm tự động luân phiên'}</p></div>
 <img class="hero${PE ? '' : ' st'}" src="${photo}" alt="">
 <div class="cspec">
  <div><b>${n} × ${fk(c.kW)} kW</b>Công suất bơm điều khiển</div>
  <div><b>3 pha 380 V</b>Nguồn cấp 50 Hz</div>
  <div><b>${Itxt}</b>Dòng định mức mỗi bơm${Iest ? ' (tham khảo)' : ''}</div>
  <div><b>${esc(r.size || 'theo hãng')}</b>${PE ? 'Vỏ nhựa PE IP55' : 'Vỏ thép carbon'} (mm)</div>
 </div>
 <div class="cprot"><b>Bảo vệ chính</b>${prot.map(x => `<span>${x}</span>`).join('')}</div>
 <div class="cbar"><span>${esc(Co.address)}</span><span>Phiên bản ${c.dateObj.getMonth() + 1}/${c.dateObj.getFullYear()}</span></div>
</section>`);

    // trang 2: phạm vi, bơm, tủ
    const scope = `<p>Tài liệu này áp dụng cho tủ điều khiển ${esc(pumps(n, c.app))}, mỗi bơm ${fk(c.kW)} kW${c.project ? ', công trình ' + esc(c.project) : ''}. ` +
      (n === 1 ? 'Bơm chạy, dừng tự động theo công tắc phao trong hố thu.' : n === 2 ? 'Hai bơm lắp song song trong hố, vận hành theo chế độ 1 bơm chạy, 1 bơm dự phòng, tự động đổi bơm sau mỗi lần chạy. Khi nước vào nhiều, bơm thứ hai được đóng thêm.' : 'Ba bơm lắp song song trong hố, tự động luân phiên; khi nước vào nhiều, tủ lần lượt gọi thêm bơm thứ hai và thứ ba.') + '</p>' +
      (B ? '<p>Bơm sử dụng là loại <b>có dây tín hiệu bảo vệ</b> (cảm biến rò nước và cảm biến nhiệt cuộn dây), vì vậy chọn tủ dòng <b>KQK-B</b>. Tủ nhận các tín hiệu này để dừng bơm khi có rò nước hoặc quá nhiệt, tránh cháy động cơ.</p>'
        : '<p>Bơm sử dụng là loại <b>không có dây tín hiệu bảo vệ</b> (không có cảm biến rò nước, cảm biến nhiệt cuộn dây đưa về tủ), vì vậy chọn tủ dòng <b>KQK-E</b>. ' + (PE ? 'Tủ bảo vệ động cơ dựa trên dòng điện và điện áp đo được: quá tải, mất pha, quá áp, thấp áp, chạy khô, kẹt rotor.' : 'Tủ bảo vệ động cơ bằng áptômát và rơ le nhiệt: ngắn mạch, quá tải, mất pha.' + (r.kW >= 11 ? ' Tủ 11–22 kW có thêm ngõ vào bảo vệ quá nhiệt động cơ.' : '')) + '</p>');
    const pump = [['Loại bơm', esc(c.app ? c.app[0].toUpperCase() + c.app.slice(1) : 'Bơm chìm') + (B ? ', có dây tín hiệu bảo vệ rò nước, quá nhiệt' : ', không có dây tín hiệu bảo vệ')], ['Công suất động cơ', fk(c.kW) + ' kW, mỗi bơm']];
    if (c.Q || c.H) pump.push(['Điểm làm việc', [c.Q ? 'Lưu lượng ' + esc(c.Q) + ' m³/h' : '', c.H ? 'cột áp ' + esc(c.H) + ' m' : ''].filter(Boolean).join(' · ')]);
    pump.push(['Điện áp / tần số', '3 pha 380 V / 50 Hz'], ['Dòng định mức', Iest ? `≈ ${fa(Ival)} A (giá trị tham khảo cho động cơ ${fk(c.kW)} kW; lấy theo nhãn bơm thực tế)` : `${fa(Ival)} A`],
      ['Khởi động', 'Trực tiếp; dòng khởi động 5–7 lần dòng định mức trong vài giây'], ['Làm mát', 'Theo hướng dẫn của bơm; với bơm làm mát qua vỏ, động cơ phải ngập trong nước khi chạy'], ['Số lượng', n === 1 ? '1 bơm' : `${n} bơm cùng công suất, lắp song song trong một hố`]);
    if (c.pumpNote) pump.push(['Ghi chú', esc(c.pumpNote)]);
    const cab = [['Model', `<b>${esc(r.code)}</b>${PCM ? ' (bản ' + r.panel + ')' : ''}`], ['Số bơm điều khiển', `${nb(n)}, mỗi bơm ${fk(r.kW)} kW (nấc công suất tủ)`], ['Phương thức vận hành', opMode(n)],
      ['Nguồn cấp', '3 pha 4 dây 380 V AC, 50 Hz + dây tiếp địa'], ['Khởi động', 'Trực tiếp (DOL)'], ['Cấu hình linh kiện', KQ.TXT.cfg[r.cfg].replace('T – thông dụng (', 'T – thông dụng (thiết bị đóng cắt ').replace('G – cao cấp (', 'G – cao cấp (thiết bị đóng cắt ')]];
    if (PE) cab.push(['Đo lường, bảo vệ', `Bo điều khiển đo dòng từng bơm qua biến dòng${n > 1 ? ' CT1, CT2' : ' CT1'}, đo điện áp nguồn; bảo vệ quá tải điện tử`]);
    cab.push(['Mặt tủ', PE ? 'Màn hình hiển thị trạng thái, dòng điện, điện áp, cảnh báo, sự cố; phím cài đặt, chuyển Tay/Tự động, tra cứu và reset sự cố'
      : PCM ? `Bộ điều khiển ${r.panel}: hiển thị trạng thái, chọn chế độ, luân phiên và báo sự cố từng bơm` : 'Đèn báo nguồn, chạy, sự cố; công tắc Tay – Dừng – Tự động; nút khởi động/dừng từng bơm'],
      ['Điều khiển tự động', `Công tắc phao (${n === 1 ? '1 phao' : n === 2 ? '1 hoặc 2 phao' : '1 đến 3 phao'})`]);
    if (r.ba || r.el) cab.push(['Tùy chọn kèm theo', [r.ba ? 'Tín hiệu phản hồi BA/BMS' : '', r.el ? 'Bảo vệ chống dòng rò' : ''].filter(Boolean).join('; ')]);
    cab.push(['Vỏ tủ', (PE ? 'Nhựa PE, IP55, ' : 'Thép carbon sơn tĩnh điện, ') + (r.size ? r.size + ' mm (C×R×S)' : 'kích thước theo hãng') + ', treo tường' + (PE ? '; cáp vào qua ốc siết cáp ở đáy tủ' : '')],
      ['Điều kiện môi trường', 'Độ cao ≤ 2000 m; nhiệt độ &lt; +40 °C; độ ẩm ≤ 90 % (25 °C); không có khí ăn mòn, dễ nổ; lắp thẳng đứng, nghiêng ≤ 5°']);
    page('<h2>1. Phạm vi tài liệu</h2>' + scope + '<h2 class="mt6">2. Thông số bơm được điều khiển</h2>' + kv(pump) + '<h2 class="mt6">3. Thông số tủ điều khiển</h2>' + kv(cab), 'tight');

    // trang 3: hình + chức năng
    const desc = PE ? `<p>Tủ vỏ nhựa PE, cấp bảo vệ IP55, treo tường. Mặt tủ có màn hình và phím bấm: xem trạng thái từng bơm, dòng điện, điện áp; cài đặt ngưỡng bảo vệ; chuyển chế độ Tay/Tự động; chạy, dừng bơm khi chạy tay; tra cứu và reset sự cố.</p><p>Bên trong: áptômát QF, ${n > 1 ? 'hai công tắc tơ KM1, KM2, hai biến dòng CT1, CT2' : 'công tắc tơ KM, biến dòng CT1'}, bo điều khiển và bo hiển thị. Cáp nguồn, cáp bơm và cáp phao đi vào qua các ốc siết cáp ở đáy tủ.</p>`
      : PCM ? `<p>Tủ vỏ thép carbon, cửa có khóa, treo tường. Mặt tủ lắp bộ điều khiển ${r.panel}: chọn chế độ, hiển thị trạng thái chạy và sự cố từng bơm, điều khiển luân phiên theo phao.</p><p>Bên trong: áptômát, công tắc tơ, rơ le nhiệt riêng cho từng bơm; cầu đấu nguồn, cầu đấu bơm, cầu đấu tín hiệu.</p>`
        : `<p>Tủ vỏ thép carbon, cửa có khóa, treo tường. Trên mặt tủ có đèn báo nguồn, đèn chạy và đèn sự cố cho từng bơm, công tắc chọn Tay – Dừng – Tự động, nút khởi động và dừng bơm khi chạy tay.</p><p>Bên trong: áptômát, công tắc tơ, rơ le nhiệt riêng cho từng bơm${B ? `; ${n === 1 ? 'rơ le bảo vệ KQ510' : n + ' rơ le bảo vệ KQ510'} nhận tín hiệu rò nước, quá nhiệt` : ''}; mạch điều khiển ${n > 1 ? 'luân phiên ' : ''}theo phao; cầu đấu nguồn, cầu đấu bơm, cầu đấu tín hiệu.</p>`;
    const F = KQ.funcs(r);
    page('<h2>4. Hình ảnh tủ</h2>' + `<div class="one"><figure><img src="${photo}"></figure><div>${desc}<p class="tn">Ảnh minh họa; bố trí mặt tủ và nhãn công suất thực tế theo model đặt hàng.</p></div></div>` +
      '<h2 class="mt6">5. Chức năng và bảo vệ</h2>' + `<table class="fn"><thead><tr><th>Chức năng</th><th>Tủ ${esc(r.code)}</th></tr></thead><tbody>` +
      F.map(([f, v]) => `<tr><td>${f}</td><td class="${v === 's' ? 'y' : 'n'}">${v === 's' ? '●' : v === 'o' ? '○' : '–'}</td></tr>`).join('') +
      '</tbody></table><p class="tn">● có sẵn &nbsp; ○ tùy chọn, đặt hàng riêng' + (B ? '' : ' &nbsp; – không áp dụng vì bơm không có dây tín hiệu bảo vệ') + '.</p>');

    // trang 4: nguyên lý
    const modes = [['Tự động', 'Bơm chạy, dừng theo công tắc phao. Đây là chế độ làm việc bình thường của trạm bơm.'],
      ['Tay', `Người vận hành chạy, dừng ${n > 1 ? 'từng bơm' : 'bơm'} bằng ${PE ? 'phím' : 'nút'} trên mặt tủ, dùng khi chạy thử, bảo trì hoặc khi phao hỏng. Ở chế độ tay vẫn giữ các bảo vệ ngắn mạch, quá tải, mất pha${B ? ', rò nước, quá nhiệt' : PE ? ', quá áp, thấp áp' : ''}.`],
      ['Dừng', `Cắt lệnh chạy ${n > 1 ? 'tất cả các bơm' : 'bơm'}. Khi sửa chữa trong tủ hoặc ở bơm, cắt áptômát.`]];
    const flFig = n === 1 ? `<div class="figrow fl2 f1"><figure>${floatsvg(1, true)}<figcaption>Lắp 1 phao</figcaption></figure></div>`
      : `<div class="figrow fl2"><figure>${floatsvg(1)}<figcaption>Lắp 1 phao (cổng phao 1)</figcaption></figure><figure>${floatsvg(n)}<figcaption>Lắp ${n} phao (cổng phao 1${n === 3 ? ', 2 và 3' : ' và 2'})</figcaption></figure></div>`;
    const flOps = n === 1 ? '<li><b>Mức cao (phao lên)</b>: tủ chạy bơm.</li><li><b>Mức thấp (phao xuống)</b>: dừng bơm.</li>'
      : `<li><b>Mức cao (phao 1 lên)</b>: tủ chạy một bơm. Lần thứ nhất chạy bơm 1, lần sau chạy bơm 2${n === 3 ? ', rồi bơm 3' : ''}, cứ thế luân phiên để các bơm mòn đều và bơm dự phòng luôn sẵn sàng.</li><li><b>Mức thấp (phao 1 xuống)</b>: dừng bơm đang chạy.</li>` +
      (n === 2 ? '<li><b>Mức chạy bổ sung (phao 2 lên)</b>: nước vào nhiều hơn khả năng một bơm, tủ đóng thêm bơm còn lại, hai bơm chạy đồng thời. Phao 2 xuống thì dừng bơm bổ sung.</li><li>Nếu chỉ lắp một phao vào cổng phao 2 thì hai bơm khởi động đồng thời khi phao lên.</li>'
        : '<li><b>Phao 2 lên</b>: tủ gọi thêm bơm thứ hai. <b>Phao 3 lên</b>: khi hai bơm không đáp ứng, tủ gọi thêm bơm thứ ba.</li><li>Lắp 1 phao vào cổng 3 thì cả ba bơm khởi động đồng thời; lắp vào cổng 2 thì hai bơm bất kỳ khởi động đồng thời.</li>');
    const fault = B ? `<p>Khi bơm đang chạy bị quá tải, mất pha, rò nước khoang dầu, khoang động cơ, hộp đấu dây hoặc quá nhiệt cuộn dây, tủ dừng bơm đó, báo sự cố${n > 1 ? ' và tự động chuyển sang bơm còn lại' : ''}. Bơm sự cố bị khóa cho đến khi người vận hành kiểm tra và reset. Sự cố của bơm nào thì kiểm tra bơm đó trước khi reset.</p>`
      : PE ? `<p>Khi bơm đang chạy bị quá tải, mất pha, kẹt rotor hoặc chạy khô (dòng thấp bất thường do cạn nước), tủ dừng bơm đó, hiển thị mã sự cố trên màn hình${n > 1 ? ' và tự động chuyển sang bơm còn lại' : ''}. Khi điện áp nguồn quá cao hoặc quá thấp, tủ không cho bơm chạy cho đến khi điện áp trở lại bình thường. Bơm sự cố bị khóa cho đến khi người vận hành kiểm tra và reset trên mặt tủ.</p><p>Chống kẹt: bơm đứng lâu không chạy, tủ cho chạy ngắn định kỳ để cánh bơm không bị bùn cặn bám kẹt. Bảo vệ khởi động/dừng liên tục: hạn chế bơm đóng cắt quá dày khi phao dao động.</p>`
        : `<p>Khi bơm đang chạy bị ngắn mạch, quá tải hoặc mất pha${r.kW >= 11 ? ', quá nhiệt động cơ' : ''}, áptômát hoặc rơ le nhiệt cắt bơm đó, đèn sự cố sáng${n > 1 ? ', tủ tự động chuyển sang bơm còn lại' : ''}. Kiểm tra nguyên nhân rồi reset rơ le nhiệt trước khi cho bơm chạy lại.</p>`;
    page('<h2>6. Nguyên lý hoạt động</h2><h3>6.1. Chế độ vận hành</h3>' + kv(modes) + '<h3 class="mt4">6.2. Điều khiển theo phao</h3>' + flFig + `<ol class="op mt4">${flOps}</ol>` + '<h3 class="mt4">6.3. Xử lý sự cố</h3>' + fault);

    // sơ đồ
    const D = DG[r.diag], imgs = DOC.dgImgs(r.diag);
    const im = r.diag === 25 ? imgs.map((s, i) => `<figure class="dg m"><img src="${s}"><figcaption>${['Mạch động lực', 'Mạch điều khiển bơm 1, bơm 2', 'Mạch tín hiệu, báo động'][i]}</figcaption></figure>`).join('') : `<figure class="dg"><img src="${imgs[0]}"></figure>`;
    page(`<h2 style="margin-bottom:1mm">7. Sơ đồ điện</h2><div class="dgh"><span>Sơ đồ nguyên lý</span><b>${D[0]}</b></div><div class="dgw${r.diag === 25 ? '' : ' sm'}">${im}</div>` +
      '<table class="kv dgt">' + D[1].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('') + '</table>' + (r.outCat ? '<p class="tn">Sơ đồ cùng loại tham khảo; sơ đồ chính xác cho mã này giao kèm tủ.</p>' : ''), 'dgp');

    // đấu nối
    const tot = Ival * n, cab1 = KQ.cable(tot);
    const TER = [];
    if (PE) {
      TER.push(['L1, L2, L3, N, GND', 'Nguồn 3 pha 380 V + trung tính + tiếp địa', `Cu ${cab1} + PE (tham khảo)`]);
      for (let i = 1; i <= n; i++) TER.push([n > 1 ? `U${i}, V${i}, W${i}` : 'U, V, W', `Cáp động lực bơm ${n > 1 ? i : ''}`.trim(), 'Theo cáp của bơm']);
      TER.push(['Dây tiếp địa bơm', 'Vỏ bơm nối GND tủ', 'Bắt buộc']);
      TER.push(['GND – DI4', n > 1 ? 'Phao 1: chạy/dừng bơm luân phiên' : 'Phao: chạy/dừng bơm', 'Tiếp điểm khô, cáp 2×0,75 mm²']);
      if (n > 1) TER.push(['GND – DI5', 'Phao 2: chạy bơm bổ sung', 'Tiếp điểm khô, cáp 2×0,75 mm²']);
      if (B) TER.push(['R1, R2, K1' + (n > 1 ? ' (từng bơm)' : ''), 'Rò nước khoang dầu, khoang động cơ; nhiệt cuộn dây', 'Đấu đúng thứ tự theo nhãn dây của bơm']);
    } else {
      TER.push(['D1: L1, L2, L3, N, PE', 'Nguồn 3 pha 380 V + trung tính + tiếp địa', `Cu ${cab1} + PE (tham khảo)`]);
      for (let i = 1; i <= n; i++) TER.push([`D2-${3 * i - 2}…${3 * i} (U, V, W)`, `Cáp động lực bơm ${n > 1 ? i : ''}`.trim(), 'Theo cáp của bơm']);
      TER.push(['Dây tiếp địa bơm', 'Vỏ bơm nối PE tủ', 'Bắt buộc']);
      if (B) TER.push([n === 3 ? 'Cầu D4' : 'Cầu D3 (tín hiệu bơm)', 'Rò nước khoang dầu, khoang động cơ, hộp đấu dây; nhiệt cuộn dây', 'Đấu đúng thứ tự theo nhãn dây của bơm']);
      else if (r.kW >= 11) TER.push(['Cầu D3 (quá nhiệt)', 'Tiếp điểm nhiệt của động cơ (nếu bơm có)', 'Không có thì nối tắt theo hướng dẫn tủ']);
      TER.push([PCM ? 'Ngõ vào phao 1#…' + n + '#' : `Cầu D3 (phao${n > 1 ? ' 1…' + n : ''})`, 'Tiếp điểm khô, thường mở', 'Cáp 2×0,75 mm²']);
    }
    const notes = B ? ['Không nối tắt dây cảm biến của bơm để chạy thử. Khi đó tủ không bảo vệ được động cơ khi rò nước hoặc quá nhiệt.', 'Dây cảm biến đi theo cáp bơm hoặc cáp riêng, tránh đi chung máng dài với cáp động lực khác để giảm nhiễu.', 'Kiểm tra cảm biến rò nước bằng đồng hồ trước khi đấu: điện trở lớn là bình thường, điện trở nhỏ là khoang đã có nước.', 'Dây tiếp địa bơm phải nối vào điểm PE của tủ, vì cảm biến rò nước đo so với đất.']
      : PE ? ['Ngõ vào phao chỉ đấu tiếp điểm khô. Không đưa điện áp ngoài vào các ngõ này.', 'Cáp đi vào tủ qua ốc siết cáp, siết chặt đúng cỡ cáp; ốc siết không dùng phải giữ nút bịt. Không khoan thêm lỗ trên vỏ, nếu không vỏ không còn đạt IP55.', 'Cáp phao đi tách khỏi cáp động lực khi có thể để tránh nhiễu.', 'Dây tiếp địa của bơm và của nguồn phải nối vào điểm GND của tủ.']
        : ['Ngõ vào phao chỉ đấu tiếp điểm khô.', 'Đấu cáp bơm đúng thứ tự pha; kiểm tra chiều quay khi chạy thử.', 'Cáp phao đi tách khỏi cáp động lực khi có thể để tránh nhiễu.', 'Dây tiếp địa của bơm và của nguồn phải nối vào thanh PE của tủ.'];
    const SYM = PE ? [['QF', 'Áptômát, bảo vệ ngắn mạch mạch động lực'], [n > 1 ? 'KM1, KM2' : 'KM', 'Công tắc tơ đóng cắt bơm'], [n > 1 ? 'CT1, CT2' : 'CT1', 'Biến dòng đo dòng bơm'], ['Control board', 'Bo điều khiển: logic phao, luân phiên, bảo vệ'], ['Display board', 'Bo hiển thị, phím bấm trên mặt tủ'], ['R, S', 'Nguồn cấp cho bo điều khiển'], [n > 1 ? '1A, 2A' : '1A', 'Ngõ ra điều khiển cuộn hút công tắc tơ'], ['DI4, DI5, GND', 'Ngõ vào phao'], ...(B ? [['R1, R2, K1', 'Ngõ vào cảm biến bảo vệ của bơm']] : []), [n > 1 ? 'M1, M2' : 'M', 'Động cơ bơm']]
      : [['QF1' + (n > 1 ? '…QF' + n : ''), 'Áptômát bảo vệ ngắn mạch, quá tải mạch động lực'], ['KM1' + (n > 1 ? '…KM' + n : ''), 'Công tắc tơ đóng cắt bơm'], ['FR1' + (n > 1 ? '…FR' + n : ''), 'Rơ le nhiệt bảo vệ quá tải'], ['FU', 'Cầu chì mạch điều khiển'], ...(B ? [['KQ510 (LS1' + (n > 1 ? '…LS' + n : '') + ')', 'Rơ le bảo vệ rò nước, quá nhiệt bơm']] : []), ...(PCM ? [[r.panel, 'Bộ điều khiển bơm: phao, luân phiên, báo sự cố']] : [['SA, SB', 'Công tắc chọn chế độ, nút nhấn chạy tay'], ['HR, HG', 'Đèn báo nguồn, chạy, sự cố']]), ['D1', 'Cầu đấu nguồn vào'], ['D2', 'Cầu đấu cáp động lực ra bơm'], ['D3' + (n === 3 && B ? ', D4' : ''), 'Cầu đấu tín hiệu phao, cảm biến bơm'], ['M1' + (n > 1 ? '…M' + n : ''), 'Động cơ bơm']];
    page('<h2>8. Đấu nối</h2>' + kv(TER, ['Đầu dây', 'Nội dung', 'Ghi chú']) +
      `<p class="tn">Tiết diện cáp nguồn ghi ở trên là giá trị tham khảo cho tổng dòng ${n > 1 ? n + ' bơm chạy đồng thời ' : ''}khoảng ${fa(tot)} A; tính lại theo chiều dài tuyến cáp, cách lắp và tiêu chuẩn thiết kế của công trình.</p>` +
      `<div class="notes mt4"><h3>Lưu ý khi đấu dây${B ? ' tín hiệu bảo vệ' : ''}</h3><ol>${notes.map(x => `<li>${x}</li>`).join('')}</ol></div>` +
      '<h2 class="mt6">9. Ký hiệu thiết bị</h2><table class="sy"><tbody>' + SYM.map(([a, b]) => `<tr><td><b>${a}</b></td><td>${b}</td></tr>`).join('') + '</tbody></table>');

    // lắp đặt, chạy thử
    const starts = c.kW <= 4 ? '10–15' : c.kW <= 11 ? '8–10' : '6–8';
    const set = PE ? [['Dòng bảo vệ quá tải', `≈ 1,05 × dòng định mức ghi trên nhãn bơm (với ${fa(Ival)} A: khoảng ${fa(Ival * 1.05)} A)`], ['Ngưỡng chạy khô, quá áp, thấp áp, thời gian trễ', 'Cài trên màn hình theo hướng dẫn sử dụng giao kèm tủ; kiểm tra lại sau khi đo dòng chạy thực tế']]
      : [['Rơ le nhiệt FR', `${fa(Ival * 1.05)} A (≈ 1,05 × dòng định mức ${fa(Ival)} A)`], ...(B ? [['Rơ le bảo vệ KQ510', 'Để mặc định nhà sản xuất; không nối tắt ngõ vào cảm biến']] : []), ...(PCM ? [[r.panel, 'Cài đặt theo hướng dẫn sử dụng giao kèm tủ']] : [])];
    page('<h2>10. Lắp đặt và chạy thử</h2><h3>10.1. Lắp đặt</h3><ol class="op">' +
      `<li>Lắp tủ ở nơi khô ráo, không ngập, gần hố bơm; mặt tủ dễ quan sát và thao tác${PE ? '; tránh nắng, mưa chiếu trực tiếp lên màn hình' : ''}. Treo tường thẳng đứng, đáy tủ cách sàn tối thiểu 0,5 m (tham khảo).</li>` +
      '<li>Treo phao trên cột treo riêng, tránh vướng ống xả, xích kéo bơm và dòng nước chảy vào. Mức dừng bơm phải đảm bảo bơm vẫn ngập nước theo yêu cầu của bơm.</li>' +
      `<li>Khoảng cách giữa mức chạy và mức dừng đủ lớn để bơm không khởi động quá dày; số lần khởi động tham khảo không quá ${starts} lần/giờ cho bơm ${fk(c.kW)} kW.</li>` +
      (n > 1 ? `<li>Phao ${n === 2 ? '2' : '2, 3'} đặt cao hơn phao 1, dưới cao độ ống nước vào hố.</li>` : '') + '</ol>' +
      '<h3 class="mt4">10.2. Kiểm tra trước khi đóng điện</h3><ol class="op"><li>Đo cách điện cuộn dây bơm so với đất bằng megaohm kế 500 V: ≥ 2 MΩ (bơm mới thường ≥ 20 MΩ).</li><li>Kiểm tra điện áp nguồn 380 V ± 10 %, đủ 3 pha, đúng thứ tự pha.</li><li>Siết lại toàn bộ đầu cốt, cầu đấu; kiểm tra dây tiếp địa.</li></ol>' +
      '<h3 class="mt4">10.3. Cài đặt thông số khuyến nghị</h3>' + kv(set) +
      '<h3 class="mt4">10.4. Chạy thử</h3><ol class="op">' +
      `<li>Chế độ Tay: chạy ${n > 1 ? 'từng bơm' : 'bơm'} vài giây, kiểm tra chiều quay (đổi 2 pha nếu sai), ${PE ? 'đọc dòng trên màn hình' : 'đo dòng 3 pha'}, so với dòng trên nhãn bơm.</li>` +
      (n === 1 ? '<li>Chế độ Tự động: nâng phao bằng tay, kiểm tra bơm chạy; hạ phao, bơm dừng.</li>'
        : `<li>Chế độ Tự động: nâng phao 1 bằng tay, kiểm tra bơm 1 chạy; hạ phao, bơm dừng; nâng lần nữa, bơm 2 chạy.</li><li>Nâng đồng thời các phao, kiểm tra ${n} bơm cùng chạy.</li>`) +
      `<li>Giả lập sự cố ${B ? '(ngắt dây nhiệt K1 của bơm đang chạy)' : PE ? '(cài tạm dòng quá tải thấp hơn dòng chạy thực tế)' : '(tác động nút test của rơ le nhiệt)'}, kiểm tra tủ báo lỗi${n > 1 ? ' và chuyển sang bơm còn lại' : ' và dừng bơm'}; sau đó trả lại cài đặt và reset.</li></ol>`);

    // bảo trì, sự cố
    const TS = [['Bơm không chạy ở chế độ Tự động', 'Tủ đang ở chế độ Tay hoặc Dừng; phao kẹt hoặc đứt dây; bơm đang bị khóa sự cố', 'Kiểm tra chế độ, phao; xem sự cố, xử lý rồi reset'],
      ['Báo quá tải', 'Bơm kẹt rác, cánh mòn, điện áp thấp, cài đặt dòng sai', 'Kéo bơm lên vệ sinh; đo điện áp; kiểm tra giá trị cài đặt'],
      ['Báo mất pha', 'Mất một pha nguồn, lỏng đầu cốt, hỏng tiếp điểm công tắc tơ', 'Đo điện áp 3 pha tại cầu đấu nguồn và sau công tắc tơ']];
    if (B) TS.push(['Báo rò nước', 'Nước vào khoang dầu, khoang động cơ hoặc hộp đấu dây do mòn phớt, hỏng gioăng', 'Dừng bơm, đưa bơm về kiểm tra phớt, thay dầu; không nối tắt cảm biến'], ['Báo quá nhiệt', 'Động cơ không ngập nước, chạy liên tục quá tải, khởi động quá dày', 'Kiểm tra mức dừng phao, lưu lượng vào hố']);
    if (PE) TS.push(['Báo chạy khô', 'Mức dừng phao quá thấp, bơm hút khí; tắc lưới chắn rác', 'Chỉnh lại vị trí phao; vệ sinh bơm; kiểm tra ngưỡng cài đặt'], ['Báo quá áp, thấp áp', 'Điện áp lưới dao động, sụt áp trên cáp nguồn dài', 'Đo điện áp lúc bơm chạy; kiểm tra tiết diện cáp nguồn']);
    TS.push(['Bơm chạy liên tục không dừng', 'Phao kẹt ở trên; ống xả tắc, van một chiều kẹt; lưu lượng vào lớn hơn khả năng bơm', 'Kiểm tra phao, đường ống, van']);
    const opts = PE && r.type === 'E' ? 'Tùy chọn: tín hiệu BA/BMS (-BA), chống dòng rò (-EL), cả hai (-BA/EL).' : !PE ? 'Tùy chọn thêm: hiển thị dòng/áp, bảo vệ chạy khô, tín hiệu BA/BMS, chống dòng rò, cấu hình G (thiết bị Schneider, Siemens, ABB).' : '';
    page('<h2>11. Bảo trì</h2>' + kv([['Hàng tháng', `${PE ? 'Xem màn hình, lịch sử sự cố' : 'Kiểm tra đèn báo'}; thử chạy ${n > 1 ? 'từng bơm' : 'bơm'} ở chế độ Tay; vệ sinh phao, kiểm tra phao không vướng`], ['3–6 tháng', 'Siết lại cầu đấu, đầu cốt; kiểm tra tiếp điểm công tắc tơ; ghi lại dòng làm việc để so sánh'], ['Hàng năm', `Đo cách điện bơm; vệ sinh bên trong tủ${PE ? ', kiểm tra gioăng cửa, ốc siết cáp' : ''}; kéo bơm lên kiểm tra cánh, phớt, dầu`]], ['Chu kỳ', 'Nội dung']) +
      '<h2 class="mt6">12. Sự cố thường gặp</h2>' + kv(TS, ['Hiện tượng', 'Nguyên nhân thường gặp', 'Cách xử lý']) +
      `<div class="notes mt6"><h3>Thông tin đặt hàng</h3><p style="margin:0">Model <b>${esc(r.code)}</b>${PCM ? ', bản ' + r.panel : ''}, ${PE ? 'vỏ PE IP55' : 'vỏ thép carbon'}${r.size ? ' ' + r.size + ' mm' : ''}. ${opts} Giá tủ không bao gồm công tắc phao; đề nghị đặt kèm ${n === 1 ? '1 phao' : n + ' phao'}.</p>` +
      (c.notes && c.notes.length ? '<ul style="margin:2mm 0 0;padding-left:5mm">' + c.notes.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '') + '</div>');

    // bìa sau
    pages.push(`<section class="pg back"><div class="bk"><img class="kqb" src="img/kq-logo-w.png"><div class="brand2">${esc(Co.name.toUpperCase())}</div>
<p>Nhà phân phối sản phẩm Kaiquan. Cung cấp, tư vấn chọn và lắp đặt bơm chìm nước thải và tủ điều khiển bơm KQK.</p>
<table class="ci"><tr><td>Hotline</td><td>${esc(Co.hotline)}</td></tr><tr><td>Email</td><td>${esc(Co.email)}</td></tr><tr><td>Địa chỉ</td><td>${esc(Co.address)}</td></tr></table>
<p class="small">Thông số tủ theo tài liệu nhà sản xuất phiên bản KQK-E-B 2025/10.${Iest ? ` Dòng điện bơm là giá trị tham khảo cho động cơ ${fk(c.kW)} kW, cần đối chiếu với nhãn bơm thực tế.` : ''} Các giá trị cài đặt và tiết diện cáp là giá trị tham khảo. Nhà sản xuất có quyền thay đổi tài liệu kỹ thuật mà không báo trước.</p></div></section>`);

    return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Tài liệu ${esc(r.code)}</title><link rel="stylesheet" href="doc.css"><style>${fontCss()}${EXTRA}</style></head><body>${pages.join('')}</body></html>`;
  };

  // ===================== BÁO GIÁ =====================
  // Dữ liệu báo giá dạng thuần (dùng chung cho PDF và Excel)
  DOC.cabLines = function (r, kW) {
    const n = r.n, PE = r.mat === 'PE', B = r.type === 'B', PCM = r.panel.startsWith('PCM');
    const lines = [`Điều khiển ${n} bơm × ${fk(kW)} kW, nguồn 3 pha 380 V/50 Hz, khởi động trực tiếp`, opMode(n)[0].toUpperCase() + opMode(n).slice(1)];
    lines.push(B ? `Bảo vệ ngắn mạch, quá tải, mất pha; bảo vệ rò nước và quá nhiệt bơm${PE ? '' : ' (rơ le KQ510)'}${n > 1 ? '; tự chuyển bơm khi sự cố' : ''}`
      : PE ? `Bảo vệ ngắn mạch, quá tải, mất pha, quá áp, thấp áp, chạy khô, kẹt rotor; chống kẹt bơm${n > 1 ? '; tự chuyển bơm khi sự cố' : ''}`
        : `Bảo vệ ngắn mạch, quá tải (rơ le nhiệt), mất pha${r.kW >= 11 ? ', quá nhiệt động cơ' : ''}${n > 1 ? '; tự chuyển bơm khi sự cố' : ''}`);
    lines.push(PE ? 'Màn hình hiển thị dòng, áp, trạng thái, sự cố; chế độ Tay/Tự động' : PCM ? `Bộ điều khiển ${r.panel}; chế độ Tay/Tự động` : 'Chế độ Tay – Dừng – Tự động, đèn báo nguồn, chạy, sự cố');
    if (r.ba || r.el) lines.push([r.ba ? 'Có tín hiệu phản hồi BA/BMS' : '', r.el ? 'có bảo vệ chống dòng rò' : ''].filter(Boolean).join(', ').replace(/^c/, 'C'));
    lines.push(PE ? `Vỏ nhựa PE IP55 ${r.size} mm, treo tường` : `Vỏ thép carbon sơn tĩnh điện${r.size ? ' ' + r.size + ' mm' : ''}, treo tường`);
    lines.push(`Thiết bị đóng cắt cấu hình ${r.cfg} (${r.cfg === 'T' ? 'TENGEN/CHINT/DELIXI' : 'Schneider/Siemens/ABB'})`, 'Hàng mới 100 %');
    return lines;
  };
  // q: {no, dateObj, customer, project, groups:[{tag, c:{r,kW,n,I,app}, pumpName, pumpModel, pumpOrigin, pumpSpec, pumpPrice, pumpQty, cabQty, cabPrice}], extras}
  DOC.quoteData = function (q, S) {
    const Co = S.company, T = S.terms, d = q.dateObj, vatPct = Math.round(S.params.vat * 100);
    const G = q.groups, showTag = G.length > 1 || G.some(g => g.tag);
    const items = [];
    G.forEach((g, gi) => {
      const r = g.c.r, PE = r.mat === 'PE', PCM = r.panel.startsWith('PCM');
      if (showTag) items.push({ group: `${String.fromCharCode(65 + (gi % 26))}. ${g.tag || 'Hạng mục ' + (gi + 1)}` + ` – ${pumps(r.n, g.c.app)} ${fk(g.c.kW)} kW` });
      if (g.pumpName) items.push({ title: g.pumpName, lines: g.pumpSpec ? [g.pumpSpec] : [], model: g.pumpModel || '', origin: g.pumpOrigin || '', unit: 'Cái', qty: g.pumpQty, price: g.pumpPrice || null });
      items.push({ title: `Tủ điều khiển ${r.n} bơm${PCM ? ' (bản ' + r.panel + ')' : ''}`, lines: DOC.cabLines(r, g.c.kW), model: r.code + (r.type === 'B' && PE ? ' (vỏ PE)' : ''), origin: 'Kaiquan / Trung Quốc', unit: 'Bộ', qty: g.cabQty, price: g.cabPrice || null });
    });
    const extra = (q.extras || []).filter(x => x.name && x.qty > 0);
    if (extra.length && showTag) items.push({ group: `${String.fromCharCode(65 + (G.length % 26))}. Phụ kiện` });
    extra.forEach(x => items.push({ title: x.name, lines: [], model: x.model || '', origin: x.origin || '', unit: x.unit || 'Cái', qty: x.qty, price: x.price || null, plain: true }));
    let k = 0; items.forEach(x => { if (!x.group) x.tt = ++k; });
    const goods = items.filter(x => !x.group);
    const priced = goods.every(x => x.price > 0), sub = priced ? goods.reduce((s, x) => s + x.qty * x.price, 0) : null, vat = priced ? Math.round(sub * S.params.vat) : null, tot = priced ? sub + vat : null;
    const scope = T.scope + (extra.some(x => /phao/i.test(x.name)) ? '' : ' Chưa bao gồm công tắc phao.');
    const cond = [['Phạm vi giá', scope], ['Thuế GTGT', `${vatPct} %${T.vatNote ? '. ' + T.vatNote : ''}`], ['Thời gian giao hàng', T.delivery], ['Bảo hành', T.warranty], ['Thanh toán', T.payment], ['Hiệu lực báo giá', T.validity]];
    const codes = [...new Set(G.map(g => g.c.r.code))];
    cond.push(['Tài liệu kèm theo', `Tài liệu kỹ thuật tủ điều khiển ${codes.join(', ')}.`]);
    const anyPump = G.some(g => g.pumpName);
    let hangmuc, intro;
    if (G.length === 1) {
      const g = G[0], r = g.c.r, what = `${pumps(r.n, g.c.app)} ${fk(g.c.kW)} kW`;
      hangmuc = (anyPump ? 'Bơm và tủ điều khiển ' : 'Tủ điều khiển ') + what + (r.n === 2 ? ' (1 chạy, 1 dự phòng)' : '');
      intro = `${Co.name} xin gửi Quý khách báo giá ${anyPump ? 'bơm và ' : ''}tủ điều khiển cho hệ ${what}, 380 V${g.c.I > 0 ? ', dòng định mức ' + fa(g.c.I) + ' A' : ''}, bơm ${r.type === 'B' ? 'có' : 'không có'} dây tín hiệu bảo vệ rò nước và quá nhiệt, như sau:`;
    } else {
      hangmuc = (anyPump ? 'Bơm và tủ điều khiển bơm' : 'Tủ điều khiển bơm') + ` (${G.length} hạng mục)`;
      intro = `${Co.name} xin gửi Quý khách báo giá ${anyPump ? 'bơm và ' : ''}tủ điều khiển bơm theo danh mục dưới đây. Tủ chọn theo công suất và loại bơm của từng hạng mục, nguồn 3 pha 380 V/50 Hz.`;
    }
    return {
      co: { name: Co.name, address: Co.address, hotline: Co.hotline, email: Co.email, signer: Co.signer || '' },
      dateStr: `${Co.city || 'Hà Nội'}, ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`,
      no: q.no, customer: q.customer || 'Quý khách hàng', project: q.project || '', hangmuc, intro,
      items, vatRate: S.params.vat, vatPct, priced, sub, vat, tot, words: priced ? KQ.words(tot) : '', cond
    };
  };

  DOC.quote = function (q, S) {
    const D = DOC.quoteData(q, S), mv = v => v == null ? '' : fm(v);
    return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Báo giá ${esc(D.no)}</title><link rel="stylesheet" href="doc.css"><style>${fontCss()}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:.6mm solid var(--blue);padding-bottom:3mm;margin-bottom:4mm}
.hd .n{font-size:13pt;font-weight:800;color:var(--deep)}.hd .c{font-size:8.5pt;color:var(--mut);line-height:1.5}
h1{text-align:center;font-size:20pt;color:var(--deep);margin:0 0 1mm}.no{text-align:center;color:var(--mut);margin-bottom:4mm}
.to td{border:0;padding:.6mm 0;font-size:9.6pt}.to td:first-child{width:28mm;color:var(--mut)}
.q th{text-align:center}.q{font-size:8.4pt}.q th,.q td{padding:1.2mm 1.4mm}.q td.m{font-weight:600;white-space:nowrap}.q tr.grp td{background:var(--zone);font-weight:700;color:var(--deep)}.q tbody tr{page-break-inside:avoid}.q td.r{text-align:right;white-space:nowrap;min-width:20mm}.q td.c{text-align:center}
.q tfoot td{font-weight:700;background:var(--zone)}.q tfoot tr:last-child td{background:var(--deep);color:#fff}
.sum{margin-top:2mm;font-style:italic}.cond td:first-child{width:42mm}.cond td{padding:1mm 2mm}
.sig{display:flex;justify-content:flex-end;margin-top:4mm;text-align:center}.sig div{width:75mm}
.pg{height:auto;min-height:297mm}</style></head><body><section class="pg">
<div class="hd"><div><div class="n">${esc(D.co.name.toUpperCase())}</div><div class="c">${esc(D.co.address)}<br>Hotline ${esc(D.co.hotline)} · Email ${esc(D.co.email)}</div></div><div class="c" style="text-align:right"><img src="img/kq-logo.png" style="height:11mm;display:block;margin:0 0 1.5mm auto">${esc(D.dateStr)}</div></div>
<h1>BÁO GIÁ</h1><div class="no">Số: ${esc(D.no)}</div>
<table class="to"><tr><td>Kính gửi:</td><td><b>${esc(D.customer)}</b></td></tr>${D.project ? `<tr><td>Công trình:</td><td>${esc(D.project)}</td></tr>` : ''}<tr><td>Hạng mục:</td><td>${esc(D.hangmuc)}</td></tr></table>
<p class="mt4">${esc(D.intro)}</p>
<table class="q"><thead><tr><th>TT</th><th>Tên hàng, thông số kỹ thuật</th><th>Model</th><th>Hãng / Xuất xứ</th><th>ĐVT</th><th>SL</th><th>Đơn giá (VNĐ)</th><th>Thành tiền (VNĐ)</th></tr></thead>
<tbody>${D.items.map((x, i) => x.group ? `<tr class="grp"><td colspan="8">${esc(x.group)}</td></tr>` : `<tr><td class="c">${x.tt}</td><td>${x.plain ? esc(x.title) : '<b>' + esc(x.title) + '</b>'}${x.lines.map(l => '<br>– ' + esc(l)).join('')}</td><td class="c m">${esc(x.model)}</td><td class="c">${esc(x.origin)}</td><td class="c">${esc(x.unit)}</td><td class="c">${x.qty}</td><td class="r">${x.price > 0 ? fm(x.price) : ''}</td><td class="r">${x.price > 0 ? fm(x.qty * x.price) : ''}</td></tr>`).join('')}</tbody>
<tfoot><tr><td></td><td colspan="6">Cộng tiền hàng</td><td class="r">${mv(D.sub)}</td></tr><tr><td></td><td colspan="6">Thuế GTGT ${D.vatPct} %</td><td class="r">${mv(D.vat)}</td></tr><tr><td></td><td colspan="6">TỔNG CỘNG</td><td class="r">${mv(D.tot)}</td></tr></tfoot></table>
<p class="sum">Bằng chữ: ${D.priced ? D.words : '..........................................................................................................................'}</p>
<h3 class="mt4">Điều kiện thương mại</h3><table class="kv cond">${D.cond.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>
<div class="sig"><div><b>${esc(D.co.name.toUpperCase())}</b><br><span class="tn">(Ký, ghi rõ họ tên, đóng dấu)</span>${D.co.signer ? `<br><br><br><br><b>${esc(D.co.signer)}</b>` : ''}</div></div>
</section></body></html>`;
  };
})();
if (typeof module !== 'undefined') module.exports = DOC;
