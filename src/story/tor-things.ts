// 와이번 토르 황야에서 살피는 물건들 (docs/act1/tor.md): 뼈 표식, 봉화, 납이 든 함, 와이번의 알, 묻힌 왕의 관, 늪에 가라앉은 것.

import { n, voice } from "./say";
import type { Effect, Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), rw = voice("roywyn"), we = voice("westra"), t = voice("tallis"), re = voice("reshana"), vo = voice("vola");

/** 몰이꾼의 길에 세워 둔 뼈. */
export const bonesign: Scene = {
  title: "뼈로 만든 표식",
  start: [{ if: { flag: "sign_moved" }, to: "gone" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("장대에 뼈와 가죽끈을 엮어 세워 두었다. 멀리서 보면 사람 뼈 같다. 돌아가라는 경고다."), vo("내가 만들었어. 밤에. 애들이 못 보게.", "calm", { with: "vola" })],
      opts: [
        { text: "뼈를 자세히 본다.", check: { skill: "의학", dc: 10, adv: { cls: ["druid", "ranger"] }, ok: "sheep", no: "bones", react: { reshana: [["응. 양이야. 늙어서 죽은 애.", "calm"], ["가까이서 봐. 무서워하지 말고.", "calm"]], vistra: [["다행이다. 양한테는 안 다행이지만.", "blink"], ["으. 나 안 볼래.", "hurt"]] } } },
        { text: "표식을 뽑아 사냥패가 다니는 길에 옮겨 세운다.", if: { flag: "sign_sheep", not: "hunters_gone" }, to: "move" },
        { text: "지나간다." },
      ],
    },
    bones: { lines: [n("뼈는 뼈다. 말라 있고, 많다. 바람이 불면 서로 부딪혀 이 가는 소리를 낸다.")], to: "open" },
    sheep: { lines: [n("정강이뼈가 짧고 발굽 자국이 있다. 모두 양의 뼈다. 하나도 빠짐없이."), n("이 표식을 세운 사람은 아무도 죽이지 않았다. 죽인 것처럼 보이고 싶었을 뿐이다.")], do: [{ flag: "sign_sheep" }, { xp: 25 }], to: "open" },
    move: { lines: [n("장대를 뽑아 사냥패의 야영에서 물가로 내려가는 길목에 세운다. 양의 뼈 사이에 붉은 천을 하나 끼운다. 나머지는 바람이 알아서 해 줄 것이다.")], do: [{ flag: "sign_moved" }, { xp: 50 }] },
    gone: { lines: [n("장대가 서 있던 구멍만 남았다. 벌써 개미가 이사를 왔다.")] },
  },
};

/** 봉화대: 젖은 풀을 얹어 연기를 올린다. */
export const beaconfire: Scene = {
  title: "봉화대",
  start: [{ if: { flag: "beacon_lit" }, to: "lit" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("마른 장작이 사람 키만큼 쌓여 있고, 옆에는 젖은 풀이 두 더미 있다. 부싯돌은 가죽끈에 묶여 매달려 있다."), n("여기서는 황야가 다 보인다. 뒤집어 말하면, 황야 어디서든 여기가 보인다.")],
      do: [{ flag: "beacon_seen" }],
      opts: [
        { text: "젖은 풀을 한 더미 얹고 불을 붙인다. (연기 하나: '모여라')", if: { flag: "beacon_word" }, to: "one" },
        { text: "젖은 풀을 두 더미로 나누어 불을 붙인다. (연기 둘: '성에서 온다')", if: { flag: "beacon_word" }, to: "two" },
        { text: "쌓인 재를 보고 신호를 짐작해 본다.", if: { not: "beacon_word" }, check: { skill: "조사", dc: 13, adv: { cls: ["ranger", "fighter"] }, ok: "read", no: "unread", react: { surina: [["군대의 신호는 어디나 단순합니다. 그래야 겁먹은 손으로도 올립니다.", "calm"], ["모르는 신호는 올리지 않는 편이 낫습니다.", "calm"]] } } },
        { text: "장작을 비탈 아래로 굴려 버린다.", to: "spoil" },
        { text: "그대로 둔다." },
      ],
    },
    unread: { lines: [n("탄 자리가 하나, 혹은 둘. 바람이 다 헤집어 놓았다. 신호를 아는 사람에게 묻는 편이 낫겠다.")], to: "open" },
    read: { lines: [n("재의 자리가 두 가지다. 가운데에 하나일 때가 있고, 양쪽에 둘일 때가 있다. 하나인 날에는 발자국이 모두 이리로 모였고, 둘인 날에는 모두 동쪽으로 달렸다.")], do: [{ flag: "beacon_word" }, { xp: 50 }], to: "open" },
    one: { lines: [n("희고 굵은 연기 한 줄기가 곧게 오르다가 바람에 눕는다. 잠시 뒤, 멀리 진에서 작은 점들이 움직이기 시작한다."), n("점들이 이쪽으로 온다. 오래 서 있을 곳은 아니다.")], do: [{ flag: "beacon_one" }, { flag: "beacon_lit" }, { xp: 75 }] },
    two: { lines: [n("연기 두 줄기가 나란히 오른다. 진에서 북이 울리고, 작은 점들이 동쪽 길로 쏟아져 나간다. 진이 텅 빈다."), n("돌아오려면 한참 걸릴 것이다. 잔뜩 화가 나서 돌아오겠지만.")], do: [{ flag: "beacon_two" }, { flag: "beacon_lit" }, { xp: 75 }] },
    spoil: { lines: [n("장작이 비탈을 구른다. 마지막 하나는 늪까지 굴러가, 작은 소리를 내고 가라앉는다. 이제 여기서는 아무도 부르지 못한다.")], do: [{ flag: "beacon_lit" }, { flag: "beacon_spoiled" }, { xp: 50 }] },
    lit: { lines: [n("재가 아직 따뜻하다.", { not: "beacon_spoiled" }), n("장작이 있던 자리에 쥐 한 마리가 어리둥절하게 앉아 있다.", { flag: "beacon_spoiled" })] },
  },
};

/** 골짜기의 함: 윗줄만 금화고 밑은 납이다. */
export const leadchest: Scene = {
  title: "봉랍이 찍힌 함",
  start: [{ if: { flag: "lead_seen" }, to: "seen" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("엎어진 마차 밑에 쇠테를 두른 함이 있다. 자물쇠에 붉은 봉랍이 찍혀 있고, 문양은 긁어내지 않은 그대로다."),
        n("본 적이 있는 문양이다. 상단의 짐에, 그리고 고블린의 품에 있던 것.", { flag: "noble_hint" }),
        s("제가 지키던 마차에 찍혀 있던 것과 같은 봉랍입니다.", "fight", { with: "surina" }),
      ],
      do: [{ flag: "wagon_seal" }, { flag: "noble_hint" }],
      opts: [
        { text: "자물쇠를 딴다.", check: { skill: "손재주", dc: 13, ok: "inside", no: "stuck", react: { cora: [["비싼 자물쇠. 싼 경첩. 부자들은 꼭 이래.", "smile"], ["비켜 봐. 아니, 비켜 봐 봐.", "blink"]] } } },
        { text: "돌로 경첩을 부순다.", to: "smash" },
        { text: "그냥 둔다." },
      ],
    },
    stuck: { lines: [n("자물쇠는 꿈쩍하지 않는다. 다만 뒤쪽의 경첩은 몹시 싸구려다.")], to: "open" },
    smash: { lines: [n("세 번째에 경첩이 튕겨 나간다. 골짜기가 그 소리를 두 번 따라 한다. 능선 위로 그림자 하나가 고개를 든 것도 같다.")], to: "inside" },
    inside: {
      lines: [
        n("새 금화다. 햇빛을 처음 보는 금화들이 눈이 아프게 빛난다."),
        n("한 줌을 집어 올리자 손끝에 다른 것이 닿는다. 차고, 무르고, 빛나지 않는다. 납이다. 윗줄만 금이고, 밑은 바닥까지 납이다."),
        rw("무게를 맞추지도 않았네. 아무도 안 달아 볼 거라고 생각한 거야.", "sad", { with: "roywyn" }),
        vo("…열하나야. 이거 받으러 가서.", "sad", { with: "vola" }),
      ],
      do: [{ flag: "lead_seen" }, { flag: "lead_known" }, { flag: "horde_hired" }, { xp: 125 }],
      to: "take",
    },
    seen: { lines: [n("금화가 있던 자리에 납만 남았다. 까마귀도 관심이 없다.", { flag: "gold_taken" }), n("함은 열린 채다. 새 금화 한 겹과, 그 밑의 납.", { not: "gold_taken" })], to: "take" },
    take: {
      lines: [n("함의 안쪽 뚜껑에 작은 글씨가 있다. '무게는 묻지 말 것.'")],
      opts: [
        { text: "금화를 챙긴다.", if: { not: "gold_taken" }, do: [{ gold: 100 }, { flag: "gold_taken" }], to: "seen" },
        { text: "납덩이를 하나 챙긴다. 보여 줄 사람이 있다.", if: { not: "lead_held" }, do: [{ flag: "lead_held" }], to: "seen" },
        { text: "물러선다." },
      ],
    },
  },
};

const HELD: Effect[] = [{ flag: "eggs_gone" }, { flag: "egg_held" }];
/** 와이번의 둥지. */
export const eggs: Scene = {
  title: "둥지의 알",
  start: [{ if: { flag: "egg_held" }, to: "back" }, { if: { flag: "eggs_gone" }, to: "empty" }, { to: "open" }],
  beats: {
    empty: { lines: [n("둥지는 비었다. 마른 가지 사이에 알의 온기만 조금 남아 있다. 그마저 곧 식을 것이다.")] },
    open: {
      lines: [n("사람 머리만 한 알이 둘. 껍데기는 돌처럼 거칠고, 손을 대면 안에서 무언가가 손을 마주 댄다."), t("심장이 둘 있어요. 하나는 빠르고, 하나는 더 빨라요.", "surprise", { with: "tallis" })],
      opts: [
        { text: "알을 배낭에 넣는다.", to: "sure" },
        { text: "식지 않게 마른 풀을 덮어 준다.", if: { not: "eggs_warm" }, to: "warm" },
        { text: "그대로 둔다." },
      ],
    },
    warm: { lines: [n("풀을 덮자 알 하나가 아주 조금 구른다. 다른 알에게 붙는다."), re("잘했어. 엄마도 알 거야. 냄새로.", "smile", { with: "reshana" })], do: [{ flag: "eggs_warm" }, { xp: 25 }] },
    sure: {
      lines: [n("알을 가져가면 어미는 쫓아올 것이다. 어디까지든. 알이 있는 곳으로."), re("하지 마. 부탁이야.", "sad", { with: "reshana" }), c("비싸게 팔리긴 하겠다. 근데 저 엄마한테 빚지는 건 싫어, 나.", "blink", { with: "cora" })],
      opts: [{ text: "그래도 가져간다.", do: HELD, to: "taken" }, { text: "손을 뗀다." }],
    },
    taken: { lines: [n("배낭이 따뜻해진다. 바람이 멎는다. 바람이 멎은 것이 아니라, 무언가가 바람을 막고 선 것인지도 모른다.")] },
    back: {
      lines: [n("배낭 속의 알이 둥지 쪽으로 구른다. 제 집을 아는 모양이다.")],
      opts: [{ text: "알을 돌려놓는다.", do: [{ clear: "eggs_gone" }, { clear: "egg_held" }, { flag: "eggs_back" }, { xp: 100 }], to: "returned" }, { text: "아직 갖고 있는다." }],
    },
    returned: { lines: [n("두 알이 서로 기대어 자리를 잡는다. 하늘 어딘가에서 길게 끌던 울음이 뚝 그친다.")] },
  },
};
/** 알을 남의 자리에 숨긴다. 어미가 찾아온다. */
const plant = (title: string, where: string, after: string[], effects: Effect[]): Scene => ({
  title,
  start: [{ to: "open" }],
  beats: {
    open: { lines: [n(where), n("배낭 속의 알이 따뜻하다. 어미는 알이 있는 곳으로 온다. 누가 갖다 놓았는지는 묻지 않을 것이다.")], opts: [{ text: "알을 여기에 숨긴다.", to: "hide" }, { text: "그만둔다." }] },
    hide: { lines: [...after.map((q) => n(q)), a("사냥꾼의 솜씨다. 칭찬은 아니다.", "calm", { with: "naivara" }), we("적으로 적을 치는 건 병법이지. 다만 저 비명은 우리가 낸 거다.", "sad", { with: "westra" })], do: [{ clear: "egg_held" }, { clear: "eggs_gone" }, ...effects, { xp: 150 }] },
  },
});
export const eggcamp = plant("진의 가장자리", "진의 장작더미 뒤다. 경비는 불 쪽을 보고 있다.", ["얼마 지나지 않아 해가 꺼진다. 구름이 아니다.", "불가에서 솥이 날고, 천막이 찢어지고, 북이 울리다 만다. 어미가 긴 울음을 끌며 능선으로 돌아간다. 발톱에는 알이 둘 들려 있다. 진에는 성한 천막이 하나도 없다."], [{ flag: "egg_camp" }, { flag: "karga_sore" }, { rout: "camp", n: 3 }, { rout: "guards", n: 2 }]);
export const egghunt = plant("귀를 꿴 끈 밑", "사냥패의 짐 더미 옆이다. 다섯 사람은 귀를 세느라 바쁘다.", ["헤다가 하늘을 올려다보며 셈을 한다. 그림자의 크기, 다섯 사람, 화살의 수. 셈은 맞지 않는다.", "끈이 끊어지고, 귀가 흩어지고, 사람들이 흩어진다. 늪 쪽으로 달려간 둘은 다시 보이지 않는다. 알은 제 어미에게 돌아간다."], [{ flag: "egg_hunt" }, { flag: "hunters_gone" }, { off: "heda" }, { off: "rolf" }, { off: "minka" }, { off: "jaro" }, { off: "ilse" }]);

/** 묻힌 왕의 관. */
export const coffin: Scene = {
  title: "묻힌 왕의 관",
  start: [{ if: { flag: "king_open" }, to: "stones" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("돌관이다. 뚜껑에 이름이 아홉 부족의 글자로 아홉 번 새겨져 있는데, 아홉이 모두 다르다."), rw("같은 왕인데 이름이 다 달라. 기록이 잘못된 게 아니라면… 아.", "surprise", { with: "roywyn" })],
      opts: [
        { text: "뚜껑을 민다.", check: { skill: "운동", dc: 13, adv: { with: "vola" }, ok: "stones0", no: "heavy", react: { vola: [["밀어. 하나, 둘.", "calm"], ["손 바꿔. 이쪽이 모서리야.", "calm"]] } } },
        { text: "아홉 이름을 하나씩 읽는다.", check: { skill: "종교", dc: 13, adv: { cls: ["cleric", "bard", "wizard"] }, ok: "names", no: "unnamed", react: { callista: [["이건 노래야. 아홉 사람이 한 줄씩 맡은.", "smile"], ["운율은 있는데, 뜻을 모르겠네.", "blink"]] } } },
        { text: "죽은 이를 그대로 둔다." },
      ],
    },
    heavy: { lines: [n("뚜껑이 손가락 하나만큼 밀리다 멎는다. 틈으로 들여다본 어둠은 이상하게 비어 보인다. 이만큼 밀렸으면 다음은 쉬울 것이다.")], opts: [{ text: "숨을 고르고 마저 민다.", to: "stones0" }, { text: "그만둔다." }] },
    unnamed: { lines: [n("글자는 닳았고, 부족의 말은 서로 다르다. 읽을 수 있는 것은 하나뿐이다. '우리 모두를 이긴 사람이 여기 누웠다.'")], to: "open" },
    names: { lines: [n("이름이 아니다. 아홉 이름은 저마다 그 부족의 말로 같은 뜻이다. '아무도 아님.'"), t("거짓말인데, 슬프지 않아요. 이상한 거짓말이에요.", "blink", { with: "tallis" })], do: [{ flag: "howe_truth" }, { xp: 100 }], to: "open" },
    stones0: { lines: [n("돌이 돌을 긁는 소리가 방을 채운다. 백 년 묵은 공기가 한숨처럼 나온다.")], do: [{ flag: "king_open" }, { flag: "howe_truth" }, { xp: 100 }], to: "stones" },
    stones: {
      lines: [
        n("왕은 없다. 강돌이 아홉 개 있다. 크기도 빛깔도 다르고, 저마다 다른 강에서 온 것 같다."),
        n("누군가 관의 안쪽에 새겨 놓았다. '이 사람에게 모두가 졌으니, 이제 아무도 서로에게 지지 않는다.'"),
        ro("왕이 없는데, 왕 덕분에 다들 안 싸웠다는 거지?", "surprise", { with: "rowan" }),
        ro("…그럼 진짜냐 아니냐는, 누구한테 중요한 거야?", "sad", { with: "rowan" }),
        we("나는 있던 왕을 지켰고, 그 왕은 싸움을 멈추지 못했다.", "sad", { with: "westra" }),
        k("백 년 동안 아무도 안 불러 준 노래가 여기 있었네.", "sad", { with: "callista" }),
      ],
    },
  },
};

/** 늪에 가라앉은 것. */
export const sunken: Scene = {
  title: "가라앉은 것",
  start: [{ if: { flag: "sunken_out" }, to: "done" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("부들 사이로 쇠 모서리가 보인다. 사람의 어깨다. 갑옷을 입은 채로 가라앉은 사람이, 한 손을 위로 뻗고 있다."), n("손은 뼈만 남았는데, 아직 무언가를 물 위로 들고 있다. 깃대다.")],
      opts: [
        { text: "짐을 벗고, 배를 깔고 기어가 끌어낸다.", if: { flag: "bog_way" }, to: "out" },
        { text: "밧줄을 걸어 당긴다.", check: { skill: "운동", dc: 14, adv: { with: "vola" }, ok: "out", no: "sink", react: { vola: [["당기는 건 내가 좀 하지.", "smile"], ["놔. 같이 빠져.", "shout"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    sink: { lines: [n("진흙이 한 번 쩝, 하고 소리를 낸다. 무릎까지 삼키고 나서야 놓아준다. 뭍을 따라 다가가는 법을 아는 사람이 있을 것이다.")], do: [{ wear: 0.1 }] },
    out: {
      lines: [
        n("진흙이 마지못해 내준다. 갑옷은 녹 하나 없다. 늪은 가져간 것을 잘 보관한다."),
        n("깃대에 감긴 천을 편다. 빛바랜 눈 모양의 문장이 있다. 네버윈터 옛 왕가의 근위대다."),
        we("…열째 창병대. 산이 터진 날, 북쪽으로 보내고 나서 소식이 끊긴 부대다.", "sad", { with: "westra" }),
        we("물에 빠지면서도 깃발은 적시지 않았군. 바보 같은 녀석. 잘했다.", "sad", { with: "westra" }),
      ],
      do: [{ flag: "sunken_out" }, { item: "halfplate" }, { flag: "guard_banner" }, { xp: 125 }],
    },
    done: { lines: [n("진흙은 벌써 매끈하다. 아무 일도 없었다는 얼굴이다. 늪의 얼굴은 늘 그렇다.")] },
  },
};
