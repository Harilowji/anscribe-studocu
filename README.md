# 📄 Studocu Cleaner Pro v2.0 (Bản Nâng Cấp Toàn Diện)

> **Tiện ích mở rộng (Chrome Extension Manifest V3) tự động cuộn nạp 100% trang, bypass làm mờ, lọc sạch banner quảng cáo và xuất file PDF trực tiếp siêu nét mà không cần chỉnh sửa hộp thoại in.**

---

## 🌟 Những Cải Tiến Vượt Trội Ở Bản Pro v2.0

| Tính năng | Bản Cũ v1.0 | Bản Pro v2.0 (Mới) |
|---|---|---|
| **Cơ Chế Xuất PDF** | Phụ thuộc `window.print()` thủ công, dễ bị lệch lề, tràn trang | **⚡ Xuất PDF Trực Tiếp**: Tự động ghép ảnh vào file `.pdf` chuẩn bằng `pdf-lib` và tải ngay về máy |
| **Nạp Trang (Lazy Load)** | Chỉ in được các trang đã cuộn qua bằng tay | **📜 Auto-Scroller Thông Minh**: Tự động cuộn mượt và kiểm tra nạp 100% trang có sẵn trước khi trích xuất |
| **Thanh Tiến Trình (Progress)** | Chỉ có dòng chữ đơn giản | **📊 Progress Bar Realtime**: Hiển thị % cuộn trang, số trang đang xử lý và thời gian hoàn tất |
| **Trải Nghiệm Clean Viewer** | In xong làm hỏng web gốc, bắt buộc phải F5 lại | **🎛️ Floating Toolbar**: Bổ sung thanh điều khiển nổi trên màn hình với nút **In lại** và nút **Thoát trở về web** |
| **Giao Diện Popup** | Giao diện cơ bản | **💎 Giao Diện Dark Theme Hiện Đại**: Thiết kế cao cấp, hiệu ứng glassmorphism, hiển thị trạng thái trực quan |
| **Độ Sắc Nét Của Tài Liệu** | Phụ thuộc zoom màn hình | **🔍 Trích Xuất Full Resolution**: Giữ nguyên độ phân giải gốc của ảnh tài liệu, xuất PDF sắc nét |

---

## 🚀 Hướng Dẫn Cài Đặt (Vào Chrome / Edge / Cốc Cốc / Brave)

1. Mở trình duyệt Chrome hoặc Edge, truy cập đường dẫn:
   ```text
   chrome://extensions/
   ```
2. Bật công tắc **Developer mode** (Chế độ cho nhà phát triển) ở góc trên bên phải màn hình.
3. Nhấn vào nút **Load unpacked** (Tải tiện ích đã giải nén).
4. Chọn đúng thư mục dự án:
   ```text
   D:\Project\02_Ready_For_GitHub\studocu-cleaner-pro
   ```
5. Tiện ích **Studocu Cleaner Pro** sẽ xuất hiện trên thanh công cụ! Hãy ghim (Pin) extension lên trình duyệt để tiện sử dụng.

---

## 📖 Hướng Dẫn Sử Dụng Chi Tiết

### 1. ⚡ Xuất File PDF Trực Tiếp (Khuyên Dùng)
* Mở trang tài liệu bạn cần tải trên `studocu.com` hoặc `studocu.vn`.
* Mở popup extension, bấm **"Xuất File PDF Trực Tiếp"**.
* Extension sẽ tự động:
  1. Cuộn trang mượt mà để kích hoạt toàn bộ lazy-load của Studocu.
  2. Quét và trích xuất toàn bộ ảnh chất lượng cao của từng trang.
  3. Ghép thành file `.pdf` với tỷ lệ chuẩn và tự động tải về thư mục Downloads của bạn.

### 2. 🖨️ Chế Độ In Sạch (Clean Viewer)
* Dành cho bạn nào muốn kiểm tra trước tài liệu hoặc muốn in trực tiếp ra máy in vật lý.
* Bấm **"Chế Độ In Sạch (Viewer)"**.
* Giao diện Studocu sẽ được làm sạch hoàn toàn: ẩn banner quảng cáo, ẩn khung đăng ký.
* Trên cùng bên phải sẽ có thanh công cụ:
  * Nút **"In / Lưu PDF"**: Mở lại hộp thoại in của trình duyệt.
  * Nút **"Thoát chế độ sạch"**: Đóng chế độ in và khôi phục lại trang web bình thường ngay lập tức (không cần F5).

### 3. 🧹 Bypass Mờ & Reset Cookies
* Nếu bạn xem một lúc và bị Studocu giới hạn số trang đọc thử, bấm **"Bypass Mờ & Reset Cookies"**.
* Tool sẽ xóa sạch cookies định danh của Studocu và tự động làm mới (F5) trang để bạn nhận lại phiên duyệt đọc thử ban đầu.

---

## 📁 Cấu Trúc Mã Nguồn

```text
studocu-cleaner-pro/
├── manifest.json         # Cấu hình Manifest V3 chuẩn
├── popup.html            # Giao diện người dùng hiện đại
├── popup.css             # Phong cách thiết kế Dark Theme cao cấp
├── popup.js              # Bộ điều khiển trung tâm & Auto-scroller
├── viewer_styles.css     # CSS chế độ in sạch & Thanh công cụ nổi
├── custom_style.css      # CSS chống làm mờ & ẩn quảng cáo paywall
├── libs/
│   └── pdf-lib.min.js    # Thư viện thuần JavaScript đóng gói PDF tại client
└── assets/
    ├── icon16.png        # Icon extension 16x16
    ├── icon48.png        # Icon extension 48x48
    └── icon128.png       # Icon extension 128x128
```

---

## 🔒 Cam Kết Về An Toàn & Bảo Mật

* **100% Client-side:** Toàn bộ quá trình xử lý ảnh và ghép PDF diễn ra hoàn toàn cục bộ trên trình duyệt máy bạn.
* **Không lưu trữ hay gửi dữ liệu:** Không có bất kỳ kết nối nào gửi thông tin cá nhân, cookie hay tài liệu ra bên ngoài.
* **Phạm vi phân quyền hẹp:** Extension chỉ hoạt động trên tên miền `studocu.com` và `studocu.vn`.

---

## ⚖️ Tuyên Bố Miễn Trừ Trách Nhiệm (Disclaimer)

Dự án này được phát triển hoàn toàn vì **mục đích nghiên cứu học thuật và hỗ trợ học tập cá nhân**. Tác giả không chịu trách nhiệm đối với bất kỳ hành vi sử dụng công cụ nhằm mục đích thương mại hoặc vi phạm điều khoản dịch vụ của bên thứ ba.

---

## 👨‍💻 Tác Giả

* Developed by **Harilowji** ([GitHub](https://github.com/Harilowji))
* Giấy phép: [MIT License](LICENSE)
