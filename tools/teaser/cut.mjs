// 편마다의 편집: 장면의 순서와 자막, 검은 띠. 96박에 맞춰 놓는다 (한 마디 2.5초). edit.mjs가 읽는다.
//   CUT [장면, 시작], TEXT [이름, 시작, 길이, 글, 모양, 켜지는 데, 꺼지는 데], fade [장면, 켜지는 데, 꺼지는 데], bars [[띠가 열리는 때, 닫히는 때], …]
const PALS = [["surina", "수리나", "드래곤본 파이터"], ["vistra", "비스트라", "드워프 클레릭"], ["cora", "코라", "하플링 로그"], ["naivara", "나이바라", "엘프 레인저"], ["callista", "칼리스타", "티플링 바드"], ["roywyn", "로이윈", "노움 위저드"], ["westra", "웨스트라", "하프엘프 팔라딘"], ["tallis", "탈리스", "드로우 워록"], ["rowan", "로완", "인간 소서러"], ["gureum", "구름", "인간 몽크"], ["reshana", "레샤나", "하프엘프 드루이드"], ["vola", "볼라", "하프오크 바바리안"]];
const LANDS = [["town", "판달린"], ["forest", "선더트리"], ["tor", "와이번 토르"], ["castle", "크래그모 성"], ["manor", "트레센다 저택 지하"], ["star", "파도 메아리 동굴"]];
const WAYS = [["sneak", "숨어들거나"], ["steal", "훔치거나"], ["push", "밀어 버리거나"], ["toss", "집어던지거나"], ["spare", "살려 두거나"]];
const line = (name, at, len, text) => [name, at, len, text, "line", 0.8, 0.6];

export const CUTS = {
  teaser: {
    dir: ".cache/teaser", to: "records/teaser.mp4", score: "music.js", total: 63.75, hold: ["final", 1.25],
    cut: [["fire", 0], ["wreck", 5], ["trail", 10], ["talk", 15], ["dice", 18.75], ["faces", 22.5], ["slash", 27.5], ["parry", 31.25], ["wizard", 33.75], ["barrel", 37.5], ["wolves", 40], ["warlock", 42.5], ["monk", 43.75], ["toss", 45], ["boss", 47.5], ["final", 52.5], ["title", 57.5]],
    text: [line("c1", 1, 3.6, "트라이보어 길에서 상단이 사라졌다."), line("c2", 5.8, 3.6, "살아남은 사람은 몇 되지 않는다."), line("c3", 10.8, 3.6, "사라진 짐을 찾아, 다시 길을 나선다."), ["c4", 22.7, 4.6, "열 종족<br>열두 클래스", "big", 0.25, 0.15], ["logo", 57.6, 5.6, "<h1>alles</h1><p>습격당한 상단의 생존자</p><small>제작 중</small>", "logo", 0.5, 0.9]],
    fade: { fire: [1.2, 0.4], wreck: [0.4, 0.4], trail: [0.4, 0.4], talk: [0.4, 0], final: [0, 0.5], title: [0.25, 1] },
    bars: [[14.6, 52.5]],
    marks: (when) => { const parry = when("parry", "parry"), kill = when("final", "boss-die"); return { slow: [[parry + 0.1, parry + 0.75], [kill + 0.15, kill + 1.6]], dice: when("dice", "die-roll"), land: when("dice", "save-ok", "save-bad"), kill }; },
  },
  trailer: {
    dir: ".cache/trailer", to: "records/trailer.mp4", score: "trailer-music.js", total: 108.75, hold: ["final", 1.25],
    cut: [["dawn", 0], ["walk", 5], ...LANDS.map(([n], i) => [n, 10 + i * 2.5]), ["talk", 25], ["dice", 28.75], ...PALS.map(([n], i) => [n, 32.5 + i * 1.25]), ...WAYS.map(([n], i) => [n, 47.5 + i * 2.5]), ["mine", 60],
      ["yard", 62.5], ["fireball", 65], ["bear", 67.5], ["orcs", 70], ["ogre", 72.5], ["storm", 75], ["dead", 77.5], ["drake", 80], ["wyvern", 83.75], ["king", 87.5], ["final", 92.5], ["title", 98.75]],
    text: [
      line("t1", 1, 3.5, "트라이보어 길에서 상단 하나가 사라졌다."), line("t2", 5.8, 3.6, "찾아 나선 길은, 하나가 아니었다."),
      ...LANDS.map(([n, t], i) => [`l-${n}`, 10.1 + i * 2.5, 2.3, t, "land", 0.3, 0.25]),
      ...PALS.map(([n, t, k], i) => [`p-${n}`, 32.5 + i * 1.25, 1.25, `<b>${t}</b><i>${k}</i>`, "pal", 0.12, 0.05]),
      ...WAYS.map(([n, t], i) => [`w-${n}`, 47.6 + i * 2.5, 2.3, t, "way", 0.2, 0.2]),
      ["t3", 60.15, 2.1, "어떻게 지나갈지는, 그대의 몫.", "mid", 0.4, 0.3],
      ["logo", 100, 8.2, "<h1>alles</h1><p>길은, 걷는 대로 난다</p><small>1~4인 협동 · 제작 중</small>", "logo", 0.9, 1],
    ],
    fade: { dawn: [1.4, 0.4], walk: [0.4, 0.3], dice: [0, 0.15], spare: [0, 0.25], mine: [0.3, 0.3], final: [0, 0.5], title: [0.6, 1.2] },
    bars: [[24.6, 32], [62.4, 92.5]],
    marks: (when, at) => { const kill = when("final", "boss-die"); return { slow: [[kill + 0.15, kill + 2.2]], dice: when("dice", "die-roll"), land: when("dice", "save-ok", "save-bad"), kill, title: at("title") }; },
  },
};
