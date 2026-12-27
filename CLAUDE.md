# alles

D&D / 포가튼 렐름 기반 반오픈월드 픽셀아트 RPG (HD-2D, 웹, 1~4인 협동).
무엇을 만드는지는 `docs/design.md`(기획서)에 있다. 작업 전에 먼저 읽는다.

## 지켜야 할 것

- **지인 전용이다.** 포가튼 렐름 설정을 그대로 쓰므로 공개 배포하거나 공개 게임 플랫폼에 올리지 않는다.
- 맵, 소품, 텍스처, 이펙트는 코드로 그린다 (`src/art/`). 그림 파일을 손으로 넣지 않는다.
- 캐릭터는 단순한 도트(2등신, 검은 외곽선, 정면 한 방향)로 코드로 그린다 (`src/art/hero.ts`).
  코드로는 품질이 모자란 복잡한 그림만 사용자가 별도의 Gemini 세션에서 받아 전달한다.
- `src/sim/`은 화면과 무관한 순수 로직이다. DOM, Three.js, 시계, `Math.random`을 쓰지 않는다.
  호스트의 브라우저가 서버 역할을 하므로, 같은 입력에는 같은 결과가 나와야 한다.
- 지형은 사각형 칸으로 만들지 않는다. 높이는 연속이고 절벽, 길, 물길은 곡선이다 (`docs/design.md` 10장).
  맵은 `src/maps/`에서 곡선으로 적고, 보이는 모양(`src/render/terrain.ts`)과 막히는 모양(`src/sim/`)은 같은 값을 읽는다.
- 소품이 막는 범위는 `src/maps/solids.ts`에 그림에 맞춰 적는다. 소품 그림을 고치면 `npm run shot -- solids`로 선을 띄워 대조한다.

## Pixelfx

이펙트와 픽셀 그리기는 [pixelfx](https://github.com/patch-gg/pixelfx)를 쓴다 (`node_modules/pixelfx`).

- 스킬 문서: `node_modules/pixelfx/skills/pixelfx/SKILL.md`
- 제작 규칙과 화가 API: `node_modules/pixelfx/docs/AUTHORING.md`
- 이펙트 목록: `node_modules/pixelfx/docs/CATALOG.md`

방법은 "초안 → 렌더 → 눈으로 확인 → 수정"이다. 그림을 고치면 반드시 렌더해서 직접 본다.

- `npm run art` : `src/art/`의 타일과 소품을 `records/art/*.png`로 뽑는다.
- `npm run shot` : 게임을 빌드해 장면을 `records/shots/*.png`로 찍는다.

## 명령

```
npm run dev      # 개발 서버
npm run build    # 타입 검사 + 빌드
npm test         # 로직 테스트
```

## 구조

```
src/sim/      게임 로직 (맵, 이동, 충돌, 틱)
src/net/      세션. 지금은 한 브라우저 안의 호스트뿐이고, 나중에 WebRTC가 같은 인터페이스로 붙는다
src/maps/     맵 데이터
src/art/      코드로 그린 픽셀 그림
src/render/   Three.js 렌더러 (지형, 스프라이트, 이펙트, 후처리)
src/ui/       화면 위 UI
tools/        렌더와 스크린샷 도구
```
