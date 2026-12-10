# แผนหลัก (Master Plan)

## เป้าหมาย

ผลงานเกม 3D จาก three.js จำนวน **5 เกม 5 แนว** สำหรับลงแข่ง เปิดเล่นได้ในเบราว์เซอร์จากลิงก์เดียว

หลักการ: **เนี้ยบก่อนเยอะ** กรรมการมีเวลาเล่นเกมละ 1–2 นาที ดังนั้น 60 วินาทีแรกของทุกเกมต้องดีที่สุด

## สถานะ (2026-12-10)

เกมทั้ง 5 **เล่นครบรอบได้แล้ว** และหยุดรอ [feedback (FB1)](FEEDBACK.md) ก่อนทำ M3

เดดไลน์ที่กำหนดคือ 1 วัน จึงเปลี่ยนจาก "ทำจบทีละเกม" เป็น **ทำทั้ง 5 เกมพร้อมกันทีละชั้น**
กติกาอนุญาตให้ใช้ AI แต่เกมที่ทำล่วงหน้าส่งแข่งไม่ได้ ดู [COMPETITION.md](COMPETITION.md)

## รายชื่อเกม

| ลำดับ | โฟลเดอร์ | แนว | โชว์ทักษะ | ขนาดงาน |
|---|---|---|---|---|
| 1 | [`games/neon-rush`](../games/neon-rush/PRD.md) | Endless runner | Shader, bloom, procedural generation | S |
| 2 | [`games/crystal-keep`](../games/crystal-keep/PRD.md) | Tower defense | Pathfinding, instancing, ระบบสมดุลเกม | M |
| 3 | [`games/pocket-drift`](../games/pocket-drift/PRD.md) | Racing | ฟิสิกส์รถ, particle, ghost replay | M |
| 4 | [`games/sky-isles`](../games/sky-isles/PRD.md) | 3D platformer | Character controller, กล้อง, animation | L |
| 5 | [`games/glow-cave`](../games/glow-cave/PRD.md) | Puzzle exploration | แสงเงา, shader, level design | L |

ส่วนกลาง: [`packages/core`](../packages/core/PRD.md) (โค้ดใช้ร่วม) และ [`apps/hub`](../apps/hub/PRD.md) (หน้ารวมเกม)

ทุกเกมเป็นงานออกแบบของเราเอง ใช้แค่กลไกตามแนวเกม ไม่ลอกชื่อ ตัวละคร ด่าน หรือหน้าตาของเกมใด

## ลำดับการทำ

| เฟส | งาน | สถานะ |
|---|---|---|
| F0 | Workspace, core, ชุดทดสอบ, CI, deploy | เสร็จ |
| F1 | M1 + M2 ของทั้ง 5 เกม และหน้ารวมเกม | เสร็จ (มีข้อย่อยค้างบางข้อใน MILESTONES) |
| **FB1** | **หยุดรอ feedback จากเจ้าของโปรเจกต์** | **อยู่ตรงนี้** |
| F2 | แก้ตาม feedback แล้วทำ M3 ทั้ง 5 เกม | |
| F3 | M4 Polish ทั้ง 5 เกม | |
| **FB2** | **หยุดรอ feedback รอบสอง** | |
| F4 | M5 QA & Release, ภาพและวิดีโอโชว์ | |

## โครง Milestone ของทุกเกม

| MS | ชื่อ | ผ่านเมื่อ |
|---|---|---|
| M1 | Prototype | กลไกหลักเล่นได้ด้วยกราฟิกกล่องๆ และสนุกพอจะทำต่อ |
| M2 | Core loop | เล่นได้ครบ เริ่ม → เล่น → ชนะ/แพ้ → เริ่มใหม่ |
| M3 | Content | ด่านและเนื้อหาครบตาม PRD |
| M4 | Polish | ภาพ เสียง effect และปุ่มมือถือเรียบร้อย |
| M5 | QA & Release | test ผ่านครบ, ผ่าน budget, deploy แล้ว |

## Definition of Done (ทุก Milestone)

- [ ] `typecheck`, `lint`, `test`, `build` ผ่าน
- [ ] เปิดเล่นแล้วไม่มี `console.error` หรือ exception
- [ ] E2E และ screenshot test ผ่าน (ถ้าภาพเปลี่ยนโดยตั้งใจ ต้องเปิดดู diff ก่อนอัปเดต baseline)
- [ ] ไม่เกิน performance budget ของเกมนั้น
- [ ] อัปเดต checkbox ใน `MILESTONES.md`
- [ ] asset ภายนอกทุกชิ้นลงใน `CREDITS.md` พร้อม license

## ความเสี่ยงหลัก

| ความเสี่ยง | การรับมือ |
|---|---|
| 5 เกมมากเกินเวลา | เรียงจากง่ายไปยาก, ตัดจากท้าย, แต่ละ PRD ระบุส่วนที่ตัดได้ |
| เครื่อง dev ไม่มี GPU (2 cores) | วัด FPS บนเครื่องจริง, CI ตรวจเฉพาะตัวเลขที่ไม่ขึ้นกับ GPU |
| มือถือช้า | quality tier ตั้งแต่ F0, ทดสอบมือถือจริงทุก M4 |
| เวอร์ชันเครื่องมือใหม่มาก | ยืนยันความเข้ากันได้ใน F0 แล้ว lock เวอร์ชัน |
| ภาพดูเป็นเดโม | M4 บังคับมีทุกเกม ไม่ข้าม |
