// 네버윈터 숲에 사는 이들 (docs/act1/forest.md): 숲지기 레샤나와 사슴 이끼, 덫에 걸린 늑대, 돌아가지 못한 사냥꾼 피른.
//
// 레샤나는 짧고 나직하게 반말한다. 사람보다 짐승에게 먼저 말을 걸고, 얼굴보다 상처를 먼저 본다. 거짓말은 못 하지만 말하지 않는 것은 많다.
// 피른은 아픈 이야기를 농담으로 넘긴다. 농담이 끊기면 정말 아픈 것이다.

import { n, voice } from "./say";
import type { Effect, Opt, Scene } from "./types";
import { PART, partings } from "./wilds-pals";

const re = voice("reshana"), pi = voice("pirn");
const s = voice("surina"), v = voice("vistra"), a = voice("naivara"), r = voice("roywyn"), w = voice("westra"), t = voice("tallis");

/** 재의 일이 매듭지어졌다. 하나라도 서면 레샤나는 나무에서 풀려난다. */
const SETTLED = ["bell_tolled", "village_rooted", "ash_loosed"];
/** 성의 물길로 가는 길을 일러 준다. 성의 묶인 늑대들도 그 냄새를 안다. */
const PATH: Effect[] = [{ flag: "warden_way" }, { flag: "castle" }, { flag: "edran_ways" }, { flag: "pact_kennel" }, { xp: 100 }];

/** 재를 어떻게 할지 레샤나에게 묻거나 권한다. */
const FATES: Opt[] = [
  { text: "종을 울리면 어떻게 돼요?", if: { flag: "bell_word", not: SETTLED }, once: true, to: "bell" },
  { text: "이 나무의 뿌리로 마을을 덮을 수는 없어요?", if: { flag: "bell_word", not: SETTLED }, to: "root" },
  { text: "움막 벽에 그린 물길을 봤어요. 판달린까지 이어지던데요.", if: { flag: "plan_seen", not: [...SETTLED, "plan_told"] }, to: "plan" },
  { text: "재를 판달린으로 보내요. 그럼 광산은 아무도 못 열겠죠.", if: { flag: "plan_told", not: SETTLED }, to: "loose" },
];

export const reshana: Scene = {
  start: [
    { if: { flag: "reshana_in" }, to: "camp" }, { if: { flag: "reshana_camp" }, to: "waits" },
    { if: { flag: ["reshana_met", "ash_loosed"], not: "reshana_drift" }, to: "drift" }, { if: { flag: ["reshana_met", "village_rooted"], not: "reshana_rest" }, to: "rooted" }, { if: { flag: ["reshana_met", "bell_tolled"], not: "reshana_rest" }, to: "tolled" },
    { if: { flag: ["reshana_met", "ash_loosed"] }, to: "after" }, { if: { flag: ["reshana_met", "village_rooted"] }, to: "after" }, { if: { flag: ["reshana_met", "bell_tolled"] }, to: "after" },
    { if: { flag: "reshana_met" }, to: "again" }, { to: "meet" },
  ],
  beats: {
    meet: {
      lines: [
        n("뿔 한쪽이 부러진 사슴이 길을 막는다. 고개를 숙이고, 앞발로 재를 긁는다. 남은 뿔 하나로도 충분하다는 듯이."),
        re("이끼. 아직."),
        n("벼락에 갈라진 거목에 등을 기댄 여자가 말한다. 머리카락은 끝으로 갈수록 재처럼 하얗게 셌다. 무기는 없다. 그녀의 눈은 당신의 얼굴이 아니라 손에 가 있다."),
        re("그 손. 언제 다쳤어?"),
        a("…사슴이 사람 말을 듣는군.", "surprise", { with: "naivara" }),
        v("이끼래. 이름이 이끼야!", "laugh", { with: "vistra" }),
        re("덩굴 진 냄새가 나. 동쪽 울타리를 벤 손이구나. …여러 해 걸려 엮은 건데.", "sad", { flag: "vines_cut" }),
      ],
      do: [{ flag: "reshana_met" }],
      opts: [
        { text: "손을 내민다.", to: "palm" },
        { text: "판달린의 아샤가 보냈어요. 살아 있는지 봐 달라고.", if: { flag: "forest_word" }, to: "asha" },
        { text: "숲의 표식을 읽고 왔어요. '다친 것은 무엇이든 가져가라.'", tag: "숲을 아는 사람", if: { cls: ["druid", "ranger"] }, to: "mark" },
        { text: "길을 비켜요.", to: "push" },
        { text: "사슴을 향해 무기를 든다.", do: [{ turn: true }] },
      ],
    },
    palm: { lines: [n("그녀가 다가와 당신의 손을 뒤집는다. 언제 생겼는지도 모를 긁힌 자국에 으깬 잎을 붙인다. 왼손은 쓰지 않는다. 소매 속에 감춘 채다."), re("재가 들어가면 안 아파져. 안 아픈 게 나쁜 거야."), re("됐어. 이건 가져가고.", "smile")], do: [{ flag: "reshana_palm" }, { potion: 1 }, { xp: 50 }], to: "ask" },
    asha: { lines: [n("사슴이 귀를 세운다. 여자의 어깨에서 힘이 조금 빠진다."), re("아샤. 닿았구나. …걸었대? 업혀 왔대?", "surprise"), re("창가에서 자겠다고 했겠지. 걔는 늘 그래.", "smile"), re("살아 있어. 그렇게 전해. '잘 있다'고는 하지 말고.", "sad")], do: [{ flag: "reshana_trust" }, { flag: "asha_word" }, { xp: 75 }], to: "ask" },
    mark: { lines: [re("…그거 아직 읽는 사람이 있네.", "surprise"), re("오래된 약속이야. 다친 건 데려가고, 다 나으면 놓아주고, 이름은 짓지 말고."), n("사슴이 그녀의 등을 코로 민다."), re("응. 넌 예외.", "smile")], do: [{ flag: "reshana_trust" }, { flag: "high_way" }, { xp: 75 }], to: "ask" },
    push: { lines: [n("그녀는 비키지 않는다. 비킬 수 없는 사람처럼 서 있다."), re("북쪽엔 묻힌 마을이 있어. 거기 가려면 알아야 해. 뭘 밟게 되는지."), re("모르고 가겠다면, 이끼랑 얘기해.")], to: "ask" },
    again: { lines: [n("이끼가 먼저 당신을 알아보고 옆으로 비켜선다."), re("왔네. 다친 데는?"), re("절름이가 네 냄새를 묻히고 돌아다녀. 꼬리를 들고. …고마워.", "smile", { flag: "limp_free" }), re("골짜기에서 물소리가 나. 달포 만이야.", "surprise", { flag: "vale_washed" })], to: "ask" },
    ask: {
      lines: [re("물어봐. 대답할 수 있는 건 할게.")],
      opts: [
        { text: "재가 왜 걸어다녀요?", if: { not: SETTLED }, once: true, to: "ash" },
        { text: "왜 혼자 여기 있어요?", if: { not: SETTLED }, once: true, to: "alone" },
        { text: "남쪽 숲에서 당신의 쉼터를 봤어요. 회색턱이라는 이름도요.", if: { flag: "greyjaw_name" }, once: true, to: "hollow" },
        { text: "왼팔을 왜 감춰요?", if: { flag: "reshana_alone", not: "reshana_truth" }, check: { skill: "의학", dc: 13, adv: { flag: "pirn_arm" }, ok: "arm", no: "noarm", react: { vistra: [["보여 줘. 안 아프게 볼게. 진짜로.", "sad"], ["아야, 내가 다 아파.", "hurt"]], gureum: [["감추는 손이 더 무거운 법입니다.", "calm"], ["재촉하지 않는 편이 좋겠습니다.", "calm"]] } } },
        ...FATES,
        { text: "피른이라는 사냥꾼의 팔도 굳어 가고 있어요.", if: { flag: "pirn_arm", not: ["pirn_sap", "pirn_home", "pirn_dead"] }, to: "sap" },
        { text: "크래그모 성으로 가는 길을 찾고 있어요.", if: { flag: "reshana_trust", not: "warden_way" }, to: "path" },
        { text: "크래그모 성으로 가는 길을 찾고 있어요.", if: { not: ["warden_way", "reshana_trust"] }, check: { skill: "설득", dc: 14, adv: { flag: "reshana_palm" }, ok: "path", no: "nopath", react: { rowan: [["거기 가는 거야? …그래. 가자. 나도 볼 게 있어.", "fight"], ["내가 거기 갇혀 있었어. 그 말도 해 볼 걸 그랬나.", "sad"]], surina: [["은혜를 입었습니다, 숲지기님.", "smile"], ["당연합니다. 우리는 아직 손님도 아닙니다.", "calm"]] } } },
        { text: "가 볼게요." },
      ],
    },
    hollow: {
      lines: [
        n("그녀의 귀 끝이 붉어진다. 사슴이 고개를 돌려 그녀를 빤히 본다."),
        re("…그건 이름 아니야. 턱이 회색이라 적은 거야.", "shy"),
        re("골짜기에서 뛰는 걸 본 새가 있어. 네 다리로. 네가 풀어 줬구나.", "smile", { flag: "greyjaw_free" }),
        re("죽었지. 새들이 말해 줬어. …그래서 이름을 안 짓는 거야.", "sad", { flag: "greyjaw_dead", not: "greyjaw_spared" }),
        re("골짜기에서 절뚝이는 걸 본 새가 있어. 머리에 혹이 났대. …죽이지는 않았구나. 고마워.", "smile", { flag: "greyjaw_spared" }),
        re("골짜기에 있을 거야. 고블린들이 덫을 놓는다던데. 가게 되면 봐 줘. 나는 여기를 못 비워.", "sad", { not: ["greyjaw_free", "greyjaw_dead"] }),
      ],
      do: [{ flag: "reshana_trust" }, { xp: 75 }], to: "ask",
    },
    ash: {
      lines: [
        re("저주 아니야. 하루야."),
        re("불의 산이 터진 날, 저 마을은 저녁상을 차리다 묻혔어. 다들 하던 일이 있었지. 그걸 아직 하는 거야."),
        re("오래 잠들어 있었어. 그런데 누가 삽으로 깨웠지. 한 달 전부터 재를 파는 사람들이.", "sad"),
        n("그녀가 북쪽을 본다. 나무들 너머로 종루의 끝이 재 위에 비죽 나와 있다."),
        re("저 종이 저녁을 알리는 종이야. 그날은 못 울렸고. 종이 안 울리니까, 하루가 안 끝나."),
        w("명령이 끝나지 않으면 서 있는 수밖에 없지. 그 마음은 안다.", "sad", { with: "westra" }),
      ],
      do: [{ flag: "bell_word" }, { flag: "ash_word" }, { xp: 50 }],
      to: "ask",
    },
    alone: { lines: [re("내가 여길 뜨면 재가 와."), n("그녀가 발밑을 가리킨다. 나무의 그늘까지는 잿빛이고, 그늘부터는 풀이다. 자로 그은 듯한 금이다."), re("이 나무가 반은 살아 있어서 그래. 나는 산 쪽을 잡고 있는 거고."), re("아샤네한테는 '남겠다'고 했어. 사실은 못 가는 거였는데.", "sad")], do: [{ flag: "reshana_alone" }, { xp: 25 }], to: "ask" },
    arm: { lines: [n("그녀가 잠깐 망설이다 소매를 걷는다. 손끝에서 팔꿈치까지, 살이 아니라 재다. 손가락을 굽히자 잿가루가 조금 떨어진다."), re("봤으니까 됐지. 안 아파."), re("안 아픈 게 나쁜 거라며.", "sad", { flag: "reshana_palm" }), re("…응. 나쁜 거야.", "sad"), re("나무가 버티는 만큼 내가 내주는 거야. 겨울까지는 어깨에서 멈출 것 같아.")], do: [{ flag: "reshana_truth" }, { flag: "reshana_trust" }, { xp: 75 }], to: "ask" },
    noarm: { lines: [re("추워서."), n("바람은 없다. 사슴이 그녀와 당신 사이에 슬쩍 들어와 선다.")], to: "ask" },
    bell: {
      lines: [
        re("끝나. 다들 하던 일을 놓고 앉겠지. 흙이 되고, 거기 풀이 나고."),
        re("종루 목까지 재가 찼어. 파내야 울려. 나는 여기서 못 떠나고, 파는 사람들은 종 값밖에 안 봐."),
        re("한 가지만. 울리면 다시는 못 물어봐. 저 사람들한테 물을 게 있으면 먼저 물어."),
        r("물어보고 끝낸다. 순서가 맞네. 뒤집으면 큰일 나고.", "calm", { with: "roywyn" }),
      ],
      do: [{ flag: "bell_plan" }],
      to: "ask",
    },
    root: {
      lines: [re("할 수 있어.", "surprise"), n("너무 빨리 나온 대답이다. 여러 번 생각해 본 사람의 대답이다."), re("뿌리를 마을 밑으로 보내면 숲이 덮어. 재는 나무 밑에서 자고, 아무도 다시 못 파. 집도, 종도, 책도 전부.")],
      opts: [
        { text: "합시다. 내가 도울게요.", if: { none: "doret" }, to: "rootyes" },
        { text: "합시다. 내가 도울게요.", if: { here: "doret" }, to: "rootmen" },
        { text: "마을에 두고 온 게 있어요. 조금만 더 기다려요.", to: "ask" },
      ],
    },
    rootmen: { lines: [re("저 위에 삽 든 사람들이 있어. 뿌리는 사람을 가려서 덮지 않아."), re("내보내 줘. 그다음에.", "calm")], do: [{ flag: "root_plan" }], to: "ask" },
    rootyes: {
      lines: [
        n("당신은 그녀가 시키는 대로 갈라진 줄기의 산 쪽에 손을 댄다. 나무가 따뜻하다. 그녀는 죽은 쪽에 왼손을 댄다."),
        re("숨 맞춰. 나무 숨은 길어."),
        n("땅이 천천히 부푼다. 뿌리 하나가 발밑을 지나간다. 또 하나. 물고기 떼처럼, 모두 북쪽으로."),
        n("먼 마을에서 돌이 밀려나는 소리가 난다. 그다음은 잎이 돋는 소리다. 그런 소리가 있다는 것을 당신은 처음 안다."),
        t("풀이 자라는 소리예요. 저는 늘 들려요. 이렇게 큰 건 처음이지만요.", "surprise", { with: "tallis" }),
      ],
      do: [{ flag: "village_rooted" }, { xp: 250 }],
    },
    plan: {
      lines: [
        n("그녀는 아니라고 하지 않는다. 그런 말은 할 줄 모르는 사람이다."),
        re("재는 바람이 아니라 물을 따라가. 둑 몇 개만 옮기면 사흘 만에 판달린이야."),
        re("사람들은 떠나겠지. 다치지는 않게 할 거야. 광산이 다시 열리면 여기 같은 데가 또 생기니까, 그 전에."),
        re("…매일 밤 생각하고, 매일 아침 안 해.", "sad"),
        s("사람들이 갈 곳은 생각해 보셨습니까. 천막에서 온 사람들은 두 번째로 쫓겨나는 겁니다.", "calm", { with: "surina" }),
      ],
      do: [{ flag: "plan_told" }],
      opts: [
        { text: "그 마을에 아샤가 있어요.", to: "planasha" },
        { text: "겁나는 게 당연해요. 그 생각을 한 자신이 무서운 거죠.", check: { skill: "통찰", dc: 13, ok: "plansoft", no: "planhard", react: { callista: [["나도 그런 걸 써 둔 적 있어. 끝내 안 부친 편지 같은 거.", "sad"], ["자기, 그건 찌르는 말이야.", "blink"]], naivara: [["숲을 지키겠다고 숲 밖을 묻으면, 그건 지키는 게 아니다.", "calm"], ["말이 너무 날카로웠다.", "blink"]] } } },
        { text: "나쁘지 않은 생각이에요.", to: "plangood" },
        { text: "그러면 내가 막을 거예요.", to: "planstop" },
      ],
    },
    planasha: { lines: [n("그녀가 눈을 감는다."), re("알아. 그래서 아침마다 안 해."), re("그 말을 다른 사람한테서 들으니까, 낫다. 이상하지.", "smile")], do: [{ flag: "reshana_trust" }, { flag: "plan_dropped" }, { xp: 75 }], to: "ask" },
    plansoft: { lines: [re("…응.", "sad"), n("사슴이 그녀의 재가 된 손에 턱을 올린다. 재가 조금 묻는다. 사슴은 털지 않는다."), re("다른 방법이 있으면, 그걸로 할래. 도와줘.")], do: [{ flag: "reshana_trust" }, { flag: "plan_dropped" }, { xp: 100 }], to: "ask" },
    planhard: { lines: [re("무섭다고 한 적 없어."), n("맞는 말이다. 그래서 그녀의 목소리가 흔들린 것이 더 잘 들린다.")], to: "ask" },
    plangood: { lines: [n("그녀가 당신을 본다. 처음으로 손이 아니라 얼굴을."), re("그 말, 듣고 싶었는데. 들으니까 싫다.", "sad")], to: "ask" },
    planstop: { lines: [re("응. 그래 줘."), n("농담이 아니다. 부탁이다.")], do: [{ flag: "reshana_trust" }], to: "ask" },
    loose: {
      lines: [re("정말 그렇게 생각해?"), n("이끼가 당신에게서 한 걸음 물러난다.")],
      opts: [
        { text: "네. 보내요.", to: "loosed" },
        { text: "아니요. 다른 길을 찾아요.", do: [{ flag: "plan_dropped" }], to: "ask" },
      ],
    },
    loosed: {
      lines: [
        n("그녀는 나무에서 손을 뗀다. 그것뿐이다. 둑도, 물길도 필요 없었다."),
        n("금이 무너진다. 풀이 하얘진다. 발치에서 시작해 당신을 지나, 남쪽으로. 새들이 한꺼번에 날아오른다."),
        re("…쉽네.", "sad"),
        re("이렇게 쉬운 거였으면, 막는 게 어려웠던 게 맞네.", "sad"),
        v("하지 마! 다시 잡아! 다시 손 대면 되잖아!", "shout", { with: "vistra" }),
      ],
      do: [{ flag: "ash_loosed" }, { flag: "ash_chosen" }, { xp: 150 }],
    },
    sap: { lines: [re("피른이 아직 여기 있어?", "surprise"), re("바보. 떠난 줄 알았어. 떠났다고 했어.", "sad"), n("그녀가 나무의 산 쪽 껍질을 손톱으로 긁어 맑은 진을 이끼에 싼다."), re("바르고 묶어. 더 굳지는 않을 거야. 그리고 숲을 나가라고 해. 여기 있는 한 안 나아.")], do: [{ flag: "pirn_sap" }, { flag: "reshana_trust" }, { xp: 50 }], to: "ask" },
    path: {
      lines: [
        re("동쪽 끝, 개울가에 덩굴이 문처럼 엉킨 데가 있어. 뿌리 쪽을 두 번 두드리고 기다려."),
        re("숲지기 길이야. 사흘 걸을 걸 하루에 가. 성벽 밑, 갈라진 틈 바닥으로 나와. 문지기는 위만 봐."),
        n("그녀가 당신의 소매에 이끼의 털 한 줌을 묶는다."),
        re("성의 늑대들은 이 냄새를 알아. 내가 둘을 받았거든. 새끼 때.", "smile"),
      ],
      do: PATH,
      to: "ask",
    },
    nopath: { lines: [re("있어. 그런데 아직은 말 못 해."), re("그 길로 간 사람들이 뭘 데리고 돌아왔는지 봤거든."), re("움막 뒤에 덫에 걸린 애가 있고, 동쪽 골짜기는 물이 막혔어. 난 여길 못 떠나. …네가 그걸 어떻게 하는지 보고 정할게.")], do: [{ flag: "warden_ask" }], to: "ask" },

    // ---- 매듭지은 뒤
    tolled: {
      lines: [
        n("그녀는 나무에 기대지 않고 서 있다. 그것만으로 다른 사람 같다."),
        re("들었어. 여기까지 들리더라. 이끼가 울었어. 나는 안 울었고."),
        n("이끼가 그녀를 본다."),
        re("…조금.", "shy"),
        re("팔이 아파. 봐. 아파!", "laugh"),
        n("재가 갈라진 자리에 새살이 분홍빛이다. 그녀는 그 손으로 풀을 쥐었다 놓았다 한다."),
      ],
      do: [{ flag: "reshana_rest" }, { flag: "reshana_trust" }, { flag: "bell_word" }, { xp: 100 }],
      to: "after",
    },
    rooted: {
      lines: [n("나무의 죽은 쪽에 새잎이 났다. 그녀는 그 잎을 세고 있다."), re("마흔둘. 그 마을에 마흔두 집이 있었대."), re("덮은 거지, 끝낸 건 아니야. 나무 밑에서 아직 저녁을 차리고 있을지도 몰라. 그래도 이제는 아무도 안 깨워.")],
      do: [{ flag: "reshana_rest" }, { flag: "reshana_trust" }, { xp: 100 }],
      to: "after",
    },
    drift: {
      lines: [
        n("나무는 잿빛이다. 산 쪽도, 죽은 쪽도 없다. 그녀는 그 밑에 앉아 있고, 이끼는 조금 떨어진 곳에 서 있다."),
        re("종루가 다 드러났어. 재가 남쪽으로 가니까. 우습지.", "sad"),
        re("이제 난 어디든 갈 수 있어. 갈 데가 있는 사람들은 다 쫓아 놓고."),
        a("걸어라. 앉아 있으면 그 재가 된다.", "calm", { with: "naivara" }),
      ],
      do: [{ flag: "reshana_drift" }, { flag: "bell_word" }],
      to: "after",
    },
    after: {
      lines: [re("어디로 가? 이번엔 내가 묻는 거야. 물어볼 수 있게 됐으니까.")],
      opts: [
        { text: "같이 가요.", if: { flag: "reshana_trust", room: true }, to: "join" },
        { text: "야영지로 와요. 이끼도요.", if: { flag: "reshana_trust" }, to: "tocamp" },
        { text: "같이 가요.", if: { not: "reshana_trust" }, check: { skill: "설득", dc: 13, ok: "join2", no: "notyet", react: { vistra: [["이끼도? 이끼도 오는 거지?", "laugh"], ["이끼가 싫대. 이끼 탓이야.", "sad"]] } } },
        { text: "크래그모 성으로 가는 길을 알아요?", if: { not: "warden_way" }, to: "path2" },
        { text: "아직 울릴 종이 있어요.", if: { flag: "ash_loosed", not: ["bell_tolled", "village_rooted"] }, to: "stillbell" },
        { text: "다시 올게요." },
      ],
    },
    path2: { lines: [re("알아. 이제는 막을 까닭도 없고."), re("동쪽 끝의 덩굴문. 뿌리를 두 번 두드려. 성의 틈 바닥으로 나와.")], do: PATH, to: "after" },
    stillbell: { lines: [n("그녀가 고개를 든다."), re("지금 울리면… 가던 재가 멎을까? 돌아오진 않아도?", "surprise"), re("가 줘. 난 부탁할 자격이 없지만.", "sad")], do: [{ flag: "bell_plan" }], to: "after" },
    notyet: { lines: [re("좋은 사람인지 아직 모르겠어."), re("나쁜 사람이라는 뜻은 아니야. 모르겠다는 뜻이야.")], to: "after" },
    join2: { lines: [re("…이끼가 너를 안 싫어해. 그걸로 할게.")], do: [{ flag: "reshana_trust" }], to: "after" },
    join: {
      lines: [
        n("그녀는 나무에 이마를 댄다. 오래 걸리지 않는다. 할 말은 이미 다 한 모양이다."),
        re("이끼, 넌 집 봐. 절름이가 또 덫 밟으면 물어 와.", "smile"),
        n("사슴이 코를 한 번 분다. 불만스러운 모양이다."),
        re("숲 밖에서 자는 건 구 년 만이야. 코 골면 깨워.", "shy"),
        n("레샤나가 일행이 되었다."),
      ],
      do: [{ flag: "reshana_in" }, { join: true }, { xp: 100 }],
    },
    tocamp: { lines: [re("불 있는 데? …응. 갈게. 젖은 나무는 쓰지 마. 연기가 새 둥지로 가."), n("그녀는 벌써 바람의 방향을 보고 있다.")], do: [{ flag: "reshana_camp" }, { leave: true }] },

    // ---- 일행이 된 뒤
    camp: {
      lines: [re("응. 왜?", "calm")],
      opts: [
        { text: "팔은 좀 어때요?", if: { not: "ash_loosed" }, once: true, to: "armnow" },
        { text: "잠을 못 자는 것 같던데요.", if: { flag: "ash_loosed" }, once: true, to: "sleepless" },
        { text: "광산을 왜 그렇게 싫어해요?", once: true, to: "mine" },
        { text: "숲이 그립지 않아요?", once: true, to: "miss" },
        ...PART,
      ],
    },
    armnow: { lines: [re("아파. 비 오면 더."), re("좋아. 비 오는 걸 팔이 먼저 알아.", "smile")], to: "camp" },
    sleepless: { lines: [re("눈을 감으면 금이 무너지는 게 보여."), re("네 탓 아니야. 손은 내 손이었어.", "sad")], to: "camp" },
    mine: {
      lines: [
        re("산이 터진 게 그냥 터진 게 아니야. 밑에서 누가 건드린 거야. 할머니의 할머니가 그랬어."),
        re("파도 메아리도 밑이야. 드워프가 닫은 데는 까닭이 있어서 닫은 거고."),
        r("맞아. 우리 집안 어른들은 '닫힌 갱은 닫은 사람 말을 들어라' 그랬지. 닫은 사람이 죽었으면 더더욱.", "calm", { with: "roywyn" }),
      ],
      do: [{ flag: "mine_door" }],
      to: "camp",
    },
    miss: { lines: [re("응. 근데 숲은 나 없어도 숲이더라."), re("그게 서운할 줄 알았는데, 다행이야.", "smile")], to: "camp" },
    ...partings("reshana", "레샤나가", {
      ask: [re("그래. 불 옆은 말고, 나무 밑에 있을게.")],
      stay: [re("응. 신발 끈 벌써 묶었어.", "smile")],
      waits: [re("여기 두더지가 셋이야. 하나는 새끼고."), re("갈까?", "smile")],
      back: [re("응. 두더지한테는 말해 뒀어.", "smile")],
    }),
  },
};

export const mossy: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("이끼가 당신을 내려다본다. 등에는 정말로 이끼가 자란다. 작은 달팽이 하나가 어깨에 살고 있다.")],
      opts: [
        { text: "손등을 내밀어 냄새를 맡게 한다.", if: { not: "mossy_friend" }, check: { skill: "조련", dc: 11, adv: { cls: ["druid", "ranger"] }, ok: "sniff", no: "snort", react: { vistra: [["코가 차가워! 나도, 나도!", "laugh"], ["내 손은 맡아 줄 거야. 그치?", "blink"]] } } },
        { text: "목을 긁어 준다.", if: { flag: "mossy_friend" }, to: "scratch" },
        { text: "가던 길을 간다." },
      ],
    },
    sniff: { lines: [n("축축한 코가 손등을 누른다. 그러고는 당신의 소매를 물고, 레샤나 쪽으로 한 걸음 당긴다."), n("걱정하고 있다. 말 못 하는 쪽이 늘 더 애가 탄다.")], do: [{ flag: "mossy_friend" }, { flag: "reshana_trust" }, { xp: 50 }] },
    snort: { lines: [n("콧김이 얼굴을 덮친다. 달팽이도 껍데기 속으로 들어갔다.")] },
    scratch: { lines: [n("부러진 뿔 밑이 가려운 자리다. 사슴의 뒷발이 저절로 바닥을 구른다. 숲의 위엄이 조금 떨어져 나간다.")] },
  },
};

export const limp: Scene = {
  title: "덫에 걸린 늑대",
  start: [{ if: { flag: "limp_free" }, to: "after" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("늑대의 앞발이 쇠덫에 물려 있다. 재꾼들이 쓰는 새 쇠다. 다리에는 오래전에 누가 감아 준 붕대가 있고, 그 위에 새 피가 배었다."),
        n("늑대는 으르렁거리지 않는다. 당신이 무엇을 할지 보고 있다."),
      ],
      opts: [
        { text: "눈을 맞추고 천천히 다가간다.", check: { skill: "조련", dc: 12, adv: { cls: ["druid", "ranger"] }, ok: "free", no: "bite", react: { naivara: [["잘했다. 눈을 먼저 준 게 좋았다.", "smile"], ["그림자가 늑대를 덮었다. 다음엔 해를 마주 봐라.", "calm"]], gureum: [["숨을 맞추셨군요.", "smile"], ["괜찮습니다. 손가락은 다 있습니까?", "surprise"]] } } },
        { text: "덫의 용수철을 살핀다.", check: { skill: "손재주", dc: 12, ok: "free", no: "bite", react: { cora: [["용수철이 뒤로 갔네. 싸구려야. 비싼 척하는 싸구려.", "smile"], ["손 빼, 손 빼, 손 빼!", "shout"]] } } },
        { text: "고기를 던져 주고 덫을 벌린다.", if: { meat: 1 }, do: [{ meat: -1 }], to: "free" },
        { text: "그냥 둔다." },
      ],
    },
    bite: { lines: [n("이빨이 소매를 스친다. 물지는 않았다. 물 수 있다고 알려 준 것이다. 당신은 물러나 숨을 고른다."), n("덫의 쇠가 조금 느슨해졌다. 힘으로 벌릴 수도 있을 것 같다.")], opts: [{ text: "맨손으로 덫을 벌린다.", check: { skill: "운동", dc: 11, adv: { with: "surina" }, ok: "free", no: "hold", react: { surina: [["됐습니다. 빼십시오, 지금.", "fight"], ["제가 반대쪽을 잡겠습니다.", "calm"]] } } }, { text: "물러난다." }] },
    hold: { lines: [n("쇠가 반쯤 벌어졌다가 도로 닫히려는 순간, 늑대가 제 힘으로 발을 뽑는다. 털 한 줌이 덫에 남았다.")], to: "free" },
    free: { lines: [n("늑대는 세 발로 몇 걸음 가다가 돌아본다. 덫에 코를 대고 냄새를 맡는다. 그 냄새를 외워 두는 것이다."), n("그러고는 움막 문 앞에 가서 눕는다. 제집이라도 되는 듯이.")], do: [{ flag: "limp_free" }, { flag: "reshana_trust" }, { xp: 100 }] },
    after: { lines: [n("늑대가 한쪽 눈만 뜬다. 꼬리가 바닥을 한 번 친다. 한 번이면 충분하다는 듯이.")] },
  },
};

export const pirn: Scene = {
  start: [{ if: { flag: "pirn_home" }, to: "home" }, { if: { flag: "pirn_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("바위 틈에 불도 없이 남자 하나가 앉아 있다. 활은 무릎에 놓여 있는데 시위가 풀려 있다. 한 손으로는 걸 수가 없었던 모양이다."),
        pi("손님이네. 자리가 좁아서 미안. 바위가 셋이나 되는데 다 등받이야.", "smile"),
        pi("피른이야. 사냥꾼이고, 지금은… 휴업."),
      ],
      do: [{ flag: "pirn_met" }],
      to: "ask",
    },
    again: { lines: [pi("아직 안 죽었어. 물어볼까 봐 먼저 말하는 거야.", "smile")], to: "ask" },
    ask: {
      lines: [pi("뭐가 궁금해? 시간은 많아. 이상하게도.")],
      opts: [
        { text: "왼손을 왜 외투 속에 넣고 있어요?", if: { not: "pirn_arm" }, check: { skill: "의학", dc: 11, adv: { flag: "reshana_truth" }, ok: "arm", no: "joke", react: { vistra: [["잠깐만. 나 볼 줄 알아. 앉아 봐.", "sad"], ["웃기지 마. 하나도 안 웃겨.", "sad"]] } } },
        { text: "아샤가 판달린에 있어요. 살아 있어요.", if: { flag: "asha_met", not: ["asha_dead", "pirn_hope"] }, to: "asha" },
        { text: "레샤나가 이걸 바르래요.", if: { flag: "pirn_sap", not: "pirn_cured" }, to: "sap" },
        { text: "이제 돌아가요. 기다리는 사람이 있잖아요.", if: { flag: ["pirn_hope", "pirn_cured"] }, to: "home1" },
        { text: "이제 돌아가요. 기다리는 사람이 있잖아요.", if: { flag: ["pirn_hope", "pirn_arm"], not: "pirn_cured" }, check: { skill: "설득", dc: 14, ok: "home1", no: "nohome", react: { callista: [["사랑이네. 바보 같은데, 아주 좋은 쪽으로.", "smile"], ["시간이 필요한 거야. 재촉하면 도망가.", "calm"]], vistra: [["그래, 가! 뛰어! 아니, 천천히 가!", "laugh"], ["왜 안 가! 가면 되는데!", "sad"]] } } },
        { text: "종소리를 들었어요? 이제 끝났어요.", if: { flag: "bell_tolled", not: "pirn_cured" }, to: "tolled" },
        { text: "성으로 가는 숲지기 길을 알아요?", if: { not: "warden_way" }, to: "path" },
        { text: "망루에 있는 용에 대해 알아요?", if: { not: "irsas_gone" }, once: true, to: "dragon" },
        { text: "쉬어요." },
      ],
    },
    joke: { lines: [pi("반지를 끼고 있거든. 엄청 큰 거. 부러워할까 봐.", "wink"), n("아무도 웃지 않는다. 그도 두 번째 농담은 준비하지 않은 모양이다.")], to: "ask" },
    arm: { lines: [n("당신이 외투 자락을 들추자 그는 말리지 않는다. 손목까지 잿빛이다. 손가락 둘은 이미 돌처럼 서로 붙었다."), pi("재가 된 사람 하나를 붙잡아 줬어. 넘어지길래. 그냥 넘어지게 뒀어야 했는데, 할머니였거든.", "sad"), pi("아샤한테 이 손을 내밀 수가 없잖아. 걔는 재 냄새만 맡아도 깨.", "sad")], do: [{ flag: "pirn_arm" }, { xp: 50 }], to: "ask" },
    asha: { lines: [n("그의 농담이 멎는다. 숨도 함께 멎은 것 같다."), pi("…먹기는 해?", "sad"), pi("창가에서 자겠다고 하지. 여관비 더 나오는데.", "smile"), n("그는 한 손으로 얼굴을 문지른다. 재가 묻는다.")], do: [{ flag: "pirn_hope" }, { xp: 50 }], to: "ask" },
    sap: { lines: [n("이끼를 풀자 송진 냄새가 난다. 맑은 진이 잿빛에 닿자, 붙었던 손가락 사이에 금이 간다. 그가 이를 악문다."), pi("아야! 아, 아야. …아프네?", "surprise"), pi("하, 아파! 이거 봐, 아프다고!", "laugh")], do: [{ flag: "pirn_cured" }, { flag: "pirn_arm" }, { xp: 75 }], to: "ask" },
    tolled: { lines: [pi("들었어. 그 소리 나고 손가락이 움직이더라고. 한 달 만에 코를 팠어. 최고였어.", "laugh"), pi("근데 막상 돌아가려니까 발이 안 떨어지네. 뭐라고 하지? '늦었지?' 이건 너무 가볍고.", "shy")], do: [{ flag: "pirn_cured" }, { flag: "pirn_arm" }, { flag: "pirn_hope" }], to: "ask" },
    nohome: { lines: [pi("이 손으로 문을 두드리라고? 문 여는 사람이 뭘 먼저 보겠어.", "sad"), pi("고치면 갈게. 고칠 수 있으면.")], to: "ask" },
    home1: { lines: [n("그는 풀린 시위를 한참 보다가, 이로 물고 활에 건다. 두 번 만에 걸린다."), pi("가서 '늦었지' 하지 뭐. 때리면 맞고.", "smile"), pi("이거, 지나온 데마다 쟁여 둔 거야. 너희가 써. 나는 이제 여관 밥 먹을 거니까.")], do: [{ flag: "pirn_home" }, { food: 3 }, { potion: 1 }, { xp: 125 }, { leave: true }] },
    path: { lines: [pi("개울 끝 덩굴문? 알지. 아샤네를 그 길로 보냈으니까."), pi("뿌리를 두 번 두드리면 열려. 세 번 두드리면 레샤나가 화내고."), pi("성 틈 바닥으로 나와. 밤에 탑에 불이 켜지면 보지 말고 걸어. 그냥 걸어.", "sad")], do: [{ flag: "warden_way" }, { flag: "castle" }, { flag: "edran_ways" }, { xp: 75 }], to: "ask" },
    dragon: { lines: [pi("어려. 용치고는. 근데 귀가 밝아. 한 번 들은 목소리는 안 까먹어."), pi("밤마다 아샤 목소리로 나를 불러. '피른, 저녁 먹어' 하고. 처음엔 두 번이나 갔어.", "sad"), pi("재바람이 불면 못 날아. 날개에 재가 앉으면 무겁거든. 말로 안 되면 그때 가.")], do: [{ flag: "irsas_word" }, { flag: "gale_hint" }, { xp: 25 }], to: "ask" },
    // ---- 판달린으로 돌아온 뒤
    home: {
      lines: [pi("왔구나! 봐, 창가 자리야. 얻어맞고 얻은 자리지.", "laugh"), pi("왼손은 아직 숟가락질이 안 돼. 아샤가 떠먹여 줘. 천천히 나을 생각이야.", "wink")],
      opts: [
        { text: "보기 좋네요.", to: "nice" },
        { text: "푹 쉬어요." },
      ],
    },
    nice: { lines: [pi("그 바위 셋 있잖아. 가끔 꿈에 나와. 등받이는 진짜 좋았어.", "smile")] },
  },
};

