// 파도 메아리 동굴의 내레이션과, 불을 정한 뒤에 다른 지역에서 들리는 말 (docs/act1/mine.md).
// tells.ts의 TELLS에 함께 실린다. 자리는 src/maps/mine-folk.ts와 이웃한 맵의 *-folk.ts에 있다.

import type { Tell } from "./tells";

export const MINE_TELLS: Record<string, Tell> = {
  // ---- 드나드는 길
  minegate: {
    lines: [
      { text: "산이 숨을 쉰다. 어귀에서부터 바람이 들어갔다가, 한참 뒤에 젖은 채로 나온다. 레일은 녹이 슬었는데 그 위의 바큇자국은 새것이다." },
      { text: "이 앞은 지금까지와 다르다. 벽에 등을 대고 걷는 편이 좋겠다. 아니면, 더 강해진 뒤에 오거나.", if: { under: 7 } },
      { text: "거래소의 지도에 적힌 말이 떠오른다. '파도가 두 번 울리면 문 앞이다.'", if: { flag: "mine_map" } },
    ],
  },
  minelogs: { if: { not: "logs_open" }, look: "막힌 어귀 살피기", lines: [{ text: "바깥에서 통나무 열둘을 사슬로 엮어 막아 두었다. 그런데 사슬의 못은 안쪽에 있다." }, { text: "못을 뽑자 통나무들이 비탈 아래로 굴러 내려간다. 판달린의 지붕들이 보인다." }], do: [{ flag: "logs_open" }, { flag: "mine_word" }, { xp: 50 }] },
  minewest: {
    if: { not: "door_buried" },
    lines: [{ text: "안쪽에서 보니 문의 빗장은 바람보다 가볍다. 처음부터 나오는 사람은 막지 않는 문이었다. 틈으로 저택 밑의 서늘한 냄새가 새어 든다." }],
    do: [{ flag: "olddoor_open" }, { flag: "door_lit" }],
  },
  minewestx: { if: { flag: "door_buried" }, lines: [{ text: "옛 문의 안쪽이다. 문틈마다 흙이 비집고 들어와 있다. 저쪽에서 당신이 무너뜨린 흙이다. 이 길로는 아무도 드나들지 못한다." }] },
  minebog: { lines: [{ text: "천장에서 늪이 샌다. 머리 위 어딘가에 황야가 있고, 갈대 뿌리가 바위틈으로 내려와 있다. 붙잡고 오르면 못 오를 것도 없다." }], do: [{ flag: "boghole" }] },
  minewood: { if: { flag: "bell_tolled" }, lines: [{ text: "뿌리가 재를 헤치고 내려와 길을 텄다. 풀 냄새가 난다. 숲이 살아나 맨 먼저 한 일이 길을 내는 일이었나 보다." }], do: [{ flag: "wood_path" }] },
  minewoodroot: { if: { flag: "village_rooted" }, lines: [{ text: "굵은 뿌리가 막힌 굴을 억지로 벌려 놓았다. 숲은 부탁하지 않는다. 그래도 사람 하나 지나갈 틈은 있다." }], do: [{ flag: "wood_path" }] },
  minewoodshut: { if: { not: ["bell_tolled", "village_rooted"] }, lines: [{ text: "길은 위로 이어지다가 재에 막혔다. 손으로 파면 파는 만큼 흘러내린다. 위의 숲이 저 모양인 동안에는 열리지 않을 것이다." }] },

  // ---- 귀족의 야영지
  noblecamp: {
    if: { not: ["mercs_gone", "rite_left"] },
    lines: [
      { text: "불빛, 마른 장작 냄새, 양파 볶는 소리. 산속에 이만큼 살림을 차렸으면 하루 이틀 묵을 생각은 아니었다." },
      { text: "골짜기에서 본 것과 같은 새 금화가 불가에서 이 손 저 손으로 오간다.", if: { flag: "payroll" } },
    ],
    check: { skill: "조사", dc: 14 },
    found: [{ text: "열두 사람인데 물통은 여섯이다. 돌아가는 길까지 버틸 물은 없다. 짐을 싼 사람은 알고 있었을 것이다." }],
    win: [{ flag: "gear_known" }, { xp: 75 }],
  },
  noblecampoff: { if: { flag: ["mercs_gone"] }, lines: [{ text: "불은 꺼졌고 솥은 엎어져 있다. 자리마다 납덩이가 하나씩 놓여 있다. 놓고 간 것이 아니라, 던지고 간 것이다." }] },
  noblewagon: { look: "짐마차의 함 살피기", scene: "noblewagon" },
  campswitch: { look: "갈림목의 손잡이", scene: "campswitch" },
  forkswitch: { look: "갈림목의 손잡이", scene: "forkswitch" },
  witnesstent: { if: { not: "rite_left" }, lines: [{ text: "천막 앞에 눈가리개 세 개가 가지런히 널려 있다. 빨아서 말리는 중이다. 돌아갈 때 또 쓸 모양이다." }] },
  witnesschest: { look: "증인들의 짐 살피기", lines: [{ text: "도장 하나, 양초 넷, 빈 책 한 권. 책의 첫 장에 제목만 적혀 있다. '왕이 돌아온 날.' 날짜는 비워 두었다." }], do: [{ flag: "rite_known" }, { xp: 50 }] },
  minefork: { lines: [{ text: "레일이 여기서 갈라진다. 하나는 북쪽의 방들로, 하나는 물소리가 나는 쪽으로. 광차는 싣는 것을 가리지 않는다. 광석이든, 기름통이든, 사람이든." }] },

  // ---- 메아리 홀
  echohall: {
    lines: [
      { text: "발소리가 하나 났는데 둘이 돌아온다. 홀이다. 천장은 어둠에 잠겼고, 한가운데에 못이 있다. 바다는 나흘 길인데, 못에는 물때가 있다." },
      { text: "횃불이 한꺼번에 못 쪽으로 눕는다. 그리고 바닥의 물이 빠져나간다. 무언가가 숨을 들이쉬고 있다." },
    ],
    do: [{ flag: "tide_known" }, { xp: 75 }],
  },
  echowest: { lines: [{ text: "돌바닥에 물금이 있다. 무릎 높이다. 이 금 밑에 서 있는 동안에는 물소리를 듣고 있는 편이 좋다." }], do: [{ flag: "tide_known" }] },
  echoeast: { lines: [{ text: "도끼 자국이 벽에도 바닥에도 있다. 오래된 것 위에 덜 오래된 것이, 그 위에 어제 것 같은 것이 겹쳐 있다. 같은 자리를 수백 번 내리친 자국이다." }], do: [{ flag: "tide_known" }] },
  echobones: { look: "누운 뼈 살피기", lines: [{ text: "드워프의 뼈가 곡괭이를 쥐고 누워 있다. 뼈끝에 물이 마른 자국이 고리처럼 여러 겹이다. 밀려 왔다가, 쓸려 갔다가, 제자리로 돌아오기를 거듭했다." }, { text: "손가락이 곡괭이 자루에서 조금 움직인 것 같다. 물 때문일 것이다. 그럴 것이다.", if: { not: "dead_rest" } }], do: [{ xp: 50 }] },
  echoboat: { look: "뒤집힌 배 살피기", lines: [{ text: "산속의 못에 배라니. 바닥에 드워프 글자로 '두 번째 파도에 타지 말 것'이라고 새겨져 있다. 첫 번째는 괜찮다는 뜻일까." }], do: [{ flag: "tide_known" }, { xp: 50 }] },
  ritedais: {
    lines: [
      { text: "소리가 두 번 울린다. 문 앞이다." },
      { text: "사람 키의 두 배가 넘는 문 앞에 붉은 천을 깐 단이 섰다. 왕좌가 하나, 의자가 셋.", if: { not: "rite_left" } }, { text: "의자는 왕좌를 보고, 왕좌는 문을 등지고 있다. 문이 아니라 의자를 위해 차린 자리다.", if: { not: "rite_left" } },
      { text: "꽃잎과 촛농이 단 위에 말라붙어 있다. 할 일을 마친 무대다. 문은 여전히 닫혀 있다.", if: { flag: "rite_left", not: "seal_open" } },
    ],
  },
  ritemirror: { look: "검은 천을 들추기", scene: "ritemirror" },
  ritethrone: { look: "왕좌 살피기", lines: [{ text: "왕좌는 나무에 금칠을 한 것이다. 뒤쪽은 칠하지 않았다. 앉는 사람만 알 수 있는 곳에 못이 하나 튀어나와 있다. 오래 앉을 자리가 아니다." }], do: [{ xp: 50 }] },
  sealfront: { look: "봉인의 문 살피기", scene: "sealfront" },
  ritetable: {
    look: "상 위의 종이 살피기",
    lines: [{ text: "순서를 적은 종이다. '하나, 증인의 눈가리개를 푼다. 둘, 손을 댄다. 셋, 파도가 울리면 끈을 당긴다. 넷, 무릎을 꿇는다.' 다섯째 줄은 긁어냈다." }],
    check: { skill: "조사", dc: 13 },
    found: [{ text: "빛에 비추니 눌린 자국이 남아 있다. '다섯, 남은 자들은 갱도에 둔다.'" }],
    do: [{ flag: "rite_known" }],
    win: [{ flag: "mercs_doubt" }, { xp: 100 }],
  },

  // ---- 갱도의 방들
  deadhall: { lines: [{ text: "막사다. 침상마다 뼈가 누워 있고, 장화는 가지런히 벗어 두었다. 누군가는 이불을 턱까지 덮었다." }, { text: "자다 일어나 일하러 가고, 일하고 돌아와 다시 눕는다. 이백 년째." }] },
  deadroster: { look: "마지막 교대표 읽기", scene: "deadroster" },
  deadbell: { look: "교대의 종 살피기", scene: "deadbell" },
  deadhelms: { look: "광부의 투구 살피기", scene: "deadhelms" },
  gasmouth: { if: { not: ["gas_burnt", "gas_clear"] }, lines: [{ text: "등불이 파랗게 질린다. 불꽃이 가늘고 길어진다. 이 안의 공기는 불을 좋아한다. 너무 좋아한다." }], do: [{ flag: "gas_known" }] },
  gascage: { look: "새장 살피기", lines: [{ text: "빈 새장에 깃털이 하나 남아 있다. 이름표가 달려 있다. '빌리. 우리보다 먼저 아는 놈.'" }], do: [{ flag: "gas_known" }, { xp: 50 }] },
  gaschest: { look: "함 열기", if: { flag: "gas_burnt" }, lines: [{ text: "그을린 함이 무너진 벽 너머에 앉아 있다. 광부들이 막장 뒤에 감춰 둔 몫이다. 은괴 몇 개와, 접은 편지. 편지는 재가 되어 읽을 수 없다." }], do: [{ gold: 90 }, { potion: 2 }, { xp: 150 }] },
  rustden: { if: { not: ["rust_lured", "pact_rust"] }, lines: [{ text: "레일이 중간에서 사라졌다. 끊긴 게 아니라 먹혔다. 쇠에 잇자국이 나 있다. 갑옷을 입었다면 여기서 한 번 더 생각하는 게 좋다." }] },
  rustscrap: { look: "못 무더기 살피기", scene: "rustscrap" },
  wheelroom: { lines: [{ text: "물레바퀴가 돈다. 물은 산이 숨을 내쉴 때마다 밀려와 바퀴를 밀고, 들이쉴 때는 바퀴가 제 무게로 돈다. 멈춘 적이 없는 것 같다.", if: { not: "fan_stopped" } }, { text: "멈춘 물레바퀴에서 물이 똑, 똑 떨어진다. 이백 년 만에 쉬는 소리다.", if: { flag: "fan_stopped" } }] },
  wheelgear: { look: "톱니 살피기", scene: "wheelgear" },
  windeast: {
    lines: [
      { text: "바퀴가 돌린 날개가 벽의 구멍으로 바람을 밀어 넣는다. 날개와 날개 사이로 사람 하나가 지나갈 수는 있을 것이다. 날개가 멈춰 준다면.", if: { not: "fan_stopped" } },
      { text: "날개가 멈췄다. 바람길 너머로 푸른빛이 일렁인다. 기어서 갈 만하다.", if: { flag: "fan_stopped" } },
    ],
  },
  wizardhall: { lines: [{ text: "책장과 책상, 마른 잉크병. 마법사들이 살던 방이다. 벽 하나가 유난히 따뜻하다. 책은 모두 그 벽에서 멀찍이 꽂혀 있다." }] },
  wizardlectern: { look: "펼쳐진 책 읽기", scene: "wizardlectern" },
  wizardshelf: { look: "책장 살피기", lines: [{ text: "'별을 줄이는 법', '별을 줄이는 법 (고침)', '별을 줄이는 법 (정말 마지막)'. 네 번째 권은 표지만 있다." }, { text: "로이윈이 네 번째 권을 품에 꼭 안는다. 이건 내가 쓸 거야, 하고 작게 중얼거린다.", if: { with: "roywyn" } }], do: [{ flag: "star_known" }, { xp: 75 }] },
  windwest: { look: "따뜻한 벽 살피기", scene: "windwest" },
  drainbars: { look: "물 빠지는 쇠살 살피기", scene: "drainbars" },
  starpit: { look: "별 조각 살피기", scene: "starpit" },
  starhole: { if: { not: "shard_taken" }, lines: [{ text: "둥근 구덩이다. 바닥이 유리처럼 녹았다가 굳었다. 한가운데에 푸른 조각이 하나 박혀 있다. 볼 때마다 조금 전보다 큰 것 같다." }] },

  // ---- 문 안쪽
  forgein: {
    lines: [
      { text: "대장간이다. 불이 푸르다. 불인데 그림자가 불 쪽으로 진다. 모루 위에는 막 놓은 것 같은 망치가 있고, 망치 자루는 손 모양대로 닳았다." },
      { text: "그리고, 누가 콧노래를 부르고 있다.", if: { here: "brina", not: "brina_met" } },
    ],
    do: [{ flag: "forge_in" }, { xp: 300 }],
  },
  starfire: { look: "별의 불 앞에 서기", scene: "starfire" },
  forgebed: { look: "잠자리 살피기", lines: [{ text: "짚을 채운 자리 하나. 머리맡의 벽에 금이 그어져 있다. 줄은 백까지 가다 말고, 그 옆에 '이만하면 됐다'라고 적혀 있다. 그 밑에 또 백이 있다." }], do: [{ flag: "brina_known" }, { xp: 75 }] },

  // ---- 이웃한 땅에서 동굴로 드는 길
  oldrail: { if: { flag: "logs_open" }, lines: [{ text: "통나무가 덮고 있던 자리에 녹슨 레일이 드러났다. 산 쪽으로 뻗어 있다. 마을 사람들이 '광산 옛길'이라고 부르던 길이다." }], do: [{ flag: "mine_word" }] },
  boghole: { look: "소용돌이 살피기", lines: [{ text: "바람도 없는데 늪의 물이 한쪽으로 쏠린다. 바위틈으로 빨려 들어갔다가, 한참 뒤에 두 번에 나누어 도로 올라온다. 밑이 비었다. 사람 하나는 들어갈 만큼." }], do: [{ flag: "boghole" }, { flag: "mine_word" }, { xp: 75 }] },
  woodtrail: { if: { flag: "bell_tolled", not: "wood_path" }, look: "뿌리 밑의 굴 살피기", lines: [{ text: "재가 흘러내린 자리에 굴이 하나 드러났다. 드워프가 세운 버팀목이 아직 서 있다. 뿌리들이 양쪽에서 문을 열어 주듯 벌어져 있다." }], do: [{ flag: "wood_path" }, { flag: "mine_word" }, { xp: 75 }] },
  woodtrailroot: { if: { flag: "village_rooted", not: "wood_path" }, look: "뿌리 밑의 굴 살피기", lines: [{ text: "천둥나무의 뿌리가 여기까지 왔다. 재에 묻혔던 굴의 입구를 뿌리가 비집어 벌려 놓았다. 드워프의 버팀목이 그 사이에 끼어 있다." }], do: [{ flag: "wood_path" }, { flag: "mine_word" }, { xp: 75 }] },
  woodtrailshut: { if: { not: ["bell_tolled", "village_rooted"] }, lines: [{ text: "재 더미에서 버팀목 끝이 하나 삐죽 나와 있다. 드워프의 끌 자국이다. 밑에 굴이 있는 모양인데, 재가 이렇게 쌓인 동안에는 팔수록 메워질 뿐이다." }] },
  olddoorpost: { if: { flag: "olddoor_open", not: "door_buried" }, look: "버팀목 살피기", scene: "olddoor" },

  // ---- 불을 정한 뒤
  aftertown: {
    if: { flag: "star_done" },
    lines: [
      { text: "마을이 조용하다. 아무도 까닭을 모르지만, 다들 어젯밤에는 잘 잤다고 한다. 늘 들리던 먼 파도 소리가 멎었다는 것을 알아챈 사람은 아직 없다.", if: { flag: "star_slept" } },
      { text: "먼 파도 소리가 아직 들린다. 이제 당신은 그 소리가 무엇인지 안다. 누군가 문 안쪽에서 하루를 세는 소리다.", if: { flag: "star_kept", not: "star_locked" } },
      { text: "파도 소리가 닫힌 문 너머에서 난다. 열쇠는 당신이 아는 사람의 주머니에 있다.", if: { flag: "star_locked" } },
      { text: "광장에 새 천막이 섰다. 곡괭이를 사려는 사람들이 줄을 섰고, 값은 사흘 만에 두 배로 뛰었다. 다들 웃고 있다. 아무도 산 쪽을 오래 보지 않는다.", if: { flag: "star_town" } },
      { text: "새벽마다 산에서 망치 소리가 한 번 난다. 하루에 하나. 마을 사람들은 그 소리에 맞춰 빵을 굽기 시작했다.", if: { flag: "star_scholar" } },
      { text: "검은 뱀을 새긴 마차가 광장을 지나간다. 값을 치르고, 인사를 하고, 길가의 집을 하나씩 산다. 협박은 없다. 그럴 필요가 없다.", if: { flag: "star_black" } },
      { text: "네버윈터의 깃발을 든 기수들이 산길을 오르내린다. 마을 사람들은 빵값을 묻기 전에 먼저 고개를 숙이는 법을 배웠다.", if: { flag: "star_noble" } },
      { text: "산은 조용하다. 그런데 그 조용함이 이쪽을 지켜보는 것 같다. 강아지들이 산 쪽으로는 가지 않는다.", if: { flag: "star_voice" } },
    ],
  },
  aftertents: {
    if: { flag: "star_done" },
    lines: [
      { text: "천막이 반으로 줄었다. 나머지 반은 짐을 싸는 중이다. 쫓겨서 싸는 짐이 아니라, 일하러 가려고 싸는 짐이다.", if: { flag: ["grun_mine"] } },
      { text: "천막은 그대로다. 솥 주위에서 이야기 소리가 난다. 산이 다시 열렸다고, 아니 닫혔다고. 말하는 사람마다 다르다.", if: { not: "grun_mine" } },
    ],
  },
  afterking: {
    if: { flag: "crowned" },
    lines: [
      { text: "우물가의 여자들이 말한다. '왕이 돌아왔대. 문이 빛났대. 본 사람이 셋이나 된대.' 셋이면 충분하다는 듯이." },
      { text: "당신도 그 자리에 있었다. 무엇을 보았는지는 묻는 사람이 없다.", if: { flag: "rite_over" } },
    ],
  },
  afterpay: { if: { flag: "mercs_gone" }, lines: [{ text: "길가에 용병 몇이 앉아 빵을 나눠 먹는다. 칼은 팔았는지 빈 칼집뿐이다. 당신을 알아본 하나가 손을 들다가, 쑥스러운지 슬그머니 내린다." }] },
  afterwood: {
    if: { flag: "star_done" },
    lines: [
      { text: "숲이 숨을 고른다. 땅이 떨지 않는 아침은 오랜만이라, 새들이 어떻게 해야 할지 모르는 얼굴이다.", if: { flag: "star_slept", not: "star_voice" } },
      { text: "숲 바닥이 가끔 한 번씩 떨린다. 잎이 지고, 진 잎 위에 얇은 재가 내려앉는다. 산이 다시 일을 시작했다.", if: { flag: "star_fed" } },
      { text: "숲은 어제와 같다. 오늘은 그것이 좋은 소식이다.", if: { not: ["star_slept", "star_fed"] } },
      { text: "뿌리들이 산 쪽을 피해 자란다. 하룻밤 사이의 일이다.", if: { flag: "star_voice" } },
    ],
  },
  afterheath: {
    if: { flag: "star_done" },
    lines: [
      { text: "바람 말고는 아무것도 울지 않는다. 밤마다 발밑에서 나던 소리가 멎었다. 털소들이 처음으로 엎드려서 잔다.", if: { flag: "star_slept" } },
      { text: "지평선 너머에서 산이 붉지 않고 푸르게 달아오른다. 오크들의 천막이 동쪽으로 한 줄 물러났다.", if: { flag: "star_fed" } },
      { text: "발밑에서 소리가 난다. 두 번. 황야는 그 소리에 익숙하다. 익숙한 채로 두기로 한 것은 당신이다.", if: { not: ["star_slept", "star_fed"] } },
    ],
  },
  aftercastle: { if: { flag: "crowned" }, lines: [{ text: "성문에 새 방이 붙었다. '네버윈터에 왕이 돌아오셨다.' 그 밑에 삐뚤빼뚤한 글씨로 누가 적어 놓았다. '왕은 원래 있다. 여기.'" }] },
};
