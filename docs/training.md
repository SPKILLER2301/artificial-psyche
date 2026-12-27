# Training Lab · Mây 0.16

## Từ JSONL tới ba tập

1. Chạy `npm.cmd start` với Node 24.12+ rồi mở [Dataset Studio](http://127.0.0.1:3210/studio). Không cần chạy Ollama để duyệt mẫu.
2. Giải nén V3, V4 hoặc V5 ở nơi riêng. Chọn **Nhập JSONL**. Chọn nhiều tệp cùng nguồn, quyền sử dụng, mức hài đen và điều kiện đồng thuận trong mỗi lần nhập (tổng tối đa 1 MB và 1.000 dòng). Nhập nhóm khác riêng. Dòng báo lỗi tính từ đầu phần ghép. Nếu lỗi, cả lần nhập được hoàn tác. Kiểm tra điều khoản của dịch vụ đã tạo dữ liệu trước khi xác nhận quyền.
3. Để **Huấn luyện** cho phần có thể chia tự động. Chọn **Kiểm thử** cho mẫu cần giữ riêng vĩnh viễn. Nhấn **Training Lab**. Phần trên thống kê cả bản nháp hợp lệ. Phần dưới chỉ tính mẫu đã duyệt còn hợp lệ. Chưa duyệt thì nút tải hiện 0.
4. Mở cảnh báo để đọc từng mẫu. Kiểm tra vai nói, ký ức, ý định, ranh giới và thông tin riêng tư. Với DPO, giải thích được lỗi của câu bị loại trước khi duyệt. Nếu cả hai đều đúng, có thể xóa phương án cần tránh để chỉ dùng SFT. Duyệt từng mẫu trong Studio. Lưu nháp sẽ hủy duyệt.
5. Phân tích lại rồi tải ba tệp **SFT** vào cùng thư mục trống. Giữ tên may-sft-train.jsonl, may-sft-validation.jsonl, may-sft-test.jsonl. Dùng nút trong Training Lab cho cả ba. Nút xuất cũ của Studio chỉ dùng hai tập thủ công, có thể trộn lại phần đã giữ riêng. Không ghép hai kiểu xuất.
6. Lưu bộ tệp gốc của lần chạy, mã phân tích và cấu hình ở nơi riêng. Nếu sửa thư viện, xuất lại cả bộ. Để so sánh các phiên bản lâu dài, đánh dấu các mẫu chuẩn là kiểm thử ngay từ lúc nhập và giữ nguyên đề.

## Cách đọc thống kê

- Dấu hỏi tính trên phản hồi đầu. Câu ngắn có dưới 8 đơn vị chữ hoặc số phân tách bằng khoảng trắng hay dấu câu. DPO đếm số câu cuối có từng từ hoặc cụm hai từ ở mỗi phía. Hiện tối đa 12 chênh lệch từ 3 câu. Chênh lệch lớn là lý do để đọc lại mẫu.
- Nhóm chung lời mở đầu sau chuẩn hóa chữ thường, NFC và dấu câu. Nối thêm nhóm có độ tương đồng Jaccard từ 80% trên tập cụm ba từ liên tiếp của toàn bộ tin người dùng. Với đoạn dưới ba từ dùng cả đoạn. Chỉ báo các liên kết cần để nối nhóm. Cách này có thể bỏ sót diễn đạt lại cùng ý. Hai câu DPO gần nhau cũng được đánh dấu để xem xét.
- Nhóm có mẫu kiểm thử được giữ nguyên ở test. Các nhóm còn lại dùng SHA-256 của lời mở đầu nhỏ nhất theo thứ tự chuỗi với tiền tố may-v1 để gán xấp xỉ 90% train, 5% validation, 5% test. Thêm mẫu liên kết hai nhóm có thể thay đổi phân bổ. Thư viện nhỏ có thể thiếu tập. Không sao chép mẫu để lấp chỗ trống.
- SFT gồm messages. DPO gồm prompt, chosen, rejected cùng tập với SFT tương ứng. Nhãn, nguồn và ghi chú không nằm trong tệp xuất. Nạp bằng Hugging Face Datasets qua `load_dataset("json", data_files={"train":"may-sft-train.jsonl"})`. Notebook chỉ huấn luyện SFT. DPO để dành cho thử nghiệm sau.

## Colab hoặc Jupyter trên GPU thuê

Mở [may-qlora.ipynb](../training/may-qlora.ipynb) bằng Upload Notebook trong Colab hoặc Jupyter. Chọn GPU CUDA, ưu tiên 24 GB khi có thể. Máy 16 GB có thể cần giảm độ dài. RTX 3050 6 GB phù hợp hơn cho chạy bản GGUF. Không cần chuyển môi trường Node sang máy thuê.

Chỉ tải ba tệp SFT đã kiểm tra vào thư mục làm việc của notebook. Việc này đưa nội dung sang nhà cung cấp GPU. Không tải khóa, SQLite, lịch sử hay bản sao lưu. Không chia sẻ notebook còn chứa kết quả riêng tư. Chạy từng ô từ trên xuống. Thư viện được cài trong phiên Python. Model tải từ [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B), khác với Nocta GGUF. Kiểm tra giấy phép và dung lượng trước khi chạy.

- Giữ SMOKE=True để kiểm tra tối đa 3 bước. Khởi động lại phiên, chọn SMOKE=False và chạy lại từ đầu để học một vòng. Tải toàn bộ thư mục may-adapter về trước khi tắt máy thuê. Kiểm tra thanh toán và xóa dữ liệu trên máy thuê khi xong.
- Notebook dùng NF4, LoRA hạng 8 ở q_proj và v_proj của các lớp self-attention ngôn ngữ. Mỗi câu Mây tạo một ví dụ với các lượt trước làm ngữ cảnh. Bỏ qua loss của ngữ cảnh. Nếu dài quá 2.048 token, notebook dừng để tránh cắt mất đáp án.
- So sánh A/B ẩn tên với adapter bật và tắt trên cùng nền 4-bit, tối đa 10 đề. Dùng validation để chọn cấu hình. Chỉ bật FINAL khi đã chốt. Ghi nhận câu tự nhiên hơn, sai ký ức, hỏi thừa, chiều theo thông tin sai và hòa. Kiểm tra lại sau khi xuất GGUF.

## Đưa về Ollama

Dùng môi trường riêng trên máy đủ RAM và ổ đĩa trống (nên có 32 GB RAM và khoảng 40 GB trống). Giữ nguyên model đang dùng. Nạp lại **đúng nền và phiên bản** đã huấn luyện ở độ chính xác đầy đủ trước khi gộp. Ví dụ ô Python mới trong phiên đã khởi động lại với thư viện ở notebook và may-adapter ở thư mục hiện tại.

```python
import torch
from transformers import AutoProcessor, Qwen3_5ForConditionalGeneration
from peft import PeftModel
base = "Qwen/Qwen3.5-4B"
model = Qwen3_5ForConditionalGeneration.from_pretrained(base, dtype=torch.bfloat16, device_map="cpu")
merged = PeftModel.from_pretrained(model, "may-adapter").merge_and_unload()
merged.save_pretrained("may-merged")
AutoProcessor.from_pretrained(base).save_pretrained("may-merged")
```

Dùng [llama.cpp](https://github.com/ggml-org/llama.cpp) hỗ trợ Qwen3.5 và cài các phụ thuộc chuyển đổi theo tài liệu của bản đó. Ví dụ trên Linux, chạy cạnh thư mục llama.cpp đã biên dịch. Chỉ chuyển phần văn bản.

```bash
python llama.cpp/convert_hf_to_gguf.py may-merged --outfile may-f16.gguf --outtype f16
./llama.cpp/build/bin/llama-quantize may-f16.gguf may-q4.gguf Q4_K_M
```

Chép may-q4.gguf vào một thư mục riêng trên Windows, mở PowerShell tại đó và chạy với Ollama đã hỗ trợ Qwen3.5.

```powershell
Set-Content -Encoding ascii -Path Modelfile -Value "FROM ./may-q4.gguf"
ollama create may-lora-v1 -f Modelfile
ollama run may-lora-v1
```

Kiểm tra template qua `ollama show may-lora-v1 --modelfile`. Nếu báo kiến trúc chưa hỗ trợ hoặc sinh sai vai, giữ nguyên cấu hình cũ và kiểm tra phiên bản công cụ. Khi đã thử thành công, đổi CHAT_MODEL thành may-lora-v1 trong .env của dự án, chạy `npm.cmd run doctor` và `npm.cmd run dialogue -- --continuity`. Đổi lại tên cũ để quay về. Không ghép adapter trực tiếp với Nocta. Kết quả thực tế phụ thuộc phiên bản thư viện, GPU và chất lượng mẫu.
