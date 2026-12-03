import Phaser from 'phaser';
import { createRun, type Endless } from '../modes/director';
import { CAMPAIGN, infini, trizzycle, type Scenario } from '../scenarios';
import { FILIERE, recyclables } from '../sim/bacs';
import { DT, URBA } from '../sim/defs';
import { circularityCounts, moneyPerMinute } from '../sim/metrics';
import { dirtFactor, repairChance } from '../sim/step';
import { nuisance } from '../sim/urba';
import { RES_NAME } from '../ui/buildings';
import type { ActorKind, Command, Pt } from '../sim/types';
import type { Note } from '../sim/objectives';
import { browserStorage, recordKey, saveBest } from '../ui/best';
import { planRoute, refusal } from '../sim/world';
import { resolve } from '../sim/network';
import { START_EVENT, ui } from '../ui/store.svelte';
import { dragVerdict, hoverInfo, routeCommand, tapCommand, type DragInfo } from './input';
import { snap45 } from './layout';
import { INK } from './theme';
import { MAP_H, MAP_W } from '../sim/maps';
import { buildingBox, vec, WorldView } from './WorldView';

/** Scénario choisi au menu ; en mode découverte, le Réseau infini a un budget infini. */
function scenario(): Scenario {
  const mission = CAMPAIGN.find(s => s.id === ui.scenario);
  if (mission) return mission;
  const s = ui.scenario === 'trizzycle' ? trizzycle(ui.map) : infini(ui.map);
  return ui.discovery ? { ...s, budget: Infinity } : s;
}

export class GameScene extends Phaser.Scene {
  endless!: Endless;
  pending: Command[] = [];
  private view!: WorldView;
  private preview!: Phaser.GameObjects.Graphics;
  private price!: Phaser.GameObjects.Text;
  private hintLeft = 0;
  private newsLeft = 0;
  private seen = { res: 0, contamination: 0, emitRate: 0 };
  private drag: { start: Pt; info: DragInfo } | null = null;
  /** Fenêtres d'explication de la campagne qui attendent leur tour. */
  private notes: Note[] = [];
  private pointer: Pt = { x: 0, y: 0 };
  /** Position de la souris sur le plateau ; null hors du plateau (ou au doigt, qui ne survole pas). */
  private hover: Pt | null = null;
  private acc = 0;
  /** Dernier outil signalé à la partie. */
  private tool = '';
  private sync = 0;

  constructor() {
    super('game');
  }

  create(): void {
    this.endless = createRun(Date.now() >>> 0, scenario()); // décor du menu, remplacé par startGame()
    this.game.events.on(START_EVENT, this.startGame, this);
    this.events.once('shutdown', () => this.game.events.off(START_EVENT, this.startGame, this));
    this.view = new WorldView(this);
    // tout l'écran est au jeu : la carte au plus grand qui tienne, au centre ; l'eau déborde jusqu'aux bords
    const frame = () =>
      this.cameras.main
        .setZoom(Math.min(this.scale.width / MAP_W, this.scale.height / MAP_H))
        .centerOn(MAP_W / 2, MAP_H / 2);
    frame();
    this.scale.on('resize', frame);
    this.events.once('shutdown', () => this.scale.off('resize', frame));
    this.preview = this.add.graphics().setDepth(1);
    this.price = this.add
      .text(0, 0, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        backgroundColor: '#ffffff',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(2)
      .setVisible(false);
    // la caméra cadre la carte au zoom de l'écran : on travaille en coordonnées de la carte, pas de l'écran
    const at = (p: Phaser.Input.Pointer): Pt => ({ x: p.worldX, y: p.worldY });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const w = this.endless.world;
      if (ui.screen !== 'play' || ui.paused || w.over || this.drag) return; // un second pointeur n'écrase pas un tracé en cours
      if (ui.tool === 'route') {
        const start = resolve(w, at(p));
        if (start) this.drag = { start, info: { pointerId: p.id, tool: ui.tool } };
        this.pointer = at(p);
        return;
      }
      const c = tapCommand(ui.tool, at(p), w, ui.pick);
      if (this.submit(c) && c?.type === 'place') {
        ui.pick = null; // on repasse à la matière qui manque
        ui.tool = 'route'; // l'outil se relâche : un appui de trop ne pose rien (tablette)
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.hover = p.wasTouch ? null : at(p);
      if (this.verdict('move', p.id) === 'accept') this.pointer = at(p);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const v = this.verdict('up', p.id);
      if (v === 'accept') {
        this.submit(routeCommand(this.endless.world, this.drag!.start, at(p)));
      }
      if (v !== 'ignore') this.drag = null;
    });
    const out = () => {
      if (this.verdict('out', this.drag?.info.pointerId ?? -1) === 'cancel') this.drag = null;
    };
    this.input.on('pointerupoutside', out);
    this.input.on('gameout', out);
    this.input.on('gameout', () => (this.hover = null));
  }

  /** Nouvelle partie propre : monde neuf, commandes, accumulateur, tracé et chiffres remis à zéro. */
  startGame(): void {
    const s = scenario();
    this.endless = createRun(Date.now() >>> 0, s);
    ui.tool = 'route'; // nouvelle partie : aucun outil de pose en main
    this.tool = '';
    ui.build = s.build ?? null;
    this.pending = [];
    this.acc = 0;
    this.sync = 0;
    this.drag = null;
    ui.hint = '';
    ui.news = '';
    ui.pick = null;
    ui.paused = false;
    this.remember();
    this.publish();
    ui.budget = this.endless.world.budget;
    ui.index = 0;
    ui.circ = { emit: 0, back: 0 };
    ui.time = 0;
    ui.over = null;
    ui.next = this.endless.nextEvent();
    ui.objectives = this.endless.objectives();
    ui.stage = this.endless.stage();
    ui.hidden = this.endless.hidden();
    ui.popup = null;
    this.notes = [];
    ui.screen = 'play';
  }

  private remember(): void {
    const w = this.endless.world;
    this.seen = { res: w.activeRes.length, contamination: w.contamination, emitRate: w.emitRate };
  }

  /** Argent, matières en jeu et annonce de ce qui vient de changer. */
  private publish(): void {
    const w = this.endless.world,
      news: string[] = [];
    for (const r of w.activeRes.slice(this.seen.res))
      news.push(
        w.bacs
          ? `Nouveau bac : ${RES_NAME[r].toLowerCase()}. Il lui faut sa filière.`
          : `Nouvelle matière : ${RES_NAME[r].toLowerCase()}. Il lui faut son recycleur.`,
      );
    if (w.contamination > this.seen.contamination)
      news.push(
        w.bacs
          ? `Plus d’erreurs de tri : ${Math.round(w.contamination * 100)} % de refus dans le bac jaune. Un centre de sensibilisation les réduit.`
          : `Les déchets sont plus souvent sales : ${Math.round(w.contamination * 100)} %. Un centre de tri les lave.`,
      );
    if (w.emitRate > this.seen.emitRate) news.push('Les quartiers produisent maintenant plus de déchets.');
    if (news.length) {
      ui.news = news.join(' ');
      this.newsLeft = 7000;
    }
    this.remember();
    ui.money = moneyPerMinute(w);
    ui.contamination = w.contamination * dirtFactor(w); // taux réels : ambassade du tri comprise
    ui.veryDirty = w.veryDirty * dirtFactor(w);
    ui.repairable = repairChance(w, w.repairable);
    ui.dumped = w.actors.some(a => a.kind === 'decharge');
    ui.urbanisme = w.urbanisme;
    ui.annoyed = w.actors.filter(a => a.kind === 'quartier' && nuisance(w, a) > 0.01).length;
    ui.materials = recyclables(w).map(res => ({
      res,
      covered: w.actors.some(a => a.kind === 'recycleur' && a.res === res),
    }));
    ui.bacs = w.bacs;
    ui.bins = w.bacs
      ? w.activeRes.map(res => ({
          res,
          covered: w.actors.some(a =>
            res === 'verre' ? a.kind === 'recycleur' && a.res === 'verre' : FILIERE[res]?.includes(a.kind),
          ),
        }))
      : [];
  }

  /** Met la commande en file (true), ou explique au joueur pourquoi elle est refusée. */
  private submit(c: Command | null): boolean {
    if (!c) return false;
    const why =
      refusal(this.endless.world, c) ??
      (c.type === 'place' && this.hidden(c) ? 'Le bâtiment serait caché par l’interface' : null);
    if (!why) {
      this.pending.push(c);
      return true;
    }
    ui.hint = why;
    this.hintLeft = 2500;
    return false;
  }

  /** Le bâtiment posé en p passerait-il sous un élément de l'interface marqué `data-no-build` (barre d'outils…) ? */
  private hidden(p: Pt): boolean {
    const cam = this.cameras.main,
      c = this.game.canvas.getBoundingClientRect(),
      s = c.width / this.scale.width,
      b = buildingBox(p),
      x = (wx: number) => c.left + (cam.x + (wx - cam.worldView.x) * cam.zoom) * s,
      y = (wy: number) => c.top + (cam.y + (wy - cam.worldView.y) * cam.zoom) * s;
    return [...document.querySelectorAll('[data-no-build]')].some(el => {
      const h = el.getBoundingClientRect();
      return x(b.left) < h.right && x(b.right) > h.left && y(b.top) < h.bottom && y(b.bottom) > h.top;
    });
  }

  private drawPreview(): void {
    const w = this.endless.world;
    this.preview.clear();
    this.price.setVisible(false);
    this.drawZones();
    if (!this.drag) return this.drawTarget();
    const c = routeCommand(w, this.drag.start, this.pointer);
    if (c?.type !== 'route') {
      this.preview.lineStyle(6, INK, 0.5).strokePoints(vec(snap45(this.drag.start, this.pointer)));
      return;
    }
    const plan = planRoute(w, c.from, c.to),
      bad = !!refusal(w, c);
    // en clair : le trajet par les routes existantes ; en sombre : ce qui sera construit
    for (const path of plan.reused) this.preview.lineStyle(8, 0xffffff, 0.75).strokePoints(vec(path));
    for (const piece of plan.pieces) this.preview.lineStyle(6, bad ? 0xe5484d : INK, 0.65).strokePoints(vec(piece));
    for (const x of plan.crossings) this.preview.lineStyle(4, 0xf0a030, 1).strokeCircle(x.x, x.y, 14);
    const n = plan.crossings.length;
    const money = !ui.hidden.includes('money'),
      parts = plan.error
        ? [plan.error]
        : [...(money ? [`${Math.ceil(plan.cost)} €`] : []), ...(plan.reused.length ? ['branché sur le réseau'] : [])];
    if (n) parts.push(`${n} carrefour${n > 1 ? 's' : ''}`);
    if (plan.water) parts.push('pont');
    if (parts.length) this.showPrice(parts.join(' · '), bad, this.pointer.x, this.pointer.y - 40);
  }

  /** Urbanisme : en posant un bâtiment qui gêne (rouge) ou qui aide (vert, le réparateur), la zone de chaque quartier. */
  private drawZones(): void {
    const w = this.endless.world;
    if (!w.urbanisme || !ui.tool.startsWith('place:')) return;
    const kind = ui.tool.slice('place:'.length) as ActorKind;
    const color = URBA.weight[kind] ? 0xe5484d : kind === 'reparateur' ? 0x2f9e44 : null;
    if (color === null) return;
    for (const q of w.actors)
      if (q.kind === 'quartier')
        this.preview
          .fillStyle(color, 0.08)
          .fillCircle(q.x, q.y, URBA.radius)
          .lineStyle(2, color, 0.45)
          .strokeCircle(q.x, q.y, URBA.radius);
  }

  /** Outils à appui : halo blanc sur la cible survolée, et ce que le clic coûtera ou rapportera. */
  private drawTarget(): void {
    const w = this.endless.world;
    if (!this.hover || ui.screen !== 'play' || ui.paused || ui.tool === 'route' || ui.tool.startsWith('place:')) return;
    const c = tapCommand(ui.tool, this.hover, w),
      info = c && hoverInfo(w, c, !ui.hidden.includes('money'));
    if (!c || !info) return;
    let at: Pt = this.hover;
    if (c.type === 'removeRoute') {
      const road = w.routes.find(r => r.id === c.id)!;
      for (const [width, alpha] of [
        [40, 0.25],
        [30, 0.45],
      ])
        this.preview.lineStyle(width, 0xffffff, alpha).strokePoints(vec(road.points));
    } else if ('id' in c) {
      at = w.actors.find(a => a.id === c.id)!;
      for (const [radius, width, alpha] of [
        [42, 10, 0.3],
        [36, 7, 0.55],
        [32, 4, 0.95],
      ])
        this.preview.lineStyle(width, 0xffffff, alpha).strokeCircle(at.x, at.y, radius);
    }
    this.showPrice(info.text, !info.ok, at.x, at.y - 54);
  }

  private showPrice(text: string, bad: boolean, x: number, y: number): void {
    this.price
      .setText(text)
      .setColor(bad ? '#c0262c' : '#2b2f36')
      .setPosition(Phaser.Math.Clamp(x, 190, 1090), Math.max(y, 20))
      .setVisible(true);
  }

  private verdict(kind: 'move' | 'up' | 'out', pointerId: number) {
    return dragVerdict(this.drag?.info ?? null, { kind, pointerId }, ui.tool, !!this.endless.world.over);
  }

  update(_time: number, delta: number): void {
    const e = this.endless,
      w = e.world;
    const halted = ui.paused || !!ui.popup; // pause, ou fenêtre d'explication ouverte : le temps s'arrête
    if (halted) this.drag = null;
    else this.acc += Math.min(delta / 1000, 0.25);
    while (ui.screen === 'play' && !halted && this.acc >= DT && !w.over) {
      e.step(this.pending);
      this.pending = [];
      this.acc -= DT;
    }
    if (ui.tool !== this.tool) e.use((this.tool = ui.tool));
    // campagne : les fenêtres d'explication s'ouvrent l'une après l'autre
    this.notes.push(...e.notes());
    if (ui.screen === 'play' && !ui.popup && this.notes.length) ui.popup = this.notes.shift()!;
    this.view.draw(w, { money: !ui.hidden.includes('money'), buildings: ui.show.buildings });

    if (this.drag && this.verdict('move', this.drag.info.pointerId) === 'cancel') this.drag = null; // outil changé ou partie finie
    this.drawPreview();
    if (!ui.paused && this.newsLeft > 0 && (this.newsLeft -= delta) <= 0) ui.news = '';
    if (this.hintLeft > 0 && (this.hintLeft -= delta) <= 0) ui.hint = '';

    this.sync += delta;
    if (ui.screen === 'play' && (this.sync >= 200 || (w.over && !ui.popup))) {
      this.sync = 0;
      const s = e.score();
      ui.budget = w.budget;
      ui.index = s.index;
      ui.circ = circularityCounts(w);
      ui.time = s.time;
      ui.over = w.over;
      ui.next = e.nextEvent();
      ui.objectives = e.objectives();
      ui.stage = e.stage();
      if (ui.hidden.length !== e.hidden().length) ui.hidden = e.hidden(); // une notion vient d'être montrée
      this.publish();
      if (w.over && !ui.popup && !this.notes.length) {
        ui.best = saveBest(browserStorage, s, recordKey(ui.scenario, w.map, ui.discovery));
        if (w.over === 'victoire' && !ui.completed.includes(ui.scenario)) ui.completed.push(ui.scenario);
        ui.screen = 'over';
      }
    }
  }
}
