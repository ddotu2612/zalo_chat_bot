# Hướng dẫn sử dụng Auto Spam Scheduler

## Tính năng
Tự động gửi tin nhắn (text + hình ảnh) cho tất cả các nhóm theo lịch trình định sẵn.

## Cách sử dụng

### 1. Bật tính năng và cấu hình

Chỉnh sửa file: `src/service-hahuyhoang/scheduler/auto-spam-scheduler.js`

```javascript
let autoSpamConfig = {
  enable: true, // Bật tính năng
  schedules: [
    {
      cron: "0 9 * * *", // 9:00 mỗi ngày
      text: "Chào buổi sáng! Chúc các bạn một ngày làm việc hiệu quả!",
      images: ["assets/resources/image/morning.jpg"]
    },
    {
      cron: "0 12 * * *", // 12:00 mỗi ngày
      text: "Chúc các bạn buổi trưa vui vẻ!",
      images: []
    },
    {
      cron: "0 18 * * *", // 18:00 mỗi ngày
      text: "Chào buổi tối!",
      images: ["assets/resources/image/evening.jpg"]
    }
  ]
};
```

### 2. Format Cron Expression

- `"0 9 * * *"` - 9:00 mỗi ngày
- `"0 */2 * * *"` - Mỗi 2 giờ
- `"0 9 * * 1"` - 9:00 mỗi thứ 2
- `"*/30 * * * *"` - Mỗi 30 phút
- `"0 9,12,18 * * *"` - 9:00, 12:00, 18:00 mỗi ngày

### 3. Đường dẫn hình ảnh

- Đường dẫn tương đối từ thư mục gốc project
- Ví dụ: `"assets/resources/image/morning.jpg"`
- Có thể để mảng rỗng `[]` nếu chỉ muốn gửi text

### 4. Test ngay lập tức (không cần chờ cron)

Tạo file test hoặc thêm vào code:

```javascript
import { sendSpamNow } from "./src/service-hahuyhoang/scheduler/auto-spam-scheduler.js";
import { getApi } from "./src/index.js";

// Gửi spam ngay lập tức
const api = getApi();
await sendSpamNow(api, "Test spam ngay!", ["assets/resources/image/test.jpg"]);
```

### 5. Cấu hình động (qua code)

```javascript
import { configureAutoSpamScheduler, getAutoSpamConfig } from "./src/service-hahuyhoang/scheduler/auto-spam-scheduler.js";
import { getApi } from "./src/index.js";

const api = getApi();

// Cập nhật cấu hình
configureAutoSpamScheduler({
  enable: true,
  schedules: [
    {
      cron: "0 9 * * *",
      text: "Tin nhắn mới!",
      images: []
    }
  ]
}, api); // Truyền api để restart scheduler

// Xem cấu hình hiện tại
const config = getAutoSpamConfig();
console.log(config);
```

## Lưu ý

1. **Bot phải được bật trong nhóm**: Chỉ gửi đến nhóm có `activeBot !== false`
2. **Delay giữa các lần gửi**: Tự động delay 500ms giữa mỗi nhóm để tránh spam API
3. **TTL tin nhắn**: Mặc định 5 phút (300000ms)
4. **Log**: Tất cả hoạt động được ghi vào log

## Kiểm tra hoạt động

Sau khi cấu hình và restart bot, bạn sẽ thấy log:

```
[AutoSpamScheduler] Đã lên lịch spam lúc 0 9 * * * với 1 ảnh
[AutoSpamScheduler] Đã khởi động 3 lịch spam
```

Khi đến giờ, bạn sẽ thấy:

```
[AutoSpamScheduler] Bắt đầu gửi spam cho tất cả nhóm...
[AutoSpamScheduler] Đã gửi spam cho nhóm: Tên nhóm (ID)
[AutoSpamScheduler] Hoàn thành: 10 nhóm thành công, 0 nhóm lỗi
```

