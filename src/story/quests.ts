// 임무 기록에 적히는 글. 있었던 일(깃발)이 조건을 채우면 한 줄씩 적히고, 한 번 적힌 줄은 지워지지 않는다.
// 누가 죽거나 떠나도 막히지 않게, 끝나는 길마다 끝맺는 줄을 둔다. 진행은 src/sim/tale.ts가 맡는다.
//
// 아직 모르는 것은 적지 않는다. 글과 표시는 "일행이 아는 것"만 말한다.

/** 이름이 모두 있었던 일인가. "~자리"는 그 자리의 내레이션을 들은 것이다. */
export type Has = (...names: string[]) => boolean;

export interface Entry {
  id: string;
  if: (h: Has) => boolean;
  text: string;
  /** 이 줄로 임무가 끝난다. */
  end?: "done" | "fail";
}
export interface Goal {
  id: string;
  if: (h: Has) => boolean;
  text: string;
  /** 지도에 표시할 곳: "맵:자리" (GameMap.places의 id). */
  at?: string[];
}
export interface Quest {
  title: string;
  /** 큰 줄기의 이야기. 목록의 맨 위에 둔다. */
  main?: boolean;
  /** 첫 줄이 적히면 임무가 시작된다. */
  entries: Entry[];
  goals: Goal[];
}

/** 자리를 떠났거나 죽었다. */
const lost = (h: Has, who: string) => h(`${who}_dead`) || h(`${who}_gone`);
/** 우리에서 풀려나 떠났거나, 다시는 구할 수 없다. */
const settled = (h: Has, who: string) => h(`${who}_free`) || lost(h, who);

export const QUESTS: Record<string, Quest> = {
  cargo: {
    title: "사라진 짐",
    main: true,
    entries: [
      { id: "wake", if: (h) => h("wilds"), text: "트라이보어 길에서 상단이 습격당했다. 마차 셋에 사람 열넷이었다. 정신을 차려 보니 남은 것은 부서진 마차 하나뿐이었다." },
      { id: "boots", if: (h) => h("boots"), text: "고블린의 발자국 사이에 사람의 장화 자국이 하나 섞여 있었다. 걸음에 서두른 기색이 없었다." },
      { id: "coffer", if: (h) => h("saw_coffer"), text: "숲에 버려진 '채굴 장비' 상자를 찾았다. 안에는 광석이 아니라 사람이 지낸 흔적이 있었다." },
      { id: "person", if: (h) => h("surina_truth"), text: "상단이 나르던 짐은 살아 있는 사람이었다." },
      { id: "felled", if: (h) => h("felled_hint"), text: "서쪽 큰길에는 나무 스무 그루가 가지런히 찍혀 넘어가 있다. 고블린의 도끼가 아니다. 상단의 뒤를 미리 끊어 둔 사람들이 있다." },
      { id: "cave", if: (h) => h("cave"), text: "고블린들은 상자 속 사람을 북쪽의 크래그모 굴로 끌고 갔다." },
      { id: "hired", if: (h) => h("hired_blades"), text: "우연한 습격이 아니다. 누군가 네버윈터에서 갓 찍은 금화를 주고 고블린을 샀다." },
      { id: "noble", if: (h) => h("noble_hint"), text: "일을 시킨 쪽은 붉은 봉랍에 반지를 찍는다. 네버윈터 귀족들이 하는 식이다. 이름은 어디에도 없다." },
      { id: "name", if: (h) => h("saw_name"), text: "상자 속 사람이 남긴 천에 푸른 실로 이름이 수놓여 있었다. 누군가 뜯어낸 자국도 함께." },
      { id: "moved", if: (h) => h("moved_on"), text: "짐은 벌써 굴을 떠났다. 굴에서는 하룻밤만 맡아 두고 다른 곳으로 옮겼다." },
      { id: "castle", if: (h) => h("castle_name") || h("castle"), text: "짐이 향한 곳은 크래그모 성이다. 사흘 걸리는 길이라고 한다." },
      { id: "where", if: (h) => h("castle", "phandalin_in"), text: "성의 자리를 알아냈다. 판달린의 북쪽 숲길로 나가 북동쪽으로 사흘, 절벽 위다." },
      { id: "found", if: (h) => h("castle_found"), text: "사흘을 걸어 크래그모 성에 닿았다. 땅이 갈라져 두 동강이 난 폐허다." },
      { id: "rowan", if: (h) => h("rowan_met"), text: "상자 속 사람을 찾았다. 이름은 로완. 인사보다 먼저 오늘이 며칠인지 물었다." },
      { id: "blood", if: (h) => h("rowan_blood"), text: "로완에게 네버윈터 옛 왕가의 피가 흐른다고들 한다. 정말인지는 로완 자신도 모른다." },
      { id: "door", if: (h) => h("mine_door"), text: "판달린 근처의 오래된 광산에 피를 알아보는 문이 있다. 배후의 귀족은 로완을 그 앞에 세우려 한다." },
      { id: "convoy", if: (h) => h("convoy_known") || h("rowan_moved"), text: "성에서 일이 늦어지면 짐을 다시 옮긴다. 창문을 막은 마차 한 대에 싣고, 오크들이 비운 황야의 전쟁길로." },
      { id: "saved", if: (h) => h("rowan_saved") && !h("rowan_given") && !h("rowan_moved"), text: "로완은 제 발로 성을 걸어 나왔다.", end: "done" },
      { id: "road", if: (h) => h("rowan_saved", "rowan_moved") && !h("rowan_given"), text: "황야의 길가에서 로완을 만났다. 마차에서 내린 것도, 거기까지 걸어간 것도 로완 자신이었다.", end: "done" },
      { id: "sold", if: (h) => h("rowan_sold_town"), text: "로완을 조사관에게 넘기고 금화를 받았다. 저녁이 되기 전에 두 사람은 마을에 없었다.", end: "fail" },
      { id: "given", if: (h) => h("rowan_given") && !h("rowan_sold_town"), text: "로완은 심부름꾼에게 넘어갔다. 큰길을 따라 네버윈터 쪽으로 갔다.", end: "fail" },
      { id: "dead", if: (h) => h("rowan_dead") && !h("rowan_given"), text: "로완이 죽었다. 날짜를 세던 줄은 거기서 끝났다.", end: "fail" },
      { id: "vanished", if: (h) => h("rowan_gone") && !h("rowan_given") && !h("rowan_saved") && !h("rowan_dead"), text: "로완은 혼자 성을 떠났다. 어디로 갔는지는 아무도 모른다.", end: "fail" },
    ],
    goals: [
      { id: "track", if: (h) => !h("cave") && !h("castle_name") && !h("castle") && !h("~lairfront") && !h("saw_coffer"), text: "북쪽 숲으로 끌려간 짐의 자국을 쫓는다.", at: ["wilds:cart"] },
      { id: "trail", if: (h) => !h("cave") && !h("castle_name") && !h("castle") && !h("~lairfront") && h("saw_coffer"), text: "상자는 비었다. 북쪽 숲길을 따라가며 짐이 간 곳을 알아낸다.", at: ["wilds:post"] },
      { id: "lair", if: (h) => (h("cave") || h("~lairfront")) && !h("castle_name") && !h("castle"), text: "크래그모 소굴에서 짐이 어떻게 되었는지 알아낸다.", at: ["wilds:lair", "lair:hall"] },
      { id: "ask", if: (h) => h("castle_name") && !h("castle"), text: "판달린에서 크래그모 성의 자리를 아는 사람을 찾는다. 오래 산 사람, 멀리 다닌 사람, 비싼 소식을 파는 사람.", at: ["wilds:eastroad", "lair:townway", "phandalin:plaza"] },
      { id: "castle", if: (h) => h("castle") && !h("castle_found"), text: "크래그모 성으로 떠난다. 판달린의 북쪽 숲길로 나가 사흘 길이다.", at: ["phandalin:north", "lair:castleway"] },
      { id: "seek", if: (h) => h("castle_found") && !h("rowan_met") && !h("rowan_moved"), text: "크래그모 성에서 상자 속 사람을 찾는다.", at: ["castle:tower"] },
      { id: "wagon", if: (h) => h("rowan_moved") && !h("rowan_saved") && !h("rowan_given"), text: "황야의 전쟁길에서 창문을 막은 마차를 찾는다. 하룻밤을 쉬면 떠나고 없을 것이다.", at: ["tor:warpath"] },
      { id: "out", if: (h) => h("rowan_met") && !h("rowan_moved"), text: "로완이 성에서 나갈 길을 연다. 어디로 갈지는 로완이 정하게 둔다.", at: ["castle:tower"] },
    ],
  },
  ways: {
    title: "소굴로 들어가는 길",
    entries: [
      { id: "front", if: (h) => h("~lairfront") || h("three_ways"), text: "크래그모 소굴의 정문은 호수 북쪽 끝의 절벽에 있다. 그만큼 지켜보는 눈도 많다." },
      { id: "low", if: (h) => h("~lairlow") || h("three_ways"), text: "정문 서쪽 물가에 낮은 굴이 하나 더 있다. 평소에는 물에 잠겨 있다." },
      { id: "wheel", if: (h) => h("three_ways"), text: "호수 동쪽, 강의 목을 막은 수문을 열면 물이 빠진다." },
      { id: "vent", if: (h) => h("~lairvent") || h("three_ways"), text: "절벽 위에는 연기가 새는 바위틈이 있다. 한번 내려가면 그리로는 다시 올라오지 못한다." },
      { id: "open", if: (h) => h("sluice_open") && (h("~lairlow") || h("three_ways")), text: "수문을 열어 호수의 물을 뺐다. 이제 낮은 굴로 걸어 들어갈 수 있다." },
      { id: "in", if: (h) => h("lair"), text: "크래그모 소굴 안으로 들어섰다.", end: "done" },
    ],
    goals: [
      { id: "front", if: () => true, text: "정문으로 들어간다.", at: ["wilds:lair"] },
      { id: "sluice", if: (h) => h("three_ways") && !h("sluice_open"), text: "수문을 열어 물에 잠긴 굴을 드러낸다.", at: ["wilds:sluice"] },
      { id: "low", if: (h) => h("sluice_open") && (h("~lairlow") || h("three_ways")), text: "물이 빠진 낮은 굴로 들어간다.", at: ["wilds:lairlow"] },
      { id: "vent", if: (h) => h("~lairvent") || h("three_ways"), text: "절벽 위의 바위틈으로 뛰어내린다.", at: ["wilds:lairvent"] },
    ],
  },
  halves: {
    title: "갈라진 성",
    entries: [
      { id: "rift", if: (h) => h("saw_rift") || h("castle_deadlock"), text: "성은 틈을 사이에 두고 둘로 나뉘었다. 남쪽은 왕, 북쪽은 네버윈터의 심부름꾼이 차지했다." },
      { id: "guest", if: (h) => h("castle_guest"), text: "정문의 초병이 우리를 손님으로 들여보냈다. 칼을 뽑지 않는 한 고블린들은 모른 척할 것이다." },
      { id: "lock", if: (h) => h("castle_deadlock"), text: "왕은 다리를 쥐고 값을 더 부른다. 심부름꾼은 상자 속 사람을 쥐고 버틴다. 흥정은 사흘째 멎어 있다." },
      { id: "urg", if: (h) => h("urg_met"), text: "왕의 이름은 우르그다. 통에서 뜯어낸 쇠테를 왕관 삼아 쓴다. 무엇보다 왕 대접을 받고 싶어 한다." },
      { id: "valen", if: (h) => h("valen_met"), text: "심부름꾼의 이름은 발렌이다. 문양을 새긴 반지를 끼었고, 향냄새를 풍긴다. 상자 속 사람을 '물건'이라고 부른다." },
      { id: "job", if: (h) => h("valen_job"), text: "발렌은 다리를 내려 주면 팔십 닢을 주겠다고 한다. 그러고 나면 상자 속 사람을 데리고 떠날 것이다." },
      { id: "orders", if: (h) => h("saw_orders"), text: "심부름꾼의 편지를 읽었다. '문이 열리면 왕이 생긴다. 열리지 않으면, 처음부터 아무도 없었던 것이다.'" },
      { id: "deal", if: (h) => h("urg_deal") && !h("feud_king"), text: "왕이 상자 속 사람에게서 손을 뗐다." },
      { id: "quit", if: (h) => h("hanel_quit"), text: "하넬의 용병들이 짐을 싸서 떠났다. 심부름꾼은 혼자 남았다." },
      { id: "feud", if: (h) => h("feud"), text: "왕의 고블린들과 심부름꾼의 용병들이 다리 위에서 맞붙었다." },
      { id: "king", if: (h) => h("feud_king"), text: "왕의 편이 이겼다. 심부름꾼들은 다리를 건너지 못했다.", end: "done" },
      { id: "envoy", if: (h) => h("feud_envoy"), text: "심부름꾼의 편이 이겼다. 성한 사람은 거의 없다." },
      { id: "walk", if: (h) => h("valen_walk"), text: "발렌은 빈손으로 돌아갔다. 그를 보낸 사람은 실패한 사람을 다시 부르지 않는다고 했다.", end: "done" },
      { id: "sold", if: (h) => h("rowan_given") && !h("rowan_sold_town"), text: "심부름꾼은 원하던 것을 얻어 떠났다.", end: "done" },
      { id: "urgdead", if: (h) => h("urg_dead"), text: "왕이 쓰러졌다. 쇠테는 도로 쇠테가 되었다." },
      { id: "valendown", if: (h) => h("valen_spared"), text: "발렌을 때려눕혔다. 깨어나면 부를 사람도, 돌아갈 곳도 없을 것이다. 반지는 남았다.", end: "done" },
      { id: "valendead", if: (h) => h("valen_dead") && !h("valen_spared"), text: "발렌이 죽었다. 반지만 남았다.", end: "done" },
      { id: "out", if: (h) => h("rowan_saved"), text: "로완이 떠나자 흥정할 거리도 남지 않았다.", end: "done" },
      { id: "ash", if: (h) => h("rowan_dead") && !h("rowan_given") && !h("rowan_saved"), text: "로완이 죽자 흥정할 거리도 남지 않았다.", end: "fail" },
    ],
    goals: [
      { id: "king", if: (h) => !h("urg_met") && !lost(h, "urg"), text: "성의 남쪽을 차지한 고블린 왕을 만나 본다.", at: ["castle:throne"] },
      { id: "envoy", if: (h) => !h("valen_met") && !lost(h, "valen"), text: "틈 건너 북쪽에 있는 네버윈터의 심부름꾼을 만나 본다.", at: ["castle:guestroom"] },
      { id: "side", if: (h) => h("urg_met") && h("valen_met") && !h("feud") && !h("urg_deal") && !lost(h, "urg") && !lost(h, "valen"), text: "왕과 심부름꾼 가운데 누구와 손잡을지, 아니면 둘을 맞붙일지 정한다." },
      { id: "bridge", if: (h) => h("saw_rift") && !h("bridge_down"), text: "틈을 건널 길을 찾는다. 다리의 도르래는 남쪽에 있다.", at: ["castle:bridge"] },
    ],
  },
  cloaks: {
    title: "붉은 망토",
    entries: [
      { id: "toll", if: (h) => h("toll_met") || h("rik_met") || h("idris_met"), text: "붉은 망토를 두른 패거리가 판달린을 쥐고 있다. 들머리에서는 통행세를, 가게마다 보호비를 걷는다." },
      { id: "coin", if: (h) => h("town_coin"), text: "이들이 쓰는 돈은 네버윈터에서 갓 찍은 금화다. 도적에게 어울리는 돈이 아니다." },
      { id: "mine", if: (h) => h("mine_watch"), text: "붉은 망토가 받은 일은 둘이다. 마을을 조용히 시킬 것, 옛 광산 쪽 길을 비워 둘 것." },
      { id: "idris", if: (h) => h("idris_met"), text: "두목 자리에 앉은 사람은 이드리스다. 윗마을의 선술집 '잠자는 거인'의 뒷방에 있다." },
      { id: "bell", if: (h) => h("bell_hint"), text: "예전에는 광장의 종이 울리면 마을 사람이 모두 나왔다고 한다. 지금은 마음먹은 사람만 나올 것이다." },
      { id: "way", if: (h) => h("culvert"), text: "개울 위쪽, 바위 밑의 굴이 저택 뒤로 이어진다." },
      { id: "in", if: (h) => h("cloak_in"), text: "이드리스와 한솥밥을 먹기로 했다. 이제 붉은 망토는 우리를 막지 않는다." },
      { id: "sold", if: (h) => h("dagna_sold"), text: "다그나가 숨긴 칼을 이드리스에게 일러바쳤다. 그 뒤로 대장간에서는 망치 소리가 나지 않는다." },
      { id: "payroll", if: (h) => h("payroll"), text: "저택에서 품삯 장부를 읽었다. 일이 끝나면 붉은 망토의 품삯은 치르지 않을 셈이다. 받을 사람이 남지 않을 테니까." },
      { id: "rung", if: (h) => h("bell_rung"), text: "광장의 종을 쳤다." },
      { id: "bought", if: (h) => h("cloaks_bought"), text: "이드리스가 망토를 벗어 의자에 걸어 두고 마을을 떠났다. 칼은 뽑지 않았다.", end: "done" },
      { id: "won", if: (h) => h("bell_won"), text: "종소리에 나온 사람들과 함께 붉은 망토를 몰아냈다.", end: "done" },
      { id: "real", if: (h) => h("hester_hint") || h("hester_boss"), text: "이드리스는 앞에 세운 사람이다. 진짜 두목은 저택 지하의 동쪽 끝 방에 있다." },
      { id: "hester", if: (h) => h("hester_met"), text: "진짜 두목은 네버윈터에서 온 측량사 헤스터다. 저택 밑의 옛 문을 열려고 사람을 부린다." },
      { id: "turned", if: (h) => h("hester_turned", "town_free"), text: "헤스터는 자기도 '남은 자들'에 든다는 것을 알고 떠났다. 삯을 치를 사람이 없어지자 붉은 망토도 흩어졌다.", end: "done" },
      { id: "headless", if: (h) => h("hester_dead", "town_free") && !h("bell_won"), text: "헤스터가 쓰러졌다. 삯을 치를 사람이 없어지자 마을의 붉은 망토도 흩어졌다.", end: "done" },
      { id: "beat", if: (h) => h("beat_tavern", "town_free") && !h("bell_won"), text: "선술집의 붉은 망토를 쓰러뜨렸다. 나머지는 짐도 못 챙기고 달아났다.", end: "done" },
    ],
    goals: [
      { id: "idris", if: (h) => !h("idris_met") && !lost(h, "idris"), text: "윗마을의 선술집에서 붉은 망토를 부리는 사람을 만나 본다.", at: ["phandalin:tavern"] },
      { id: "pay", if: (h) => (h("payroll_hint") || h("idris_fear") || h("town_coin")) && !h("payroll"), text: "품삯이 어디에서 오는지 저택 폐허에서 알아낸다.", at: ["phandalin:manor"] },
      { id: "show", if: (h) => h("payroll", "idris_met") && !lost(h, "idris"), text: "품삯 장부의 마지막 장에 적힌 것을 이드리스에게 알린다.", at: ["phandalin:tavern"] },
      { id: "deep", if: (h) => (h("hester_hint") || h("payroll", "manor_deep")) && !h("hester_met") && !lost(h, "hester"), text: "저택 지하에서 붉은 망토에게 삯을 주는 사람을 찾는다.", at: ["phandalin:manor", "manor:study"] },
      { id: "ally", if: (h) => h("bell_hint") && !h("bell_rung"), text: "종이 울리면 나와 줄 마을 사람을 모으고, 때가 되면 광장의 종을 친다.", at: ["phandalin:plaza"] },
    ],
  },
  cellar: {
    title: "열둘까지 세는 소리",
    entries: [
      { id: "hatch", if: (h) => h("manor_deep"), text: "저택 폐허의 바닥에 돌을 얹어 막은 뚜껑문이 있다. 그 밑에서 무언가 열둘까지 세고 처음부터 다시 센다." },
      { id: "in", if: (h) => h("manor_in"), text: "트레센다 저택의 지하로 들어섰다. 남쪽으로 갈수록 깊고, 깊을수록 오래되었다." },
      { id: "met", if: (h) => h("counter_met"), text: "계단 밑에서 세고 있던 것을 만났다. 앞치마를 두른 외눈이다. 비밀 하나를 주면 비밀 하나를 돌려준다고 한다." },
      { id: "nurse", if: (h) => h("nurse_known"), text: "세는 것은 이 집의 유모였다. 오크가 온 날 아이 열둘을 숨기고, 열셋째를 찾다가 이름을 잊었다." },
      { id: "plaque", if: (h) => h("plaque_read"), text: "납골당의 비석에는 아이 이름이 열둘, 그리고 빈칸이 하나 있다." },
      { id: "name", if: (h) => h("child_name"), text: "열셋째 아이의 이름은 니아다." },
      { id: "shoe", if: (h) => h("shoe_found"), text: "저수조의 물길에 아이의 뜨개 신발이 걸려 있었다. 아주 오래전에 누군가 그리로 빠져나갔다." },
      { id: "nan", if: (h) => h("nan_shoe"), text: "니아는 살아 있었다. 광장에서 사과를 파는 난 할멈이다." },
      { id: "fed", if: (h) => h("counter_fed"), text: "세는 것을 위층으로 꾀어 보냈다. 붉은 망토 둘은 비밀을 하나씩 잃고 달아났다." },
      { id: "rest", if: (h) => h("counter_rest"), text: "유모는 열셋까지 세고, 앞치마를 접어 두고 떠났다.", end: "done" },
      { id: "dead", if: (h) => h("counter_dead"), text: "계단 밑의 셈이 멎었다. 열셋에는 끝내 닿지 못했다.", end: "done" },
    ],
    goals: [
      { id: "down", if: (h) => !h("manor_in"), text: "저택 지하로 내려갈 길을 찾는다. 뚜껑문의 돌을 치우거나, 다른 길을 알아낸다.", at: ["phandalin:manor"] },
      { id: "hear", if: (h) => h("manor_in") && !h("counter_met"), text: "계단 밑에서 세는 것이 무엇인지 알아낸다.", at: ["manor:count"] },
      { id: "find", if: (h) => (h("nurse_known") || h("thirteenth")) && !h("child_name"), text: "열셋째 아이의 이름을 알아낸다.", at: ["manor:crypt"] },
      { id: "call", if: (h) => h("counter_met", "child_name"), text: "계단 밑의 세는 것에게 '니아'라는 이름을 불러 준다.", at: ["manor:count"] },
    ],
  },
  miners: {
    title: "셋이 갔으니 셋이 온다",
    entries: [
      { id: "hint", if: (h) => h("miners_hint"), text: "천막촌의 광부 셋이 저택 지하로 끌려가 땅을 파고 있다." },
      { id: "horses", if: (h) => h("horse_hint") || h("~stablesmell"), text: "상단의 말 세 마리도 그 밑에서 흙을 나르고 있다. 이름은 후추, 가시, 꿀." },
      { id: "cart", if: (h) => h("cart_hint"), text: "동쪽 산길을 막은 통나무 뒤에 흙을 실어 내는 마차굴이 있다." },
      { id: "key", if: (h) => h("hester_freed"), text: "측량사가 감방의 열쇠를 내주었다." },
      { id: "wet", if: (h) => h("miners_wet"), text: "수문을 열었을 때 끌려온 사람도 물에 휩쓸렸다." },
      { id: "jory", if: (h) => h("jory_free"), text: "다리를 다친 조리가 제 발로 계단을 올라갔다." },
      { id: "petra", if: (h) => h("petra_free"), text: "페트라가 감방에서 나왔다. 늦으면 다시 내려오겠다고 했다." },
      { id: "obb", if: (h) => h("obb_free"), text: "늙은 광부 오브가 삽을 두고 올라갔다." },
      { id: "home", if: (h) => h("horses_home"), text: "말들이 마을로 돌아갔다." },
      { id: "all", if: (h) => h("jory_free", "petra_free", "obb_free"), text: "셋이 모두 천막촌으로 돌아왔다. 그룬은 셋을 세고, 한 번 더 세었다.", end: "done" },
      { id: "none", if: (h) => h("jory_dead", "petra_dead", "obb_dead"), text: "아무도 돌아오지 못했다.", end: "fail" },
      { id: "some", if: (h) => ["jory", "petra", "obb"].every((q) => settled(h, q)) && !h("jory_free", "petra_free", "obb_free") && !h("jory_dead", "petra_dead", "obb_dead"), text: "지하에는 이제 끌려온 사람이 없다. 셋이 모두 돌아온 것은 아니다.", end: "done" },
    ],
    goals: [
      { id: "cells", if: (h) => !settled(h, "jory") || !settled(h, "petra"), text: "저택 지하의 감방을 열고 갇힌 사람을 올려 보낸다.", at: ["phandalin:manor", "manor:cells"] },
      { id: "obb", if: (h) => !settled(h, "obb"), text: "굴 파는 곳에 남은 늙은 광부를 빼낸다.", at: ["manor:dig", "manor:olddoor"] },
      { id: "horses", if: (h) => (h("horse_hint") || h("~stablesmell")) && !h("horses_home"), text: "지하 마구간의 말들을 풀어 준다.", at: ["manor:stable"] },
    ],
  },
  olddoor: {
    title: "연습하는 문",
    entries: [
      { id: "hint", if: (h) => h("door_model") || h("door_hint") || h("door_secret"), text: "저택 밑에는 드워프가 닫은 문이 있다. 네버윈터의 귀족은 그 문을 찾느라 마을 하나를 눌러 두었다." },
      { id: "seen", if: (h) => h("door_seen"), text: "옛 문을 보았다. 한가운데에 손바닥 자국이 있고, 귀를 대면 파도 소리가 난다." },
      { id: "model", if: (h) => h("door_model"), text: "이 문은 견본이다. 산속 어딘가에 같은 솜씨로 만든 진짜 문이 있고, 크기는 꼭 일곱 배다." },
      { id: "secret", if: (h) => h("door_secret"), text: "문이 읽는 것은 피가 아닌지도 모른다. 피라고 적은 사람이 틀렸을 수 있다." },
      { id: "rowan", if: (h) => h("door_rowan"), text: "로완이 손을 대자 문에 빛이 돌았다. 열리지는 않았다." },
      { id: "voice", if: (h) => h("door_voice"), text: "탈리스가 손을 대자 목소리가 들렸다. '늦었다. 문 너머에 이미 누가 있다.'" },
      { id: "man", if: (h) => h("apple_here"), text: "사과를 깎는 젊은 남자가 하루 먼저 다녀갔다. 붉은 봉랍의 주인이다." },
      { id: "need", if: (h) => h("noble_secret"), text: "그가 찾는 것은 잃어버린 왕이 아니다. 그저 왕이 필요할 뿐이다. 찾지 못하면 만들 셈이다." },
      { id: "buried", if: (h) => h("door_buried"), text: "버팀목이 무너져 옛 문은 다시 묻혔다. 귀족은 길 하나를 잃었다.", end: "done" },
      { id: "left", if: (h) => h("door_left"), text: "옛 문을 그대로 두었다. 산으로 가는 길이 하나 남았다. 그 길을 아는 것이 우리만은 아니다.", end: "done" },
    ],
    goals: [
      { id: "see", if: (h) => !h("door_seen"), text: "저택 지하의 맨 아래에서 옛 문을 찾는다.", at: ["phandalin:manor", "manor:olddoor"] },
      { id: "choose", if: (h) => h("door_seen"), text: "문을 묻을지, 남겨 둘지 정한다.", at: ["manor:olddoor"] },
    ],
  },
  inspector: {
    title: "이름을 적지 않는 조사관",
    entries: [
      { id: "met", if: (h) => h("cedric_met"), text: "네버윈터의 조사관 세드릭이 이장의 회관에 묵고 있다. 죽은 사람 수는 묻지 않고 짐만 물었다." },
      { id: "early", if: (h) => h("cedric_early"), text: "세드릭은 습격 소식보다 하루 먼저 마을에 왔다." },
      { id: "told", if: (h) => h("cedric_told"), text: "짐이 사람이었다는 것과 성으로 갔다는 것을 세드릭에게 말하고 오십 닢을 받았다." },
      { id: "letter", if: (h) => h("cedric_letter"), text: "가방의 편지를 읽었다. 성에서 살아 나온 사람이 있거든 '그것부터 받아 두라'고 적혀 있다. 붉은 봉랍에 반지 자국이 있다." },
      { id: "quit", if: (h) => h("cedric_quit"), text: "세드릭은 '아무것도 못 찾음'이라는 보고서를 들고 떠났다. 진심인지는 알 수 없다.", end: "done" },
      { id: "sold", if: (h) => h("rowan_sold_town"), text: "세드릭은 찾던 것을 얻었다. 우리가 내준 것이다.", end: "fail" },
      { id: "down", if: (h) => h("cedric_spared", "cedric_met"), text: "세드릭을 때려눕혔다. 깨어나서는 옷깃을 털고 말없이 마을을 떠났다.", end: "done" },
      { id: "dead", if: (h) => h("cedric_dead") && h("cedric_met") && !h("cedric_spared"), text: "세드릭이 죽었다. 그를 보낸 사람은 다른 사람을 또 보낼 것이다.", end: "done" },
      { id: "gone", if: (h) => h("cedric_gone", "cedric_met") && !h("cedric_quit") && !h("cedric_dead") && !h("rowan_sold_town"), text: "세드릭이 마을에서 자취를 감추었다.", end: "done" },
    ],
    goals: [
      { id: "room", if: (h) => !h("cedric_letter"), text: "이장의 회관에 묵는 조사관이 정말로 무엇을 찾는지 알아낸다.", at: ["phandalin:hall"] },
      { id: "face", if: (h) => h("cedric_letter"), text: "편지 일로 세드릭에게 따진다.", at: ["phandalin:hall"] },
    ],
  },
  tapper: {
    title: "두드리면 우는 돌",
    entries: [
      { id: "met", if: (h) => h("roywyn_met"), text: "여관의 동쪽 방에 노움 학자 로이윈이 묵는다. 방바닥에 귀를 대고 땅이 우는 소리를 듣고 있었다." },
      { id: "forge", if: (h) => h("roywyn_forge"), text: "로이윈은 이백 년 전에 닫힌 마법 대장간을 찾고 있다. 파도 메아리 동굴 어딘가에 있다고 한다." },
      { id: "rent", if: (h) => h("roywyn_rent") && !h("roywyn_paid"), text: "방값이 스물네 닢 밀렸다. 돈을 대던 후원자가 달포째 소식이 없다." },
      { id: "seal", if: (h) => h("roywyn_seal"), text: "얼굴도 이름도 모르는 후원자는 편지마다 붉은 봉랍에 반지를 찍는다." },
      { id: "truth", if: (h) => h("roywyn_truth"), text: "로이윈의 후원자가 바로 짐의 의뢰인이었다. 문이 피로 열린다는 로이윈의 가설에서 그 상자가 나왔다." },
      { id: "map", if: (h) => h("mine_map"), text: "거래소에서 옛 광산의 지도를 손에 넣었다. 입구 자리만 불에 그슬려 있다." },
      { id: "in", if: (h) => h("roywyn_in") || h("roywyn_camp"), text: "로이윈이 우리와 함께 대장간을 찾기로 했다.", end: "done" },
      { id: "dead", if: (h) => h("roywyn_dead"), text: "로이윈이 죽었다. 도면은 아무도 읽을 수 없다.", end: "fail" },
      { id: "gone", if: (h) => h("roywyn_gone", "roywyn_met") && !h("roywyn_dead"), text: "로이윈이 떠났다. 방바닥에는 분필 자국만 남았다.", end: "fail" },
    ],
    goals: [
      { id: "ask", if: (h) => !h("roywyn_forge"), text: "여관 동쪽 방의 로이윈에게 무엇을 연구하는지 묻는다.", at: ["phandalin:inn"] },
      { id: "who", if: (h) => h("roywyn_seal") && !h("roywyn_truth"), text: "로이윈에게 돈을 대던 후원자가 누구인지 알아낸다. 봉랍이나 짐에 대해 아는 것이 있으면 로이윈에게 말해 준다.", at: ["phandalin:inn"] },
      { id: "take", if: (h) => h("roywyn_forge"), text: "로이윈과 함께 마법 대장간을 찾을지 정한다.", at: ["phandalin:inn"] },
    ],
  },
  nineteen: {
    title: "열아홉 번째 이름",
    entries: [
      { id: "met", if: (h) => h("westra_met"), text: "묘지에서 옛 네버윈터 근위대의 맹세를 지키는 기사 웨스트라를 만났다." },
      { id: "stones", if: (h) => h("saw_nineteen"), text: "근위병의 비석은 열아홉이다. 하나에는 이름이 없다." },
      { id: "name", if: (h) => h("westra_trust"), text: "섬의 근위병이 근무를 마쳤다고 전하자, 웨스트라가 빈 비석에 이름을 새겼다." },
      { id: "cold", if: (h) => h("westra_cold"), text: "섬에서 가져온 검을 웨스트라가 알아보았다." },
      { id: "heir", if: (h) => h("westra_heir"), text: "웨스트라는 왕의 후계자를 찾는다. 진짜라면 무릎을 꿇고, 가짜라면 벤다고 한다." },
      { id: "swear", if: (h) => h("westra_swear"), text: "웨스트라는 베기 전에 이름부터 묻겠다고 약속했다." },
      { id: "rowan", if: (h) => h("westra_rowan"), text: "로완과 웨스트라가 만났다. 웨스트라는 무릎을 꿇는 대신 손을 내밀었다." },
      { id: "in", if: (h) => h("westra_in") || h("westra_camp"), text: "웨스트라가 우리의 불침번을 서기로 했다.", end: "done" },
      { id: "dead", if: (h) => h("westra_dead"), text: "웨스트라가 죽었다. 마지막 근위병이었다.", end: "fail" },
      { id: "gone", if: (h) => h("westra_gone", "westra_met") && !h("westra_dead"), text: "웨스트라가 떠났다. 비석 위에 솔 하나가 놓여 있다.", end: "fail" },
    ],
    goals: [
      { id: "tell", if: (h) => h("tomb_rest") && !h("westra_trust"), text: "묘지의 웨스트라에게 섬의 근위병 이야기를 전한다.", at: ["phandalin:graves"] },
      { id: "isle", if: (h) => h("saw_nineteen") && !h("tomb_rest") && !h("tomb_robbed"), text: "열아홉 번째 근위병이 어디에 있는지 알아낸다. 물가에 서 있다는 소문이 있다.", at: ["wilds:isle"] },
      { id: "heir", if: (h) => !h("westra_heir"), text: "묘지의 웨스트라에게 무엇을 기다리는지 묻는다.", at: ["phandalin:graves"] },
      { id: "take", if: (h) => h("westra_heir"), text: "웨스트라와 함께 걸을지 정한다.", at: ["phandalin:graves"] },
    ],
  },
  cloud: {
    title: "물가에서 기다리는 사람",
    entries: [
      { id: "met", if: (h) => h("gureum_met"), text: "구름을 만났다. 로완과 함께 자란 수도승이다. 성 밑의 물가에서 사흘째 탑의 창을 지켜보고 있었다." },
      { id: "way", if: (h) => h("water_way"), text: "물길을 따라 틈 바닥으로 들어가 쓰러진 탑 밑을 기어가면, 감옥 옆에 사다리가 있다." },
      { id: "secret", if: (h) => h("gureum_secret"), text: "구름은 로완이 맡겨지던 날 무언가를 보았다. 말하지 않기로 약속했고, 로완에게는 비밀로 해 달라고 했다." },
      { id: "again", if: (h) => h("reunion"), text: "두 사람이 다시 만났다.", end: "done" },
      { id: "home", if: (h) => h("gureum_free", "rowan_free"), text: "두 사람은 수도원으로 돌아갔다.", end: "done" },
      { id: "camp", if: (h) => h("gureum_met", "rowan_saved") && !h("reunion") && !h("rowan_free") && (h("gureum_in") || h("gureum_camp")), text: "구름은 로완이 제 발로 걸어 나온 것을 보았다. 그거면 된다고 했다.", end: "done" },
      { id: "chase", if: (h) => h("gureum_chase", "gureum_met"), text: "구름은 우리를 탓하지 않고, 로완의 뒤를 쫓아 떠났다.", end: "fail" },
      { id: "dead", if: (h) => h("gureum_met", "gureum_dead"), text: "구름이 죽었다.", end: "fail" },
      { id: "late", if: (h) => h("gureum_met", "rowan_dead"), text: "로완을 데려다주지 못했다.", end: "fail" },
    ],
    goals: [
      { id: "bring", if: (h) => !h("rowan_saved"), text: "성 밑의 물가에서 기다리는 구름에게 로완을 데려간다.", at: ["castle:gureum"] },
      { id: "meet", if: (h) => h("rowan_saved") && !lost(h, "gureum"), text: "성 밑의 물가에 있는 구름에게 로완의 소식을 전한다.", at: ["castle:gureum"] },
    ],
  },
  scullery: {
    title: "부엌과 창살",
    entries: [
      { id: "pella", if: (h) => h("pella_met") || h("otto_met"), text: "성의 부엌에 요리사 펠라와 땜장이 오토가 잡혀 있다." },
      { id: "apron", if: (h) => h("apron"), text: "펠라의 앞치마를 얻었다. 탑의 초병은 앞치마만 보고 얼굴은 보지 않는다고 한다." },
      { id: "adan", if: (h) => h("adan_met"), text: "틈의 감옥에 아단이 갇혀 있다. 상자의 뚜껑을 열어 준 죄다." },
      { id: "apple", if: (h) => h("apple_man"), text: "귀족의 돈은 말에서 내리지 않는 젊은 남자가 치렀다. 늘 사과를 깎는다고 한다. 이 성에는 오지 않았다." },
      { id: "adanfree", if: (h) => h("adan_free"), text: "아단은 물길로 빠져나갔다. 빚은 꼭 갚는다고 했다." },
      { id: "free", if: (h) => h("pella_free"), text: "펠라와 오토가 성을 걸어 나갔다. 국자도 함께.", end: "done" },
      { id: "dead", if: (h) => h("pella_dead", "otto_dead"), text: "부엌의 두 사람을 구하지 못했다.", end: "fail" },
      { id: "otto", if: (h) => h("otto_free") && !h("pella_free"), text: "펠라는 구하지 못했다. 오토는 신발 끈을 묶고 혼자 성을 나갔다.", end: "done" },
      { id: "gone", if: (h) => !h("pella_free") && (h("pella_dead") || h("pella_gone")) && (h("otto_dead") || h("otto_gone")) && !h("pella_dead", "otto_dead") && !h("otto_free"), text: "부엌은 비었다.", end: "done" },
    ],
    goals: [
      { id: "out", if: (h) => (h("pella_met") || h("otto_met")) && !h("pella_free") && !lost(h, "pella"), text: "정문을 조용하게 만들고 부엌의 두 사람을 내보낸다.", at: ["castle:kitchen"] },
      { id: "bars", if: (h) => h("adan_met") && !h("adan_out") && !lost(h, "adan"), text: "아단의 창살을 연다.", at: ["castle:jail"] },
    ],
  },
  captives: {
    title: "우리에 갇힌 사람들",
    entries: [
      { id: "cells", if: (h) => h("~cells") || h("maren_met") || h("tam_met"), text: "크래그모 소굴의 우리에 사람이 갇혀 있다. 고블린의 포로가 된 상단 사람들이다." },
      { id: "key", if: (h) => h("cell_key"), text: "우리의 열쇠를 손에 넣었다." },
      { id: "maren", if: (h) => h("maren_met"), text: "마부 마렌이 살아 있었다. 셋이 갇혀 있었는데, 하나는 밤에 데려갔다고 한다." },
      { id: "tam", if: (h) => h("tam_met"), text: "짐꾼 탐이 살아 있었다. 귀가 밝아서 고블린들의 말을 많이 들었다." },
      { id: "marenlost", if: (h) => h("maren_dead"), text: "마렌은 굴을 나가지 못했다." },
      { id: "tamlost", if: (h) => h("tam_dead"), text: "탐은 굴을 나가지 못했다." },
      { id: "walk", if: (h) => h("maren_free", "tam_free"), text: "마렌이 탐을 데리고 소굴을 걸어 나갔다. 톰벤의 방앗간으로 간다고 했다.", end: "done" },
      { id: "none", if: (h) => h("maren_dead", "tam_dead"), text: "두 사람 다 구하지 못했다.", end: "fail" },
      { id: "part", if: (h) => settled(h, "maren") && settled(h, "tam") && !h("maren_free", "tam_free") && !h("maren_dead", "tam_dead"), text: "우리 안은 이제 비었다.", end: "done" },
    ],
    goals: [
      { id: "open", if: (h) => !(h("maren_out") || lost(h, "maren")) || !(h("tam_out") || lost(h, "tam")), text: "크래그모 소굴의 우리를 열고 갇힌 사람을 꺼낸다.", at: ["lair:cells"] },
      { id: "lead", if: (h) => h("maren_out") || h("tam_out"), text: "소굴에서 나갈 길을 터 준 뒤, 풀려난 사람에게 말을 건다.", at: ["lair:cells"] },
    ],
  },
  chiefs: {
    title: "두목과 부두목",
    entries: [
      { id: "gurz", if: (h) => h("gurz_met"), text: "소굴의 두목은 구르즈다. 뼈와 마차 바퀴로 만든 의자에 앉아 상단을 다 죽였다고 자랑한다." },
      { id: "rift", if: (h) => h("mok_hint"), text: "소굴의 고블린은 둘로 갈렸다. 두목이 몫을 잘못 나눈다는 것을 부두목 모크는 알고 있다." },
      { id: "mok", if: (h) => h("mok_met"), text: "부두목 모크는 셈판 앞에 앉아 있다. 부두목은 두목보다 하나 적고, 그 하나가 문제라고 한다." },
      { id: "proof", if: (h) => h("mok_proof"), text: "셈판 뒤에서 모크가 빼돌린 몫의 장부를 찾았다. 두목이 보면 붉은 점만은 알아볼 것이다." },
      { id: "deal", if: (h) => h("mok_deal") && !h("gurz_dead") && !h("gurz_gone"), text: "모크와 손을 잡았다. 활잡이는 졸고, 호위는 자리를 비운다. 구르즈는 혼자다." },
      { id: "caught", if: (h) => h("mok_caught") && !h("mok_paid"), text: "모크는 일이 끝나면 우리를 셈에서 뺄 생각이었다. 들키자 도로 넣었다." },
      { id: "feud", if: (h) => h("gurz_gone", "mok_gone") && !h("gurz_dead") && !h("mok_dead"), text: "장부를 본 구르즈가 모크를 찾아갔고, 둘 다 돌아오지 않았다. 셈이 끝난 모양이다.", end: "done" },
      { id: "slain", if: (h) => h("gurz_dead"), text: "구르즈가 쓰러졌다." },
      { id: "mokdead", if: (h) => h("mok_dead"), text: "모크가 쓰러졌다." },
      { id: "paid", if: (h) => h("mok_paid"), text: "모크가 약속한 몫을 내놓았다. 이 굴은 이제 상단을 치지 않는다고 한다. 수지가 안 맞아서.", end: "done" },
      { id: "over", if: (h) => lost(h, "gurz") && lost(h, "mok") && !(h("gurz_gone", "mok_gone") && !h("gurz_dead") && !h("mok_dead")), text: "소굴에는 이제 두목도 부두목도 없다.", end: "done" },
      { id: "head", if: (h) => h("gurz_dead") && !h("mok_met") && !h("mok_hint"), text: "소굴은 두목을 잃었다.", end: "done" },
    ],
    goals: [
      { id: "hear", if: (h) => !h("mok_met") && h("mok_hint") && !lost(h, "mok"), text: "부두목 모크를 만나 본다.", at: ["lair:mok"] },
      { id: "choose", if: (h) => h("mok_met") && !h("mok_deal") && !lost(h, "mok") && !lost(h, "gurz"), text: "모크의 셈을 들어 보고, 누구 편에 설지 정한다.", at: ["lair:mok"] },
      { id: "strike", if: (h) => h("mok_deal") && !lost(h, "gurz"), text: "구르즈를 쓰러뜨린다.", at: ["lair:hall"] },
      { id: "share", if: (h) => h("mok_met") && lost(h, "gurz") && !lost(h, "mok") && !h("mok_paid"), text: "모크에게 돌아가 일이 끝났다고 말한다.", at: ["lair:mok"] },
      { id: "face", if: (h) => h("gurz_met") && !h("mok_deal") && !lost(h, "gurz"), text: "구르즈를 상대할 방법을 정한다.", at: ["lair:hall"] },
    ],
  },
  guide: {
    title: "돌려놓은 길표",
    entries: [
      { id: "cairn", if: (h) => h("saw_cairn"), text: "큰길의 돌무더기 길표가 엉뚱하게 북쪽을 가리킨다. 이끼는 동쪽을 향해 있다. 누군가 옮겨 쌓았다." },
      { id: "note", if: (h) => h("saw_note"), text: "빈 오두막의 침상 밑에 쪽지가 있었다. '옛길로 돌릴 것. 이유는 묻지 말 것.' 뒷면에는 다른 글씨로 '다리는 멀쩡했다.'" },
      { id: "hint", if: (h) => h("guide_hint"), text: "상단은 길을 잃은 것이 아니다. 길을 아는 누군가가 일부러 옛길로 이끌었다." },
      { id: "met", if: (h) => h("naivara_met") && (h("saw_cairn") || h("saw_note") || h("guide_hint") || h("naivara_truth")), text: "상단의 길잡이 나이바라가 살아 있었다. 북쪽 숲길이 내려다보이는 바위 그늘에 있다." },
      { id: "truth", if: (h) => h("naivara_truth"), text: "나이바라가 털어놓았다. 봉랍이 찍힌 쪽지와 삯을 받고, 거짓인 줄 알면서 길을 돌렸다. 돌아올 수 있었는데 돌아오지 않았다." },
      { id: "truce", if: (h) => h("naivara_truce"), text: "수리나는 칼을 거두었다. 상자 속 사람을 찾을 때까지만이라고 했다." },
      { id: "join", if: (h) => h("naivara_truth") && (h("naivara_in") || h("naivara_camp")), text: "나이바라가 함께 걷기로 했다. 이번에는 끝까지.", end: "done" },
      { id: "exile", if: (h) => h("naivara_truth", "naivara_gone") && !h("naivara_dead"), text: "나이바라는 화살 하나를 두고 떠났다.", end: "done" },
      { id: "dead", if: (h) => h("naivara_dead") && (h("saw_cairn") || h("saw_note") || h("guide_hint") || h("naivara_truth")), text: "나이바라가 죽었다. 그날의 일을 더 물을 사람은 없다.", end: "done" },
      { id: "fled", if: (h) => h("naivara_gone") && !h("naivara_truth") && !h("naivara_dead") && (h("saw_cairn") || h("saw_note") || h("guide_hint")), text: "나이바라는 아무 말 없이 사라졌다.", end: "fail" },
    ],
    goals: [
      { id: "who", if: (h) => !h("naivara_met"), text: "누가, 왜 길을 돌렸는지 알아낸다." },
      { id: "ask", if: (h) => h("naivara_met") && !h("naivara_truth") && !h("naivara_in") && !h("naivara_camp"), text: "북쪽 숲길 곁 바위 그늘의 나이바라에게 그날의 일을 묻는다.", at: ["wilds:rocks"] },
      { id: "talk", if: (h) => !h("naivara_truth") && (h("naivara_in") || h("naivara_camp")), text: "나이바라에게 그날의 일을 묻는다." },
      { id: "decide", if: (h) => h("naivara_truth") && !h("naivara_in") && !h("naivara_camp"), text: "나이바라를 어떻게 할지 정한다.", at: ["wilds:rocks"] },
    ],
  },
  living: {
    title: "살아남은 사람들",
    entries: [
      { id: "surina", if: (h) => h("surina_met"), text: "호위대장 수리나가 부서진 마차 곁에서 살아 있었다. 상자를 찾아야 한다고 했다." },
      { id: "graves", if: (h) => h("saw_graves"), text: "길가에 갓 덮은 무덤이 다섯 있다. 머리맡마다 동전이 놓여 있었다. 살아남은 누군가가 묻어 주었다." },
      { id: "vistra", if: (h) => h("vistra_met"), text: "티모라의 사제 비스트라가 살아 있었다. 길가에 죽은 사람들을 묻은 것도 비스트라였다." },
      { id: "cora", if: (h) => h("cora_met"), text: "갈대밭의 뒤집힌 배 밑에 하플링 코라가 숨어 있었다. 표를 사지 않은 손님이었다." },
      { id: "naivara", if: (h) => h("naivara_met"), text: "길잡이 나이바라가 북쪽 숲길 곁의 바위 그늘에 살아 있었다." },
      { id: "coat", if: (h) => h("saw_coat"), text: "방앗간 밭의 허수아비가 상단 호위병 도란의 외투를 입고 있다." },
      { id: "doran", if: (h) => h("doran_met"), text: "호위병 도란이 방앗간의 헛간에 숨어 있었다. 톰벤과 에일다가 길에서 끌어다 살렸다." },
      { id: "caged", if: (h) => h("maren_met", "tam_met"), text: "마부 마렌과 짐꾼 탐은 크래그모 소굴의 우리에 갇혀 있었다." },
      { id: "all", if: (h) => h("surina_met", "vistra_met", "cora_met", "naivara_met", "doran_met", "maren_met", "tam_met"), text: "그날 길에서 살아남은 사람은 이제 모두 찾았다.", end: "done" },
      { id: "last", if: (h) => ["surina", "vistra", "cora", "naivara", "doran", "maren", "tam"].every((q) => h(`${q}_met`) || lost(h, q)) && !h("surina_met", "vistra_met", "cora_met", "naivara_met", "doran_met", "maren_met", "tam_met"), text: "더 찾을 사람은 없다. 살아남은 사람도, 놓친 사람도 이제 안다.", end: "done" },
    ],
    goals: [
      { id: "coat", if: (h) => h("saw_coat") && !h("doran_met") && !lost(h, "tomben") && !lost(h, "doran"), text: "외투의 임자가 어떻게 되었는지 방앗간에 묻는다.", at: ["wilds:mill"] },
      { id: "find", if: () => true, text: "상단에서 살아남은 사람이 더 있는지 찾아본다." },
    ],
  },
  post: {
    title: "고블린의 길세",
    entries: [
      { id: "grik", if: (h) => h("grik_met") || h("~grikhail"), text: "북쪽 숲길을 고블린의 초소가 막고 있다. 그릭이라는 녀석이 지나가는 사람에게 길세를 받는다." },
      { id: "word", if: (h) => h("post_word"), text: "다친 고블린 니브가 초소의 암호를 알려 주었다. '이빨은 하나, 배는 여럿.'" },
      { id: "wolves", if: (h) => h("wolves_sent"), text: "풀려난 늑대 무리가 덫을 놓은 자들을 찾아 초소를 덮쳤다." },
      { id: "pact", if: (h) => h("pact_post"), text: "초소의 고블린들이 길을 비켜 주기로 했다.", end: "done" },
      { id: "beat", if: (h) => h("beat_post"), text: "초소의 고블린을 모두 물리쳤다. 숲길이 열렸다.", end: "done" },
    ],
    goals: [{ id: "pass", if: () => true, text: "북쪽 숲길의 고블린 초소를 지나갈 방법을 찾는다. 돈, 말, 힘, 아니면 다른 길.", at: ["wilds:post"] }],
  },
  wolf: {
    title: "덫에 걸린 우두머리",
    entries: [
      { id: "den", if: (h) => h("~wolfden") || h("wolf_hint"), text: "초소 서쪽 골짜기에 늑대가 산다. 고블린들이 거기에 쇠덫을 놓았다." },
      { id: "chief", if: (h) => h("~wolfden"), text: "무리의 우두머리가 덫에 걸려 있다. 늑대들은 덤비지 않고 기다린다." },
      { id: "free", if: (h) => h("greyjaw_free"), text: "덫을 풀어 주자 늑대는 한 번 돌아보고 떠났다. 이쪽 얼굴을 기억해 두는 눈이었다.", end: "done" },
      { id: "down", if: (h) => h("greyjaw_spared"), text: "늑대의 우두머리를 때려눕혔다. 깨어나면 덫이 없는 쪽으로 갈 것이다.", end: "done" },
      { id: "dead", if: (h) => h("greyjaw_dead") && !h("greyjaw_spared"), text: "늑대의 우두머리가 죽었다.", end: "fail" },
    ],
    goals: [{ id: "trap", if: () => true, text: "초소 서쪽 골짜기에서 덫에 걸린 늑대를 어떻게 할지 정한다.", at: ["wilds:wolfden"] }],
  },
  mill: {
    title: "일주일에 여섯 자루",
    entries: [
      { id: "tomben", if: (h) => h("tomben_met"), text: "방앗간의 톰벤은 고블린에게 겁을 먹고 있다. 주마다 곡식을 내야 불을 지르지 않는다고 한다." },
      { id: "robbed", if: (h) => h("mill_robbed"), text: "입을 다무는 값으로 톰벤에게서 겨울 날 돈을 받아 냈다." },
      { id: "ally", if: (h) => h("mill_ally") && !h("beat_post"), text: "톰벤이 수문을 열어도 좋다고 했다. 뒷일은 우리가 막아 주기로 하고." },
      { id: "dry", if: (h) => h("sluice_open", "tomben_met"), text: "수문을 열자 물레방아가 멎었다. 빻을 곡식이 없으면 고블린들이 직접 받으러 올 것이다." },
      { id: "raid", if: (h) => h("beat_raid"), text: "방앗간으로 몰려온 고블린을 물리쳤다. 물레방아는 고치면 된다.", end: "done" },
      { id: "calm", if: (h) => h("sluice_open", "mill_ally", "tomben_met") && !h("beat_post"), text: "미리 채비해 둔 덕에 톰벤은 이번 고비를 넘겼다.", end: "done" },
      { id: "post", if: (h) => h("beat_post", "tomben_met"), text: "길목의 초소가 사라졌다. 이제 여섯 자루를 받으러 올 고블린이 없다.", end: "done" },
      { id: "lost", if: (h) => h("tomben_dead"), text: "톰벤이 죽었다. 방앗간은 주인을 잃었다.", end: "fail" },
      { id: "fled", if: (h) => h("tomben_gone", "tomben_met"), text: "톰벤은 방앗간을 버리고 달아났다.", end: "fail" },
    ],
    goals: [
      { id: "guard", if: (h) => h("sluice_open") && !h("mill_ally"), text: "방앗간으로 몰려온 고블린을 막는다.", at: ["wilds:mill"] },
      { id: "end", if: (h) => !h("sluice_open"), text: "톰벤에게서 곡식을 걷어 가는 고블린들을 막는다. 북쪽 숲길의 초소에서 온다.", at: ["wilds:post"] },
    ],
  },
  zhent: {
    title: "검은 뱀의 검문",
    entries: [
      { id: "rask", if: (h) => h("rask_met") || h("~raskhail"), text: "판달린으로 가는 길목을 검은 옷의 젠타림이 막고 있다. 라스크라는 자가 오가는 이름을 장부에 적는다." },
      { id: "dorrin", if: (h) => h("dorrin_hint"), text: "여관에서 마시는 드워프 더린은 검문소의 사람이다. 넷째 잔부터는 입이 가벼워진다." },
      { id: "word", if: (h) => h("zhent_word"), text: "더린이 암호를 불렀다. '검은 뱀은 잠들지 않는다.' 라스크는 상단의 생존자에게 값을 걸어 두었다." },
      { id: "ledger", if: (h) => h("saw_ledger"), text: "라스크의 장부를 읽었다. 짐이 간 곳과 의뢰인이 치른 값, 그리고 '하플링 C'의 빚이 적혀 있었다." },
      { id: "sold", if: (h) => h("rask_deal") && !h("cora_sold"), text: "짐에 대해 아는 것을 라스크에게 팔았다." },
      { id: "pass", if: (h) => h("zhent_pass"), text: "검문소를 지나가도 좋다는 말을 받아 냈다.", end: "done" },
      { id: "dead", if: (h) => h("rask_dead"), text: "라스크가 쓰러졌다. 검문소의 장부를 지키는 사람은 없다.", end: "done" },
    ],
    goals: [
      { id: "drink", if: (h) => h("dorrin_hint") && !h("zhent_word") && !lost(h, "dorrin"), text: "여관의 더린에게 넷째 잔을 사고 검문소 이야기를 듣는다.", at: ["wilds:inn"] },
      { id: "pass", if: (h) => h("rask_met") || h("~raskhail") || h("zhent_word"), text: "판달린으로 가는 길목의 젠타림 검문소를 지나갈 방법을 찾는다.", at: ["wilds:check"] },
    ],
  },
  debt: {
    title: "서른 닢, 이백 닢",
    entries: [
      { id: "zhent", if: (h) => h("cora_zhent"), text: "코라는 젠타림에 빚이 있다. 상자 안을 보고 오면 지워 준다는 말에 상단에 숨어 탔다." },
      { id: "sum", if: (h) => h("cora_debt"), text: "빚은 이백 닢이다. 처음에는 서른 닢이었다고 한다." },
      { id: "wanted", if: (h) => h("saw_ledger") && !h("cora_sold"), text: "라스크의 장부에 '하플링 C'가 적혀 있다. 상자를 보았다면 산 채로 데려오라고." },
      { id: "paper", if: (h) => h("saw_debt"), text: "소굴에 쌓인 짐 속에서 젠타림의 차용증 묶음을 찾았다. 맨 위에 코라의 이름이 있다. 서른을 이백으로 고쳐 썼다." },
      { id: "clear", if: (h) => h("cora_paper"), text: "코라의 차용증은 이제 젠타림의 손에 없다.", end: "done" },
      { id: "sold", if: (h) => h("cora_sold"), text: "코라를 라스크에게 넘기고 금화를 받았다. 코라는 소리를 지르지 않았다.", end: "fail" },
      { id: "dead", if: (h) => h("cora_dead") && (h("cora_zhent") || h("cora_debt")), text: "코라가 죽었다. 이제 그 빚을 갚을 사람은 없다.", end: "fail" },
    ],
    goals: [
      { id: "paper", if: (h) => h("saw_debt"), text: "차용증을 어떻게 할지 정한다. 장부의 주인은 판달린의 광산 거래소에 있다.", at: ["lair:hoard", "phandalin:exchange"] },
      { id: "way", if: (h) => !h("saw_debt"), text: "코라가 젠타림에서 벗어날 방법을 찾는다.", at: ["phandalin:exchange"] },
    ],
  },
  ash: {
    title: "끝나지 않은 하루",
    main: true,
    entries: [
      { id: "word", if: (h) => h("forest_word"), text: "네버윈터 숲의 묻힌 마을 선더트리에서 재가 사람 모양으로 일어나 걷는다고 한다. 레샤나라는 숲지기가 혼자 막고 있다." },
      { id: "seen", if: (h) => h("ash_seen"), text: "선더트리에 닿았다. 재가 된 사람들이 눈을 감은 채 장을 보고 문을 두드린다." },
      { id: "met", if: (h) => h("reshana_met"), text: "벼락 맞은 거목 밑에서 숲지기 레샤나를 만났다. 얼굴보다 상처를 먼저 보는 사람이다." },
      { id: "bell", if: (h) => h("bell_word"), text: "재가 된 사람들은 마을이 묻힌 날의 하루를 되풀이한다. 저녁을 알리는 종이 울리지 않아 하루가 끝나지 않는다." },
      { id: "arm", if: (h) => h("reshana_truth"), text: "레샤나는 남기로 한 것이 아니라 떠날 수 없는 것이었다. 나무가 재를 붙드는 만큼 왼팔이 재가 되어 간다." },
      { id: "plan", if: (h) => h("plan_told"), text: "레샤나는 광산이 다시 열리지 않게 재를 판달린으로 흘려보낼 생각을 하고 있었다. 밤마다 생각하고, 아침마다 하지 않았다." },
      { id: "clear", if: (h) => h("bell_clear"), text: "종루의 재를 치웠다. 이제 밧줄을 당기면 종이 울린다." },
      { id: "tolled", if: (h) => h("bell_tolled"), text: "종을 울렸다. 재가 된 사람들은 앉은 자리에서 흙이 되었고, 그 위에 풀이 돋았다. 긴 하루가 끝났다.", end: "done" },
      { id: "rooted", if: (h) => h("village_rooted"), text: "천둥나무의 뿌리가 마을을 덮었다. 재는 나무 밑에서 잔다. 아무도 다시 파지 못한다.", end: "done" },
      { id: "loosed", if: (h) => h("ash_chosen") && !h("bell_tolled"), text: "재가 남쪽으로 흘러갔다. 광산은 아무도 열지 못한다. 판달린의 천막촌도 비었다.", end: "done" },
      { id: "fell", if: (h) => h("ash_loosed", "reshana_dead") && !h("ash_chosen") && !h("bell_tolled"), text: "숲지기가 쓰러지자 재를 붙들던 손이 사라졌다. 재는 숲을 넘어 판달린까지 갔다.", end: "fail" },
    ],
    goals: [
      { id: "go", if: (h) => !h("forest_in"), text: "판달린의 북쪽 숲길로 나가 네버윈터 숲을 찾는다. 하룻길이다.", at: ["phandalin:north"] },
      { id: "find", if: (h) => h("forest_in") && !h("reshana_met") && !h("reshana_dead"), text: "숲지기 레샤나를 찾는다.", at: ["forest:thunder"] },
      { id: "why", if: (h) => !h("bell_word") && (h("ash_seen") || h("reshana_met")), text: "재가 왜 걷는지 알아낸다.", at: ["forest:square", "forest:thunder"] },
      { id: "dig", if: (h) => h("bell_word") && !h("bell_clear"), text: "종루를 메운 재를 치울 방법을 찾는다. 파는 일이라면 재꾼들이 잘 안다.", at: ["forest:bell", "forest:camp"] },
      { id: "ring", if: (h) => h("bell_clear"), text: "종을 울릴지 정한다. 울리고 나면 재가 된 사람들에게는 다시 물을 수 없다.", at: ["forest:bell"] },
      { id: "root", if: (h) => h("root_plan"), text: "나무뿌리로 마을을 덮으려면, 먼저 재꾼들을 마을에서 내보내야 한다.", at: ["forest:camp", "forest:thunder"] },
    ],
  },
  ledger: {
    title: "산파의 장부",
    entries: [
      { id: "word", if: (h) => h("ledger_word"), text: "선더트리의 산파는 받은 아이를 모두 장부에 적었다. 재꾼들이 찾는 것은 금이 아니라 그 책이다." },
      { id: "noble", if: (h) => h("noble_book"), text: "장부에는 네버윈터 옛 왕가의 마지막 아이가 적혀 있다. 사과를 깎는 젊은 남자가 새 금화를 주고 찾게 했다." },
      { id: "where", if: (h) => h("ledger_where"), text: "장부는 산파의 집 동쪽 방, 침대 밑의 함에 있다." },
      { id: "have", if: (h) => h("ledger_have"), text: "장부를 찾았다. 그해의 아이는 둘. 하나는 죽었고 하나는 수도원으로 갔다. 어느 쪽이 왕가의 아이인지는 번져서 읽을 수 없다." },
      { id: "both", if: (h) => h("ledger_both"), text: "산파에게 물었다. '둘 다 울었네. 그거면 됐지.'" },
      { id: "rowan", if: (h) => h("ledger_rowan"), text: "로완은 장부를 읽고 태웠다. 죽은 아이의 이름은 로완이 외우기로 했다.", end: "done" },
      { id: "burnt", if: (h) => h("ledger_burnt"), text: "장부를 태웠다. 이제 그 물음에 답할 수 있는 것은 없다.", end: "done" },
      { id: "sold", if: (h) => h("ledger_sold"), text: "장부를 도레트에게 팔았다. 책은 새 금화를 준 사람에게 간다.", end: "done" },
      { id: "irsas", if: (h) => h("ledger_irsas"), text: "장부는 용의 탑에 있다. 용이 가진 것은 용의 것이다.", end: "done" },
      { id: "under", if: (h) => h("village_rooted") && !h("ledger_have"), text: "장부는 마을과 함께 뿌리 밑에 묻혔다.", end: "fail" },
    ],
    goals: [
      { id: "find", if: (h) => !h("ledger_have"), text: "재꾼들보다 먼저 산파의 장부를 찾는다.", at: ["forest:midwife"] },
      { id: "ask", if: (h) => !h("ledger_where") && !h("ledger_have") && !h("bell_tolled"), text: "재가 된 산파에게 묻는다. 마을이 묻히던 그날의 일로 말을 걸어야 답한다.", at: ["forest:square"] },
      { id: "choose", if: (h) => h("ledger_have"), text: "장부를 어떻게 할지 정한다. 태우거나, 바라는 사람에게 건넨다.", at: ["forest:midwife", "forest:camp", "forest:spire"] },
    ],
  },
  horde: {
    title: "부러진 어금니",
    entries: [
      { id: "word", if: (h) => h("tor_notice") || h("tor_word") || h("tor_in"), text: "판달린의 동쪽 황야를 오크 무리가 차지했다. 양치기와 광부들이 석 달 전에 쫓겨났다." },
      { id: "karga", if: (h) => h("karga_met"), text: "오크의 대장 카르가를 만났다. 크게 웃고, 졌다는 말은 못 한다. 불가에는 빈자리가 열하나 있다." },
      { id: "hired", if: (h) => h("horde_hired"), text: "누군가 무리를 샀다. 황야의 길을 비우는 값으로 반을 받았고, 나머지 반은 오지 않았다." },
      { id: "lead", if: (h) => h("lead_known"), text: "나머지 반은 마차째 골짜기에 엎어져 있다. 윗줄만 새 금화고 밑은 모두 납이다. 처음부터 줄 생각이 없었다." },
      { id: "rule", if: (h) => h("duel_rule"), text: "무리의 우두머리는 도전의 돌에서만 바뀐다. 하나 대 하나. 이긴 사람은 하루 동안 무엇이든 하나를 시킬 수 있다." },
      { id: "soon", if: (h) => h("march_soon") && !h("orcs_march"), text: "오크들이 성으로 떠날 채비를 한다. 하룻밤을 더 쉬면 늦을 것 같다." },
      { id: "march", if: (h) => h("orcs_march"), text: "카르가가 남은 무리를 이끌고 크래그모 성으로 떠났다. 무너진 서쪽 벽이다." },
      { id: "leave", if: (h) => h("horde_gone"), text: "무리는 산 너머의 여름 풀밭으로 떠났다. 황야의 길이 비었다.", end: "done" },
      { id: "guard", if: (h) => h("horde_guard"), text: "무리는 전쟁길을 지키기로 했다. 첫 통행세는 양파 세 개였다.", end: "done" },
      { id: "vola", if: (h) => h("vola_leads"), text: "볼라가 불가에 섰다. 앉지는 않았다. 길은 뺏는 것이 아니라 지키는 것이 되었다.", end: "done" },
      { id: "burnt", if: (h) => h("camp_burnt"), text: "불이 진까지 번졌다. 오크들은 황야를 버리고 흩어졌다.", end: "done" },
      { id: "won", if: (h) => h("siege_helped"), text: "북이 울리는 동안 성의 서쪽이 비었다. 카르가는 성벽 위에 앉아 보았다.", end: "done" },
      { id: "off", if: (h) => h("siege_off"), text: "카르가가 물러나라고 말했다. 살아남은 이들은 제 발로 돌아갔다.", end: "done" },
      { id: "lost", if: (h) => h("siege_done") && !h("siege_helped") && !h("siege_off"), text: "성벽 밑의 싸움이 끝났다. 돌아온 오크는 없다.", end: "fail" },
      { id: "dead", if: (h) => h("karga_dead") && !h("horde_word"), text: "카르가가 쓰러졌다. 무리를 부를 사람이 없다.", end: "done" },
    ],
    goals: [
      { id: "go", if: (h) => !h("tor_in"), text: "황야로 간다. 판달린의 동쪽 길이 통나무 앞에서 갈라진다. 트라이보어 길 남쪽의 몰이꾼 길로도 갈 수 있다.", at: ["phandalin:heathroad", "wilds:drove"] },
      { id: "meet", if: (h) => h("tor_in") && !h("karga_met") && !h("orcs_march"), text: "오크들이 왜 여기 있는지 알아낸다.", at: ["tor:camp", "tor:ledge"] },
      { id: "money", if: (h) => h("horde_hired") && !h("lead_known"), text: "오크들이 받지 못한 나머지 반이 어디로 갔는지 찾는다.", at: ["tor:wreck"] },
      { id: "settle", if: (h) => h("karga_met") && !h("orcs_march"), text: "무리를 어떻게 할지 정한다. 도전하거나, 속았다는 것을 보여 주거나, 다른 방법을 찾는다.", at: ["tor:camp", "tor:ring"] },
      { id: "siege", if: (h) => h("orcs_march"), text: "크래그모 성의 무너진 서쪽 벽에서 벌어지는 싸움에 끼어든다. 하룻밤이 지나면 끝나 있을 것이다.", at: ["castle:westwall"] },
    ],
  },
  eleven: {
    title: "열하나의 자리",
    entries: [
      { id: "met", if: (h) => h("vola_met"), text: "벼랑 끝에서 볼라를 만났다. 돌을 끌어 올려 무덤을 만들고 있다." },
      { id: "graves", if: (h) => h("vola_graves"), text: "무덤은 열하나. 셋은 채웠고 여덟은 아직 성벽 밑에 누워 있다." },
      { id: "secret", if: (h) => h("vola_secret"), text: "품삯 일을 물어 온 것은 볼라였다. 무리는 카르가가 한 일로 안다." },
      { id: "wall", if: (h) => h("wall_way"), text: "성의 서쪽 벽이 무너져 있다. 안에는 부리 달린 곰이 있다. 앞에 선 사람부터 문다." },
      { id: "eight", if: (h) => h("vola_eight"), text: "볼라가 성벽 밑에서 여덟의 이름을 불렀다. 망토를 덮고, 데리러 오겠다고 했다.", end: "done" },
      { id: "lead", if: (h) => h("vola_leads"), text: "무리가 돌아가며 여덟을 지고 온다. 사흘에 넷씩 돌아온다.", end: "done" },
      { id: "dead", if: (h) => h("vola_dead"), text: "볼라가 쓰러졌다. 구덩이 여덟이 빈 채로 남았고, 채울 사람은 없다.", end: "fail" },
    ],
    goals: [
      { id: "talk", if: (h) => !h("vola_graves"), text: "벼랑 끝의 볼라에게 누구의 무덤인지 묻는다.", at: ["tor:ledge"] },
      { id: "bring", if: (h) => h("vola_graves"), text: "볼라와 함께 여덟이 누워 있는 크래그모 성의 서쪽 벽으로 간다. 전쟁길을 따라가면 된다.", at: ["tor:warpath", "castle:westwall"] },
    ],
  },
  shadow: {
    title: "양을 세는 밤",
    entries: [
      { id: "word", if: (h) => h("talon_word"), text: "황야의 하늘에 와이번이 있다. 배가 고프면 내려와 훤한 데 있는 큰 것을 낚아챈다." },
      { id: "iso", if: (h) => h("iso_night"), text: "양치기 이소는 밤마다 양 한 마리를 내놓고 나머지를 지킨다. 처음에는 일흔두 마리였다." },
      { id: "spear", if: (h) => h("spear_word"), text: "와이번의 날개에 오크의 창끝이 박혀 있다. 그래서 산을 못 넘고 가까운 데서 먹는다." },
      { id: "calm", if: (h) => h("talon_calm"), text: "창끝을 뽑아 주었다. 와이번은 산을 넘어 사슴을 잡으러 간다.", end: "done" },
      { id: "gone", if: (h) => h("talon_gone") && !h("talon_calm"), text: "와이번이 둥지를 버리고 떠났다.", end: "done" },
      { id: "dead", if: (h) => h("talon_dead"), text: "와이번이 죽었다. 하늘이 비었다.", end: "done" },
      { id: "last", if: (h) => h("lamb_3") && !h("talon_calm") && !h("talon_gone") && !h("talon_dead"), text: "양이 한 마리 남았다. 이름은 단추다." },
    ],
    goals: [
      { id: "ask", if: (h) => !h("iso_met"), text: "황야에 오래 산 사람을 찾아 와이번 이야기를 묻는다.", at: ["tor:fold"] },
      { id: "guard", if: (h) => h("iso_night") && !h("iso_watch") && !h("iso_bait"), text: "이소의 양을 지켜 준다. 밤을 새우거나, 대신 줄 고기를 구한다.", at: ["tor:fold"] },
      { id: "nest", if: () => true, text: "와이번을 어떻게 할지 정한다. 싸우거나, 아픈 데를 살피거나, 피해 다닌다.", at: ["tor:nest"] },
    ],
  },
  bounty: {
    title: "귀를 세는 사람들",
    entries: [
      { id: "met", if: (h) => h("heda_met") || h("ears_seen"), text: "현상금 사냥패가 오크의 귀를 모은다. 판달린에서 백 닢을 준다고 들었다." },
      { id: "none", if: (h) => h("tor_notice"), text: "판달린의 공고판에는 '백 닢은 이제 없음'이라고 적혀 있다." },
      { id: "know", if: (h) => h("hunters_know") && !h("hunters_gone"), text: "백 닢이 없다는 것을 사냥패도 알았다. 다른 데서 백 닢을 찾으려 한다." },
      { id: "gone", if: (h) => h("hunters_gone"), text: "사냥패가 황야에서 사라졌다.", end: "done" },
      { id: "dead", if: (h) => h("heda_dead"), text: "헤다가 쓰러졌다. 귀를 셀 사람이 없다.", end: "done" },
    ],
    goals: [{ id: "deal", if: () => true, text: "현상금 사냥패를 어떻게 할지 정한다. 돌려보내거나, 편을 들거나, 막는다.", at: ["tor:hunt"] }],
  },
  wardenway: {
    title: "숲지기의 길",
    entries: [
      { id: "asha", if: (h) => h("forest_word") && h("edran_ways"), text: "아샤 일행은 크래그모 성 밑으로 난 숲지기의 길을 지나왔다. 물가를 따라가면 성벽 밑으로 들어간다." },
      { id: "ask", if: (h) => h("warden_ask"), text: "레샤나는 길을 알지만 아직 말해 주지 않는다. 숲을 돕는 것을 보고 정하겠다고 한다." },
      { id: "open", if: (h) => h("warden_way"), text: "숲 동쪽 끝의 덩굴문이 열렸다. 성의 갈라진 틈 바닥으로 바로 나온다. 정문의 눈에 띄지 않는다.", end: "done" },
    ],
    goals: [
      { id: "help", if: (h) => h("warden_ask") && !h("reshana_trust"), text: "숲을 도와 레샤나의 믿음을 얻는다. 덫에 걸린 짐승을 풀어 주거나, 병든 골의 막힌 샘을 튼다.", at: ["forest:burrow", "forest:vale"] },
      { id: "door", if: () => true, text: "숲지기의 길을 여는 법을 알아낸다. 레샤나, 숲에 숨은 사냥꾼, 망루의 용이 안다.", at: ["forest:thunder", "forest:hideout", "forest:vines"] },
    ],
  },
  pirn: {
    title: "되돌아간 발자국",
    entries: [
      { id: "track", if: (h) => h("pirn_track"), text: "숲 어귀의 발자국은 모두 나가는 것인데, 하나만 되돌아갔다. 활을 멘 사람이다." },
      { id: "met", if: (h) => h("pirn_met"), text: "개울가 바위틈에서 사냥꾼 피른을 만났다. 농담은 많은데 왼손은 보여 주지 않는다." },
      { id: "arm", if: (h) => h("pirn_arm"), text: "피른의 왼손이 재로 굳어 간다. 그 손으로는 아샤에게 돌아갈 수 없다고 한다." },
      { id: "home", if: (h) => h("pirn_home"), text: "피른은 판달린으로 떠났다. '늦었지' 하고 문을 두드릴 것이다.", end: "done" },
      { id: "dead", if: (h) => h("pirn_dead"), text: "피른은 돌아가지 못했다.", end: "fail" },
    ],
    goals: [
      { id: "seek", if: (h) => !h("pirn_met"), text: "되돌아간 발자국의 주인을 찾는다.", at: ["forest:hideout"] },
      { id: "cure", if: (h) => h("pirn_arm") && !h("pirn_cured"), text: "피른의 굳어 가는 팔을 낫게 할 방법을 숲지기 레샤나에게 묻는다.", at: ["forest:thunder"] },
      { id: "send", if: (h) => h("pirn_met"), text: "피른을 설득해 아샤에게 돌려보낸다.", at: ["forest:hideout"] },
    ],
  },
  voices: {
    title: "목소리를 모으는 것",
    entries: [
      { id: "word", if: (h) => h("irsas_word") || h("irsas_met"), text: "밤마다 언덕 위에서 아는 사람의 목소리가 부른다. 무너진 망루에 어린 녹룡이 산다." },
      { id: "met", if: (h) => h("irsas_met"), text: "용의 이름은 이르사스. 금에는 관심이 없고 목소리를 모은다." },
      { id: "gale", if: (h) => h("gale_hint"), text: "새가 울음을 그치면 재바람이 온다. 그동안은 용도 날지 못한다." },
      { id: "crack", if: (h) => h("tower_hint"), text: "망루의 남쪽 밑돌 둘이 갈라졌다. 하나만 빼도 무너진다." },
      { id: "told", if: (h) => h("irsas_told"), text: "용이 목소리 하나를 들려주었다. '문이 열리지 않아도 상관없다. 열릴 것이라고 모두가 믿으면 된다.' 주인의 이름은 없다." },
      { id: "pact", if: (h) => h("irsas_pact"), text: "용에게 목소리를 하나 주었다. 숲 어딘가에서 그 목소리가 부를 것이다.", end: "done" },
      { id: "hush", if: (h) => h("irsas_hush"), text: "용은 더는 밤에 사람들을 부르지 않기로 했다.", end: "done" },
      { id: "fled", if: (h) => h("irsas_gone") && !h("irsas_dead"), text: "이르사스는 망루를 버리고 날아갔다. 언젠가 다시 만날 것 같다.", end: "done" },
      { id: "dead", if: (h) => h("irsas_dead"), text: "어린 용이 죽었다. 바람이 불 때마다 단지들이 저 혼자 말한다.", end: "done" },
    ],
    goals: [{ id: "go", if: () => true, text: "북동쪽 언덕의 망루에 사는 용을 어떻게 할지 정한다.", at: ["forest:spire"] }],
  },
  isle: {
    title: "왕을 기다리는 그늘",
    entries: [
      { id: "hint", if: (h) => h("isle_hint") || h("~isle"), text: "호수 가운데의 섬에 오래된 무덤이 있다. 비 오는 밤이면 투구 쓴 그림자가 물가를 걷는다고 한다." },
      { id: "word", if: (h) => h("tomb_word"), text: "속삭이는 선돌에서 말 하나를 들었다. '왕이 돌아오실 때까지, 서 있으라.' 오래전에 끝났어야 할 명령이다." },
      { id: "road", if: (h) => h("~causeway"), text: "물이 빠지자 나루에서 섬까지 돌길이 드러났다." },
      { id: "blood", if: (h) => h("tomb_blood"), text: "그늘이 말했다. 며칠 전 물 건너로 왕의 피가 지나갔고, 울고 있었다고." },
      { id: "rest", if: (h) => h("tomb_rest"), text: "이백 년 동안 서 있던 근위병이 근무를 마쳤다.", end: "done" },
      { id: "robbed", if: (h) => h("tomb_robbed"), text: "근위병이 보는 앞에서 관 위의 검을 가져왔다. 등 뒤에서 무언가를 적는 소리가 들렸다.", end: "done" },
    ],
    goals: [
      { id: "stones", if: (h) => !h("tomb_word") && h("isle_hint"), text: "북동쪽의 선돌에서 그림자가 무엇을 기다리는지 듣는다.", at: ["wilds:stones"] },
      { id: "cross", if: (h) => !h("~isle"), text: "섬으로 건너갈 방법을 찾는다.", at: ["wilds:isle"] },
      { id: "tell", if: (h) => h("~isle"), text: "섬의 무덤을 지키는 그늘과 마주한다.", at: ["wilds:isle"] },
    ],
  },
  tower: {
    title: "절벽 위의 불빛",
    entries: [
      { id: "morgan", if: (h) => h("morgan_met"), text: "무너진 파수탑에 모르간과 두 젊은이가 산다. 한 달 전까지 용병이었고, 지금은 서툰 산적이다. 셋 다 굶고 있다." },
      { id: "saw", if: (h) => h("morgan_met", "moved_on"), text: "모르간의 자리에서는 북쪽 절벽 밑의 길이 내려다보인다." },
      { id: "fed", if: (h) => h("morgan_friend"), text: "먹을 것을 나누자 모르간이 밧줄을 내주었다. 절벽 끝에 매면 아래 숲까지 내려갈 수 있다.", end: "done" },
      { id: "dead", if: (h) => h("morgan_met", "morgan_dead"), text: "모르간이 쓰러졌다. 파수탑의 불은 꺼졌다.", end: "fail" },
      { id: "gone", if: (h) => h("morgan_met", "morgan_gone") && !h("morgan_dead"), text: "모르간은 파수탑을 떠났다.", end: "fail" },
    ],
    goals: [{ id: "food", if: () => true, text: "파수탑의 사람들에게 먹을 것을 나눠 준다. 먹을 것이 셋 있어야 한다.", at: ["wilds:tower"] }],
  },
  wall: {
    title: "왕관이 새겨진 돌벽",
    entries: [
      { id: "wall", if: (h) => h("saw_dwarfwall"), text: "고블린이 판 굴 끝에서 드워프가 쌓은 돌벽을 만났다. 망치와 물결 무늬가 끝없이 되풀이된다. 누군가 고블린에게 이 벽까지 파게 했다." },
      { id: "blood", if: (h) => h("wall_blood"), text: "무늬 사이의 왕관은 네버윈터 옛 왕가의 것이다. 그 아래의 홈에는 오래전에 말라붙은 피가 있다." },
      { id: "same", if: (h) => h("seal_seen"), text: "파도 메아리 동굴의 문도 같은 손이 만들었다. 돌벽도 저택 밑의 문도 이 문의 형제다." },
      { id: "text", if: (h) => h("door_text"), text: "마법사들의 초안에는 피라는 말이 없다. '무엇 때문에 왔는지를 묻게 할 것.' 피를 바른 사람들은 잘못 읽은 것이다.", end: "done" },
      { id: "inside", if: (h) => h("star_done") && !h("door_text"), text: "문 너머를 보았다. 돌벽에 피를 바른 사람들이 찾던 것은 왕이 아니라 불이었다.", end: "done" },
    ],
    goals: [{ id: "learn", if: () => true, text: "돌벽 너머에 무엇이 있는지 아는 사람을 찾는다. 산속의 옛 광산에 답이 있을 것이다.", at: ["mine:dais", "mine:wizards"] }],
  },
  echo: {
    title: "파도가 두 번 울리는 곳",
    main: true,
    entries: [
      { id: "word", if: (h) => h("mine_word") || h("olddoor_open"), text: "산속의 옛 광산, 파도 메아리 동굴로 드는 길을 찾았다." },
      { id: "in", if: (h) => h("mine_in"), text: "파도 메아리 동굴에 들어섰다. 산속인데 파도가 친다. 바닥의 물이 빠지면 곧 온다는 뜻이다." },
      { id: "seal", if: (h) => h("seal_seen"), text: "메아리 홀의 북쪽에 봉인의 문이 있다. 손바닥 자국이 하나 있고, 귀를 대면 저쪽에서도 누가 귀를 대고 있는 것 같다." },
      { id: "open", if: (h) => h("seal_open"), text: "봉인의 문이 열렸다. 왜 열렸는지는 본 사람마다 말이 다르다." },
      { id: "forge", if: (h) => h("forge_in"), text: "문 너머는 대장간이다. 이백 년 동안 꺼지지 않은 푸른 불이 타고 있다." },
      { id: "star", if: (h) => h("star_known"), text: "불은 땅에 떨어진 별이다. 줄이면 자고, 먹이면 큰다. 너무 키우면 산이 깨어난다. 선더트리를 묻은 재도 그렇게 왔다." },
      { id: "slept", if: (h) => h("star_slept") && !h("star_given"), text: "별의 불을 재웠다. 파도 소리가 멎었고, 산은 그냥 산이 되었다.", end: "done" },
      { id: "locked", if: (h) => h("star_locked"), text: "불을 작게 줄이고 문을 밖에서 잠갔다. 안에 남은 사람은 없다.", end: "done" },
      { id: "alone", if: (h) => h("star_alone"), text: "문을 다시 닫았다. 안에는 불만 남았다. 가끔 가서 귀를 대 봐야 한다.", end: "done" },
      { id: "kept", if: (h) => h("star_kept") && !h("star_locked") && !h("star_alone"), text: "브리나가 안에 남고, 문이 닫혔다. 이번에는 밖에서 두드리는 소리를 정해 두었다. 하나, 셋, 하나.", end: "done" },
      { id: "town", if: (h) => h("star_town"), text: "대장간의 불을 판달린의 광부들에게 맡겼다. 마을은 넉넉해질 것이다. 산은 두고 볼 일이다.", end: "done" },
      { id: "scholar", if: (h) => h("star_scholar"), text: "로이윈이 대장간을 맡았다. 하루에 하나만 만들기로 약속했다.", end: "done" },
      { id: "black", if: (h) => h("star_black"), text: "대장간의 불을 검은 뱀에게 넘기고 선금을 받았다.", end: "done" },
      { id: "noble", if: (h) => h("star_noble"), text: "대장간의 불이 네버윈터의 귀족에게 갔다. 이번 금화는 바닥까지 금이었다.", end: "done" },
      { id: "voice", if: (h) => h("star_voice"), text: "별의 불을 계약의 주인에게 건넸다. 불이 있던 자리는 아주 어둡고, 탈리스의 손은 처음으로 따뜻하다.", end: "done" },
    ],
    goals: [
      { id: "go", if: (h) => !h("mine_in"), text: "산속의 옛 광산으로 들어간다. 길은 하나가 아니다.", at: ["phandalin:minetrack", "manor:olddoor", "tor:boghole", "forest:oldtrail"] },
      { id: "hall", if: (h) => h("mine_in") && !h("seal_seen") && !h("forge_in"), text: "파도 소리를 따라 메아리 홀의 문을 찾는다.", at: ["mine:dais"] },
      { id: "enter", if: (h) => h("seal_seen") && !h("forge_in"), text: "봉인의 문 너머로 들어갈 길을 찾는다. 꼭 문으로 들어가야 하는 것은 아니다.", at: ["mine:dais", "mine:wheel", "mine:wizards", "mine:gas"] },
      { id: "choose", if: (h) => h("forge_in"), text: "별의 불을 어떻게 할지 정한다. 서두를 일은 아니다.", at: ["mine:forge"] },
    ],
  },
  crowning: {
    title: "왕을 만드는 자리",
    main: true,
    entries: [
      { id: "plan", if: (h) => h("rite_known"), text: "귀족의 사람들이 봉인의 문 앞에서 의식을 치르려 한다. 문을 여는 것이 아니라, 문이 열리는 것을 '본 사람'을 만드는 의식이다." },
      { id: "apple", if: (h) => h("emil_met"), text: "의식을 맡은 사람은 사과를 깎는 젊은 남자다. 이름은 에밀. 말이 느리고, 장갑을 벗지 않는다." },
      { id: "ella", if: (h) => h("ella_met"), text: "단상에 설 왕은 유랑극단의 배우 엘라다. 품삯은 스무 닢과, 집에 갈 마차라고 들었다." },
      { id: "trick", if: (h) => h("rite_trick"), text: "문 뒤에 거울과 불기름이 숨겨져 있다. 파도가 울릴 때 끈을 당기면 문이 빛나는 것처럼 보인다." },
      { id: "soon", if: (h) => h("rite_soon"), text: "의식은 내일이다. 더 기다리면 우리 없이 치러진다." },
      { id: "back", if: (h) => h("rowan_back"), text: "단상에 서 있던 로완을 되찾았다. 로완은 야영지로 갔다." },
      { id: "quit", if: (h) => h("rite_quit"), text: "에밀이 스스로 의식을 그만두었다. 왕은 세워지지 않았다.", end: "done" },
      { id: "farce", if: (h) => h("rite_farce"), text: "엘라가 단상에서 대본에 없는 대사를 했다. 증인들은 본 대로 적었다. 희극이라고.", end: "done" },
      { id: "dark", if: (h) => h("rite_dark"), text: "거울이 말을 듣지 않았다. 문은 어두웠고, 증인들은 어두웠다고 적었다.", end: "done" },
      { id: "doubt", if: (h) => h("rite_doubt"), text: "증인이 도장을 찍지 않았다. 도장이 없으면 왕도 없다.", end: "done" },
      { id: "empty", if: (h) => h("rite_empty"), text: "의식은 시작되었는데 왕이 오지 않았다.", end: "done" },
      { id: "shown", if: (h) => h("rite_shown"), text: "문의 빛이 거울에 비친 횃불이라는 것을 증인들 앞에서 보였다.", end: "done" },
      { id: "true", if: (h) => h("rite_true"), text: "증인들은 꾸미지 않은 것을 보고 돌아갔다. 무엇이라고 적을지는 그들의 몫이다.", end: "done" },
      { id: "crowned", if: (h) => h("crowned", "rite_over"), text: "문이 빛났고, 증인들이 도장을 찍었다. 네버윈터에 왕이 생겼다. 우리는 그저 보고만 있었다.", end: "fail" },
      { id: "late", if: (h) => h("crowned", "rite_left"), text: "의식은 우리 없이 치러졌다. 네버윈터에 왕이 돌아왔다는 소문이 온 지역에 돈다.", end: "fail" },
      { id: "off", if: (h) => h("rite_left") && !h("crowned") && !h("rite_over"), text: "의식을 준비하던 사람들이 짐을 싸서 떠났다. 왕은 세워지지 않았다.", end: "done" },
      { id: "down", if: (h) => h("emil_spared") && !h("rite_over") && !h("crowned"), text: "에밀을 때려눕혔다. 순서를 외울 사람이 없으니 의식도 없다.", end: "done" },
      { id: "dead", if: (h) => h("emil_dead") && !h("emil_spared") && !h("rite_over") && !h("crowned"), text: "에밀이 죽었다. 순서를 아는 사람이 없으니 의식도 없다.", end: "done" },
    ],
    goals: [
      { id: "see", if: (h) => !h("emil_met"), text: "봉인의 문 앞에서 무슨 일을 꾸미는지 알아본다.", at: ["mine:dais"] },
      { id: "decide", if: (h) => h("emil_met"), text: "의식을 막을지, 바꿀지, 내버려 둘지 정한다. 증인과 배우와 용병들은 저마다 모르는 것이 하나씩 있다.", at: ["mine:dais", "mine:witness", "mine:noblecamp"] },
    ],
  },
  twochildren: {
    title: "같은 날 온 두 아이",
    entries: [
      { id: "two", if: (h) => h("two_children"), text: "그날 수도원 문 앞에 온 아이는 둘이었다. 하나는 남고, 하나는 마차에 다시 실려 갔다." },
      { id: "emil", if: (h) => h("emil_truth"), text: "다시 실려 간 아이가 에밀이다. 문은 열리지 않았고, 손바닥에 그날의 흉터가 있다." },
      { id: "talk", if: (h) => h("two_talked"), text: "로완과 에밀이 이야기를 나누었다. 누가 왕가의 아이였는지는 둘 다 모른다. 둘 다, 묻지 않기로 했다.", end: "done" },
      { id: "dead", if: (h) => ((h("emil_dead") && !h("emil_spared")) || h("rowan_dead")) && !h("two_talked"), text: "두 아이 가운데 하나가 죽었다. 누가 왕가의 아이였는지는 이제 정말로 아무도 모른다.", end: "done" },
      { id: "left", if: (h) => (h("rite_left") || h("emil_gone") || h("emil_walks") || h("emil_spared")) && !h("two_talked") && !(h("emil_dead") && !h("emil_spared")) && !h("rowan_dead"), text: "에밀은 산을 떠났다. 둘은 만나지 못했거나, 만나고도 말하지 않았다.", end: "done" },
    ],
    goals: [
      { id: "find", if: (h) => !h("emil_truth"), text: "마차에 다시 실려 간 아이가 누구인지 알아본다.", at: ["mine:dais"] },
      { id: "meet", if: (h) => h("emil_truth"), text: "로완과 에밀이 이야기할 자리를 만든다.", at: ["mine:dais"] },
    ],
  },
  halfpay: {
    title: "나머지 반",
    entries: [
      { id: "met", if: (h) => h("gaspa_met") || h("dill_met") || h("renka_met"), text: "네버윈터의 새 금화를 받은 용병 열둘이 동굴을 지킨다. 나머지 반은 일이 끝나면 받기로 했다고 한다." },
      { id: "lead", if: (h) => h("pay_lead"), text: "짐마차의 함에는 금화가 한 겹뿐이다. 그 밑은 납이다." },
      { id: "doubt", if: (h) => h("mercs_doubt"), text: "품삯을 치를 생각이 없다는 말이 용병들 사이에 돌기 시작했다." },
      { id: "left", if: (h) => h("mercs_gone"), text: "용병들이 납덩이를 던지고 산을 내려갔다. 한 사람도 죽지 않고 집에 간다.", end: "done" },
      { id: "camp", if: (h) => h("camp_raided") && !h("mercs_gone"), text: "야영지는 비었다. 죽은 이들이 다녀간 뒤다.", end: "done" },
      { id: "late", if: (h) => h("rite_left") && !h("mercs_gone"), text: "의식이 끝난 뒤로 용병들을 본 사람이 없다. 갱도 하나가 새로 무너져 있다.", end: "fail" },
      { id: "dead", if: (h) => h("gaspa_dead") && !h("mercs_gone"), text: "우두머리가 쓰러졌다. 품삯 이야기를 꺼낼 사람도 이제 없다.", end: "done" },
    ],
    goals: [
      { id: "chest", if: (h) => !h("pay_lead"), text: "야영지의 짐마차에서 용병들의 품삯이 든 함을 살핀다.", at: ["mine:noblecamp"] },
      { id: "tell", if: (h) => h("pay_lead"), text: "용병들에게 함 속의 것을 말해 준다. 믿게 하려면 보여 주는 편이 낫다.", at: ["mine:noblecamp"] },
    ],
  },
  lastshift: {
    title: "끝나지 않은 교대",
    entries: [
      { id: "hall", if: (h) => h("~deadhall") || h("dead_names") || h("~echoeast"), text: "파도가 칠 때마다 이백 년 전에 죽은 광부와 오크가 일어나 같은 싸움을 한다. 물이 빠지면 눕는다." },
      { id: "names", if: (h) => h("dead_names"), text: "막사의 교대표에 이름이 남아 있다. 마지막 교대의 끝을 알리는 종은 아무도 치지 않았다." },
      { id: "helm", if: (h) => h("pact_delvers"), text: "광부의 투구를 쓰자 죽은 광부들이 길을 비켜 주었다. 저희 편인 줄 안다." },
      { id: "rest", if: (h) => h("dead_rest", "bell_rang"), text: "교대의 종을 울리고 이름을 불렀다. 광부도 오크도 이제 일어나지 않는다.", end: "done" },
      { id: "fire", if: (h) => h("dead_rest") && !h("bell_rang"), text: "불이 잠들자 파도가 멎었다. 죽은 이들을 깨우던 소리도 함께 멎었다.", end: "done" },
    ],
    goals: [{ id: "end", if: () => true, text: "죽은 이들에게 싸움이 끝났다는 것을 알릴 방법을 찾는다.", at: ["mine:barracks"] }],
  },
  inside: {
    title: "문 안쪽에서 두드리는 사람",
    entries: [
      { id: "known", if: (h) => h("brina_known") || h("tallis_seal"), text: "봉인의 문 안쪽에 누군가 있다. 이백 년 전에 문을 닫고 남은 사람이다." },
      { id: "knock", if: (h) => h("knock_known"), text: "드워프가 벽을 두드리는 박자를 배웠다. 셋, 하나, 셋. '나 여기 있다.'" },
      { id: "met", if: (h) => h("brina_met"), text: "그 사람은 브리나, 늙은 드워프 대장장이다. 바깥이 아직 있느냐고 먼저 물었다." },
      { id: "sky", if: (h) => h("brina_sky"), text: "브리나가 이백 년 만에 하늘을 보았다. 생각보다 크다고 했다.", end: "done" },
      { id: "stay", if: (h) => h("star_kept") && !h("star_locked") && !h("star_alone") && !h("brina_sky"), text: "브리나는 안에 남기로 했다. 이번에는 밖에서 들어 줄 사람이 있다.", end: "done" },
      { id: "down", if: (h) => h("brina_spared") && !h("brina_sky"), text: "브리나를 때려눕혔다. 문은 이제 지키는 사람이 없다.", end: "fail" },
      { id: "dead", if: (h) => h("brina_dead") && !h("brina_spared") && !h("brina_sky"), text: "브리나가 죽었다. 이백 년을 기다린 끝이었다.", end: "fail" },
      { id: "done", if: (h) => h("star_done") && !h("brina_sky") && !h("star_kept") && !h("brina_dead"), text: "불의 주인이 정해졌고, 브리나의 일도 끝났다. 문은 이제 안에서 잠글 까닭이 없다.", end: "done" },
    ],
    goals: [
      { id: "meet", if: (h) => !h("brina_met"), text: "문 안쪽의 사람을 만날 방법을 찾는다.", at: ["mine:dais", "mine:wizards"] },
      { id: "want", if: (h) => h("brina_met"), text: "브리나가 무엇을 바라는지 듣고, 불을 어떻게 할지 함께 정한다.", at: ["mine:forge"] },
    ],
  },
};
export type QuestId = string;

const LINES = new Map<string, Entry & { quest: string }>(Object.entries(QUESTS).flatMap(([q, { entries }]) => entries.map((e) => [`${q}.${e.id}`, { quest: q, ...e }] as const)));
/** 기록의 한 줄. 이름은 "임무.줄"이다. */
export const lineOf = (key: string) => LINES.get(key);
export const goalOf = (key: string): Goal | undefined => {
  const [q, g] = key.split(".");
  return Object.hasOwn(QUESTS, q) ? QUESTS[q].goals.find((o) => o.id === g) : undefined;
};
/** 임무가 지금 어떤 꼴인가. tale은 적힌 줄의 이름들. 시작하지 않았으면 null. */
export function stateOf(quest: string, tale: string[]): "open" | "done" | "fail" | null {
  let s: "open" | "done" | "fail" | null = null;
  for (const k of tale) {
    const l = LINES.get(k);
    if (l?.quest === quest) s = l.end ?? s ?? "open";
  }
  return s;
}
