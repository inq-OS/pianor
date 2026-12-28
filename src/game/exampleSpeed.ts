/** The one button that sets how fast examples sound (ft_1_20.AC34), and the speed for whoever plays one. */
import { EXAMPLE_SPEED, exampleSpeedMark, nextExampleSpeed } from '../core/progression/exampleSpeed';
import { language, displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { contextOf } from './context';
import { EXAMPLE_SPEED_SLIDE, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';

/** How many times as fast as written examples sound for the active player. */
export const exampleRate = (scene: Phaser.Scene): number => contextOf(scene).profiles.exampleSpeed / 100;

/** The button: `taken` is called once another speed is chosen; `fixed`, what sounds here has a tempo of its own. */
export function exampleSpeedItem(scene: Phaser.Scene, taken: () => void, fixed = false): ToolbarItem {
  const { profiles } = contextOf(scene), format = (percent: number) => exampleSpeedMark(percent, language());
  const percent = fixed ? EXAMPLE_SPEED.normal : profiles.exampleSpeed, label = displayText(t('example.speed'));
  return {
    label, value: format(percent), icon: TOOL_ICONS.speed, tooltip: t('example.speed'), keepCase: true, onClick: () => undefined,
    ...(fixed ? { disabled: true } : {
      slide: {
        name: EXAMPLE_SPEED_SLIDE, value: percent, range: EXAMPLE_SPEED, normal: EXAMPLE_SPEED.normal, format, next: nextExampleSpeed,
        less: t('practice.slower'), more: t('practice.faster'),
        commit: (value: number) => {
          profiles.updateExampleSpeed(value).catch((error: unknown) => console.error('updateExampleSpeed failed', error));
          taken();
        },
      },
    }),
  };
}
