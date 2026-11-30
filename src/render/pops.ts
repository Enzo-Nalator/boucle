import type Phaser from 'phaser';

const POP_TIME = 1.2; // durée (s) d'un « +4 € » au-dessus d'un bâtiment

type Cash = { t: number; id: number; v: number };
type Pt = { x: number; y: number };

/** L'argent apparaît là où il est gagné (vert) ou dépensé (rouge). */
export class Pops {
  private texts = new Map<Cash, Phaser.GameObjects.Text>();
  constructor(private scene: Phaser.Scene) {}

  /** `top(id)` : point au-dessus du bâtiment, ou rien s'il n'existe plus. */
  draw(cash: Cash[], time: number, top: (id: number) => Pt | undefined): void {
    const live = new Set<Cash>();
    for (const c of cash) {
      const age = time - c.t,
        at = age < POP_TIME && top(c.id);
      if (!at) continue;
      live.add(c);
      let t = this.texts.get(c);
      if (!t) {
        t = this.scene.add
          .text(0, 0, `${c.v > 0 ? '+' : '−'}${String(Math.abs(c.v)).replace('.', ',')} €`, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: c.v > 0 ? '#17692c' : '#c0262c',
            stroke: '#ffffff',
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setDepth(1);
        this.texts.set(c, t);
      }
      t.setPosition(at.x, at.y - age * 22).setAlpha(Math.min(1, 2 * (1 - age / POP_TIME)));
    }
    for (const [c, t] of this.texts)
      if (!live.has(c)) {
        t.destroy();
        this.texts.delete(c);
      }
  }
}
