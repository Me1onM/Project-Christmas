// ============================================================================
// Christmas Gift Configuration
// แก้ไขข้อความอวยพร ชื่อผู้รับ-ผู้ส่ง และไฟล์เพลงได้ที่ไฟล์นี้เลยครับ
// ============================================================================

window.CHRISTMAS_CONFIG = {
  // ข้อความหลักที่แสดงใต้ต้นคริสต์มาสแบบ ASCII
  bannerText: "MERRY CHRISTMAS 2026",

  // ชื่อผู้รับ / ผู้ส่ง (สำหรับหน้าเปิดของขวัญและการ์ดอวยพร)
  recipientName: "My Special Someone",
  senderName: "From Me",

  // ข้อความอวยพรเต็มๆ (สามารถมาแก้ไข/เติมทีหลังได้ตลอด)
  greetingTitle: "Merry Christmas!",
  greetingMessage:
    "ขอให้คริสต์มาสปีนี้เต็มไปด้วยความสุข รอยยิ้ม และเรื่องราวดีๆ นะครับ 🎄✨",

  // ตัวละคร Wish me mell ที่อยู่ในฉาก (แตะที่ตัวละครเพื่อเปลี่ยนข้อความ)
  mell: {
    image: "assets/wish-me-mell.jpg",
    name: "Wish me mell",
    introMessage: "กดเปิดของขวัญเลยนะ~ 🎁",
    openMessage: "Merry Christmas! 🎄✨",
    // ข้อความที่เมลจะพูดวนไปเรื่อยๆ (แก้/เพิ่มได้เลย)
    messages: [
      "สุขสันต์วันคริสต์มาสนะ 💌",
      "ขอให้มีความสุขมากๆ เลย ✨",
      "แตะที่เมลอีกทีสิ~ 🤍",
      "ดาวเยอะจังเลยน้า ⭐",
    ],
    autoTalkSeconds: 7,
  },

  // การตั้งค่าเพลงประกอบ
  audio: {
    // ใส่ไฟล์เพลง .mp3 ไว้ในโฟลเดอร์ assets/ แล้วระบุชื่อไฟล์ตรงนี้
    // เช่น "assets/last-christmas.mp3"
    // หากยังไม่ได้ใส่ไฟล์ ระบบจะเล่นเสียงดนตรีคริสต์มาสแบบ Music Box ให้อัตโนมัติ
    src: "assets/music.mp3",
    volume: 0.55,
    loop: true,
    useSynthFallback: true,
  },

  // การตั้งค่าการแสดงผล 3D ASCII
  scene: {
    targetFps: 30,
    cols: 88,
    rows: 48,
    autoRotateSpeed: 0.65, // ความเร็วในการหมุนต้นไม้ (rad/sec)
    snowCount: 110,        // จำนวนเกล็ดหิมะ
    enableGlow: true,      // เปิดแสงฟุ้งรอบดาวและไฟประดับ
  },
};
