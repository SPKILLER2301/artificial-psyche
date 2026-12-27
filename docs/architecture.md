# Kiến trúc Mây 0.14

Mây phục vụ một người và một cuộc trò chuyện trên máy cá nhân. Node 24 chạy TypeScript, phục vụ giao diện HTML/CSS/JavaScript và lưu dữ liệu bằng SQLite. Ollama tạo câu trả lời. Đổi model hội thoại vẫn giữ nguyên dữ liệu trên đĩa.

```mermaid
flowchart TD
  UI[Trình duyệt] --> API[Node HTTP]
  API --> Check[Kiểm tra model trên máy]
  Check --> D[Đánh giá tin mới bằng Ollama, System One, quy tắc hoặc Jev]
  D --> E[Cập nhật 17 mức cảm xúc]
  SQL[(SQLite)] -->|Trạng thái trước| E
  P[Tính cách] --> E
  P --> Plan[Chọn cách đáp]
  SQL -->|Cách xưng hô và mức thân thiết| Plan
  E --> Mood[Tâm trạng nền và động cơ]
  SQL -->|Tâm trạng trước và sự thoải mái| Mood
  Mood --> Plan
  D --> Intent[Nhận diện ý định, nhận định và lời đùa]
  Intent --> Plan
  Plan --> X[Nội tâm và biểu hiện]
  X -->|Chỉ dẫn bằng lời| Chat[Ollama hội thoại]
  X -->|Kèm kế hoạch khi hoàn tất| SQL
  SQL -->|Ghi chú và lịch sử liên quan| Chat
  Chat --> Review[Kiểm tra bản nháp theo tình huống]
  Plan -->|Hai trường hợp có tài liệu trên máy| Answer[Lời đáp cuối]
  Review --> Answer
  Answer --> UI
  UI -->|Hoạt động và biểu hiện| Avatar[VISI cục bộ]
  Answer --> SQL
```

## Một lượt trò chuyện

1. **Đánh giá sự kiện.** `src/decision.ts` đánh giá tin hiện tại. Các nguồn cục bộ có thể dùng thêm tin ngay trước đó của người dùng làm ngữ cảnh. Khi người dùng nói “Mình buồn”, Mây có thể phản ứng bằng sự lo lắng. `Appraisal` gồm phản ứng nổi bật của Mây (`emotion`), cường độ nguyên từ 0 đến 4 (`intensity`) và dấu hiệu mơ hồ (`uncertain`). Đây là mô phỏng, không dùng để chẩn đoán người dùng.
2. **Cập nhật trạng thái.** `src/emotion.ts` tính mức cảm xúc còn lại sau khoảng nghỉ, rồi thêm tác động của sự kiện. Nhiều cảm xúc có thể cùng tồn tại.
3. **Chọn cách đáp.** `planResponse` kết hợp trạng thái, tính cách, tin mới và việc Mây vừa hỏi ở lượt trước. Kế hoạch gồm cảm xúc chính, sắc thái phụ nếu phù hợp, tâm trạng, cách đáp và quyết định hỏi thêm. `stylePlan` trong `src/voice.ts` điều chỉnh kế hoạch cho chế độ Anh / em. Yêu cầu chỉ lắng nghe được ưu tiên.
4. **Chọn biểu hiện.** `src/expression.ts` phối 17 cảm xúc theo bình phương cường độ, thêm tâm trạng nền và mức tự tin. `plan.expression.inner` chứa ba tọa độ PAD mô phỏng. Cách đáp, tình huống và mức giữ ý quyết định `strategy` và `outward`. Khi có lời nhờ viết hoặc tra cứu, Mây chuyển sang tập trung. Cách nói kín đáo, đùa nhẹ hoặc thẳng thắn được chuyển thành chỉ dẫn ngắn. Các hệ số là lựa chọn thiết kế, chưa được hiệu chuẩn bằng dữ liệu người dùng.
5. **Viết và lưu.** `src/chat.ts` gửi cho model hướng dẫn định tính về cách biểu lộ, chẳng hạn “kín đáo, ít lời”. Các mức phần trăm trên giao diện không được đưa vào hướng dẫn. Sau khi Ollama trả lời xong, một lần ghi lưu cả hai tin, trạng thái và kế hoạch. Nếu luồng bị ngắt giữa chừng, phần chữ đã hiện có thể chưa được lưu. Khi Ollama kết thúc vì chạm giới hạn độ dài, Mây lưu phần đã trả lời và báo cho người dùng.

Trường `expression` trong JSON của kế hoạch là tùy chọn để đọc được các lượt trước v0.11. Bộ hiển thị chỉ cần `outward.pad` gồm `pleasure`, `arousal`, `dominance` từ −1 đến 1 và `outward.gesture` gồm `none`, `soft-nod`, `glance` hoặc `tilt`. Không cần chuyển nội dung chat, ghi chú hay tín hiệu riêng tư cho bộ hiển thị. Tính biểu hiện diễn ra trên máy, không gọi thêm model. Kiểm tra câu chữ vẫn có thể yêu cầu viết lại một lần.

`public/app.js` thông báo hoạt động gõ tin, chờ phản hồi, tra cứu, nhận chữ và kết thúc lượt cho `public/avatar.js`. Chỉ lượt thành công mới chuyển biểu hiện cuối cùng và phát cử chỉ. Tải lại khôi phục biểu cảm mà không diễn lại động tác. Hai lựa chọn `avatar-mode` và `avatar-shape` nằm trong localStorage, không thuộc bản sao SQLite.

Bộ điều khiển tải động `public/visi.js` khi vùng hiển thị xuất hiện. Đây là phần lõi WebGL của [visi-react 0.2.0](https://github.com/joshkim456/visi) theo giấy phép MIT, đóng gói sẵn với thông báo bản quyền. Tham số đồng hồ giới hạn tốc độ vẽ riêng cho VISI và dừng khi tab hoặc vùng hiển thị bị ẩn. Trình duyệt vẫn dùng chính sách tài nguyên cùng nguồn, không cần CDN, máy chủ avatar hoặc thêm model AI.

Nếu dự định là dừng, chat thông thường lọc một số lời mời hỏi thêm ở cuối câu trả lời như “Anh có muốn kể thêm không?”. Bộ lọc chỉ xét phần sau một câu đã hoàn thành và bỏ qua một số yêu cầu viết, dịch hoặc trích dẫn. Đây là quy tắc theo cụm từ, có thể bỏ sót hoặc nhận nhầm.

Trong chế độ Anh / em, với các lượt chưa có `plan.character`, Mây đặt chỉ dẫn cho lượt hiện tại cạnh tin nhắn mới nhất khi gửi cho model chat. Mây mô tả mục đích, giọng và giới hạn của lời đáp, không kèm lời thoại mẫu để chép lại. Chỉ dẫn không thay đổi nội dung tin gốc lưu trong lịch sử.

Với tin trò chuyện thường ngày dài tối đa 200 ký tự ở chế độ này, Mây kiểm tra bản nháp trước khi hiển thị. Khi kế hoạch là lắng nghe, trấn an, trêu nhẹ hoặc tôn trọng ý muốn, bộ lọc thường giữ câu đầu kèm thán từ mở đầu nếu có. Câu đùa hai nghĩa và hài đen có thể dài hai câu. Với các lời đáp ngắn khác không cần hỏi thêm, Mây giữ tối đa hai câu chính, trừ khi kế hoạch là trả lời trực tiếp. Nếu phát hiện một số lỗi như hỏi tiếp trái dự định, nhầm vai khi trêu, tả động tác hoặc liệt kê máy móc, ứng dụng có thể yêu cầu model chat viết lại tối đa một lần. Khi trêu sau lời từ chối, lần viết lại bỏ các cặp tin gần đây để hạn chế nhầm vai. Nếu vẫn phát hiện lời nài kể tiếp, ứng dụng báo lỗi và bỏ lượt. Bộ lọc dựa vào cụm từ nên có thể nhận nhầm. Bước này không gọi lại nguồn đánh giá. Các bản nháp bị loại không hiện trên giao diện và không lưu vào SQLite. Chế độ **Thử cảm xúc** giữ nguyên văn hai kết quả.

### Quyết định hội thoại

Với `DECISION_PROVIDER=systemone`, `src/decision.ts` gửi sáu câu hỏi trong một lần gọi Ollama. Ngoài ba câu về cảm xúc, `src/dialogue.ts` đọc hai lựa chọn `intent`, `claim` và điểm `playful` trong [0, 1]. Từ 0,65 trở lên là dấu hiệu có thể đang đùa. Nếu một trong ba trường mới thiếu hoặc sai, ứng dụng giữ kết quả cảm xúc hợp lệ và tự nhận diện ngữ cảnh bằng quy tắc. Jev vẫn nhận ba câu hỏi cảm xúc và duy nhất tin hiện tại.

`plan.dialogue.reading` giữ dự đoán đã kiểm tra định dạng. `plan.dialogue.stance` thể hiện cách xử lý. Mây có thể trò chuyện thông thường, đưa lý do riêng, tỏ ý cần kiểm chứng hoặc dùng dữ kiện có sẵn. Chỉ dẫn dừng và quyền riêng tư vẫn do ứng dụng quản lý. Model không thể tự cho phép truy cập mạng, lưu ký ức hay bật tán tỉnh.

Hai nhóm nhận định hẹp dùng bản tóm lược trên máy từ [NOAA về hình dạng Trái Đất](https://oceanservice.noaa.gov/facts/earth-round.html) và [CDC về thời gian ngủ của người trưởng thành](https://www.cdc.gov/sleep/about/index.html). Máy chủ trả lời trực tiếp sau bước đánh giá, không gọi model chat để diễn giải hay tự tải trang. Liên kết mở khi người dùng bấm. Phạm vi nhận diện còn giới hạn, chẳng hạn chỉ xét một số phát biểu về ngủ 1–5 tiếng. Những nhận định khác có thể vẫn sai. `src/reply-review.ts` phát hiện một số lỗi đồng tình thiếu căn cứ, nhầm lời đùa, gợi chuyện trống và gán lời cho người dùng. Với lỗi phát hiện được, Mây có thể yêu cầu viết lại một lần rồi dùng câu dự phòng có thông báo.

### Cân nhắc theo ngữ cảnh

Sau bước chọn cách thể hiện, `src/cognition.ts` tạo `plan.cognition` cho hội thoại. Chín tín hiệu tính từ 17 đặc điểm, độ thân thiết, động cơ và tin hiện tại có thể điều chỉnh hướng dẫn, cách gợi tra cứu và việc kiểm tra câu trả lời. Tán tỉnh và ghen đùa phụ thuộc vào lựa chọn trong tab. Yêu cầu soạn văn bản bỏ qua bước này. Kế hoạch cũ vẫn đọc được khi thiếu trường mới.

`signals.confidence` phản ánh phong cách. `confidence` mô tả căn cứ đang có. `review` ghi cách xử lý bản nháp cuối cùng. Các bước này chạy bằng TypeScript, dùng lại model chat khi cần viết lại và không tải thêm model.

### Bốn nguồn đánh giá

| `DECISION_PROVIDER` | Cách đánh giá |
|---|---|
| `ollama` | Mặc định dùng [Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs). Nếu để trống `DECISION_MODEL`, hai bước chạy lần lượt trên cùng model. |
| `systemone` | Gọi [System One của Ollama](https://docs.ollama.com/capabilities/decision) tại `/v1/systemone` trên máy với ba câu hỏi cảm xúc và ba câu hỏi về ngữ cảnh. Model mặc định là `tev1:0.8b`. Không dùng khóa Jev. |
| `rules` | So khớp cụm từ tiếng Việt và tiếng Anh, có xử lý một số câu phủ định. Có thể xét tin vui ở lượt trước khi người dùng đùa rằng họ không kể nữa. Dễ sai với lời mỉa mai. Bước viết câu trả lời vẫn cần Ollama. |
| `jev` | [TypeSafe System One](https://docs.typesafe.ai/introduction/quickstart) nhận tin hiện tại và ba câu hỏi cố định. Choice chọn phản ứng, Score làm tròn thành cường độ, Noul từ 0,5 đánh dấu mơ hồ. |

Nếu đánh giá lỗi, quá hạn, sai định dạng hoặc hết lượt Jev, ứng dụng chuyển sang quy tắc cục bộ cho lượt đó và hiện thông báo. Jev chỉ được gọi khi bật rõ ràng. Hạn mức mặc định là 20 lần mỗi ngày UTC. Ứng dụng ghi nhận lượt trước khi gửi, kể cả lần gọi thất bại, và không tự thử lại.

## Cảm xúc và tính cách

`personality.json` đặt 17 đặc điểm trong khoảng 0–1. Khi khởi động, `src/personality.ts` ưu tiên `data/personality.json` nếu có và kiểm tra bộ 17 khóa hoặc bổ sung mặc định cho hồ sơ cũ đủ tám khóa. Độ nhạy ảnh hưởng trực tiếp tới phản ứng. Các đặc điểm còn lại điều chỉnh cách diễn đạt, hỏi thêm, khám phá, hỗ trợ, đùa và phản biện. Trò chuyện không tự thay đổi các tham số này hay huấn luyện lại model.

Mỗi chiều cảm xúc có mức nền b và thời gian bán rã h từ 5 đến 90 phút. Với mức đã lưu x, sau t phút ứng dụng tính lại khi đọc trạng thái, không cần chạy tác vụ nền.

```text
mức sau khi nghỉ = b + (x − b) × 2^(−t/h)
tác động = (0,42 + 0,5 × độ nhạy) × (cường độ / 4) × hệ số rõ nghĩa
mức mới của chiều được chọn = mức sau khi nghỉ + (1 − mức sau khi nghỉ) × tác động
```

Hệ số rõ nghĩa là 0,5 khi mơ hồ và 1 khi rõ nghĩa. Với độ nhạy mặc định 0,76, niềm vui ở nền 0,08 nhận điểm 3 rõ nghĩa sẽ tăng lên 0,632. Sau 45 phút nghỉ, mức này còn 0,356. Các chiều khác được nhân với `1 − 0,24 × tác động`. Khi phản ứng mới là bình yên, hệ số 0,24 tăng lên 0,55.

## Từ cảm xúc tới hành vi

Sau khi có kế hoạch ban đầu, `decide` trong `src/psyche.ts` tính `plan.psyche` cho cả hai cách xưng hô. Các bản ghi cũ không có trường này vẫn đọc được.

- `mood` lưu sắc thái âm/dương và năng lượng. Sau mỗi ba giờ nghỉ, khoảng cách tới mức trung tính giảm một nửa. Mỗi lượt làm dịu tâm trạng cũ một chút rồi thêm tác động của sự kiện mới. Chỉ tính sự kiện một lần để chuỗi tin trung tính không khuếch đại cùng một niềm vui.
- `relationship` lấy mức quen từ `rapport`. Một số cụm từ như “anh tin em” hoặc “em nhớ sai” thay đổi mức tin cậy mô phỏng. Sự thoải mái tăng dần sau tương tác thân thiện và giảm khi có yêu cầu ngừng trêu. Câu lặp liền nhau và yêu cầu soạn văn bản không tăng hai mức này.
- `motivation` gồm sáu mức độc lập về quan tâm, khám phá, trêu, nêu chính kiến, gợi chuyện và giữ khoảng lặng. Với lời nhắn mở, các mức này có thể đổi hành động. Ví dụ, khi đã quen và thấy thoải mái, Mây có thể chuyển từ đáp ngắn sang gợi chuyện khi anh báo đã xong việc.
- `behavior` ghi cách đáp, giọng, độ dài và việc có thể hỏi thêm. Mây chuyển quyết định thành chỉ dẫn bằng lời. Khi người dùng muốn dừng hoặc chỉ cần lắng nghe, Mây ưu tiên ý đó. Kế hoạch là dự định, model vẫn có thể diễn đạt sai.

Bảng bên hiển thị kế hoạch tại thời điểm lưu lượt gần nhất. Tâm trạng được tính tiếp khi có tin mới. Lượt thử nghiệm chỉ tính tạm. Các thay đổi được lưu trong cùng bản ghi SQLite với cặp tin đã hoàn thành.

## Cá tính và chủ đề trong chế độ Anh / em

`src/character.ts` bổ sung `plan.character` cho một số tình huống sau bước chọn hành vi. Mức giữ ý phụ thuộc vào ngượng ngùng, kiềm chế, tự trọng và mức quen. Mức bộc lộ phụ thuộc vào mức quen, độ tin cậy và độ biểu cảm. Hệ thống chọn chỉ dẫn theo tương quan hai mức. Các chỉ số mô phỏng không phải suy nghĩ thật của model.

Khi gợi chuyện, ứng dụng tìm trong tối đa 50 cặp tin dùng được, ghi chú ghim và dữ kiện chưa lắng xuống. Chỉ nhận một số chủ đề quen thuộc. Lời từ chối cắt việc tìm ngược về trước, yêu cầu đổi chủ đề ưu tiên ý mới. Mây gửi chủ đề đã chọn dưới dạng hướng dẫn, bỏ phần lịch sử và ký ức thô trong lượt mở chủ đề để tránh vô tình nhắc lại chuyện cũ. Cả hai lượt thử dùng cùng giới hạn đó. Phạm vi này không thay đổi bản gốc trong SQLite.

Trong lượt có `plan.character`, hướng dẫn nằm trong tin hệ thống. Một số câu ngắn không dấu được chuẩn hóa trong bản gửi cho model. Kiểm tra đầu ra gồm nhầm vai, khen năng lực thiếu căn cứ, kể kỷ niệm giả và gây áp lực khi người dùng so sánh các AI. Kiểm tra bằng mẫu câu có thể bỏ sót. Khi yêu cầu viết lại do lỗi trong câu hỏi cảm xúc, Mây có thể bỏ ngữ cảnh cũ để giảm lặp lỗi đảo vai.

## Cách trò chuyện và mức thân thiết

`preferences` lưu lựa chọn `classic` (mình / bạn, mặc định) hoặc `tsundere` (anh / em). Trong chế độ Anh / em, `identity` dùng mức thân thiết từ lượt đã lưu gần nhất để hướng dẫn cách xưng hô. `stylePlan` có thể chọn trấn an, trêu nhẹ hoặc gợi chuyện tùy tin nhắn và phản ứng gần nhất. Gợi chuyện chỉ diễn ra trong lời đáp.

`nextRapport` tính trạng thái dự kiến từ dấu hiệu thân thiện trong tin nhắn, bỏ qua tin lặp liên tiếp, một số câu từ chối và yêu cầu soạn văn bản. `plan.rapport` lưu số lượt thân thiện, số ngày UTC có các lượt đó, ngày gần nhất và cờ tạm dừng trêu. Chỉ khi ghi được cả lượt thì trạng thái mới có hiệu lực. Chuyển về `classic` giữ nguyên các giá trị này.

`familiarity` trả về `new` lúc bắt đầu, `familiar` từ 3 lượt và `close` từ 9 lượt trên ít nhất 3 ngày UTC khác nhau. Mức thân thiết không giảm theo thời gian. Đây là quy tắc điều chỉnh giọng điệu, có thể hiểu sai sắc thái hoặc bỏ sót cách diễn đạt.

## Trí nhớ và quyền riêng tư

- `src/store.ts` lưu `data/psyche.sqlite`. Lược đồ 3 giữ các bảng cũ, bổ sung cờ `turns.excluded` cùng các bảng `experiences`, `vectors` và `learning`. Các chiều còn thiếu trong trạng thái năm chiều cũ nhận giá trị nền.
- Giao diện lấy tối đa 50 lượt gần nhất. Model nhận tối đa sáu cặp tin gần nhất theo ngân sách ký tự ước tính, cùng tối đa tám ghi chú do người dùng lưu. Token thực tế tùy model.
- Sau khi bỏ qua sáu lượt mới nhất, Mây tìm trong tối đa 200 lượt cũ có thể xét. Với mỗi lượt có kế hoạch, Mây xét 240 ký tự đầu của tin người dùng. Cần ít nhất hai từ có nghĩa trùng nhau. Điểm bằng số từ khác nhau trùng khớp cộng nửa cường độ cảm xúc chính lúc đó. Mây chỉ đưa vào ngữ cảnh tối đa một tin cũ và không dùng câu trả lời trước làm dữ kiện ở bước này.
- `src/learning.ts` và `src/memory.ts` nhận diện các câu đơn ngắn. `MEMORY_EXTRACTOR=chat` cho phép phân loại thêm một số câu ngôi thứ nhất qua Ollama. Chỉ nhận nhãn hợp lệ, giữ nguyên văn nguồn và yêu cầu duyệt. Gợi ý chờ duyệt chỉ ở RAM. Máy chủ kiểm tra mã một lần của gợi ý hiện tại.
- Tự lưu mặc định tắt. Nếu bật, chỉ mẫu đơn giản cho phép lưu tự động. SQLite ghi ký ức tự động cùng giao dịch với lượt chat. Một câu đủ điều kiện lặp lại sẽ tăng số lần đã ghi nhận và cập nhật thời điểm. Gợi lại khi trả lời không tăng bộ đếm.
- Điểm còn lại bằng `(0.6 × mức quan trọng + 0.2 × cường độ + 0.2 × độ tin cậy) × 2^(-số ngày / thời gian bán rã)`. Thời gian bán rã tăng theo tầm quan trọng, cường độ và số lần ghi nhận. Dưới 0,15, mục tạm dừng tham gia truy hồi và điều chỉnh hành vi. Dữ liệu gốc vẫn có thể xem và xóa.
- Khi chat, `preferences` lấy góp ý còn hiệu lực mới nhất về tần suất hỏi và mức trêu đùa. `adapt` điều chỉnh bản sao của tính cách. Cấu hình gốc và trọng số model giữ nguyên. Màn hình thử dùng các thanh kéo của người thử.
- `src/retrieval.ts` chọn tối đa ba mục theo từ khóa, một số quan hệ chủ đề, điểm còn lại và độ tương đồng cosine nếu bật embedding. Lời Mây được gắn nguồn riêng. Góp ý được áp dụng trong kế hoạch thay vì chèn lại dưới dạng trích dẫn.
- Mỗi lượt lập chỉ mục tối đa 12 mục còn thiếu bằng `/api/embed`. Khóa bộ nhớ đệm gồm máy chủ, tên model và thời điểm sửa do Ollama trả về. Sửa hoặc xóa mục sẽ xóa vector cũ. Khi embedding lỗi, vẫn tìm được theo từ khóa. Chế độ thử không ghi chỉ mục.
- Xóa lịch sử đặt lại cảm xúc, tâm trạng, kế hoạch, mức thân thiết và cờ tạm dừng trêu. Cách xưng hô, ghi chú, sổ trải nghiệm, tùy chọn tự lưu và bộ đếm Jev vẫn còn. Xóa một ghi chú không xóa những chỗ từng đề cập tới nội dung đó trong lịch sử. Bản sao SQLite trong `backups/` không mã hóa, cần giữ riêng tư. Tệp tính cách tùy chỉnh cần sao lưu riêng.
- Máy chủ chỉ lắng nghe trên `127.0.0.1`, kiểm tra Host, Origin và kiểu JSON. Mây kiểm tra model qua `/api/show`, từ chối cờ model từ xa và tên chứa `cloud`. Chỉ nên dùng máy chủ Ollama cục bộ đáng tin cậy. Ứng dụng không cách ly dữ liệu khỏi các chương trình khác chạy dưới cùng tài khoản.

## So sánh cách đáp

`/api/compare` nhận một trạng thái cảm xúc và bộ tính cách thử nghiệm. Hai lượt sinh chạy lần lượt với cùng model, cách xưng hô, mức thân thiết, ngữ cảnh gần đây và seed 2301. Lượt đầu dùng chỉ dẫn chung, lượt sau thêm hướng dẫn từ kế hoạch. Phép thử bỏ qua bước đánh giá sự kiện, không gọi Jev, không ghi lịch sử và không cập nhật mức thân thiết. Cùng seed vẫn có thể cho kết quả khác tùy môi trường chạy.

## Thử hai nguồn đánh giá trên máy

`npm run compare` dùng `src/trials.ts` và `src/report.ts`. Mỗi tình huống có một cơ sở SQLite trong RAM. Hai bên dùng chung bối cảnh, thời điểm tính cảm xúc và seed. Cả hai gọi `composeReply` như khi chat, kể cả bước kiểm tra và sửa cách diễn đạt. Bài thử so sánh nguyên văn tập tin nhắn đầu tiên gửi cho model chat, gồm cả hướng dẫn. Báo cáo chỉ ghi nhận chúng giống hay khác nhau. Xem [cách đọc kết quả](trials.md).

## HTTP cho giao diện

| Phương thức | Đường dẫn | Dữ liệu |
|---|---|---|
| GET | `/api/health` | Kiểm tra model chat bằng `/api/show` cục bộ. Trả về `ok` và `message`. |
| GET | `/api/state` | Model, nguồn đánh giá, lịch sử, ghi chú, cảm xúc, tính cách, `voice`, `familiarity`, kế hoạch gần nhất và thông báo |
| POST | `/api/voice` | `voice` nhận `classic` hoặc `tsundere`. Trả về trạng thái sau khi đổi |
| POST | `/api/chat` | `text` từ 1–1.500 ký tự, `provider` lấy từ trạng thái, tùy chọn `stream` và `turnId` riêng cho từng lượt |
| POST | `/api/wiki` | Tra riêng một từ khóa đã xác nhận, không lưu lượt |
| POST | `/api/bookmark` | Lưu nguồn theo `url` và `accessed` có thật trong lịch sử, hoặc xóa bằng `remove: true` |
| POST | `/api/flirt` | Bật bằng `enabled: true`, `adult: true` ở giọng Anh / em. Mã xác nhận chỉ giữ trong RAM |
| POST | `/api/cancel` | `turnId` trùng lượt đang chạy, trả 409 nếu đã kết thúc hoặc mã sai |
| POST | `/api/compare` | `text`, đủ 17 giá trị `emotions` và 17 giá trị `personality` trong khoảng 0–1. Trả về `baseline`, `variant` và `plan` |
| POST | `/api/remember` | `text` từ 1–160 ký tự |
| POST | `/api/automatic` | `enabled` kiểu boolean, bật hoặc tắt tự lưu |
| POST | `/api/learn` | `token` của gợi ý vừa nhận qua `/api/chat` |
| POST | `/api/edit` | `id`, `text` và `library: true` cho sổ hoặc `false` cho ghi chú ghim |
| POST | `/api/forget` | `id` và `library` như khi sửa |
| POST | `/api/dataset` | `action` nhận `list`, `save`, `approve`, `delete` hoặc `export`. Xuất với `format` là `sft` hoặc `dpo`. |
| POST | `/api/rate` | `key` từ `reviews` theo thứ tự cặp tin đã hiện và `rating` thuộc `natural`, `off_topic`, `repeated`, `invented` hoặc `null` để bỏ |
| POST | `/api/clear` | `{}` để xóa các lượt trò chuyện |

Các yêu cầu POST dùng JSON. Khi máy chủ bận, chỉ yêu cầu hủy đúng lượt được đi tiếp. `AbortController` ngắt yêu cầu đang chờ và máy chủ kiểm tra tín hiệu lần cuối trước khi lưu SQLite. Mỗi tab tạo một UUID mới cho từng lượt chat. Với `stream: true`, mỗi dòng NDJSON có thể mang trạng thái `progress` hoặc một đoạn `delta`, rồi kết thúc bằng `state` hoặc `error`. Giao diện cần đọc dòng cuối ngay cả khi HTTP đã trả 200.

## Mạch trò chuyện ngắn

`src/continuity.ts` đọc lời người dùng, thời gian và kế hoạch lượt ngay trước. `listen` mở mạch khi người dùng trực tiếp kể một cảm giác. `stay` tiếp nối với tin ngắn mơ hồ. `clarify` giải thích lời vừa nói, `retract` nhận khả năng hiểu lầm. Hết hai lượt nối, đủ 15 phút hoặc chuyển đề tài thì ngừng dùng cảm giác cũ. Quy tắc dựa trên mẫu câu tiếng Việt nên có thể bỏ sót cách diễn đạt khác.

Khi lắng nghe, bước viết câu trả lời không truy xuất ghi chú hay embedding. Khi giải thích, chỉ đưa cặp tin liền trước vào ngữ cảnh nếu qua bộ lọc lịch sử và vừa giới hạn. Ứng dụng kiểm tra trùng từ, một số dấu hiệu gán sở thích và lạc đề trước khi hiện câu. Chỉ thử viết lại một lần. Chế độ `taste` đối chiếu câu hỏi hẹp về gu nghe nhạc với lời người dùng và ghi chú, bỏ qua lời của Mây. Những lượt này không được tự rút thành ký ức mới.

Hai trường tùy chọn `continuity` và `rating` nằm trong JSON kế hoạch của lượt chat. Lược đồ SQLite vẫn ở phiên bản 3. Mỗi nhãn thay thế nhãn trước của cùng một lượt. API kiểm tra cả ID và thời điểm tạo trước khi ghi. Không kèm nhãn trong các tin gửi cho Ollama.

## Mẫu hội thoại ở v0.14

Bảng bổ sung `samples` có khóa ngoại tới `turns` và tự xóa theo lượt. Giữ user_version 3. Mẫu mới dùng `key` từ reviews và `revision: null`. Mỗi lần ghi sinh mã phiên bản mới để phát hiện chỉnh sửa từ tab khác. Duyệt cần `confirmed: true`. Máy chủ kiểm tra lại bộ lọc khi xuất. Tệp được tạo trong trình duyệt.

## Phạm vi dữ liệu ở v0.14

Máy chủ phát mã tạm cho tab đã bật chế độ tán tỉnh sau khi xác nhận 18+. Đổi giọng, xóa lịch sử, tắt lựa chọn hoặc một tin dừng được nhận diện sẽ hủy mã. Khi nhận tin dừng, máy chủ hủy mã trước lúc gọi Ollama, kể cả khi lượt đó bị lỗi. Mã không nằm trong SQLite hay `/api/state`. Các tab vẫn dùng chung lịch sử trên máy.

`src/play.ts` xét lời mời, lời từ chối và một số dấu hiệu cần ưu tiên lắng nghe. `src/character.ts` xét thêm động cơ, sở thích trêu đùa và tính cách. Với kế hoạch **Tán tỉnh nhẹ** hoặc **Hài đen**, prompt viết câu trả lời chỉ có hướng dẫn ngắn và tin hiện tại. Bước này không gọi embedding. Các lượt đã đánh dấu tán tỉnh bị loại khỏi tìm kiếm tin cũ và khỏi cửa sổ chat thông thường. Quy tắc chỉ điều khiển cách tạo prompt. Kết quả vẫn phụ thuộc model.

`src/policy.ts` lọc trước bước rút ký ức. `src/curate.ts` dùng chung cấu hình và chạy riêng từ terminal.

### Quyết định tìm kiếm

`src/research.ts` nhận tin hiện tại, tách chủ đề và phân biệt yêu cầu rõ ràng, câu hỏi kiến thức, game mới, sở thích hoặc câu hỏi mở. `POST /api/chat` nhận `searchMode` là `ask`, `auto` hoặc `off`. Khi cần duyệt, trả JSON `preview` trước khi gọi model hoặc nguồn ngoài. Gửi lại với `confirmed: true` và `query` đã duyệt. Máy chủ tự suy ra nhà cung cấp, không nhận URL từ người dùng. Khi thiếu chế độ, không tra Internet.

Chỉ một số cụm chủ đề công khai được tự tra. Trong chế độ tự động, với nhánh `uncertain`, kiểm tra bản nháp cục bộ trước khi hiển thị. Nếu có dấu hiệu thiếu thông tin, dùng chủ đề đã trích từ tin hiện tại để tra và thay bản nháp. [Giới hạn và ví dụ](internet.md).

Với game, `gameSource` nhận `steam`, `gog` hoặc `both`. Máy khách cũ thiếu trường này chỉ dùng Steam. Khi được phép dùng cả hai và câu hỏi chưa chỉ rõ cửa hàng, máy chủ thử Steam rồi mới thử GOG nếu cần. Hủy lượt cũng hủy nguồn dự phòng. Chẩn đoán chỉ hiển thị loại lỗi đã biết hoặc mã HTTP.

`selectArticles` ưu tiên tiêu đề, tên khác và phần mở đầu bài. `src/grounding.ts` kiểm tra trích dẫn từng câu, các chữ số và mức trùng từ với nguồn. Kiểm tra này có thể chấp nhận diễn giải sai hoặc loại bỏ một cách diễn đạt đúng. Khi không kiểm tra được tóm tắt, Mây trích nguyên văn hoặc báo thiếu căn cứ.

Lượt có `plan.evidence` giữ nguồn cùng lịch sử. Tóm tắt dùng ngữ cảnh riêng, bỏ ghi chú và tin cũ. Không lấy lượt này làm ký ức tự động, ví dụ học hoặc ngữ cảnh chat thông thường. Chỉ bản trích được duyệt mới vào bảng `reference_notes` độc lập. Bảng tạo thêm khi mở SQLite, giữ lược đồ 3 và các hàng cũ.

### Cách đùa và câu dự phòng

`src/banter.ts` chọn tình huống theo ý định, độ thân thiết và số lần đùa cùng kiểu. Model nhận mô tả tình huống. Với các lỗi nhận diện được, Mây có thể viết lại một lần rồi mới dùng câu dự phòng, có thông báo. Kiểm tra bằng mẫu từ có thể bỏ sót lỗi hoặc thay nhầm một câu sáng tạo. Tính năng thử cảm xúc giữ kết quả thô.
