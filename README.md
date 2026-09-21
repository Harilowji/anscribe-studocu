# 📄 Studocu Cleaner Pro v2.3 (Turbo Vector Engine & AI Co-Pilot)

> **Tiện ích mở rộng Chrome Manifest V3: Nạp siêu tốc 100% trang cho tài liệu dài, bảo toàn nguyên vẹn chữ vector, công thức toán học và ảnh gốc, bypass paywall và tích hợp Trợ lý AI (Gemini 2.0 Flash / Groq Llama 3.3) hỗ trợ học tập.**

---

## 🌟 Những Cải Tiến Vượt Trội Ở Bản Pro v2.3

| Tính năng | Bản Cũ v1.0 (Template) | Bản Pro v2.3 (Turbo Engine Mới) |
|---|---|---|
| **Tốc Độ Nạp Tài Liệu Dài** | Phải tự cuộn tay từng trang mất hàng phút | **⚡ Turbo Stride Scroller (Nhanh gấp 6–8 lần)**: Quét sải bước 2400px với chu kỳ 40ms, nạp tài liệu 50–100 trang chỉ trong 2–3 giây |
| **Kiểm Tra Nạp Sẵn (Pre-check)** | Luôn cuộn mù quáng dù web đã nạp xong | **🎯 Instant Pre-check**: Nếu tài liệu đã được nạp trong DOM, bỏ qua 100% việc cuộn, mở hộp thoại in trong **0.3 giây** |
| **Độ Trọn Vẹn Tài Liệu** | Dễ thiếu trang, mất chữ nếu mạng chậm | **📐 Targeted Hydration**: Kiểm tra chính xác từng trang (`data-page-index`), chỉ nạp bù những trang thiếu, cam kết 100% đầy đủ |
| **Bảo Toàn Chữ & Công Thức** | Lớp chữ dễ vỡ hạt, font lỗi hoặc lệch lề khi in | **✨ Full-Vector Deep Clone**: Nhân bản chính xác lớp chữ vector (`.pc`, `.t`) với tỉ lệ font chuẩn, giữ trọn công thức toán, bảng biểu và ảnh nền (`img.bi`) |
| **Giải Mã Đa Luồng GPU** | Giải mã ảnh tuần tự làm đơ giao diện | **🖼️ Async Parallel Image Decode**: Giải mã ảnh nền bất đồng bộ đa luồng trên GPU, in siêu mượt không giật lag |
| **Trải Nghiệm Đọc & In** | Làm hỏng web gốc, in xong phải F5 tải lại trang | **🎛️ Floating Control Toolbar**: Thanh điều khiển nổi với nút **In/Lưu PDF** và **Thoát (ESC)** trở về web tức thì |
| **Trợ Lý Học Tập AI** | Không có | **🤖 AI Study Co-Pilot**: Tích hợp Google Gemini 2.0 Flash & Groq Llama 3.3 giúp tóm tắt cốt lõi và tạo 10 câu trắc nghiệm ôn thi |
| **Giao Diện & Chủ Đề** | Đơn điệu, không tùy biến | **🎨 Multi-Theme Engine**: 4 bộ giao diện cao cấp (Emerald Scholar, Electric Cyan, Warm Paper, Nordic Minimal) |

---

## 🚀 Hướng Dẫn Cài Đặt (Vào Chrome / Edge / Cốc Cốc / Brave)

1. Mở trình duyệt, truy cập:
   ```text
   chrome://extensions/
   ```
2. Bật công tắc **Developer mode** (Chế độ cho nhà phát triển) ở góc trên bên phải.
3. Nhấn vào nút **Load unpacked** (Tải tiện ích đã giải nén).
4. Chọn đúng thư mục:
   ```text
   D:\Project\02_Ready_For_GitHub\studocu-cleaner-pro
   ```
5. Tiện ích **Studocu Cleaner Pro** sẽ xuất hiện trên thanh công cụ! Hãy ghim (Pin) icon lên để tiện dùng.

---

## 📖 Hướng Dẫn Sử Dụng & Mẹo In PDF Đẹp Nhất

### 1. 📄 Tab Tải Tài Liệu (Downloader)
* **⚡ Tạo file PDF đầy đủ (Full Vector):**
  * Tiện ích sẽ hiển thị thanh thông báo tiến trình trên màn hình.
  * Tự động cuộn qua tất cả các trang, kích hoạt nạp nội dung (hydration) cho từng trang.
  * Tái tạo cấu trúc hai lớp: Lớp ảnh nền gốc + Lớp chữ vector (Searchable & Copyable).
  * Tự động mở hộp thoại in của trình duyệt.
* **💡 Lưu ý quan trọng khi lưu PDF trong Chrome:**
  * **Máy in đích (Destination):** Chọn `Save as PDF` (Lưu dưới dạng PDF).
  * **Lề (Margins):** Chọn `None` (Không có) để trang in khít 1:1 chuẩn A4.
  * **Tùy chọn khác (Options):** Tích chọn `Background graphics` (Đồ họa nền) để hiển thị trọn vẹn màu sắc và ảnh nền.
* **🖨️ Chế Độ Đọc Sạch:**
  * Dọn sạch toàn bộ banner, quảng cáo và bảng thông báo nâng cấp.
  * Hiển thị tài liệu liền mạch trên nền tối êm mắt, có thanh công cụ nổi góc trên bên phải.
  * Bấm `ESC` để thoát về giao diện web gốc mà không cần tải lại trang.
* **🧹 Làm Mới Phiên (Reset Cookies):**
  * Xóa nhanh cookies định danh phiên khách của Studocu để mở lại lượt đọc thử.

### 2. 🤖 Tab Trợ Lý AI (AI Study Co-Pilot)
* **Cách 1: Dùng API Key (Tự Động 100% - Miễn Phí)**
  * Chọn **Google Gemini 2.0 Flash** hoặc **Groq (Llama 3.3 70B)**.
  * Bấm vào link *"Nhận Key miễn phí ↗"* để lấy API key (Key lưu cục bộ trên máy bạn).
  * Bấm **Tóm tắt cốt lõi**: Trích xuất chủ đề, 5 luận điểm chính và công thức quan trọng.
  * Bấm **Tạo đề ôn thi**: Biên soạn 10 câu trắc nghiệm 4 lựa chọn kèm đáp án giải thích.
* **Cách 2: Chế Độ Zero-Key (Không Cần API Key)**
  * Chọn **Zero-Key (Thủ công, không cần API Key)**.
  * Bấm **Chép văn bản**: Toàn bộ nội dung tài liệu sẽ được copy vào Clipboard.
  * Mở [ChatGPT](https://chatgpt.com) hoặc [Gemini Web](https://gemini.google.com), nhấn `Ctrl + V` để đặt câu hỏi.

---

## 📁 Cấu Trúc Mã Nguồn

```text
studocu-cleaner-pro/
├── manifest.json         # Cấu hình Manifest V3 chuẩn Chrome Web Store
├── popup.html            # Giao diện thẻ Tab & Multi-theme Switcher
├── popup.css             # Thiết kế hiện đại phong cách Linear/Raycast
├── popup.js              # Bộ điều khiển trung tâm, Adaptive Scroller, DOM Cloner & AI
├── viewer_styles.css     # CSS chế độ in sạch & Thanh điều khiển nổi
├── custom_style.css      # Content script chống làm mờ & ẩn paywall
└── assets/
    ├── icon16.png        # Icon 16x16
    ├── icon48.png        # Icon 48x48
    └── icon128.png       # Icon 128x128
```

---

## 🔒 An Toàn & Bảo Mật Tuyệt Đối

* **100% Client-side Processing:** Xử lý DOM và dựng bản in hoàn toàn cục bộ trên máy tính.
* **Bảo mật API Key:** Key được lưu trong `chrome.storage.local`, không bao giờ gửi về máy chủ thứ ba.
* **Quyền hạn tối giản:** Chỉ kích hoạt khi người dùng bấm nút trên trang Studocu.

---

## ⚖️ Tuyên Bố Miễn Trừ Trách Nhiệm (Disclaimer)

Công cụ này được phát triển phục vụ mục đích **nghiên cứu khoa học và hỗ trợ học tập cá nhân**. Tác giả không chịu trách nhiệm với bất kỳ hành vi sử dụng cho mục đích thương mại hoặc vi phạm điều khoản dịch vụ của bên thứ ba.

---

## 👨‍💻 Tác Giả

* Developed with ❤️ by **Harilowji** ([GitHub](https://github.com/Harilowji))
* Giấy phép: [MIT License](LICENSE)
