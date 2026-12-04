// ============================================================================
// Christmas Gift Configuration (Public Safe Defaults)
// แก้ไขข้อความอวยพร ชื่อผู้รับ-ผู้ส่ง และไฟล์เพลงได้ที่ไฟล์นี้
// (หรือใช้ config.local.js / ลิงก์แบบ #gift=... เพื่อซ่อนข้อความส่วนตัวจาก GitHub)
// ============================================================================

window.CHRISTMAS_CONFIG = {
  // ข้อความหลักที่แสดงใต้ต้นคริสต์มาสแบบ ASCII
  bannerText: "MERRY CHRISTMAS 2026",

  // ชื่อผู้รับ / ผู้ส่ง (ค่าเริ่มต้นสำหรับเวอร์ชันสาธารณะบน GitHub)
  recipientName: "My Special Someone",
  senderName: "From Me",

  // ข้อความอวยพรเต็มๆ (ค่าเริ่มต้นสำหรับเวอร์ชันสาธารณะบน GitHub)
  greetingTitle: "Merry Christmas!",
  greetingMessage:
    "ขอให้คริสต์มาสปีนี้เต็มไปด้วยความสุข รอยยิ้ม และเรื่องราวดีๆ ตลอดทั้งปีนะครับ 🎄✨",

  // ตัวละคร Wish me mell ที่อยู่ในฉาก (แตะที่ตัวละครเพื่อเปลี่ยนข้อความ)
  mell: {
    image: "assets/wish-me-mell.jpg",
    name: "Wish me mell",
    introMessage: "กดเปิดของขวัญเลยย 🎁",
    openMessage: "Merry Christmas! 🎄✨",
    // ข้อความที่เมลจะพูดวนไปเรื่อยๆ (แก้/เพิ่มได้เลย)
    messages: [
      "สุขสันต์วันคริสต์มาสนะะ 💌",
      "ขอให้มีความสุขมากๆๆเลย ✨",
      "เย่เย้ ⭐",
    ],
    autoTalkSeconds: 7,
  },

  // การตั้งค่าเพลงประกอบ
  audio: {
    // ใส่ไฟล์เพลง .mp3 ไว้ในโฟลเดอร์ assets/ แล้วระบุชื่อไฟล์ตรงนี้
    // หากยังไม่ได้ใส่ไฟล์ ระบบจะเล่นเสียงดนตรีคริสต์มาสแบบ Music Box ให้อัตโนมัติ
    src: "assets/leberch-christmas-440431.mp3",
    volume: 0.55,
    loop: true,
    useSynthFallback: true,
  },

  // การตั้งค่าการแสดงผล 3D ASCII
  scene: {
    targetFps: 60,
    cols: 124,
    rows: 54,
    autoRotateSpeed: 0.58, // ความเร็วในการหมุนต้นไม้ (rad/sec)
    snowCount: 135,        // จำนวนเกล็ดหิมะ
    enableGlow: true,      // เปิดแสงฟุ้งรอบดาว โคมไฟ และหน้าต่างกระท่อม
  },
};
