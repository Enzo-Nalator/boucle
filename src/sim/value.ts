/** Une amélioration coûte cette part de la valeur du bâtiment. */
export const UPGRADE_RATIO = 0.75;

/** Argent investi dans un bâtiment acheté `price`, au niveau `level` : achat + améliorations payées. */
export function investedValue(price: number, level: number): number {
  let value = price;
  for (let l = 1; l < level; l++) value += Math.round(value * UPGRADE_RATIO);
  return value;
}
