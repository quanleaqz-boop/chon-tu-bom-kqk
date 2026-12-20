// Xuất báo giá ra Excel ngay trong trình duyệt (exceljs bản web) (giữ công thức để sale sửa giá trong Excel)
window.buildQuoteXlsx = async function (D, logoB64) {
  const wb = new ExcelJS.Workbook();
  wb.creator = D.co.name;
  const ws = wb.addWorksheet('Bao gia', { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.5, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } } });
  ws.columns = [{ width: 5 }, { width: 46 }, { width: 19 }, { width: 15 }, { width: 6 }, { width: 5 }, { width: 14 }, { width: 16 }];
  const F = 'Arial', BLUE = 'FF082F66', ZONE = 'FFEEF4FD', LINE = { style: 'thin', color: { argb: 'FFB9C7DD' } };
  const box = { top: LINE, left: LINE, bottom: LINE, right: LINE };
  const money = '#,##0';
  const put = (addr, v, st = {}) => { const c = ws.getCell(addr); c.value = v; c.font = { name: F, size: 10, ...(st.font || {}) }; if (st.al) c.alignment = st.al; if (st.fill) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.fill } }; if (st.border) c.border = box; if (st.fmt) c.numFmt = st.fmt; return c; };

  put('A1', D.co.name.toUpperCase(), { font: { bold: true, size: 13, color: { argb: BLUE } } });
  put('A2', D.co.address, { font: { size: 9, color: { argb: 'FF55617A' } } });
  put('A3', `Hotline ${D.co.hotline} · Email ${D.co.email}`, { font: { size: 9, color: { argb: 'FF55617A' } } });
  put('H4', D.dateStr, { font: { size: 9, italic: true }, al: { horizontal: 'right' } });
  try {
    if (!logoB64) throw 0;
    const img = wb.addImage({ base64: logoB64, extension: 'png' });
    ws.addImage(img, { tl: { col: 6.3, row: 0.2 }, ext: { width: 120, height: 43 } });
  } catch (e) { }
  ws.getRow(4).border = {};
  for (const col of 'ABCDEFGH') ws.getCell(col + '4').border = { bottom: { style: 'medium', color: { argb: 'FF0B4EA2' } } };

  ws.mergeCells('A6:H6'); put('A6', 'BÁO GIÁ', { font: { bold: true, size: 18, color: { argb: BLUE } }, al: { horizontal: 'center' } });
  ws.mergeCells('A7:H7'); put('A7', 'Số: ' + D.no, { font: { color: { argb: 'FF55617A' } }, al: { horizontal: 'center' } });
  let r = 9;
  const lab = (k, v, bold) => { ws.mergeCells(`B${r}:H${r}`); put('A' + r, k, { font: { color: { argb: 'FF55617A' } } }); put('B' + r, v, { font: { bold } }); r++; };
  // nhãn ngắn nằm ở cột A rộng 5 → gộp A vào B bằng cách viết "Kính gửi: ..." ở cột B
  const lab2 = (k, v, bold) => { ws.mergeCells(`A${r}:H${r}`); const c = put('A' + r, null); c.value = { richText: [{ text: k + ' ', font: { name: F, size: 10, color: { argb: 'FF55617A' } } }, { text: v, font: { name: F, size: 10, bold } }] }; r++; };
  lab2('Kính gửi:', D.customer, true);
  if (D.project) lab2('Công trình:', D.project);
  lab2('Hạng mục:', D.hangmuc);
  r++;
  ws.mergeCells(`A${r}:H${r}`); put('A' + r, D.intro, { al: { wrapText: true, vertical: 'top' } }); ws.getRow(r).height = 30; r += 2;

  const head = ['TT', 'Tên hàng, thông số kỹ thuật', 'Model', 'Hãng / Xuất xứ', 'ĐVT', 'SL', 'Đơn giá (VNĐ)', 'Thành tiền (VNĐ)'];
  head.forEach((h, i) => put(String.fromCharCode(65 + i) + r, h, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: BLUE, border: 1, al: { horizontal: 'center', vertical: 'middle', wrapText: true } }));
  ws.getRow(r).height = 30; r++;
  const first = r;
  const goodsRows = [];
  D.items.forEach((x, i) => {
    if (x.group) { ws.mergeCells(`A${r}:H${r}`); put('A' + r, x.group, { font: { bold: true, color: { argb: BLUE } }, fill: ZONE, border: 1 }); r++; return; }
    goodsRows.push(r);
    put('A' + r, x.tt, { border: 1, al: { horizontal: 'center', vertical: 'top' } });
    const c = put('B' + r, null, { border: 1, al: { wrapText: true, vertical: 'top' } });
    c.value = { richText: [{ text: x.title, font: { name: F, size: 10, bold: !x.plain } }, ...(x.lines.length ? [{ text: '\n– ' + x.lines.join('\n– '), font: { name: F, size: 10 } }] : [])] };
    put('C' + r, x.model, { border: 1, font: { bold: true }, al: { horizontal: 'center', vertical: 'top', wrapText: true } });
    put('D' + r, x.origin, { border: 1, al: { horizontal: 'center', vertical: 'top', wrapText: true } });
    put('E' + r, x.unit, { border: 1, al: { horizontal: 'center', vertical: 'top' } });
    put('F' + r, x.qty, { border: 1, al: { horizontal: 'center', vertical: 'top' } });
    put('G' + r, x.price > 0 ? x.price : null, { border: 1, fmt: money, al: { vertical: 'top' }, fill: 'FFFFF8DC' });
    put('H' + r, { formula: `IF(G${r}="","",F${r}*G${r})`, result: x.price > 0 ? x.qty * x.price : '' }, { border: 1, fmt: money, al: { vertical: 'top' } });
    ws.getRow(r).height = Math.max(x.origin.length > 15 ? 28 : 18, 14 * (Math.ceil(x.title.length / 50) + x.lines.reduce((n, l) => n + Math.ceil((l.length + 2) / 52), 0)));
    r++;
  });
  const last = r - 1;
  const tot = (label, f, res, dark) => {
    ws.mergeCells(`B${r}:G${r}`);
    const st = { font: { bold: true, color: { argb: dark ? 'FFFFFFFF' : 'FF0D1526' } }, fill: dark ? BLUE : ZONE, border: 1 };
    put('A' + r, '', st); put('B' + r, label, st); put('H' + r, { formula: f, result: res == null ? '' : res }, { ...st, fmt: money }); r++;
  };
  const sumR = r;
  tot('Cộng tiền hàng', `IF(OR(${goodsRows.map(k => 'G' + k + '=""').join(',')}),"",${goodsRows.map(k => 'H' + k).join('+')})`, D.sub);
  tot(`Thuế GTGT ${D.vatPct} %`, `IF(H${sumR}="","",ROUND(H${sumR}*${D.vatRate},0))`, D.vat);
  tot('TỔNG CỘNG', `IF(H${sumR}="","",H${sumR}+H${sumR + 1})`, D.tot, true);
  ws.mergeCells(`A${r}:H${r}`); put('A' + r, 'Bằng chữ: ' + (D.priced ? D.words : ''), { font: { italic: true } }); r += 2;

  ws.mergeCells(`A${r}:H${r}`); put('A' + r, 'Điều kiện thương mại', { font: { bold: true, size: 11, color: { argb: BLUE } } }); r++;
  D.cond.forEach(([a, b]) => {
    ws.mergeCells(`A${r}:H${r}`);
    const c = put('A' + r, null, { border: 1, al: { wrapText: true, vertical: 'top' } });
    c.value = { richText: [{ text: a + ': ', font: { name: F, size: 10, bold: true, color: { argb: BLUE } } }, { text: b, font: { name: F, size: 10 } }] };
    ws.getRow(r).height = 15 * Math.ceil((a.length + b.length + 2) / 120); r++;
  });
  r += 1;
  ws.mergeCells(`F${r}:H${r}`); put('F' + r, D.co.name.toUpperCase(), { font: { bold: true }, al: { horizontal: 'center' } }); r++;
  ws.mergeCells(`F${r}:H${r}`); put('F' + r, '(Ký, ghi rõ họ tên, đóng dấu)', { font: { italic: true, size: 9 }, al: { horizontal: 'center' } });
  if (D.co.signer) { r += 4; ws.mergeCells(`F${r}:H${r}`); put('F' + r, D.co.signer, { font: { bold: true }, al: { horizontal: 'center' } }); }
  ws.pageSetup.printArea = `A1:H${r}`;
  return new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
};
