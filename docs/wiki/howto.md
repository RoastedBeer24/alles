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
- 블록 이름이 `trunk`나 `root`로 시작하면 줄기로 보고, 바람에 덩어리로 들썩이지 않는다.

## 충돌

- C 키나 `npm run shot -- solids`로 본다. 노랑은 올라설 수 있는 것, 빨강은 못 넘는 것, 초록은 헤치고 가는 덤불.
- 종류마다의 성질(`tall`, `soft`, `give`)은 `src/maps/solids.ts`에 적는다.

## 아티팩트 업데이트

- `npm run build`로 나온 `dist/`를 올린다. 스크립트 파일 이름은 빌드마다 바뀌므로 통째로 바꾼다.
- 올리기 전에 `dist/index.html`의 제목을 "alles · 화면 시험"으로 바꾸고 검색용 설명을 넣는다. 다시 빌드하면 지워진다.
- 비공개로 둔다. 지인 전용이다.

## 속도

- 이 작업 환경에는 그래픽카드가 없어서 화면에 찍힌 FPS는 뜻이 없다. 실제 속도는 사용자에게 물어본다.
