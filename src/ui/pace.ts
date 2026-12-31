// 대사가 글자마다 나타나는 빠르기. 사람이 숨을 쉬는 자리(쉼표와 마침표 뒤)에서 잠깐 쉰다. 화면과는 따로다.

/** 보통 빠르기에서 1초에 나타나는 글자 수. */
export const SPEED = 48;
/** 이 글자 뒤의 빈칸은 글자 몇 개만큼 쉰다. */
const REST: Record<string, number> = { ",": 4, ".": 9, "?": 9, "!": 9, "…": 7 };

/** from에서 left만큼(글자 수) 더 나아간 자리. 틱을 어떻게 쪼개도 같은 자리에 닿는다. */
export function typed(text: string, from: number, left: number): number {
  let to = from;
  while (left > 1e-6 && to < text.length) {
    const i = Math.floor(to), cost = text[i] === " " ? (REST[text[i - 1]] ?? 1) : 1, step = Math.min(i + 1 - to, left / cost);
    to = i + 1 - to - step < 1e-6 ? i + 1 : to + step;
    left -= step * cost;
  }
  return to;
}
