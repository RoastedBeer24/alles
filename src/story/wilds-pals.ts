// 첫 지역에서 만나는 동료 후보 셋: 코라, 나이바라, 칼리스타 (docs/act1/first-region.md).
// 만나는 차례는 사람마다 다르므로, 말은 "누가 곁에 있는가"와 "무엇을 아는가"로만 갈린다.

import { n, voice } from "./say";
import type { Beat, Line, Pal, Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan");

/** 일행에서 보내고 다시 부르는 말. 사람마다 말투만 다르다. */
export const partings = (who: Pal, name: string, said: Record<"ask" | "stay" | "waits" | "back", Line[]>): Record<"dismiss" | "stay" | "waits" | "rejoin", Beat> => ({
  dismiss: { lines: said.ask, opts: [{ text: "그럼 부탁해요.", do: [{ part: true }] }, { text: "아니, 역시 같이 가요.", to: "stay" }] },
  stay: { lines: said.stay },
  waits: { lines: said.waits, opts: [{ text: "다시 같이 가요.", if: { room: true }, to: "rejoin" }, { text: "일행이 꽉 찼어요. 자리가 나면 부를게요.", if: { room: false } }, { text: "조금만 더 있어 줘요." }] },
  rejoin: { lines: [...said.back, n(`${name} 다시 일행이 되었다.`)], do: [{ flag: `${who}_in` }, { join: true }] },
});
export const PART = [
  { text: "야영지에서 기다려 줘요.", if: { not: "camp" }, to: "dismiss" },
  { text: "당분간 여기 남아 줘요.", if: { flag: "camp" }, to: "dismiss" },
  { text: "아무것도 아니에요. 가요." },
];

// ---- 코라

/** 갈대밭의 뒤집힌 배. 밑에 코라가 숨어 있다. */
export const boat: Scene = {
  title: "뒤집힌 배",
  start: [{ if: { flag: "cora_out" }, to: "empty" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("뒤집힌 나룻배다. 바닥이 깨진 것은 오래전인데, 배를 끌어다 엎은 자국은 새것이다."), n("배 밑에서 누군가 숨을 참고 있다. 숨은 꽤 잘 참는데, 배 속은 참지 못하고 꼬르륵거린다.")],
      opts: [
        { text: "뱃전을 똑똑 두드린다. '나와도 돼요.'", to: "knock" },
        { text: "먹을 것을 배 밑으로 밀어 넣는다.", if: { food: 1 }, do: [{ food: -1 }, { flag: "cora_fed" }], to: "feed" },
        { text: "못 들은 척 지나간다." },
      ],
    },
    knock: { lines: [n("대답이 없다."), c("…사람 없어요."), n("한참 만에 배가 한 뼘쯤 들린다."), c("고블린이면 '크래그모'라고 하고, 사람이면 욕을 해 봐. …됐어, 그 표정이면 사람이네.", "blink")], do: [{ flag: "cora_out" }] },
    feed: { lines: [n("작은 손이 쑥 나와 먹을 것을 채 간다. 허겁지겁 씹는 소리에, 우는 소리 비슷한 것이 섞인다."), c("이거 하나뿐이야? …더 없어?", "sad"), n("배가 들리고, 갈댓잎을 뒤집어쓴 하플링이 기어 나온다.")], do: [{ flag: "cora_out" }, { xp: 25 }] },
    empty: { lines: [n("배 밑에는 눌린 갈대와 빵 부스러기뿐이다. 며칠은 여기서 버틴 모양이다.")] },
  },
};

export const cora: Scene = {
  start: [{ if: { flag: "cora_in" }, to: "camp" }, { if: { flag: "cora_camp" }, to: "waits" }, { if: { flag: "cora_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("하플링이다. 노란 머리에 갈댓잎이 꽂혔고, 제 몸보다 큰 청록색 외투에서는 물이 뚝뚝 떨어진다. 손은 이미 당신의 허리춤에서 한 뼘 거리에 있다."),
        c("코라야. 상단 손님이었어. 아니, 손님이라고 하기엔 표를 안 샀지.", "smile"),
        c("너도 천 밑에 숨어 있었지? 두 번째 마차. 네 발이 이틀 내내 내 얼굴에 있었거든?", "blink", { role: ["stowaway"] }),
        s("제 마차에 명단에 없는 사람이 둘이나 타고 있었군요.", "blink", { with: "surina" }),
        v("살아 있다! 거봐, 못 찾은 사람은 살아 있는 거라니까!", "laugh", { with: "vistra" }),
        ro("…그 목소리. 뚜껑 틈으로 들리던. 밤이라고 대답해 준 사람이지?", "surprise", { with: "rowan" }),
        c("어? …어. 응. 그때 그냥 닫아서 미안해. 못은 두 개 덜 박아 놨어.", "sad", { with: "rowan" }),
        ro("알아. 그 틈으로 숨 쉬었어.", "smile", { with: "rowan" }),
      ],
      do: [{ flag: "cora_met" }],
      to: "ask",
    },
    again: { lines: [c("왔네. 나 버리고 간 줄 알았잖아. 아, 버리고 간 거였어?", "blink")], to: "ask" },
    ask: {
      lines: [c("저 갈대밭에 있는 놈들, 나 찾는 거야. 짧게 하자.", { not: "beat_reeds" }), c("갈대밭이 조용해졌네. 네가 그랬어? 좋아, 묻고 싶은 거 물어봐.", { flag: "beat_reeds" })],
      opts: [
        { text: "고블린들이 왜 당신을 찾죠?", once: true, to: "why" },
        { text: "제 허리춤에서 손 떼요.", check: { skill: "지각", dc: 11, ok: "purse", no: "fooled", react: { surina: [["손을 자르지는 않겠습니다. 이번에는.", "blink"], ["지갑부터 확인하십시오.", "blink"]], vistra: [["들켰다! 눈 좋네.", "laugh"], ["저 순진한 얼굴 좀 봐. 보통 솜씨가 아니야.", "surprise"]] } } },
        { text: "표도 없이 상단에 탄 이유는요?", check: { skill: "통찰", dc: 12, adv: { flag: "cora_fed" }, ok: "hired", no: "tourist", react: { callista: [["거기서 숨을 한 번 고르더라. 거짓말하는 사람들이 꼭 그래.", "smile"], ["연기가 훌륭해. 박수 칠 뻔했어.", "wink"]], naivara: [["눈이 숲이 아니라 길을 보더군. 쫓기는 눈이다.", "calm"], ["…꼬리를 놓쳤다.", "blink"]] } } },
        { text: "같이 가요. 혼자보다는 나을 거예요.", to: "join" },
        { text: "몸조심해요.", to: "bye" },
      ],
    },
    why: {
      lines: [
        c("봤거든. 말 탄 놈. 습격하는 동안 언덕에 앉아 있던 놈 말이야."),
        c("투구를 벗었어. 더웠나 봐. 젊은 남자였고, 장갑을 벗더니 사과를 깎기 시작했어. 껍질이 안 끊어지게, 아주 얇게.", "sad"),
        c("사람들이 비명을 지르는 내내 그러고 있었어. 다 깎더니 한 입 베어 물고 버리더라. 그 얼굴은 백 명 사이에 섞여 있어도 찾아낼 거야.", "fight"),
        n("이 이야기를 하는 동안에는 농담을 한 번도 섞지 않는다."),
      ],
      do: [{ flag: "cora_face" }, { flag: "hired_blades" }, { xp: 25 }],
      to: "ask",
    },
    purse: { lines: [n("작은 손이 공중에서 멈춘다. 손가락 사이에 당신의 돈주머니가 매달려 있다."), c("…이거 떨어뜨렸길래. 돌려주려고.", "shy"), n("돌려받은 주머니가 전보다 무겁다. 남의 동전이 섞여 있다.")], do: [{ gold: 6 }, { xp: 25 }], to: "ask" },
    fooled: { lines: [n("코라가 두 손을 활짝 펴 보인다. 빈손이다. 허리춤의 물건도 다 제자리에 있다. 아마도."), c("어머, 날 뭘로 보고.", "smile")], to: "ask" },
    hired: {
      lines: [
        n("눈길이 동쪽, 여관이 있는 쪽을 잠깐 스친다."),
        c("…젠타림이야. 상자에 뭐가 들었는지만 보고 오면 빚을 지워 준댔어.", "sad"),
        c("봤어. 첫날 밤에. 못을 두 개 뽑고 들여다봤더니, 안에서도 나를 보고 있더라고."),
        c("내 또래로 보이는 여자였어. 소리를 안 지르더라. 그냥 물었어. 지금 밤이냐고.", "sad"),
      ],
      do: [{ flag: "cora_zhent" }, { flag: "surina_truth" }, { xp: 50 }],
      to: "ask",
    },
    tourist: { lines: [c("관광! 판달린이 그렇게 예쁘다며. 광산도 있고. 먼지도 있고.", "smile"), n("거짓말이다. 다만 어디가 거짓말인지는 모르겠다.")], to: "ask" },
    join: {
      lines: [
        c("좋아. 조건은 하나, 앞에는 네가 서는 거야. 난 뒤에서 뒤통수를 볼게. 네 뒤통수 말고, 걔들 뒤통수.", "wink"),
        s("주머니는 각자 잘 간수하십시오.", "blink", { with: "surina" }),
        n("코라가 일행이 되었다."),
      ],
      do: [{ flag: "cora_in" }, { join: true }],
    },
    bye: { lines: [c("그건 내 전문이야. 너나 조심해.", "smile")] },
    camp: {
      lines: [c("왜? 나 아무것도 안 훔쳤어. 오늘은.", "blink")],
      opts: [
        { text: "젠타림에 진 빚이 얼마나 돼요?", if: { flag: "cora_zhent" }, once: true, to: "debt" },
        { text: "당신 차용증이에요. 서른 닢이라고 적혀 있던데요.", if: { flag: "paper_kept" }, once: true, to: "paper" },
        { text: "당신 차용증, 제가 태웠어요.", if: { flag: "paper_burnt" }, once: true, to: "paper" },
        { text: "그 남자를 다시 보면 어떻게 할 거예요?", if: { flag: "cora_face", not: ["emil_met", "rite_over", "rite_left"] }, once: true, to: "face" },
        { text: "칼리스타를 어떻게 생각해요?", if: { with: "callista" }, once: true, to: "ofCallista" },
        { text: "표도 없이 상단에 탄 진짜 이유는요?", if: { not: "cora_zhent" }, check: { skill: "설득", dc: 12, adv: { flag: "cora_fed" }, ok: "tell", no: "dodge", react: { vistra: [["말하고 나니까 가볍지? 나도 헌금함 얘기할 때 그랬어.", "smile"], ["나중에 하자. 주머니처럼 억지로 뒤지면 안 돼.", "wink"]], surina: [["이제야 명단이 채워졌군요.", "blink"], ["묻는 건 나중에 하지요. 도망갈 데도 없습니다.", "calm"]] } } },
        ...PART,
      ],
    },
    tell: { lines: [n("코라가 모자를 벗어 두 손으로 구긴다."), c("젠타림한테 빚이 있어. 상자 안을 보고 오면 지워 준댔고. 봤더니 사람이었어. 살아 있는 여자.", "sad"), c("보고하러 가는 길이었는데… 뭐라고 하지? '채굴 장비가 말을 걸었어요'?")], do: [{ flag: "cora_zhent" }, { flag: "surina_truth" }, { xp: 25 }], to: "camp" },
    dodge: { lines: [c("관광이라니까. 봐, 나무도 있고. 나무도 있고.", "smile")], to: "camp" },
    debt: { lines: [c("이백 닢. 원래는 서른 닢이었어. 이자라는 게 있더라고.", "sad"), c("근데 말이야, 상자 속 그 사람한테 밤이라고 대답해 준 게 나야. 그 사람한테는 내가 마지막으로 말을 건넨 사람일지도 몰라.", { not: "rowan_met" }), c("근데 말이야, 로완이 그걸 아직 기억하더라. 밤이라고 말해 준 거. 그게 다였는데.", "shy", { flag: "rowan_met", not: "rowan_dead" }), c("그 생각을 하면 이백 닢이 좀 작아 보여. 좀만.", "blink")], do: [{ flag: "cora_debt" }], to: "camp" },
    paper: { lines: [n("코라가 종이를 불빛에 비춰 본다. 앞뒤를 다 보고, 접었다가, 다시 편다.", { flag: "paper_kept" }), n("재가 되었다는 말에 코라가 한참 고개를 끄덕인다.", { not: "paper_kept" }), c("나 이거 없앨 생각만 삼 년 했거든. 방법을 열일곱 개쯤 세워 놨어.", "smile"), c("근데 네가 그냥 해치워 버렸더라. 열여덟 번째는 생각도 못 했지.", "shy", { not: "paper_kept" }), c("근데 네가 그냥 들고 와서 내밀더라. 열여덟 번째는 생각도 못 했지.", "shy", { flag: "paper_kept" })], do: [{ xp: 50 }], to: "camp" },
    face: { lines: [c("도망갈 거야. 당연하지.", "smile"), n("잠시 뒤, 작게 한마디가 더 붙는다."), c("너희한테 저놈이라고 말해 준 다음에.", "fight")], to: "camp" },
    ofCallista: { lines: [c("노래는 좋아. 근데 저 악사, 연주하면서 문을 세. 창문도 세고. 그건 도둑이 하는 짓이거든?", "blink"), k("어머, 도둑이 그걸 어떻게 알까?", "smile"), c("…관광하다 배웠어.", "shy")], do: [{ flag: "cora_callista" }], to: "camp" },
    ...partings("cora", "코라가", {
      ask: [c("나 잘리는 거야? 퇴직금은?", "surprise"), c("농담. 불 옆은 내 자리다? 솥 가까운 쪽.", "smile")],
      stay: [c("거봐, 나 없으면 자물쇠는 누가 봐.", "wink")],
      waits: [c("이제 와? 솥 바닥 긁는 소리까지 외웠어.", "blink")],
      back: [c("좋아! 짐은 벌써 쌌어. 내 짐은 아니지만.", "wink")],
    }),
  },
};

// ---- 나이바라

export const naivara: Scene = {
  start: [{ if: { flag: "naivara_in" }, to: "camp" }, { if: { flag: "naivara_camp" }, to: "waits" }, { if: { flag: ["naivara_truth", "naivara_met"] }, to: "after" }, { if: { flag: "naivara_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        a("거기까지."),
        n("목소리는 등 뒤, 조금 높은 데서 들린다. 바위 그늘에 이끼빛 머리의 엘프가 서 있다. 활시위는 반쯤 당겨져 있고, 화살은 당신의 발끝을 가리킨다."),
        a("길에서부터 보고 있었다. 고블린처럼 걷지는 않더군. 그래서 아직 서 있는 거다."),
        a("…대열의 앞에서 걷던 얼굴이군. 살아 있었나.", "surprise", { role: ["scout"] }),
        s("나이바라? 살아 있었습니까!", "surprise", { with: "surina" }),
        n("엘프의 활이 한 치쯤 내려간다. 수리나를 알아봐서인지, 차마 마주 보지 못해서인지는 알 수 없다.", { with: "surina" }),
      ],
      do: [{ flag: "naivara_met" }],
      to: "ask",
    },
    again: { lines: [a("돌아왔군. 길은 그대로다."), a("초소 쪽은 피해라. 바람이 바뀌면 늑대가 먼저 안다.")], to: "ask" },
    ask: {
      lines: [a("나이바라다. 그 상단의 길잡이였다.")],
      opts: [
        { text: "여기서 뭘 하고 있었죠?", once: true, to: "watch" },
        { text: "북쪽 숲을 지나려면 어떻게 해야 하죠?", once: true, to: "north" },
        { text: "활을 든 손이 떨리네요.", check: { skill: "통찰", dc: 13, ok: "truth", no: "cold", react: { vistra: [["…저 얼굴 알아. 털어놓을 게 있는 사람 얼굴이야.", "sad"], ["건드리지 말 걸 그랬나 봐.", "blink"]], surina: [["저도 보았습니다.", "calm"], ["평소에도 말이 없는 사람입니다.", "blink"]], cora: [["와, 저 손 봐. 진짜네.", "surprise"], ["분위기 얼었다. 나 저쪽 가 있을게.", "blink"]], callista: [["아픈 데를 정확히 짚었네.", "calm"], ["아직 일렀나 봐.", "blink"]] } } },
        { text: "길표 돌무더기를 돌린 게 당신이죠.", if: { flag: "saw_cairn" }, once: true, to: "truth" },
        { text: "오두막 침상 밑의 쪽지를 읽었어요.", if: { flag: "saw_note" }, once: true, to: "truth" },
        { text: "새벽에 길을 바꾼 사람이 당신이었죠. 저도 앞에 있었어요.", tag: "길잡이", if: { role: ["scout"] }, once: true, to: "truth" },
        { text: "길잡이가 필요해요. 같이 가요.", to: "offer" },
        { text: "이만 가 볼게요.", to: "bye" },
      ],
    },
    watch: { lines: [a("세고 있었다. 이 길로 살아 나오는 사람을."), a("이틀 동안 하나도 없었다. 당신이 처음이다.", "sad", { not: ["surina_in", "late"] }), a("이틀 동안 하나도 없었다. 이제 둘이 되었군.", "sad", { flag: "surina_in", not: "late" }), a("날은 세다가 그만두었다. 아직도 여기 서 있는 까닭은, 나도 잘 모르겠다.", "sad", { flag: "late" })], to: "ask" },
    north: { lines: [a("길을 따라가면 초소가 나온다. 목책 안에 일곱쯤, 망루에 활이 둘. 돈을 받으면 길을 열기도 한다."), a("초소의 서쪽 골짜기에는 늑대가 산다. 고블린들이 덫을 놓은 뒤로 우두머리가 사납다. 그 덫을 놓은 자들을 기억하고 있을 거다.")], do: [{ flag: "wolf_hint" }], to: "ask" },
    cold: { lines: [n("시위가 다시 팽팽해진다."), a("손이 시려서다. 며칠째 불을 못 피웠다.")], to: "ask" },
    truth: {
      lines: [
        n("나이바라의 손이 천천히 내려간다. 쥐고 있던 화살이 미끄러져 발치에 떨어진다. 줍지 않는다."),
        a("…쪽지가 왔다. 큰길의 다리가 무너졌으니 옛길로 돌리라고. 붉은 밀랍으로 봉해져 있었다. 삯도 함께 왔다.", "sad"),
        a("다리는 멀쩡했다. 내 눈으로 보고 왔으니까. 그런데도 돌렸다. 묻지 말라는 돈이라는 걸 알면서.", "sad"),
        a("소리가 나기 시작했을 때 나는 앞에 있었다. 돌아갈 수 있었다. 돌아가지 않았다."),
      ],
      do: [{ flag: "naivara_truth" }, { xp: 50 }],
      opts: [
        { text: "…수리나, 칼에서 손 떼요.", if: { with: "surina" }, to: "clash" },
        { text: "그래서 떠나지 못하고 여기 있었군요.", to: "stay2" },
        { text: "당신이 그 사람들을 죽였어요.", to: "blame" },
        { text: "누가 보낸 쪽지인지 알아요?", to: "sender" },
      ],
    },
    stay2: { lines: [a("살아남은 사람이 있으면 숲 밖까지 데려다주려고 했다. 그걸로 갚아질 리 없다는 건 안다.", "sad")], to: "after" },
    blame: { lines: [n("엘프는 눈을 피하지 않는다."), a("그렇다."), n("변명은 끝내 나오지 않는다. 그게 어떤 변명보다 듣기 힘들다.")], to: "after" },
    sender: { lines: [a("이름은 없었다. 봉랍의 문양은 반지로 찍은 것이었다. 네버윈터에서는 귀족이 그렇게 한다."), a("쪽지는 태우지 않았다. 남쪽 오두막, 침상 밑에 있다.")], do: [{ flag: "noble_hint" }, { xp: 25 }], to: "after" },
    clash: {
      lines: [
        n("쇳소리가 난다. 수리나의 칼이 벌써 반쯤 뽑혀 있다. 언제 움직였는지 보지도 못했다."),
        s("열한 명입니다.", "fight"),
        s("마부 형제는 열일곱, 열아홉이었습니다. 요리사는 당신 몫의 국을 늘 따로 덜어 두었고요.", "fight"),
        a("…안다. 식어 있었던 적이 없다.", "sad"),
        v("둘 다 그만! …동전으로 정하자. 앞면이면—", "shout", { with: "vistra" }),
        s("지금 동전을 꺼내면 그것부터 벱니다.", "shout", { with: "vistra" }),
      ],
      do: [{ flag: "naivara_clash" }],
      opts: [
        { text: "수리나 앞을 막아선다. '죽이면 열두 명이 될 뿐이에요.'", check: { skill: "설득", dc: 13, adv: { flag: "surina_kind" }, ok: "peace", no: "leaves", react: { vistra: [["…휴. 나 숨 안 쉬고 있었어.", "sad"], ["가지 마, 수리나… 아, 가 버렸네.", "sad"]], cora: [["나 방금 십 년 늙었어.", "surprise"], ["안 말려진다. 저건 안 말려져.", "sad"]], callista: [["이 대목은 노래로 만들지 않을게.", "sad"], ["이렇게 끝나는구나.", "sad"]] } } },
        { text: "'명령입니다, 대장. 산 사람이 먼저예요.'", check: { skill: "위협", dc: 14, ok: "peace", no: "leaves", react: { vistra: [["그래, 그 말이 맞아. 산 사람부터.", "calm"], ["지금 그 말은 아니었어.", "sad"]], cora: [["방금 네가 대장 같았어.", "surprise"], ["목소리 큰 걸로는 안 되나 봐.", "blink"]] } } },
        { text: "수리나 곁에 서서 무기를 든다.", do: [{ turn: true }] },
        { text: "나이바라 곁에 선다. '이 사람은 돌아오려고 했어요.'", to: "side" },
        { text: "말없이 물러선다. 두 사람의 일이다.", to: "watch2" },
      ],
    },
    peace: { lines: [n("칼이 칼집으로 돌아가는 데 아주 오래 걸린다."), s("…상자 속 사람을 찾을 때까지입니다. 그 뒤에 다시 묻겠습니다.", "fight", { not: "rowan_met" }), s("…로완 님이 그날 일을 다 들으실 때까지입니다. 그 뒤에 다시 묻겠습니다.", "fight", { flag: "rowan_met" }), a("도망치지 않겠다."), s("압니다. 그랬다면 벌써 했겠지요.", "sad")], do: [{ flag: "naivara_truce" }, { xp: 50 }], to: "after" },
    leaves: { lines: [n("수리나가 당신을 지나쳐 걷는다. 칼은 끝내 뽑지 않는다. 지금 해 줄 수 있는 건 그게 전부다."), s("저는 야영지에 있겠습니다. 저 얼굴을 등 뒤에 두고는 못 걷습니다.", "fight")], do: [{ send: "surina" }], to: "after" },
    side: { lines: [s("…그렇습니까.", "sad"), n("수리나가 한참 이쪽을 바라본다. 화난 얼굴이 아니어서 더 아프다."), s("야영지에 있겠습니다. 필요하면 부르십시오. 부르신다면 가겠습니다. 다만 오늘은 아닙니다.", "sad")], do: [{ send: "surina" }, { flag: "naivara_sided" }], to: "after" },
    watch2: { lines: [n("바람이 두 사람 사이를 지나간다. 엘프는 활을 바위에 내려놓고, 두 손을 펴서 보인다."), a("베어도 피하지 않는다."), n("칼이 떨린다. 그러다 멈춘다."), s("…그렇게 쉽게 끝내 줄 생각은 없습니다.", "fight")], do: [{ flag: "naivara_truce" }, { xp: 25 }], to: "after" },
    after: {
      lines: [a("고블린들의 굴은 북쪽이다. 들어가는 길을 셋 안다. 원한다면 앞서 걷겠다. 원하지 않는다면, 길만 알려 주겠다.", { not: ["naivara_in", "gurz_dead", "rowan_met"] }), a("굴에는 이미 다녀왔군. 내가 알려 줄 길은 없다. 그래도 앞에 설 사람은 필요할 거다. 원한다면 걷겠다.", { flag: "gurz_dead", not: "naivara_in" }), a("상자 속 사람은 찾았다고 들었다. …다행이라는 말은 내가 할 말이 아니지. 앞에 설 사람이 필요하면 걷겠다.", "sad", { flag: "rowan_met", not: ["naivara_in", "gurz_dead"] }), a("이제 알았으니, 나를 앞에 세울지 뒤에 세울지는 당신이 정해라. 굴로 가는 길은 셋이다.", { flag: "naivara_in", not: "gurz_dead" }), a("이제 알았으니, 나를 앞에 세울지 뒤에 세울지는 당신이 정해라.", { flag: ["naivara_in", "gurz_dead"] })],
      opts: [
        { text: "그 세 길을 알려 줘요.", if: { not: "gurz_dead" }, once: true, to: "ways" },
        { text: "앞서 걸어요. 갚을 기회를 줄게요.", if: { not: "naivara_in" }, to: "join" },
        { text: "당신과는 못 걸어요. 가세요.", if: { not: "naivara_in" }, to: "exile" },
        { text: "생각해 볼게요.", to: "bye" },
      ],
    },
    ways: {
      lines: [
        a("정문은 호수 북쪽 끝이다. 초소를 지나 곧장. 모두가 거기를 본다."),
        a("정문 서쪽 물가에 낮은 굴이 하나 더 있다. 평소에는 물에 잠겨 있다. 호수 동쪽, 강의 목을 막은 수문을 열면 물이 빠진다."),
        a("절벽 위에는 연기가 새는 바위틈이 있다. 선돌과 무너진 탑을 지나면 닿는다. 내려가면 되올라오지는 못한다."),
      ],
      do: [{ flag: "three_ways" }, { xp: 25 }],
      to: "after",
    },
    offer: { lines: [n("엘프는 바로 대답하지 않는다. 먼저 당신의 등 너머로 남쪽 길을 본다."), a("…그 상단의 사람이 내게 길을 맡기겠다고. 다시."), a("좋다. 이번에는 끝까지 간다."), s("다시 앞을 부탁드립니다, 나이바라.", "smile", { with: "surina" }), n("엘프의 귀가 아주 조금 처진다.", { with: "surina" })], to: "join" },
    join: { lines: [a("발은 내가 밟은 자리를 밟아라. 말은 적을수록 좋다."), n("나이바라가 일행이 되었다.")], do: [{ flag: "naivara_in" }, { join: true }] },
    exile: { lines: [a("…그래야겠지."), n("엘프가 활을 어깨에 걸고, 화살 하나를 뽑아 바위 위에 놓는다. 무슨 뜻인지는 말하지 않는다."), n("다음 순간 그늘에는 아무도 없다.")], do: [{ flag: "naivara_gone" }, { leave: true }] },
    bye: { lines: [a("길을 벗어나지 마라. 벗어날 거라면, 소리 없이 벗어나라.")] },
    camp: {
      lines: [a("듣고 있다.")],
      opts: [
        { text: "숨기는 게 있죠. 길에 대해서.", if: { not: "naivara_truth" }, check: { skill: "통찰", dc: 11, ok: "truth", no: "shut", react: { vistra: [["말하게 두자. 다들 귀 막고 싶어도.", "sad"], ["음, 문이 닫혔네.", "blink"]], cora: [["드디어. 저 침묵 무거웠어.", "blink"], ["못 뚫었어? 자물쇠보다 단단하네.", "surprise"]], callista: [["드디어 입을 여네. 다들 조용히.", "calm"], ["아직은 때가 아닌가 봐.", "blink"]] } } },
        { text: "우드엘프들은 다 이렇게 말이 없어요?", once: true, to: "quiet" },
        { text: "수리나와는 어때요?", if: { with: "surina", flag: ["naivara_truth", "naivara_clash"] }, once: true, to: "ofSurina" },
        { text: "길을 아는 비결이 있어요?", once: true, to: "craft" },
        ...PART,
      ],
    },
    shut: { lines: [a("길은 모두 무언가를 숨긴다."), n("그뿐이다. 그날 밤 나이바라는 누가 농담을 해도 귀를 세우지 않는다.")], to: "camp" },
    quiet: { lines: [a("아니다. 언니는 하루 종일 떠들었다. 새들이 우리 집을 피해 다녔지."), a("그 집은 이제 조용하다."), n("더 묻지 말라는 말은 아니다. 다만 나이바라가 먼저 걸음을 옮긴다.")], to: "camp" },
    ofSurina: { lines: [a("아침마다 내 몫의 물을 떠 둔다. 말은 하지 않는다."), a("때리는 편이 나았을 거다.", "sad"), s("들립니다.", "blink"), a("…들으라고 했다.")], do: [{ xp: 25 }], to: "camp" },
    craft: { lines: [a("돌아갈 길을 먼저 본다. 모두 앞만 보느라 그걸 잊는다."), a("그날은 나도 잊었다.", "sad", { flag: "naivara_truth" })], to: "camp" },
    ...partings("naivara", "나이바라가", {
      ask: [a("그러지. 불 둘레를 돌며 지키겠다."), a("부르면 듣는다. 멀어도.")],
      stay: [a("…알겠다. 신발 끈을 다시 묶어라. 왼쪽이 풀렸다.")],
      waits: [a("계단 밑에서의 일은 잊지 않았다. 그래도 불가에 자리는 남겨 두었다.", "calm", { flag: "naivara_sore" }), a("밤새 여우 하나가 다녀갔다. 그 밖에는 조용했다.")],
      back: [a("바람이 좋다. 가자.")],
    }),
  },
};

// ---- 칼리스타

export const callista: Scene = {
  start: [{ if: { flag: "callista_in" }, to: "camp" }, { if: { flag: "callista_camp" }, to: "waits" }, { if: { flag: "callista_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("처마 밑 탁자에 보랏빛 머리의 티플링이 앉아 류트를 고르고 있다. 포도주빛 연미복은 길가 여관에는 지나치게 좋은 옷이다."),
        k("그 신발, 트라이보어 길의 흙이네. 붉은 기가 도는 걸 보니 숲 쪽이고.", "smile"),
        k("죽은 상단에서 걸어 나온 사람은 처음 봐. 앉아. 한 곡은 공짜야. 두 번째부터는 이야기로 받고."),
        k("그쪽 비늘 아가씨도 앉지그래. 칼은 탁자 밑에 두고.", "wink", { with: "surina" }),
        c("(작게) 저 사람 웃을 때 눈이 안 웃어.", "blink", { with: "cora" }),
      ],
      do: [{ flag: "callista_met" }],
      to: "ask",
    },
    again: { lines: [k("다시 왔네. 후렴처럼.", "smile")], to: "ask" },
    ask: {
      lines: [n("손가락은 말하는 동안에도 쉬지 않고 줄을 짚는다.")],
      opts: [
        { text: "상단에 대해 뭘 알아요?", once: true, to: "caravan" },
        { text: "당신도 그 상단에 있었죠. 마차에서 류트 소리를 들었어요.", if: { role: ["passenger", "stowaway", "guard", "clerk"] }, once: true, to: "aboard" },
        { text: "상자 속에 있던 사람을 찾았어요. 이름은 로완이에요.", if: { flag: "rowan_met", not: ["rowan_dead", "callista_found"] }, to: "found" },
        { text: "짐의 행방을 들려줘요. 저도 이야기로 갚을게요.", if: { not: ["castle_name", "rowan_met"] }, check: { skill: "공연", dc: 12, ok: "trade", no: "flat", react: { vistra: [["나 울었어. 우리 얘기라서 더.", "sad"], ["거기서 고블린 흉내는 왜 냈어?", "laugh"]], cora: [["방금 내가 나오는 대목 좀 부풀렸지? 고마워.", "wink"], ["하품 참느라 혼났네.", "blink"]] } } },
        { text: "가슴의 은빛 핀, 하프 모양이네요.", check: { skill: "역사", dc: 12, ok: "harper", no: "pin", react: { surina: [["…하퍼즈. 이름만 들었습니다.", "surprise"], ["그냥 장식 같습니다만.", "blink"]], vistra: [["어? 그거 그거잖아! 그… 그거!", "surprise"], ["예쁘긴 하다.", "smile"]] } } },
        { text: "저기 취한 드워프는 누구죠?", if: { not: ["dorrin_dead", "dorrin_gone"] }, once: true, to: "drunk" },
        { text: "같이 가지 않을래요? 이야깃거리는 많을 거예요.", to: "offer" },
        { text: "노래 잘 들었어요.", to: "bye" },
      ],
    },
    caravan: { lines: [k("네버윈터를 떠난 마차가 셋, 짐값보다 호위값이 더 든 상단. 그런 노래는 첫 소절만 들어도 끝을 알지."), k("그런데 끝이 내 예상과 달랐어. 다 죽는 노래였거든. 그런데 네가 여기 앉아 있잖아.", "calm")], to: "ask" },
    aboard: { lines: [n("손가락이 처음으로 멈춘다. 반 박자쯤."), k("귀가 좋네. 첫 역참에서 내렸어. 목이 안 좋아서.", "smile"), k("…사실은 앞서가려고. 상단보다 하루 먼저 여기 와 있어야 했거든. 그런데 하루가 지나도 상단이 안 오더라.", "sad")], do: [{ flag: "callista_aboard" }, { xp: 25 }], to: "ask" },
    trade: {
      lines: [
        n("그날 본 것을 노래하듯 들려준다. 서툰 데는 있어도 거짓은 없다. 칼리스타는 끝까지 듣고 나서 줄 하나를 조용히 튕긴다."),
        k("좋아. 값을 치를게. 그저께 밤, 횃불 없는 마차 하나가 북쪽 절벽 밑을 지나 동쪽으로 갔어. 고블린이 끌었는데, 바퀴에 천을 감았더라."),
        k("굴로 들어간 짐이 하루 만에 다시 나온 거야. 네가 쫓는 건 이미 거기 없어.", "calm"),
      ],
      do: [{ flag: "moved_on" }, { xp: 50 }],
      to: "ask",
    },
    found: {
      lines: [
        n("류트 소리가 뚝 끊긴다. 칼리스타는 손바닥으로 줄을 누른 채 한참 움직이지 않는다."),
        k("…살아 있구나. 이십 년째 후렴만 부르던 노래에 갑자기 사람 이름이 생겼네.", "surprise"),
        k("그쪽이야? 왕관보다 키가 작네. 다행이다.", "smile", { with: "rowan" }),
        ro("왕관은 본 적도 없어. 노래는 좋아해.", "smile", { with: "rowan" }),
        k("하퍼즈는 이걸 알아야 해. 그런데 오늘은 말고. 오늘은 내가 먼저 알래.", "calm"),
      ],
      do: [{ flag: "callista_found" }, { flag: "surina_truth" }, { xp: 50 }],
      to: "ask",
    },
    flat: { lines: [k("음. 재료는 좋은데 덜 익었어.", "blink"), k("소문이라면 주인장이나 취한 손님한테 물어봐. 나보다 싸게 팔걸.")], to: "ask" },
    harper: { lines: [n("칼리스타가 옷깃을 여며 핀을 가린다. 숨긴다기보다 추워서 여미는 듯한 손놀림이다."), k("역사 공부를 했구나. 요즘은 다들 노래로만 배우던데."), k("그래, 하퍼즈야. 우리는 왕관을 만들지도 부수지도 않아. 누가 만지작거리는지 볼 뿐이지. 그 상자에 든 사람은, 누군가 왕관을 씌우려는 사람이야.", "calm")], do: [{ flag: "callista_harper" }, { flag: "surina_truth" }, { xp: 50 }], to: "ask" },
    pin: { lines: [k("예쁘지? 선물이야. 준 사람은 말해 줄 수 없고.", "wink")], to: "ask" },
    drunk: { lines: [k("더린. 검문소에서 교대하고 나면 여기 와서 마셔. 셋째 잔까지는 입이 무겁고, 넷째 잔부터는 노래도 해.", "smile"), k("술값은 네가 내야겠지만.")], do: [{ flag: "dorrin_hint" }], to: "ask" },
    offer: {
      lines: [
        k("위험하고, 춥고, 관객은 고블린이라. …내가 제일 좋아하는 무대네.", "laugh"),
        k("한 가지만. 그 상자 속 사람을 찾으면, 누구에게 데려갈지는 우리끼리 정하는 게 아니야. 그 사람한테 먼저 물어보자.", "calm", { not: "rowan_met" }),
        k("한 가지만. 로완을 누구에게 데려갈지는 우리끼리 정하는 게 아니야. 그 사람한테 먼저 물어보자.", "calm", { flag: "rowan_met", not: "rowan_dead" }),
        s("…그 말에는 동의합니다.", { with: "surina", not: "rowan_dead" }),
        n("칼리스타가 일행이 되었다."),
      ],
      do: [{ flag: "callista_in" }, { join: true }],
    },
    bye: { lines: [k("다음엔 좋은 끝으로 가져와.", "smile")] },
    camp: {
      lines: [k("신청곡 있어?", "smile")],
      opts: [
        { text: "하퍼즈는 무슨 일을 해요?", if: { flag: "callista_harper" }, once: true, to: "work" },
        { text: "그 핀, 하프죠. 솔직하게 말해 줘요.", if: { not: "callista_harper" }, check: { skill: "설득", dc: 12, ok: "campHarper", no: "campPin", react: { cora: [["역시! 창문 셀 때 알아봤어.", "fight"], ["노래로 때우네. 나도 배워야지.", "blink"]], surina: [["말씀해 주셔서 고맙습니다.", "calm"], ["누구나 하나쯤은 있는 법이지요.", "blink"]] } } },
        { text: "코라를 어떻게 생각해요?", if: { with: "cora" }, once: true, to: "ofCora" },
        { text: "직접 지은 노래 중에 제일 좋아하는 건요?", once: true, to: "song" },
        ...PART,
      ],
    },
    work: { lines: [k("왕을 세우는 사람 곁에는 꼭 왕을 파는 사람이 있어. 우리는 그 장부를 훔쳐보는 쪽이고."), k("나는 상자가 판달린까지 무사히 가는지만 보면 됐어. 보기만 하면. …그래서 여기서 술을 마시고 있었지. 사람들이 죽는 동안.", "sad")], to: "camp" },
    campHarper: { lines: [k("…응. 하퍼즈야.", "calm"), k("상자를 지켜보는 게 일이었어. 안에 사람이 든 것도 알았고. 누가 그 사람한테 왕관을 씌우려는지 알아내야 했거든.", "sad"), k("이제 다 말했네. 앙코르는 없어.", "blink")], do: [{ flag: "callista_harper" }, { flag: "surina_truth" }, { xp: 25 }], to: "camp" },
    campPin: { lines: [n("대답 대신 세 음을 튕긴다. 물음표처럼 끝나는 가락이다."), k("그건 다음에 알려 줄게.", "wink")], to: "camp" },
    ofCora: { lines: [k("손이 예뻐. 류트를 가르치면 잘할 거야. 자물쇠보다 돈은 안 되겠지만.", "smile"), c("너 내 주머니 뒤졌지? 쪽지가 뒤집혀 있던데.", "fight"), k("네가 내 류트 통을 연 다음 날이었을걸.", "wink"), n("두 사람은 동시에 웃는다. 별로 다정하지는 않은 웃음이다.")], do: [{ flag: "cora_callista" }], to: "camp" },
    song: { lines: [k("끝까지 못 지은 게 하나 있어. 왕을 기다리는 도시 노래야. 이십 년째 후렴만 불러.", "calm"), k("어쩌면 이번에 마지막 절이 나올지도 모르지. 슬픈 조로 쓰게 되지 않으면 좋겠는데.", "sad")], to: "camp" },
    ...partings("callista", "칼리스타가", {
      ask: [k("막간이구나. 좋아, 줄도 갈아야 하고.", "smile")],
      stay: [k("그럴 줄 알았어. 나 없으면 심심할걸.", "wink")],
      waits: [k("남의 비밀로 값을 치르는 버릇, 고쳤어? …농담이야. 반만.", "blink", { flag: "callista_sore" }), k("관객이 부엉이뿐이라 심심했어. 까다롭더라, 부엉이.", "blink")],
      back: [k("2막이네. 의상은 이대로 갈게.", "smile")],
    }),
  },
};

