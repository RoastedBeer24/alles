// 화면 시험용 이펙트 칸. 숫자 키로 고르고 클릭한 자리에 시전한다.
// 클래스별 기술은 2~3단계에서 정한다. 여기 이름은 임시다.

export interface Slot {
  name: string;
  fx: string;
  color: string;
}

export const SLOTS: Slot[] = [
  { name: "불기둥", fx: "fire/flame-pillar", color: "#ff8a2a" },
  { name: "번개", fx: "lightning/lightning-strike", color: "#9ed8ff" },
  { name: "서리 폭발", fx: "ice/frost-nova", color: "#62c8f4" },
  { name: "신성한 강타", fx: "holy/smite", color: "#ffd25e" },
  { name: "치유의 꽃", fx: "nature/healing-bloom", color: "#86c84e" },
  { name: "폭발", fx: "explosions/small-explosion", color: "#f2561d" },
];
