# Mây Local Trainer · 0.17

Studio điều phối một phiên SFT cục bộ. Bản thử dùng tối đa 50 hội thoại train và 5 hội thoại validation. Bản đầy đủ bắt đầu lại từ cùng model nền và chạy một epoch. Cả hai chỉ đọc mẫu đã duyệt và còn hợp lệ. DPO, tập test, lịch sử trò chuyện và sổ ký ức không được chuyển sang Python.

## Chuẩn bị một lần

Cần Node 24.12+, Windows với WSL2 Ubuntu-24.04 mặc định cho trình chạy này hoặc Linux có bash, GPU NVIDIA CUDA hỗ trợ BF16. Dùng môi trường Unsloth hỗ trợ gguf_packed. Cấu hình được thiết kế theo thử nghiệm ngắn trên RTX 3050 Laptop 6 GiB với PyTorch 2.11.0+cu128, Unsloth 2026.12.16 và gguf. Dung lượng thực tế còn phụ thuộc driver và các tiến trình khác.

Nếu đã chạy benchmark trong ~/may-training, giữ nguyên môi trường và storage.sh. Trên Ubuntu kiểm tra bằng các lệnh sau.

```bash
cd ~/may-training
source .venv/bin/activate
source storage.sh
python -m pip check
python -c 'import unsloth, torch, gguf; print(torch.cuda.is_available(), torch.cuda.is_bf16_supported())'
echo "$HF_HUB_CACHE"
```

Nếu thiết lập từ đầu, tạo venv Python 3.12 tại ~/may-training/.venv, cài PyTorch CUDA tương thích theo [PyTorch](https://pytorch.org/get-started/locally/), [Unsloth](https://docs.unsloth.ai/) và gguf. Tạo ~/may-training/storage.sh với dòng `export HF_HUB_CACHE=/mnt/d/MayAI/cache/hub` hoặc thư mục có đủ chỗ. Script này chạy bằng quyền người dùng, chỉ dùng bản do bạn kiểm tra. Model [Qwen3.5-4B-Q4_K_M.gguf](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF) có thể được tải lần đầu. Thư mục cache khác với nơi lưu phiên.

## Nhập và duyệt

1. Sao lưu bằng `npm.cmd run backup`, khởi động `npm.cmd start` và mở [Studio](http://127.0.0.1:3210/studio). Dùng đúng cổng của bạn.
2. Chọn **Nhập ZIP / JSONL**. Mỗi lần chọn một ZIP32 không mã hóa, nén deflate hoặc lưu thô, tối đa 3 MB, 512 mục, 6 MB JSONL sau giải nén, 5.000 dòng mẫu. Chỉ đọc .jsonl và .ndjson UTF-8 trong RAM. Không chạy script trong ZIP. JSONL rời tối đa 1 MB và 1.000 dòng mỗi lần.
3. Ghi đúng nguồn và quyền sử dụng. Chọn Huấn luyện để chia tự động hoặc Kiểm thử để giữ riêng. Với ZIP V3–V5, nhóm romantic_adults và humor_dark_humor cần xác nhận đủ tuổi và đồng thuận. Nhóm humor_dark_humor còn cần chọn mức hài đen. Chỉ xác nhận khi đã kiểm tra. Có thể để trống, nhập nhóm thông thường trước và nhập lại ZIP sau. Mẫu trùng bị bỏ qua. Các nhóm ZIP khác dùng mặc định thường. Nếu cần nhãn khác, nhập JSONL rời theo nhóm.
4. Đọc báo cáo ngay sau nhập. Tệp ZIP có lỗi cấu trúc hoặc vượt giới hạn sẽ bị từ chối. Dòng JSON hỏng hoặc bị bộ lọc chặn không được ghi vào SQLite. Giữ bản gốc để đối chiếu. Hộp báo cáo hiển thị tên tệp và số dòng trong ZIP, hoặc số dòng ghép với JSONL rời.
5. Tìm theo tên tệp, nhãn hoặc nội dung. Bấm **Duyệt theo lô**, đọc cả phương án cần tránh rồi chọn từng mẫu. Xác nhận trước khi đổi trang, tối đa 25 mẫu/lần. Mở riêng để sửa câu sai hoặc bỏ cặp DPO mơ hồ. Duyệt thêm tới khi Training Lab có cả train và validation. Đừng dùng test để lấp chỗ trống.

## Chạy và khôi phục

- Giải phóng GPU của Ollama, đóng ứng dụng nặng, cắm sạc. Giữ máy chủ Node hoạt động. Chọn **Training Lab → Thử tối đa 50 mẫu**. Mỗi lượt đáp tạo một ví dụ với lịch sử phía trước, chỉ tính loss phần trả lời và dấu kết thúc. Mẫu dài hơn 512 token hoặc chứa ký hiệu điều khiển sẽ dừng phiên để bạn xem lại.
- Q4_K_M packed, LoRA q_proj và v_proj, rank 8, alpha 16, BF16, AdamW 0.00005, batch 1, tích lũy 8 lượt. Dashboard hiển thị bước cập nhật, loss, token/giây gồm ngữ cảnh, bộ nhớ PyTorch đỉnh, VRAM trống và thời gian học ước tính. Biên dịch ban đầu có thể mất vài phút. Validation tính trung bình loss mỗi lượt trước và sau. Giá trị giảm vẫn cần được đối chiếu với hội thoại chưa dùng để điều chỉnh model.
- **Tạm dừng** có hiệu lực ở ranh giới bước cập nhật, có thể phải đợi validation hoặc nạp model. Checkpoint lưu sau bước đầu, mỗi 25 bước, khi tạm dừng và ở cuối epoch. Nhấn **Tiếp tục checkpoint** khi tập đã duyệt và cấu hình chưa đổi. Không sửa thư viện đã duyệt khi đang chạy. Nếu mất điện có thể mất phần sau checkpoint gần nhất. Không dùng checkpoint tải từ người khác.
- Mỗi phiên tạo thư mục riêng `data/trainer/<mã phiên>/` trong dự án, gồm bản sao train và validation đã duyệt (cả phiên thử cũng lưu hai tập), trạng thái, checkpoint và adapter. Đây là dữ liệu riêng, chưa mã hóa, không nằm trong backup SQLite. Xóa mẫu trong Studio không xóa các bản sao này. Lưu hoặc xóa thư mục phiên thủ công khi phiên đã dừng. Nếu đổi máy, giữ cả phiên và đúng model nền.
- Chỉ chạy toàn tập sau khi bản thử hoàn tất và có adapter hợp lệ. Nếu lỗi, mở nhật ký trong Training Lab. Kiểm tra WSL, tên distro, storage.sh, đường dẫn repo Windows truy cập được từ WSL và bộ nhớ. Không chạy đồng thời hai máy chủ cho cùng repo.

## Thử xuất cho Ollama

Đây là bước riêng có thể thất bại tùy phiên bản llama.cpp và Ollama hỗ trợ Qwen3.5. Công cụ không tự cài model vào Ollama. Dùng Python có gguf và các phụ thuộc của [llama.cpp](https://github.com/ggml-org/llama.cpp). Cần checkout llama.cpp có convert_lora_to_gguf.py, thư mục cấu hình Hugging Face đúng nền Qwen3.5-4B và tệp Q4_K_M đã dùng để học. Dùng đường dẫn của bạn trong Ubuntu từ thư mục repo.

```bash
python training/export_adapter.py data/trainer/MA_PHIEN ~/llama.cpp ~/Qwen3.5-4B /duong/dan/Qwen3.5-4B-Q4_K_M.gguf
```

Công cụ kiểm tra trạng thái, kiến trúc và cặp tensor LoRA A/B. Kiểm tra này chưa chứng minh tương thích với Ollama. Nếu thành công, chép đúng tệp nền Qwen3.5-4B-Q4_K_M.gguf cạnh Modelfile trong thư mục ollama của phiên. Từ đó mở PowerShell và chạy `ollama create may-local-test -f Modelfile` với tên mới chưa dùng, rồi `ollama run may-local-test`. So sánh cùng câu hỏi với nền gốc. Nếu Ollama từ chối adapter, giữ nguyên cấu hình hiện tại. Không gắn vào Nocta hoặc tự thay model đang chat.

## Model Playground

Dùng lại phiên hoàn tất từ v0.17 ngay trên máy đã huấn luyện. Giữ nguyên cả thư mục phiên trong `data/trainer`. Không cần xuất GGUF hoặc chạy lại SFT.

1. Chạy `ollama ps` trong PowerShell và dùng `ollama stop TÊN_MODEL` cho từng model đang chiếm GPU. Giữ máy chủ Node đang chạy.
2. Mở [Model Playground](http://127.0.0.1:3210/playground) từ Studio. Chọn đúng phiên theo giờ và tám ký tự đầu của mã phiên. Chỉ các phiên đã hoàn tất và có adapter được kiểm tra mới xuất hiện.
3. Nhập tình huống mới chưa dùng để học. Chọn A, B, ngang nhau hoặc bỏ lượt. Sau khi chấm, trang mới hiện nhãn gốc và LoRA. Hai câu giống hệt được tính ngang nhau. Khi hòa, A làm ngữ cảnh tiếp theo. Bỏ lượt giữ nguyên lịch sử và điểm.
4. Nếu muốn giữ cặp có lựa chọn rõ ràng, điền quyền sử dụng và lưu nháp trước khi gửi tin tiếp. Studio lưu cả ngữ cảnh đã dùng, câu chọn và câu bị loại. Chỉ lưu dữ liệu bạn có quyền dùng. Kiểm tra cả các lượt trước khi duyệt. Giữ riêng câu kiểm thử, tránh đưa chúng ngược vào tập học.
5. Nhấn **Giải phóng GPU** trước khi quay về chat hoặc huấn luyện. Phiên đang sinh sẽ kết thúc sau lượt hiện tại. Có thể mở lại trang để nhả GPU nếu đã đóng tab. Phiếu chỉ nằm trong tab và đặt lại khi bắt đầu hội thoại mới.

Cả hai lượt sinh dùng cùng một model Q4_K_M trong WSL, tắt rồi bật adapter, chọn token xác suất cao nhất. Một lượt có tối đa 512 token, chừa 96 cho câu trả lời. Thử nhanh mặc định giới hạn mỗi bên ở 48 token. Bỏ chọn để dùng 96. Hệ thống chờ tối đa 300 giây giữa các dấu hiệu tiến triển và tối đa 15 phút cả lượt. Trang báo khi bỏ cặp cũ hoặc có câu bị cắt. Không có truy hồi ký ức, System One, Jev, web, bộ sửa câu hay lời nhắc tính cách từ ứng dụng. Điểm ở đây chỉ phản ánh so sánh trực tiếp hai cấu hình. Một phiên xác thực nhỏ chưa đủ kết luận chất lượng hội thoại.

Nếu lỗi, kiểm tra `nvidia-smi`, `ollama ps`, môi trường Ubuntu và tệp của phiên. Để xem lỗi Python trực tiếp, sau khi nhả GPU, mở Ubuntu ở thư mục repo, chạy `bash training/launch.sh MA_PHIEN playground`, nhập dòng bên dưới và nhấn Enter. Dùng mã UUID đầy đủ của phiên. Nhấn Ctrl+D sau khi có kết quả để đóng.

```json
[{"role":"user","content":"Chào em."}]
```
