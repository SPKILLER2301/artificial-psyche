# Artificial Psyche · Mây

**v0.19.0 · Trò chuyện tiếng Việt trên máy cá nhân**

**[Colab T4 v0.19](docs/colab.md)** · Xuất SFT đã duyệt, đánh giá LoRA cũ hoặc huấn luyện QLoRA, chấm mù 40 cặp trong Training Lab.

**[Model Playground v0.18](docs/local-trainer.md#model-playground)** · [So sánh mù](http://127.0.0.1:3210/playground) Qwen3.5-4B gốc và LoRA đã kiểm tra. Có thể lưu cặp DPO dưới dạng nháp.

**[Mây Local Trainer v0.17](docs/local-trainer.md)** · Nhập ZIP, xem lỗi từng dòng, duyệt theo lô và chạy thử LoRA từ [Studio](http://127.0.0.1:3210/studio) qua Ubuntu WSL2. Huấn luyện chỉ bắt đầu khi bạn xác nhận.

**[Training Lab v0.16](docs/training.md)** · Mở [Studio](http://127.0.0.1:3210/studio) để tìm mẫu gần trùng, xem chênh lệch DPO và tải ba tập SFT. [Notebook QLoRA](training/may-qlora.ipynb) dùng Qwen3.5-4B trên GPU riêng hoặc Colab.

Mây là một bạn đồng hành AI cho một người dùng. Trước khi trả lời, Mây kết hợp tin nhắn mới với cảm xúc mô phỏng còn lại từ cuộc trò chuyện và 17 đặc điểm tính cách. Từ đó, Mây chọn cách đáp, chẳng hạn chỉ lắng nghe, đùa nhẹ, hỏi thêm hoặc nêu ý kiến riêng. Bạn có thể thử cùng một câu ở nhiều trạng thái để xem điều gì thay đổi.

**v0.15.0** — [Dataset Studio](docs/studio.md) cho phép tạo, nhập, duyệt và xuất hội thoại nhiều lượt. Sau khi chạy ứng dụng, mở [Studio](http://127.0.0.1:3210/studio) để dùng thử.
[Dùng Qwen tạo 5.000 hội thoại nháp](docs/qwen.md) · [Prompt tiếng Việt](docs/qwen-prompt.txt)

[Viết lại và duyệt mẫu hội thoại](docs/learning.md#dataset). Xuất JSONL cho SFT hoặc DPO ngay trên máy. Mây cũng kiểm tra lời chào bịa hoàn cảnh và hạn chế lặp lại cảm giác bạn vừa kể.

[Giữ mạch trò chuyện](docs/guide.md#continuity) khi bạn vừa nói buồn, mệt, cô đơn hoặc nản. Thử “Anh hơi buồn” → “Chán quá” → “Là sao?”. Bấm **Đánh giá câu này** để đánh dấu câu tự nhiên, lặp ý, lạc đề hoặc bịa chi tiết. Đánh giá chỉ lưu cùng lịch sử trên máy.

[Avatar VISI](docs/guide.md#avatar) trong bảng cảm xúc có bốn kiểu dáng, thay đổi ánh mắt và cử chỉ theo hoạt động và phản ứng của Mây. Mặc định giới hạn 15 khung hình/giây. Chọn **Avatar → Chuyển động → Tắt** để dùng văn bản. Mọi tệp hiển thị đi kèm dự án.

**Nội tâm** — Trong bảng bên, mở [Nội tâm và biểu hiện](docs/guide.md#expression) để xem Mây chọn cách nói và cử chỉ nào cho lượt vừa rồi. Thử thay đổi mức ngại ngùng trong **Thử cảm xúc** với cùng một tin nhắn.

**Hiểu ngữ cảnh** — Mây phân biệt câu xin ý kiến, câu trêu và lời đính chính. Khi dùng System One, Mây hỏi thêm về ý định, loại nhận định và dấu hiệu đùa trong cùng lượt đánh giá. Mở **Cân nhắc trước khi trả lời** để so sánh dự đoán với cách đáp đã chọn. Hai trường hợp về hình dạng Trái Đất và thời lượng ngủ có tài liệu tham chiếu trên máy.

**Thử tám lượt liên tiếp** — Chạy `npm.cmd run dialogue` trong PowerShell. Bài thử chỉ dùng Ollama trên máy và cơ sở dữ liệu trong RAM. [Xem cách đọc kết quả](docs/guide.md#dialogue).

**Tra cứu trong chat** — Mây hỏi trước khi gửi từ khóa. Khi tìm game mới, bạn có thể chọn **Chỉ GOG** để bỏ qua Steam hoặc cho phép Mây thử GOG khi Steam không có kết quả. Dùng `npm.cmd run doctor -- --web` để kiểm tra ba nguồn từ máy của bạn. [Xem quyền truy cập, giới hạn và cách lưu nguồn](docs/internet.md).

**Cách nói của Mây** — Chọn **Mây · Anh / em** để thử “Kể anh một dark joke đi”. Người dùng trưởng thành có thể bật tán tỉnh nhẹ trong tab hiện tại. Khi hai bản nháp đều lạc đề, Mây có thể dùng câu dự phòng có thông báo. [Cách dùng và giới hạn](docs/guide.md#flirt).

**Dữ liệu học** — [Bộ lọc](docs/learning.md) giúp chọn mẫu để duyệt trên máy. Mây chưa tự thu thập nền hay huấn luyện lại.

**Ký ức** — [Sổ trải nghiệm](docs/guide.md#memory) ghi lại dữ kiện, sự kiện, cảm xúc, góp ý và lời Mây. Thử nhắn “Em hỏi nhiều quá đấy.” rồi duyệt gợi ý. Mây sẽ hạn chế hỏi thêm trong những lượt sau. Tự lưu mặc định tắt. Có thể [bật tìm kiếm ngữ nghĩa trên máy](docs/models.md#embedding).

**Tâm trạng và hành vi** — Mây giữ tâm trạng qua nhiều lượt, cân nhắc mức thân thiết và chọn giọng điệu, độ dài cùng việc có nên hỏi tiếp. Mở **Tâm trạng và động cơ mô phỏng** để xem quyết định ở lượt vừa rồi. Các chỉ số là mô phỏng bằng quy tắc, trò chuyện không tự huấn luyện model.

**Đang dùng bản cũ?** Dừng ứng dụng và [sao lưu trước khi nâng cấp](docs/guide.md). Mây giữ lịch sử và ghi chú cũ. Từ v0.5–v0.14 lên v0.15 giữ nguyên lược đồ 3. Muốn quay lại v0.4 cần bản sao trước khi nâng cấp.

[Hướng dẫn cài đặt](docs/setup.md) · [Chọn model](docs/models.md) · [Sử dụng và sao lưu](docs/guide.md) · [Kiến trúc](docs/architecture.md) · [Lộ trình](ROADMAP.md)

![Màn hình chào và avatar Mây ở chế độ Tiết kiệm](docs/chat.png)

## Bắt đầu nhanh

Cài [Node.js 24 LTS](https://nodejs.org/) từ bản 24.12 và [Ollama](https://ollama.com/download). Mở Ollama, vào thư mục có `package.json` rồi chạy trong terminal. Nếu dùng PowerShell và gặp lỗi `npm.ps1`, thay `npm` bằng `npm.cmd`.

```sh
ollama pull qwen3.5:4b
npm run doctor
npm start
```

Mở **[http://127.0.0.1:3210](http://127.0.0.1:3210)**. Giữ terminal đang chạy. Nhấn Ctrl+C để dừng. Không cần chạy bước biên dịch hay cài thư viện npm để trò chuyện. Trên Windows, bạn cũng có thể mở `start.cmd` sau khi tải model.

Với **RTX 3050 Laptop 6 GB và RAM 24 GB**, hãy thử cấu hình mặc định trước. Nếu mỗi lượt quá lâu, sao chép `.env.example` thành `.env`, đổi `DECISION_PROVIDER=rules` rồi chạy lại. Máy ít bộ nhớ hơn có thể thử `qwen3:1.7b`. Xem [bảng chọn theo RAM và VRAM](docs/models.md) trước khi tải nhiều model.

## Chọn cách trò chuyện

Mây mặc định xưng **mình** và gọi bạn là **bạn**. Để thử tính cách tsundere nhẹ, mở bảng bên phải, vào **Cài đặt → Cách trò chuyện** và chọn **Mây · Anh / em**. Mây xưng em, gọi bạn là anh, đôi lúc hơi bướng nhưng biết quan tâm. Cách xưng hô dần thoải mái hơn khi hai bên đã quen. Bạn có thể đổi lại bất cứ lúc nào mà vẫn giữ lịch sử.

Thử gửi “Anh vừa làm được một chuyện cực kỳ tuyệt vời”, rồi “Thôi, không kể đâu :))”. Xem **Dự định lượt trước** và kiểm tra xem Mây có biết dừng đúng lúc, kể cả khi trêu lại một câu. Khi bạn muốn yên tĩnh, thử “Hôm nay anh hơi mệt, chỉ muốn có người ngồi cạnh thôi”. [Hướng dẫn trò chuyện](docs/guide.md) giải thích cách Mây chọn lúc gợi chuyện, dừng trêu và ghi nhận mức thân thiết.

## Cảm xúc có ảnh hưởng đến lời đáp không?

Mở **Cảm xúc → Thử cảm xúc**, giữ nguyên câu có sẵn, chọn **Vui** rồi bấm **So sánh**. Sau đó thử **Buồn** hoặc **Tò mò**. Cả hai câu trả lời dùng cùng model, cách xưng hô, lịch sử và ký ức. Chỉ câu thứ hai nhận thêm hướng dẫn từ kế hoạch phản hồi. Thử nghiệm chạy trên máy, không gọi Jev và không lưu vào lịch sử.

Xem **Dự định của Mây** để biết hệ thống đã chọn cách nào. Ví dụ, khi tò mò Mây có thể muốn hỏi thêm. Nếu bạn nói “Đừng hỏi thêm nhé”, hệ thống sẽ bỏ ý định đó. Model có thể không làm đúng hướng dẫn, nhất là khi ngữ cảnh dài hoặc model nhỏ.

![Cùng tin nhắn “Tôi về rồi.” với hai lời đáp thật của qwen3:1.7b khi thử mức vui 95%](docs/compare.png)

## So sánh Tev1 với quy tắc trên máy

Giữ model chat đang dùng. Nếu có Ollama từ 0.35.0, tải Tev1 một lần rồi chạy cùng tám tình huống trong chế độ Anh / em.

```powershell
ollama pull tev1:0.8b
npm.cmd run compare
```

Mở tệp HTML mới trong `reports/`. Chọn lời đáp tự nhiên hơn trước khi xem tên hai bên, dự định của Mây và tốc độ. Nếu chỉ muốn thử quy tắc, chạy `npm.cmd run compare -- --rules-only`. Bài thử dùng dữ liệu mẫu, không mở lịch sử thật, không gọi Jev và không đổi `.env`. Xem [cách đọc báo cáo và kết quả trên CPU](docs/trials.md).

Trong khung chat, nhấn **Dừng** khi Mây đang trả lời để lấy lại bản nháp. [Hướng dẫn sử dụng](docs/guide.md) giải thích cách lưu lượt trò chuyện.

## Thử ký ức

1. Gửi “Mèo của mình tên Bắp.” rồi chọn **Lưu ký ức** ở gợi ý bên trên ô nhập. Bạn cũng có thể thêm thủ công bằng dấu **+** trong phần **Ký ức**.
2. Gửi “Hôm nay mình làm được rồi!” rồi xem các thanh cảm xúc thay đổi. Chúng biểu diễn cường độ mô phỏng, không cộng thành 100%.
3. Tải lại trang và hỏi “Mèo nhà mình tên gì?”. Mây có thể gợi lại ký ức về Bắp kể cả khi bạn đã đổi model. Model nhỏ vẫn có thể trả lời sai.

## Chức năng hiện tại

- SQLite trên máy lưu lịch sử, trạng thái, dự định, cách trò chuyện và ghi chú.
- Ba cách đánh giá cảm xúc trên máy gồm Ollama trả JSON có cấu trúc, [System One với Tev1](docs/models.md#nocta) và quy tắc từ khóa. Lựa chọn thứ tư là Jev qua API. Cả bốn lựa chọn dùng cùng model chat Ollama.
- 17 trạng thái có thể đan xen và trở về mức nền theo thời gian. [Tùy chỉnh tính cách](docs/guide.md) trong tệp riêng hoặc thử bằng thanh kéo.
- Gợi lại tối đa một đoạn tin cũ do bạn viết nếu có ít nhất hai từ khóa chung. Khi số từ trùng bằng nhau, ưu tiên lượt có phản ứng mạnh hơn.
- Đổi model, sao lưu và khôi phục ký ức độc lập với trọng số model.

Có 8 chỗ ghim và 128 mục trong sổ trải nghiệm. Mỗi lượt dùng tối đa 3 ký ức liên quan từ sổ, cùng các ghi chú đã ghim. Trò chuyện không tự huấn luyện model. Chức năng giọng nói, chơi game và xem phim thuộc [lộ trình](ROADMAP.md).

## Quyền riêng tư

Mặc định dùng Ollama trên máy. Tra cứu sẽ kết nối với Wikipedia, Steam hoặc GOG, không cần khóa API. **Bật Jev sẽ gửi nội dung tin nhắn hiện tại đến TypeSafe và có thể tốn phí.** Lịch sử và ghi chú không được đính kèm vào yêu cầu Jev. Xem [cách giới hạn lượt gọi](docs/setup.md#jev).

Ứng dụng chỉ lắng nghe trên địa chỉ loopback, không có tài khoản hoặc mật khẩu. Bất kỳ ai dùng được tài khoản máy tính của bạn đều có thể đọc dữ liệu. SQLite và bản sao lưu chưa mã hóa. Không công khai cổng ứng dụng hay commit dữ liệu riêng.

## Phát triển

```sh
npm ci
npm run check
npm test
```

Các bài kiểm thử tự động chạy bằng Node.js, không cần GPU, API key hoặc Ollama. Chúng kiểm tra cả giao thức với dịch vụ mô phỏng và khả năng đọc lại bản sao SQLite. Xem [quy trình đóng góp](CONTRIBUTING.md).
