# 🎄 Project Christmas — 3D ASCII Christmas Tree Gift

เว็บการ์ดของขวัญคริสต์มาสรูปแบบ **3D ASCII Art Animation** ที่ส่งเป็นลิงก์ให้เพื่อน แฟน หรือครอบครัวเปิดดูได้ทันทีทั้งบนคอมพิวเตอร์และมือถือ

## ✨ ฟีเจอร์หลัก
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
