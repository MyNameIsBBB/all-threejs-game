# State

อัปเดตล่าสุด: 2026-12-10 (ICT)

## ตอนนี้อยู่ตรงไหน
เกมทั้ง 5 เล่นครบรอบได้และ deploy แล้ว **หยุดรอ feedback (FB1)** ยังไม่เริ่ม M3

- เว็บ: https://mynameisbbb.github.io/all-threejs-game/
- repo นี้ใช้เป็นตัวอย่างผลงานในใบสมัคร AI Game Making แล้ว ดังนั้น README และเว็บคือสิ่งที่ผู้จัดเห็น

## กติกาการทำงาน
- ทำเสร็จแต่ละครั้ง: commit แล้ว **push ขึ้น `main` ทุกครั้ง** และอัปเดตไฟล์นี้
- ถึง milestone feedback ให้หยุดรอ

## สถานะแต่ละเกม

| เกม | มีแล้ว | ค้าง |
|---|---|---|
| Neon Rush | M1, M2, ด่านสุ่มที่หลบได้เสมอ, shield | โซนและเพลงตามระยะ, แผงหมุน, เลเซอร์, slow-mo, Daily Run |
| Crystal Keep | 1 ด่าน 10 wave, ป้อม 4, คอมโบ, บอส | กล้องหมุน/ซูม, ด่าน 2–3, Flyer, e2e อัปเกรด/ขาย |
| Pocket Drift | 1 สนาม 3 laps, คู่แข่ง, ghost, เหรียญ | สนาม 2–3, รถ 3 คัน, ปุ่ม respawn |
| Sky Isles | 1 เกาะ เล่นจบได้ | เกาะ 2–4, ramp, joystick, เมล็ดดาว, เซฟกลางด่าน |
| Glow Cave | 6 ด่าน solver ผ่านทุกด่าน | ด่าน 7–12, แผนที่ด่าน, เซฟ |

รายละเอียดดูใน `games/<name>/MILESTONES.md`

## ผลตรวจล่าสุด
- unit/simulation, e2e (desktop และ mobile จำลอง), performance: ผ่านใน CI
- screenshot test: ผ่านบนเครื่อง dev (ไม่ได้รันใน CI)
- **ยังไม่ได้ตรวจ:** ความสนุก, เสียง, มือถือจริง, FPS บนเครื่องที่มี GPU

## จุดที่สงสัยว่าต้องปรับ
- Crystal Keep ช่วง wave 1–9 ง่ายเกินไป (bot ทดสอบแทบไม่เสียเลือด)
- เมนูและข้อความในเกมมีแต่ภาษาอังกฤษ

## ขั้นต่อไป
1. รับ feedback ตาม [docs/FEEDBACK.md](docs/FEEDBACK.md)
2. แก้ตาม feedback แล้วทำ M3

## เรื่องงานแข่ง
- ผลคัดเลือกประกาศ 11 ธ.ค., งาน 15–18 ธ.ค.
- วันแข่งต้องเริ่มจาก repo ว่าง ห้ามนำเกมจากที่นี่ไปส่ง ดู [docs/COMPETITION.md](docs/COMPETITION.md)

## เปิดทำต่อ
```bash
npm install
npm run check && npm run test:e2e
```
