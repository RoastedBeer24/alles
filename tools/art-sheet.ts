// src/art의 그림을 records/art/*.png로 뽑는다. 그림을 고치면 이걸 돌려 눈으로 확인한다.
//   npm run art            전부
//   npm run art -- props   이름에 props가 들어간 시트만
import * as P from "../src/art/props";
import { heroFrames } from "../src/art/hero";
import { paintCliff, paintGround } from "../src/art/ground";
import { createAmbushSite } from "../src/maps/ambush-site";
import { clearFrame, composite, createFrame, createFx, hex, type FxModule } from "pixelfx";
import * as wreckFire from "../src/art/fx/wreck-fire";
import { makePix } from "../src/art/pix";
import { sheet, writePNG } from "./png";

/** 직접 만든 이펙트를 시간 순서대로 몇 장 뽑는다. */
function fxFrames(mod: FxModule, times: number[]) {
  const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin;
  const fx = createFx(mod), frame = createFrame(w, h, -ox, -oy);
  let t = 0;
  return times.map((at) => {
    while (t < at) {
      fx.update(1 / 30);
      t += 1 / 30;
    }
    clearFrame(frame);
    fx.draw(frame);
    const pix = makePix(w, h);
    composite(frame, pix.data, hex("#1a1d2c"));
    return { pix };
  });
}

/** 주인공의 모든 동작. 끝에 크기 비교용 상자와 통을 둔다. */
function hero() {
  return sheet([...heroFrames().map((pix) => ({ pix })), { pix: P.crate(1).pix }, { pix: P.barrel(1).pix }], { zoom: 8, cols: 14, pad: 2 });
}

const only = process.argv[2];
const sheets: Record<string, () => ReturnType<typeof sheet>> = {
  "props-trees": () => sheet([P.broadleaf(1), P.broadleaf(2), P.broadleaf(3, true), P.broadleaf(4, true), P.pine(1), P.pine(2), P.pine(3)].map((s) => ({ pix: s.pix })), { zoom: 4, cols: 7 }),
  "props-small": () =>
    sheet(
      [P.bush(1), P.bush(2, true), P.tuft(1, 0), P.tuft(2, 0), P.tuft(3, 1), P.tuft(4, 2), P.rock(1, 22), P.rock(2, 30, true), P.rock(3, 40), P.rock(4, 16), P.stump(1), P.log(1), P.crate(1), P.crate(2), P.barrel(1), P.barrel(2, true), P.sack(1), P.arrow(1), P.arrow(2), P.debris(1), P.signpost()].map((s) => ({ pix: s.pix })),
      { zoom: 6, cols: 7 },
    ),
  ground: () => paintGround(createAmbushSite()),
  cliff: () => sheet([{ pix: paintCliff() }], { zoom: 6, cols: 1 }),
  "fx-wreck-fire": () => sheet(fxFrames(wreckFire as unknown as FxModule, [0.1, 0.5, 0.9, 1.4, 2.0, 2.6]), { zoom: 3, cols: 3, bg: [10, 10, 16] }),
  hero,
  "props-wagon": () => sheet([P.wagon(1), P.wagon(2)].map((s) => ({ pix: s.pix })), { zoom: 5, cols: 2 }),
};

for (const [name, make] of Object.entries(sheets)) {
  if (only && !name.includes(only)) continue;
  const t = performance.now();
  writePNG(`records/art/${name}.png`, make());
  console.log(`records/art/${name}.png  ${(performance.now() - t).toFixed(0)} ms`);
}
