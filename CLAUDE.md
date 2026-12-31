# alles

D&D / 포가튼 렐름 기반 반오픈월드 픽셀아트 RPG (HD-2D, 웹, 1~4인 협동).
무엇을 만드는지는 `docs/design.md`(기획서)에 있다. 작업 전에 먼저 읽는다.
진짜 1막의 배치도는 `docs/act1/`에 있다. 새 게임은 첫 지역(`wilds`)에서 시작하고, 첫 던전은 크래그모 소굴(`lair`), 거점 마을은 판달린(`phandalin`), 마을 밑의 던전은 트레센다 저택 지하(`manor`), 그다음은 크래그모 성(`castle`), 1막의 끝은 파도 메아리 동굴(`mine`)이다. 판달린의 북쪽에는 네버윈터 숲과 선더트리(`forest`), 동쪽에는 와이번 토르 황야(`tor`)가 있다. 습격 현장(`ambush`)은 시험용 맵이다.
관계와 소문과 로맨스의 규칙은 `docs/relations.md`에 있다 (로맨스의 수위도 거기 적힌 선을 지킨다). 이야기의 큰일을 새로 쓰면 `src/story/deeds.ts`에도 한 줄 적어야 사람들이 기억한다.
어떻게 만들어 왔는지는 `docs/wiki/`(작업 위키)에 있다. 일을 시작할 때 `docs/wiki/progress.md`와 관련된 시행착오를 읽고,
마치면 같은 커밋에서 진행 상황, 시행착오, 결정을 고친다.

## 지켜야 할 것

- **지인 전용이다.** 포가튼 렐름 설정을 그대로 쓰므로 공개 배포하거나 공개 게임 플랫폼에 올리지 않는다.
- 서비스 계정 키, 메일 주소, 파이어베이스 프로젝트 이름을 저장소에 적지 않는다. 열쇠는 깃허브의 비밀값에만 있다.
- 맵, 소품, 텍스처, 이펙트는 코드로 그린다 (`src/art/`). 그림 파일을 손으로 넣지 않는다. 효과음도 코드로 합성한다 (`src/ui/sound.ts`).
- 덩어리진 소품(상자, 통, 통나무, 그루터기, 이정표, 마차, 천막, 잠자리, 솥걸이)은 블록형 3D 모델이다 (`src/art/model/props.ts`).
  나무, 덤불, 바위, 맵의 끝을 막는 가시덤불과 쓰러진 나무와 재 언덕도 블록형 3D다 (`src/art/model/nature.ts`). 각진 네모 느낌이 의도한 화풍이므로 둥글게 다듬지 않는다.
  풀포기, 꽃, 부들, 자루, 화살만 납작한 그림이다 (`src/art/props.ts`).
- 캐릭터는 블록형 3D 모델이다 (`src/art/model/hero.ts`, 고블린은 `goblin.ts` (레벨 4 이상의 `goblin-vet`과 `archer-vet`도 여기), 우두머리는 `boss.ts`, 늑대는 `wolf.ts`, 성의 왕은 `king.ts`, 올빼미곰은 `owlbear.ts`, 재가 된 사람과 덤불 마물은 `ashfolk.ts`, 사슴은 `stag.ts`, 어린 용은 `drake.ts`, 해골과 세는 것과 파도에 일어나는 옛 광부와 옛 오크는 `bones.ts`, 말은 `horse.ts`, 오크와 창잡이와 대장은 `orc.ts`, 오거는 `ogre.ts`, 와이번은 `wyvern.ts`, 털소와 양과 녹벌레는 `herd.ts`, 동료 후보는 저마다 전용 모델 `surina.ts`, `vistra.ts`, `cora.ts`, `naivara.ts`, `callista.ts`, `rowan.ts`, `gureum.ts`, `roywyn.ts`, `westra.ts`, `tallis.ts`, `reshana.ts`, `vola.ts`이고 함께 쓰는 바탕은 `figure.ts`, 주민과 젠타림은 주인공의 옷장에 차림(`Hero.garb`)만 갈아입힌다, 전투 동작은 `moves.ts`, 얼굴과 표정은 `faces.ts`, 적의 맞고 성난 얼굴은 `scowl.ts`, 갈아 칠하는 색은 `dyes.ts`). 2D 도트 캐릭터는 쓰지 않는다.
  코드로는 품질이 모자란 복잡한 그림만 사용자가 별도의 Gemini 세션에서 받아 전달한다.
- 게임은 주소로 여는 판에서 한다. 아티팩트 시험 페이지는 지웠다 (2026-12-28). 다만 게임 자체의 그림과 모델은 지금처럼 제 파일만으로 돌게 둔다 (`fetch`로 `data:`, `blob:` 주소를 읽지 않는다).
  그래서 모델은 `src/render/models.ts`가 직접 읽는다. `npm run shot`은 같은 제한을 걸고 찍으므로, 고친 뒤에는 찍어서 확인한다.
- `src/sim/`은 화면과 무관한 순수 로직이다. DOM, Three.js, 시계, `Math.random`을 쓰지 않는다.
  호스트의 브라우저가 서버 역할을 하므로, 같은 입력에는 같은 결과가 나와야 한다.
- 지형은 사각형 칸으로 만들지 않는다. 높이는 연속이고 절벽, 길, 물길은 곡선이다 (`docs/design.md` 10장).
  맵은 `src/maps/`에서 곡선으로 적고, 보이는 모양(`src/render/terrain.ts`)과 막히는 모양(`src/sim/`)은 같은 값을 읽는다.
- 소품의 충돌은 3D 모델의 블록에서 저절로 나온다 (`src/maps/solids.ts`, 계산은 `src/sim/shape.ts`). 막는 범위를 따로 적지 않는다.
  놓는 각도와 크기도 `solids.ts`에서 한 번만 정하고, 그림과 충돌이 같은 값을 읽는다. 고친 뒤에는 `npm run shot -- solids`로 선을 띄워 대조한다.
- 적의 레벨은 맵에 무리마다 적어 둔다 (`*-folk.ts`의 `lv`). 일행의 레벨을 따라가게 하지 않는다. 위험한 곳은 풍경과 말로 미리 알린다 (`docs/design.md` 5장).
- 보이지 않는 벽을 두지 않는다. 걸어갈 수 있어 보이는데 막힌 자리에는 까닭이 눈에 보여야 하고, 길을 여는 일은 판정에 져도 다른 방법이 남아야 한다 (`src/maps/hem.ts`, 시험은 `tests/rim.test.ts`).
- 모델에 뚫린 픽셀을 두지 않는다 (구멍 난 것처럼 보인다). 타서 뚫린 마차 포장만 예외다.

## 블록형 3D 모델

모델도 코드로 적는다 (`src/art/model/*.ts`: 블록, 면의 색칠, 동작). 형식은 `src/art/model/types.ts`에 있다.

- `npm run model` (하나만: `npm run model -- wagon`)이 Blockbench 웹 버전을 화면 없는 브라우저로 열어 조립하고,
  `src/art/model/<이름>.bbmodel`(편집용)과 `<이름>.gltf`(게임용)을 뽑는다. 둘 다 저장소에 올린다.
- Blockbench는 처음 한 번 소스에서 빌드한다 (`.cache/blockbench`, 저장소에는 올리지 않는다).
- 뽑은 뒤에는 `records/model/*.png`(Blockbench 화면)와 `npm run shot -- props`, `npm run shot -- hero`로 게임 안에서 본다.
- 단위: Blockbench 1단위 = 텍스처 1픽셀 = 게임의 1/32칸. 캐릭터는 -Z를 보고, 소품은 +Z(카메라 쪽)가 앞면이다.
- 건물과 장소의 소품은 `src/art/model/places.ts`, 성벽과 성의 장치는 `castle.ts`, 저택 지하의 소품은 `cellar.ts`, 숲과 묻힌 마을의 소품은 `ash.ts`, 황야와 오크의 진의 소품은 `heath.ts`, 파도 동굴의 레일과 광차와 별의 대장간은 `forge.ts`, 안에 들어갈 수 있는 집과 살림은 `town.ts`에 있다 (벽 `shell-*`과 지붕 `lid-*`가 따로다. 들어가면 지붕만 걷힌다).
- 소품을 새로 3D로 만들면 `src/maps/solids.ts`의 목록에 넣고 `src/art/catalog.ts`(납작한 그림 목록)에서는 뺀다.

## Pixelfx

이펙트와 픽셀 그리기는 [pixelfx](https://github.com/patch-gg/pixelfx)를 쓴다 (`node_modules/pixelfx`).

- 스킬 문서: `node_modules/pixelfx/skills/pixelfx/SKILL.md`
- 제작 규칙과 화가 API: `node_modules/pixelfx/docs/AUTHORING.md`
- 이펙트 목록: `node_modules/pixelfx/docs/CATALOG.md`

방법은 "초안 → 렌더 → 눈으로 확인 → 수정"이다. 그림을 고치면 반드시 렌더해서 직접 본다.

- `npm run art` : `src/art/`의 타일과 납작한 소품을 `records/art/*.png`로 뽑는다.
- `npm run shot` : 게임을 빌드해 장면을 `records/shots/*.png`로 찍는다.

## 명령

```
npm run dev      # 개발 서버
npm run tour -- wilds   # 넓은 맵의 여러 자리를 한 번에 찍는다 (records/tour)
npm run perf -- 앞      # 삼각형과 한 틱의 계산을 재고 화면을 남긴다. 고친 뒤 `-- 뒤 --as 앞`이면 그림이 그대로인지 화소마다 견준다 (tools/perf.mjs)
npm run world   # 1막의 세계 지도: 맵과 맵을 잇는 길을 한 장에 그린다 (records/world.png). 새 길을 냈는데 지도에 없으면 알려 준다
npm run cast    # 인물을 한 줄로 세워 찍고 얼굴을 표정마다 모은다 (records/cast)
npm run poses -- cora goblin   # 인물의 동작을 자세마다 모은다 (records/poses)
npm run fuzz    # 아무 입력이나 넣는 봇을 맵마다 오래 돌려 멎거나 어긋나는 데를 찾는다 (tools/fuzz.ts)
npm run campaign   # 새 게임부터 동굴의 끝까지 맵을 오가며 혼자 가 보는 봇. 레벨, 걸리는 시간, 끝맺지 못한 임무를 적는다 (tools/campaign.ts)
npm run build    # 타입 검사 + 빌드
npm test         # 로직 테스트
npm run build:cloud   # 주소로 여는 판 (dist-cloud). 이 가지에 올리면 깃허브가 알아서 배포한다
npm run rules         # 데이터베이스 규칙 뽑기 (tools/rules.mjs → database.rules.json)
```

## 구조

```
src/sim/      게임 로직 (맵, 이동, 충돌, 틱. 전투는 fight.ts, 숫자는 rules.ts, 맵과 땅 그림이 함께 쓰는 무늬의 셈은 noise.ts (pixelfx와 값이 같아야 한다), 싸우다 밧줄과 덩굴을 오르내리는 일은 climb.ts, 적의 머리는 brute.ts, 물이 흐르는 쪽과 빠르기는 flow.ts, 걸어서 드나드는 문턱은 sill.ts, 다리와 부두의 딛는 면은 deck.ts (바닥에 까는 것과 겨누는 것은 heightAt이 아니라 여기에 묻는다), 눈과 귀는 sense.ts (알아채는 일도, 칼과 폭발과 손이 벽에 막히는지도 모두 여기에 묻는다), 화면의 미리보기가 벽을 재는 것은 wall.ts, 길 찾기는 nav.ts, 걸음은 legs.ts,
              캐릭터는 hero.ts, 외형의 목록은 appearance.ts, 클래스와 기술은 classes.ts와 cast.ts, 레벨마다 얻는 것과 길과 재주는 growth.ts, 소품은 things.ts (박힌 돌과 통나무는 boulders.ts), 바닥 효과는 ground.ts, 맵에 딸린 장치(북, 둑, 잔치, 다리, 낙석, 투석기)는 works.ts, 재바람과 재가 된 사람들의 하루와 날아가는 용은 ashes.ts, 황야의 바람과 풀불, 털소 떼, 와이번, 봉화, 도전, 나아가는 날은 heath.ts, 파도 동굴의 물때와 광차와 가스와 죽은 이들과 벌레와 의식의 날은 mine.ts, 소리와 시신과 등불과 어둠은 traces.ts, 뒤지기와 자물쇠와 주머니 털기와 들킨 뒤는 theft.ts, 기절과 항복과 붙잡은 적과 싸우다 말고 말 걸기는 mercy.ts, 변장은 guise.ts, 클래스마다 싸움 밖에서 쓰는 재주는 knack.ts, 밤과 자는 사람과 잠긴 문과 엿듣기는 night.ts,
              대화는 talk.ts, 일행은 party.ts, 동료 AI는 ally.ts, 기술 겨누기는 aim.ts, 지난 대화는 log.ts, 걸어 다닐 때의 내레이션은 tell.ts, 임무 기록의 진행은 tale.ts, 지도에 가 본 곳을 적는 것은 chart.ts, 걸어 본 길을 적고 바로 가는 것은 trail.ts, 길에서의 잡담과 한마디는 chat.ts, 이어하기에 담는 것은 save.ts, 함께하는 손님은 guests.ts, 야영지와 긴 휴식은 camp.ts, 음식은 food.ts, 가게는 trade.ts, 사람에게 손을 댔을 때의 반응은 manners.ts, 기억과 태도와 소문은 bonds.ts)
src/story/    인물과 대본 (장면의 목록은 index.ts, 걸어 다닐 때의 내레이션은 tells.ts, 임무 기록의 글은 quests.ts, 길에서의 잡담과 한마디의 글은 chatter.ts, AI가 읽는 동료의 말투는 voices.ts (비밀을 적지 않는다), 습격 현장과 수리나·비스트라·니브는 ambush.ts, 첫 지역의 동료 후보는 wilds-pals.ts, 사람들은 wilds-road.ts, 살피는 물건은 wilds-things.ts, 소굴은 lair.ts, 성은 castle.ts, 판달린의 사람들은 phandalin.ts, 동료 후보는 phandalin-pals.ts, 살피는 물건은 phandalin-things.ts, 저택 지하의 붉은 망토와 끌려온 사람들은 manor.ts, 탈리스와 세는 것과 옛 문은 manor-deep.ts, 살피는 물건은 manor-things.ts, 숲의 레샤나와 피른은 forest.ts, 선더트리의 사람들과 재꾼과 용은 forest-town.ts, 살피는 물건은 forest-things.ts, 황야의 볼라와 이소와 뭉과 펠릭과 와이번은 tor.ts, 오크의 진과 사냥패는 tor-camp.ts, 살피는 물건은 tor-things.ts, 파도 동굴의 용병들은 mine.ts, 에밀과 로완의 의식과 증인들은 mine-rite.ts, 브리나와 별의 불은 mine-forge.ts, 살피는 물건은 mine-things.ts, 찾아오는 옛 사이는 mine-callers.ts, 내레이션은 mine-tells.ts, 야영지의 밤은 camp.ts, 밀치거나 들었을 때 하는 말은 touch.ts, 사람들이 기억하는 일과 동료의 가치와 소문의 글은 deeds.ts, 소문을 들은 사람 앞에서의 이야기는 gossip.ts, 어느 판정에서나 하는 동료의 한마디는 quips.ts, 떠나고 돌아오는 장면은 rift.ts, 살림에 든 것과 들켰을 때의 말은 theft.ts, 붙잡은 적과 싸우다 말고 하는 말은 mercy.ts, 자다 깬 사람의 첫마디와 잠긴 문과 엿듣는 이야기는 night.ts, 동료끼리의 밤은 ties.ts, 로맨스는 hearts.ts (뒤에 더한 여덟 사람의 글은 hearts-late.ts))
src/net/      세션 (session.ts), 방을 연 쪽 host.ts, 들어간 쪽 guest.ts, 바뀐 것만 적는 codec.ts, 글을 나르는 통로 wire.ts, 가려진 창의 시계 pulse.ts
src/cloud/    로그인, 초대, 서버 저장(firebase.ts), 다른 PC와 잇기(peers.ts). 주소로 여는 판에만 실린다. 준비와 운영은 docs/wiki/firebase.md
src/maps/     맵 데이터. 목록은 index.ts, 습격 현장(시험용) ambush-site.ts, 1막의 첫 지역 wilds.ts (건물과 소품을 놓는 것은 wilds-places.ts, 사람과 적과 살필 자리는 wilds-folk.ts. 수문을 열면 물이 빠진 `low`로 바뀐다), 크래그모 소굴 lair.ts (소품 lair-places.ts, 적과 사람 lair-folk.ts), 크래그모 성 castle.ts (벽과 소품 castle-places.ts, 적과 사람 castle-folk.ts), 판달린 phandalin.ts (집과 살림 phandalin-places.ts, 사람과 적 phandalin-folk.ts), 저택 지하 manor.ts (소품 manor-places.ts, 적과 사람 manor-folk.ts), 네버윈터 숲 forest.ts (소품 forest-places.ts, 적과 사람 forest-folk.ts. 종을 울리면 `meadow`, 숲에 내주면 `grove`, 재를 흘려보내면 `drift`로 바뀐다), 와이번 토르 황야 tor.ts (소품 tor-places.ts, 적과 사람 tor-folk.ts. 불타면 `cinder`로 바뀐다), 파도 메아리 동굴 mine.ts (소품 mine-places.ts, 적과 사람 mine-folk.ts), 굴의 바위 지붕을 짓는 crown.ts, 세계 지도의 땅과 길 realm.ts (맵을 잇는 길을 내면 여기에도 적는다), 야영지 camp.ts, 나무와 풀을 심는 plant.ts, 맵의 끝을 막는 것을 두르는 hem.ts, 놓은 소품을 땅에 앉히고 이웃한 면을 떼는 seat.ts
src/art/      코드로 그린 픽셀 그림 (model/ 은 블록형 3D 모델, 쌓은 돌벽과 깐 바닥은 masonry.ts, 지도의 그림은 atlas.ts, 지도의 표시는 marks.ts, 양피지 세계 지도는 realm.ts)
src/art/stand/ 스탠딩 일러스트를 넣는 자리 (사용자가 전달한 그림만. 없으면 3D 반신이 선다)
src/render/   Three.js 렌더러 (맵에 딸린 것은 site.ts 하나로 묶어 갈아 끼운다. 땅은 land.ts가 조각으로 만들고 land-worker.ts가 따로 돌린다. 물은 water.ts, 동굴의 벽과 어둠과 폭포는 cave.ts, 내리는 재와 재바람은 ashfall.ts, 풀불과 연기는 blaze.ts, 바람에 눕고 타는 풀은 wind.ts, 나는 것의 땅 그림자는 shade.ts. 지형, 스프라이트, 이펙트, 후처리, 대화할 때 양옆에 서는 반신 busts.ts, 발이 땅에 파묻히지 않게 무릎을 굽히는 feet.ts)
src/ui/       화면 위 UI와 효과음 (만든 캐릭터는 roster.ts, 진행을 브라우저에 담는 일은 saves.ts, 옮기고 늘리는 창은 window.ts, 큰 화면에서 UI를 키우는 배율은 scale.ts, 지도와 임무 창은 book.ts, 오른쪽 위의 작은 지도와 알림은 minimap.ts, 대사가 나타나는 빠르기와 쉬는 자리는 pace.ts, 둘이 함께 쓰는 지도 한 장은 sheet.ts, 야영지의 저녁상은 supper.ts, 길과 재주를 고르는 성장 탭은 grow.ts, 가게 창은 shop.ts, 처음 하는 사람의 도움말은 guide.ts, 브라우저의 단축키와 메뉴를 막고 전체 화면과 앱 설치를 맡는 일은 shield.ts, 다른 창으로 나가면 멈추는 일은 away.ts, 한마디를 AI로 바꿔 말하는 일은 muse.ts (열쇠는 이 브라우저에만 둔다. 저장, 손님에게 보내는 글, 기록에 넣지 않는다). touch.ts와 touch.css는 폰에서 시험해 볼 때만 켜지는 터치 조작. 게임은 PC 전용이다)
tools/        렌더, 스크린샷, 모델 조립 도구. settle.ts 는 모델을 뽑을 때 겹친 면을 떼어 깜빡임을 막는다. pack.ts 는 빌드할 때 모델을 한 파일로 묶는다 (게임에서 받는 쪽은 src/render/pack.ts. 개발 서버는 .gltf를 그대로 읽는다). duo.mjs 는 창 두 개로 해 보는 2인 시험, crew.mjs 는 창 넷으로 해 보는 3~4인 시험. talk-shot.mjs 는 대화 창을 여러 크기로 재고 찍는 시험, talk-test.mjs 는 눌러 보는 시험. bag-test.mjs 는 가방 창을 열고 끌어 보는 시험. book-test.mjs 는 지도와 임무 창의 시험. shield-test.mjs 는 브라우저가 끼어들지 않는지 눌러 보는 시험. bond-test.mjs 는 "사람들"과 사이의 알림과 밤 장면의 시험. emu.sh 안에서 돌리는 rules-test.mjs 와 cloud-test.mjs 는 로그인과 서버의 시험. teaser/ 는 티저와 트레일러 영상 (장면 clips.js와 trailer.js, 촬영 film.mjs, 악기 band.js, 음악 music.js와 trailer-music.js, 순서와 자막 cut.mjs, 편집 edit.mjs)
```
