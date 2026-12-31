// 설정: 조작 배정, 소리, 화면. 이 브라우저에만 저장한다. 게임의 결과에는 영향을 주지 않는다.

import { josa } from "../story/say";

export type Act =
  | "up" | "down" | "left" | "right" | "run" | "roll" | "jump" | "sneak"
  | "attack" | "parry" | "skill1" | "skill2" | "skill3" | "skill4" | "skill5" | "skill6" | "skill7" | "skill8" | "skill9" | "skill10" | "bonus" | "shove" | "grab" | "flask" | "pebble" | "potion" | "vial" | "hurl" | "leap" | "knack" | "draw" | "mercy"
  | "order" | "swap" | "swapBack" | "interact" | "bag" | "map" | "quests" | "log" | "rest" | "camp" | "restart";

/** 조작 목록: 이름, 처음 배정된 키, 설명. 키가 비어 있으면 배정하지 않은 것이다. */
export const ACTS: Record<Act, { name: string; key: string; group: "이동" | "전투" | "모험" }> = {
  up: { name: "위로", key: "KeyW", group: "이동" },
  left: { name: "왼쪽으로", key: "KeyA", group: "이동" },
  down: { name: "아래로", key: "KeyS", group: "이동" },
  right: { name: "오른쪽으로", key: "KeyD", group: "이동" },
  run: { name: "달리기 (누르고 있기)", key: "Shift", group: "이동" },
  roll: { name: "구르기 (따로 둘 때)", key: "", group: "이동" },
  jump: { name: "점프", key: "Space", group: "이동" },
  sneak: { name: "은신", key: "KeyC", group: "이동" },
  attack: { name: "공격", key: "Mouse0", group: "전투" },
  parry: { name: "받아치기 (반응)", key: "Mouse2", group: "전투" },
  skill1: { name: "기술 1", key: "Digit1", group: "전투" },
  skill2: { name: "기술 2", key: "Digit2", group: "전투" },
  skill3: { name: "기술 3", key: "Digit3", group: "전투" },
  skill4: { name: "기술 4", key: "Digit4", group: "전투" },
  skill5: { name: "기술 5", key: "Digit5", group: "전투" },
  skill6: { name: "기술 6", key: "Digit6", group: "전투" },
  skill7: { name: "기술 7", key: "Digit7", group: "전투" },
  skill8: { name: "기술 8", key: "Digit8", group: "전투" },
  skill9: { name: "기술 9", key: "Digit9", group: "전투" },
  skill10: { name: "기술 10", key: "Digit0", group: "전투" },
  bonus: { name: "보조 기술", key: "KeyE", group: "전투" },
  shove: { name: "밀기", key: "KeyV", group: "전투" },
  grab: { name: "들기 · 던지기", key: "KeyG", group: "전투" },
  flask: { name: "화염병 꺼내기", key: "KeyH", group: "전투" },
  pebble: { name: "돌멩이 줍기", key: "KeyN", group: "모험" },
  potion: { name: "회복 물약", key: "KeyQ", group: "전투" },
  leap: { name: "도약", key: "KeyY", group: "이동" },
  knack: { name: "직업의 재주", key: "KeyU", group: "모험" },
  vial: { name: "물약 던지기 (꺼내기)", key: "KeyI", group: "전투" },
  hurl: { name: "무기 던지기 (고쳐 쥐기)", key: "KeyO", group: "전투" },
  draw: { name: "무기 뽑기 · 넣기", key: "KeyX", group: "전투" },
  mercy: { name: "살려 두기 (켜고 끄기)", key: "KeyK", group: "전투" },
  order: { name: "지시 (길게: 휠)", key: "KeyZ", group: "전투" },
  swapBack: { name: "조종: 앞 사람", key: "PageUp", group: "모험" },
  swap: { name: "조종: 다음 사람", key: "PageDown", group: "모험" },
  interact: { name: "상호작용 (길게: 휠)", key: "KeyF", group: "모험" },
  bag: { name: "가방", key: "Tab", group: "모험" },
  map: { name: "지도", key: "KeyM", group: "모험" },
  quests: { name: "임무 기록", key: "KeyJ", group: "모험" },
  log: { name: "지난 대화", key: "KeyL", group: "모험" },
  rest: { name: "짧은 휴식", key: "KeyT", group: "모험" },
  camp: { name: "야영지로 · 돌아가기", key: "KeyB", group: "모험" },
  restart: { name: "쓰러지면 되돌리기", key: "KeyR", group: "모험" },
};
const IDS = Object.keys(ACTS) as Act[];

export interface Options {
  volume: number;
  muted: boolean;
  /** 말소리의 크기 (0..1)와 켜기. */
  voice: number;
  voiced: boolean;
  /** 대화의 글이 나타나는 빠르기. 1이 보통이고, 0이면 한꺼번에 나온다. */
  pace: number;
  /** 놀기 시작할 때 전체 화면으로 바꾼다. */
  full: boolean;
  /** 렌더 해상도 배율. */
  scale: number;
  /** 글자와 창의 크기 (scale.ts). */
  size: number;
  /** 대화와 내레이션의 글자만 따로 키운다 (party.css의 --w). */
  words: number;
  post: boolean;
  /** 화면 흔들림의 세기 (0..1). */
  shake: number;
  /** 적의 공격 예고선의 진하기. */
  danger: number;
  /** 피해 숫자 아래에 주사위 눈을 적는다. */
  dice: boolean;
  fps: boolean;
  help: boolean;
  /** 처음 하는 사람을 위한 도움말 (guide.ts). */
  guide: boolean;
  /** 오른쪽 위의 작은 지도. */
  minimap: boolean;
  /** 달리기 키를 짧게 누르면 구른다. */
  tapRoll: boolean;
  /** 싸우지 않을 때는 늘 달린다. 달리기 키를 누르고 있으면 걷는다. */
  dash: boolean;
  /** 카메라의 거리. 1이 보통이고 클수록 멀다. 마우스 휠로도 바뀐다. */
  view: number;
  /** 혼자 할 때 다른 창으로 나가면 멈춘다 (away.ts). */
  away: boolean;
  /** 광역 주문과 폭발이 일행도 다치게 한다. */
  friendly: boolean;
  /** 둘만의 밤 장면을 짧은 말로 넘긴다. */
  tame: boolean;
}
/** 손가락으로 하는 기기인가. 시험용 터치 조작(touch.ts)을 켤지 정한다. PC에서도 주소에 ?touch를 붙이면 켜진다. */
export const TOUCH = typeof window !== "undefined" && (matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch"));
/** 폰은 그래픽이 약하므로 가볍게 시작한다. 설정에서 올릴 수 있다. */
const DEFAULTS: Options = { volume: 1, muted: false, voice: 0.7, voiced: true, pace: 1, full: false, scale: TOUCH ? 0.75 : 1, size: 1, words: 1, post: !TOUCH, shake: 1, danger: 1, dice: true, fps: false, help: true, guide: true, minimap: true, tapRoll: true, dash: false, view: 1, away: true, friendly: true, tame: false };
/** 카메라를 당기고 물릴 수 있는 끝. */
export const VIEW = { near: 0.7, far: 1.25 };
/** 터치에서 키 대신 부르는 단추의 이름. */
const TAPS: Partial<Record<Act, string>> = { attack: "공격", parry: "받아치기", interact: "행동", shove: "행동(길게)", grab: "행동", flask: "화염병", potion: "물약", order: "지시", swap: "초상화", swapBack: "초상화", bag: "가방", restart: "아래", log: "지난 대화" };
const STORE = "alles.settings.1";

/** 좌우 Shift는 하나로 친다. */
export const codeOf = (code: string): string => (code.startsWith("Shift") ? "Shift" : code);
/** 키의 이름. */
export function keyName(code: string): string {
  const named: Record<string, string> = {
    "": "없음", Mouse0: "왼쪽 클릭", Mouse1: "휠 클릭", Mouse2: "오른쪽 클릭", Mouse3: "마우스 4", Mouse4: "마우스 5",
    PageUp: "PgUp", PageDown: "PgDn", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", BracketLeft: "[", BracketRight: "]", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backslash: "\\", Minus: "-", Equal: "=", Backquote: "`",
  };
  return named[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "숫자판 ");
}

/** 한글로 읽었을 때 받침이 있는 키. 나머지는 받침 없이 끝난다 (에프, 시프트, 스페이스). */
const READ: Record<string, string> = { L: "엘", M: "엠", N: "엔", R: "알", 0: "영", 1: "일", 3: "삼", 6: "육", 7: "칠", 8: "팔", Tab: "탭", PgUp: "업", PgDn: "다운", CapsLock: "락", Home: "홈", ";": "론" };
/** 키 이름 뒤의 조사만: "M" → "으로", "R" → "로", "F" → "로". */
export function keyJosa(name: string, shut: string, open: string): string {
  const read = READ[name] ?? READ[name.length > 1 ? name.slice(-1) : ""] ?? name;
  return josa(read, shut, open).slice(read.length);
}

export class Settings {
  readonly binds = {} as Record<Act, string>;
  readonly opt: Options = { ...DEFAULTS };
  private watchers: (() => void)[] = [];
  /** 저장이 막힌 곳이면 false. 그때는 창을 닫을 때까지만 남는다. */
  kept = true;

  constructor() {
    this.resetKeys(false);
    try {
      const raw = JSON.parse(localStorage.getItem(STORE) ?? "{}") as { binds?: Record<string, unknown>; opt?: Record<string, unknown> };
      for (const a of IDS) if (typeof raw.binds?.[a] === "string") this.binds[a] = raw.binds[a] as string;
      // 화염병이 쓰던 G는 들기와 던지기의 것이 되었다. 따로 바꾸지 않았으면 H로 옮긴다
      if (raw.binds && typeof raw.binds.grab !== "string" && this.binds.flask === "KeyG") raw.binds.flask = this.binds.flask = IDS.some((a) => a !== "flask" && this.binds[a] === "KeyH") ? "" : "KeyH";
      // 가방이 I에서 Tab으로, 조종 바꾸기가 Tab에서 PgUp과 PgDn으로 옮겼다. 따로 바꾸지 않은 것만 따라간다
      if (raw.binds && typeof raw.binds.swapBack !== "string")
        for (const [a, was] of [["swap", "Tab"], ["bag", "KeyI"]] as [Act, string][])
          if (this.binds[a] === was && !IDS.some((q) => q !== a && raw.binds![q] === ACTS[a].key)) raw.binds[a] = this.binds[a] = ACTS[a].key;
      // 나중에 생긴 조작의 처음 키를 이미 다른 데 쓰고 있으면 비워 둔다
      if (raw.binds) for (const a of IDS) if (typeof raw.binds[a] !== "string" && IDS.some((q) => q !== a && raw.binds![q] === this.binds[a])) this.binds[a] = "";
      for (const k of Object.keys(DEFAULTS) as (keyof Options)[]) {
        const v = raw.opt?.[k];
        if (typeof v === typeof DEFAULTS[k] && (typeof v !== "number" || (v >= 0 && v <= 2))) (this.opt as unknown as Record<string, unknown>)[k] = v;
      }
    } catch {
      this.kept = false;
    }
  }

  /** 바뀔 때마다 부른다. 등록할 때도 한 번 부른다. */
  watch(fn: () => void): void {
    this.watchers.push(fn);
    fn();
  }

  private changed(): void {
    try {
      localStorage.setItem(STORE, JSON.stringify({ binds: this.binds, opt: this.opt }));
    } catch {
      this.kept = false;
    }
    for (const w of this.watchers) w();
  }

  set<K extends keyof Options>(k: K, v: Options[K]): void {
    this.opt[k] = v;
    this.changed();
  }

  /** 키를 배정한다. 이미 쓰던 조작이 있으면 서로 맞바꾸고 그 조작을 돌려준다. */
  bind(act: Act, code: string): Act | null {
    const other = code ? IDS.find((a) => a !== act && this.binds[a] === code) ?? null : null;
    if (other) this.binds[other] = this.binds[act];
    this.binds[act] = code;
    this.changed();
    return other;
  }

  resetKeys(tell = true): void {
    for (const a of IDS) this.binds[a] = ACTS[a].key;
    if (tell) this.changed();
  }

  key(act: Act): string {
    return TOUCH ? (TAPS[act] ?? "") : keyName(this.binds[act]);
  }
  /** "R 키로", 터치에서는 "가방 단추로". */
  by(act: Act): string {
    return `${this.key(act)} ${TOUCH ? "단추로" : "키로"}`;
  }

  /** 키 이름에 조사를 붙인다: "M으로", "R로". */
  with(act: Act, shut: string, open: string): string {
    return this.key(act) + keyJosa(this.key(act), shut, open);
  }

  /** 좁은 자리에 적는 짧은 이름. */
  short(name: string): string {
    return name.replace("왼쪽 클릭", "좌클릭").replace("오른쪽 클릭", "우클릭");
  }

  /** 구르기에 누를 키. */
  get rollKey(): string {
    return this.binds.roll || !this.opt.tapRoll ? this.key("roll") : this.key("run");
  }
}
export const settings = new Settings();
