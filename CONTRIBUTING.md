# 🤝 Hướng Dẫn Đóng Góp Phát Triển (Contributing Guide)

Chào mừng bạn đến với **AnScribe Studocu**! 🎉 

Cảm ơn bạn đã quan tâm và mong muốn cùng chúng tôi xây dựng một công cụ học tập mã nguồn mở miễn phí, mạnh mẽ và hữu ích cho cộng đồng sinh viên, học sinh và các nhà nghiên cứu.

Mọi đóng góp — từ việc sửa một lỗi chính tả nhỏ trong tài liệu, cải thiện giao diện CSS, tối ưu thuật toán xử lý DOM cho đến việc bổ sung mô hình AI mới — đều vô cùng đáng quý.

---

## 🧭 Mục Lục
1. [Quy Tắc Ứng Xử (Code of Conduct)](#-quy-tắc-ứng-xử)
2. [Các Cách Bạn Có Thể Đóng Góp](#-các-cách-bạn-có-thể-đóng-góp)
3. [Thiết Lập Môi Trường Phát Triển Cục Bộ](#-thiết-lập-môi-trường-phát-triển-cục-bộ)
4. [Quy Chuẩn Viết Code & Kiến Trúc](#-quy-chuẩn-viết-code--kiến-trúc)
5. [Quy Trình Gửi Pull Request (PR)](#-quy-trình-gửi-pull-request-pr)
6. [Quy Chuẩn Đặt Tên Commit (Conventional Commits)](#-quy-chuẩn-đặt-tên-commit)

---

## 📜 Quy Tắc Ứng Xử

Dự án cam kết tạo ra một môi trường mở, tôn trọng và thân thiện cho tất cả mọi người. Vui lòng đọc kỹ [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) trước khi tham gia thảo luận hoặc đóng góp mã nguồn.

---

## 💡 Các Cách Bạn Có Thể Đóng Góp

- **Báo cáo lỗi (Bug Reports):** Nếu bạn gặp tài liệu bị lỗi trang, vỡ định dạng hoặc tiện ích không hoạt động, hãy mở một [Issue mới](https://github.com/Harilowji/anscribe-studocu/issues/new?template=bug_report.md) kèm link tài liệu mẫu và ảnh chụp màn hình.
- **Đề xuất tính năng (Feature Requests):** Bạn có ý tưởng cho một theme màu mới, hỗ trợ thêm nhà cung cấp AI (như Claude, Ollama, DeepSeek) hoặc tính năng trích xuất ghi chú? Hãy chia sẻ tại [Feature Request](https://github.com/Harilowji/anscribe-studocu/issues/new?template=feature_request.md).
- **Cải thiện tài liệu (Documentation):** Giúp viết tài liệu hướng dẫn dễ hiểu hơn, thêm mẹo in ấn hoặc dịch README sang các ngôn ngữ khác (tiếng Anh, v.v.).
- **Đóng góp Code:** Chọn các issue có nhãn `good first issue` hoặc `help wanted` để bắt đầu!

---

## 🛠️ Thiết Lập Môi Trường Phát Triển Cục Bộ

AnScribe là một Chrome Extension thuần túy (Vanilla JavaScript, HTML5, CSS3) tuân thủ chuẩn **Manifest V3**. Bạn không cần cài đặt các framework cồng kềnh như Webpack hay React để chạy thử nghiệm!

### Bước 1: Fork và Clone dự án
```bash
# Clone bản fork của bạn về máy
git clone https://github.com/<tai-khoan-cua-ban>/anscribe-studocu.git
cd anscribe-studocu
```

### Bước 2: Nạp tiện ích vào trình duyệt để debug
1. Mở trình duyệt Chromium bất kỳ (Google Chrome, Microsoft Edge, Brave, Cốc Cốc).
2. Truy cập: `chrome://extensions/`
3. Gạt bật **Developer mode** (Chế độ cho nhà phát triển) ở góc trên bên phải.
4. Bấm nút **Load unpacked** (Tải tiện ích đã giải nén).
5. Chọn thư mục dự án `anscribe-studocu`.

### Bước 3: Thử nghiệm và gỡ lỗi
- Mở một tài liệu bất kỳ trên `studocu.com` hoặc `studocu.vn`.
- Bấm chuột phải vào icon tiện ích trên thanh toolbar -> Chọn **Inspect popup** để mở cửa sổ DevTools kiểm tra Console & Network của popup.
- Mỗi khi bạn chỉnh sửa file `.js`, `.html` hoặc `.css`, chỉ cần bấm nút **Reload (biểu tượng mũi tên xoay tròn)** tại trang `chrome://extensions/` để nạp ngay bản cập nhật mới!

---

## 📐 Quy Chuẩn Viết Code & Kiến Trúc

Để giữ cho extension luôn nhẹ, nhanh và an toàn tuyệt đối:

1. **Không dùng thư viện bên ngoài nặng nề:** Tránh kéo các thư viện npm kích thước lớn hoặc dependencies không cần thiết. Giữ code thuần (Vanilla JS) để tối ưu thời gian khởi động dưới 15ms.
2. **Bảo toàn Vector 100%:** Khi chỉnh sửa engine dựng trang (`inPageFullFidelityEngine`), luôn đảm bảo tách biệt 2 lớp:
   - Lớp `.layer-bg`: Chứa đồ họa nền, bảng biểu, ảnh sơ đồ gốc.
   - Lớp `.layer-text`: Chứa chữ vector tìm kiếm và copy được.
3. **An toàn DOM & Chống rò rỉ bộ nhớ (Memory Leaks):**
   - Luôn dọn dẹp các event listener (ví dụ sự kiện phím `Escape`).
   - Xóa các container tạm khi người dùng bấm Thoát chế độ xem sạch.
4. **Bảo mật quyền riêng tư:**
   - Tuyệt đối không gửi dữ liệu tài liệu người dùng ra bất kỳ server trung gian nào ngoài các endpoint AI chính thức khi người dùng chủ động yêu cầu.
   - Key API chỉ được lưu tại `chrome.storage.local`.

---

## 🚀 Quy Trình Gửi Pull Request (PR)

1. Tạo một nhánh mới từ nhánh `main`:
   ```bash
   git checkout -b feat/ten-tinh-nang-moi
   # hoặc: git checkout -b fix/ten-loi-can-sua
   ```
2. Thực hiện các chỉnh sửa và kiểm tra cú pháp:
   ```bash
   node --check popup.js
   ```
3. Test thực tế trên ít nhất 2 tài liệu Studocu có cấu trúc khác nhau (tài liệu nhiều trang, có bảng, có công thức toán).
4. Commit thay đổi với thông điệp rõ ràng:
   ```bash
   git commit -m "feat(ui): Thêm theme màu tím Cyberpunk"
   ```
5. Đẩy nhánh lên fork của bạn và mở Pull Request đến nhánh `main` của repo gốc.
6. Điền đầy đủ thông tin theo mẫu PR đã có sẵn.

---

## 🏷️ Quy Chuẩn Đặt Tên Commit

Dự án khuyến khích sử dụng chuẩn **Conventional Commits**:

| Tiền tố | Ý nghĩa | Ví dụ |
|---|---|---|
| `feat:` | Tính năng mới cho người dùng | `feat(ai): Bổ sung hỗ trợ Claude 3.5 Sonnet` |
| `fix:` | Sửa lỗi trong mã nguồn | `fix(scroller): Sửa lỗi mất trang khi cuộn trên tài liệu dài` |
| `docs:` | Cập nhật tài liệu hướng dẫn | `docs: Cập nhật mẹo in PDF không lề trong README` |
| `style:` | Định dạng code, CSS, căn lề (không đổi logic) | `style(popup): Tinh chỉnh khoảng cách các nút điều khiển` |
| `perf:` | Tối ưu hóa hiệu năng, tốc độ nạp | `perf(cookies): Xóa cookies song song bằng Promise.all` |
| `refactor:` | Tái cấu trúc mã nguồn mà không đổi tính năng | `refactor: Tách module xử lý markdown sang hàm riêng` |

---

## 🌟 Lời Cảm Ơn

Mỗi dòng code đóng góp của bạn đều giúp đỡ hàng ngàn bạn học sinh, sinh viên học tập hiệu quả hơn mỗi ngày. Xin chân thành cảm ơn sự đồng hành của bạn! ❤️
