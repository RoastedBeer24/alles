// 지도에 찍는 9x9 픽셀 표시. 글자 하나가 픽셀 하나이고, 둘레에 검은 테두리를 두른다.

import type { SpotIcon } from "../sim/map";

const INK: Record<string, string> = { w: "#efe6c4", g: "#f0b424", G: "#ffe08a", b: "#8d623c", B: "#be905a", r: "#d85a48", R: "#ff9a7c", s: "#8a878b", S: "#c9c4bc", c: "#56a2b4", C: "#a9dcdc", k: "#1a1220", o: "#96593a" };
const ART: Record<SpotIcon | "goal" | "gate" | "told" | "rumor", string[]> = {
  house: ["....r....", "...rRr...", "..rRrRr..", ".rRrRrRr.", "rRrRrRrRr", ".wwwwwww.", ".wwkkwgw.", ".wwkkwww.", ".wwkkwww."],
  tent: ["....w....", "....w....", "...wBw...", "...wBw...", "..wBkBw..", "..wBkBw..", ".wBkkkBw.", ".wBkkkBw.", "wBBkkkBBw"],
  cave: [".........", "...sss...", "..sSSSs..", ".sSkkkSs.", ".SkkkkkS.", "sSkkkkkSs", "sSkkkkkSs", "sSkkkkkSs", "ssssssss."],
  grave: ["....w....", "....w....", "..wwwww..", "....w....", "....w....", "....w....", "....w....", "..sssss..", ".sssssss."],
  shrine: ["....g....", "...gGg...", "....g....", "..wwwww..", ".wwwwwww.", "..w.w.w..", "..w.w.w..", "..w.w.w..", ".wwwwwww."],
  stone: ["...SS....", "..SSSs...", "..SSss...", "..SSss.S.", ".SSSss.Ss", ".SSsss.Ss", ".SSsssSSs", ".SSsssSss", "sssssssss"],
  tower: ["S.S.S.S..", "SSSSSSs..", ".SSkSs...", ".SSkSs...", ".SSSSs...", ".SSSss...", ".SSSs....", "SSSSss.s.", "SSSSsssss"],
  water: [".........", ".cc...cc.", "c..c.c..c", "....c....", ".CC...CC.", "C..C.C..C", "....C....", ".cc...cc.", "c..ccc..c"],
  wreck: [".........", "...bbbb..", ".bbBBBBb.", "bBBBBBBb.", ".bbbbbb..", "..o...o..", ".ok.oo.k.", "..o...o..", "........."],
  fight: ["w.......w", "ww.....ww", ".ww...ww.", "..ww.ww..", "...www...", "..ww.ww..", "gww...wwg", ".gg...gg.", "g.g...g.g"],
  den: ["..s...s..", "..s...s..", "s.s...s.s", "s..sss..s", "..sssss..", ".sssssss.", ".sssssss.", ".sss.sss.", "..s...s.."],
  sign: ["....b....", "bBBBBBB..", "bBBBBBBB.", "bBBBBBB..", "....b....", "....b....", "....b....", "....b....", "...bbb..."],
  wheel: ["...BBB...", ".BB.B.BB.", ".B..B..B.", "B..BBB..B", "BBBBbBBBB", "B..BBB..B", ".B..B..B.", ".BB.B.BB.", "...BBB..."],
  cell: ["sssssssss", "s.s.s.s.s", "s.s.s.s.s", "s.s.s.s.s", "sssssssss", "s.s.sgs.s", "s.s.s.s.s", "s.s.s.s.s", "sssssssss"],
  gold: [".........", "...ggg...", "..gGGGg..", "..gGgGg..", ".ggGGGgg.", "gGggggGGg", "gGGgGGGgg", "gGGgGGGGg", ".ggg.ggg."],
  goal: ["....g....", "...gGg...", "..gGGGg..", ".gGGkGGg.", "gGGGkGGGg", ".gGGGGGg.", "..gGkGg..", "...gGg...", "....g...."],
  told: ["..r...r..", ".rRr.rRr.", "..rRrRr..", "...rRr...", "..rRrRr..", ".rRr.rRr.", "..r...r..", ".........", "........."],
  rumor: ["..ggggg..", ".gGgggGg.", ".gg...gg.", "......gg.", "....ggg..", "....gg...", ".........", "....gg...", "....gg..."],
  gate: ["....C....", "...CCC...", "..CCCCC..", ".CC.C.CC.", "....C....", "....C....", "....C....", "....C....", "........."],
};
export type MarkName = keyof typeof ART;

const made = new Map<string, HTMLCanvasElement>();
/** 테두리까지 11x11인 그림. dim이면 색을 죽인다. */
export function markOf(name: MarkName, dim = false): HTMLCanvasElement {
  const key = `${name}${dim}`, was = made.get(key);
  if (was) return was;
  const c = document.createElement("canvas"), g = c.getContext("2d")!, rows = ART[name], on = (x: number, y: number) => x >= 0 && y >= 0 && x < 9 && y < 9 && (rows[y][x] ?? ".") !== ".";
  c.width = c.height = 11;
  for (let y = -1; y <= 9; y++)
    for (let x = -1; x <= 9; x++) {
      const at = on(x, y) ? INK[rows[y][x]] : [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => on(x + i, y + j))) ? "#0e0b14" : "";
      if (at) (g.fillStyle = at), g.fillRect(x + 1, y + 1, 1, 1);
    }
  if (dim) (g.globalCompositeOperation = "source-atop"), (g.fillStyle = "rgba(14,11,20,0.45)"), g.fillRect(0, 0, 11, 11);
  made.set(key, c);
  return c;
}
