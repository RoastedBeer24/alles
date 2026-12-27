# 고지

이 프로젝트는 아래 오픈소스를 쓴다.

## pixelfx

https://github.com/patch-gg/pixelfx

MIT License. Copyright (c) 2026 Patch. Copyright (c) 2026 Hugo Duprez.

- `src/core/sim.js`와 일부 이펙트는 Sprite Fusion의 오픈소스 픽셀아트 VFX
  (https://www.spritefusion.com/pixel-art-vfx)를 바탕으로 한다. Copyright (c) 2026 Hugo Duprez, MIT License.
- `src/core/act.js`는 Hollow Crown(https://github.com/rehan-remade/hollow-crown)의 방식을 바탕으로 한다.
  Copyright (c) 2026 rehan-remade, MIT License.
- `src/art/fx/wreck-fire.ts`(불타는 마차의 불길)는 pixelfx의 모닥불 이펙트(`src/fx/fire/campfire.js`)를 고쳐 만들었다.
- pixelfx 저장소의 Patch Pixel 글꼴은 MIT 라이선스 대상이 아니므로 이 프로젝트에서 쓰지 않는다.

라이선스 전문은 `node_modules/pixelfx/LICENSE`와 `node_modules/pixelfx/NOTICE.md`에 있다.

## three.js

https://github.com/mrdoob/three.js

MIT License. Copyright (c) 2010-2026 three.js authors.

## Blockbench

https://github.com/JannisX11/blockbench

GPL-3.0. 3D 모델을 조립해 뽑는 도구로만 쓴다 (`npm run model`이 소스를 받아 `.cache/blockbench`에 빌드한다).
Blockbench의 코드는 이 저장소에도, 게임에도 들어가지 않는다. 뽑힌 모델(`src/art/model/*.bbmodel`, `*.gltf`)은 이 프로젝트의 것이다.

## 세계관

던전 앤 드래곤, 포가튼 렐름과 그 지명, 인물, 몬스터는 위저즈 오브 더 코스트의 소유다.
이 프로젝트는 지인끼리만 즐기는 비공개 팬 작업이며 공개하거나 판매하지 않는다.
