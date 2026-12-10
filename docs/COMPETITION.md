# กติกา AI Game Making (สรุปจาก rulebook, อ่านเมื่อ 2026-12-10)

แหล่งข้อมูล: [หน้างาน](https://www.media.mit.edu/events/game-making/) · [Rulebook EN](http://web.media.mit.edu/~mirei/Doc/Rulebook_EN_AI_Game_Making_031226.pdf) · [Rulebook TH](http://web.media.mit.edu/~mirei/Doc/Rulebook_TH_AI_Game_Making_031226.pdf)
ผู้จัดจะยืนยันกติกาอีกครั้งหลังประกาศผลคัดเลือก

## กำหนดการ (Cloud 11)
| วันที่ | งาน |
|---|---|
| 10 ธ.ค. | ปิดรับสมัคร (หน้าเว็บระบุ 18:00 น.) และแจ้งเทคโนโลยีกับ AI ที่จะใช้ |
| 11 ธ.ค. | ประกาศผล |
| 15 ธ.ค. | อบรมเครื่องมือและการเล่าเรื่อง |
| 16–17 ธ.ค. | ประกาศธีมและสร้างเกม **ส่งก่อน 17 ธ.ค. 15:00 น.** |
| 18 ธ.ค. | รอบชิง 3 ทีม |

## ⚠️ เกมใน repo นี้ส่งแข่งไม่ได้
ตัดสิทธิ์ถ้าใช้ "pre-made work or game code created prior to the theme announcement" ต้องเริ่มใน Git repository ที่ผู้จัดกำหนดซึ่งว่างเปล่า ใช้เฉพาะบัญชี Coding Agent และ Tripo ที่ผู้จัดให้ และเก็บ log ของ prompt ไว้

**ใช้ repo นี้ได้เป็น:** ตัวอย่างผลงานตอนสมัคร (15% ของคะแนนคัดเลือก เมื่อมีทีมเกิน 10 ทีม) และสนามซ้อม

rulebook อนุญาต "personal code snippets" และ "GitHub starter templates" ด้วย ซึ่งอาจดูขัดกับข้อห้ามข้างบน **ต้องถามผู้จัดก่อนนำโค้ดจากที่นี่ไปใช้แม้แต่บางส่วน**

## เกณฑ์ตัดสินเกม
| หัวข้อ | น้ำหนัก | สิ่งที่ต้องทำ |
|---|---|---|
| Gameplay & Fun | 30% | เข้าใจและสนุกใน 30 วินาที |
| AI Workflow & Verification | 25% | โค้ดสร้างด้วย AI, prompt ดี, git history และ dev log โปร่งใส |
| Theme & Innovation | 20% | ตีความธีม และเรื่องผูกกับการเล่น |
| Visuals & Audio | 15% | งานภาพ 3D ไปทางเดียวกัน มีเสียงและเพลง |
| Technical Polish | 10% | มีเมนู ปุ่มเริ่มใหม่ เสียง ไม่ crash เล่นได้หลายเบราว์เซอร์ |

## ของที่ต้องส่ง
- เกมบน **itch.io** เล่นในเบราว์เซอร์ได้ ทดสอบเบราว์เซอร์ที่สองและเครื่องที่สองแล้ว
- วิดีโอเล่นจริง 60 วินาที ไม่ตัดต่อ มีเสียง
- ลิงก์ Git repo, log prompt (Markdown/JSON), สรุป commit ที่ติด `[MANUAL]`
- นำเสนอ 5–10 นาที พร้อมสาธิตสด

## ข้อจำกัดทางเทคนิค
ใช้ library JavaScript/TypeScript แบบ open source ได้ (three.js ใช้ได้) ห้าม Unity, Unreal, Godot, PlayCanvas Editor, Construct, GameMaker

## เช็กลิสต์ซ้อมก่อนวันแข่ง
- [ ] ซ้อมทำเกมจาก repo ว่างให้จบใน 1 วัน
- [ ] ซ้อมอัป itch.io
- [ ] ซ้อมโหลดโมเดลจาก Tripo (glTF) เข้า three.js
- [ ] เตรียม prompt เปิดงาน: เมนู, restart, เสียง, ตัวจับ error, test ตั้งแต่ชั่วโมงแรก
