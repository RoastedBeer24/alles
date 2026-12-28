// 창이 가려지면 브라우저는 화면 갱신(requestAnimationFrame)을 멈춘다. 방을 연 사람이 다른 창을 보는 동안
// 함께하는 사람의 판까지 멎지 않게, 그동안은 일꾼(Worker)의 시계로 나아간다. 일꾼의 시계는 느려지지 않는다.

export function pulse(beat: (seconds: number) => void): void {
  let last = performance.now();
  const tick = () => {
    const now = performance.now(), dt = (now - last) / 1000;
    last = now;
    if (document.hidden) beat(Math.min(1, dt));
  };
  try {
    const url = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 33)"], { type: "text/javascript" })), w = new Worker(url);
    w.onmessage = tick;
    w.onerror = () => setInterval(tick, 33);
  } catch {
    setInterval(tick, 33);
  }
}
