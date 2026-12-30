// 모든 장면. 이름은 지난 대화와 저장에 적히므로 바꾸지 않는다.

import { nib, surina, vistra, wake } from "./ambush";
import { bigtent, candle, dream, firewatch, pockets, seedling, skylight, stakes, tally, tapping, tea, verse, vigil, whistle } from "./camp";
import { adan, altar, barrackbar, beastden, catapult, den, envoychest, gureum, hanel, isra, kingcoffer, kol, otto, pella, rockrope, rowan, stewpot, tik, towerdoor, towerwall, urg, valen, vog, winch, zra } from "./castle";
import { limp, mossy, pirn, reshana } from "./forest";
import { burrowmap, cairn, lastbell, midwifebox, spireroot, vinegate, voicejars } from "./forest-things";
import { brann, doret, hask, irsas, juno, maud, orsa, reeve, tolm, willa } from "./forest-town";
import { abacus, casks, cellmaren, celltam, coracrate, dam, doranchest, drum, emptycage, gurz, letter, maren, mok, skab, tam, wolfpen } from "./lair";
import { benna, bramble, corin, dunya, gav, hester, hodge, honey, jory, lisk, obb, osk, pepper, petra, ulf } from "./manor";
import { counter, tallis } from "./manor-deep";
import { celljory, cellpetra, cloakpeg, draftdesk, eastlogs, fambook, famplaque, littleshoe, olddoor, spillway, tombrob } from "./manor-things";
import { bella, bruno, dill, finch, gaspa, kamil, marcel, odil, renka, ross, tod, yuta } from "./mine";
import { brina, starfire } from "./mine-forge";
import { adela, ella, emil, ino, perr } from "./mine-rite";
import { campswitch, deadbell, deadhelms, deadroster, drainbars, forkswitch, noblewagon, ritemirror, rustscrap, sealfront, starpit, wheelgear, windwest, wizardlectern } from "./mine-things";
import { asha, barsen, bekk, cedric, dagna, edran, gemma, grun, harlan, hilde, idris, mila, mirna, nan, nils, oda, pol, rik, sten, torv, yeva } from "./phandalin";
import { roywyn, westra } from "./phandalin-pals";
import { bell, cedricbox, coalbin, gnomedesk, guardgrave, hatch, notice, payroll, vault } from "./phandalin-things";
import { button, clover, cotton, felik, iso, mung, pebble, talon, vola } from "./tor";
import { bo, heda, ilse, jaro, karga, minka, nuga, rolf, tarsh } from "./tor-camp";
import { beaconfire, bonesign, coffin, eggcamp, egghunt, eggs, leadchest, sunken } from "./tor-things";
import type { Scene } from "./types";
import { boat, callista, cora, naivara } from "./wilds-pals";
import { brum, doran, dorrin, eilda, fibs, gort, greyjaw, grik, morgan, pike, rask, sela, tomben, wren } from "./wilds-road";
import { barkmark, hollowlist, westroad, coffer, ledger, nest, offering, sluice, stake, stones, sunk, tomb } from "./wilds-things";

export const SCENES = {
  wake, surina, vistra, nib, dream, tally, stakes, firewatch,
  cora, naivara, callista, boat,
  grik, greyjaw, tomben, eilda, doran, brum, fibs, dorrin, rask, sela, gort, morgan, pike, wren,
  sluice, coffer, stones, tomb, offering, ledger, nest, sunk, stake, barkmark, hollowlist, westroad,
  pockets, whistle, verse,
  vog, rockrope, tik, barrackbar, winch, beastden, catapult, urg, kingcoffer, pella, otto, stewpot,
  adan, valen, hanel, kol, isra, den, envoychest, zra, altar, towerdoor, towerwall, rowan, gureum,
  candle, tea, tapping, vigil, skylight,
  vola, iso, clover, cotton, pebble, button, mung, felik, talon, karga, nuga, tarsh, bo, heda, rolf, minka, jaro, ilse, bigtent,
  bonesign, beaconfire, leadchest, eggs, eggcamp, egghunt, coffin, sunken,
  pol, gemma, nan, rik, dagna, barsen, harlan, cedric, hilde, yeva, mirna, bekk, edran, mila, grun, asha, idris, torv, nils, oda, sten, roywyn, westra,
  bell, notice, coalbin, cedricbox, vault, payroll, hatch, guardgrave, gnomedesk,
  skab, mok, gurz, maren, tam, drum, wolfpen, cellmaren, celltam, emptycage, casks, dam, abacus, letter, coracrate, doranchest,
  corin, benna, dunya, ulf, hester, gav, hodge, lisk, jory, petra, obb, osk, pepper, bramble, honey, counter, tallis,
  reshana, mossy, limp, pirn, doret, hask, willa, juno, tolm, reeve, orsa, maud, brann, irsas,
  lastbell, midwifebox, burrowmap, cairn, vinegate, spireroot, voicejars, seedling,
  celljory, cellpetra, famplaque, fambook, tombrob, draftdesk, cloakpeg, spillway, littleshoe, olddoor, eastlogs,
  emil, ella, adela, ino, perr, gaspa, dill, odil, marcel, finch, ross, yuta, kamil, bruno, renka, bella, tod, brina,
  campswitch, forkswitch, noblewagon, ritemirror, sealfront, deadroster, deadbell, deadhelms, rustscrap, wheelgear, wizardlectern, windwest, drainbars, starpit, starfire,
} as const satisfies Record<string, Scene>;
export type SceneId = keyof typeof SCENES;
