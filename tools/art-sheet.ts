// src/art의 그림을 records/art/*.png로 뽑는다. 그림을 고치면 이걸 돌려 눈으로 확인한다.
//   npm run art            전부
//   npm run art -- props   이름에 props가 들어간 시트만
import * as P from "../src/art/props";
import { paintCliff, paintGround } from "../src/art/ground";
import { soilOf } from "../src/render/land";
import { createAmbushSite } from "../src/maps/ambush-site";
import { clearFrame, composite, createFrame, createFx, hex, type FxModule } from "pixelfx";
import * as leafBurst from "../src/art/fx/leaf-burst";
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

const only = process.argv[2];
const sheets: Record<string, () => ReturnType<typeof sheet>> = {
  "props-small": () =>
    sheet(
      [P.tuft(1, 0), P.tuft(2, 0), P.tuft(3, 1), P.tuft(4, 2), P.sack(1), P.arrow(1), P.arrow(2), P.debris(1)].map((s) => ({ pix: s.pix })),
      { zoom: 6, cols: 7 },
    ),
  ground: () => paintGround(soilOf(createAmbushSite()), { x0: 0, z0: 0, x1: 60, z1: 40 }),
  cliff: () => sheet([{ pix: paintCliff() }], { zoom: 6, cols: 1 }),
  "fx-leaves": () => sheet(fxFrames(leafBurst as unknown as FxModule, [0.05, 0.15, 0.3, 0.45, 0.6, 0.7]), { zoom: 4, cols: 3, bg: [30, 50, 34] }),
};

for (const [name, make] of Object.entries(sheets)) {
  if (only && !name.includes(only)) continue;
  const t = performance.now();
  writePNG(`records/art/${name}.png`, make());
  console.log(`records/art/${name}.png  ${(performance.now() - t).toFixed(0)} ms`);
}
