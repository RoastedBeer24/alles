// 구름: 로그인, 서버 저장, 다른 집의 친구와 잇기. 여기에는 겉모습(인터페이스)과 순수한 판단만 있다.
// 파이어베이스를 부르는 것은 firebase.ts 하나뿐이고, 주소로 여는 판(npm run build:cloud)에만 들어간다.
// 아티팩트와 개발 서버의 판에는 구름이 없고, 모든 것이 이 브라우저 안에서 돈다.

import type { Opener } from "../net/wire";

declare const __CLOUD__: string;

/** 살피는 중, 로그인 전, 초대받지 않은 계정, 들어왔다. */
export type Where = "wait" | "out" | "stranger" | "in";
/** 지금 누가 하고 있는 판. code가 있으면 방이 열려 있다. */
export interface Live {
  name: string;
  code: string;
}
/** 남의 판에 낀 것. key는 그 판에 데려갔던 내 캐릭터. */
export interface Shared {
  id: string;
  key: string;
}
export interface Cloud {
  readonly where: Where;
  readonly uid: string;
  readonly mail: string;
  /** 초대할 수 있는 사람인가. */
  readonly owner: boolean;
  readonly openers: Opener[];
  readonly shared: Shared[];
  /** 들고 났거나, 목록이 바뀌었거나, 친구가 판을 열었다. */
  onChange: () => void;
  /** 저장이 올라가지 못하는 사정이 생겼다. */
  onTrouble: (text: string) => void;
  /** 못 하면 까닭을 돌려준다. */
  signIn(): Promise<string>;
  signOut(): Promise<void>;
  /** 이 판을 지금 하고 있는 다른 사람. */
  live(id: string): Live | null;
  /** 캐릭터와 진행을 서버와 맞춘다. */
  sync(): Promise<void>;
  /** 이 판을 잡는다. 다른 사람이 하고 있으면 그 사람을 돌려준다. 서버에 닿지 않으면 이 기기의 것으로 한다. */
  take(id: string, key: string, name: string): Promise<Live | null>;
  /** 잡은 판을 놓는다. */
  release(): void;
  /** 이 판의 진행이 이 기기에 적혔다. now면 미루지 않고 올린다. */
  wrote(now?: boolean): void;
  /** 방을 열었거나 닫았다. */
  opened(code: string): void;
  /** 함께한 사람도 이 판을 열 수 있게 한다. */
  share(uid: string, key: string): void;
  /** 함께하던 남의 판에서 빠진다. 그 판과 거기 남은 내 캐릭터는 그대로다. 못 하면 까닭을 돌려준다. */
  leave(id: string): Promise<string>;
  /** 이 기기에서 진행을 바꿔 놓았다. 다음에 열 때 서버에 올린다. */
  changed(id: string): void;
  members(): Promise<string[]>;
  invite(mail: string): Promise<string>;
  expel(mail: string): Promise<void>;
}

export async function startCloud(home: import("./firebase").Home): Promise<Cloud | null> {
  if (!__CLOUD__) return null;
  return (await import("./firebase")).start(__CLOUD__ === "emu", home);
}
export const CLOUDY = !!__CLOUD__;

/** 이 기기의 판과 서버의 판이 어긋났을 때 어느 쪽을 따를지. rev는 마지막으로 맞춘 번호, dirty는 그 뒤에 더 했는가. */
export type Settle = "none" | "push" | "pull" | "clash";
export function settle(here: { has: boolean; rev: number; dirty: boolean }, there: number): Settle {
  if (!there) return here.has ? "push" : "none";
  if (!here.has) return "pull";
  if (here.rev === there) return here.dirty ? "push" : "none";
  return here.dirty || !here.rev ? "clash" : "pull";
}

/** 메일을 명단의 열쇠로. */
export const mailKey = (mail: string): string => mail.trim().toLowerCase().replaceAll(".", ",");
export const isMail = (mail: string): boolean => /^[^\s@#$[\]/,]+@[^\s@#$[\]/,]+\.[^\s@#$[\]/,]+$/.test(mail.trim());
