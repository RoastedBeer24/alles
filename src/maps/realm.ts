// 세계 지도의 자료: 곳마다의 자리와 말, 곳과 곳을 잇는 길, 그리고 일행이 어디까지 아는가.
// 가 본 곳은 색이 들고, 들은 곳은 잉크로 윤곽만, 모르는 곳은 빈 양피지다. 그림은 src/art/realm.ts가 그린다.

export interface Region {
  id: string;
  name: string;
  /** 양피지에서의 가운데 자리 (픽셀)와 둘레의 크기. */
  at: [number, number];
  wide: [number, number];
  /** 가 보면 세워지는 표시 (GameMap.mark). */
  mark: string;
  /** 하나라도 있으면 들어 본 곳이다. 비어 있으면 처음부터 안다. */
  heard: string[] | null;
  /** 들었을 때와 가 보았을 때의 말. */
  rumor: string;
  about: string;
  /** 어울리는 레벨. */
  level?: [number, number];
}
/** 양피지의 크기. */
export const PARCH = { w: 440, h: 280 };
export const REGIONS: Region[] = [
  { id: "wilds", name: "트라이보어 길 외곽", at: [94, 170], wide: [66, 42], mark: "wilds", heard: null, level: [1, 3], rumor: "상단이 지나던 길이다.", about: "호수를 끼고 도는 길. 상단이 여기서 끊겼다." },
  { id: "lair", name: "크래그모 소굴", at: [82, 88], wide: [36, 26], mark: "lair", heard: ["cave", "lair"], level: [2, 4], rumor: "고블린들이 짐을 끌고 갔다는 북쪽의 굴이다.", about: "물이 흘러나오는 굴. 크래그모의 고블린들이 산다." },
  { id: "phandalin", name: "판달린", at: [216, 158], wide: [38, 30], mark: "phandalin_in", heard: null, level: [3, 4], rumor: "상단이 가려던 마을이다. 큰길을 따라 동쪽에 있다.", about: "비탈에 층층이 앉은 광산 마을. 묵을 곳과 가게가 있다." },
  { id: "manor", name: "트레센다 저택 지하", at: [252, 196], wide: [24, 18], mark: "manor_in", heard: ["hatch_open", "culvert", "logs_open", "manor_key", "manor_pass"], level: [4, 6], rumor: "판달린의 무너진 저택 밑에 지하실이 있다고 한다.", about: "마을 밑으로 층층이 내려가는 옛 저택의 지하." },
  { id: "forest", name: "네버윈터 숲", at: [196, 64], wide: [52, 34], mark: "forest_in", heard: ["high_way", "forest_word", "forest_sign", "ash_word", "phandalin_in"], level: [4, 6], rumor: "판달린의 북쪽을 덮은 숲이다. 안쪽에는 재에 묻힌 마을이 있다고 한다.", about: "북쪽으로 갈수록 색이 빠지는 숲. 재 밑에 선더트리가 묻혀 있다." },
  { id: "castle", name: "크래그모 성", at: [358, 58], wide: [36, 26], mark: "castle_in", heard: ["castle_name", "castle"], level: [5, 7], rumor: "고블린의 왕이 산다는 폐허다. 짐이 그리로 갔다.", about: "땅이 갈라져 두 동강 난 성. 왕과 심부름꾼이 한쪽씩 차지했다." },
  { id: "tor", name: "와이번 토르 황야", at: [340, 160], wide: [52, 36], mark: "tor_in", heard: ["tor_notice", "tor_word", "phandalin_in", "warpath_seen"], level: [4, 6], rumor: "판달린의 동쪽에 펼쳐진 마른 황야다. 오크가 자리를 잡았다고 한다.", about: "말굽처럼 휜 고원과 마른풀. 하늘에는 주인이 따로 있다." },
  { id: "mine", name: "파도 메아리 동굴", at: [378, 236], wide: [28, 18], mark: "mine_in", heard: ["mine_map", "mine_door", "mine_word", "olddoor_open", "boghole", "wood_path"], level: [7, 8], rumor: "피를 알아보는 문이 있다는 옛 광산이다. 판달린의 막힌 산길과 저택 밑의 옛 문이 그리로 난 길이라고 한다.", about: "파도가 드나드는 홀을 갱도가 한 바퀴 감싼 산속. 문 너머에서 별이 탄다." },
];

export interface Road {
  ends: [string, string];
  line: [number, number][];
  text: string;
  /** 이 길을 이루는 문: "맵>맵:조건". 조건이 채워진 문이 하나라도 있고 그 맵에 가 보았으면 길을 안다. */
  gates: string[];
  /** 조건 없이 열린 쪽도 양 끝을 다 가 보아야 길로 적는다 (걸어 보기 전에는 모르는 샛길). */
  shy?: boolean;
}
export const ROADS: Road[] = [
  { ends: ["wilds", "phandalin"], line: [[138, 168], [160, 176], [186, 166]], text: "한나절 길", gates: ["wilds>phandalin:", "phandalin>wilds:"] },
  { ends: ["wilds", "lair"], line: [[98, 146], [104, 124], [92, 104]], text: "반나절 길", gates: ["wilds>lair:", "lair>wilds:", "wilds>lair:sluice_open", "lair>wilds:sluice_open"] },
  { ends: ["lair", "phandalin"], line: [[104, 92], [142, 112], [170, 122], [190, 148]], text: "이틀 길", gates: ["lair>phandalin:castle_name"] },
  { ends: ["wilds", "forest"], line: [[56, 160], [30, 118], [42, 56], [96, 36], [152, 58]], text: "사흘 걸리는 짐승길", gates: ["wilds>forest:high_way", "forest>wilds:"], shy: true },
  { ends: ["phandalin", "forest"], line: [[222, 134], [228, 112], [206, 90]], text: "하루 길", gates: ["phandalin>forest:", "forest>phandalin:"] },
  { ends: ["phandalin", "castle"], line: [[240, 140], [270, 116], [300, 86], [328, 70]], text: "사흘 길", gates: ["phandalin>castle:castle", "castle>phandalin:phandalin_in"] },
  { ends: ["phandalin", "manor"], line: [[228, 176], [236, 188], [244, 192]], text: "마을 밑으로 내려간다", gates: ["phandalin>manor:hatch_open", "manor>phandalin:hatch_open", "phandalin>manor:culvert", "manor>phandalin:", "phandalin>manor:logs_open", "manor>phandalin:logs_open"] },
  { ends: ["forest", "castle"], line: [[244, 54], [272, 34], [304, 34], [332, 48]], text: "이틀 걸리는 숲지기의 길", gates: ["forest>castle:warden_way", "castle>forest:warden_way"] },
  { ends: ["phandalin", "tor"], line: [[244, 160], [266, 168], [292, 162]], text: "하루 길", gates: ["phandalin>tor:", "tor>phandalin:"] },
  { ends: ["wilds", "tor"], line: [[118, 202], [150, 236], [220, 250], [290, 232], [322, 190]], text: "하루 반 걸리는 양치기의 길", gates: ["wilds>tor:", "tor>wilds:"], shy: true },
  { ends: ["tor", "castle"], line: [[388, 146], [402, 118], [388, 94], [370, 78]], text: "이틀 걸리는 전쟁길", gates: ["tor>castle:", "castle>tor:"], shy: true },
  { ends: ["phandalin", "mine"], line: [[246, 172], [286, 190], [320, 214], [352, 232]], text: "하루 걸리는 광산 옛길", gates: ["phandalin>mine:logs_open", "mine>phandalin:logs_open"] },
  { ends: ["manor", "mine"], line: [[270, 204], [300, 226], [330, 240], [352, 242]], text: "옛 문 너머의 지름길", gates: ["manor>mine:olddoor_open", "mine>manor:"], shy: true },
  { ends: ["tor", "mine"], line: [[334, 190], [350, 206], [368, 220]], text: "늪의 물구멍", gates: ["tor>mine:boghole", "mine>tor:"], shy: true },
  { ends: ["forest", "mine"], line: [[150, 78], [142, 130], [168, 220], [240, 262], [330, 262], [360, 250]], text: "뿌리 밑의 이틀 길", gates: ["forest>mine:wood_path", "mine>forest:wood_path"], shy: true },
];

/** 일행이 아는 것: 가 본 곳은 "이름!", 들은 곳은 "이름", 아는 길은 "길번호#". 차례는 늘 같다. */
export function known(has: (flag: string) => boolean, goals: string[]): string[] {
  const been = (id: string) => has(REGIONS.find((r) => r.id === id)!.mark), out: string[] = [];
  for (const r of REGIONS)
    if (been(r.id)) out.push(`${r.id}!`);
    else if (!r.heard || r.heard.some(has) || goals.includes(r.id)) out.push(r.id);
  ROADS.forEach((r, i) => {
    const both = r.ends.every(been);
    if (r.gates.some((g) => { const [from, , cond] = g.split(/[>:]/); return cond ? been(from) && has(cond) : r.shy ? both : been(from); }) || (both && r.shy)) out.push(`${i}#`);
  });
  return out;
}
