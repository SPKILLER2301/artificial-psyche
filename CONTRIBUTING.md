# Phát triển và kiểm thử

Dùng Node 24.12 trở lên, chạy từ thư mục có `package.json`.

```sh
npm ci
npm run check
npm test
```

- Kiểm tra kiểu nghiêm ngặt và cú pháp JavaScript bằng `npm run check`. Không thêm cú pháp TypeScript cần transpiler khi chạy bằng Node.
- Các bài kiểm thử trong `test/` dùng SQLite tạm, HTTP loopback và dịch vụ giả lập. Không yêu cầu khóa Jev thật.
- Khi sửa giao diện, thử ở chiều rộng 390 và 1366 px. Thử tạo ghi chú, trò chuyện, tải lại, xóa lịch sử, kiểm tra ghi chú còn, rồi quên ghi chú. Kiểm tra cả khi tắt Ollama.
- Khi đổi schema, thêm bài kiểm thử chuyển phiên bản và khôi phục bản sao trước khi sửa dữ liệu người dùng.
- Nếu thay model hoặc thêm nhà cung cấp, chạy lại [bộ câu hỏi](docs/models.md) và ghi rõ dữ liệu nào rời máy. Không tự chuyển từ local sang dịch vụ trả phí.
- Khi báo lỗi, dùng nội dung giả lập. Không gửi file `.env`, thư mục `data`, `backups`, khóa API hoặc ảnh chụp có tin nhắn thật. Ghi phiên bản Node, Ollama, tag model, hệ điều hành và các bước tái hiện.

## Dựng lại avatar

`npm run build:visi` dùng esbuild và hai mô-đun nội bộ trong `visi-react` để tạo `public/visi.js`. Giữ phiên bản cố định, kiểm tra lại đường dẫn, API, lịch vẽ và giấy phép trước khi nâng phiên bản. Chạy `npm run check` để kiểm tra bản dựng khớp với tệp đã đưa vào Git. Không chỉnh trực tiếp tệp sinh tự động.

Thử đổi kiểu dáng, tắt và tải lại, bật lại khi có và khi thiếu WebGL. Kiểm tra avatar dừng vẽ khi đóng bảng, ẩn tab, cuộn ra ngoài và chỉ cập nhật theo trạng thái khi yêu cầu giảm chuyển động.
