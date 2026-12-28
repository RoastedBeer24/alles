// 맵을 옮길 때 화면을 덮는 어둠. 다음 맵의 땅이 다 갖춰지면 걷힌다.

import "./veil.css";

const FADE = 350;

export class Veil {
  /** 덮여 있는가. */
  down = false;
  private root = document.createElement("div");
  private name = document.createElement("span");

  constructor() {
    this.root.id = "veil";
    this.root.append(this.name);
    document.body.append(this.root);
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
  lift(): void {
    this.down = false;
    this.root.className = "";
  }
}
