# 📄 AnScribe Studocu

> **Tiện ích mở rộng Chrome Manifest V3 giúp tải tài liệu Studocu sang PDF nguyên vẹn 100% (Full-Vector & Đồ họa gốc) và tích hợp Trợ lý học tập AI.**

[![CI](https://github.com/Harilowji/anscribe-studocu/actions/workflows/ci.yml/badge.svg)](https://github.com/Harilowji/anscribe-studocu/actions)
[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension%20MV3-blue?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/)
[![Version](https://img.shields.io/badge/Version-2.3.0-emerald)]()
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## ✨ Tính Năng Nổi Bật

- **💯 Xuất PDF nguyên vẹn 100%**: Tự động tải đủ tất cả các trang, cam kết không sót trang, không trắng trang.
- **✨ Giữ nguyên chữ Vector**: Toàn bộ nội dung văn bản có thể bôi đen, tìm kiếm (`Ctrl + F`) và sao chép dễ dàng.
- **📐 Chuẩn xác tọa độ**: Giữ nguyên vị trí các bảng biểu, công thức toán học, hình vẽ và dấu tiếng Việt.
- **⚡ Nạp bù thông minh (Hydration)**: Tự động kích hoạt nạp các trang tài liệu chưa kịp tải mà không gây giật lag.
- **🖨️ Chế độ đọc sạch**: Tự động ẩn toàn bộ quảng cáo, banner che khuất và mở giao diện đọc toàn màn hình.
- **🤖 Trợ lý AI tích hợp**: Tự động tóm tắt luận điểm cốt lõi và biên soạn 10 câu trắc nghiệm ôn thi (hỗ trợ Gemini & Groq).
- **🎨 4 Giao diện hiện đại**: Tùy chỉnh màu sắc theo sở thích (Emerald Scholar, Electric Cyan, Warm Paper, Nordic Minimal).

---

## 🚀 Cài Đặt Nhanh

1. Mở trình duyệt (Chrome, Edge, Cốc Cốc, Brave) và truy cập:
   ```text
   chrome://extensions/
   ```
2. Bật công tắc **Developer mode** (Chế độ cho nhà phát triển) ở góc trên bên phải.
3. Bấm **Load unpacked** (Tải tiện ích đã giải nén) và chọn thư mục:
   ```text
   <path-to-repo>/anscribe-studocu
   ```
   *(Hoặc tải từ GitHub: `git clone https://github.com/Harilowji/anscribe-studocu.git`)*
4. Ghim (Pin) icon **AnScribe** lên thanh công cụ để sử dụng thuận tiện.

---

## 📖 Hướng Dẫn Sử Dụng

### 1. Tải tài liệu về máy (Xuất PDF)
1. Mở trang tài liệu bất kỳ trên Studocu.
2. Bấm vào icon **AnScribe** trên thanh tiện ích trình duyệt.
3. Chọn nút **Tạo file PDF đầy đủ**:
   - Tiện ích sẽ tự động cuộn và nạp toàn bộ các trang tài liệu.
   - Khi hoàn tất, hộp thoại in của trình duyệt sẽ tự động xuất hiện.

> [!TIP]
> **Cài đặt hộp thoại in để file PDF chuẩn đẹp nhất:**
> - **Máy in đích (Destination):** Chọn `Save as PDF` (Lưu dưới dạng PDF).
> - **Lề (Margins):** Chọn `None` (Không có) để trang in khít chuẩn A4.
> - **Tùy chọn khác (Options):** Tích chọn `Background graphics` (Đồ họa nền) để hiển thị đầy đủ hình ảnh và nền gốc.

---

### 2. Trợ lý học tập AI
- **Sử dụng API Key (Tự động):** Nhập Google Gemini Key hoặc Groq Key để tiện ích tự động tóm tắt tài liệu hoặc sinh bộ câu hỏi trắc nghiệm ôn tập.
- **Chế độ Zero-Key (Không cần Key):** Bấm **Chép văn bản** để copy toàn bộ nội dung tài liệu, sau đó dán (`Ctrl + V`) vào ChatGPT hoặc Gemini Web để hỏi đáp.

---

## 📁 Cấu Trúc Mã Nguồn

```text
anscribe-studocu/
├── .github/
│   ├── workflows/ci.yml       # Quy trình kiểm thử tự động GitHub Actions CI
│   ├── ISSUE_TEMPLATE/        # Mẫu báo lỗi & đề xuất tính năng
│   └── pull_request_template  # Mẫu checklist gửi Pull Request
├── manifest.json              # Cấu hình tiện ích chuẩn Manifest V3
├── popup.html                 # Giao diện popup điều khiển
├── popup.css                  # Bộ phong cách và chủ đề màu sắc
├── popup.js                   # Giao diện điều khiển popup & điều phối luồng
├── js/
│   ├── ai.js                  # Cấu hình AI (Gemini/Groq), trích xuất văn bản & timeout
│   ├── markdown.js            # Render Markdown an toàn không dùng innerHTML
│   └── pdf-engine.js          # Động cơ xuất PDF vector 100% nguyên bản
├── tests/
│   └── studocu.test.mjs       # Bộ kiểm thử đơn vị (Node test runner)
├── viewer_styles.css          # Định dạng giao diện in sạch & thanh công cụ
├── custom_style.css           # Content script ẩn thành phần che khuất
├── CONTRIBUTING.md            # Hướng dẫn chi tiết cho Contributor
├── CODE_OF_CONDUCT.md         # Quy tắc ứng xử cộng đồng
└── assets/                    # Bộ icon nhận diện (16x16, 48x48, 128x128)
```

---

## 🤝 Đóng Góp Phát Triển (Contributing)

AnScribe Studocu là dự án mã nguồn mở vì cộng đồng. Chúng tôi luôn chào đón mọi sự đóng góp từ bạn!

- 🐛 **Tìm thấy lỗi?** Mở ngay một [Bug Report](https://github.com/Harilowji/anscribe-studocu/issues/new?template=bug_report.md).
- 💡 **Có ý tưởng mới?** Gửi một [Feature Request](https://github.com/Harilowji/anscribe-studocu/issues/new?template=feature_request.md).
- 🛠️ **Muốn viết code đóng góp?** Đọc kỹ [Hướng Dẫn Đóng Góp (CONTRIBUTING.md)](CONTRIBUTING.md) và [Quy Tắc Ứng Xử (CODE_OF_CONDUCT.md)](CODE_OF_CONDUCT.md).

> [!NOTE]
> **Các ý tưởng hay đang chờ bạn khám phá (Good First Issues):**
> - Thêm bộ màu / chủ đề giao diện (Themes) mới cho popup.
> - Bổ sung thêm API model AI (Claude 3.5 Sonnet, DeepSeek V3, Ollama chạy local).
> - Đa ngôn ngữ (i18n hỗ trợ song ngữ Anh - Việt).

---

## 👥 Người Đóng Góp (Contributors)

Cảm ơn tất cả các bạn đã đóng góp xây dựng và cải tiến dự án:

<a href="https://github.com/Harilowji/anscribe-studocu/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Harilowji/anscribe-studocu" alt="Contributors" />
</a>

---

## 🔒 An Toàn & Bảo Mật

- **100% Xử lý cục bộ:** Toàn bộ quá trình quét và ghép file diễn ra trên máy cá nhân, không gửi tài liệu qua bất kỳ máy chủ trung gian nào.
- **Bảo mật API Key:** Khóa API được lưu an toàn trong bộ nhớ máy tính (`chrome.storage.local`).

---

## ⚖️ Tuyên Bố Miễn Trừ Trách Nhiệm

Tiện ích được phát triển phục vụ mục đích **nghiên cứu học tập cá nhân**. Tác giả không chịu trách nhiệm với bất kỳ hành vi sử dụng cho mục đích thương mại hoặc vi phạm điều khoản dịch vụ của bên thứ ba.

---

## 👨‍💻 Tác Giả & Bản Quyền

- Phát triển bởi **Harilowji** ([GitHub](https://github.com/Harilowji))
- Phát hành theo giấy phép mã nguồn mở: [MIT License](LICENSE)
