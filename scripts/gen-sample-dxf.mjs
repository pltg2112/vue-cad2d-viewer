// 生成 playground 用的示例图纸：一个法兰盘平面图（纯 ASCII DXF R12）。
// 运行：npm run gen-sample -> playground/public/samples/flange-sample.dxf
//
// 坐标按毫米 ×10 放大（外框 1200 × 900），与真实 CAD 图纸的量级一致，打开时视图缩放观感正常。
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'playground/public/samples/flange-sample.dxf')

const S = 10
const lines = []
const g = (code, value) => lines.push(String(code), String(value))

// --- HEADER ---
g(0, 'SECTION'); g(2, 'HEADER')
g(9, '$ACADVER'); g(1, 'AC1009')
g(9, '$INSUNITS'); g(70, 4)
g(9, '$EXTMIN'); g(10, -68 * S); g(20, -52 * S); g(30, 0)
g(9, '$EXTMAX'); g(10, 68 * S); g(20, 60 * S); g(30, 0)
g(9, '$LIMMIN'); g(10, 0); g(20, 0)
g(9, '$LIMMAX'); g(10, 210 * S); g(20, 297 * S)
g(0, 'ENDSEC')

// --- TABLES: LAYER ---
g(0, 'SECTION'); g(2, 'TABLES')
g(0, 'TABLE'); g(2, 'LAYER'); g(70, 5)
for (const [name, color] of [['0', 7], ['OUTLINE', 3], ['CENTER', 1], ['DIM', 5], ['HOLES', 4]]) {
  g(0, 'LAYER'); g(2, name); g(70, 0); g(62, color); g(6, 'CONTINUOUS')
}
g(0, 'ENDTAB')
g(0, 'ENDSEC')

// --- ENTITIES ---
g(0, 'SECTION'); g(2, 'ENTITIES')

const line = (layer, x1, y1, x2, y2) => {
  g(0, 'LINE'); g(8, layer); g(10, x1 * S); g(20, y1 * S); g(30, 0); g(11, x2 * S); g(21, y2 * S); g(31, 0)
}
const circle = (layer, x, y, r) => {
  g(0, 'CIRCLE'); g(8, layer); g(10, x * S); g(20, y * S); g(30, 0); g(40, r * S)
}
const arc = (layer, x, y, r, startDeg, endDeg) => {
  g(0, 'ARC'); g(8, layer); g(10, x * S); g(20, y * S); g(30, 0); g(40, r * S); g(50, startDeg); g(51, endDeg)
}
const text = (layer, x, y, height, value) => {
  g(0, 'TEXT'); g(8, layer); g(10, x * S); g(20, y * S); g(30, 0); g(40, height * S); g(1, value); g(7, 'STANDARD')
}

// 外框 120 x 90（×S）
const halfW = 60
const halfH = 45
line('OUTLINE', -halfW, -halfH, halfW, -halfH)
line('OUTLINE', halfW, -halfH, halfW, halfH)
line('OUTLINE', halfW, halfH, -halfW, halfH)
line('OUTLINE', -halfW, halfH, -halfW, -halfH)

// 同心圆 + 中心线
circle('OUTLINE', 0, 0, 40)
circle('OUTLINE', 0, 0, 28)
circle('OUTLINE', 0, 0, 14)
line('CENTER', -68, 0, 68, 0)
line('CENTER', 0, -52, 0, 52)

// 6 个均布螺栓孔（半径 34，从 0° 起每 60° 一个）
for (let i = 0; i < 6; i++) {
  const angle = (i * 60 * Math.PI) / 180
  circle('HOLES', 34 * Math.cos(angle), 34 * Math.sin(angle), 5)
}

// 角度弧与标注文字
arc('DIM', 0, 0, 48, 20, 160)
arc('DIM', 0, 0, 48, 200, 340)
text('DIM', -58, 47, 4, 'FLANGE PLATE')
text('DIM', 26, 47, 4, '6 x DIA 10')
text('DIM', 22, 4, 4, 'R40')
text('DIM', 22, -3, 4, 'R28')

g(0, 'ENDSEC')
g(0, 'EOF')

mkdirSync(path.dirname(OUT), { recursive: true })
writeFileSync(OUT, lines.join('\r\n') + '\r\n', 'latin1')
console.log(`[gen-sample] wrote ${path.relative(ROOT, OUT)} (${lines.length / 2} group codes)`)
