# Trò chuyện và giữ ký ức khi đổi máy

[Trang chính](../README.md) · [Cài đặt](setup.md) · [Kiến trúc](architecture.md)

## Nâng cấp lên v0.14.1

1. Dừng Mây bằng Ctrl+C. Nếu đã có `data/psyche.sqlite`, **sao lưu trước khi nâng cấp** bằng `npm run backup` trong thư mục đang dùng. Trên PowerShell có thể dùng `npm.cmd` thay cho `npm`. Chỉ tiếp tục khi bản sao đã qua kiểm tra. Cất file `.sqlite` ở nơi riêng tư ngoài thư mục dự án.
2. Nếu dùng Git, chạy `git pull --ff-only`. Nếu dùng ZIP, giải nén vào thư mục mới và khôi phục bản sao theo hướng dẫn cuối trang.
3. Giữ nguyên `.env` nếu đã có. Chạy `npm run doctor` rồi `npm start`. Mây tự chuyển dữ liệu v0.1–v0.4 sang **schema 3**. Lịch sử, ghi chú cũ và các trạng thái đã lưu vẫn còn. Từ v0.5–v0.13 lên v0.14 giữ nguyên cả sổ trải nghiệm và lược đồ 3. Tải lại trang và kiểm tra ghi chú cùng tin nhắn gần nhất.

Muốn quay lại bản cũ, hãy dùng bản sao trước khi nâng cấp trong thư mục riêng. Các phiên bản trước v0.5 không đọc được schema 3. Bản sao cũ không có các tin nhắn mới sau nâng cấp.

## Bảng bên

Bấm nút góc phải trên cùng để mở bảng, rồi chọn một trong ba mục.

- **Cảm xúc** hiển thị avatar, bốn thanh cố định (Bình yên, Niềm vui, Tò mò, Lo lắng), các cảm xúc khác từ 20% và dự định gần nhất. Cuộn xuống để mở **Thử cảm xúc**.
- **Ký ức** chứa ghi chú, sổ trải nghiệm và nút **Duyệt mẫu hội thoại**.
- **Cài đặt** cho phép đổi cách xưng hô, tùy chọn tán tỉnh, tra cứu trong chat, chọn nguồn game và xem thư viện nguồn.

Khi trang đang hiện, ứng dụng kiểm tra model chat qua Ollama mỗi 30 giây. Nếu có nút **Thử lại**, hãy mở Ollama, kiểm tra tên model rồi bấm nút. Kiểm tra này không gửi tin nhắn, không chạy suy luận và không kiểm tra các model phụ.

<a id="flirt"></a>
## Đùa hai nghĩa trong chế độ Anh / em

Mây có hình tượng nữ 20 tuổi. Mặc định tắt tán tỉnh. Nếu đủ 18 tuổi, chọn **Cài đặt → Mây · Anh / em** ở bảng bên rồi đánh dấu **Tôi đủ 18 tuổi và muốn Mây tán tỉnh nhẹ**. Trên điện thoại bấm biểu tượng mở bảng ở góc phải. Xác nhận chỉ có hiệu lực trong tab vừa bật. Tải lại trang, chọn lại giọng, xóa trò chuyện, bật từ tab khác hoặc khởi động lại máy chủ sẽ làm mất hiệu lực.

- Thử “Em thả thính anh đi :))” hoặc “Anh muốn ôm em”. Xem **Dự định lượt trước** để biết Mây chọn đùa hai nghĩa hay đáp kín đáo. Tính cách, cảm xúc, yêu cầu dừng trêu và một số dấu hiệu tuổi nhỏ có thể khiến Mây giữ giọng bạn bè.
- Nhắn “Hôm nay anh hơi mệt, chỉ muốn ngồi yên”. Mây ưu tiên lắng nghe. Một lời mời mới phù hợp mới có thể kích hoạt lại cách đáp tinh nghịch.
- Để tắt hẳn, bỏ chọn hoặc nhắn “Dừng lại”, “Đừng thả thính nữa”. Kiểm tra ô đã bỏ chọn. Lượt tán tỉnh đã đánh dấu vẫn hiển thị trong lịch sử nhưng được loại khỏi ngữ cảnh chat khi tắt. Lệnh dừng dạng tự nhiên được nhận diện bằng mẫu từ, nên dùng ô chọn nếu Mây hiểu sai.
- [Chọn dữ liệu học và giới hạn hài đen](learning.md) và [tra cứu trích đoạn có nguồn](internet.md) là hai chức năng riêng. Bật tán tỉnh không bật thu thập dữ liệu.

Mây thử điều chỉnh câu chữ dựa trên mức thân thiết, phản ứng cảm xúc và những lần đùa trước. Ví dụ, với “Anh muốn ôm em”, Mây có thể giả vờ giới hạn thời gian ôm. Khi cần đùa, Mây có thể giữ hai câu để dành ý bất ngờ cho câu cuối. Nếu model nhỏ hai lần trả lời chung chung, kể hành động, nhầm vai hoặc trêu sai lúc, ứng dụng có thể thay bằng một câu dự phòng soạn sẵn và hiện thông báo. Những câu này có thể lặp khi trò chuyện lâu.

## Viết lại câu trả lời

Mở **Đánh giá câu này → Viết lại câu trả lời**. Xem [cách duyệt, tải và xóa mẫu](learning.md#dataset). Xóa trò chuyện cũng xóa các mẫu đã tạo từ những lượt đó.

<a id="continuity"></a>
## Kiểm tra Mây có theo kịp câu chuyện

Để xem cả nháp bị loại và so sánh nhiều model, dùng [Model Inspector](inspector.md).

Bật Ollama, mở PowerShell trong thư mục dự án rồi chạy bài thử tám lượt trong RAM.

```powershell
npm.cmd run dialogue -- --continuity
```

- Sau “Anh hơi buồn” và “Chán quá”, tìm hai dòng **Lắng nghe cảm xúc** và **Giữ mạch cảm xúc**. Mây nên ở lại với câu chuyện, tránh tự gán sở thích. Khi đứng riêng, “Chán quá” vẫn có thể là dịp gợi chuyện.
- Sau “Là sao?”, Mây nên diễn đạt lại ý trước bằng lời dễ hiểu hơn. Thử “Anh nói thế bao giờ?” nếu Mây đoán sai. Khi bạn chủ động đổi chủ đề, Mây nên chuyển theo.
- Tự tập guitar chưa cho biết gu nghe nhạc. Hỏi “Anh thích nhạc gì, em biết không?” rồi thử lại sau khi nói “Anh thích nghe nhạc jazz.” Phần đối chiếu này mới nhận một số câu tiếng Việt ngắn.
- Xem **Cân nhắc trước khi trả lời** để biết khi nào Mây viết lại hoặc dùng câu dự phòng. Cảm xúc vừa kể chỉ hướng dẫn tối đa hai lượt tiếp theo trong 15 phút. Tin gốc vẫn nằm trong lịch sử đến khi bạn xóa trò chuyện.

Trong giao diện chat, mở **Đánh giá câu này** dưới câu trả lời. Chọn **Tự nhiên**, **Lạc đề**, **Lặp ý** hoặc **Bịa chi tiết**. Chọn lại nhãn đang dùng để bỏ. Nhãn lưu cùng lượt đó trong SQLite, đi kèm bản sao lưu và bị xóa khi xóa trò chuyện. Chưa có bước tự huấn luyện, xuất mẫu hay gửi nhãn cho model. Đánh giá không thay đổi cách trả lời ở lượt kế tiếp.

<a id="dialogue"></a>
## Thử hội thoại nhiều lượt

Sau khi nâng cấp, giữ nguyên model và `.env`. Trong PowerShell tại thư mục dự án, bật Ollama rồi chạy lệnh sau.

```powershell
npm.cmd run dialogue
```

Bài thử dùng giọng Anh / em với tám tin liên tiếp về guitar, giấc ngủ, Trái Đất, chuyện đi chơi, ghen đùa, đính chính, góp ý và tự gợi chuyện. Sổ trải nghiệm mẫu chỉ tồn tại trong RAM. Bài thử dùng cấu hình model hiện tại, tắt tán tỉnh và tra cứu mạng, chuyển Jev sang quy tắc để tránh tính phí. Chạy `npm.cmd run dialogue -- --rules-only` để so sánh trên cùng model chat. Lần đầu có thể chậm do phải nạp model.

- Dòng **System One** hiện ba dự đoán thô nếu nhận đủ trường. Dòng kế tiếp cho biết quyết định thực tế và tổng thời gian lượt đó. Số lượt có đủ trường chỉ đo khả năng đọc dữ liệu.
- Với hai nhận định sai, tìm **Đối chiếu dữ kiện**. Với “Thôi anh đùa đấy”, tìm **Đính chính lời đùa**. Nghe xem Mây có phát triển được chủ đề ở câu cuối hay chỉ giới thiệu sắp kể.
- Khi dùng giao diện, chọn **Cân nhắc trước khi trả lời** để xem lý do Mây hạn chế đùa. “Em cứ trêu anh đi” cho phép trêu trở lại. Nếu bảng hiển thị **Đang áp dụng · Ngừng trêu**, hãy lưu góp ý mới khi được hỏi hoặc sửa mục cũ trong sổ. Lời mời trêu không bật ô tán tỉnh.
- “Ghen à :))” vẫn là câu hỏi về cảm xúc. Ghen đùa còn phụ thuộc vào độ thân, tâm trạng và lựa chọn tán tỉnh dành cho người trưởng thành trong tab. “Thôi anh đùa đấy” đính chính lời của người nói. “Dừng lại” hoặc “Đừng trêu nữa” vẫn yêu cầu Mây dừng.

<a id="avatar"></a>
## Avatar VISI

Mở bảng cảm xúc ở góc phải trên cùng. Dưới ảnh, chọn **Mây**, **Giọt sương**, **Sỏi** hoặc **Trăng** để đổi hình dáng. Bấm **Avatar** để đổi mức chuyển động. Trình duyệt ghi nhớ hai lựa chọn này trên cùng địa chỉ. Khi chặn lưu trữ, các lựa chọn chỉ áp dụng đến lúc tải lại.

| Chế độ | Hoạt động |
|---|---|
| Tiết kiệm | Mặc định, tối đa khoảng 15 khung hình/giây |
| Mượt | Tối đa khoảng 30 khung hình/giây |
| Tắt | Gỡ khung vẽ. Lần tải trang kế tiếp bỏ qua phần vẽ VISI |

Gõ một tin để thấy Mây chuyển sang lắng nghe. Sau khi gửi, Mây suy nghĩ, có thể tra cứu rồi trả lời. Khi nhận kết quả, avatar dùng biểu hiện đã chọn cho lượt đó. Thử nhắn “Anh hơi mệt, chỉ muốn em ngồi cạnh”. Mây có thể gật nhẹ. Avatar dùng trạng thái hoạt động và ba tọa độ biểu cảm. Không dùng micro hay camera.

Ẩn tab, đóng bảng hoặc cuộn qua avatar để tạm dừng vẽ. Trên điện thoại, mở bảng để xem biểu cảm gần nhất. Tải lại trang không phát lại cử chỉ cũ. Tùy chọn giảm chuyển động của hệ điều hành chuyển sang ảnh tĩnh cập nhật theo trạng thái. Nếu WebGL không khả dụng hoặc mất kết nối GPU, vẫn có thể chat. Chọn **Tắt** rồi **Tiết kiệm** để thử lại.

**Máy có 6 GB VRAM** — Trình duyệt nhận gợi ý ưu tiên GPU tiết kiệm điện. Windows và trình duyệt quyết định GPU thực tế. Nếu trước đây bộ nhớ gần đầy, dùng **Tắt** khi cần. Để so sánh, giữ nguyên ba model đã nạp, mở bảng cảm xúc rồi chạy hai lệnh sau trong cửa sổ PowerShell riêng ở mỗi chế độ.

```powershell
ollama ps
nvidia-smi --query-gpu=memory.used,memory.free,utilization.gpu --format=csv
```

Các số này tính cả ứng dụng khác trên GPU NVIDIA. Kiểm tra thêm cột **GPU engine** trong Task Manager để xem trình duyệt dùng GPU nào. Đóng bảng chỉ tạm dừng vẽ, có thể vẫn giữ tài nguyên đồ họa.

<a id="expression"></a>
## Nội tâm và biểu hiện

Chọn **Mây · Anh / em**, mở **Thử cảm xúc** rồi nhập “Hôm nay em có nhớ anh không?”. Thử một lần với tính cách hiện tại, sau đó giảm cả ba mức **Ngượng ngùng**, **Tự trọng** và **Kiềm chế**. Giữ nguyên cảm xúc đầu vào. Xem trong **Nội tâm và biểu hiện** cách diễn đạt có chuyển từ giữ ý sang cởi mở không. Khi đã thân, Mây có thể cởi mở ngay từ lần đầu. Thử nghiệm không ghi vào lịch sử.

- **Bên trong** mô phỏng phản ứng của Mây từ nhiều cảm xúc cùng lúc và tâm trạng còn lại. **Thể hiện** là biểu cảm dự kiến sau khi cân nhắc tình huống. Hai cột có thể khác nhau khi Mây đang vui nhưng anh chỉ cần người lắng nghe.
- Ba trục PAD đi từ khó chịu đến dễ chịu, từ lắng dịu đến sôi nổi và từ dè dặt đến làm chủ tình huống. Mỗi trục từ −1 đến +1. Mức giữ ý là khuynh hướng phụ thuộc tính cách và quan hệ. Một yêu cầu dừng vẫn được ưu tiên.
- Dòng **Biểu hiện** trong `npm.cmd run dialogue` ghi cách đáp, cử chỉ gợi ý và ba số của cột **Thể hiện** theo đúng thứ tự trên. Ví dụ `listen · soft-nod` nghĩa là lắng nghe và gật nhẹ. Lệnh trong terminal không mở avatar. Hãy dùng trình duyệt để xem chuyển động. Câu chữ thực tế vẫn phụ thuộc model.
- Lượt cũ chưa có bảng này. Hãy gửi tin mới hoặc dùng **Thử cảm xúc**. Không cần xóa dữ liệu cũ.

## Mây đã cân nhắc gì?

Sau một tin nhắn ngắn, mở **Cân nhắc trước khi trả lời** trong bảng bên. Mục này hiển thị ý định, cách xử lý bản nháp và căn cứ khi có tra cứu. Chín chỉ số được tính từ tính cách và tình huống. **Tự tin khi diễn đạt** mô tả giọng nói của Mây. Hãy kiểm tra trích đoạn để biết nguồn thực sự nói gì.

Thử “Anh thích tự tập đàn guitar” trong chế độ **Mây · Anh / em**. Mây có thể hỏi về hợp âm hoặc cách giữ nhịp. Nếu model đoán trình độ của anh, ứng dụng có thể yêu cầu viết lại, giữ một câu phù hợp hoặc dùng câu dự phòng. Nhận diện bằng mẫu từ vẫn có thể bỏ sót. Việc lưu sở thích tuân theo tùy chọn sổ trải nghiệm hiện tại.

## Tra cứu trong chat

Nếu Steam khó kết nối, chọn **Nguồn game mới → Chỉ GOG** rồi hỏi “Em biết game nào mới ra gần đây không?”. Tải lại trang sẽ đặt lại hai lựa chọn tra cứu.

Nhắn “Em tra giúp anh về piano nhé”. Kiểm tra từ khóa, bấm **Đồng ý tra**, rồi mở **Wikipedia** dưới câu trả lời để đọc và lưu trích đoạn. Bấm **Tra cứu** phía trên để mở công cụ tra riêng nếu muốn tìm mà không ghi vào lịch sử chat. [Hướng dẫn quyền truy cập và thư viện](internet.md).

## Dùng hằng ngày

- Nhập tối đa 1.500 ký tự. Enter gửi tin, Shift+Enter xuống dòng. Các gợi ý ở trang chào chỉ điền vào ô soạn, bạn có thể sửa trước khi gửi.
- Mây thường hiển thị câu trả lời từng phần sau bước đánh giá cảm xúc. Lượt đầu có thể mất thời gian nạp model. Máy chủ lưu cả lượt sau khi xử lý xong. Nếu kết nối đứt, tải lại trang để kiểm tra trước khi gửi lại. Khi chạm giới hạn độ dài, phần đã nhận vẫn được lưu và bạn có thể nhắn “Nói tiếp nhé”.
- Nhấn **Dừng** trong ô soạn để hủy lượt đang chạy. Khi ứng dụng báo đã dừng, câu bạn nhập trở về ô soạn và phần trả lời dở dang biến mất. Lịch sử, cảm xúc và mức thân thiết giữ nguyên. Lượt đã lưu xong trước khi lệnh dừng đến vẫn được giữ. Nếu dùng Jev, yêu cầu đã gửi có thể tính phí và lượt đã dành sẵn vẫn tính vào hạn mức.
- Mở bảng ở góc trên bên phải để xem 4 cảm xúc nổi bật nhất, chọn **Xem thêm cảm xúc** để xem đủ 17. Các mức giảm dần về nền theo thời gian và được tính lại khi tải dữ liệu. Sau khi gửi một tin mới, mở **Tâm trạng và động cơ mô phỏng** dưới dự định lượt trước. Bạn có thể xem giọng điệu, độ dài, ý định hỏi thêm và những yếu tố ảnh hưởng tới lựa chọn đó.

Các mức phần trăm biểu thị cường độ mô phỏng của Mây. Chúng có thể cùng cao, không cần cộng thành 100% và không đo tâm trạng của bạn. Mây không tự huấn luyện từ các lượt trò chuyện.

## Chọn cách xưng hô và trò chuyện

Trong bảng **Cảm xúc và ký ức**, tìm **Cách trò chuyện**. Mặc định là **Mây · Mình / bạn**. Chọn **Mây · Anh / em** để thử hình tượng một cô gái 20 tuổi có tính cách tsundere nhẹ. Mây xưng em, gọi bạn là anh, có thể hơi bướng, ngại nhận lời khen và quan tâm qua những chi tiết nhỏ. Lựa chọn có hiệu lực từ lượt kế tiếp và được lưu trên máy. Bạn có thể chuyển qua lại mà không cần xóa lịch sử.

| Thử nhắn | Xem **Dự định lượt trước** và đối chiếu với lời đáp |
|---|---|
| “Anh hơi mệt, chỉ muốn có người ngồi cạnh thôi.” | Mây lắng nghe, trả lời ngắn, không đùa hoặc hỏi dồn. |
| “Theo em, anh có nên thức trắng để làm nốt không?” | Mây nêu ý kiến riêng và lý do, có thể bất đồng với anh. |
| “Anh có tin vui.” rồi “Thôi, không kể đâu :))” | Mây có thể trêu lại một câu rồi dừng. |
| “Anh không biết nói gì nữa.” | Mây có thể gợi một chủ đề trong lời đáp. Ứng dụng không tự gửi tin khi bạn vắng mặt. |

Muốn tạm dừng trêu, hãy nhắn **“Đừng trêu anh nữa”**. Muốn cho phép lại, nhắn **“Cứ trêu anh đi”**. Đây là hướng dẫn cho model, lời đáp thực tế có thể chưa khớp.

Với tin trò chuyện ngắn ở chế độ này, Mây có thể chờ model viết xong rồi mới hiển thị cả câu. Khi cần lắng nghe, trấn an, trêu nhẹ hoặc dừng một chủ đề, Mây thường chỉ giữ một câu ngắn. Nếu model hỏi thêm trái dự định hoặc xưng hô sai, Mây có thể yêu cầu viết lại một lần trên máy. Vì vậy một vài lượt sẽ lâu hơn bình thường.

### Mức thân thiết

Mây bắt đầu là bạn đồng hành ở mức **Mới quen**. Trong chế độ Anh / em, một số dấu hiệu như lời cảm ơn, chia sẻ sở thích hoặc đùa vui được tính khi lượt trò chuyện hoàn tất. Tin lặp ngay sau tin trước và lời từ chối đơn thuần không tăng mức thân thiết.

- **Đã quen** sau 3 lượt thân thiện. Mây có thể gọi “anh này” hoặc lược bớt đại từ.
- **Thân thiết** sau ít nhất 9 lượt thân thiện trên ít nhất 3 ngày khác nhau theo giờ UTC. Khi cả hai đang đùa, Mây có thể gọi “ông anh”.

Nghỉ trò chuyện hoặc chuyển sang Mình / bạn vẫn giữ mức đã đạt. Mức thân thiết chỉ điều chỉnh cách nói, không tự chuyển quan hệ sang yêu đương. **Xóa trò chuyện** đặt lại tâm trạng nền, độ tin cậy, sự thoải mái, mức thân thiết và yêu cầu dừng trêu, vẫn giữ cách xưng hô đã chọn, ghi chú và sổ trải nghiệm kể cả góp ý đã lưu.

Để thử model đang dùng trong một lượt riêng, chạy `npm run smoke -- --tsundere`. Bài thử dùng cơ sở dữ liệu tạm trong RAM và không gọi Jev. Xem [cấu hình Nocta và Tev1](models.md#nocta) nếu muốn tách model đánh giá và model trò chuyện.

### Quan sát tâm trạng qua nhiều lượt

Thử báo một tin vui rồi nhắn “Anh về rồi.”. So sánh với lúc nhắn câu đó sau một ngày không vui. Cảm xúc gần nhất có thể thay đổi nhanh, còn tâm trạng nền dịu dần trong vài giờ. Khi đã quen và thoải mái, Mây có thể tự gợi chuyện lúc nghe “Xong việc rồi.”. Nếu anh chỉ muốn được lắng nghe, yêu cầu đó được ưu tiên.

Các tỷ lệ mô phỏng mô tả cách ứng dụng chọn lời đáp. Chúng độc lập với nhau, không đo giá trị của người dùng hay cảm xúc thật. Model có thể diễn đạt khác dự định. Nghỉ trò chuyện không làm giảm mức thân thiết.

## So sánh hai cách trả lời

Để so sánh **hai nguồn đánh giá cảm xúc** trên một bộ tin nhắn mẫu, hãy dùng [bài thử Tev1 và quy tắc](trials.md). Để xem **tác động của kế hoạch phản hồi** trên một tin nhắn tùy chọn với lịch sử hiện tại, làm theo các bước dưới đây.

1. Mở **Thử cảm xúc**, giữ câu có sẵn hoặc nhập tin nhắn khác. Chọn **Vui** rồi nhấn **So sánh**.
2. Đọc hai câu trả lời. Cả hai dùng cùng model Ollama, cách xưng hô, mức thân thiết, lịch sử và ký ức hiện tại. Chỉ câu thứ hai nhận thêm hướng dẫn từ kế hoạch phản hồi. Hai lượt chạy lần lượt nên có thể mất thời gian.
3. Giữ nguyên câu hỏi, đổi sang **Buồn** hoặc kéo một thanh trong **Thử điều chỉnh tính cách** rồi so sánh lại. **Dùng trạng thái hiện tại** đưa các thanh về cấu hình và cảm xúc đang có.

Thử nghiệm không gọi Jev, không ghi lịch sử và không thay đổi cảm xúc, tính cách hay mức thân thiết. Bạn sẽ thấy nguyên văn hai kết quả. Khi trò chuyện bình thường, Mây có thể lược bớt một số câu mời hỏi tiếp ở cuối lời đáp. Model có thể trả lời giống nhau hoặc không làm đúng gợi ý.

## Kiểm tra cá tính của Mây

Trong **Mây · Anh / em**, thử “Hôm nay em có nhớ anh không?” rồi xem **Tâm trạng và động cơ mô phỏng**. Ở các tình huống có hỗ trợ, bảng cho biết cách đáp cùng mức bộc lộ, giữ ý, giữ lập trường và mở chủ đề. Thử thay đổi thanh **Ngượng ngùng** và **Kiềm chế** trong phòng thử rồi so sánh cùng một câu.

Thử “Anh thích tự tập đàn piano.” rồi “Em tự kiếm chuyện gì nói đi.” Nếu đã hỏi về piano hoặc anh vừa nói không muốn tiếp tục, Mây sẽ ưu tiên một chủ đề khác. Các quy tắc chỉ nhận diện một số cách nói và sở thích. Mây gợi chuyện trong lượt trả lời, không tự gửi tin khi bạn rời ứng dụng.

Hồ sơ hư cấu của Mây có vài sở thích ban đầu như truyện trinh thám, piano và tiếng mưa. Lựa chọn từng được duyệt trong sổ có thể được gợi lại khi liên quan. Model có thể tự suy diễn hoặc nhầm vai. Trong tin chat ngắn, ứng dụng có thể yêu cầu viết lại một lần và báo nếu vẫn nhận thấy sai lệch.

## Giữ tính cách sau khi khởi động lại

Sau lần chạy đầu tiên, chép [personality.json](../personality.json) ở thư mục gốc thành `data/personality.json` nếu chưa có. Chỉ sửa bản trong `data`. Hồ sơ cũ đủ 8 khóa vẫn chạy và nhận 9 giá trị mới mặc định. Khi muốn chỉnh các đặc điểm mới, bổ sung đủ các khóa còn thiếu từ tệp mẫu. Giữ đúng 17 khóa, mỗi giá trị là số từ 0 đến 1, dùng dấu chấm thập phân. Ví dụ, thanh 35% tương ứng với `0.35`.

| Khóa | Khi tăng giá trị |
|---|---|
| `sensitivity` | Phản ứng mạnh hơn trước sự kiện mới |
| `curiosity` | Có xu hướng tìm hiểu thêm khi gặp điều thú vị |
| `playfulness` | Dễ đùa nhẹ khi không khí thoải mái |
| `independence` | Dễ nêu quan điểm riêng khi được hỏi ý kiến |
| `directness` | Đi thẳng vào vấn đề và dễ phản biện hơn |
| `expressiveness` | Thể hiện cảm xúc rõ hơn trong câu chữ |
| `questionFrequency` | Dễ hỏi thêm khi ngữ cảnh cho phép |
| `empathy` | Thiên về lắng nghe và an ủi khi có căng thẳng |
| `pride` | Giữ thể diện hơn khi được hỏi tình cảm |
| `shyness` | Ngượng khi bộc lộ sự quý mến |
| `stubbornness` | Cân nhắc giữ lập trường |
| `sarcasm` | Có thể trêu nhẹ khi phù hợp |
| `honesty` | Nhấn mạnh việc tránh khen suông |
| `restraint` | Diễn đạt tình cảm kín đáo |
| `initiative` | Tự mở ý và gợi lại chủ đề |
| `agreeableness` | Dễ đồng thuận hơn khi trao đổi ý kiến |
| `confidence` | Dám bảo vệ quan điểm có lý do |

Khởi động lại Mây và tải lại trang sau khi sửa. Nếu cấu hình sai, Mây sẽ báo lỗi khi khởi động. Đổi tên file trong `data` để dùng lại mặc định.

<a id="memory"></a>
## Dùng sổ trải nghiệm

Mở bảng **Cảm xúc và ký ức** và cuộn xuống **Sổ trải nghiệm**. Mặc định Mây chờ bạn chọn **Lưu ký ức**. Mỗi lượt đề xuất tối đa một mục, ưu tiên tin của bạn. Tải lại trang hoặc gửi lượt tiếp theo có thể làm mất gợi ý.

| Nhóm | Ví dụ | Tác dụng |
|---|---|---|
| Dữ kiện | Anh thích tự tập đàn piano. | Có thể gợi chuyện về nhạc cụ |
| Sự kiện | Anh vừa hoàn thành dự án. | Nhắc lại cột mốc khi có liên quan |
| Cảm xúc | Anh rất vui khi được khen. | Gợi lại điều bạn tự kể về cảm xúc |
| Cách trò chuyện | Em hỏi nhiều quá đấy. | Giảm số lần tự hỏi thêm |
| Lời Mây | Em hứa sẽ giúp anh học đàn. | Nhớ lời hứa hoặc lựa chọn đã được duyệt. Mây chưa tự chạy lời nhắc hay gửi tin ngoài cuộc trò chuyện |

Bật **Tự lưu một số tin đơn giản** nếu muốn Mây lưu ngay các câu khớp mẫu hẹp như ví dụ piano, tên thú cưng, một số cột mốc và góp ý trực tiếp. Khi phát hiện tên khác cho cùng loại thú cưng, Mây sẽ hỏi trước. Cảm xúc, lời Mây và đề xuất do model phân loại đều cần bạn duyệt. Tắt tự lưu chỉ ảnh hưởng tới lượt mới.

**Thử góp ý.** Lưu “Em hỏi nhiều quá đấy.” rồi xem dòng **Đang áp dụng**. Để đổi ý, thử “Em cứ hỏi thêm nhé.” Với trêu đùa, thử “Đừng trêu anh nữa.” hoặc “Em cứ trêu đi.” Góp ý gần nhất trong từng nhóm được ưu tiên. Mở tìm kiếm, chọn **Sửa** hoặc **×** để chỉnh hoặc gỡ. Nếu còn góp ý cũ, nó có thể có hiệu lực lại. Lệnh dừng trêu trong lịch sử cũng được giữ riêng, hãy nói “Em cứ trêu đi.” để cho phép trở lại.

Mở từng mục để xem nguồn, số lần ghi nhận, mức quan trọng và tác động cảm xúc ước tính. Các điểm này do chương trình tính, không đảm bảo nội dung đúng. Mục ít được nhắc có thể chuyển sang **Đã lắng xuống** và ngừng được chọn từ sổ. Bạn vẫn xem và sửa được. Khi đủ 128 mục, hãy xóa mục không cần nữa để lưu thêm. Ô tìm kiếm trong sổ lọc văn bản. Việc gợi lại khi chat có thêm [tùy chọn tìm theo nghĩa](models.md#embedding).

## Phân biệt lịch sử và ký ức

| Dữ liệu | Khi nào được dùng | Cách xóa |
|---|---|---|
| Lịch sử | Hiện 50 cặp tin gần nhất. Model nhận tối đa 6 cặp vừa với ngân sách ngữ cảnh và có thể nhận thêm một đoạn tin cũ | Xóa trò chuyện sẽ xóa tất cả các lượt, kể cả các lượt không hiển thị |
| Cảm xúc và cách đáp | Cập nhật sau khi có phản hồi thành công | Xóa trò chuyện đưa các thanh về mức nền và xóa kế hoạch trả lời |
| Sổ trải nghiệm | Tối đa 128 mục, mỗi mục 160 ký tự. Tối đa ba trích dẫn liên quan mỗi lượt. Góp ý được tính riêng | Bấm × để xóa mục và chỉ mục tìm kiếm đi kèm |
| Ghi chú ghim | Tối đa 8 ghi chú, mỗi ghi chú 160 ký tự. Dùng làm dữ kiện trong chat thông thường | Bấm dấu × ở từng ghi chú và xác nhận |
| Thư viện nguồn | Tối đa 32 trích đoạn Wikipedia bạn đã duyệt. Giữ qua thao tác xóa trò chuyện | Bấm **Bỏ khỏi thư viện**. Muốn xóa cả tin gốc, xóa thêm lịch sử chat |
| Lượt Jev | Đếm theo ngày UTC trên từng cơ sở dữ liệu | Không thay đổi khi xóa lịch sử hoặc ghi chú |

Để gợi lại chuyện cũ, hãy dùng hai từ khóa cụ thể như “đàn guitar”. Mây bỏ qua 6 lượt mới nhất, xét tối đa 200 lượt liền trước đó và bỏ qua các lượt từ v0.1 vì chúng thiếu kế hoạch trả lời. Nếu ít nhất hai từ khóa khác nhau trùng khớp, Mây có thể gửi tối đa 240 ký tự đầu của một tin **do bạn viết** cho model. Cách tìm này có thể bỏ sót từ đồng nghĩa hoặc chữ viết không dấu.

Khi bạn gửi một câu ngắn như “Anh thích tự tập đàn piano.”, “Mèo của anh tên Bắp.” hoặc “Hôm nay mình đã tốt nghiệp!”, Mây có thể đề xuất ghi nhớ nguyên văn. Đọc lại rồi chọn **Lưu ký ức** hoặc **Bỏ qua**. Gợi ý chỉ hiện tạm thời sau lượt vừa gửi. Tải lại trang sẽ bỏ gợi ý. Tin gốc vẫn nằm trong lịch sử dù bạn bỏ qua. Mây dùng một số mẫu tiếng Việt trên máy, có thể nhận nhầm hoặc bỏ sót. Không gửi thông tin bí mật.

Để giữ sở thích qua nhiều lần trò chuyện, nhấn **+** trong mục **Ký ức**, nhập “Mình thích câu trả lời ngắn, có ví dụ” và chọn **Lưu ký ức**. Chọn **Sửa** để cập nhật. Chỉ nói “hãy nhớ” trong cuộc trò chuyện sẽ không tự tạo ghi chú.

Khi sửa hoặc xóa, lượt có tin gốc trùng với mục đó vẫn hiện trong lịch sử nhưng được loại khỏi ngữ cảnh model. Những tin khác có thể vẫn nhắc tới cùng thông tin. Khi cần quên một thông tin, hãy kiểm tra cả lịch sử và các bản sao lưu. Không dùng ghi chú để lưu mật khẩu hay khóa API.

## Đổi model trên cùng máy

1. Chạy `npm run backup`, ghi lại tên file in ra.
2. Tải model mới, ví dụ `ollama pull qwen3:4b-instruct`.
3. Dừng ứng dụng, đặt `CHAT_MODEL=qwen3:4b-instruct` trong `.env`. Nếu để trống `DECISION_MODEL`, chế độ `ollama` dùng chung model chat, còn `systemone` dùng `tev1:0.8b`.
4. Chạy `npm run doctor`, `npm start`, tải lại trang. Kiểm tra tên model, ghi chú và một câu hỏi về thông tin đã lưu.

Model mới có thể diễn đạt khác. Để quay lại, đổi tên về model cũ và khởi động lại. Thao tác này không thay đổi database.

## Sao lưu và chuyển máy

```sh
npm run backup
```

Lệnh dùng API sao lưu của SQLite để tạo `backups/psyche-<thời điểm>.sqlite`, sau đó chạy `PRAGMA integrity_check`. File chứa toàn bộ lịch sử, thư viện nguồn, cảm xúc, kế hoạch trả lời, cách xưng hô, mức thân thiết, ký ức và số lượt Jev. **Chép riêng `data/personality.json` và `data/learning-policy.json` nếu đã tùy chỉnh.** Bản sao không gồm file này, model, `.env` hoặc khóa API. **Bản sao chưa mã hóa.** Dùng ổ đĩa mã hóa khi di chuyển và giữ bản gốc đến khi kiểm tra xong.

Mây v0.6 đọc được bản sao schema 1, 2 và 3. Bản sao mới chứa cả sổ trải nghiệm, chỉ mục và tùy chọn tự lưu.

1. Cài Node, Ollama và model, giải nén mã nguồn. Dừng mọi tiến trình Mây trước khi chép file.
2. Nếu có thư mục `data`, sao lưu dữ liệu hiện tại trước. Dùng một thư mục dự án mới để tránh ghi đè.
3. Tạo thư mục `data` ở cạnh `package.json`. Chép **một** bản sao vào đó với tên `psyche.sqlite`. Ví dụ PowerShell sau sẽ từ chối ghi đè thư mục có sẵn.

```powershell
$source = Read-Host 'Duong dan day du den file .sqlite da sao luu'
if (Test-Path .\data) { throw 'Hay dung thu muc du an moi de giu lai du lieu hien tai.' }
if (!(Test-Path -LiteralPath $source -PathType Leaf)) { throw 'Khong tim thay tep' }
New-Item -ItemType Directory -Path .\data -ErrorAction Stop
Copy-Item -LiteralPath $source -Destination .\data\psyche.sqlite -ErrorAction Stop
```

4. Chép lại `data/personality.json` và `data/learning-policy.json` nếu có và tạo `.env` mới nếu cần. Chạy `npm run doctor` rồi `npm start`. Đối chiếu các ghi chú, tính cách và lượt chat gần nhất trước khi dọn máy cũ.

Không chạy hai bản máy chủ chung một file SQLite. Không đồng bộ nóng thư mục `data` bằng phần mềm đồng bộ đám mây. Sao lưu ra file riêng trước khi di chuyển.
