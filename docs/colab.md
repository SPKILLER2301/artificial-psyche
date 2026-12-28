# Mây trên Colab T4 · 0.19

Dùng Python 3.10+ trên máy cá nhân. Notebook độc lập với Unsloth của WSL. Kiểm tra phiên bản bằng `python --version`. Trên Windows có thể dùng `py -3`. Từ thư mục repo, chạy `python -B training/test_colab.py` và `npm run check` trước khi dùng.

## Chấm adapter cũ

1. Chạy `python training/colab.py pilot "đường-dẫn-zip-cũ"`. Công cụ chỉ lấy hai tệp cấu hình và trọng số, kiểm tra Qwen/Qwen3.5-4B, LoRA r8 alpha16, cặp q_proj/v_proj, 917504 tham số và giá trị hữu hạn. Mỗi lần ghi vào thư mục UUID mới trong data/colab. Nếu khác kiến trúc hoặc cấu hình, dừng để kiểm tra.
2. Mở bản sao của [notebook](../training/may-colab-t4.ipynb) trong phiên Colab T4 trống. Đưa duy nhất adapter_model.safetensors đã kiểm tra vào /content. Giữ MODE = "eval". Cấu trúc LoRA được tạo lại từ cấu hình cố định. Chế độ này không cập nhật tham số và không đọc dữ liệu train.
3. Chạy lần lượt từng ô. Tải ZIP kết thúc bằng -weights.zip trước khi chạy ô đánh giá cuối. Sau 40 cặp, tải -complete.zip. Không chia sẻ notebook đã chạy có đầu ra riêng tư.

## Train một phiên mới

Mở Studio, Training Lab, chọn **Tải may-input.json** hoặc khởi động máy chủ cổng 3210 và chạy `python training/colab.py export`. Cả hai lấy cùng định dạng từ dữ liệu đã duyệt hợp lệ. Tệp chứa tin nhắn nguyên văn của hai tập train và validation. Chỉ dùng nếu được phép đưa các mẫu lên Google Colab. Kiểm tra dữ liệu riêng tư trước khi gửi. Tập test, DPO và bản nháp không nằm trong gói.

Dùng bản sao notebook trong phiên T4 mới với /content/may-input.json. Chọn MODE = "smoke" để thử tối đa ba bước. Tải ZIP weights rồi đóng phiên. Chọn MODE = "train" trong phiên mới để học từ model gốc, tối đa 500 hội thoại train và 50 validation theo seed 23. Chạy một epoch, tích lũy 8 lượt trả lời, giới hạn 512 token mỗi lượt. Notebook loại các hội thoại chứa câu người dùng trùng sau chuẩn hóa với bộ đánh giá trong phần đã chọn, không tự bù số lượng. Kiểm tra riêng các câu gần giống. Không có kiểm tra trùng dữ liệu gốc nếu chạy eval chỉ với adapter. Theo dõi số lượng thực tế trước khi chạy ô huấn luyện.

## Chuyển kết quả về máy

Chạy `python training/colab.py import "đường-dẫn-complete.zip"` để kiểm tra và lưu adapter cùng metrics.json và benchmark.json vào thư mục mới. Giữ bản sao ZIP cục bộ. Hệ thống không tự nạp vào Ollama hoặc Playground GGUF.

Vào Studio → Training Lab → Colab T4, chọn một hoặc nhiều benchmark.json từ các thư mục phiên. Mỗi báo cáo có 20 cặp không prompt và 20 cặp có prompt. Các lượt dùng lịch sử mẫu giống nhau, không nối câu do model tự sinh. Mỗi cặp sinh tham lam tối đa 96 token. Chọn bên tự nhiên hơn, đúng xưng hô, bám ngữ cảnh, không bịa và biết giữ lập trường. Xem kết quả riêng từng chế độ sau khi chấm hết. Tải phiếu trước khi tải lại trang. Dùng cùng phiên bản notebook khi so sánh nhiều lần.

## Giao việc cho Codex qua MCP

Xem [hướng dẫn chạy](codex-colab.md). Không có kết nối MCP nào được tự cài vào máy. Các bước tải lên, chạy và tải xuống cần MCP hỗ trợ điều khiển runtime Colab.
