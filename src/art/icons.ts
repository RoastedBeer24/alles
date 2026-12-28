// 가방과 알림에 쓰는 16x16 픽셀 아이콘. 글자 하나가 픽셀 하나다.

const INK: Record<string, string> = {
  k: "#1a1220", s: "#aeb9c4", S: "#eef4f6", d: "#6c7686", g: "#d8a640", G: "#ffe08a", b: "#6e4426", B: "#9d6a3e", r: "#a03a2c", R: "#d85a48", w: "#efe6c4", n: "#96593a", p: "#e0503c", P: "#ff9a7c", c: "#cfe6f4",
};
const ART = {
  longsword: ["..............kk", ".............kSk", "............kSsk", "...........kSsk.", "..........kSsk..", ".........kSsk...", "........kSsk....", ".......kSsk.....", "..kk..kSsk......", "..kgkkSsk.......", "...kgksk........", "...kbgk.........", "..kbBkgk........", ".kbBk.kgk.......", "kgBk...kk.......", "kkk............."],
  scimitar: ["................", ".........kkkkk..", ".......kkSSSSsk.", "......kSSssssnk.", ".....kSssskkkk..", "....kSssnk......", "....kSssk.......", "...kSsnk........", "...kSssk........", "...kSsk.........", "..kksskk........", "..kbbbbk........", "...kBbk.........", "...kBbk.........", "...kbbk.........", "....kk.........."],
  greatsword: ["...........kkkk.", "..........kSSssk", ".........kSSsssk", "........kSSssndk", ".......kSSsssdk.", "......kSSsssdk..", ".....kSSssndk...", "....kSSsssdk....", ".kk.kSsssdk.....", ".kgkkSssdk......", "..kggksdk.......", "...kggkk........", "..kbBkgk........", ".kbBk.kgk.......", "kgBk...kk.......", "kkk............."],
  chain: ["...kkk....kkk...", "..kssdkkkkssdk..", ".ksSsdsdsdsSsdk.", "ksdsdsdsdsdsdsdk", "kdsdkdsdsdskdsdk", "ksdk.ksdsdk.ksdk", ".kk..kdsdsk..kk.", ".....ksdsdk.....", ".....kdsdsk.....", ".....ksdsdk.....", ".....kbbgbk.....", ".....kdsdsk.....", "....kdsdsdsk....", "....ksdsdsdk....", "....kdkdskdk....", ".....k.kk.k....."],
  splint: ["...kkk....kkk...", "..kSSskkkkSSsk..", ".kSssdSSSSdSssk.", ".kssdkssssdkssdk", ".kddkkddddk.kddk", "..kk.kSSSSk..kk.", ".....kssnsk.....", ".....kddddk.....", ".....kSSSSk.....", ".....kssssk.....", ".....kbggbk.....", "....kSSkSSSk....", "....kssksnsk....", "....kddkdddk....", "....kssksssk....", ".....kk.kkk....."],
  fang: ["....kkkkkkkk....", "...kbkkkkkkbk...", "..kbk......kbk..", "..kbk......kbk..", "..kbk......kbk..", "...kbk....kbk...", "...kbkk..kkbk...", "....kbgkkgbk....", ".....kgGGgk.....", "....kkkggkkk....", "....kwwkkwwk....", "....kSwkkSwk....", "....kSwkkSwk....", ".....kwkkwk.....", ".....kSk.kk.....", "......k........."],
  potion: ["................", "......kkkk......", "......kBbk......", "......kkkk......", "......kcck......", "......kcck......", ".....kkcckk.....", "....kccccSck....", "...kcppppPSck...", "...kpppppPPpk...", "..kppppppppPpk..", "..kppppppppppk..", "..krpppppppprk..", "...krpppppprk...", "....krrrrrrk....", ".....kkkkkk....."],
  gold: ["................", "................", ".......kkkk.....", "......kGGGgk....", ".....kGgkkGgk...", ".....kGgkkGgk...", "......kGGggk....", "..kkkkkkkkkk....", ".kGGGgkkGGGgk...", "kGgkkGgkGkkGgk..", "kGgkkGgkGkkGgk..", ".kGGggkkGGggkkk.", "..kkkkk.kkkkkGgk", ".......kGGGggggk", "........kkkkkkk.", "................"],
} as const;
export type IconName = keyof typeof ART;

/** 아이콘 하나를 새 캔버스에 그린다. scale은 픽셀 하나의 크기. */
export function icon(name: IconName, scale = 3): HTMLCanvasElement {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = c.height = 16 * scale;
  c.className = "icon";
  ART[name].forEach((row, y) => [...row].forEach((k, x) => k !== "." && ((g.fillStyle = INK[k]), g.fillRect(x * scale, y * scale, scale, scale))));
  return c;
}
