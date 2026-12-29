// 화면 위 UI의 크기. 글자와 창은 1080 높이의 화면에 맞춰 px로 적혀 있어, 큰 모니터에서는 작아진다.
// 그래서 높은 화면에서는 UI 전체를 CSS zoom으로 함께 키운다. 창 안의 자리는 모두 이 배율로 나눈 px로 센다.

/** 화면의 크기와 설정에서 고른 크기로 배율을 정한다. 창이 잘릴 만큼은 키우지 않는다. */
export function scaleFor(w: number, h: number, want: number): number {
  const own = h <= 1100 ? 1 : Math.max(1, Math.min(h / 1000, w / 1700)), room = Math.max(1, Math.min(h / 720, w / 1200));
  return Math.round(Math.min(own * want, room) * 100) / 100;
}

export const ui = {
  k: 1,
  want: 1,
  /** 폰의 시험 조작에서는 키우지 않는다. */
  fixed: false,
  /** 배율로 나눈 화면의 크기. */
  get w(): number {
    return innerWidth / ui.k;
  },
  get h(): number {
    return innerHeight / ui.k;
  },
  /** 마우스의 자리를 UI의 자리로. */
  at(p: { x: number; y: number }): { x: number; y: number } {
    return { x: p.x / ui.k, y: p.y / ui.k };
  },
  set(want: number): void {
    if (want === ui.want) return;
    ui.want = want;
    fit();
    // 자리를 px로 적어 둔 창이 새 배율로 다시 앉는다
    dispatchEvent(new Event("resize"));
  },
};

function fit(): void {
  ui.k = ui.fixed ? 1 : scaleFor(innerWidth, innerHeight, ui.want);
  document.documentElement.style.setProperty("--k", String(ui.k));
}
/** 창보다 먼저 듣도록 맨 처음에 부른다. */
export function startScale(fixed: boolean, want: number): void {
  Object.assign(ui, { fixed, want });
  fit();
  addEventListener("resize", fit);
}
