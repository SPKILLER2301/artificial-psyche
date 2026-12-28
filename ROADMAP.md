# Lộ trình phát triển

Bản đầu chỉ tập trung vào hội thoại văn bản. Các mốc sau là đề xuất theo thứ tự ưu tiên, chưa có ngày phát hành cam kết.

## 0.1 · Nền tảng hội thoại trong repo

- [x] Chat tiếng Việt với Ollama trên máy cá nhân.
- [x] Đánh giá cảm xúc có cấu trúc bằng Ollama, Jev tùy chọn hoặc quy tắc.
- [x] Năm chiều cảm xúc có suy giảm theo thời gian, bảng trạng thái, ghi chú riêng.
- [x] SQLite, sao lưu có kiểm tra, hướng dẫn đổi máy và đổi model.
- [x] Hạn mức yêu cầu Jev, chế độ dự phòng cục bộ, kiểm thử offline.

Trước khi chọn cấu hình chuẩn cho một dòng máy, đo độ trễ và bộ nhớ trên chính máy đó. Chất lượng Jev cần thử bằng tài khoản của người dùng với dữ liệu thử không riêng tư.

## 0.2 · Cảm xúc ảnh hưởng đến cách trò chuyện

- [x] 17 trạng thái và 8 đặc điểm tính cách. Chọn cách phản ứng trước khi viết câu trả lời, hiển thị dự định cùng các xu hướng trên bảng bên.
- [x] So sánh có và không có hướng dẫn cảm xúc, tính cách trên cùng một lịch sử. Thử nghiệm không làm thay đổi cuộc trò chuyện.
- [x] Trả lời theo luồng. Nếu Ollama ngắt trước khi hoàn tất, bỏ qua lượt dở dang.
- [x] Gợi lại một tin cũ theo từ khóa, ưu tiên cường độ phản ứng khi số từ trùng bằng nhau. Giữ lịch sử và ghi chú khi nâng từ 0.1.

## 0.3 · Cách xưng hô và mức thân thiết

- [x] Giữ cách xưng mình, gọi bạn làm mặc định. Thêm lựa chọn xưng em, gọi anh, có chính kiến, biết trêu nhẹ và gợi chuyện khi phù hợp.
- [x] Điều chỉnh cách xưng hô theo các lượt thân thiện qua nhiều ngày. Ghi nhận yêu cầu dừng trêu, giữ mức thân thiết khi đổi model và đặt lại khi xóa trò chuyện.
- [x] Hỗ trợ System One cục bộ với Tev1. Các cách đánh giá trên máy có thể xét thêm tin ngay trước đó của người dùng. Jev vẫn chỉ nhận tin hiện tại cùng ba câu hỏi cố định.

## 0.3.1 · Đánh giá chất lượng hội thoại

- [x] So sánh quy tắc và Tev1 trên cùng bộ tám tình huống. Xáo vị trí câu trả lời, cho phép chọn trước khi xem nguồn đánh giá và thời gian trung vị.
- [x] Hủy được lượt chat đang chạy. Khôi phục bản nháp và bỏ phản hồi dang dở.
- [x] Kiểm tra thời gian trên CPU và bổ sung quy tắc nhận ra một số trường hợp mất dữ liệu dù lời mở đầu có vẻ tích cực.

## 0.4 · Tâm trạng và hành vi qua nhiều lượt

- [x] Lưu tâm trạng nền, mô phỏng sự thoải mái và độ tin cậy. Chọn hành động, giọng, độ dài và khả năng hỏi thêm theo ngữ cảnh.
- [x] Bỏ lời thoại mẫu khỏi chỉ dẫn. Tách thay đổi cách đáp khỏi thay đổi nhãn cảm xúc và câu chữ trong báo cáo A/B.
- [x] Đề xuất ghi nhớ nguyên văn tin về sở thích, thú cưng hoặc cột mốc. Chỉ ghim sau khi người dùng duyệt.

## 0.5 · Ký ức và học từ trải nghiệm

- [x] Sổ trải nghiệm với năm nhóm, duyệt hoặc tự lưu có giới hạn, sửa, tìm và xóa.
- [x] Điều chỉnh mức trêu và tần suất hỏi từ góp ý, hiển thị lựa chọn có hiệu lực và cho phép gỡ góp ý.
- [x] Truy hồi kết hợp từ khóa, mức độ liên quan, thời gian, số lần ghi nhận và embedding tùy chọn. Chỉ mục lưu riêng và có thể tạo lại.

## 0.6 · Cá tính và chủ động trong hội thoại

- [x] Chín đặc điểm bổ sung, hỗ trợ hồ sơ cũ và bảng quan sát cách biểu đạt.
- [x] Nhận diện một số câu hỏi không dấu, góp ý, sở thích và tình huống gợi chuyện. Có thể đổi chủ đề sau khi người dùng từ chối.
- [x] Cho phép yêu cầu chạy riêng embedding trên CPU để thử giảm tải GPU.

## 0.7 · Giới hạn trò chuyện, tra cứu và lọc mẫu

- [x] Cho người dùng trưởng thành chọn tán tỉnh nhẹ theo tab, ưu tiên lắng nghe và dừng khi được yêu cầu.
- [x] Trả trích đoạn có liên kết Wikipedia tiếng Việt khi người dùng chủ động tìm.
- [x] Lọc đề xuất ký ức và [xếp mẫu JSONL chờ duyệt](docs/learning.md) theo chủ đề, quyền sử dụng, giới hạn hài đen và nội dung người lớn.

## 0.8 · Tìm trong chat và cách nói của Mây

- [x] Hỏi trước, tự tra một số chủ đề hoặc tắt tra trong chat. Kèm nguồn Wikipedia và game mới trên Steam.
- [x] Lưu trích đoạn đã duyệt vào thư viện riêng để dùng lại, kể cả khi tắt tra cứu.
- [x] Thay đổi tình huống khi đùa, kiểm tra nhầm vai, lời đùa nhắm vào người dùng và xin lỗi vô cớ. Thông báo khi cần dùng câu dự phòng.

## 0.9 · Căn cứ và cách diễn đạt

- [x] Hiển thị chín tín hiệu theo tình huống, cách sửa bản nháp và căn cứ khi tra cứu.
- [x] Hạn chế khen trình độ khi chỉ biết sở thích. Giữ câu phù hợp từ bản nháp khi có thể.
- [x] Lọc kết quả Wikipedia và kiểm tra trích dẫn từng câu.
- [x] Thêm lựa chọn GOG, chẩn đoán mạng từng nguồn và tôn trọng lệnh hủy.

## 0.10 · Hiểu ngữ cảnh và nêu ý kiến

- [x] Hỏi System One về ý định, loại nhận định và dấu hiệu đùa trong cùng lần đánh giá.
- [x] Tách lời đính chính của người nói khỏi yêu cầu dừng. Hiển thị lý do hạn chế trêu.
- [x] Đối chiếu hai nhóm nhận định với tài liệu có sẵn, hạn chế hùa theo và kiểm tra lại lời gợi chuyện.
- [x] Chạy tám lượt trên dữ liệu mẫu, đo thời gian và đếm số lần dùng câu dự phòng.

## 0.11 · Nội tâm và biểu hiện

- [x] Tách phản ứng mô phỏng và biểu hiện theo tính cách, quan hệ, ngữ cảnh. Hiển thị ba trục PAD và cử chỉ dự kiến trong bảng bên và màn hình thử.
- [x] Hạn chế hỏi lại chi tiết đã biết, chúc xã giao sai lúc và khen vô điều kiện khi được hỏi ý kiến. Dùng lời đính chính ngay trước đó để góp ý về cách đùa.

## 0.12 · Avatar tùy chọn

- [x] Tích hợp VISI qua bộ chuyển đổi độc lập, bốn kiểu dáng và hai mức tốc độ. Giữ chế độ văn bản khi tắt avatar hoặc thiếu WebGL.
- [x] Tôn trọng cài đặt giảm chuyển động và ngừng vẽ khi ẩn. Kiểm tra trên Chromium ở 390 và 1366 px.
- [x] Hạn chế khen thiếu căn cứ, hỏi lại chuyện vừa kể và đặt giả định về việc người dùng có sở thích đã biết.
- [ ] Đo tải GPU, bộ nhớ và độ trễ trên máy 6 GB VRAM với ba model đã nạp. Xem [cách kiểm tra](docs/guide.md#avatar).

## 0.13 · Giữ mạch trò chuyện

- [x] Theo dõi ngắn hạn cảm giác vừa kể, sửa hiểu lầm và kiểm tra lặp ý trước khi hiện câu trả lời.
- [x] Thử phân biệt sở thích nghe nhạc với việc chơi nhạc cụ. [Chạy thử tám lượt](docs/guide.md#continuity).
- [x] Đánh dấu và bỏ đánh giá từng câu trên máy. Giữ nhãn riêng với dữ liệu đưa vào model.
- [ ] Mở rộng đối chiếu sở thích, duyệt các câu đã đánh dấu, ẩn thông tin riêng và so sánh chất lượng trên tập tách riêng.

## 0.14 · Duyệt mẫu trên máy

- [x] Viết lại, ẩn thông tin riêng thủ công, duyệt và xóa mẫu.
- [x] Đếm, lọc trùng và xuất JSONL SFT hoặc DPO.
- [x] Kiểm tra lời mở đầu bịa hoàn cảnh và lặp lại cảm xúc.

## 0.14.1 · Model Inspector

- [x] Theo dõi nháp, lý do kiểm tra, bản viết lại và câu cuối trên hội thoại mẫu.
- [x] So sánh nhiều model cục bộ, thử bốn tham số sinh và xem báo cáo HTML ngoại tuyến.

## 0.14.2 · Mạch hội thoại và độ trễ

- [x] Cho phép lời mời tâm sự ngắn, tránh hỏi liên tiếp và giữ phần lắng nghe khi câu hỏi cuối không phù hợp.
- [x] Kiểm tra suy diễn về luyện tập, trải nghiệm và hoạt động vừa xảy ra.
- [x] Giới hạn thời gian tìm theo nghĩa, đo từng bước trong Inspector.

## 0.15 · Dataset Studio

- [x] Biên tập và duyệt mẫu nhiều lượt trong thư viện riêng.
- [x] Kiểm tra chính sách, lọc trùng và tách tập huấn luyện với kiểm thử.
- [x] Nhập và xuất JSONL SFT, DPO trên máy.

## 0.16 · Training Lab

- [x] Kiểm tra mẫu gần trùng, phân tích DPO và chia ba tập khi xuất.
- [x] Chuẩn bị notebook QLoRA và so sánh ẩn tên trên cùng model nền.
- [ ] Đo chất lượng adapter thực tế trên GPU và sau khi lượng tử hóa.

## 0.17 · Mây Local Trainer

- [x] Nhập ZIP trong RAM, tách lỗi từng dòng, duyệt thủ công theo lô.
- [x] Điều phối SFT trên WSL2, đo loss xác thực, lưu phiên, tiếp tục checkpoint.
- [x] Công cụ thử chuyển adapter bằng llama.cpp và kiểm tra cặp tensor.
- [ ] Chạy trọn phiên trên RTX 3050, thử adapter trong Ollama và đánh giá hội thoại.

## Các mốc dự kiến

- Mở rộng ký ức, sở thích và trải nghiệm mô phỏng.
- 0.18 · Nghe và nói tiếng Việt khi người dùng chủ động bật.
- Sau đó · Thử nhân vật Live2D có quyền sử dụng phù hợp và bạn đồng hành trên màn hình máy tính.

Tiếp tục đánh giá [nguồn Internet và dữ liệu huấn luyện](docs/internet.md) trước khi mở rộng.

## Tiếp theo · Đo trên nhiều máy

- Tách thời gian nạp model khỏi thời gian xử lý lượt đầu và đo mức dùng bộ nhớ.
- Đo trên CPU và RTX 3050 6 GB với cùng một bộ hội thoại tiếng Việt có dấu, không dấu, phủ định, mỉa mai và chuyển chủ đề.
- Kiểm tra xem câu trả lời thực tế có khớp dự định, nhất là khi cần lắng nghe hoặc nêu ý kiến trái chiều. Đếm số lần đổi sai đại từ, hỏi tiếp sau khi bị từ chối hoặc trêu khi người dùng muốn dừng. Đối chiếu dữ kiện qua các trạng thái khác nhau.

**Tiêu chí hoàn thành** — Báo cáo có độ trễ trung vị, mức dùng bộ nhớ, tỷ lệ lỗi cấu trúc và đánh giá giọng điệu từ người thử.

## Tiếp theo · Mở rộng ký ức dài hạn

- Đo độ chính xác khi tìm lại ký ức trên nhiều cách diễn đạt tiếng Việt và tập dữ liệu lớn hơn.
- Phát hiện thông tin mâu thuẫn, cho phép sửa và quên cả dữ liệu dẫn xuất. Bổ sung sao lưu mã hóa và công cụ nhập có xem trước.

**Tiêu chí hoàn thành** — Đổi model và dựng lại chỉ mục không làm mất dữ liệu gốc. Ghi chú đã xóa không quay lại từ chỉ mục cũ. Thử khôi phục trên máy thứ hai.

## Tiếp theo · Mở rộng phản hồi

- Cho phép đánh dấu phản hồi hữu ích hoặc chưa phù hợp. Đề xuất điều chỉnh độ dài, mức chủ động và cách xưng hô với lịch sử thay đổi.
- Cho phép khóa đặc điểm, hoàn tác và so sánh hai model với cùng tập tình huống.
- Chỉ nghiên cứu huấn luyện adapter sau khi có dữ liệu được đồng ý sử dụng, tập đánh giá tách biệt và phương án quay lại bản cũ.

**Tiêu chí hoàn thành** — Người dùng biết tham số nào thay đổi, vì sao và có thể phục hồi. Không tự huấn luyện trên lịch sử cá nhân.

## Tiếp theo · Hội thoại bằng giọng nói

Nhấn để nói, nhận dạng tiếng Việt, đọc câu trả lời và ngắt lời. Thử nghiệm chia tải CPU/GPU để giữ đủ bộ nhớ cho model hội thoại. Chỉ bật micro khi có thao tác rõ ràng và hiển thị trạng thái thu. Không lưu âm thanh thô theo mặc định.

**Tiêu chí hoàn thành** — Tắt micro chấm dứt thu, hủy đọc ngay được và mọi chức năng chính vẫn dùng được qua văn bản.

## Sau đó · Trải nghiệm cùng nhau

| Hướng | Bước đầu | Điều kiện mở rộng |
|---|---|---|
| Chơi game | Quan sát sự kiện qua API hoặc mod được phép trong môi trường thử riêng | Có nút dừng và danh sách hành động cho phép trước khi điều khiển nhân vật |
| Xem phim | Người dùng chọn phụ đề hoặc khung hình có quyền sử dụng, Mây đợi lúc tạm dừng để trò chuyện | Nhận biết mốc thời gian, tránh tiết lộ diễn biến tương lai, không vượt bảo vệ nội dung |
| Avatar | Ánh xạ cảm xúc sang biểu cảm của nhân vật gốc | Cho phép tắt, không gây gián đoạn hội thoại khi thiếu GPU |
| Chủ động | Nhắc lại một chủ đề vào khung giờ do người dùng chọn | Mặc định tắt, có giờ yên lặng và giới hạn tần suất |

Phần mở rộng nhận sự kiện qua bộ chuyển đổi riêng. Chức năng chat và khả năng đọc bản sao ký ức phải hoạt động cả khi không cài các phần mở rộng.

## 0.18 · Model Playground

- So sánh mù từng lượt giữa Qwen3.5-4B gốc và LoRA đã hoàn tất ở Training Lab. Hai bên dùng chung lịch sử đã chọn.
- Chỉ giữ một model trong WSL. Nhả GPU theo yêu cầu hoặc sau ba phút chờ.
- Chuyển lựa chọn thành bản nháp DPO khi người dùng chủ động lưu. Tách điểm thử khỏi lịch sử chat và dữ liệu đã duyệt.

## 0.19 · Colab T4

- Xuất dữ liệu đã duyệt từ Studio hoặc qua Python. Chạy notebook riêng trên Colab.
- Đánh giá 20 tình huống với và không có prompt Mây. Nhập báo cáo để chấm mù và tải phiếu.
- Lưu từng adapter ngoài thư mục trainer WSL. Kiểm chứng chuyển đổi sang Ollama là bước tiếp theo.
