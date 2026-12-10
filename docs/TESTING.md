# แผนการทดสอบ

## ชั้นการทดสอบ

| ชั้น | เครื่องมือ | จับอะไร | รันเมื่อ |
|---|---|---|---|
| 1. Static | tsc strict + test ตรวจ `sim/` | type ผิด, import ข้ามชั้น, `Math.random` ใน sim | ทุก commit |
| 2. Unit | Vitest | กติกา, การชน, คะแนน, save/load | ทุก commit |
| 3. Simulation | Vitest + bot | เล่นจบได้จริง, ไม่มี softlock, ไม่มี NaN | ทุก commit |
| 4. E2E | Playwright | โหลดได้, เล่นได้, ไม่มี error | ทุก PR |
| 5. Screenshot | Playwright `toHaveScreenshot` | ภาพพัง, UI เพี้ยน, จอดำ | ทุก PR |
| 6. Performance | Playwright + size check | หนักเกิน, memory leak | ทุก PR |
| 7. อุปกรณ์จริง | โหมด `?bench=1` + เล่นเอง | FPS จริง, สัมผัส, เสียง | ทุก M4 และ M5 |

## 1. การตรวจ error

### ตอน test (ถือว่า fail ทันที)
`testkit` ติด listener ให้ทุก e2e:
- `pageerror` และ `console.error`
- `console.warn` ที่มาจาก WebGL หรือ three.js
- request ที่ล้มเหลวหรือได้ status ≥ 400
- เฟรมดำล้วนหรือสีเดียวทั้งจอหลังเกมเริ่ม

### ตอนเล่นจริง (core จัดการ)
| เหตุการณ์ | พฤติกรรม |
|---|---|
| ไม่รองรับ WebGL2 | หน้าแจ้งเตือนและลิงก์กลับ hub |
| WebGL context lost | หยุดเกม, แจ้ง, กู้คืนหรือให้โหลดใหม่ |
| โหลด asset ไม่ได้ | ลองใหม่ 2 ครั้ง แล้วแสดงปุ่ม Retry |
| exception ที่ไม่ได้จับ | overlay "เกิดข้อผิดพลาด" พร้อมปุ่มเริ่มใหม่ |
| localStorage ใช้ไม่ได้หรือข้อมูลเสีย | ใช้ค่าเริ่มต้น เกมยังเล่นได้ |
| สลับแท็บ | pause อัตโนมัติ และไม่กระโดดเฟรมตอนกลับมา |
| หมุนจอหรือ resize | ปรับ canvas และ UI ทันที |

## 2. โหมดทดสอบ

build สำหรับ test (`--mode test`) รองรับ:

```
?test=1&seed=42
```

และเปิด `window.__game`:

```ts
interface GameTestApi {
  start(level?: number): void;
  step(ticks: number, held?: string[], pressed?: string[]): void;  // เดินเวลาเอง
  idle(): void;
  mode(): string;                 // menu | playing | paused | result
  state(): unknown;
  stats(): { calls: number; triangles: number; geometries: number; textures: number };
}
```

build จริงต้องไม่มี `window.__game` (มี test ตรวจข้อนี้)

## 3. Screenshot test

- ใช้ seed คงที่, หยุดเวลา, ปิด effect ที่สุ่มจากเวลา, ฝัง font ไว้ใน repo
- viewport: desktop 1280×720 และ mobile แนวนอน 844×390
- สร้างและเทียบ baseline ใน **สภาพแวดล้อมเดียวกันเท่านั้น** (Playwright Docker image, SwiftShader) เพราะ GPU ต่างกันให้ภาพต่างกัน
- เกณฑ์: `maxDiffPixelRatio: 0.01`
- ทุกเกมมีอย่างน้อย: เมนู, กำลังเล่น 2–3 จังหวะ, pause, จบเกม
- อัปเดต baseline: `npm run test:visual -- --update-snapshots` แล้ว **เปิดดูทุกภาพก่อน commit**
- ถ้าจำนวน baseline ใหญ่จน repo บวม ให้ย้ายไป Git LFS

### ภาพโชว์ผลงาน
`npm run capture` ถ่าย 1920×1080 จาก scene สวยๆ ของแต่ละเกม ใช้กับ README, hub และใบสมัคร ภาพจาก SwiftShader อาจช้าและต่างจากจริงเล็กน้อย ภาพและวิดีโอที่จะส่งประกวดควรอัดบนเครื่องที่มี GPU

## 4. Performance test

เครื่องนี้และ CI ไม่มี GPU ค่า FPS จากตรงนั้นใช้ตัดสินไม่ได้ จึงแยกเป็นสองส่วน

### อัตโนมัติ (fail ได้ใน CI)
| ตัวชี้วัด | วิธีวัด | budget กลาง |
|---|---|---|
| JS bundle | ขนาด gzip หลัง build | ≤ 350 KB ต่อเกม |
| โหลดครั้งแรก | byte รวมทั้งหมด | ≤ 5 MB ต่อเกม |
| Draw calls | `renderer.info.render.calls` ณ scene หนักสุด | ตาม PRD |
| Triangles | `renderer.info.render.triangles` | ตาม PRD |
| เวลา sim ต่อ tick | benchmark ใน Node ด้วย scene หนักสุด | p95 ≤ 4 ms |
| Memory leak | เริ่มเกมใหม่ 20 รอบ | geometries/textures ไม่เพิ่ม, JS heap โตไม่เกิน 10% |

### บนเครื่องจริง (จดลง `PERF.md`)
`?bench=1` เล่นเส้นทางที่กำหนดไว้ 30 วินาที แล้วแสดง avg FPS, p95 frame time และ 1% low

| อุปกรณ์ | เป้า | ต่ำสุดที่ยอมรับ |
|---|---|---|
| โน้ตบุ๊กการ์ดจอ onboard | 60 FPS | 50 |
| มือถือระดับกลาง | 60 FPS | 30 |

## 5. CI

`.github/workflows/ci.yml`: check → e2e → perf → build → deploy (เฉพาะ `main`)
screenshot test รันเฉพาะบนเครื่อง dev เพราะ baseline สร้างจากเครื่องนี้ ต่าง font หรือเบราว์เซอร์แล้วภาพไม่ตรง

## สิ่งที่ยังไม่ได้ทำ
โหมด `?bench=1`, ภาษาไทยในเกม, หน้าจอกู้คืนเมื่อ context lost (ตอนนี้ให้กด Reload) ส่วน `?perf=1` แสดง FPS และ draw call ได้แล้ว
