# 📄 Studocu Cleaner Pro v2.1 (Bản Nâng Cấp Tối Thượng & AI Co-Pilot)

> **Tiện ích mở rộng Chrome Manifest V3: Tự động cuộn nạp 100% trang, xuất PDF siêu nét hỗ trợ tìm kiếm (Searchable Ctrl+F & Copy), bypass làm mờ và tích hợp Trợ lý AI (Gemini 2.0 Flash / Groq Llama 3.3) hỗ trợ tóm tắt tài liệu & tạo đề ôn thi tức thì.**

---

## 🌟 Những Cải Tiến Vượt Trội Ở Bản Pro v2.1

| Tính năng | Bản Cũ v1.0 (Template) | Bản Pro v2.1 (Mới) |
|---|---|---|
| **Cơ Chế Xuất PDF** | Dùng `window.print()` thủ công, dễ lệch lề, mất trang | **⚡ Xuất PDF Trực Tiếp**: Tự động ghép ảnh vào file `.pdf` chuẩn bằng `pdf-lib` và tải ngay về máy |
| **Khả Năng Copy & Tìm Kiếm** | PDF chỉ là ảnh chết, không thể bôi đen copy chữ hay tìm kiếm | **🔍 Searchable PDF (Ctrl+F & Copy)**: Tự động nhúng lớp chữ tàng hình (Invisible Text Layer) đè lên trang, cho phép tìm kiếm và copy chữ 100% |
| **Trợ Lý Học Tập AI** | Không có | **🤖 AI Study Co-Pilot**: Tích hợp Google Gemini 2.0 Flash & Groq Llama 3.3 giúp tóm tắt 5 phút và tạo 10 câu trắc nghiệm ôn thi |
| **Chế Độ Không Cần Key** | Không có | **📋 Zero-Key Mode**: 1-Click sao chép toàn bộ văn bản tài liệu để dán vào ChatGPT / Gemini Web |
| **Nạp Trang (Lazy Load)** | Người dùng phải tự tay cuộn chuột | **📜 Smart Auto-Scroller**: Cuộn trang ngẫu nhiên mô phỏng người thật (Anti-Cloudflare), nạp đủ 100% trang |
| **Trải Nghiệm Clean Viewer** | In xong làm hỏng web gốc, phải F5 | **🎛️ Floating Toolbar**: Thanh điều khiển nổi với nút **In lại** và nút **Thoát trở về web** |
| **Giao Diện Popup** | Cơ bản | **💎 Modern Dark Theme**: Giao diện thẻ Tab chuyên nghiệp, hiển thị tiến trình % realtime |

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

## 📖 Hướng Dẫn Sử Dụng Chi Tiết

### 1. 📄 Tab Tải File (Downloader)
* **⚡ Xuất File PDF Trực Tiếp (Khuyên Dùng):**
  * Tự động cuộn nạp toàn bộ trang tài liệu.
  * Xuất file PDF sắc nét với tùy chọn **"Nhúng lớp chữ tìm kiếm (Ctrl+F & Copy)"**.
  * File PDF tải về có thể bôi đen chữ, copy sang Word và bấm `Ctrl + F` tìm kiếm như tài liệu số thông thường!
* **🖨️ Chế Độ In Sạch (Clean Viewer):**
  * Làm sạch giao diện web Studocu, ẩn quảng cáo và mở hộp thoại in.
  * Có thanh công cụ nổi góc trên bên phải để bấm **In lại** hoặc **Thoát chế độ sạch** (không cần F5 trang web).
* **🧹 Bypass Mờ & Reset Cookies:**
  * Xóa nhanh cookies định danh của Studocu để lấy lại phiên duyệt đọc thử tài liệu.

### 2. 🤖 Tab Trợ Lý AI (AI Study Co-Pilot)
* **Cách 1: Dùng API Key (Tự Động 100% - Miễn Phí)**
  * Chọn **Google Gemini 2.0 Flash** hoặc **Groq (Llama 3.3 70B)**.
  * Bấm vào link *"Lấy Key Miễn Phí"* để lấy API key dán vào ô (Key được lưu an toàn trong máy bạn).
  * Bấm **⚡ Tóm Tắt 5 Phút**: Nhận ngay bản tóm tắt ý chính và công thức cốt lõi.
  * Bấm **🎯 Tạo 10 Câu Quiz**: AI tự động tạo đề thi trắc nghiệm 4 phương án kèm đáp án giải thích để bạn tự kiểm tra kiến thức.
* **Cách 2: Chế Độ Zero-Key (Không Cần API Key)**
  * Chọn **📋 Không Cần Key (Zero-Key Thủ Công)**.
  * Bấm **📋 Copy Văn Bản (Zero-Key)**: Toàn bộ nội dung tài liệu sẽ được copy vào Clipboard.
  * Mở [ChatGPT](https://chatgpt.com) hoặc [Gemini Web](https://gemini.google.com), nhấn `Ctrl + V` để đặt câu hỏi.

---

## 📁 Cấu Trúc Mã Nguồn

```text
studocu-cleaner-pro/
├── manifest.json         # Cấu hình Manifest V3 chuẩn Chrome Web Store
├── popup.html            # Giao diện thẻ Tab Dark Theme cao cấp
├── popup.css             # Thiết kế hiện đại với hiệu ứng glassmorphism
├── popup.js              # Bộ điều khiển trung tâm, Searchable PDF & AI Engine
├── viewer_styles.css     # CSS chế độ in sạch & Thanh công cụ nổi
├── custom_style.css      # Content script chống làm mờ & ẩn banner paywall
├── libs/
│   └── pdf-lib.min.js    # Thư viện thuần JavaScript đóng gói PDF tại Client
└── assets/
    ├── icon16.png        # Icon 16x16
    ├── icon48.png        # Icon 48x48
    └── icon128.png       # Icon 128x128
```

---

## 🔒 An Toàn & Bảo Mật Tuyệt Đối

* **100% Client-side Processing:** Xử lý ảnh và đóng gói PDF hoàn toàn trên máy tính của bạn.
* **Bảo mật API Key:** Key được lưu cục bộ trong `chrome.storage.local`, không gửi về máy chủ trung gian.
* **Quyền hạn rõ ràng:** Chỉ kết nối tới Studocu, CDN CloudFront và API AI chính thống.

---

## ⚖️ Tuyên Bố Miễn Trừ Trách Nhiệm (Disclaimer)

Công cụ này được phát triển phục vụ mục đích **nghiên cứu khoa học và hỗ trợ học tập cá nhân**. Tác giả không chịu trách nhiệm với bất kỳ hành vi sử dụng cho mục đích thương mại hoặc vi phạm điều khoản dịch vụ của bên thứ ba.

---

## 👨‍💻 Tác Giả

* Developed with ❤️ by **Harilowji** ([GitHub](https://github.com/Harilowji))
* Giấy phép: [MIT License](LICENSE)
