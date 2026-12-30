/** 화면 조각 하나를 만든다. */
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
/** 누르는 단추. */
export const btn = (cls: string, text: string, act: () => void): HTMLButtonElement => {
  const b = el("button", cls, text);
  b.type = "button";
  b.addEventListener("click", act);
  return b;
};
export const signed = (n: number): string => (n >= 0 ? `+${n}` : `−${-n}`);
export { josa } from "../story/say";
