# alles

D&D / 포가튼 렐름 기반 반오픈월드 픽셀아트 RPG. 옥토패스 방식 시점, 웹, 1~4인 협동.
지인끼리만 즐기는 비공개 프로젝트다.

- 기획서: [docs/design.md](docs/design.md)
- 고지: [NOTICE.md](NOTICE.md)

## 실행

Node 18 이상이 필요하다.

```
npm install
npm run dev
```

## 지금 단계

1단계 **화면 시험**. 습격 현장 장면에서 캐릭터를 움직이고 Pixelfx 이펙트를 써 볼 수 있다.

| 키 | 동작 |
|---|---|
| W A S D | 이동 |
| Shift | 누르고 있으면 달리기, 짧게 누르면 구르기 |
| Space | 점프 (상자나 낮은 턱에 올라서고, 높은 데서 뛰어내린다) |
| 마우스 클릭 | 고른 이펙트를 그 자리에 시전 |
| 1 ~ 6 | 이펙트 고르기 |
| P | 후처리 켜고 끄기 (속도 비교용) |
| C | 충돌 범위를 선으로 보기 |
| N | 자연물(바위, 덤불, 나무)을 3D ↔ 2D로 바꿔 보기 (비교용) |
| [ ] | 렌더 해상도 낮추기, 높이기 |

속도는 화면 오른쪽 위에 초당 프레임으로 나온다. 느리면 `P`로 후처리를 끄거나 `[`로 해상도를 낮춰 비교한다.

## 그림 확인

```
npm run art     # 납작한 소품, 지형, 직접 만든 이펙트를 records/art/*.png 로 뽑는다
npm run shot    # 게임을 빌드해 장면들을 records/shots/*.png 로 찍는다
npm run model   # 3D 모델(src/art/model/*.ts)을 Blockbench로 조립해 .bbmodel 과 .gltf 로 뽑는다
```

`npm run model`은 처음 한 번 Blockbench 소스를 받아 웹 버전으로 빌드한다 (`.cache/blockbench`, 몇 분 걸린다).
뽑힌 `src/art/model/*.bbmodel`은 Blockbench에서 열어 볼 수 있다. Blockbench 화면은 `records/model/*.png`로 남는다.

`records/`는 저장소에 올리지 않는다.
