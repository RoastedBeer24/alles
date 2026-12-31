// 봉인의 문 앞에서 벌어지는 의식 (docs/act1/mine.md): 사과를 깎는 에밀, 왕을 맡은 배우 엘라, 네버윈터에서 끌려온 증인 셋.
// 의식은 정해진 답이 없다. 지금까지 있었던 일(대역의 마음, 거울, 증인, 용병)을 보고 저마다 다르게 끝난다.

import { n, voice } from "./say";
import type { Effect, Opt, Scene } from "./types";

const e = voice("emil"), l = voice("ella"), ad = voice("adela"), i = voice("ino"), p = voice("perr"), rk = voice("renka");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), rw = voice("roywyn"), w = voice("westra"), t = voice("tallis"), re = voice("reshana"), vo = voice("vola");

const over = (how: string, xp = 500): Effect[] => [{ flag: "rite_over" }, { flag: how }, { xp }];

export const emil: Scene = {
  start: [
    { if: { flag: "emil_turned" }, to: "free" }, { if: { flag: "crowned" }, to: "won" }, { if: { flag: "rite_over" }, to: "lost" }, { if: { flag: "seal_open" }, to: "real" },
    { if: { flag: "emil_met", not: "mercs_gone" }, to: "again" }, { if: { flag: "emil_met" }, to: "alone" }, { to: "open" },
  ],
  beats: {
    open: {
      lines: [
        n("젊은 남자가 단상 끝에 걸터앉아 사과를 깎고 있다. 껍질은 무릎을 지나 바닥까지 한 줄로 이어져 있다. 칼은 당신이 아니라 사과를 보고 있다."),
        e("다 왔군요. 껍질이 끊어지기 전에 오셨으면 했어요.", "smile"),
        e("마차 셋에 사람 열넷. 저는 열셋까지밖에 못 셌어요. 하나가 모자라서 계속 마음에 걸렸거든요."),
        c("저놈이야. 언덕 위에 있던 놈. 말에서 안 내리던.", "fight", { with: "cora" }),
        s("…호위대장 수리나입니다. 제 부하 여섯의 이름을 들려 드리겠습니다. 끝까지 들으셔야 합니다.", "fight", { with: "surina" }),
        s("그날 말에서 내리지 않고 턱짓으로 사람을 부리던 자. …이제야 얼굴을 봤습니다.", "fight", { with: "surina", flag: "surina_rider" }),
        n("남자의 눈이 로완에게 닿는다. 칼이 처음으로 멈춘다. 껍질은 끊어지지 않는다.", { with: "rowan" }),
      ],
      do: [{ flag: "emil_met" }, { flag: "apple_man" }, { xp: 100 }],
      to: "ask",
    },
    again: { lines: [e("사과 드실래요? 아직 깎는 중이지만.", "smile"), n("껍질은 한 바퀴 더 길어졌다.")], to: "ask" },
    alone: { lines: [n("단 둘레가 비었다. 횃불만 그대로 타고 있다."), e("다들 갔어요. 품삯이 납이었다면서요. 저도 몰랐어요. …아니, 알았을 거예요. 안 물어봤을 뿐이지.", "sad"), e("혼자 하는 의식은 좀 우습겠네요.")], to: "ask" },
    ask: {
      lines: [n("에밀은 이쪽이 묻기를 기다린다. 서두르는 기색이 없다. 아주 어릴 때부터 그렇게 배운 눈치다.")],
      opts: [
        { text: "상단을 습격하게 한 게 당신이에요?", once: true, to: "cargo" },
        { text: "여기서 무슨 일을 꾸미고 있어요?", once: true, to: "plan" },
        { text: "당신을 보낸 사람이 누구예요?", once: true, to: "master" },
        { text: "당신 주인은 반지까지 팔았어요. 줄 돈이 없는 사람이에요.", if: { flag: "noble_ring", not: "emil_poor" }, to: "poor" },
        { text: "이천 닢 가운데 천칠백은 처음부터 없는 돈이었어요.", if: { flag: "noble_broke", not: ["noble_ring", "emil_poor"] }, to: "poor" },
        { text: "한 손에만 장갑을 꼈네요.", if: { not: "emil_truth" }, check: { skill: "통찰", dc: 15, adv: { flag: "gureum_secret" }, ok: "scar", no: "glove", react: { gureum: [["…역시. 그 손이었군요.", "sad"], ["서두르지 마십시오. 문은 두드리는 만큼 두꺼워집니다.", "calm"]], callista: [["주인공보다 사연 많은 악역이라니.", "sad"], ["저 웃음은 연습한 거야. 오래.", "calm"]] } } },
        { text: "구름에게 그날 일을 말해 달라고 한다.", if: { with: "gureum", flag: "gureum_secret", not: "emil_truth" }, to: "two" },
        { text: "마법사들이 문에 뭐라고 썼는지 알아요?", if: { flag: "door_text", not: "emil_text" }, to: "text" },
        { text: "문 앞에 세워졌던 아이가 할 일은 이게 아니에요.", if: { flag: "emil_truth" }, check: { skill: "설득", dc: 16, adv: { flag: "emil_text" }, ok: "turned", no: "notyet", react: { rowan: [["…너도 가도 돼. 진짜로.", "sad"], ["나도 처음엔 못 믿었어. 가도 된다는 말.", "sad"]], vistra: [["나 지금 우는 거 아니야. 동굴이 습해서 그래.", "sad"], ["아직이래. '싫다'가 아니라 '아직'.", "calm"]] } } },
        { text: "증인도 용병도 없어요. 이제 당신을 붙드는 건 아무것도 없어요.", if: { flag: ["emil_truth", "mercs_gone"] }, to: "turned" },
        { text: "증인들은 당신 말을 적지 않을 거예요. 그만둬요.", if: { flag: ["emil_truth", "wit_break"] }, to: "turned" },
        { text: "의식을 보러 왔어요. 시작하세요.", to: "rite" },
        { text: "(칼을 뽑는다.) 열넷의 몫이야.", do: [{ turn: true }] },
        { text: "물러난다." },
      ],
    },
    cargo: {
      lines: [
        e("네."), n("변명이 따라올 줄 알았는데, 오지 않는다. 사과가 한 바퀴 돈다."),
        e("죽이라고는 안 했어요. 말리지도 않았고요. 그 둘이 다른 줄 알았는데, 언덕에서 보니까 같더라고요.", "sad"),
        w("그렇다면 자네는 값을 치러야 한다. 오늘이 아니더라도.", "fight", { with: "westra" }),
        e("그럼요. 다만 저는 늘 남의 셈부터 치르느라."),
      ],
      do: [{ xp: 50 }], to: "ask",
    },
    plan: {
      lines: [
        e("왕이 돌아오는 걸 보여 드릴 거예요. 문이 빛나고, 열리고, 한 사람이 서 있고. 그걸 세 사람이 보고, 적고, 도장을 찍어요."),
        e("왕은 그렇게 만들어져요. 피가 아니라 종이로.", "smile"),
        n("뒤에서 거울 하나가 횃불을 받아 번쩍인다. 그는 돌아보지 않는다."),
        e("내일이나 모레쯤이면 준비가 끝나요. 보고 가셔도 돼요. 증인은 많을수록 좋으니까."),
      ],
      do: [{ flag: "rite_known" }, { xp: 50 }], to: "ask",
    },
    master: {
      lines: [
        e("그 사람 이름을 말하면 저는 편해지고, 당신들은 위험해져요. 제 이름을 지어 준 사람이에요.", "calm"),
        e("에밀. 네버윈터 어느 집 강아지 이름이었대요. 죽은 지 얼마 안 된."),
        n("웃으려다 만 얼굴이다. 처음 보는 진짜 얼굴이기도 하다."),
        n("용의 입에서 나오던 그 목소리가 떠오른다. 단정하고, 피곤하고, 명령에 익숙한 목소리. 강아지를 부를 때도, 아이를 부를 때도 똑같았을 것이다.", { flag: "noble_voice" }),
        k("…그 집 문장이 붉은 봉랍에 찍혀 있지? 됐어. 고개 안 끄덕여도 돼.", "calm", { with: "callista" }),
      ],
      do: [{ flag: "emil_named" }, { xp: 50 }], to: "ask",
    },
    poor: {
      lines: [
        n("칼이 껍질 위에서 미끄러진다. 끊어지지는 않는다. 얇아질 뿐이다."),
        e("…반지 자국은 저도 봤어요. 닦으러 보냈다고 하셨죠. 반년 전에.", "surprise"),
        e("그럼 이건 왕을 세우는 게 아니라, 빚을 갚는 거였네요. 왕의 이름으로 빌리면 아무도 재촉을 못 하니까.", "calm"),
        e("저는요, 그래도 그 사람이 뭔가를 믿는 줄 알았어요. 그건 좀… 그러네요.", "sad"),
      ],
      do: [{ flag: "emil_poor" }, { xp: 150 }],
      opts: [
        { text: "그 사람 빚을 당신이 갚을 까닭은 없어요. 손바닥으로 이미 갚았으니까.", if: { flag: "emil_truth" }, check: { skill: "설득", dc: 13, ok: "turned", no: "notyet", react: { rowan: [["…너도 가도 돼. 진짜로.", "sad"], ["조금만 더 있다가 다시 말해 보자. 나도 오래 걸렸어.", "calm"]] } } },
        { text: "생각할 시간을 준다.", to: "ask" },
      ],
    },
    glove: { lines: [e("사과즙이 묻어서요."), n("거짓말이다. 너무 자주 해서, 거의 참말처럼 닳은 거짓말이다.")], to: "ask" },
    scar: {
      lines: [
        n("에밀이 잠시 이쪽을 본다. 그러고는 칼을 내려놓고, 장갑을 벗는다. 손바닥에 손바닥 모양의 화상이 있다. 아이의 손 크기다. 손은 자랐는데 흉터는 자라지 않았다."),
        e("여섯 살이었어요. 여기 이 문에 대 보라고 했어요. 열릴 때까지."),
        e("안 열렸어요. 뜨거워지기만 했죠. 다들 실망해서, 아무도 손을 떼라는 말을 안 했어요. 그래서 계속 대고 있었어요.", "sad"),
        ro("…어떤 어른이 그런 짓을 해. 대체 어떤 어른이.", "fight", { with: "rowan" }),
        gu("그날 수도원 문 앞에 온 아이는 둘이었습니다. 한 아이는 저희가 받았고, 한 아이는 마차에 도로 실려 갔습니다. 문을 연 것은 저입니다. 닫은 것도.", "sad", { with: "gureum" }),
      ],
      do: [{ flag: "emil_truth" }, { xp: 200 }], to: "ask",
    },
    two: {
      lines: [
        gu("말하지 않겠다고 약속드린 분은 돌아가셨습니다. 닫힌 문은 이제 그만 지키겠습니다.", "calm"),
        gu("비 오는 날이었습니다. 마차 하나에 아이가 둘. 하나는 울고, 하나는 사과를 쥐고 있었습니다. 원장님은 하나만 받을 수 있다고 하셨습니다. 저는 문을 연 아이였고, 누가 남는지 보았습니다."),
        n("사과 껍질이 끊어진다. 소리도 없이."),
        e("…그 문을 연 애가 너였구나. 나보다 작았는데.", "surprise"),
        ro("잠깐. 그럼 왕의 아이가 나인지, 얘인지…", "surprise", { with: "rowan", not: "tie_rowgur" }),
        gu("모릅니다. 아무도 묻지 않았고, 아무도 적지 않았습니다. 아이가 둘이라는 말만, 하지 말라고 했습니다.", "sad"),
        e("그 사람은 알았을까. …알았으면, 나를 가르치지 않았겠지. 왕이 아닌 애한테 왕 만드는 법을."),
        n("에밀이 장갑을 벗어 바닥에 놓는다. 손바닥에 아이 손만 한 화상이 있다."),
      ],
      do: [{ flag: "emil_truth" }, { flag: "two_children" }, { xp: 300 }], to: "ask",
    },
    text: {
      lines: [
        n("마법사들의 방에서 본 초안을 들려준다. '누구냐고 묻지 말고, 왜 왔느냐고 물을 것.'"),
        e("…피가 아니었어요?", "surprise"),
        n("에밀이 제 손을 내려다본다."),
        e("여섯 살짜리한테 왜 왔냐고 물으면, 시켜서 왔다는 말밖에 더 하겠어요?", "sad"),
        e("맞게 대답했네요, 저. 그래서 안 열린 거네."),
      ],
      do: [{ flag: "emil_text" }, { xp: 150 }], to: "ask",
    },
    notyet: { lines: [n("칼끝이 껍질을 따라 한 바퀴를 다 돈다."), e("…아직은요. 이게 마지막이라고 했거든요. 이것만 끝나면 가도 된다고."), e("매번 그랬지만요.", "smile")], to: "ask" },
    turned: {
      lines: [
        n("에밀은 오래 대답하지 않는다. 그러다 사과를 반으로 가른다. 껍질이 발치에 떨어져 소리 없이 똬리를 튼다."),
        e("렌카. 거울 치우세요. 증인들은 마을까지 데려다주시고요. 눈 가리지 말고.", "calm", { here: "renka" }),
        rk("…의식은요?", "surprise", { here: "renka" }),
        e("문이 안 열렸어요. 이십 년 전하고 똑같이. 그렇게 적으면 돼요. 이번엔 참말로.", "smile"),
        n("반쪽이 당신에게 건너온다. 달고, 조금 말랐다."),
      ],
      do: [{ flag: "emil_turned" }, ...over("rite_quit", 700)], to: "free",
    },
    free: {
      lines: [e("이상하네요. 어디로 가라는 말을 안 들으니까, 발이 안 움직여요.")],
      opts: [
        { text: "윗사람이 가만두지 않을 거예요.", once: true, to: "after" },
        { text: "로완과 이야기해 보세요.", if: { with: "rowan", not: "two_talked" }, to: "rowan" },
        { text: "열넷의 값은 아직 남았어요.", once: true, to: "debt" },
        { text: "안쪽의 불은 어떻게 하면 좋겠어요?", once: true, to: "fire" },
        { text: "가고 싶은 데로 가세요.", do: [{ leave: true }, { flag: "emil_walks" }] },
        { text: "아직 여기 계세요." },
      ],
    },
    after: { lines: [e("왕이 필요한 사람은 또 만들 거예요. 다음 애를 찾아서요."), e("그러니까 저는 그 다음 애보다 먼저 가 있으려고요. 이번엔 제가 문을 여는 쪽으로.", "calm")], do: [{ flag: "emil_watch" }, { xp: 50 }], to: "free" },
    rowan: {
      lines: [
        ro("있잖아. 너 자두 좋아했어?", "calm"), e("…네?", "surprise"),
        ro("수도원에 자두나무 있거든. 두 그루. 원장님이 하나는 네 거고 하나는 임자가 있다고 했어. 난 그게 신 얘긴 줄 알았어.", "sad"),
        n("에밀은 대답하지 않는다. 장갑을 다시 끼려다가, 그만둔다."),
        ro("와서 먹어. 신 거는 진짜 시어.", "smile"),
      ],
      do: [{ flag: "two_talked" }, { xp: 200 }], to: "free",
    },
    debt: { lines: [e("알아요. 이름을 주세요. 열넷 다. 집마다 갈게요. 문 앞에서 뭐라고 할지는, 가면서 생각하고."), s("…부하들의 이름은 제가 적어 드리겠습니다. 글씨를 또박또박 쓰겠습니다.", "sad", { with: "surina" })], do: [{ flag: "emil_debt" }, { xp: 50 }], to: "free" },
    fire: { lines: [e("그 사람은 왕 다음에 저걸 바랐어요. 왕은 종이로 되지만, 군대는 종이로 안 되니까요."), e("저한테 고르라면, 아무도 못 쓰게요. 저는 저게 어린애 손에 뜨거웠다는 것밖에 몰라요.", "sad")], to: "free" },
    // ---- 의식
    rite: {
      lines: [
        n("에밀이 손을 든다. 횃불이 하나씩 늘어나고, 눈가리개를 푼 세 증인이 긴 의자에 앉는다. 눈이 부셔서 셋 다 얼굴을 찡그린다."),
        n("왕관을 쓴 여자가 문 앞에 선다. 손이 떨리는 것은 추워서일 수도 있다.", { here: "ella" }),
        n("문 앞에 로완이 서 있다. 좋은 옷을 입었고, 두 손은 등 뒤에 있다. 묶여 있지는 않다. 묶을 필요가 없다고들 생각한 모양이다.", { here: "rowan" }),
        e("이백 년 동안 닫혀 있던 문입니다. 보시고, 본 대로 적어 주세요.", "calm"),
      ],
      opts: [
        { text: "엘라가 입을 열기를 기다린다.", if: { flag: "ella_turned", here: "ella" }, to: "farce" },
        { text: "로완의 이름을 부른다.", if: { here: "rowan" }, to: "rowanback" },
        { text: "로완이 앞으로 걸어 나간다.", if: { with: "rowan" }, to: "rowanstage" },
        { text: "손봐 둔 거울이 드러나기를 기다린다.", if: { flag: "mirror_broken" }, to: "dark" },
        { text: "증인들의 손을 본다.", if: { flag: "wit_break" }, to: "unsigned" },
        { text: "왕이 설 자리가 비어 있다고 말한다.", if: { flag: "ella_gone" }, to: "empty" },
        { text: "저건 불기름과 거울이에요! 문은 열리지 않았어요!", if: { flag: "rite_trick" }, check: { skill: "설득", dc: 14, adv: { cls: ["bard", "wizard"] }, ok: "shown", no: "crown", react: { callista: [["무대 뒤를 보여 줬네. 관객한테 제일 잔인한 일이지.", "smile"], ["다들 눈이 부셔서 못 들은 척하네.", "sad"]], roywyn: [["각도! 거울 각도를 보라고요, 여러분!", "laugh"], ["증명은 맞았는데! 왜 아무도 안 적어!", "hurt"]] } } },
        { text: "끝까지 말없이 지켜본다.", to: "crown" },
      ],
    },
    farce: {
      lines: [
        l("짐은—", "fight"), n("말이 뚝 끊긴다. 엘라가 왕관을 벗는다. 눌렸던 머리카락이 우습게 뻗쳐 있다."),
        l("저는 엘라예요. 유랑극단 '세 번째 종'의 배우고요, 이 역은 스무 닢짜리예요. 문은 저 뒤에 있는 아저씨가 끈을 당기면 열린 것처럼 보여요!", "shout"),
        n("정적. 그러고 나서 늙은 사제가 박수를 친다. 습관인 것 같다."),
        ad("…기록합니다. '본 증인은 연극 한 편을 보았음.'", "calm"),
        k("브라보. 자기, 이건 돈 주고도 못 보는 거야.", "laugh", { with: "callista" }),
        e("…대사가 바뀌었네요.", "smile"),
      ],
      do: [...over("rite_farce")], to: "lost",
    },
    dark: {
      lines: [n("끈이 당겨지고, 불기름이 확 타오른다. 빛은 문이 아니라 천장으로 간다. 두 거울이 저마다 엉뚱한 데를 비춘다. 종유석이 아주 잘 보인다."), p("천장이 열리나요? 천장이라고 적을까요?", "blink"), n("문은 어둡고, 닫혀 있고, 조금 지루해 보인다."), e("…네. 천장이라고 적으세요.")],
      do: [...over("rite_dark")], to: "lost",
    },
    unsigned: {
      lines: [n("빛이 터지고, 문이 열리는 것처럼 보인다. 잘 만든 속임수다. 그런데 셋 가운데 하나가 펜을 내려놓는다. 딱, 하는 소리가 홀 끝까지 간다."), n("나머지 둘이 그 펜을 본다. 그리고 제 손의 펜을 본다. 둘도 내려놓는다."), e("셋이어야 해요. 둘이면 소문이고, 하나면 헛소리니까.", "sad"), e("…끝났네요.")],
      do: [...over("rite_doubt")], to: "lost",
    },
    empty: { lines: [n("왕이 설 자리에는 왕관만 놓여 있다. 증인 셋이 왕관을 본다. 왕관도 셋을 본다."), p("왕이 투명한가요?", "blink"), e("도망갔나 보네요. 잘했어요. 저는 그 생각을 못 했는데.", "smile")], do: [...over("rite_empty")], to: "lost" },
    real: {
      lines: [
        n("에밀은 단상 끝에 그대로 앉아 있다. 깎던 사과를 떨어뜨린 줄도 모르는 눈치다. 열린 문만 보고 있다."),
        e("…열리네요.", "surprise"), e("이십 년 동안, 안 열리는 문이라고 생각했거든요. 열리는 문이었구나. 저한테만 아니었구나.", "sad"),
        e("이제 연극은 필요 없겠어요. 진짜 문이 열려 있는데 거울을 돌리면, 증인들이 웃을 테니까."),
      ],
      do: [...over("rite_true", 700)], to: "lost",
    },
    shown: { lines: [n("횃불 하나를 뽑아 들고 거울 앞을 지나간다. 문의 빛이 함께 걸어간다. 증인들의 고개도 따라 돌아간다."), ad("재현 가능한 빛이군요. 기적의 요건에 맞지 않습니다.", "calm"), i("아침의 주님은 끈으로 당기는 분이 아니시지."), e("…네. 여기까지네요.")], do: [...over("rite_shown", 600)], to: "lost" },
    crown: {
      lines: [
        n("빛이 터진다. 눈이 돌아오기까지 숨 세 번. 문은 열려 있는 것처럼 보이고, 그 앞에 한 사람이 서 있다. 아는 사람도 잠깐 믿을 만큼 잘 만들었다."),
        n("펜 세 자루가 동시에 움직인다. 왕은 그 소리로 태어난다."),
        n("로완은 끝까지 당신을 보지 않는다. 당신도 끝까지 이름을 부르지 않았다.", { here: "rowan" }),
        v("…이거 막았어야 하는 거 아니야? 우리?", "sad", { with: "vistra" }),
      ],
      do: [{ flag: "crowned" }, { flag: "rite_over" }, { xp: 200 }], to: "won",
    },
    rowanstage: {
      lines: [
        ro("비켜. 내 차례래."), n("로완이 단상을 가로지른다. 용병도, 증인도, 에밀도 비켜선다. 다들 저도 모르게 발이 먼저 움직였다."),
        ro("다들 잘 봐. 두 번은 안 해.", "fight"),
      ],
      opts: [
        { text: "로완을 막지 않는다.", to: "rowanhand" },
        { text: "하고 싶은 말을 하라고 한다.", to: "rowanword" },
      ],
    },
    rowanhand: {
      lines: [
        n("손이 문에 닿는다. 거울도 기름도 없는 빛이 돈다. 물결이 한 바퀴, 망치가 한 번. 온 산이 숨을 들이쉬고, 이번에는, 내쉰다."),
        n("문이 열린다. 이백 년 만에, 소리도 없이."),
        ro("…왜 열렸는지는 나도 몰라. 몰라도 돼. 난 들어가고 싶어서 왔어. 그렇게 적어.", "calm"),
        w("…왕이라 부르지 않겠다. 아직은. 하지만 문은 저 사람 앞에서 열렸다.", "surprise", { with: "westra" }),
        ad("사유란을 비워 두겠습니다. 이십 년 만에 처음입니다.", "surprise"),
        e("진짜가 있었네요. 진짜가 있으면, 저는 필요 없죠.", "smile"),
      ],
      do: [{ flag: "seal_open" }, { flag: "rowan_door" }, ...over("rite_true", 800)], to: "lost",
    },
    rowanword: {
      lines: [
        ro("나 로완이야. 자두나무집… 아니, 수도원에서 살았고, 불을 켤 줄 알고, 왕은 아니야. 맞을지도 모르는데, 안 할 거야.", "fight"),
        ro("나 대신 왕 할 사람 찾는 거면, 저기 왕관 있는 언니한테 스무 닢 더 줘.", "smile", { here: "ella" }),
        p("'왕은 거절하였다.' …이거 첫 문장으로 너무 좋은데요?", "surprise"),
        e("…그렇게도 되는 거였군요. 싫다고 하면.", "sad"),
      ],
      do: [{ flag: "rowan_refused" }, ...over("rite_true", 800)], to: "lost",
    },
    rowanback: {
      lines: [
        n("로완이 고개를 든다."), ro("…왔네. 진짜 늦었어.", "sad"),
        ro("나 팔려 갔잖아. 기억나? 난 기억나.", "fight"),
      ],
      opts: [
        { text: "미안해. 데리러 왔어.", to: "sorry" },
        { text: "네가 정해. 거기 설지, 내려올지.", to: "sorry" },
        { text: "…잘못 불렀어요. 계속하세요.", to: "crown" },
      ],
    },
    sorry: {
      lines: [
        n("긴 침묵. 못의 물이 한 번 숨을 쉰다."), ro("'미안해'는 처음 들어 봐. 아무도 나한테 안 했거든. 데려가면서도, 가두면서도.", "sad"),
        n("로완은 왕의 망토를 벗어 문 앞에 개켜 놓는다. 단추까지 잠가서."),
        ro("나 내려간다. 여기 아무도 왕 아니야. 적어.", "fight"),
        e("…막지 마세요, 렌카.", "calm", { here: "renka" }), n("아무도 막지 않는다."),
      ],
      do: [{ clear: "rowan_given" }, { clear: "rowan_sold_town" }, { flag: "rowan_back" }, { flag: "rowan_saved" }, { off: "rowan" }, { clear: "rowan_gone" }, { flag: "rowan_camp" }, { atone: "rowan" }, { flag: "rowan_refused" }, ...over("rite_true", 800)], to: "lost",
    },
    lost: {
      lines: [
        n("단상의 횃불이 하나씩 꺼진다. 아무도 끄지 않았다. 볼 것이 없어진 불은 저 혼자 작아진다.", { not: "rite_seen" }),
        e("보고할 말을 생각해야 하는데, 이상하게 하나도 안 떠오르네요. 떠올리기 싫은 건지도.", "calm"),
      ],
      do: [{ flag: "rite_seen" }],
      opts: [
        { text: "문 앞에 세워졌던 아이는 이제 가도 돼요.", if: { flag: "emil_truth" }, to: "turned2" },
        { text: "한 손에만 장갑을 낀 까닭이 뭐예요?", if: { not: "emil_truth" }, to: "scar2" },
        { text: "(칼을 뽑는다.) 열넷의 몫이 남았어.", do: [{ turn: true }] },
        { text: "가세요. 다시 만나면 그때는 다를 거예요.", do: [{ leave: true }, { flag: "emil_walks" }] },
        { text: "물러난다." },
      ],
    },
    scar2: { lines: [n("이제 숨길 것도 없다는 듯, 에밀이 장갑을 벗는다. 아이 손 크기의 화상이 있다."), e("여섯 살 때 이 문에 댔어요. 저도 왕 후보였거든요. 떨어졌지만.", "smile"), gu("…그날 온 아이는 둘이었습니다.", "sad", { with: "gureum" })], do: [{ flag: "emil_truth" }, { xp: 150 }], to: "lost" },
    turned2: { lines: [e("가도 된다는 말은, 하는 사람보다 듣는 사람이 연습해야 하는 말이네요."), n("에밀이 남은 사과를 반으로 갈라 하나를 내민다.")], do: [{ flag: "emil_turned" }, { xp: 200 }], to: "free" },
    won: {
      lines: [
        e("축하해요. 우리 다 역사에 나올 거예요. 저는 빼고요.", "smile"),
        e("이제 문만 진짜로 열면 되는데. 그건 급하지 않아요. 왕이 있으면 다들 기다려 주니까."),
      ],
      opts: [
        { text: "증인들이 네버윈터에 닿기 전에 막겠어. (칼을 뽑는다.)", do: [{ turn: true }] },
        { text: "안쪽의 불을 당신들에게 넘기면 얼마를 줄래요?", if: { not: ["star_done", "noble_offer"] }, to: "offer" },
        { text: "축하는 됐어요." },
      ],
    },
    offer: { lines: [e("오백 닢. 그리고 다시는 당신들 이름을 세지 않겠다는 약속."), e("불을 키워 두기만 하면 돼요. 나머지는 사람들이 와서 해요. 사람들은, 늘 와요.", "sad"), re("산이 터져. 또. 그 사람들 위로.", "fight", { with: "reshana" })], do: [{ flag: "noble_offer" }], to: "won" },
  },
};

export const ella: Scene = {
  start: [{ if: { flag: "rite_farce" }, to: "done" }, { if: { flag: "rite_over" }, to: "paid" }, { if: { flag: "ella_turned" }, to: "ready" }, { if: { flag: "ella_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        l("짐은 돌아왔노라. 짐은… 돌아왔느니라? 돌아왔도다?", "calm"), n("왕관을 쓴 여자가 빈 의자에게 말하고 있다. 이쪽을 보더니 왕의 얼굴이 반쯤 무너진다."),
        l("앗. 관객은 아직 들어오시면 안 되는데.", "surprise"),
        k("'돌아왔다.' 짧게. 왕은 어미를 고민하지 않아, 자기.", "smile", { with: "callista" }),
      ],
      do: [{ flag: "ella_met" }, { xp: 25 }], to: "ask",
    },
    ask: {
      lines: [l("작게 말해 주세요. 렌카 언니가 귀가 밝아요.", { here: "renka" }), l("이제 작게 안 말해도 되겠네요. 다들 갔으니까.", "sad", { none: "renka" })],
      opts: [
        { text: "당신은 누구예요?", once: true, to: "who" },
        { text: "이 일이 끝나면 어떻게 되는지 들었어요?", once: true, to: "end" },
        { text: "품삯 장부의 마지막 장을 들려준다.", if: { flag: "payroll", not: "ella_truth" }, to: "truth" },
        { text: "용병들의 품삯이 납이었다고 말해 준다.", if: { flag: "pay_lead", not: "ella_truth" }, to: "truth" },
        { text: "증인도 배우도 살려 두지 않을 거예요.", if: { not: "ella_truth" }, check: { skill: "설득", dc: 13, adv: { with: "callista" }, ok: "truth", no: "doubt", react: { callista: [["좋은 배우는 언제 내려올지를 알지.", "calm"], ["겁먹은 배우는 대본만 붙잡아. 두고 봐.", "sad"]], cora: [["나도 짐짝인 척해 봤어. 끝나면 버리더라.", "sad"], ["안 믿네. 나도 저랬어.", "sad"]] } } },
        { text: "지금 달아나요. 우리가 온 길로.", if: { flag: "ella_truth" }, to: "flee" },
        { text: "무대에서 다른 대사를 해 볼 생각 없어요?", if: { flag: "ella_truth" }, to: "script" },
        { text: "대사를 맞춰 준다.", once: true, to: "lines" },
        { text: "계속 연습하세요." },
      ],
    },
    who: { lines: [l("엘라요. 유랑극단 '세 번째 종'이요. 공주 셋, 마녀 둘, 나무 하나를 해 봤어요. 왕은 처음이에요."), l("스무 닢에 돌아갈 마차까지 준댔어요. 진짜 왕관이고요. 무거워요. 왕들은 목이 굵어야겠어요.", "smile")], to: "ask" },
    end: { lines: [l("박수받고, 돈 받고, 마차 타고, 극단으로. 봄 공연이 있거든요. 나무 역이 비어서."), n("엘라는 손가락을 꼽다가 '마차'에서 멈춘다."), l("…그런데 마차가 하나뿐이네요. 여기 사람이 몇인데.", "blink")], do: [{ flag: "ella_doubt" }], to: "ask" },
    doubt: { lines: [l("에이. 계약서도 썼는데요. 도장도 찍고.", "smile"), n("웃음이 조금 늦게 온다.")], to: "ask" },
    truth: { lines: [n("엘라는 끝까지 듣는다. 그러고 나서 왕관을 벗어 무릎에 올려놓는다."), l("'남은 자들.' 저, 남은 자들 역이었네요.", "sad"), l("나무 역 할 때가 좋았는데. 나무는 아무도 안 치우거든요.", "sad")], do: [{ flag: "ella_truth" }, { xp: 100 }], to: "ask" },
    flee: { lines: [l("지금요? 이 신발로요?", "surprise"), n("엘라가 신발을 벗어 왕관 안에 담고, 왕좌에 올려놓는다. 맨발은 놀랄 만큼 빠르다."), l("극단이 북쪽 오면 꼭 오세요! 나무 옆자리로 드릴게요!", "smile")], do: [{ flag: "ella_gone" }, { off: "ella" }, { xp: 200 }] },
    script: {
      lines: [l("다른 대사요?", "blink"), n("겁먹은 얼굴 밑에서, 다른 얼굴이 천천히 올라온다. 막이 오르기 직전의 얼굴이다."), l("…세 사람이 제 말을 한마디도 안 빼고 적는 거잖아요. 평생에 한 번 있는 관객인데.", "smile")],
      do: [{ flag: "ella_turned" }, { xp: 150 }], to: "ready",
    },
    ready: { lines: [l("막 올려 주세요. 에밀 님한테 시작하자고 하시면 돼요. 저 지금 아니면 못 해요.", "fight"), n("손은 떨리지 않는다. 떨리는 것은 왕관이다.")] },
    lines: { lines: [n("처음에는 당신이 증인을, 엘라가 왕을 맡는다. 두 번째에는 바꿔 맡는다."), l("와. 손님이 하니까 진짜 같아요. 화난 왕이요.", "laugh"), n("세 번째에는 둘 다 웃느라 끝까지 가지 못한다.")], do: [{ flag: "ella_doubt" }, { xp: 25 }], to: "ask" },
    done: { lines: [l("들으셨어요? 박수요. 사제님이 치셨어요. 제 인생 첫 기립 박수예요. 무릎이 저려서 일어나신 거지만.", "laugh"), l("스무 닢은 날아갔는데, 이상하게 하나도 안 아까워요."), k("봄에 갈게. 맨 앞자리로.", "smile", { with: "callista" })], opts: [{ text: "조심히 가세요.", do: [{ leave: true }, { flag: "ella_gone" }] }, { text: "조금 쉬었다 가세요." }] },
    paid: { lines: [l("저, 이제 집에 가도 되는 거죠? 아무도 가라는 말을 안 해 줘서요.", "sad")], opts: [{ text: "가세요. 지금.", do: [{ leave: true }, { flag: "ella_gone" }, { xp: 50 }] }, { text: "아직은 여기가 안전해요." }] },
  },
};

const bribe = (to: string): Opt => ({ text: "본 대로만 적어 주십시오. 여기 예순 닢.", if: { gold: 60, not: "wit_break" }, do: [{ gold: -60 }], to });

export const adela: Scene = {
  start: [{ if: { flag: "rite_over" }, to: "after" }, { if: { flag: "adela_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: { lines: [ad("이름과 직업을 말씀해 주십시오. 아, 죄송합니다. 버릇입니다.", "blink"), n("작은 노움이 눈가리개를 네모반듯하게 접어 무릎에 올려 두고 있다. 그 위에 도장 하나가 놓여 있다."), ad("아델라. 네버윈터 공증인입니다. 눈을 가리고 왔고, 그 사실은 이미 기록해 두었습니다.")], do: [{ flag: "adela_met" }], to: "ask" },
    ask: {
      lines: [ad("질문은 하나씩 부탁드립니다. 번호를 매기고 있어서요.")],
      opts: [
        { text: "무엇을 증언하기로 했습니까?", once: true, to: "job" },
        { text: "문 앞에 거울과 불기름이 놓여 있습니다.", if: { flag: "rite_trick", not: "wit_break" }, to: "trick" },
        { text: "증언이 끝나면 증인도 치워집니다. 장부에 그렇게 적혀 있습니다.", if: { flag: "payroll", not: "wit_break" }, to: "ledger" },
        { text: "법은 속아서 찍은 도장을 어떻게 봅니까?", if: { not: "wit_break" }, check: { skill: "설득", dc: 14, adv: { back: ["noble", "sage"] }, ok: "law", no: "clause", react: { surina: [["규정을 아는 분이십니다. 존경스럽습니다.", "smile"], ["규정이 많을수록 빠져나갈 구멍도 많은 법입니다.", "calm"]], roywyn: [["방금 이긴 거야? 법으로? 멋있다!", "laugh"], ["책이 너무 두꺼운 게 문제야. 언제나.", "blink"]] } } },
        bribe("paid"),
        { text: "그만 가 보겠습니다." },
      ],
    },
    job: { lines: [ad("'왕가의 피가 문을 여는 것을 보았음.' 문구는 미리 받았습니다. 저는 보기 전에는 찍지 않는다고 회신했고, 그래서 이렇게 모셔졌습니다."), ad("모셔졌다는 말에는 자루가 포함됩니다.", "sad")], do: [{ flag: "rite_known" }], to: "ask" },
    trick: { lines: [ad("거울은 몇 장입니까. 둘. 기름 단지는. 하나. 각도는."), n("펜이 빠르게 움직이다가 멈춘다. 아델라가 도장을 집어 주머니에 넣는다. 주머니의 단추까지 채운다."), ad("도장은 이제 여기 없습니다. 누가 물으면, 분실입니다.", "smile")], do: [{ flag: "wit_break" }, { xp: 200 }], to: "ask" },
    ledger: { lines: [n("아델라가 안경을 벗어 닦는다. 아주 오래."), ad("…그 조항은 제 계약서에 없었습니다. 고지 의무 위반입니다."), ad("그렇다면 이 계약은 처음부터 무효입니다. 저는 아무것도 찍지 않습니다. 죽더라도, 무효인 채로 죽겠습니다.", "fight")], do: [{ flag: "wit_break" }, { xp: 200 }], to: "ask" },
    law: { lines: [ad("…찍은 사람의 책임입니다. 눈을 뜨고 있었다면."), n("아델라가 접어 둔 눈가리개를 내려다본다."), ad("눈을 뜨고 보겠습니다. 거울의 뒤쪽까지.", "calm")], do: [{ flag: "wit_break" }, { xp: 200 }], to: "ask" },
    clause: { lines: [ad("판례가 갈립니다. 삼백 쪽 정도로."), ad("직접 보신 것을 가져오시면, 그건 갈리지 않습니다.")], to: "ask" },
    paid: { lines: [ad("뇌물입니까?", "surprise"), n("아델라는 금화를 세고, 영수증을 쓴다. '정직의 대가로 예순 닢을 받음.' 도장까지 찍는다."), ad("이런 계약은 처음입니다.")], do: [{ flag: "wit_break" }, { flag: "wit_bought" }, { xp: 100 }], to: "ask" },
    after: { lines: [ad("기록은 끝났습니다. 삼십 쪽입니다. 부록에 귀하의 이름을 어떻게 적을까요.", { not: "crowned" }), ad("찍었습니다. 보았으니까요. …본 것이 맞는지는 묻지 말아 주십시오.", "sad", { flag: "crowned" })], opts: [{ text: "'지나가던 사람'이라고요.", do: [{ flag: "adela_note" }] }, { text: "적지 않으셔도 됩니다." }] },
  },
};

export const ino: Scene = {
  start: [{ if: { flag: "rite_over" }, to: "after" }, { if: { flag: "ino_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: { lines: [i("아, 젊은이. 혹시 지금 아침인가?"), n("늙은 사제가 동쪽이라고 믿는 쪽을 향해 앉아 있다. 그쪽은 서쪽이다."), i("라샌더를 모신 지 오십 년인데, 해를 못 본 게 이틀째라네. 기도를 어느 쪽으로 해야 할지.", "sad")], do: [{ flag: "ino_met" }], to: "ask" },
    ask: {
      lines: [i("앉게. 바닥이 차니 내 담요 끝에라도.")],
      opts: [
        { text: "동쪽은 저쪽입니다.", once: true, to: "east" },
        { text: "왜 이런 일을 맡으셨습니까?", once: true, to: "why" },
        { text: "여기는 죽은 이들이 쉬지 못하는 곳입니다.", if: { not: "wit_break" }, once: true, to: "dead" },
        { text: "문에 적힌 말은 피 이야기가 아니었습니다.", if: { flag: "door_text", not: "wit_break" }, to: "text" },
        { text: "가짜 기적에 축복을 내리시겠습니까?", if: { not: "wit_break" }, check: { skill: "종교", dc: 13, adv: { cls: ["cleric", "paladin"] }, ok: "refuse", no: "tired", react: { vistra: [["우리 여신님이랑 라샌더님이랑 친해. 아마.", "smile"], ["할아버지, 나도 맨날 헷갈려.", "sad"]], westra: [["옳은 질문이었다.", "calm"], ["지친 사람에게 옳은 말은 무겁다.", "sad"]] } } },
        { text: "편히 계십시오." },
      ],
    },
    east: { lines: [i("저런. 이틀 동안 서쪽에 대고 빌었구먼.", "laugh"), n("노인이 힘겹게 돌아앉는다. 무릎에서 소리가 난다. 그러고 눈을 감는데, 얼굴에 정말로 볕이 든 것 같다."), i("고맙네. 이제 좀 따뜻하군.", "smile")], do: [{ heal: true }, { xp: 50 }], to: "ask" },
    why: { lines: [i("신전 지붕이 새네. 고아가 열하나 있고. 여기 한 번 다녀오면 지붕을 고쳐 준다더군."), i("거짓말일지도 모른다고 생각은 했네. 생각만 했지. 비가 많이 온 해였거든.", "sad")], to: "ask" },
    dead: { lines: [i("들었네. 파도가 치면 저 아래에서 싸우는 소리가 나더군. 사람의 싸움인 줄 알았는데, 끝나고 우는 사람이 없었어."), i("내 기도는 거기까지 안 닿아. 누가 이름을 불러 줘야 하네. 이름만 불러도 돌아눕는 이들이 있거든.")], do: [{ flag: "dead_names" }, { xp: 50 }], to: "ask" },
    text: { lines: [i("'왜 왔느냐고 물을 것'이라."), n("노인이 그 말을 기도문처럼 두 번 되뇐다."), i("그거 우리 신전 문 위에도 있어야 할 말인데. …나는 지붕 때문에 왔네. 그러니 문이 내 앞에서 열려선 안 되지.", "sad"), i("축복은 하지 않겠네. 지붕은, 천으로라도 막지.", "smile")], do: [{ flag: "wit_break" }, { xp: 200 }], to: "ask" },
    refuse: { lines: [i("…자네, 아픈 데를 잘 아는구먼.", "sad"), i("못 하네. 오십 년을 아침마다 진짜를 봤는데, 끈으로 당기는 걸 보고 두 손을 들 순 없지.")], do: [{ flag: "wit_break" }, { xp: 200 }], to: "ask" },
    tired: { lines: [i("젊은이. 나는 진짜 기적도 못 알아본 적이 많다네. 가짜라고 다를까."), n("화가 난 게 아니라 지친 목소리다. 누가 물었어도 같은 대답이었을 것이다.")], to: "ask" },
    after: { lines: [i("이제 해를 보러 가도 되겠지?", "smile", { not: "crowned" }), i("축복을 했네. 내 입으로. 해가 뜨면 뭐라고 하지, 그분께.", "sad", { flag: "crowned" }), n("노인이 손을 잡아 온다. 마른 나뭇잎 같은 손이다.")] },
  },
};

export const perr: Scene = {
  start: [{ if: { flag: "crowned" }, to: "sorry" }, { if: { flag: "rite_over" }, to: "after" }, { if: { flag: "perr_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: { lines: [p("움직이지 마세요! …아, 네, 됐어요. 다 그렸어요.", "smile"), n("하플링 하나가 공책에 당신을 그려 놓았다. 코가 조금 크다."), p("페르예요. 연대기를 써요. 여기서 뭐든 보면 다 적어요. 자루 안에서도 적었어요. 글씨는 좀 엉켰지만.")], do: [{ flag: "perr_met" }], to: "ask" },
    ask: {
      lines: [p("당신은 누구 편이에요? 등장인물 칸에 적어야 해서요.")],
      opts: [
        { text: "지금까지 무엇을 적으셨어요?", once: true, to: "notes" },
        { text: "왕이 돌아왔다고 적기로 하셨어요?", once: true, to: "king" },
        { text: "상단이 습격당한 이야기부터 들려준다.", if: { not: "perr_told" }, to: "tell" },
        { text: "문 뒤에 사람이 있어요. 이백 년째.", if: { flag: "brina_met", not: "wit_break" }, to: "brina" },
        { text: "사과를 깎는 남자의 손바닥 이야기를 한다.", if: { flag: "emil_truth", not: "wit_break" }, to: "emil" },
        { text: "거울 뒤쪽에 뭐가 있는지 직접 보세요.", if: { flag: "rite_trick", not: "wit_break" }, to: "mirror" },
        { text: "계속 적으세요." },
      ],
    },
    notes: { lines: [p("첫날: 어둠. 자루 냄새, 양파. 둘째 날: 파도 소리 두 번씩, 하루에 스무 번 넘게. 셋째 날: 요리사가 노래를 못함."), p("그리고 물이 빠지면 땅이 드러나요. 못 서쪽에 누운 사람들이랑, 동쪽에 누운 사람들이랑. 싸우다 만 것 같은 모양으로요."), n("공책 귀퉁이에 파도가 치는 때가 작은 점으로 찍혀 있다. 점의 간격은 고르다.")], do: [{ flag: "tide_known" }, { xp: 50 }], to: "ask" },
    king: { lines: [p("네. 첫 문장도 받았어요. '그날, 산이 왕을 알아보았다.' 멋있죠. 멋있는데, 제가 본 게 아니잖아요.", "sad"), p("본 게 아닌 걸 적으면 그건 소설이에요. 소설은 돈을 더 받아야 해요.")], do: [{ flag: "rite_known" }], to: "ask" },
    tell: { lines: [n("마차 셋과 사람 열넷부터 시작한다. 페르는 한 번도 끼어들지 않는다. 펜이 따라오지 못할 때만 손을 든다."), p("잠깐만요. 그 사람들 이름이 뭐예요. 열넷 다.", "calm"), n("아는 만큼 불러 준다. 페르는 모르는 이름도 자리를 비워 둔다. 줄을 그어서, 누가 있었다는 것만은 보이게.")], do: [{ flag: "perr_told" }, { xp: 100 }], to: "ask" },
    brina: { lines: [p("…사람이요? 저 안에요? 지금도요?", "surprise"), n("페르가 '왕'이라고 적힌 쪽을 찢어 입에 넣는다. 씹다가 잉크 맛에 얼굴을 찡그린다."), p("그쪽이 훨씬 좋은 이야기잖아요! 왕은 됐어요. 저 그거 쓸래요.", "laugh")], do: [{ flag: "wit_break" }, { flag: "perr_brina" }, { xp: 200 }], to: "ask" },
    emil: { lines: [p("여섯 살이요."), n("펜이 멈춘 자리에 잉크가 번진다. 닦을 생각도 하지 않는다."), p("왕 이야기는 안 쓸래요. 그 사람도 안 썼으면 좋겠다고 하면, 그것도 안 쓰고.", "sad")], do: [{ flag: "wit_break" }, { xp: 200 }], to: "ask" },
    mirror: { lines: [n("페르는 이미 일어나 있다. 잠시 뒤 숨을 몰아쉬며 돌아온다. 이마에 그을음이 묻었다."), p("봤어요! 끈도 봤어요! 당겨 봤어요! …조금만요!", "laugh"), p("이건 적어야 돼요. 왕보다 끈이 더 재밌어요.")], do: [{ flag: "wit_break" }, { xp: 200 }], to: "ask" },
    after: { lines: [p("제목 정했어요. '파도가 두 번 울리는 곳에서'. 어때요?", "smile"), p("당신 코는 작게 고쳐 그렸어요.", "wink"), vo("나도 나와? 크게 그려 줘. 크게.", "smile", { with: "vola" })], do: [{ flag: "perr_book" }] },
    sorry: { lines: [p("적었어요. '그날, 산이 왕을 알아보았다.'", "sad"), n("손가락이 다음 쪽을 넘기려다 만다. 다음 쪽은 비어 있다."), p("저 이제 뭘 봐도 못 믿을 것 같아요. 제 글도요.")] },
  },
};
