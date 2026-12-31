// 사람들이 기억하는 일. 이야기 표시(깃발)가 서면 일이 하나 생기고, 본 사람과 들은 사람에게 기억으로 남는다.
// 여기에는 일과 가치만 적는다. 누가 알고, 어떻게 여기고, 어디까지 퍼지는지는 src/sim/bonds.ts가 셈한다.

import { PEOPLE } from "./cast";
import { josa } from "./say";
import type { Npc, Pal } from "./types";

/** 일의 성질. 동료마다 귀히 여기는 것과 참지 못하는 것이 있다. */
export type Trait =
  | "guard" | "mercy" | "share" | "truth" | "secret" | "wit" | "ask" | "beast" | "land" | "rest" | "lore" | "home" | "wonder" | "dim"
  | "lie" | "sell" | "slay" | "bully" | "burn" | "hunt" | "rob" | "wreck" | "break" | "leave" | "crown" | "cage" | "sneak" | "pity"
  /** 여느 사람의 것을 훔친다, 나쁜 자들의 것을 훔친다. */
  | "filch" | "fleece"
  /** 밤에 남이 자는 집에 몰래 들어간다. */
  | "prowl"
  /** 주문으로 마음을 홀린다. */
  | "charm"
  /** 무릎 꿇은 적을 살려 보낸다, 벤다. */
  | "spare" | "reap";
/** 소문이 도는 곳. src/maps/realm.ts의 이름과 같다. */
export type Land = "wilds" | "lair" | "phandalin" | "manor" | "forest" | "castle" | "tor" | "mine";

export interface Deed {
  /** 이 표시가 모두 서면 일어난 일이다. 적지 않으면 이름과 같은 표시. */
  if?: string[];
  not?: string[];
  at: Land;
  /** 작은 일 1 (며칠 지나면 옅어진다), 눈에 띄는 일 2, 잊지 못할 일 4. */
  size: 1 | 2 | 4;
  traits?: Trait[];
  /** 있는 그대로. "…했다"로 끝난다. */
  text: string;
  /** 그 일을 직접 겪은 사람과 그 무게. 성질로 셈한 것 대신 쓴다. */
  to?: Partial<Record<Npc, number>>;
  /** 마을과 길의 보통 사람들이 좋게 듣는가(1), 나쁘게 듣는가(-1). 적지 않으면 소문이 나지 않는다. */
  word?: 1 | -1;
  /** 편마다 달리 듣는 무게. */
  side?: Record<string, number>;
  /** 이 가운데 하나라도 살아 있어야 말이 난다. 적지 않으면 감출 수 없는 일이다. */
  by?: Npc[];
  /** 한 번 건넌 말과, 두 번 넘게 건너 부푼 말. */
  told?: [string, string];
  /** 싸움으로 이름이 난 일. 이런 소문이 쌓이면 으름장이 잘 먹힌다. */
  fierce?: true;
}

/** 저마다 귀히 여기는 것과 참지 못하는 것 (docs/relations.md). */
export const VALUES: Record<Pal, { likes: Trait[]; hates: Trait[]; love: string; hate: string }> = {
  surina: { likes: ["guard", "truth", "spare"], hates: ["lie", "sell", "filch", "fleece", "reap", "charm", "prowl"], love: "약속을 지키는 것, 약한 사람 앞에 서는 것, 항복을 받아 주는 것", hate: "거짓 보고, 사람을 값으로 치르는 것, 누구의 것이든 훔치는 것, 무기를 버린 자를 베는 것" },
  vistra: { likes: ["share", "mercy", "guard", "spare"], hates: ["slay", "lie", "filch", "reap"], love: "가진 것을 나누는 것, 겁내면서도 나서는 것", hate: "항복한 사람을 베는 것, 속임수, 없는 사람의 것을 훔치는 것" },
  cora: { likes: ["share", "secret", "filch", "fleece", "charm", "prowl"], hates: ["sell", "pity", "reap"], love: "캐묻지 않는 것, 먹을 것, 빠른 손", hate: "팔아넘기는 것, 불쌍하다는 눈, 빈손인 사람을 찌르는 것" },
  naivara: { likes: ["beast", "secret", "truth"], hates: ["burn", "hunt", "spare"], love: "침묵을 지켜 주는 것, 짐승을 살려 두는 것", hate: "숲을 태우는 것, 떠벌리는 것, 우리를 본 자를 놓아주는 것" },
  callista: { likes: ["wit", "secret", "fleece", "spare", "charm", "prowl"], hates: ["sell", "bully", "reap"], love: "재치, 비밀을 지키는 것, 욕심쟁이가 털리는 것, 멋있게 보내 주는 것", hate: "남의 비밀을 파는 것, 힘없는 사람을 괴롭히는 것, 끝난 싸움에 피를 보태는 것" },
  rowan: { likes: ["ask", "home", "fleece", "spare"], hates: ["sell", "crown", "cage", "filch", "reap", "charm", "prowl"], love: "물어보고 정하는 것, 이름으로 부르는 것, 잡은 사람을 풀어 주는 것", hate: "넘기거나 옮기는 것, 왕으로 떠받드는 것, 붙잡힌 사람을 죽이는 것" },
  gureum: { likes: ["mercy", "ask", "rest", "spare"], hates: ["slay", "break", "filch", "reap", "charm", "prowl"], love: "참는 것, 로완을 사람으로 대하는 것", hate: "까닭 없는 죽임, 약속을 어기는 것, 남의 것에 손대는 것" },
  roywyn: { likes: ["lore", "wonder"], hates: ["wreck", "lie", "reap"], love: "궁금해하는 것, 기록을 지키는 것", hate: "책과 유적을 부수는 것, 말을 자르는 것, 물어볼 수 있는 사람을 죽이는 것" },
  westra: { likes: ["truth", "rest"], hates: ["rob", "break", "filch", "fleece", "reap", "charm", "prowl"], love: "솔직한 것, 죽은 이를 예우하는 것", hate: "무덤이든 집이든 뒤지는 것, 맹세를 비웃는 것, 항복한 자를 베는 것" },
  tallis: { likes: ["wonder", "dim", "spare"], hates: ["cage", "sell", "charm"], love: "처음 보는 것을 함께 보는 것, 불빛을 낮추는 것, 나가는 길을 내주는 것", hate: "가두는 것, 약점으로 흥정하는 것" },
  reshana: { likes: ["beast", "land"], hates: ["burn", "hunt", "reap"], love: "산 것을 돌보는 것, 땅을 되돌리는 것", hate: "불, 재미로 하는 사냥, 싸움이 끝난 뒤의 죽임" },
  vola: { likes: ["home", "guard", "fleece"], hates: ["leave", "sneak", "filch", "spare", "charm"], love: "모두 데리고 돌아오는 것, 짧은 말", hate: "다친 사람을 두고 가는 것, 뒤에서 치는 것, 우리 길을 아는 적을 돌려보내는 것" },
};
export const PALS = Object.keys(VALUES) as Pal[];
export const isPal = (who: string | null): who is Pal => !!who && Object.hasOwn(VALUES, who);

/** 소문을 좋고 나쁜 것으로 듣는 보통 사람들. */
export const PLAIN = ["caravan", "temple", "inn", "mill", "kitchen", "town", "farm", "camp", "miner", "fold", "clerk", "stage", "witness", "warden", "adan", "digger", "hired"];

const SHARED: Record<string, Deed> = {
  // ---- 첫 지역
  beat_post: { at: "wilds", size: 2, traits: ["guard"], text: "숲길의 고블린 초소를 치웠다", word: 1, side: { goblin: -2 }, fierce: true, told: ["숲길에 있던 고블린 초소를 싹 치웠다며? 이제 밤에도 다니겠어.", "고블린 쉰을 하룻밤에 눕혔다던데. 쉰이면 초소가 아니라 군대지."] },
  pact_post: { at: "wilds", size: 1, traits: ["mercy", "wit"], text: "초소의 고블린과 말로 길을 텄다", word: 1, side: { goblin: 1 }, told: ["고블린하고 말이 통하는 사람들이라며? 칼도 안 뽑고 지나갔다고.", "고블린 말을 고블린보다 잘한다던데. 어디서 배웠대?"] },
  beat_raid: { at: "wilds", size: 2, traits: ["guard"], text: "방앗간으로 몰려온 고블린을 막아 냈다", to: { tomben: 3, eilda: 3, doran: 2 }, word: 1, side: { goblin: -1 }, fierce: true, told: ["톰벤네 방앗간을 지켜 줬다며? 그 집 빵은 이제 평생 공짜겠네.", "방앗간 앞에 고블린이 산처럼 쌓였다던데. 물레방아가 멎을 만큼."] },
  mill_kind: { at: "wilds", size: 1, traits: ["share"], text: "방앗간에 약과 먹을 것을 두고 왔다", to: { tomben: 2, eilda: 2, doran: 2 }, word: 1, told: ["도란한테 약을 나눠 줬다며. 요즘 같은 때 그게 어디 쉬운 일인가.", "방앗간에 수레째로 약을 내려놓고 갔다던데? 이름도 안 남기고."] },
  mill_ally: { at: "wilds", size: 1, traits: ["guard"], text: "톰벤의 방앗간을 돕기로 했다", to: { tomben: 1, eilda: 1 } },
  mill_robbed: { at: "wilds", size: 2, traits: ["bully", "sell"], text: "톰벤에게서 겨울 날 돈을 뜯어냈다", to: { tomben: -4, eilda: -4, doran: -2 }, word: -1, by: ["tomben", "eilda"], told: ["톰벤네 겨울 날 돈을 뜯어 갔다며. 고블린이랑 다를 게 뭐야.", "방앗간을 통째로 털었다던데. 맷돌까지 뜯어 갔다고."] },
  greyjaw_free: { at: "wilds", size: 1, traits: ["beast"], text: "덫에 걸린 늑대를 풀어 주었다", to: { reshana: 2, naivara: 2 } },
  greyjaw_spared: { at: "wilds", size: 1, traits: ["beast"], text: "늑대 우두머리를 죽이지 않고 때려눕혔다", to: { reshana: 1, naivara: 1 } },
  greyjaw_dead: { not: ["greyjaw_spared"], at: "wilds", size: 1, traits: ["hunt"], text: "덫에 걸린 늑대 우두머리를 죽였다" },
  offering_fair: { if: ["offering"], at: "wilds", size: 1, traits: ["share"], text: "티모라의 접시에 금화를 올렸다" },
  stole_offering: { at: "wilds", size: 1, traits: ["rob", "lie"], text: "제단의 헌금을 훔쳤다", to: { yeva: -2, vistra: -2 } },
  morgan_friend: { at: "wilds", size: 1, traits: ["share", "mercy"], text: "굶는 산적들과 먹을 것을 나누었다", to: { morgan: 2, pike: 2, wren: 2 }, word: 1, by: ["morgan", "pike", "wren"], told: ["파수탑의 산적들한테 밥을 먹였다며. 그 뒤로 길에서 털린 사람이 없어.", "산적 두목이 엉엉 울었다던데. 고기 한 점에."] },
  rask_dead: { at: "wilds", size: 2, text: "젠타림 검문소의 라스크를 쓰러뜨렸다", word: 1, side: { zhent: -4 }, fierce: true, told: ["검문소가 조용하더라. 누구 짓인지는 다 알아. 물어본 거 아니야.", "큰길에서 젠타림 스물을 눕혔다던데. 검은 뱀이 이름을 적고 있대."] },
  rask_deal: { at: "wilds", size: 2, traits: ["sell"], text: "로완이 있는 곳을 젠타림에게 팔았다", to: { rowan: -3, callista: -3 }, side: { zhent: 1 } },
  cora_sold: { at: "wilds", size: 4, traits: ["sell"], text: "코라를 젠타림에게 넘기고 금화를 받았다", to: { cora: -8 }, word: -1, by: ["rask", "sela", "gort"], told: ["같이 다니던 하플링을 젠타림한테 넘겼다며. …됐어. 볼일 없으면 가.", "동료를 저울에 달아서 판다던데. 근으로."] },
  cora_paper: { at: "phandalin", size: 2, traits: ["share", "mercy"], text: "코라의 차용증을 되찾아 주었다", to: { cora: 3, mirna: 0 } },
  paper_burnt: { at: "lair", size: 1, traits: ["mercy", "share"], text: "젠타림이 쥐고 있던 차용증을 재로 만들었다", side: { zhent: -2 } },
  // ---- 소굴
  mates_home: { if: ["maren_free", "tam_free"], at: "lair", size: 2, traits: ["home", "guard"], text: "마부 마렌과 짐꾼 탐을 소굴에서 데리고 나왔다", to: { maren: 3, tam: 3 }, word: 1, told: ["크래그모 굴에서 사람을 둘이나 데리고 나왔다며? 마렌이 그러더라고.", "굴에 들어가서 포로 스물을 업고 나왔다던데. 한 번에."] },
  gurz_dead: { at: "lair", size: 2, text: "크래그모 소굴의 우두머리를 쓰러뜨렸다", word: 1, side: { goblin: -2, cragmaw: -1 }, fierce: true, told: ["크래그모 굴의 두목이 죽었다며. 그 큰 놈이.", "고블린 두목을 한 손으로 들어 던졌다던데. 굴 밖까지."] },
  mok_paid: { at: "lair", size: 1, traits: ["wit"], text: "모크와 셈을 마치고 상단의 길을 틔웠다", to: { mok: 2 }, word: 1, told: ["고블린이 이제 상단을 안 친다며? 셈이 안 맞는다나. 별일이야.", "이제는 고블린이 거꾸로 세금을 낸다던데?"] },
  mates_dead: { if: ["maren_dead", "tam_dead"], at: "lair", size: 2, traits: ["leave"], text: "소굴에 갇힌 두 사람을 구하지 못했다" },
  // ---- 판달린
  town_free: { at: "phandalin", size: 2, traits: ["guard"], text: "판달린에서 붉은 망토를 몰아냈다", to: { hilde: 3, barsen: 3, dagna: 3, harlan: 2, nan: 3, yeva: 2, mila: 2, edran: 2 }, word: 1, side: { cloak: -2 }, fierce: true, told: ["판달린이 살아났다며! 붉은 망토를 싹 쫓아냈다고. 이제 하나도 안 보인대.", "붉은 망토 백 명을 종 한 번 쳐서 쫓아냈다던데. 무슨 종이길래?"] },
  cloaks_bought: { at: "phandalin", size: 1, traits: ["mercy", "wit"], text: "칼을 뽑지 않고 이드리스를 떠나보냈다", to: { idris: 3 } },
  mila_fed: { at: "phandalin", size: 1, traits: ["share"], text: "굶는 농장에 먹을 것을 나누었다", to: { mila: 3 }, word: 1, told: ["밀라네 창고를 채워 줬다며. 그 고집쟁이가 고맙다고 하더라니까.", "농장에 소를 다섯 마리나 몰고 갔다던데. 소는 어디서 났대?"] },
  nan_shoe: { at: "phandalin", size: 2, traits: ["rest", "truth"], text: "난 할멈에게 어린 날의 신발을 돌려주었다", to: { nan: 4 } },
  roywyn_paid: { at: "phandalin", size: 1, traits: ["share"], text: "로이윈의 밀린 방값을 해결해 주었다", to: { roywyn: 2, hilde: 1 } },
  rowan_sold_town: { at: "phandalin", size: 4, traits: ["sell", "break"], text: "로완을 조사관에게 넘기고 금화를 받았다", to: { rowan: -8, gureum: -8 }, word: -1, by: ["cedric", "harlan", "hilde"], told: ["그 잿빛 머리 아가씨를 관리한테 넘겼다며. 손목이 묶여서 가더래.", "친구를 팔고 받은 금화가 수레로 하나라던데. 그 돈은 여기서 쓰지 마."] },
  cedric_quit: { at: "phandalin", size: 1, traits: ["truth", "mercy"], text: "조사관 세드릭을 빈 보고서와 함께 돌려보냈다", to: { rowan: 2, cedric: 2 } },
  cedric_spared: { at: "phandalin", size: 1, text: "네버윈터의 조사관을 때려눕혔다", word: -1, told: ["관리가 길바닥에서 자고 있더라며. 술 냄새는 안 났다던데.", "그 관리, 이가 다 빠져서 네버윈터로 돌아갔다던데?"] },
  cedric_dead: { not: ["cedric_spared"], at: "phandalin", size: 1, text: "네버윈터의 조사관이 판달린에서 죽었다", word: -1, told: ["관리가 죽었다며. 더 높은 사람이 올 텐데, 어쩌나.", "그 관리 때문에 네버윈터에서 군대가 온다던데?"] },
  // ---- 저택 지하
  miners_home: { if: ["jory_free", "petra_free", "obb_free"], at: "manor", size: 2, traits: ["home", "guard"], text: "끌려간 광부 셋을 모두 데리고 올라왔다", to: { jory: 4, petra: 4, obb: 4, grun: 4, asha: 2 }, word: 1, told: ["저택 밑에 끌려간 광부들을 다 데려왔다며! 그룬이 셋을 세고 울었대.", "땅속에서 광부 쉰을 파냈다던데. 감자 캐듯이."] },
  hester_turned: { at: "manor", size: 1, traits: ["truth", "wit"], text: "측량사 헤스터에게 고용주의 속셈을 알려 주었다", to: { hester: 3 } },
  counter_rest: { at: "manor", size: 2, traits: ["rest", "mercy"], text: "세는 것이 된 유모를 쉬게 해 주었다", to: { tallis: 3, nan: 2 } },
  counter_dead: { at: "manor", size: 1, text: "계단 밑의 세는 것을 죽였다", to: { tallis: -2 } },
  tomb_took: { at: "manor", size: 2, traits: ["rob"], text: "저택 납골당의 관을 뒤졌다" },
  name_carved: { at: "manor", size: 1, traits: ["rest"], text: "빈 비석에 니아의 이름을 새겼다", to: { nan: 2 } },
  horses_home: { at: "manor", size: 1, traits: ["beast", "home"], text: "상단의 말들을 풀밭으로 돌려보냈다", to: { surina: 2, maren: 3, osk: 2, mila: 1 } },
  door_buried: { at: "manor", size: 1, text: "저택 밑의 옛 문을 다시 묻었다", to: { obb: 2, roywyn: -1 } },
  sold_self: { at: "manor", size: 1, traits: ["truth"], text: "남의 비밀 대신 제 비밀을 값으로 치렀다", to: { surina: 2, rowan: 2, callista: 2, naivara: 2, cora: 2, tallis: 2 } },
  sold_surina: { at: "manor", size: 2, text: "수리나의 비밀을 세는 것에게 팔았다", to: { surina: -2, callista: -1 } },
  sold_naivara: { at: "manor", size: 2, text: "나이바라의 비밀을 세는 것에게 팔았다", to: { naivara: -2, callista: -1 } },
  sold_callista: { at: "manor", size: 2, text: "칼리스타의 비밀을 세는 것에게 팔았다", to: { callista: -2 } },
  sold_rowan: { at: "manor", size: 2, text: "로완의 피에 대한 이야기를 세는 것에게 팔았다", to: { rowan: -2, gureum: -2, callista: -1 } },
  sold_cora: { at: "manor", size: 2, text: "코라의 빚 이야기를 세는 것에게 팔았다", to: { cora: -2, callista: -1 } },
  sold_roywyn: { at: "manor", size: 1, text: "로이윈의 편지 이야기를 세는 것에게 팔았다", to: { roywyn: -1 } },
  surina_sore: { at: "manor", size: 2, text: "수리나를 값으로 치르고 사과하지 않았다", to: { surina: -3 } },
  naivara_sore: { at: "manor", size: 2, text: "나이바라를 값으로 치르고 사과하지 않았다", to: { naivara: -3 } },
  callista_sore: { at: "manor", size: 2, text: "칼리스타를 값으로 치르고 사과하지 않았다", to: { callista: -3 } },
  rowan_sore: { at: "manor", size: 2, text: "로완을 왕의 피로만 보았다", to: { rowan: -3, gureum: -2 } },
  // ---- 숲
  bell_tolled: { at: "forest", size: 2, traits: ["rest", "land"], text: "선더트리의 종을 울려 재가 된 사람들을 쉬게 했다", to: { reshana: 3, asha: 2, pirn: 2 }, word: 1, told: ["선더트리의 종이 울렸다며. 할머니 때 이후로 처음이래. 거기 풀이 난다더라.", "죽은 마을을 통째로 살려 냈다던데. 빵집까지 문을 열었다고."] },
  village_rooted: { at: "forest", size: 2, traits: ["land", "rest"], text: "천둥나무의 뿌리로 재가 된 마을을 덮었다", to: { reshana: 4 }, word: 1, told: ["선더트리가 나무 밑으로 들어갔다며. 재가 안 날려. 빨래가 희다니까.", "나무가 걸어가서 마을을 삼켰다던데. 가라고 하니까 갔다고."] },
  ash_chosen: { at: "forest", size: 4, traits: ["burn", "leave"], text: "재를 남쪽의 마을로 흘려보냈다", to: { asha: -8, grun: -6, pirn: -4 }, word: -1, told: ["숲에서 재가 저절로 내려온 게 아니라며. 천막촌이 텅 비었어. 알고나 있으라고.", "마을 셋을 재로 묻었다던데. 웃으면서 봤다고."] },
  ledger_rowan: { at: "forest", size: 2, traits: ["ask", "truth"], text: "산파의 장부를 로완에게 건넸다", to: { rowan: 3, gureum: 2 } },
  ledger_burnt: { at: "forest", size: 2, traits: ["wreck"], text: "산파의 장부를 태웠다", to: { gureum: 1, callista: 1 } },
  ledger_sold: { at: "forest", size: 2, traits: ["sell"], text: "왕의 아이가 적힌 장부를 돈 받고 넘겼다", to: { gureum: -3 } },
  pirn_home: { at: "forest", size: 1, traits: ["home"], text: "사냥꾼 피른을 아샤에게 돌려보냈다", to: { pirn: 3, asha: 4, reshana: 2 }, word: 1, told: ["아샤네 바깥양반이 돌아왔다며! 오자마자 뺨을 두 대 맞았대. 잘됐지 뭐.", "죽은 남편을 숲에서 되살려 왔다던데. 그 값이 뺨 두 대라고."] },
  pirn_dead: { at: "forest", size: 1, traits: ["leave"], text: "피른은 끝내 돌아가지 못했다", to: { asha: -1 } },
  limp_free: { at: "forest", size: 1, traits: ["beast"], text: "덫에 다친 늑대를 풀어 주었다", to: { reshana: 2 } },
  mossy_friend: { at: "forest", size: 1, traits: ["beast"], text: "사슴 이끼와 친해졌다", to: { reshana: 2, mossy: 3 } },
  irsas_pact: { at: "forest", size: 1, traits: ["wonder", "wit"], text: "어린 용에게 목소리를 주고 약속을 맺었다", to: { irsas: 3, reshana: -1 } },
  irsas_dead: { at: "forest", size: 2, traits: ["hunt"], text: "선더트리의 어린 용을 죽였다", word: 1, side: { digger: 2 }, fierce: true, told: ["용을 잡았다며. 작은 거였다고? 용은 용이지.", "산만 한 용의 목을 베었다던데. 이빨 하나가 문짝만 하다고."] },
  voices_free: { at: "forest", size: 1, traits: ["mercy", "wonder"], text: "용이 모은 목소리들을 풀어 주었다", to: { irsas: -3 } },
  tomb_rest: { at: "forest", size: 2, traits: ["rest"], text: "이백 년 동안 서 있던 근위병을 쉬게 했다", to: { westra: 3 } },
  tomb_robbed: { at: "forest", size: 2, traits: ["rob"], text: "근위병이 보는 앞에서 무덤의 검을 가져갔다", to: { westra: -4 } },
  // ---- 성
  rowan_out: { if: ["rowan_saved"], not: ["rowan_given"], at: "castle", size: 2, traits: ["ask", "home", "guard"], text: "로완이 성에서 제 발로 걸어 나오게 했다", to: { rowan: 3, gureum: 3, callista: 2, surina: 2, cora: 2 } },
  rowan_given: { not: ["rowan_sold_town"], at: "castle", size: 4, traits: ["sell"], text: "로완을 심부름꾼에게 넘겼다", to: { rowan: -8, gureum: -6, callista: -4 } },
  kitchen_home: { if: ["pella_free", "otto_free"], at: "castle", size: 2, traits: ["home", "guard"], text: "성의 부엌에서 펠라와 오토를 데리고 나왔다", to: { pella: 4, otto: 4, hilde: 1 }, word: 1, told: ["성에 잡혀 있던 요리사를 데려왔다며. 그 스튜 먹어 봤어? 난 두 그릇 먹었어.", "고블린 왕의 밥상을 엎고 요리사를 훔쳐 왔다던데."] },
  urg_dead: { at: "castle", size: 2, text: "크래그모 성의 왕을 쓰러뜨렸다", word: 1, side: { goblin: -2, orc: 1 }, fierce: true, told: ["고블린 왕이 죽었다며. 성이 텅 비었대.", "성을 통째로 무너뜨렸다던데. 손으로."] },
  reunion: { at: "castle", size: 2, traits: ["home"], text: "로완과 구름이 다시 만나게 했다", to: { rowan: 3, gureum: 4 } },
  valen_walk: { at: "castle", size: 1, traits: ["mercy"], text: "심부름꾼 발렌을 빈손으로 돌려보냈다", to: { valen: 1 } },
  // ---- 황야
  horde_gone: { at: "tor", size: 2, traits: ["mercy", "home"], text: "오크 무리를 산 너머로 떠나보냈다", to: { iso: 3, vola: 3, nuga: 1 }, word: 1, told: ["황야의 오크들이 짐 싸서 갔다며. 싸우지도 않고. 어떻게 한 거야?", "오크 천 명한테 저리 가라고 했더니 갔다던데. 목소리가 얼마나 크길래."] },
  horde_guard: { at: "tor", size: 2, traits: ["mercy", "wit"], text: "오크 무리에게 전쟁길을 지키게 했다", to: { iso: 1, vola: 2, karga: 1 }, word: 1, told: ["오크가 길을 지켜 준다며? 통행세가 양파 세 개라던데. 진짜야?", "오크 군대를 부린다던데. 양파로."] },
  vola_leads: { at: "tor", size: 2, traits: ["home"], text: "볼라를 무리의 불가에 세웠다", to: { vola: 4, nuga: 3, tarsh: 3, bo: 2 } },
  vola_eight: { at: "tor", size: 2, traits: ["home", "rest"], text: "성벽 밑에 두고 온 여덟의 이름을 함께 불렀다", to: { vola: 4 } },
  camp_burnt: { at: "tor", size: 4, traits: ["burn"], text: "불길이 오크의 진까지 삼켰다", to: { vola: -4, nuga: -6, tarsh: -6, bo: -6, karga: -4 }, word: -1, told: ["황야가 다 탔다며. 거기 애들도 있었다던데. …그 얘기는 그만하자.", "황야를 통째로 구웠다던데. 연기가 사흘을 갔다고."] },
  heath_burnt: { at: "tor", not: ["camp_burnt"], size: 2, traits: ["burn"], text: "황야에 큰불이 번졌다", to: { iso: -2 }, word: -1, told: ["황야에 불이 났다며. 여기까지 냄새가 왔어.", "황야에 풀 한 포기 안 남았다던데."] },
  elders: { if: ["elders_dead"], at: "tor", size: 4, traits: ["slay"], text: "오크의 진에서 싸우지 않는 이들이 죽었다", to: { vola: -6, karga: -6 } },
  siege_off: { at: "tor", size: 2, traits: ["mercy", "home"], text: "성벽 밑의 싸움을 말려 산 사람들을 돌려보냈다", to: { vola: 4, tarsh: 3, nuga: 3, karga: 1 } },
  hunters_side: { at: "tor", size: 2, traits: ["slay", "sneak"], text: "현상금 사냥패와 함께 오크의 진을 쳤다", to: { vola: -4, nuga: -4, tarsh: -4, bo: -4 } },
  hunters_gone: { at: "tor", not: ["hunters_side"], size: 1, traits: ["mercy"], text: "오크의 귀를 모으던 사냥패를 황야에서 내보냈다", to: { vola: 2, nuga: 1 } },
  eggs_back: { at: "tor", size: 2, traits: ["beast"], text: "와이번의 알을 둥지에 돌려놓았다", to: { reshana: 3 } },
  eggs_gone: { at: "tor", size: 2, traits: ["hunt", "rob"], text: "와이번의 알을 가져갔다" },
  talon_calm: { at: "tor", size: 2, traits: ["beast", "mercy"], text: "와이번의 몸에 박힌 창끝을 뽑아 주었다", to: { reshana: 3, iso: 2 }, word: 1, told: ["와이번을 잡은 게 아니라 고쳐 줬다며? 참 별난 사람들이야.", "와이번을 타고 다닌다던데. 어디 묶어 놨어?"] },
  talon_dead: { at: "tor", size: 2, traits: ["hunt"], text: "능선의 와이번을 죽였다", to: { iso: 2 }, word: 1, side: { hunter: 2 }, fierce: true, told: ["능선의 와이번을 잡았다며. 하늘이 휑하더라.", "와이번 일곱 마리를 떨어뜨렸다던데. 돌멩이로."] },
  herd_hunted: { at: "tor", size: 1, traits: ["hunt"], text: "털소 떼를 사냥했다" },
  iso_watch: { at: "tor", size: 1, traits: ["guard", "beast"], text: "이소의 양을 밤새 지켰다", to: { iso: 4, reshana: 1 } },
  bo_button: { at: "tor", size: 1, traits: ["wit"], text: "보에게 단추라는 양의 이야기를 해 주었다", to: { bo: 3, nuga: 1, vola: 2 } },
  // ---- 파도 동굴
  two_talked: { at: "mine", size: 2, traits: ["ask"], text: "로완과 에밀이 마주 앉아 이야기하게 했다", to: { rowan: 4, emil: 3, gureum: 2 } },
  rowan_pushed: { at: "mine", size: 2, traits: ["crown"], text: "로완에게 문에 손을 대 보라고 떠밀었다", to: { rowan: -3, gureum: -3 } },
  mercs_gone: { at: "mine", size: 2, traits: ["mercy", "truth"], text: "용병들을 피 흘리지 않고 산에서 내려보냈다", to: { gaspa: 3 }, word: 1, told: ["용병들이 제 발로 내려왔다며. 술집마다 한 잔 사겠다고 난리야.", "용병 삼백이 이름만 듣고 도망쳤다던데?"] },
  dead_rest: { at: "mine", size: 2, traits: ["rest"], text: "교대의 종을 울려 죽은 광부들을 쉬게 했다", to: { westra: 3, brina: 2, grun: 2 } },
  brina_sky: { at: "mine", size: 2, traits: ["wonder", "ask"], text: "브리나에게 이백 년 만의 하늘을 보여 주었다", to: { brina: 4, tallis: 3 } },
  brina_spared: { at: "mine", size: 1, text: "문을 지키던 브리나를 때려눕혔다", to: { roywyn: -1 } },
  brina_dead: { not: ["brina_spared"], at: "mine", size: 2, traits: ["slay"], text: "문을 지키던 브리나가 죽었다", to: { roywyn: -3 } },
  star_slept: { at: "mine", size: 2, traits: ["land", "rest"], text: "별의 불을 재웠다", to: { roywyn: -1, reshana: 3 } },
  star_scholar: { at: "mine", size: 2, traits: ["lore"], text: "대장간의 불을 로이윈에게 맡겼다", to: { roywyn: 4 } },
  star_town: { at: "mine", size: 2, traits: ["share"], text: "대장간의 불을 판달린의 광부들에게 맡겼다", to: { grun: 3, harlan: 2, barsen: 2 }, word: 1, told: ["산의 불을 광부들한테 줬다며? 광부들한테! 곡괭이가 모자라겠어.", "이제 온 마을이 마법 검을 하나씩 갖는다던데. 난 삽이면 돼."] },
  star_black: { at: "mine", size: 2, traits: ["sell"], text: "대장간의 불을 젠타림에게 넘겼다", to: { cora: -3, mirna: 3 }, word: -1, told: ["산을 검은 뱀한테 팔았다며. 그 이자는 우리가 갚게 생겼네.", "알고 보니 젠타림의 새 두목이었다던데."] },
  star_noble: { at: "mine", size: 4, traits: ["sell"], text: "대장간의 불을 네버윈터의 귀족에게 팔았다", to: { brina: -6, rowan: -4, surina: -4 }, word: -1, told: ["상단을 치게 한 그 귀족한테 산을 넘겼다며. …사람 일은 모르는 거지만.", "산 하나 값을 통째로 금으로 받았다던데. 배부르겠네."] },
  star_voice: { at: "mine", size: 2, traits: ["ask"], text: "탈리스 대신 별의 불을 계약의 주인에게 건넸다", to: { tallis: 4, brina: -2 } },
  tallis_held: { at: "mine", size: 2, text: "계약이 부를 때 탈리스의 손을 놓지 않았다", to: { tallis: 4 } },
  rite_true: { at: "mine", size: 2, traits: ["truth"], text: "증인들에게 꾸미지 않은 문을 있는 그대로 보여 주었다", to: { rowan: 3 } },
  rite_quit: { at: "mine", size: 2, traits: ["mercy"], text: "에밀이 스스로 왕관을 내려놓게 했다", to: { emil: 4, rowan: 2 } },
  rite_farce: { at: "mine", size: 2, traits: ["wit"], text: "가짜 대관식을 희극으로 만들었다", to: { ella: 3, callista: 3 }, word: 1, told: ["왕이라던 사람이 배우였다며! 스무 닢짜리 왕!", "왕이 무대에서 웃다가 왕관을 떨어뜨렸다던데. 굴러서 여기까지 왔대."] },
  rite_shown: { at: "mine", size: 2, traits: ["truth"], text: "문의 빛이 속임수라는 것을 증인들 앞에서 밝혔다", word: 1, told: ["문이 빛난 게 다 거울이었다며? 증인들이 얼굴이 하얘져서 내려왔어.", "거울을 백 개나 깼다던데. 재수가 칠백 년은 없겠네."] },
  crowned: { at: "mine", size: 2, traits: ["lie", "leave"], text: "거짓 왕이 세워지는 것을 보고만 있었다", to: { westra: -2, callista: -2 } },
  wit_bought: { at: "mine", size: 1, traits: ["lie"], text: "증인에게 금화를 쥐여 주었다" },
};

/** 두 사람 사이의 일. 그 사람만 기억하고, 소문이 되지 않는다: [표시, 무게, 있었던 일]. */
const OWN: Record<Pal, [flag: string, n: number, text: string][]> = {
  surina: [["surina_kind", 2, "길에서 다친 수리나를 돌보았다"], ["surina_names", 2, "수리나가 외우는 이름을 끝까지 들었다"], ["surina_sat", 2, "잠들지 못하는 수리나 곁에 말없이 앉아 있었다"], ["naivara_truce", 2, "수리나와 나이바라 사이의 칼을 말렸다"], ["naivara_sided", -1, "수리나 앞에서 나이바라의 편을 들었다"]],
  vistra: [["vistra_feast", 1, "비스트라와 한밤의 고기를 나눠 먹었다"], ["vistra_coin", 2, "비스트라가 언니의 이야기를 해 주었다"], ["watch_all", 1, "불침번을 셋이 나누기로 했다"], ["vistra_trick", -1, "동전 내기에서 몰래 바람을 일으켜 속였다"], ["vistra_faith", 1, "비스트라의 기도에 자리를 내주었다"]],
  cora: [["cora_fed", 2, "배 밑의 코라에게 먹을 것을 밀어 넣어 주었다"], ["cora_honest", 2, "한밤에 훔친 것을 되돌려 놓는 코라를 모른 척해 주었다"], ["cora_debt", 1, "코라가 젠타림에 진 빚을 털어놓았다"]],
  naivara: [["naivara_truth", 1, "나이바라가 그날의 일을 털어놓았다"], ["naivara_truce", 3, "수리나의 칼 앞을 막아서 주었다"], ["naivara_sided", 2, "나이바라의 곁에 서 주었다"], ["naivara_whistle", 2, "나이바라의 엉망인 휘파람을 끝까지 들었다"]],
  callista: [["verse_door", 3, "칼리스타에게 이십 년 찾던 노래의 한 줄을 알려 주었다"], ["verse_why", 2, "칼리스타를 쫓겨나게 한 질문을 똑같이 했다"], ["verse_proof", 1, "칼리스타의 노래에 증거를 물었다"], ["callista_harper", 1, "칼리스타가 은빛 핀의 뜻을 말해 주었다"]],
  rowan: [["rowan_trust", 2, "로완을 사람으로 보아 주었다"], ["rowan_asked", 2, "꿈의 목소리에게 되물어 보라고 했다"], ["rowan_night", 1, "로완과 초를 켜 두고 밤을 보냈다"], ["rowan_named", 1, "로완의 이름이 적힌 천을 돌려주었다"]],
  gureum: [["gureum_night", 2, "구름과 말없이 차를 마셨다"], ["gureum_secret", 1, "구름이 오래 숨긴 일을 말해 주었다"], ["gureum_vow", 1, "구름의 약속을 재촉하지 않았다"]],
  roywyn: [["heard_wave", 2, "로이윈과 함께 땅속의 파도를 들었다"], ["roywyn_careful", 2, "로이윈이 편지의 일을 마주하게 도왔다"], ["roywyn_truth", 1, "로이윈에게 후원자의 정체를 알려 주었다"]],
  westra: [["westra_trust", 3, "옛 동료의 마지막 근무를 전해 주었다"], ["westra_relief", 3, "웨스트라와 불침번을 교대했다"], ["westra_doubt", 1, "웨스트라가 맹세를 의심해 보았다"], ["westra_rowan", 1, "로완과 웨스트라를 마주 서게 했다"], ["westra_cold", -2, "웨스트라가 우리 짐 속의 검을 알아보았다"]],
  tallis: [["tallis_dark", 2, "탈리스를 위해 불을 껐다"], ["tallis_lit", -1, "탈리스의 눈에 불빛을 비췄다"], ["tallis_sky", 2, "탈리스와 처음으로 하늘을 보았다"], ["tallis_trust", 1, "탈리스의 말을 끝까지 들었다"]],
  reshana: [["reshana_truth", 1, "레샤나가 재가 된 팔을 보여 주었다"], ["reshana_trust", 2, "레샤나의 숲을 이해하려고 했다"], ["reshana_seed", 2, "레샤나와 천둥나무 씨를 심었다"]],
  vola: [["vola_help", 2, "볼라와 함께 밧줄을 당겼다"], ["vola_trust", 2, "볼라의 말을 믿어 주었다"], ["vola_secret", 1, "무리에 품삯 일을 물어 온 게 자기였다고 볼라가 털어놓았다"], ["vola_wood", 2, "한밤에 볼라의 장작을 세워 주었다"]],
};

export const DEEDS: Record<string, Deed> = { ...SHARED };
for (const who of PALS)
  for (const [flag, n, text] of OWN[who]) DEEDS[`${who}.${flag}`] = { if: [flag], at: "wilds", size: Math.abs(n) >= 3 ? 2 : 1, text, to: { [who]: n } };

/** 표시가 아니라 손과 말로 저지른 일: "이름:사람". 싸우지 않는 사람을 죽이거나, 까닭 없이 치거나, 던졌거나, 겁을 주어 입을 막았거나, 거짓말을 하다 들켰다. */
interface HandDeed { size: Deed["size"]; traits: Trait[]; n: number; end: [string, string, string]; word?: -1; told?: (name: string) => [string, string]; /** 누구 짓인지 모를 때 도는 말. */ veil?: (name: string) => string }
const HANDS: Record<"slay" | "strike" | "shove" | "gag" | "lie" | "steal" | "paw" | "filch" | "fleece" | "charm" | "prowl" | "breakin", HandDeed> = {
  slay: { size: 4, traits: ["slay", "bully"], n: -6, end: ["을", "를", " 죽였다"], word: -1, told: (q) => [`${josa(q, "을", "를")} 죽였다며. 칼도 안 든 사람을.`, "길에서 만나는 사람마다 벤다던데. 눈을 마주치지 말라더라."], veil: (q) => `${josa(q, "이", "가")} 죽은 채로 발견됐대. 누구 짓인지 본 사람이 없어. 다들 밤길 조심해.` },
  strike: { size: 2, traits: ["bully"], n: -4, end: ["을", "를", " 까닭 없이 쳤다"], word: -1, told: (q) => [`${josa(q, "을", "를")} 때렸다며. 뭘 잘못했다고.`, "인사 대신 주먹을 내민다던데."] },
  shove: { size: 1, traits: ["bully"], n: -2, end: ["을", "를", " 밀치고 들어 옮겼다"] },
  gag: { size: 2, traits: ["bully"], n: -3, end: ["을", "를", " 겁주어 입을 막으려 했다"], word: -1, told: (q) => [`${q}한테 입 다물라고 을렀다며. 그러면 더 떠들고 싶어지는 게 사람인데.`, "소문내는 사람 혀를 모으러 다닌다던데. …난 아무 말도 안 했어."] },
  lie: { size: 1, traits: ["lie"], n: -2, end: ["에게", "에게", " 거짓말을 하다 들켰다"] },
  // 주인과 이웃에게는 steal로, 그 자리에서 본 동료에게는 filch와 fleece로 남는다. 동료마다 여기는 것이 다르다
  steal: { size: 2, traits: [], n: -4, end: ["의", "의", " 것을 훔쳤다"], word: -1, told: (q) => [`${q}네 물건에 손댔다며. 여긴 다들 문도 안 잠그고 살던 데야.`, "저 일행이 왔다 가면 숟가락 수가 안 맞는다던데. 주머니 단속 잘해."], veil: (q) => `${q}네가 털렸대. 누가 그랬는지 아무도 몰라. 우리 집도 어제 자물쇠 새로 달았어.` },
  paw: { size: 1, traits: [], n: -2, end: ["의", "의", " 것에 손을 대다 들켰다"] },
  filch: { size: 1, traits: ["filch"], n: 0, end: ["의", "의", " 것에 몰래 손을 댔다"] },
  charm: { size: 2, traits: ["charm"], n: -3, end: ["을", "를", " 주문으로 홀렸다"], word: -1, told: (q) => [`${q}한테 주문을 걸었다며. 본인은 웃고 있었대. 그게 더 무섭더라.`, "눈 마주치고 노래하면 마음을 뺏긴다던데. 난 귀 막고 있을게."] },
  fleece: { size: 1, traits: ["fleece"], n: 0, end: ["의", "의", " 것을 슬쩍했다"] },
  prowl: { size: 1, traits: ["prowl"], n: 0, end: ["의", "의", " 집에 밤을 틈타 몰래 들어갔다"] },
  breakin: { size: 1, traits: [], n: -2, end: ["의", "의", " 집에 몰래 들어갔다가 한밤중에 들켰다"], word: -1, told: (q) => [`밤중에 ${q}네 집 안에 서 있었다며. 물건은 그대로라는데, 그게 더 무섭지.`, "요새는 다들 빗장을 두 개씩 질러. 누구 때문이겠어."] },
};
export type Hand = keyof typeof HANDS;
/** 붙잡은 적을 어떻게 했는가: "spare:지역", "reap:지역". 지역마다 한 번 적힌다. */
const PLACES: Record<Land, string> = { wilds: "트라이보어 길가", lair: "크래그모 소굴", phandalin: "판달린", manor: "저택 지하", forest: "네버윈터 숲", castle: "크래그모 성", tor: "와이번 토르", mine: "메아리 동굴" };
const CAUGHT: Record<"spare" | "reap", Omit<Deed, "at" | "text"> & { text: (place: string) => string }> = {
  spare: { size: 1, traits: ["spare"], text: (q) => `${q}에서 무릎 꿇은 적을 놓아주었다`, word: 1, side: { goblin: 1, zhent: 1, bandit: 1 }, told: ["졌다고 하면 보내 준다며? 요즘 그런 사람들이 다 있네.", "잡은 놈한테 여비까지 쥐여서 보냈다던데. 그건 좀 과하지 않나."] },
  reap: { size: 2, traits: ["reap"], text: (q) => `${q}에서 무릎 꿇은 적을 베었다`, word: -1, side: { goblin: -2, zhent: -1, bandit: -1 }, fierce: true, told: ["손 들고 나온 놈을 그냥 베었다며. 나쁜 놈이긴 했겠지. 그래도.", "저 사람들한테는 항복이 안 통한다던데. 줄 세워 놓고 하나씩 벴다고."] },
};
/** 이 이름의 일. 없으면 null. */
export function deedOf(id: string): Deed | null {
  if (Object.hasOwn(DEEDS, id)) return DEEDS[id];
  const [how, who] = id.split(":");
  if (who && Object.hasOwn(CAUGHT, how) && Object.hasOwn(PLACES, who)) return { ...CAUGHT[how as "spare" | "reap"], at: who as Land, text: CAUGHT[how as "spare" | "reap"].text(PLACES[who as Land]) };
  if (!who || !Object.hasOwn(HANDS, how) || !Object.hasOwn(PEOPLE, who)) return null;
  const h = HANDS[how as Hand], name = PEOPLE[who as Npc].name, [a, b, c] = h.end;
  // 나쁜 자들이 도둑맞은 일은 마을의 흠이 아니다. 저희끼리만 기억한다
  if (how === "steal" && !harmless(who as Npc) && !isPal(who)) return { at: "wilds", size: h.size, traits: [], text: `${josa(name, a, b)}${c}`, to: { [who]: h.n }, side: PEOPLE[who as Npc].side ? { [PEOPLE[who as Npc].side!]: -2 } : undefined };
  return { at: "wilds", size: h.size, traits: h.traits, text: `${josa(name, a, b)}${c}`, to: { [who]: h.n }, word: h.word, told: h.told?.(name) };
}
/** 싸우지 않는 사람. 이들을 해치면 누구나 나쁘게 여긴다. */
export const harmless = (who: Npc): boolean => PLAIN.includes(PEOPLE[who].side ?? "") && !["digger", "hired", "adan"].includes(PEOPLE[who].side!);

/** 이 사람이 그 일을 얼마나 무겁게 여기는가. */
export function weigh(who: Npc, id: string): number {
  const d = deedOf(id);
  if (!d) return 0;
  const own = d.to?.[who];
  if (own !== undefined) return own;
  if (isPal(who)) {
    if (id.includes(".")) return 0;
    const v = VALUES[who], n = (d.traits ?? []).reduce((a, t) => a + (v.likes.includes(t) ? 1 : v.hates.includes(t) ? -1 : 0), 0);
    // 싸우지 않는 사람을 죽인 일은 누구도 그냥 넘기지 않는다
    return n ? Math.sign(n) * d.size : d.traits?.includes("slay") ? -d.size / 2 : 0;
  }
  const side = PEOPLE[who].side ?? "";
  return d.side?.[side] ?? (PLAIN.includes(side) && d.word ? d.word * (d.size === 4 ? 3 : d.size === 2 ? 1.5 : 1) : 0);
}

/** 동료끼리의 사이: 처음의 사이와, 표시마다 달라지는 만큼. */
export const TIES: Record<string, { two: [Pal, Pal]; from: number; by: [flag: string, n: number][]; text: [bad: string, mid: string, good: string] }> = {
  surnai: { two: ["surina", "naivara"], from: -1, by: [["naivara_truce", 2], ["naivara_truth", 1], ["tie_surnai", 2], ["tie_surnai_no", -2]], text: ["수리나는 나이바라가 앞서 걸으면 손을 칼자루에 얹는다.", "서로의 등을 보며 걷는다. 말은 길에 대한 것뿐이다.", "수리나가 앞길을 물으면 나이바라가 대답한다. 두 번 보고 왔다고."] },
  surcor: { two: ["surina", "cora"], from: 0, by: [["cora_honest", 1], ["tie_surcor", 2], ["tie_surcor_no", -2]], text: ["수리나는 밤마다 허리끈의 고리를 센다. 코라는 그것을 듣는다.", "코라는 훔치고, 수리나는 세고, 아침이면 수가 맞는다.", "코라는 이제 수리나의 것에는 손대지 않는다. 가끔 하나를 더 얹어 둔다."] },
  corcal: { two: ["cora", "callista"], from: 0, by: [["cora_paper", 1], ["tie_corcal", 2], ["tie_corcal_no", -2]], text: ["검은 뱀과 하프는 같은 모닥불을 쬐지 않는다.", "둘 다 상대가 누구 밑에 있었는지 안다. 아직은 농담처럼 묻는다.", "둘이 귓속말을 하면 다음 날 누군가의 주머니가 가벼워진다."] },
  rowgur: { two: ["rowan", "gureum"], from: 2, by: [["tie_rowgur", 1], ["tie_rowgur_no", -3], ["rowan_pushed", -1]], text: ["로완은 구름이 따라 준 차에 손을 대지 않는다.", "로완은 웃고 구름은 차를 따른다. 둘 다 하지 않은 말이 있다.", "스무 해를 함께 산 자매처럼 다툰다. 짧게 다투고, 금방 푼다."] },
  rowwes: { two: ["rowan", "westra"], from: 0, by: [["westra_rowan", 1], ["westra_swear", 1], ["tie_rowwes", 2], ["tie_rowwes_no", -2]], text: ["로완은 웨스트라의 검이 닿지 않는 쪽에 앉는다.", "웨스트라는 로완을 한참 볼 때가 있다. 로완은 그것을 안다.", "로완이 농담을 하면 웨스트라가 반 박자 늦게 웃는다."] },
  resroy: { two: ["reshana", "roywyn"], from: 0, by: [["star_slept", -1], ["star_scholar", -1], ["tie_resroy", 2], ["tie_resroy_no", -2]], text: ["레샤나는 로이윈이 수첩을 꺼내면 자리를 옮긴다.", "로이윈이 묻고, 레샤나가 묻지 않은 것에 대답한다.", "로이윈은 이제 꺾기 전에 먼저 묻는다. 레샤나는 가끔 대답을 받아쓰게 해 준다."] },
};

// ---- 소문을 말하는 입

/** 짐승과 죽은 이는 소문을 모른다. */
const DEAF = ["wolf", "horse", "flock", "wyvern", "count", "orsa", "maud", "brann", "mung", "drake"];
export const gossips = (who: Npc): boolean => !DEAF.includes(PEOPLE[who].side ?? "") && !["mossy", "limp"].includes(who);
/** 편하게 말을 놓는 사람들은 소문을 제 입으로 옮긴다. 나머지는 지문이 전한다. */
export const BLUNT: Npc[] = ["nan", "brum", "dagna", "hilde", "edran", "petra", "obb", "grun", "asha", "pirn", "gaspa", "morgan", "doret", "brina", "iso"];

const cap = (text: string) => text.replace(/다$/, "다는");
/** who가 우리를 보고 꺼내는 첫마디. hop은 몇 사람을 건너온 말인가, first면 처음 보는 사이다. */
export function hearsay(who: Npc, id: string, hop: number, first = false, hid = false): { by: Npc | "n"; text: string } | null {
  const d = deedOf(id), [hand, whom] = id.split(":"), veil = hid && whom && HANDS[hand as Hand]?.veil;
  if (!d?.told) return null;
  if (veil) {
    const name = PEOPLE[whom as Npc].name;
    if (hand === "steal") return whom === who ? { by: "n", text: `${josa(name, "이", "가")} 말을 하다 말고 등 뒤를 돌아본다. 자물쇠가 새것이다. 간밤에 없어진 것이 있다고, 누구를 봤으면 말해 달라고 한다.` }
      : BLUNT.includes(who) ? { by: who, text: veil(name) } : { by: "n", text: `${josa(PEOPLE[who].name, "이", "가")} 목소리를 낮춘다. ${name}네에 도둑이 들었는데, 누구 짓인지 본 사람이 없다고 한다. 이야기하는 동안 한 손은 줄곧 제 주머니 위에 있다.` };
    return BLUNT.includes(who) ? { by: who, text: veil(name) } : { by: "n", text: `${josa(PEOPLE[who].name, "이", "가")} 목소리를 낮춘다. ${josa(name, "이", "가")} 죽은 채로 발견되었는데, 누구 짓인지 본 사람이 없다고 한다. 말하는 내내 문 쪽을 살핀다.` };
  }
  const told = d.told[hop >= 3 ? 1 : 0];
  if (first) return { by: "n", text: `처음 보는 사이인데, 눈길이 이쪽에 조금 오래 머문다. 소문이 먼저 와 있던 모양이다. ${cap(d.text)} 이야기${hop >= 3 ? "가, 꽤 부풀어서" : ""}.` };
  if (BLUNT.includes(who)) return { by: who, text: told };
  const name = PEOPLE[who].name, n = weigh(who, id), far = hop >= 3 ? " 말이 여기까지 오는 동안 꽤 부푼 모양이다." : "";
  const how = n > 0 ? "눈이 조금 커지고, 어깨가 풀린다." : n < 0 ? "손이 멎고, 눈이 이쪽 무기에서 떨어지지 않는다." : "머리부터 발끝까지 다시 훑어본다.";
  return { by: "n", text: `${josa(name, "은", "는")} 당신을 알아본다. ${cap(d.text)} 이야기를 이미 들은 눈치다. ${how}${far}` };
}
/** 나쁜 말을 듣고도 who가 우리 편을 들었다. */
export function vouch(who: Npc, id: string): { by: Npc | "n"; text: string } {
  const text = deedOf(id)!.text;
  if (BLUNT.includes(who)) return { by: who, text: "험담하는 놈이 있길래 내가 그 자리에서 말을 잘라 버렸어. 그럴 사람들이 아니라고. …아니지?" };
  return { by: "n", text: `${cap(text)} 이야기가 ${PEOPLE[who].name}의 귀에도 들어온 모양이다. 믿지 않는다고 한다. 그런 말을 옮기지 말라고, 이미 사람들에게 일러두었다고도 한다.` };
}
/** 떠난 동료가 머무는 곳. 맵의 `_left` 자리와 맞춘다. */
export const REFUGE: Record<Pal, string> = {
  surina: "판달린의 여관", vistra: "판달린의 여관", cora: "판달린의 여관", callista: "판달린의 여관", rowan: "판달린의 여관", gureum: "판달린의 여관", roywyn: "판달린의 여관", tallis: "판달린의 여관",
  naivara: "트라이보어 길의 돌무더기 길표 곁", westra: "판달린의 묘지", reshana: "네버윈터 숲의 천둥나무 곁", vola: "와이번 토르의 벼랑 턱",
};
/** 사이의 이름. */
export const STAGES = ["등 돌림", "경계", "보통", "호감", "각별"] as const;
/** 소문 없이도 몸짓에서 드러나는 사이. */
export function bearing(who: Npc, stage: number): string | null {
  const name = PEOPLE[who].name;
  return stage === 0 ? `${josa(name, "은", "는")} 이쪽을 보지 않는다. 말은 듣고 있지만, 그뿐이다.` : stage === 1 ? `${josa(name, "이", "가")} 반걸음 물러선다. 이쪽에서 눈은 떼지 않는다.` : stage === 3 ? `${josa(name, "이", "가")} 먼저 고개를 끄덕인다. 아는 얼굴을 보는 눈이다.` : stage === 4 ? `눈이 마주치자 ${name}의 얼굴이 먼저 웃는다.` : null;
}
