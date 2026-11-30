import Phaser from 'phaser';
import { Mission1Scene } from './mission1/render/Mission1Scene';
import { GameScene } from './render/GameScene';
import { START_EVENT, ui } from './ui/store.svelte';

export function createGame(parent: HTMLElement): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 1280,
    height: 720,
    backgroundColor: '#cfe8b8',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [GameScene, Mission1Scene], // seule la première démarre d'elle-même
  });
  // une partie neuve : la scène du mode choisi repart de zéro, l'autre s'arrête
  game.events.on(START_EVENT, () => {
    const [next, other] = ui.mode === 'mission1' ? ['mission1', 'game'] : ['game', 'mission1'];
    game.scene.stop(other);
    game.scene.start(next, { play: true });
  });
  if (import.meta.env.DEV) window.__game = game;
  return game;
}
