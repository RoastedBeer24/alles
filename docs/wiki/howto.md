# 작업 요령

## 확인 순서

1. `npx tsc --noEmit`과 `npm test`를 함께 돌린다.
2. `npm run shot -- <이름 일부>`로 필요한 장면만 찍는다. 전부 찍으면 오래 걸린다.
3. 찍은 그림을 직접 본다. 움직임은 시간을 두고 여러 장 찍어 견준다.

여러 장면을 함께 찍으려면 먼저 한 번 빌드하고, 포트를 달리해서 셋쯤 나란히 돌린다.

```
npx vite build
SHOT_SKIP_BUILD=1 SHOT_PORT=4201 node tools/shot.mjs solids &
SHOT_SKIP_BUILD=1 SHOT_PORT=4202 node tools/shot.mjs wagon &
wait
```

## 모델

- `npm run model -- <이름>`은 하나에 7초쯤 걸린다. 이름은 정확히 하나만 받는다.
- "페이지 오류: Object"는 Blockbench가 내는 해 없는 메시지다.
- 블록 하나는 한 축으로만 돌릴 수 있다.

## 전투

- 숫자는 `src/sim/rules.ts`. 공격의 길이와 닿는 순간을 바꾸면 동작 길이도 따라 바뀌므로 모델(hero, goblin, archer, wolf, boss)을 다시 뽑는다.
- 적의 기술은 `STATS`의 `blows`에 한 줄로 적고, 같은 순번의 동작 `attack1`, `attack2`…를 `moves.ts`나 `wolf.ts`에 그린다. `use`가 없는 기술은 `then`으로 이어질 때만 나온다.
- `npm run shot -- fight`로 전투 장면을 찍는다. 다른 장면에서는 적을 치우고 찍는다.
- 멈춰 놓고 찍으면 CSS 전환(체력 막대, 전투 칸, 알림)이 덜 끝난 채로 찍힌다. UI는 `?shot` 없이 진짜로 켜고 본다.
- 소리는 들을 수 없으므로 `Synth`에 OfflineAudioContext를 넣어 소리마다의 최대 크기와 길이를 재고, 서로의 크기를 맞춘다.
- 난이도를 바꾸면 자동으로 싸우는 봇을 씨앗을 바꿔 가며 돌려 승률과 시간을 잰다.

## 충돌

- 설정(Esc)의 화면 항목이나 `npm run shot -- solids`로 본다. 노랑은 올라설 수 있는 것, 빨강은 못 넘는 것, 초록은 헤치고 가는 덤불.
- 종류마다의 성질(`tall`, `soft`, `give`)은 `src/maps/solids.ts`에 적는다.

## 배치도 시안

- `docs/act1/plans.js`에 장소, 길, 물길, 절벽을 칸으로 적고 `docs/act1/plans.html`을 브라우저로 열어 본다. 걸리는 시간은 길의 길이에서 저절로 셈한다. 소굴은 `lair.*`, 성은 `castle.*`, 판달린은 `phandalin.*`, 저택 지하는 `manor.*`, 네버윈터 숲은 `forest.*`, 와이번 토르 황야는 `tor.*`, 파도 메아리 동굴은 `mine.*`이고 쓰는 법이 같다. 황야부터는 길을 한 줄로 잇는 대신 걸어가는 길과 기어오르는 길을 모두 그리고, 끝에서 끝까지의 시간을 잰다.

## 아티팩트 업데이트 (페이지는 지웠다. 다시 만들 때만)

- `npm run build`로 나온 `dist/`를 올린다. 스크립트 파일 이름은 빌드마다 바뀌므로 통째로 바꾼다.
- 올리기 전에 `dist/index.html`의 제목을 "alles · 화면 시험"으로 바꾸고 검색용 설명을 넣는다. 다시 빌드하면 지워진다.
- 비공개로 둔다. 지인 전용이다.

## 맵을 새로 넣을 때

- `src/maps/index.ts`의 `MAPS`에 한 줄로 넣는다. `GameMap.id`는 저장과 통신에 쓰이므로 한 번 올린 뒤에는 바꾸지 않는다.
- 나가는 자리는 `gates`에 적는다. 맞은편 맵에도 돌아오는 자리를 적고, 서는 자리(`at`)는 돌아오는 자리의 범위 밖에 둔다.
- 절벽과 둔덕의 값은 `Field.over(box, …)`로 저마다의 네모 안에서만 잰다. 맵 전체로 재면 넓은 맵에서 몇 배로 느려진다.
- 넓은 맵은 `npm run tour -- wilds`로 여러 자리를 한 창에서 찍는다 (20곳에 40초). 자리만 주려면 `npm run tour -- wilds 52,176 120,150`.
- 자리를 정해 두지 않은 맵은 지도의 장소를 모두 찾아다닌다 (`npm run tour -- tor`).
- 사람과 적까지 세워 찍으려면 `TOUR_LIVE=1`을, 이야기의 표시를 세워 찍으려면 `TOUR_FLAGS=cora_out,pact_post`를 앞에 붙인다. 물이 빠진 호수는 `npm run tour -- low 189,130`.
- 화면 코드에서 맵 전체의 소품을 도는 일은 `load` 때 한 번만 한다. 프레임마다 볼 것은 `Bins`(`src/render/near.ts`)로 둘레만 꺼낸다.

- 이야기에 따라 땅이 통째로 바뀌면 `map.shift`에 표시와 문을 적는다. 문은 그 자리에 그대로 서는 것(`stay`)이고 번호를 바꾸지 않는다.
- 다 만들면 봇끼리 싸우게 해 난이도를 재고, `npm run fuzz -- 1 4 6000 forest`처럼 그 맵만 아무 입력으로 돌려 본다.

## 속도

- 이 작업 환경에는 그래픽카드가 없어서 화면에 찍힌 FPS는 뜻이 없다. 실제 속도는 사용자에게 물어본다.
- 대신 삼각형의 수와 한 틱의 계산을 잰다. 고치기 전에 `npx vite build && npm run perf -- 앞`, 고친 뒤에 다시 빌드해서 `npm run perf -- 뒤 --as 앞`. 그림이 그대로인지도 화소마다 견준다. 두 번 다 같은 자리를 같은 차례로 한 번에 돌린다. AI나 전투를 고쳤으면 싸우는 자리의 그림은 달라지는 것이 맞다.
- 나무와 풀을 새로 더할 때는 `solids.ts`의 `turn`에 돌려 놓는 폭을 바르게 적는다. 안 보이는 면을 그 폭으로 가려 빼므로, 적은 것보다 더 돌아가면 면이 빈다.
- 해나 카메라의 방향을 바꾸면 `nature-models.ts`의 `SUN`, `ABOVE`와 `thin`의 각도를 함께 본다.

## 조작을 새로 넣을 때

- `src/ui/settings.ts`의 `ACTS`에 이름과 처음 배정할 키를 적고, `src/main.ts`의 `keys.onAct`에서 받는다. 키 코드를 다른 데서 직접 보지 않는다.
- 화면에 키 이름을 적을 때는 `settings.key("조작")`을 쓴다. `src/sim/`의 글에는 키 이름을 넣지 않는다.
- 저장이 막힌 곳(시크릿 창 등)에서도 돌아야 하므로 `localStorage`는 `settings.ts`, `roster.ts`, `saves.ts` 안에서만, 실패를 받아 내며 쓴다.

## 화면 위 UI를 고칠 때

- 크기는 1080 높이의 화면을 두고 px로 적는다. 더 큰 화면에서는 `src/ui/scale.ts`의 배율로 `#hud`와 `#marks`가 통째로 커진다.
- 코드에서 화면의 크기를 볼 때는 `innerWidth` 대신 `ui.w`, `ui.h`를, 마우스의 자리는 `ui.at()`을 쓴다. CSS의 vw, vh는 `calc(40vw / var(--k, 1))`처럼 배율로 나눈다.
- 1366×768, 1920×1080, 2560×1440에서 모두 찍어 본다.

## 임무나 장소를 새로 넣을 때

- 임무는 `src/story/quests.ts`에 적는다. 조건은 대본의 깃발이나 `~자리`(들은 해설)만 묻는다. 없는 깃발을 물으면 `tests/book.test.ts`가 잡는다.
- 관련된 사람이 죽거나 떠난 뒤에도 끝맺는 줄이나 남은 할 일이 있어야 한다. 시작하지 않은 임무의 실패는 적히지 않는다.
- 줄의 이름은 저장에 남으므로 바꾸지 않는다. 글은 고쳐도 된다.
- 지도에 이름을 적을 곳은 맵의 `places`에 넣는다. 할 일의 `at`은 "맵:자리"로 가리킨다. 지도의 그림은 맵에서 저절로 나온다.

## 가게를 새로 넣을 때

1. `src/sim/trade.ts`의 `SHOPS`에 주인, 이름, 물건과 값을 적는다. 하나뿐인 장비는 팔리면 사라진다. 숨긴 물건은 `if`로 깃발을 적는다.
2. 주인의 대본에 `{ shop: "이름" }`을 넣은 선택지를 둔다. 창(`src/ui/shop.ts`)은 저절로 뜬다.
3. 새 장비는 `src/sim/items.ts`, 그림은 `src/art/icons.ts`에 그리고 창에서 본다.

## 저장할 것을 늘릴 때

- `src/sim/save.ts`의 `Save`에 칸을 더하고 `saveOf`(적기), `restore`(세우기), `tidySave`(다듬기)를 함께 고친다. `tidySave`는 칸이 없던 옛 저장도 읽을 수 있게 없을 때의 값을 정한다. 읽을 수 없게 바뀌면 `v`를 올린다.
- 맵에 남는 것은 `SavedSite`, 일행이 지니고 다니는 것은 `Save`에 둔다. 헷갈리면 "다른 맵으로 가도 따라오는가"로 가른다.
- `tests/save.test.ts`의 "적었다가 읽고 다시 적으면 같은 글이 된다"가 빠뜨린 것을 잡아 준다.
- 이야기의 표시(`flag`)와 고른 선택지는 저절로 담긴다. 대본에서 선택지의 순서를 바꾸면 옛 저장에서 이미 고른 것이 어긋나므로, 새 선택지는 끝에 붙인다.
- 맵에서 움직이는 물건의 순서를 바꾸지 않는다. 수가 달라지면 옛 저장의 물건은 처음대로 놓인다.

## 클래스와 기술

- 기술은 `src/sim/classes.ts`의 `SKILLS`에 한 줄로 적는다. 꼴(`form`)이 이미 있는 것이면 다른 코드는 고치지 않아도 된다. 새 꼴은 `src/sim/cast.ts`의 `effect`에 넣는다.
- 기술의 그림(`glyph`)은 `src/art/icons.ts`의 `GLYPHS`, 소리는 `src/ui/sound.ts`의 `VOICE`, 이펙트는 `src/render/game-view.ts`의 `spell`에서 고른다.
- 장비를 새로 넣으면 `ITEMS`와 아이콘, 손에 쥐는 모양(`weapon.model`)을 함께 넣는다.
- 색이 바뀔 자리는 `src/art/model/dyes.ts`의 `DYED` 색띠로 칠한다. 투명도 240부터가 물감 자리의 표시다 (살, 머리, 머리끝, 옷, 장식, 비늘, 뿔).

## 외형

- 고를 수 있는 것은 `src/sim/appearance.ts`의 목록에 한 줄로 적는다. 목록의 이름이 모델 부품 이름의 뒤쪽이다 (`HAIRS`의 `bob` → `hair_bob`). 부품은 `hero.ts`에 블록으로 그리고 `WORN`에서 관절에 단다. `tests/looks.test.ts`가 빠진 부품을 잡는다.
- 무엇을 입을지는 `src/render/looks.ts`의 `lookOf`가 정하고, 관절마다 한 덩어리로 굽는 일은 `src/render/wardrobe.ts`가 한다.
- 종족의 몸은 `looks.ts`의 `FRAMES` 한 줄이다. 길이(leg, torso, arm)와 굵기를 따로 적는다.
- 대사의 표정은 `s("말", "smile")`처럼 말 뒤에 적는다 (`src/story/ambush.ts`).
- 생김새만 고칠 때는 `MODEL_QUICK=1 npm run model -- hero`가 빠르다 (동작을 찍지 않아 10초쯤).

## 시험 도구

- 규칙을 크게 고치면 `npm run fuzz`를 돌린다. 봇이 아무 단추나 누르며 저장하고 맵을 옮긴다. 찾은 줄의 맵과 씨앗을 `npm run fuzz -- 16 16 12000 low`처럼 적으면 같은 판이 되풀이된다. 짧은 판은 `npm test`에도 들어 있다.
- 동작이나 모델을 고치면 `npm run poses -- 이름…`으로 자세를 한 장에 모아 본다. `POSES=walk,run`으로 고르고 `YAW`로 돌려 세운다.

- `?shot`으로 열면 메인 화면을 건너뛰고 준비된 캐릭터로 멈춰 선다. `__game.play({ cls: "wizard" })`로 다른 캐릭터를, `__game.front()`로 메인 화면을 연다.
- `__game.act("shove")`처럼 이름만 주거나 `__game.act({ kind: "skill", n: 0 })`처럼 통째로 준다.
- `__game.talk`(대화 창), `__game.aim`(겨누기), `__game.command`(지시 휠)도 있다. 겨누기는 `aim.press("skill1")` 다음 `aim.show()`로 바로 연다.

- 황야의 불과 와이번처럼 시간이 걸리는 것을 찍을 때는 `__game.tick()`(그리지 않는 한 틱)으로 앞당기고, 옮긴 뒤에는 `step(40)`으로 카메라가 따라올 틈을 준다.

## 함께하기 시험

- 셋 이상이 함께하는 것을 고치면 `npx vite build` 뒤에 `node tools/crew.mjs`를 돌린다 (창 넷, 1분쯤). 그림은 `records/crew/`에 남는다.
- `npx vite build` 뒤에 `node tools/duo.mjs`와 `node tools/duo.mjs --room`을 돌린다 (30~50초). 그림은 `records/duo/`에 남는다.
- 손으로는 창 둘을 나란히 띄우고 Esc → 함께 → 방 열기, 다른 창에서 "친구의 판에 들어가기".
- 로그인과 서버까지: `npx vite build --mode emu` 뒤에 `tools/emu.sh node tools/cloud-test.mjs` (WebRTC가 막힌 곳은 `--relay`). 규칙만은 `tools/emu.sh node tools/rules-test.mjs`. 한 번에 하나씩 돌린다. 그림은 `records/cloud/`에 남는다.
- 흉내 서버에서 로그인은 `__login("메일")`로 한다. 진짜 구글 창은 뜨지 않는다.
- `EntityState`나 `Snapshot`에 값을 더하면 `src/net/codec.ts`의 표에도 넣는다. 빠뜨리면 `tests/net.test.ts`가 알려 준다.
- 새 행동(`Action`)을 만들면 손님도 쓸 수 있게 `src/net/host.ts`의 `tidyAction`에 넣는다. 주고받는 모양이 바뀌면 `VERSION`을 올린다.

## 대화와 동료

- 대화 창을 고치면 `npx vite build` 뒤에 `node tools/talk-shot.mjs`로 화면 크기 다섯을 한 번에 찍고 넘침을 잰다 (`records/talk/`).
- 조작은 `node tools/talk-test.mjs`로 진짜 마우스와 키보드를 눌러 본다: 휠, 판정, 동료의 한마디, 지난 대화, 말소리, 첫 장면 (30초쯤). 화면 하나만 찍으려면 `node tools/talk-shot.mjs records/talk 1366`.
- 스탠딩 일러스트는 `src/art/stand/`에 `<인물>.png`, `<인물>-<표정>.png`로 넣으면 저절로 나온다. 규격은 그 폴더의 `README.md`에 있다. 사용자가 받아 온 그림만 넣는다.
- 넓은 맵에 물건을 놓은 뒤에는 `npx vitest run tests/wilds.test.ts`로 모든 장소에 걸어서 닿는지 본다. 물가의 폭은 눈대중이 어긋나기 쉬우니 `waterDepth`를 재서 다리의 자리를 정한다.
- 인물을 더하려면: `types.ts`의 `Npc`(일행이 될 수 있으면 `Pal`), `cast.ts`의 `PEOPLE`(동료 후보면 `BARKS`도), `sound.ts`의 `THROAT`에 적는다. 전용 모델이면 `figure.ts`로 바탕을 만들고 머리와 옷만 적은 뒤 `tools/model.ts`와 `hero-model.ts`의 `PERSONAL`에 넣는다. 주민은 `garb` 하나면 된다. `npm run cast -- 이름`으로 본다.
- 넓은 맵의 충돌은 `TOUR_SOLIDS=1 npm run tour -- wilds`로 선을 띄워 본다.
- 지문은 기획서 6장의 "내레이션" 원칙에 맞춰 쓴다. `n("글", "표정")`으로 적으면 그동안 주인공의 얼굴이 바뀐다.
- 비슷한 깃발을 가려 쓴다: `surina_truth`는 짐이 사람임을 누구에게서든 안 것, `surina_told`는 수리나가 제 입으로 털어놓은 것이다.
- 걸어 다닐 때의 한 줄은 `src/story/tells.ts`에 글을 쓰고 맵의 `tells`에 자리를 적는다. `look`이 있으면 F로 살핀다. 이름과 줄의 순서가 저장에 남으므로 새 줄은 뒤에 붙인다.
- `scene`을 적으면 살필 때 장면이 열리고, `hail`을 적으면 들어설 때 그 사람이 먼저 말을 건다.
- 적의 무리에 `band`를 붙이면 끝났을 때 `beat_<이름>`이 선다. `pact_<이름>`을 세우면 먼저 덤비지 않고, `tame`이면 처음부터 그렇다. `when`은 표시가 섰을 때 한 번 나타나는 무리다. 사람은 `if`로 나타난다.
- 맵의 `rev`를 올리면 옛 저장의 적을 버리고 새로 세운다. 무리의 수나 자리를 크게 바꿨을 때 올린다.
- 판정(`check`)을 새로 적으면 그 자리에 있을 수 있는 동료의 `react`도 적는다: `{ vistra: [[성공의 말, 표정], [실패의 말, 표정]] }`. 테스트가 빠진 것을 찾는다.
- 지난 대화는 `장면/비트.줄`로 자리를 적는다 (`src/sim/log.ts`). 비트의 이름을 바꾸거나 줄의 순서를 바꾸면 예전 기록의 그 줄이 사라지거나 다른 글로 보인다.
- 새 인물이 말하게 되면 `src/ui/sound.ts`의 `THROAT`에 목소리를 적는다.
- 대본은 `src/story/`에 적는다. 형식은 `types.ts`이고, 장면마다 비트(beat)를 이름으로 잇는다. 테스트가 끊어진 이름과 막다른 길을 찾아 준다.
- 동료를 새로 넣으면 `PEOPLE`과 `BARKS`(`src/story/cast.ts`), 대본, 맵의 `folk`에 자리를 적는다. AI는 고치지 않아도 된다.
- 새 기술 모양(`form`)을 만들면 `src/sim/aim.ts`(겨누기 표시)와 `src/sim/ally.ts`(동료의 판단)에도 넣는다.

## 티저와 트레일러 영상 만들기

장면은 `tools/teaser/clips.js`(티저)와 `trailer.js`(트레일러)에 있다. 놓인 상황과 카메라, 누르는 조작만 적고 싸움은 실제 규칙이 돌린다.

```
npx vite build
node tools/teaser/film.mjs boss --draft --port 4401      # 초당 네 장짜리 표. 한 장면에 15초쯤
node tools/teaser/film.mjs boss,final --fps 30 --port 4402   # 1080p 본 촬영. 한 장면에 3~5분. 포트를 달리해 넷까지 나란히
node tools/teaser/edit.mjs                              # 음악, 효과음, 자막을 얹어 records/teaser.mp4로
```

- 트레일러는 `film.mjs`에 `--clips trailer.js --out .cache/trailer`를 붙여 찍고 `edit.mjs trailer`로 묶는다. `--sound`는 소리만, `--picture`는 만들어 둔 소리에 화면만 다시 만든다 (소리를 섞는 데 8분쯤 걸리므로 자막만 고칠 때는 `--picture`).
- 장면의 순서, 자막, 어두워지는 때는 `cut.mjs`에 편마다 있다. 악기와 섞기는 `band.js`, 곡은 `music.js`(티저)와 `trailer-music.js`(트레일러)다.
- 자막 글꼴은 `.cache/font`에서 읽는다: `npm pack @fontsource/nanum-myeongjo@6.0.0`으로 받아 `.cache/font/fontsource-nanum-myeongjo-6.0.0/`에 푼다.
- 영상과 찍은 조각은 저장소에 올리지 않는다 (`records/`, `.cache/`).
- 음악은 분당 96박이다. 장면의 길이를 박(0.625초)의 배수로 두면 편집점이 저절로 박에 맞는다.

## 크롬의 안내 없이 놀기 (윈도우)

바탕화면에 바로 가기를 만들고 위치에 아래를 넣는다. 주소는 배포된 주소로 바꾼다.

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --app=<주소> --user-data-dir="C:\alles-chrome" --no-first-run --no-default-browser-check
```

- 처음부터 온 화면으로 열리고 전체 화면 안내가 없다. Alt+F4로 끝낸다.
- `--user-data-dir`을 빼면 이미 켜 둔 크롬이 받아서 `--kiosk`가 먹지 않는다. 따로 둔 자리이므로 로그인과 설정을 처음 한 번 다시 한다.
- 게임은 이 창을 알아보고 전체 화면을 따로 요청하지 않는다 (`shield.ts`의 `widens`).
