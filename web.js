// Thay cho phần Electron (main.js/preload.js): lưu cài đặt trong trình duyệt, xuất PDF qua trang in, Excel tạo ngay trên máy
(function () {
  const KEY = 'kqk-settings';
  const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không tải được ' + src)); document.head.appendChild(s); });
  const b64 = async url => { const b = await (await fetch(url)).blob(); return new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(b); }); };
  async function deliver(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    // điện thoại: mở bảng chia sẻ (Zalo, Drive, Lưu vào Tệp…); máy tính: tải về
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return { ok: true, path: name }; }
      catch (e) { if (e.name === 'AbortError') return { ok: false }; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return { ok: true, path: name };
  }
  window.api = {
    getSettings: async () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } },
    setSettings: async s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } return true; },
    getData: async () => (await fetch('assets/data.json')).json(),
    exportPdf: async ({ html, name }) => {
      sessionStorage.setItem('kqk-print', JSON.stringify({ html, name: name.replace(/\.pdf$/i, '') }));
      location.href = 'print.html';
      return { ok: true, path: 'mở bản in' };
    },
    exportXlsx: async ({ data, name }) => {
      if (!window.ExcelJS) await loadScript('lib/exceljs.min.js');
      let logo = null; try { logo = await b64('assets/img/kq-logo.png'); } catch (e) { }
      return deliver(await window.buildQuoteXlsx(data, logo), name.replace(/[\\/:*?"<>|]/g, '_'));
    }
  };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
})();
// có bản mới: tải lại một lần để dùng ngay
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) { let r = 0; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!r) { r = 1; location.reload(); } }); }
