import Phaser from 'phaser';
import { GameScene } from './render/GameScene';

export function createGame(parent: HTMLElement): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#cfe8b8',
    // le canevas prend toute la fenêtre ; la scène cadre la carte (1280 × 720) avec sa caméra
    scale: { mode: Phaser.Scale.RESIZE },
    scene: [GameScene],
  });
  if (import.meta.env.DEV) window.__game = game;
  return game;
}
