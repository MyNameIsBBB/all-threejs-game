# PRD: @atg/core และ testkit

## เป้าหมาย
ของที่ทุกเกมต้องมี เขียนครั้งเดียว ทดสอบครั้งเดียว

## โมดูล

| โมดูล | หน้าที่ | จุดที่ต้อง test |
|---|---|---|
| `loop` | fixed timestep, interpolation, pause, จำกัดจำนวน tick ที่ไล่ตาม | เวลากระโดดแล้วไม่วนค้าง |
| `rng` | สุ่มแบบ seed (mulberry32) | seed เดียวกันได้ลำดับเดียวกัน |
| `input` | keyboard, touch (joystick/ปุ่ม/swipe), gamepad → action กลาง | mapping, ปุ่มค้างตอนสลับแท็บ |
| `renderer` | สร้าง renderer, resize, จำกัด DPR ≤ 2, quality low/med/high, context lost, dispose | dispose แล้วไม่เหลือ resource |
| `postfx` | bloom, vignette ปิดได้ตาม quality | |
| `assets` | โหลด glTF/texture/เสียง พร้อม progress และ retry | ไฟล์หาย |
| `audio` | WebAudio, เสียง synth, volume, ปลดล็อกหลังแตะจอครั้งแรก | mute จำค่าได้ |
| `scenes` | state machine: loading → menu → playing → paused → result | transition ที่ห้ามเกิด |
| `ui` | HUD, เมนู, settings, ปุ่มมือถือ, i18n en/th, font ฝัง | จอเล็กไม่ล้น |
| `storage` | localStorage แบบมี version และ migration | ข้อมูลเสีย |
| `errors` | global handler และ overlay | |
| `debug` | perf overlay (`?perf=1`), bench (`?bench=1`) | |
| `testApi` | `window.__game` เฉพาะ test build | ไม่หลุดไป production |

`packages/testkit`: error listener, `openGame()`, `stepAndShot()`, `assertNotBlank()`, `leakCheck()`, `budgetCheck()`

## Milestones (เฟส F0)

**สถานะ 2026-12-10:** ใช้งานได้แล้ว โดยรวม testkit ไว้ใน `tests/e2e/helpers.ts` และ scenes/ui/errors ไว้ใน `shell.ts`

### F0.1 Workspace
- [x] root `package.json` พร้อม workspaces และสคริปต์กลาง
- [x] ยืนยันเวอร์ชันใน ARCHITECTURE.md ใช้ร่วมกันได้ แล้ว lock
- [ ] tsconfig, ESLint (มีกฎห้าม `sim/` import `three`), Prettier

**ผ่านเมื่อ:** `npm ci && npm run check` ผ่านบน clone ใหม่

### F0.2 Core ขั้นต้น
- [ ] `loop`, `rng`, `renderer`, `input`, `scenes`, `storage`, `errors`
- [ ] unit test ของทุกโมดูลที่ไม่ต้องใช้ WebGL

**ผ่านเมื่อ:** เกมตัวอย่างลูกบาศก์ขยับตามปุ่มและนิ้วได้

### F0.3 Test harness
- [ ] `testApi` และ `testkit`
- [ ] e2e smoke, screenshot baseline แรก, perf budget แรก
- [ ] ลองทำให้พังโดยตั้งใจ (throw, จอดำ, เกิน budget) แล้ว test ต้อง fail

**ผ่านเมื่อ:** ทั้ง 3 กรณีที่ทำพังถูกจับได้ และ screenshot รัน 5 รอบได้ผลเหมือนกันทุกรอบ

### F0.4 CI/CD
- [ ] `ci.yml`, `deploy.yml`, เปิด GitHub Pages

**ผ่านเมื่อ:** push แล้วเกมตัวอย่างขึ้นออนไลน์เอง

### เพิ่มทีหลังเมื่อเกมแรกต้องใช้
`audio`, `postfx`, `assets`, `ui`, `debug`
