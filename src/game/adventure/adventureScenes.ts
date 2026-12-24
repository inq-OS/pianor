import type Phaser from 'phaser';
import { StoryPuzzleScene } from '../StoryPuzzleScene';
import { AdventureScene } from './AdventureScene';
import { SCENE_LIVES } from './sceneLife';
import { SCENES } from './scenesData';

/** One `AdventureScene` for every scene in `content/scenes/`, each keyed by its id (ft_1_24.AC1); a scene without a picture life is an error. With them the screen their puzzles are played on (ft_1_84). */
export function adventureScenes(): (Phaser.Scene | typeof Phaser.Scene)[] {
  return [StoryPuzzleScene, ...[...SCENES.values()].map((scene) => {
    const life = SCENE_LIVES[scene.picture];
    if (!life) throw new Error(`the scene ${scene.id} has no picture life for ${scene.picture} (src/game/adventure/sceneLife.ts)`);
    return new AdventureScene(scene, life);
  })];
}
