// 노는 동안 브라우저가 끼어들지 못하게 막는다: 단축키, 확대, 자동 스크롤, 뒤로 가기, 오른쪽 메뉴, 끌어 놓기. 전체 화면과 앱 설치도 여기서 한다.
// 보통 탭에서는 Ctrl+W, Ctrl+T, Ctrl+N을 브라우저가 먼저 가져가 막을 수 없다. 전체 화면이나 앱으로 설치한 창에서는 막힌다.

import { settings, TOUCH } from "./settings";

export interface Press {
  code: string;
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}
/** 글을 고칠 때 쓰는 조합. */
const EDIT = /^(Key[ACVXZY]|Arrow.*|Backspace|Delete|Home|End|Insert)$/;
/** 탭과 창을 다루는 조합. 노는 동안에만 막는다. */
const TABS = /^(Key[WTN]|Tab|PageUp|PageDown|F4)$/;
/** 혼자 눌러도 브라우저가 뭔가를 여는 키. 새로 고침(F5)과 개발자 도구(F12)는 남겨 둔다. */
const LONE = /^(F1|F3|F6|F7|F10|F11|Browser.*)$/;

/** 브라우저가 이 키로 하려던 일을 막을 것인가. typing은 글 쓰는 칸, picked는 글을 골라 둔 때, busy는 노는 중. */
export function stops(e: Press, typing: boolean, picked: boolean, busy: boolean): boolean {
  // 한/영 키는 오른쪽 Alt로 들어오기도 한다. 글쇠판을 바꾸는 일은 건드리지 않는다
  if (/^Alt/.test(e.code)) return !typing && e.key === "Alt";
  if (e.altKey) return e.code !== "F4" && e.key !== "Process" && !(typing && e.key.length === 1 && !e.ctrlKey);
  if (e.ctrlKey || e.metaKey) {
    if (/^(Control|Meta|Shift)/.test(e.code)) return false;
    if (typing && EDIT.test(e.code)) return false;
    if (picked && e.code === "KeyC") return false;
    if (e.code === "Digit0" || e.code === "Numpad0" || e.code === "F5") return false;
    if (e.shiftKey && /^(Key[IJCR]|Delete)$/.test(e.code)) return false;
    return busy || !TABS.test(e.code);
  }
  return LONE.test(e.code);
}

const field = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !["checkbox", "range", "radio", "button"].includes((t as HTMLInputElement).type)));

/** 창 전체에 한 번 두른다. */
export function guard(busy: () => boolean): void {
  const on = (kind: string, fn: (e: Event) => void) => window.addEventListener(kind, fn, { capture: true, passive: false });
  const key = (e: Event) => {
    const k = e as KeyboardEvent;
    if (k.isComposing || !stops(k, field(k.target), !!getSelection()?.toString(), busy())) return;
    k.preventDefault();
    if (k.type === "keydown" && k.code === "F11" && !k.repeat) wide(!document.fullscreenElement);
  };
  on("keydown", key);
  on("keyup", key);
  on("wheel", (e) => ((e as WheelEvent).ctrlKey || (e as WheelEvent).metaKey) && e.preventDefault());
  // 가운데 단추의 자동 스크롤, 옆 단추의 뒤로 가기
  for (const kind of ["mousedown", "mouseup", "auxclick"]) on(kind, (e) => ((e as MouseEvent).button > 2 || ((e as MouseEvent).button === 1 && !field(e.target))) && e.preventDefault());
  for (const kind of ["contextmenu", "dragstart", "dragover", "drop"]) on(kind, (e) => field(e.target) || e.preventDefault());
  // 크롬의 설치 권유는 띄우지 않고, 메인 화면의 단추로 옮긴다
  on("beforeinstallprompt", (e) => (e.preventDefault(), (offer = e as Offer), tell()));
  on("appinstalled", () => ((offer = null), tell()));
  document.addEventListener("fullscreenchange", () => (document.fullscreenElement || keyboard()?.unlock?.(), tell()));
}

// ---- 전체 화면

type Board = { lock?: (codes: string[]) => Promise<void>; unlock?: () => void };
const keyboard = () => (navigator as unknown as { keyboard?: Board }).keyboard;
let watchers: (() => void)[] = [];
const tell = () => watchers.forEach((f) => f());
/** 전체 화면이 바뀌거나 설치할 수 있게 되면 부른다. */
export const onShield = (f: () => void): void => void (watchers = [...watchers, f]);

/** 이 창을 전체 화면으로 바꿀 수 있는가. 크롬을 키오스크로 띄웠으면 이미 온 화면이고, 또 바꾸면 없던 안내만 뜬다. */
export const widens = (): boolean => document.fullscreenEnabled && (!!document.fullscreenElement || !matchMedia("(display-mode: fullscreen)").matches);

/** 주소창과 위쪽 띠를 걷어 낸다. 단추를 누른 그 순간에만 부를 수 있고, 막힌 곳에서는 조용히 넘어간다. */
export function fullscreen(): void {
  if (!widens() || document.fullscreenElement) return;
  document.documentElement
    .requestFullscreen({ navigationUI: "hide" })
    // PC에서는 Esc가 전체 화면을 끄지 않고 게임의 창을 닫게 한다. 길게 누르면 언제나 빠져나온다
    .then(() => (TOUCH ? (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.("landscape") : keyboard()?.lock?.(["Escape"])))
    .catch(() => {});
}
/** 전체 화면을 켜고 끈다. 다음에 시작할 때도 그대로 한다. */
export function wide(on: boolean): void {
  if (!widens()) return;
  if (!TOUCH) settings.set("full", on);
  if (on) fullscreen();
  else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
}

// ---- 앱으로 설치

type Offer = Event & { prompt: () => Promise<unknown> };
let offer: Offer | null = null;
export const installable = (): boolean => !!offer;
export function install(): void {
  void offer?.prompt().catch(() => {});
  offer = null;
  tell();
}
