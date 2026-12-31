// 앞 지역에서 맺은 사이가 파도 메아리 동굴로 찾아온다 (docs/act1/mine.md "먼저 맺은 사이가 온다").
// 누가 언제 오는지는 src/sim/mine.ts의 CALLS가 정하고, 한 번에 한 사람만 온다. 불을 정하기 전이면 바라는 것을 말하고, 정한 뒤면 그것을 두고 말한다.
// 저마다의 장면(tor-camp.ts, castle.ts …)이 동굴에서는 이 마디로 들어온다.

import { n, voice } from "./say";
import type { Beat, Effect, Opt } from "./types";

const ka = voice("karga"), ur = voice("urg"), gr = voice("grun"), id = voice("idris"), fe = voice("felik"), ir = voice("irsas");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), k = voice("callista"), ro = voice("rowan"), rw = voice("roywyn"), w = voice("westra"), t = voice("tallis"), re = voice("reshana"), vo = voice("vola"), a = voice("naivara");

const bye = (who: string, ...more: Effect[]): Effect[] => [{ flag: `met_${who}` }, ...more, { leave: true }];
const later: Opt = { text: "조금 있다 이야기해요." };

export const CALL = {
  karga: {
    mine: {
      lines: [
        n("물가의 어둠에 도끼를 짚은 오크가 서 있다. 혼자다. 바닥의 물이 드나드는 것을 오래 보고 있었던 모양이다."),
        ka("소리가 황야까지 들렸다. 두 번. 늙은이들이 그 소리를 듣고 울더군. 할아버지들이 여기서 안 돌아왔거든."),
        vo("카르가. 왔네.", "surprise", { with: "vola" }), ka("왔다. 네가 가는 데는 늘 시끄러우니 찾기 쉽다.", "smile", { with: "vola" }),
      ],
      opts: [
        { text: "홀에 누운 오크들을 보셨어요?", if: { not: "dead_rest" }, once: true, to: "mineDead" },
        { text: "종이 울렸어요. 다들 돌아갔어요.", if: { flag: "dead_rest" }, once: true, to: "mineRest" },
        { text: "무엇을 바라고 왔어요?", if: { not: "star_done" }, once: true, to: "mineWant" },
        { text: "불은 재웠어요.", if: { flag: "star_slept" }, to: "mineSlept" },
        { text: "불은 이제 주인이 있어요.", if: { flag: "star_done", not: ["star_slept", "star_kept"] }, to: "mineUsed" },
        { text: "문은 닫아 두었어요.", if: { flag: "star_kept" }, to: "mineKept" },
        { text: "와 줘서 고마워요. 이제 돌아가세요.", do: bye("karga") },
        later,
      ],
    },
    mineDead: { lines: [ka("보았다. 도끼 드는 법이 우리 부족 것이다. 삼백 번을 싸우고도 이름이 안 남았어.", "sad"), ka("끝내 줘라. 이기게 하든, 눕게 하든. 저건 싸움이 아니라 병이다.")], do: [{ flag: "karga_dead_word" }, { xp: 50 }], to: "mine" },
    mineRest: { lines: [n("카르가는 못 동쪽에 누운 뼈들을 하나하나 둘러보고 온 참이다. 도끼마다 풀잎이 하나씩 놓여 있다. 황야의 풀이다."), ka("빚이 생겼군. 죽은 자의 빚은 비싸다.", "calm"), ka("황야에서 네 이름은 길세를 안 낸다. 내 다음 대장도 그렇게 알 거다.")], do: [{ flag: "karga_debt" }, { xp: 200 }], to: "mine" },
    mineWant: { lines: [ka("아무도 저걸 못 쓰는 것. 새 칼 천 자루가 나오면, 그 칼이 제일 먼저 어디로 오겠나."), n("그가 황야 쪽을 턱으로 가리킨다. 산이 가로막고 있지만 방향은 틀리지 않다.")], do: [{ flag: "karga_ask" }, { xp: 50 }], to: "mine" },
    mineSlept: { lines: [ka("그래서 조용하군. 두 번째 소리를 기다리다가 바보가 된 줄 알았다.", "smile"), ka("잘했다. 이 말은 일 년에 한 번만 한다.")], do: bye("karga", { xp: 200 }) },
    mineKept: { lines: [ka("닫힌 문은 언젠가 열린다. 우리 할아버지들도 그렇게 들었지."), ka("그래도 오늘 닫혔으면, 오늘은 됐다.", "calm")], do: bye("karga", { xp: 100 }) },
    mineUsed: { lines: [n("그가 도끼를 어깨에 멘다. 화가 나서가 아니라, 짐을 꾸리는 손놀림이다."), ka("그럼 우리는 더 동쪽으로 간다. 네 이름은 기억하겠다. 좋은 쪽으로도, 다른 쪽으로도.", "sad")], do: bye("karga", { flag: "karga_moves" }) },
  },
  urg: {
    mine: {
      lines: [
        n("홀 한가운데의 돌 위에 고블린의 왕이 서 있다. 돌 위에 서야 당신과 눈높이가 비슷해진다."),
        ur("여기가 왕 만드는 데냐! 우르그는 벌써 왕이다! 만들 필요 없다! 구경만 한다!", "shout"),
        ro("…진짜로 왔어. 저 관, 아직도 쓰고 있어.", "blink", { with: "rowan" }),
      ],
      opts: [
        { text: "저 문 앞에서 가짜 왕을 세우려고 했어요.", once: true, to: "mineFake" },
        { text: "불을 보고 싶어요?", if: { not: "star_done" }, once: true, to: "mineFire" },
        { text: "불은 이미 정했어요.", if: { flag: "star_done" }, once: true, to: "mineDone" },
        { text: "왕께서 직접 오시다니 영광이네요. 살펴 가세요.", do: bye("urg", { xp: 100 }) },
        later,
      ],
    },
    mineFake: { lines: [ur("왕이 둘이면 하나는 가짜다. 우르그가 여기 있다. 그럼 저쪽이 가짜다. 쉽다!", "laugh"), w("…틀린 데를 못 찾겠다. 분하군.", "blink", { with: "westra" }), k("노래로 만들게. '왕은 셈이 빨랐네'.", "laugh", { with: "callista" })], do: [{ flag: "urg_logic" }, { xp: 100 }], to: "mine" },
    mineFire: { lines: [ur("불? 파란 불? 고기가 익냐?", "blink"), n("익지 않는다고 하자, 왕은 눈에 띄게 흥미를 잃는다."), ur("그럼 뭐 하러 지키냐. 바보들.")], do: [{ xp: 50 }], to: "mine" },
    mineDone: { lines: [ur("정했으면 됐다. 왕은 정한 걸 또 안 묻는다. 그게 왕이다.", "calm"), n("그가 쇠테를 고쳐 쓴다. 누가 만들어 준 것이 아니라 제 손으로 휜 쇠테다."), ur("너도 정했으니 조금 왕이다. 조금만!", "smile")], do: [{ xp: 100 }], to: "mine" },
  },
  grun: {
    mine: {
      lines: [
        n("곡괭이를 멘 드워프가 어귀 쪽에서 벽을 쓰다듬으며 걸어온다. 뒤로 등불 다섯이 따라오다가 멈춘다."),
        gr("네 발자국 따라왔다. 여기냐. 여기가 거기냐.", "surprise"), n("드워프가 벽의 끌 자국에 손가락을 대 본다. 꼭 맞는다."), gr("…증조할머니가 새긴 거다. 우리 집안만 끝을 이렇게 꺾는다."),
      ],
      opts: [
        { text: "이 광산을 어떻게 하고 싶어요?", if: { not: "star_done" }, once: true, to: "mineWant" },
        { text: "막사에 광부들의 교대표가 있어요.", once: true, to: "mineNames" },
        { text: "불은 광부들에게 맡겼어요.", if: { flag: "star_town" }, to: "mineTown" },
        { text: "불은 재웠어요. 이제 여긴 그냥 광산이에요.", if: { flag: "star_slept" }, to: "mineSlept" },
        { text: "문은 닫혔어요. 바깥 갱도는 쓸 수 있을 거예요.", if: { flag: "star_kept" }, to: "mineSlept" },
        { text: "불은 다른 주인에게 갔어요.", if: { flag: "star_done", not: ["star_town", "star_slept", "star_kept"] }, to: "mineLost" },
        { text: "마을로 돌아가 계세요. 아직 위험해요.", do: bye("grun") },
        later,
      ],
    },
    mineWant: { lines: [gr("판다. 은이든 납이든. 애들 밥 먹이고. 마법은 모른다. 모르는 건 안 판다.", "calm"), gr("그래도 누가 쓴다고 하면, 저기 귀족 놈보다는 우리가 낫지 않나. 우리는 적어도 여기 산다.")], do: [{ flag: "grun_ask" }, { xp: 50 }], to: "mine" },
    mineNames: { lines: [n("그룬이 모자를 벗고 다녀온다. 오래 걸린다. 돌아왔을 때 수염이 젖어 있다."), gr("그레타. 오른쪽 줄에 있더라. 우리 증조할머니 이름이다. 집에서는 도망간 줄 알았다. 이백 년을, 도망간 사람이라고 했다.", "sad"), gr("고맙다. 이건 빚이다. 못 갚는 빚.")], do: [{ flag: "grun_greta" }, { flag: "dead_names" }, { xp: 200 }], to: "mine" },
    mineTown: { lines: [gr("…우리한테?", "surprise"), n("뒤의 등불 다섯이 술렁인다. 누군가 웃고, 누군가 운다."), gr("하루에 여덟 시간. 그 이상은 안 땐다. 산이 울면 쉰다. 그렇게 하면 되나."), s("보초부터 세우십시오. 서는 법은 제가 가르치겠습니다.", "calm", { with: "surina" })], do: bye("grun", { flag: "grun_mine" }, { xp: 200 }) },
    mineSlept: { lines: [gr("그냥 광산. 그거면 된다.", "smile"), gr("은맥이 저쪽 벽에 보인다. 이백 년 전 사람들은 마법 보느라 은을 안 봤군.", "laugh")], do: bye("grun", { flag: "grun_mine" }, { xp: 200 }) },
    mineLost: { lines: [gr("그러냐."), n("그룬이 벽의 끌 자국을 한 번 더 만진다."), gr("그럼 또 묶였군. 천막은 아직 안 걷었다. 다행이지.", "sad")], do: bye("grun") },
  },
  idris: {
    mine: {
      lines: [
        n("붉은 머리의 티플링이 용병들이 두고 간 의자에 앉아 장화의 진흙을 떼고 있다."),
        id("신발 버린다고 안 온다던 애가 여기 있다며. 그래서 와 봤지. 얼굴은 한 번 봐야겠더라고.", "smile"),
        id("그 애가 나를 '남은 자들'에 넣었다는 얘기를 들었거든."), c("너 화났구나. 웃는데 화났어.", "blink", { with: "cora" }),
      ],
      opts: [
        { text: "에밀도 시키는 대로 했을 뿐이에요.", if: { flag: "emil_truth" }, once: true, to: "mineEmil" },
        { text: "용병들도 같은 장부에 적혀 있었어요.", once: true, to: "mineBook" },
        { text: "이제 뭘 할 생각이에요?", once: true, to: "mineNext" },
        { text: "품삯은 납이었어요. 진짜는 여기 있어요. (서른 닢)", if: { gold: 30, not: "idris_paid" }, do: [{ gold: -30 }, { flag: "idris_paid" }], to: "minePaid" },
        { text: "마을에서 봐요.", do: bye("idris") },
        later,
      ],
    },
    mineEmil: { lines: [id("다들 시킨 대로 했을 뿐이지. 나도 그랬고."), n("이드리스는 장화를 신고, 끈을 묶고, 풀고, 다시 묶는다."), id("한 대만 때리면 안 될까. 한 대만. 세게.", "calm"), t("때리면 손이 아파요. 저도 해 봤어요.", "blink", { with: "tallis" })], do: [{ flag: "idris_emil" }, { xp: 50 }], to: "mine" },
    mineBook: { lines: [id("글씨 봤어? 나는 봤어. '치를 사람도, 받을 사람도 없을 것이므로.' 문장은 좋더라. 그게 더 열 받아.", "sad")], to: "mine" },
    mineNext: { lines: [id("망토는 태웠어. 빨간색은 머리로 충분하잖아."), id("길에 호위가 필요한 짐이 많다며. 도둑질하던 사람이 도둑을 제일 잘 막아. 그걸로 먹고살아 보려고.", "smile")], do: [{ flag: "idris_guard" }, { xp: 100 }], to: "mine" },
    minePaid: { lines: [n("이드리스가 금화를 하나씩 깨물어 본다. 서른 닢을 다."), id("진짜네. 이런 거 하지 마. 버릇돼.", "shy"), id("…다음에 길에서 만나면, 너희 짐은 공짜로 지켜 줄게. 한 번만.")], do: [{ flag: "idris_guard" }, { xp: 150 }], to: "mine" },
  },
  felik: {
    mine: {
      lines: [
        n("안경에 금이 간 청년이 바닥의 레일을 세며 걸어온다. 칠백을 넘기고서야 이쪽을 본다."),
        fe("칠백십이. 아, 안녕하세요. 소문에 금화가 여기서 나온다고 해서요. 제가 나르던 금화요."),
        fe("장부를 맞추러 왔어요. 이천 닢이 나갔는데 받은 사람이 아무도 없어요. 칸이 비면 잠이 안 와요.", "sad"),
      ],
      opts: [
        { text: "함마다 윗줄만 금이었어요. 열둘의 몫도.", if: { flag: "pay_lead" }, once: true, to: "mineSum" },
        { text: "이 일을 시킨 집의 장부를 본 적 있어요?", once: true, to: "mineHouse" },
        { text: "불은 정해졌어요. 받아 적으세요.", if: { flag: "star_done" }, once: true, to: "mineWrite" },
        { text: "위험하니까 어귀에서 기다려요.", do: bye("felik") },
        later,
      ],
    },
    mineSum: { lines: [fe("그러면… 오크 쪽이 이백, 여기가 육십. 이천에서 이백육십을 빼면."), n("손가락이 허공에서 주판을 튕긴다."), fe("천칠백사십이 처음부터 없었어요. 있다고 적힌 적만 있어요. 이거, 그 집은 돈이 없는 거예요. 왕이 급한 이유가 그거예요.", "surprise"), rw("숫자로 사람 속을 봤어! 나도 저거 하고 싶어!", "laugh", { with: "roywyn" })], do: [{ flag: "noble_broke" }, { flag: "noble_hint" }, { xp: 250 }], to: "mine" },
    mineHouse: { lines: [fe("겉표지만요. 붉은 봉랍에, 가장자리를 금으로 칠했어요. 안쪽은 못 보게 했어요. 겉이 그렇게 비싼 장부는 대개 안이 비었어요.", "sad")], do: [{ xp: 50 }], to: "mine" },
    mineWrite: { lines: [n("펠릭은 들리는 대로 적는다. 한 번도 되묻지 않는다."), fe("칸이 다 찼어요.", "smile"), fe("처음이에요. 끝까지 맞는 장부는.")], do: bye("felik", { flag: "felik_book" }, { xp: 150 }) },
  },
  irsas: {
    mine: {
      lines: [
        ir("'나는 산을 쓰지 않아. 군대도 쓰지 않아. 믿음을 쓰지.'"),
        n("점잖은 남자의 목소리다. 이 홀의 메아리에 아주 잘 어울린다. 못가에 이끼 빛 비늘이 똬리를 틀고 있다."),
        ir("그 목소리, 여기서 하면 더 멋있을 것 같아서. 메아리가 공짜로 두 번 따라 하네.", "smile"),
        re("…숲에 있어. 여긴 네 데가 아니야.", "fight", { with: "reshana" }),
      ],
      opts: [
        { text: "빚을 받으러 왔어요?", if: { flag: "irsas_owes" }, once: true, to: "mineDebt" },
        { text: "그 목소리의 주인을 본 적 있어요?", once: true, to: "mineVoice" },
        { text: "이 산의 불이 탐나요?", if: { not: "star_done" }, once: true, to: "mineFire" },
        { text: "메아리나 즐기다 가세요.", do: bye("irsas") },
        later,
      ],
    },
    mineDebt: { lines: [ir("응. 비싼 걸로. 여기서 제일 귀한 소리를 하나 줘.", "smile"), n("용이 귀를 세운다. 선물을 기다리는 아이 같다.")], opts: [{ text: "산의 두 번째 파도 소리를 가지라고 한다.", to: "mineWave" }, { text: "브리나가 두드리던 박자를 들려준다.", if: { flag: "knock_known" }, to: "mineKnock" }, { text: "아직 줄 게 없어요.", to: "mine" }] },
    mineWave: { lines: [ir("두 번째? 두 번째만?", "blink"), n("이르사스는 파도가 올 때까지 기다린다. 그러고는 두 번째 울림만 정확히 따라 한다. 산이 헷갈려서 잠깐 조용해진다."), ir("아. 이거 좋다. 이걸로 됐어. 이제 산이 나한테 대답할 거야.", "laugh")], do: [{ clear: "irsas_owes" }, { flag: "irsas_paid" }, { xp: 200 }], to: "mine" },
    mineKnock: { lines: [n("톡톡톡. 톡. 톡톡톡. 발톱 끝으로 조심스럽게 따라 한다."), ir("'나 여기 있다.' …혼자 있는 소리네. 이런 건 처음 모아 봐.", "sad"), ir("답도 가르쳐 줘. 나중에 누가 두드리면 해 주게.")], do: [{ clear: "irsas_owes" }, { flag: "irsas_paid" }, { flag: "irsas_liked" }, { xp: 300 }], to: "mine" },
    mineVoice: { lines: [ir("숲에 한 번 왔어. 가마를 타고. 가마에서 안 내렸어. 신발은 못 봤는데, 손은 봤지. 반지 자국이 있는데 반지가 없더라."), ir("판 거야. 반지를. 그런데 왕을 산대. 이상한 살림이지?", "smile")], do: [{ flag: "noble_hint" }, { flag: "noble_ring" }, { xp: 150 }], to: "mine" },
    mineFire: { lines: [ir("탐나지. 그런데 저건 뜨겁지도 않고 말도 안 해. 말 안 하는 걸 어디다 써.", "blink"), ir("그래도 산이 터지면 내 숲이 또 회색이 되잖아. 회색은 안 어울려, 내 비늘에."), a("웬일로 옳은 말을 한다.", "calm", { with: "naivara" }), v("나 저 용 조금 좋아질 것 같아. 큰일이다.", "blink", { with: "vistra" })], do: [{ xp: 50 }], to: "mine" },
  },
} satisfies Record<string, Record<string, Beat>>;
