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
/** 이름 뒤의 조사: josa("아렌", "과", "와") → "아렌과". 받침이 있으면 앞의 것을 쓴다. "으로"는 ㄹ 받침 뒤에서도 "로"다. */
export const josa = (name: string, shut: string, open: string): string => {
  const n = name.charCodeAt(name.length - 1) - 0xac00, end = n >= 0 && n < 11172 ? n % 28 : 0;
  return name + (end && !(shut === "으로" && end === 8) ? shut : open);
};
