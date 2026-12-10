# Milestones: Neon Rush

**สถานะ 2026-12-10:** M1, M2 เสร็จ · มี generator ที่ยุติธรรม, shield และ test 300/50 seed แล้ว · ยังไม่มีโซนเพลง, แผงหมุน, เลเซอร์, slow-mo, Daily Run

ต้องผ่าน [Definition of Done](../../docs/PLAN.md) ทุกข้อด้วย

## M1 Prototype
- [x] scaffold เกม + `sim/` + `view/`
- [x] ยานหมุนรอบอุโมงค์ (keyboard)
- [x] วงแผงทึบวิ่งเข้าหา + การชนแบบ sweep
- [x] ตายแล้วเริ่มใหม่
- [x] unit: การชน; e2e smoke

**ผ่านเมื่อ:** เล่นกล่องๆ แล้วอยากกดเล่นอีกรอบ

## M2 Core loop
- [x] สีเฟสและประตูสี
- [x] ความเร็วเพิ่ม, คะแนน, shard, near miss, ตัวคูณ
- [x] เมนู, HUD, pause, result, เก็บ best
- [x] touch control
- [x] screenshot baseline: menu, playing, result

**ผ่านเมื่อ:** เล่นครบรอบได้ทั้งคอมและมือถือ

## FB1 (หยุดรอ feedback)
ดู [FEEDBACK.md](../../docs/FEEDBACK.md)

## M3 Content
- [ ] generator + กฎความยุติธรรม
- [ ] 25 patterns, 3 โซน
- [ ] แผงหมุน, เลเซอร์, shield, slow-mo
- [ ] สอนเล่น, Daily Run
- [ ] simulation: 1,000 seed และ bot

**ผ่านเมื่อ:** simulation test ผ่านทุก seed

## M4 Polish
- [ ] shader อุโมงค์, bloom, speed lines, FOV, shake, ยานแตก
- [ ] เพลงและเสียง effect
- [ ] settings: เสียง, คุณภาพ, ลดแฟลช
- [ ] ลองบนมือถือจริง

**ผ่านเมื่อ:** ภาพนิ่งหนึ่งภาพดูดีพอใช้เป็นหน้าปก

## M5 QA & Release
- [ ] screenshot ครบตาม PRD ทั้ง desktop และ mobile
- [ ] perf budget + leak test 20 รอบ
- [ ] `?bench=1` บนเครื่องจริง จดลง `PERF.md`
- [ ] ให้คนไม่เคยเล่นลอง 2–3 คน แล้วแก้จุดที่ติด
- [ ] `CREDITS.md`, README, ภาพโชว์, deploy

**ผ่านเมื่อ:** เกณฑ์รับงานใน PRD ครบ
