// 맵을 옮길 때 화면을 덮는 어둠. 다음 맵의 땅이 다 갖춰지면 걷힌다.

import type { NightState } from "../sim/types";
import "./veil.css";

const FADE = 350;

export class Veil {
  /** 덮여 있는가. */
  down = false;
  /** 밤의 글. 글 없이 어둡기만 하면 빈칸 하나다. */
  private slept = "";
  private root = document.createElement("div");
  private name = document.createElement("span");

  constructor() {
    this.root.id = "veil";
    this.root.append(this.name);
    // 꿈은 대화 창 아래, 게임 화면 위에 깔린다
    document.body.insertBefore(this.root, document.getElementById("hud"));
  }

  /** 천천히 덮는다. 다 덮이면 끝난다. */
  drop(name: string): Promise<void> {
    this.down = true;
    this.name.textContent = name;
    this.root.className = "on";
    return new Promise((r) => setTimeout(r, FADE));
  }
  /** 곧바로 덮는다. */
  shut(name: string): void {
    if (this.down) return;
    this.down = true;
    this.name.textContent = name;
    this.root.className = "on now";
  }

  /** 야영지의 밤. 어두워졌다가 밝는다. 맵을 옮기느라 덮은 어둠과는 따로 센다. */
  night(n: NightState | null): void {
    const text = n?.dark ? n.text || " " : "";
    if (text === this.slept) return;
    this.slept = text;
    if (this.down) return;
    if (text) this.name.textContent = text;
    this.root.className = this.dark();
  }

  private dark(): string {
    return !this.slept ? "sleep" : this.slept === " " ? "on sleep dream" : "on sleep";
  }

  lift(): void {
    this.down = false;
    this.root.className = this.slept ? this.dark() : "";
  }
}
