# สถาปัตยกรรม

## โครงสร้าง repo (npm workspaces)

```
/
├── index.html            # หน้ารวมเกม (โค้ดอยู่ใน apps/hub)
├── package.json          # workspaces + dependency ที่ใช้ร่วม + สคริปต์กลาง
├── vite.config.ts        # build ครั้งเดียวได้ทุกหน้า
├── playwright.config.ts  vitest.config.ts  tsconfig.json
├── packages/core/        # @atg/core: shell, input, audio, storage, sim helpers
├── games/<name>/
│   ├── PRD.md  MILESTONES.md  index.html  package.json
│   ├── src/sim/          # กติกาเกมล้วน ห้ามใช้ three หรือ DOM
│   ├── src/view/         # scene และ HUD ของเกม
│   └── tests/            # unit + simulation
├── tests/e2e/            # e2e, screenshot (__screenshots__), perf
├── scripts/              # capture, check-size
└── docs/
```

ทุกเกมส่ง `GameDef` ให้ `startGame()` ใน core ซึ่งดูแลเมนู, HUD, pause, ผลลัพธ์, เล่นใหม่, เสียง, ปุ่มมือถือ, error และ test API ให้ครบ

## Dependency ที่ root

เวอร์ชันที่ lock ไว้ใน `package-lock.json` ยังไม่ใช้ ESLint/Prettier ใช้ TypeScript strict และ test ตรวจความบริสุทธิ์ของ `sim/` แทน

| Package | เวอร์ชัน | ใช้ทำอะไร |
|---|---|---|
| three / @types/three | 0.187.0 | 3D |
| vite | 8.4.2 | dev server, build |
| typescript | 7.0.2 | type check |
| vitest | 5.1.2 | unit test |
| @playwright/test | 1.65.2 | e2e, screenshot, perf |

ไม่ใช้ physics engine ในแผนแรก ฟิสิกส์ของทั้ง 5 เกมเป็นแบบ arcade เขียนเองได้ ทดสอบง่ายและผลซ้ำได้ ถ้าติดจริงค่อยพิจารณา Rapier

## กฎสำคัญ

1. **แยก sim กับ view** กติกาเกมรันใน Node ได้โดยไม่มี WebGL
2. **Fixed timestep 60 Hz** view ทำ interpolation เอง
3. **สุ่มผ่าน RNG ที่ seed ได้เท่านั้น** ห้าม `Math.random()` ใน `sim/`
4. **เวลาและ input มาจากภายนอก sim** เพื่อ replay และ test ได้
5. **เกมไม่ import กันเอง** ของใช้ร่วมต้องอยู่ใน core
6. **ตัวเลขสมดุลอยู่ใน `data/`** ไม่ฝังในโค้ด

## สคริปต์ที่ root

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | dev server (เกมอยู่ที่ `/games/<name>/`) |
| `npm run build` | build ทุกหน้าลง `dist/` |
| `npm run check` | typecheck + unit + simulation test |
| `npm run test:e2e` | e2e บน build โหมด test |
| `npm run test:visual` | เทียบ screenshot |
| `npm run test:perf` | draw call, triangle, leak และขนาดไฟล์ |
| `npm run capture` | ถ่ายภาพโชว์ลง `docs/screenshots/` |

## Deploy
push ขึ้น `main` → GitHub Actions ทดสอบ → deploy ไป GitHub Pages (URL ในเกมเป็นแบบ relative)
