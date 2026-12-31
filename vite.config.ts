import { defineConfig } from "vite";
import { models } from "./tools/pack";
import { pwa } from "./tools/pwa";

// 판이 셋이다: 아티팩트와 개발용(기본), 주소로 여는 판(--mode cloud), 흉내 서버로 시험하는 판(--mode emu).
// 로그인과 서버 저장은 뒤의 둘에만 들어간다. 기본 판에는 그 코드가 아예 실리지 않는다.
export default defineConfig(({ mode }) => {
  const cloud = mode === "cloud" || mode === "emu" ? mode : "";
  return {
    base: "./",
    define: { __CLOUD__: JSON.stringify(cloud) },
    plugins: cloud ? [models(), pwa()] : [models()],
    build: { target: "es2022", chunkSizeWarningLimit: 1500, outDir: cloud ? `dist-${cloud}` : "dist" },
  };
});
