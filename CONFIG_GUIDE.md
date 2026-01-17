# 📖 Hướng Dẫn Cấu Hình Bot - Config Guide

Hướng dẫn đầy đủ về cách cấu hình các tính năng tự động của bot, bao gồm cả phương pháp sử dụng command và config thủ công (manual).

---

## 📋 Mục Lục

1. [Cách 1: Sử dụng Command (Khuyến nghị)](#cách-1-sử-dụng-command-khuyến-nghị)
2. [Cách 2: Config Thủ Công (Manual)](#cách-2-config-thủ-công-manual)
3. [Chi Tiết Các Tính Năng](#chi-tiết-các-tính-năng)
4. [Cron Expression Format](#cron-expression-format)

---

## 🎯 Cách 1: Sử Dụng Command (Khuyến nghị)

### Yêu Cầu
- **Quyền:** Admin cấp cao (adminLevelHigh)
- **Prefix:** Tùy cấu hình bot (mặc định: `.` hoặc `@`)

### Cú Pháp Chung
```
<prefix>config <type> <action> [params]
```

### Danh Sách Commands

#### 📨 **Config Auto Spam**
Gửi tin nhắn tự động cho tất cả nhóm theo lịch trình.

**Thêm lịch spam:**
```
.config spam add "<cron>" "<text>" "[image1,image2]"
```

**Ví dụ:**
```
.config spam add "0 9 * * *" "Chào buổi sáng!" "assets/resources/image/good_morning.jpg"
.config spam add "0 18 * * *" "Chào buổi tối!"
.config spam add "0 */2 * * *" "Nhắc nhở mỗi 2 giờ"
```

**Xóa lịch:**
```
.config spam remove <index>
```

**Xem danh sách:**
```
.config list spam
```

**Bật/tắt tính năng:**
```
.config spam enable
.config spam disable
```

**Xem hướng dẫn chi tiết:**
```
.config spam help
```

---

#### 🤖 **Config Auto Bot On/Off**
Tự động bật/tắt bot cho tất cả nhóm theo giờ.

**Thêm lịch:**
```
.config bot add <hour>:<minute> <on|off>
```

**Ví dụ:**
```
.config bot add 8:0 on          # Bật bot lúc 8:00
.config bot add 22:0 off        # Tắt bot lúc 22:00
.config bot add 0:0 on          # Bật bot lúc 0:00 (nửa đêm)
```

**Xóa lịch:**
```
.config bot remove <index>
```

**Xem danh sách:**
```
.config list bot
```

**Bật/tắt tính năng:**
```
.config bot enable
.config bot disable
```

**Xem hướng dẫn chi tiết:**
```
.config bot help
```

---

#### 🛡️ **Config Auto Anti Service**
Tự động bật/tắt các tính năng quản lý nhóm (Antilink, Antisticker, Antispam).

**Thêm lịch:**
```
.config anti add <hour>:<minute> <antilink> <antisticker> <antispam>
```

**Ví dụ:**
```
.config anti add 8:0 on on on      # Bật tất cả lúc 8:00
.config anti add 22:0 off off off  # Tắt tất cả lúc 22:00
.config anti add 12:0 on off on    # Bật Link và Spam, tắt Sticker lúc 12:00
```

**Xóa lịch:**
```
.config anti remove <index>
```

**Xem danh sách:**
```
.config list anti
```

**Bật/tắt tính năng:**
```
.config anti enable
.config anti disable
```

**Xem hướng dẫn chi tiết:**
```
.config anti help
```

---

#### 💬 **Config Auto Reply Inbox**
Tự động trả lời tin nhắn inbox với keyword matching.

**Thêm reply:**
```
.config reply add <keyword> "<reply>" "[image]"
```

**Ví dụ:**
```
.config reply add hello "Xin chào! Tôi là bot tự động."
.config reply add help "Bạn cần giúp gì? Tôi có thể hỗ trợ!"
.config reply add price "Giá cả vui lòng liên hệ admin" "assets/price.jpg"
```

**Xóa reply:**
```
.config reply remove <keyword>
```

**Set default reply (khi không match keyword nào):**
```
.config reply default "<reply>" "[image]"
```

**Ví dụ:**
```
.config reply default "Xin chào! Tôi sẽ phản hồi bạn sớm nhất có thể."
```

**Xem danh sách:**
```
.config list reply
```

**Bật/tắt tính năng:**
```
.config reply enable
.config reply disable
```

**Xem hướng dẫn chi tiết:**
```
.config reply help
```

---

#### 📋 **Xem Tất Cả Config**
```
.config list          # Xem danh sách các loại config
.config list spam     # Xem config spam
.config list bot      # Xem config bot
.config list anti     # Xem config anti
.config list reply    # Xem config reply
```

---

## ⚙️ Cách 2: Config Thủ Công (Manual)

### 📁 File Config
Tất cả config được lưu trong file: `assets/config/scheduler-config.json`

File này sẽ được tự động tạo khi bạn sử dụng command lần đầu, hoặc bạn có thể tạo thủ công.

### 📝 Cấu Trúc File Config

```json
{
  "spam": {
    "enable": true,
    "schedules": [
      {
        "cron": "0 9 * * *",
        "text": "Chào buổi sáng!",
        "images": ["assets/resources/image/good_morning.jpg"]
      }
    ]
  },
  "bot": {
    "enable": false,
    "schedules": [
      {
        "hour": 8,
        "minute": 0,
        "action": "on"
      },
      {
        "hour": 22,
        "minute": 0,
        "action": "off"
      }
    ]
  },
  "anti": {
    "enable": true,
    "schedules": [
      {
        "hour": 8,
        "minute": 0,
        "antiLink": "on",
        "antiSticker": "on",
        "antiSpam": "on"
      }
    ]
  },
  "reply": {
    "enable": true,
    "replyMessages": [
      {
        "keyword": "hello",
        "reply": "Xin chào! Tôi là bot tự động.",
        "image": null
      }
    ],
    "defaultReply": "Xin chào! Tôi sẽ phản hồi bạn sớm nhất có thể.",
    "defaultImage": null,
    "ignoreAdmins": true,
    "cooldown": 5000
  }
}
```

### 🔧 Chỉnh Sửa File

#### 1. **Config Auto Spam**

Mở file `src/service-hahuyhoang/scheduler/auto-spam-scheduler.js` và sửa:

```javascript
let autoSpamConfig = {
  enable: true,
  schedules: [
    {
      cron: "0 9 * * *",        // Cron expression
      text: "Chào buổi sáng!",   // Nội dung tin nhắn
      images: [                  // Mảng đường dẫn ảnh
        "assets/resources/image/good_morning.jpg"
      ]
    }
  ]
};
```

**Hoặc** sửa trực tiếp file `assets/config/scheduler-config.json`:

```json
{
  "spam": {
    "enable": true,
    "schedules": [
      {
        "cron": "0 9 * * *",
        "text": "Chào buổi sáng!",
        "images": ["assets/resources/image/good_morning.jpg"]
      }
    ]
  }
}
```

---

#### 2. **Config Auto Bot On/Off**

Mở file `src/service-hahuyhoang/scheduler/auto-bot-scheduler.js`:

```javascript
let autoBotConfig = {
  enable: false,
  schedules: [
    { hour: 8, minute: 0, action: "on" },   // Bật lúc 8:00
    { hour: 22, minute: 0, action: "off" }  // Tắt lúc 22:00
  ]
};
```

**Hoặc** sửa file JSON:

```json
{
  "bot": {
    "enable": false,
    "schedules": [
      { "hour": 8, "minute": 0, "action": "on" },
      { "hour": 22, "minute": 0, "action": "off" }
    ]
  }
}
```

---

#### 3. **Config Auto Anti Service**

Mở file `src/service-hahuyhoang/scheduler/auto-anti-scheduler.js`:

```javascript
let autoAntiConfig = {
  enable: true,
  schedules: [
    {
      hour: 8,
      minute: 0,
      antiLink: "on",
      antiSticker: "on",
      antiSpam: "on"
    }
  ]
};
```

**Hoặc** sửa file JSON:

```json
{
  "anti": {
    "enable": true,
    "schedules": [
      {
        "hour": 8,
        "minute": 0,
        "antiLink": "on",
        "antiSticker": "on",
        "antiSpam": "on"
      }
    ]
  }
}
```

---

#### 4. **Config Auto Reply Inbox**

Mở file `src/service-hahuyhoang/auto-reply/auto-reply-inbox.js`:

```javascript
let autoReplyConfig = {
  enable: true,
  replyMessages: [
    {
      keyword: "hello",
      reply: "Xin chào! Tôi là bot tự động.",
      image: null
    }
  ],
  defaultReply: "Xin chào! Tôi sẽ phản hồi bạn sớm nhất có thể.",
  defaultImage: null,
  ignoreAdmins: true,    // Bỏ qua admin
  cooldown: 5000         // Thời gian chờ giữa các reply (ms)
};
```

**Hoặc** sửa file JSON:

```json
{
  "reply": {
    "enable": true,
    "replyMessages": [
      {
        "keyword": "hello",
        "reply": "Xin chào! Tôi là bot tự động.",
        "image": null
      }
    ],
    "defaultReply": "Xin chào! Tôi sẽ phản hồi bạn sớm nhất có thể.",
    "defaultImage": null,
    "ignoreAdmins": true,
    "cooldown": 5000
  }
}
```

---

## 📊 Chi Tiết Các Tính Năng

### 1. Auto Spam Scheduler ✅
- **Mục đích:** Gửi tin nhắn tự động cho tất cả nhóm theo lịch trình
- **Hỗ trợ:** Text + Hình ảnh
- **File:** `src/service-hahuyhoang/scheduler/auto-spam-scheduler.js`
- **Config file:** `assets/config/scheduler-config.json` → `spam`

**Lưu ý:**
- Chỉ gửi đến nhóm có `activeBot = true`
- Hỗ trợ nhiều hình ảnh trong 1 tin nhắn
- Delay 500ms giữa các lần gửi để tránh spam API

---

### 2. Auto Bot On/Off Scheduler ✅
- **Mục đích:** Tự động bật/tắt bot cho tất cả nhóm
- **File:** `src/service-hahuyhoang/scheduler/auto-bot-scheduler.js`
- **Config file:** `assets/config/scheduler-config.json` → `bot`

**Lưu ý:**
- `action: "on"` → Bật bot (activeBot = true)
- `action: "off"` → Tắt bot (activeBot = false)
- Kiểm tra và áp dụng ngay khi bot khởi động

---

### 3. Auto Anti Service Scheduler ✅
- **Mục đích:** Tự động bật/tắt các tính năng quản lý nhóm
- **Tính năng:** Antilink, Antisticker, Antispam
- **File:** `src/service-hahuyhoang/scheduler/auto-anti-scheduler.js`
- **Config file:** `assets/config/scheduler-config.json` → `anti`

**Lưu ý:**
- Có thể bật/tắt từng tính năng riêng lẻ
- Áp dụng cho tất cả nhóm

---

### 4. Auto Reply Inbox ✅
- **Mục đích:** Tự động trả lời tin nhắn inbox
- **Hỗ trợ:** Keyword matching, Text + Hình ảnh
- **File:** `src/service-hahuyhoang/auto-reply/auto-reply-inbox.js`
- **Config file:** `assets/config/scheduler-config.json` → `reply`

**Lưu ý:**
- Keyword matching không phân biệt hoa thường
- Có cooldown giữa các reply (mặc định: 5 giây)
- Có thể bỏ qua admin (`ignoreAdmins: true`)
- Nếu không match keyword nào → dùng `defaultReply`

---

## ⏰ Cron Expression Format

### Cấu Trúc
```
* * * * *
│ │ │ │ │
│ │ │ │ └─── Day of week (0-7, 0 và 7 = Chủ nhật)
│ │ │ └───── Month (1-12)
│ │ └─────── Day of month (1-31)
│ └───────── Hour (0-23)
└─────────── Minute (0-59)
```

### Ví Dụ

| Cron | Mô Tả |
|------|-------|
| `0 9 * * *` | 9:00 mỗi ngày |
| `0 */2 * * *` | Mỗi 2 giờ |
| `0 9 * * 1` | 9:00 mỗi thứ 2 |
| `0 9,12,18 * * *` | 9:00, 12:00, 18:00 mỗi ngày |
| `*/30 * * * *` | Mỗi 30 phút |
| `0 0 1 * *` | 0:00 ngày 1 mỗi tháng |

### Giá Trị Đặc Biệt

- `*` - Bất kỳ giá trị nào
- `*/n` - Mỗi n đơn vị (ví dụ: `*/2` = mỗi 2 giờ)
- `n1,n2,n3` - Các giá trị cụ thể (ví dụ: `9,12,18`)
- `n1-n2` - Khoảng giá trị (ví dụ: `9-17` = từ 9 đến 17)

---

## 🔄 Reload Config

### Sau Khi Config Bằng Command
Config được lưu tự động và áp dụng ngay lập tức. Không cần restart bot.

### Sau Khi Config Bằng File (Manual)
Cần restart bot để áp dụng thay đổi:

1. Dừng bot (Ctrl+C)
2. Khởi động lại bot
   ```bash
   node bot.js
   # hoặc
   npm start
   ```

---

## 💡 Tips & Best Practices

### 1. **Test Trước Khi Áp Dụng**
- Thử với 1 nhóm nhỏ trước khi áp dụng cho tất cả nhóm
- Dùng command để dễ dàng thêm/xóa/sửa

### 2. **Cron Expression**
- Kiểm tra cron expression tại: https://crontab.guru/
- Tránh đặt quá nhiều lịch spam (có thể bị rate limit)

### 3. **Hình Ảnh**
- Đảm bảo đường dẫn ảnh chính xác (relative từ root project)
- Hỗ trợ: `.jpg`, `.png`, `.gif`
- Kích thước khuyến nghị: < 5MB

### 4. **Auto Reply**
- Keyword nên ngắn gọn, dễ nhớ
- Default reply nên thân thiện, hữu ích
- Đặt cooldown hợp lý để tránh spam reply

### 5. **Backup Config**
- Backup file `assets/config/scheduler-config.json` trước khi thay đổi lớn
- Có thể version control với Git

---

## ❓ Troubleshooting

### Config Không Áp Dụng
1. Kiểm tra file JSON có đúng format không
2. Kiểm tra quyền admin (phải là adminLevelHigh cho command)
3. Restart bot sau khi sửa file thủ công

### Cron Không Chạy
1. Kiểm tra cron expression có đúng không
2. Kiểm tra `enable: true` trong config
3. Xem log console để biết lỗi

### Ảnh Không Hiển Thị
1. Kiểm tra đường dẫn file có chính xác không
2. Kiểm tra file có tồn tại không
3. Kiểm tra quyền đọc file

### Auto Reply Không Hoạt Động
1. Kiểm tra `enable: true`
2. Kiểm tra keyword có match không (case-insensitive)
3. Kiểm tra cooldown có đang block không
4. Kiểm tra `ignoreAdmins` có đang bỏ qua admin không

---

## 📞 Hỗ Trợ

Nếu gặp vấn đề, vui lòng:
1. Kiểm tra log trong `logs/bot-manager.log`
2. Kiểm tra console output khi bot khởi động
3. Thử dùng command `config list <type>` để xem config hiện tại
4. Liên hệ admin để được hỗ trợ

---

**Chúc bạn sử dụng bot hiệu quả! 🚀**
