// 설정 창(Esc): 조작 배정, 소리, 화면. 혼자 할 때는 열어 둔 동안 게임이 멈춘다.

import { ACTS, type Act, codeOf, type Options, settings, TOUCH, VIEW } from "./settings";
import { guess, MODELS, type Muse } from "./muse";
import { fullscreen, onShield, wide, widens } from "./shield";
import { TOUCH_GUIDE } from "./touch";

const money = (v: number): string => (v < 0.01 ? `${(v * 100).toFixed(2)}센트` : `${v.toFixed(2)}달러`);

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
};
type Tab = "조작" | "놀이" | "소리" | "화면" | "AI" | "함께";
/** 함께하기의 지금 모습. */
export interface RoomState {
  role: "solo" | "host" | "guest";
  code: string;
  /** 열린 통로: 어디서 들어올 수 있는가. */
  ways: string[];
  /** 함께하는 사람들의 이름. 들어가 있으면 판을 연 사람. */
  names: string[];
}

export class Menu {
  readonly root = el("div", "menu");
  private box = el("div", "panel sheet");
  open = false;
  private tab: Tab = "조작";
  /** 새 키를 기다리는 조작. */
  private asking: Act | null = null;
  private note = "";
  /** 게임 중일 때만 "메인 화면으로"가 보인다. */
  playing = false;
  onHome: () => void = () => {};
  /** 진행이 언제 저장됐는지 알리는 한 줄. */
  saved: () => string = () => "";
  onRestore: () => void = () => {};
  room = { state: (): RoomState => ({ role: "solo", code: "", ways: [], names: [] }), open: () => {}, close: () => {} };
  private sure = false;
  onToggle: (open: boolean) => void = () => {};
  /** 저장하지 않는 시험용 표시. */
  solids = { get: () => false, set: (_on: boolean) => {} };

  private heard = "";
  private waiting = false;

  constructor(private muse: Muse) {
    this.root.append(this.box);
    this.box.setAttribute("role", "dialog");
    this.box.setAttribute("aria-label", "설정");
    this.root.addEventListener("pointerdown", (e) => e.target === this.root && !this.asking && this.toggle(false));
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    // 키를 기다리는 동안에는 무엇보다 먼저 받는다
    window.addEventListener("keydown", (e) => {
      if (!this.open) return;
      if (this.asking) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.code === "Escape") return this.ask(null);
        if (e.code === "Backspace" || e.code === "Delete") return this.take("");
        if (/^(Control|Alt|Meta)/.test(e.code) || !e.code) return this.ask(this.asking, "Ctrl, Alt, 윈도우 키는 브라우저가 먼저 쓰므로 배정할 수 없다");
        this.take(codeOf(e.code));
      } else if (e.code === "Escape") {
        e.stopImmediatePropagation();
        this.toggle(false);
      }
    }, true);
    onShield(() => this.open && !this.asking && this.tab === "화면" && this.draw());
    window.addEventListener("mousedown", (e) => {
      if (!this.open || !this.asking) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.take(`Mouse${e.button}`);
    }, true);
    // 단추를 배정하려고 누른 클릭이 창 안의 다른 단추를 누르지 않게 한다
    window.addEventListener("click", (e) => {
      if (!this.swallow) return;
      this.swallow = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    }, true);
  }
  private swallow = false;

  toggle(on = !this.open): void {
    this.open = on;
    this.asking = null;
    this.note = "";
    this.sure = false;
    this.root.classList.toggle("on", on);
    if (this.tab === "함께" && !this.playing) this.tab = "조작";
    if (on) this.draw(), this.box.querySelector<HTMLElement>(".tabs button.on")?.focus();
    this.onToggle(on);
  }

  /** 손님이 들고 나면 다시 그린다. */
  refresh(): void {
    if (this.open && this.tab === "함께") this.draw();
  }

  /** 함께하기: 방을 열고 번호를 알려 준다. */
  private together(body: HTMLElement): void {
    const s = this.room.state(), act = (text: string, f: () => void) => {
      const b = el("button", "wide", text);
      b.addEventListener("click", () => (f(), this.draw()));
      return b;
    };
    if (s.role === "solo")
      return void body.append(el("p", "say", "방을 열면 친구 셋까지 자기 캐릭터를 데리고 이 판에 들어올 수 있다. 짐과 동료, 이야기는 함께 쓰고, 경험치는 똑같이 받는다. 일행은 넷까지라, 자리가 모자라면 동료가 야영지에서 기다렸다가 빈자리가 나면 돌아온다."), act("방 열기", () => this.room.open()));
    if (s.role === "guest") return void body.append(el("p", "say", `${s.names[0] ?? "다른 사람"}의 판에 함께하고 있다. ${s.names.length > 1 ? `${s.names.slice(1).join(", ")}도 함께다. ` : ""}진행은 판을 연 사람에게 저장되고, 같은 캐릭터로 다시 들어오면 이어진다.`));
    const code = el("div", "code"), num = el("output", "", `${s.code.slice(0, 3)} ${s.code.slice(3)}`), copy = el("button", "", "복사");
    num.setAttribute("aria-label", `방 번호 ${s.code}`);
    copy.addEventListener("click", () => void navigator.clipboard?.writeText(s.code).then(() => (copy.textContent = "복사했다"), () => (copy.textContent = "복사할 수 없다")));
    code.append(num, copy);
    const where = [...(s.ways.includes("같은 브라우저") ? ["이 브라우저의 다른 창"] : []), ...(s.ways.includes("아티팩트") ? ["이 페이지를 연, 로그인한 다른 기기"] : []), ...(s.ways.includes("인터넷") ? ["초대받은 친구의 PC"] : [])];
    body.append(
      el("p", "say", "들어올 사람은 메인 화면의 \"친구의 판에 들어가기\"에서 이 번호를 적는다."), code,
      el("p", "say", s.names.length ? `함께하는 사람: ${s.names.join(", ")}` : "아직 들어온 사람이 없다."),
      el("p", "hint", where.length ? `지금 들어올 수 있는 곳: ${where.join(", ")}` : "통로를 여는 중이다."),
      act("방 닫기", () => this.room.close()),
    );
  }

  /** AI: 동료의 한마디. 열쇠는 넣은 뒤로 다시 보여 주지 않는다. */
  private wit(body: HTMLElement, guest: boolean): void {
    const m = this.muse, key = el("input", "key"), save = el("button", "wide", "넣기"), row = el("div", "opt"), pick = el("span", "pick"), models = el("div", "opt"), now = MODELS.find((q) => q.id === m.model)!;
    body.append(
      el("p", "say", "동료들은 길을 걷다가, 힘든 싸움을 끝내고, 쉬고 일어나서 한마디씩 한다. 자기 Claude API 키를 넣으면 그 한마디를 그때의 형편에 맞게 새로 말한다. 대화와 판정, 이야기에는 쓰지 않으며, 키가 없어도 써 둔 말이 그대로 나온다."),
      ...(guest ? [el("p", "hint", "지금은 친구의 판이다. 여기서는 방을 연 사람의 설정이 쓰인다.")] : []),
    );
    if (m.mark) {
      const drop = el("button", "", "키 지우기");
      drop.addEventListener("click", () => (m.setKey(""), (this.heard = ""), this.draw()));
      row.append(el("span", "", `키 ${m.mark}`), drop);
      body.append(this.row("동료의 한마디에 AI 쓰기", this.box2(m.on, (on) => (m.setOn(on), this.draw()))), row);
    } else {
      key.type = "text";
      key.spellcheck = false;
      key.autocomplete = "off";
      key.placeholder = "sk-ant-…";
      key.setAttribute("aria-label", "Claude API 키");
      const put = () => key.value.trim() && (m.setKey(key.value), this.draw());
      save.addEventListener("click", put);
      key.addEventListener("keydown", (e) => (e.stopPropagation(), e.key === "Enter" ? put() : e.key === "Escape" && this.toggle(false)));
      row.append(key, save);
      body.append(row);
    }
    models.append(el("span", "", "모델"), pick);
    models.firstElementChild!.append(el("small", "", `${now.say}. 한마디에 약 ${money(guess(m.model))}`));
    for (const q of MODELS) {
      const b = el("button", q.id === m.model ? "on" : "", q.name);
      b.setAttribute("aria-pressed", String(q.id === m.model));
      b.addEventListener("click", () => (m.setModel(q.id), this.draw()));
      pick.append(b);
    }
    body.append(models);
    if (m.mark) {
      const t = el("button", "wide", this.waiting ? "생각하는 중…" : "한마디 들어 보기"), say = el("p", "say", this.heard);
      t.disabled = this.waiting;
      t.addEventListener("click", () => {
        this.waiting = true;
        this.draw();
        void m.sample().then((v) => {
          this.waiting = false;
          this.heard = v ? `비스트라: "${v}"` : m.trouble || "쓸 만한 말이 오지 않았다. 게임에서는 이럴 때 써 둔 말이 나온다.";
          if (this.open && this.tab === "AI") this.draw();
        });
      });
      say.setAttribute("aria-live", "polite");
      body.append(t, say);
      if (m.trouble && m.trouble !== this.heard) body.append(el("p", "hint", m.trouble));
      if (m.asked) body.append(el("p", "hint", `창을 연 뒤로 ${m.asked}번 물었고, 약 ${money(m.spent)}를 썼다.`));
    }
    body.append(el("p", "hint", "키는 이 브라우저에만 남는다. 저장된 진행에도, 함께하는 친구에게도 가지 않는다. 공용 PC에서는 넣지 않는다. 켜 두면 동료의 말투와 지금 있는 곳, 다친 사람 같은 형편이 Anthropic에 보내지고(지은 캐릭터 이름은 빼고), 요금은 키의 주인에게 나온다."));
  }

  private ask(act: Act | null, note = ""): void {
    this.asking = act;
    this.note = note;
    this.draw();
  }

  private take(code: string): void {
    const act = this.asking!, other = settings.bind(act, code);
    this.swallow = code === "Mouse0";
    if (this.swallow) setTimeout(() => (this.swallow = false), 400);
    this.ask(null, other ? `${ACTS[other].name}에 쓰던 키라서 서로 바꾸었다` : "");
    this.box.querySelector<HTMLElement>(`[data-act=${act}]`)?.focus();
  }

  private draw(): void {
    const head = el("div", "head"), tabs = el("div", "tabs"), body = el("div", "body"), close = el("button", "close", "닫기");
    close.addEventListener("click", () => this.toggle(false));
    for (const t of ["조작", "놀이", "소리", "화면", "AI", ...(this.playing ? ["함께"] : [])] as Tab[]) {
      const b = el("button", t === this.tab ? "on" : "", t);
      b.addEventListener("click", () => {
        this.tab = t;
        this.ask(null);
        this.box.querySelector<HTMLElement>(".tabs button.on")?.focus();
      });
      tabs.append(b);
    }
    head.append(tabs, close);
    const guest = this.playing && this.room.state().role === "guest";
    if (this.tab === "조작") this.keys(body);
    else if (this.tab === "AI") this.wit(body, guest);
    else if (this.tab === "함께") this.together(body);
    else if (this.tab === "놀이")
      body.append(
        ...(TOUCH ? [] : [this.check("다른 창으로 나가면 멈추기", "away", "혼자 할 때만. 함께하는 사람이 있으면 멈추지 않는다")]),
        this.pick("대화의 글자 속도", "pace", [[0.5, "느리게"], [1, "보통"], [2, "빠르게"], [0, "바로"]]),
        this.pick("대화의 글자 크기", "words", [[1, "보통"], [1.15, "크게"], [1.3, "아주 크게"]], "대화와 내레이션, 머리 위의 말, 지난 대화에만 쓴다"),
        this.pick("적의 공격 예고선", "danger", [[0.6, "옅게"], [1, "보통"], [1.7, "진하게"]]),
        this.check("주사위 눈 보이기", "dice", "피해 숫자 아래에 d20의 눈과 방어도를 적는다"),
        this.check("아군 오폭", "friendly", "끄면 우리 편의 광역 주문과 폭발이 일행을 비켜 간다"),
        this.check("밤 장면 넘기기", "tame", "동료와 마음을 나눈 뒤의 밤을 한 줄로 넘긴다. 이야기는 그대로 이어진다"),
        ...(TOUCH ? [] : [this.check("처음 하는 사람을 위한 도움말", "guide", "필요해진 순간에 한 가지씩 알려 준다. 껐다가 켜면 처음부터 다시 알려 준다"), this.check("조작 안내 보이기", "help", "화면 왼쪽 아래")]),
      );
    else if (this.tab === "소리") body.append(this.slide("효과음 크기", "volume", 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`), this.check("소리 끄기", "muted"), this.slide("말소리 크기", "voice", 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`), this.check("대화할 때 말소리", "voiced", "인물마다 높낮이가 다른 짧은 소리. 지문에서는 나지 않는다"));
    else
      body.append(
        ...(!TOUCH && widens() ? [this.row("전체 화면", this.box2(!!document.fullscreenElement, wide), "F11로도 켜고 끈다. Ctrl+W 같은 브라우저 단축키까지 막힌다. 빠져나오려면 Esc를 길게 누른다")] : []),
        this.pick("해상도", "scale", [[0.5, "50%"], [0.67, "67%"], [0.75, "75%"], [1, "100%"]], "낮추면 빨라진다"),
        ...(TOUCH ? [] : [this.pick("글자와 창의 크기", "size", [[0.85, "작게"], [1, "보통"], [1.15, "크게"], [1.3, "아주 크게"]], "큰 모니터에서는 저절로 커진다. 창이 잘릴 만큼은 커지지 않는다")]),
        this.check("후처리", "post", "먼 곳의 흐림과 빛 번짐"),
        this.slide("카메라 거리", "view", VIEW.near, VIEW.far, 0.05, (v) => `${Math.round(v * 100)}%`, "놀이 화면에서 마우스 휠로도 바꾼다. 멀수록 넓게 보인다"),
        this.pick("화면 흔들림", "shake", [[0, "없음"], [0.5, "약하게"], [1, "보통"]]),
        this.check("작은 지도 보이기", "minimap", "화면 오른쪽 위. 누르면 큰 지도가 열린다"),
        this.check("속도 표시 보이기", "fps"),
        this.row("충돌과 시야 범위 보이기", this.box2(this.solids.get(), (on) => this.solids.set(on)), "시험용. 저장하지 않는다"),
      );
    const foot = el("div", "foot", this.playing ? this.saved() : settings.kept ? "설정은 이 브라우저에 저장된다." : "이 페이지에서는 저장이 막혀 있어, 창을 닫으면 처음으로 돌아간다.");
    if (this.playing) {
      const home = el("button", "home", guest ? "판에서 나가기" : "메인 화면으로");
      home.addEventListener("click", () => (this.toggle(false), this.onHome()));
      const back = el("button", "home", this.sure ? "정말 되돌린다" : "이 지역을 처음으로");
      back.title = "레벨, 장비, 동료는 그대로 두고 적과 물건을 되살린다";
      back.addEventListener("click", () => (this.sure ? (this.toggle(false), this.onRestore()) : ((this.sure = true), this.draw())));
      foot.append(home, ...(guest ? [] : [back]));
    }
    this.box.replaceChildren(head, body, foot);
  }

  private row(name: string, control: HTMLElement, sub = ""): HTMLElement {
    const r = el("label", "opt"), t = el("span", "", name);
    if (sub) t.append(el("small", "", sub));
    r.append(t, control);
    return r;
  }
  private box2(on: boolean, act: (on: boolean) => void): HTMLInputElement {
    const i = el("input", "");
    i.type = "checkbox";
    i.checked = on;
    i.addEventListener("change", () => act(i.checked));
    return i;
  }
  private check(name: string, k: { [K in keyof Options]: Options[K] extends boolean ? K : never }[keyof Options], sub = ""): HTMLElement {
    return this.row(name, this.box2(settings.opt[k], (on) => settings.set(k, on)), sub);
  }
  private slide(name: string, k: "volume" | "voice" | "view", min: number, max: number, step: number, show: (v: number) => string, sub = ""): HTMLElement {
    const w = el("span", "slide"), i = el("input", ""), v = el("output", "", show(settings.opt[k]));
    i.type = "range";
    Object.assign(i, { min, max, step, value: settings.opt[k] });
    i.addEventListener("input", () => (settings.set(k, Number(i.value)), (v.textContent = show(Number(i.value)))));
    w.append(i, v);
    return this.row(name, w, sub);
  }
  private pick(name: string, k: "scale" | "size" | "shake" | "danger" | "pace" | "words", list: [number, string][], sub = ""): HTMLElement {
    const w = el("span", "pick"), r = el("div", "opt"), t = el("span", "", name);
    if (sub) t.append(el("small", "", sub));
    for (const [v, label] of list) {
      const b = el("button", settings.opt[k] === v ? "on" : "", label);
      b.setAttribute("aria-pressed", String(settings.opt[k] === v));
      b.addEventListener("click", () => {
        settings.set(k, v);
        w.querySelectorAll("button").forEach((q) => (q.classList.toggle("on", q === b), q.setAttribute("aria-pressed", String(q === b))));
      });
      w.append(b);
    }
    r.append(t, w);
    return r;
  }

  /** 터치에서는 키 배정 대신 단추의 설명을 보여 준다. */
  private guide(body: HTMLElement): void {
    const list = el("dl", "guide");
    for (const [k, v] of TOUCH_GUIDE) list.append(el("dt", "", k), el("dd", "", v));
    body.append(el("div", "hint", "폰에서 해 볼 수 있게 붙인 시험용 조작이다. 가로로 눕히면 더 넓게 보인다. 느리면 화면 탭에서 해상도를 낮춘다"), list);
    if (!document.fullscreenEnabled) return;
    const b = el("button", "reset", document.fullscreenElement ? "전체 화면 끝내기" : "전체 화면으로");
    b.addEventListener("click", () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else fullscreen();
      this.toggle(false);
    });
    body.append(b);
  }

  private keys(body: HTMLElement): void {
    if (TOUCH) return this.guide(body);
    const cols = el("div", "keys");
    for (const g of ["이동", "전투", "모험"] as const) {
      const c = el("div", "");
      c.append(el("h4", "", g));
      for (const a of (Object.keys(ACTS) as Act[]).filter((a) => ACTS[a].group === g)) {
        const r = el("div", "opt"), b = el("button", `bind${this.asking === a ? " asking" : ""}${settings.binds[a] ? "" : " none"}`, this.asking === a ? "새 키를 누른다" : settings.key(a));
        b.dataset.act = a;
        const name = a === "run" && settings.opt.dash ? "걷기 (누르고 있기)" : ACTS[a].name;
        b.setAttribute("aria-label", `${name}: ${settings.key(a)}. 눌러서 바꾸기`);
        b.addEventListener("click", () => this.ask(a));
        r.append(el("span", "", name), b);
        c.append(r);
      }
      cols.append(c);
    }
    const reset = el("button", "reset", "처음 배정으로 되돌리기");
    reset.addEventListener("click", () => (settings.resetKeys(), this.ask(null, "모든 키를 처음으로 되돌렸다")));
    body.append(
      el("div", "hint", this.note || (this.asking ? "Esc를 누르면 그만두고, Backspace를 누르면 키를 비운다" : "바꿀 키를 누른 다음 새 키나 마우스 단추를 누른다. 기술, 밀기, 들기는 누르고 있으면 겨눈다")),
      this.row("늘 달리기", this.box2(settings.opt.dash, (on) => (settings.set("dash", on), this.draw())), "싸우지 않을 때는 그냥 달리고, 달리기 키를 누르고 있으면 걷는다. 싸울 때는 숨이 차므로 누르고 있어야 달린다"),
      this.check("달리기 키를 짧게 눌러 구르기", "tapRoll", "끄면 구르기에 따로 배정한 키만 쓴다"),
      cols,
      reset,
    );
  }
}
