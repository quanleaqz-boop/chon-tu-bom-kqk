# Chọn tủ bơm KQK – bản web/điện thoại (PWA)

App chọn tủ điều khiển bơm KQK, xuất tài liệu kỹ thuật (PDF qua trang in) và báo giá nhiều hạng mục (PDF, Excel). Chạy offline sau lần mở đầu, cài lên màn hình chính Android/iPhone.

- Mã giao diện chung với bản Windows (Electron 1.4.0): `logic.js`, `docgen.js`, `app.js`, `index.html`, `app.css`.
- `web.js` thay `main.js/preload.js`: cài đặt và danh sách báo giá lưu `localStorage`; PDF mở `print.html` để in/Lưu PDF; Excel tạo bằng `lib/exceljs.min.js` (exceljs 4.4.0, MIT) rồi chia sẻ/tải về.
- Sau khi sửa bất kỳ file nào: chạy `python3 tools/gen_sw.py .` để cập nhật danh sách file và phiên bản cache trong `sw.js`.
