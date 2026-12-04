# 🎄 Project Christmas — 3D ASCII Christmas Tree Gift

เว็บการ์ดของขวัญคริสต์มาสรูปแบบ **3D ASCII Art Animation** ที่ส่งเป็นลิงก์ให้เพื่อน แฟน หรือครอบครัวเปิดดูได้ทันทีทั้งบนคอมพิวเตอร์และมือถือ

## ✨ ฟีเจอร์หลัก
- **ฉากกลางคืนแบบภาพวาด:** ท้องฟ้าดาวเต็มฟ้า ทางช้างเผือก พระจันทร์ ภูเขาหิมะ ทะเลสาบ หมู่บ้าน และกระท่อมที่มีควันไฟ ต้นสน ASCII 3D ยืนอยู่บนเนินเขา
- **Wish me mell:** ตัวละครในฉาก แตะเพื่อให้พูดคำอวยพร (แก้ข้อความได้ใน `config.js` → `mell`)
- **3D ASCII Christmas Tree Engine:** คำนวณจุด 3 มิติ, Rotation Matrix, Perspective Projection, Z-Buffer และ Phong Shading แบบเรียลไทม์
- **Build-up Animation:** ค่อยๆ ก่อตัวจากลำต้น พุ่มไม้ สายรุ้งสีทอง ไฟกระพริบ ดาวบนยอด กล่องของขวัญ และข้อความอวยพร
- **Interactive:** ลากหมุนต้นไม้ได้, กด `Space` หยุด/เล่น, `R` รีเซ็ตแอนิเมชัน, `M` เปิด/ปิดเสียง
- **Music Support:** รองรับไฟล์ `.mp3` ในโฟลเดอร์ `assets/` และมีระบบ **Web Audio Music Box** เล่นเพลงคริสต์มาสสำรองให้อัตโนมัติ

## 🎁 วิธีแก้คำอวยพรและเพลง
เปิดไฟล์ `config.js` แล้วแก้ค่าต่างๆ ได้เลย:
- `bannerText`: ข้อความใต้ต้นคริสต์มาส
- `recipientName` / `senderName`: ชื่อผู้รับและผู้ส่ง
- `greetingMessage`: คำอวยพรในการ์ด
- `audio.src`: ที่อยู่ไฟล์เพลง `.mp3` (วางไฟล์ไว้ใน `assets/music.mp3`)

## 🚀 วิธีเปิดทดสอบในเครื่อง
เปิดไฟล์ `index.html` ด้วยเบราว์เซอร์ หรือรัน local server:
```powershell
python -m http.server 8000
```
จากนั้นเปิด `http://localhost:8000`


## 🐰 ตัวละคร Wish me mell
รูปอยู่ที่ `assets/wish-me-mell.jpg` (เปลี่ยนรูปได้ที่ `config.js` → `mell.image`) และแก้ข้อความที่ `mell.messages`

## 🧪 โหมดทดสอบ
- `index.html?open=1` ข้ามหน้าเปิดของขวัญ (ไม่เปิดเสียง)
- `&still=1` ปิดแอนิเมชัน CSS สำหรับถ่ายภาพหน้าจอ
