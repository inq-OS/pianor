// Covers ft_0_06.AC4.
import { keyLightContract } from './keyLight.contract';
import { EZ220_PROFILE } from '../../src/io/midi/keyboardProfiles';
import { MidiKeyLights } from '../../src/io/midi/MidiKeyLights';
import { OnScreenKeyboard } from '../../src/io/mock/OnScreenKeyboard';
import { fakeDocument } from '../helpers/fakeDom';

keyLightContract('MidiKeyLights on the EZ-220 (synthetic: a model of its 61 lit keys on channel 0)', () => {
  const shown = new Set<number>();
  const keyboard = {
    send([status, key, velocity]: number[]) {
      // a note-on at velocity 0 is a release, as a note-off is (verified)
      if (status === 0x90 && velocity! > 0 && key! >= 36 && key! <= 96) shown.add(key!);
      if (status === 0x80 || (status === 0x90 && velocity === 0)) shown.delete(key!);
    },
  };
  const lights = new MidiKeyLights();
  lights.attach(keyboard, EZ220_PROFILE);
  return { lights, lit: () => [...shown].sort((a, b) => a - b) };
});

keyLightContract('OnScreenKeyboard', () => {
  const parent = fakeDocument().createElement();
  const lights = new OnScreenKeyboard(parent as unknown as HTMLElement, { low: 60, high: 64 });
  const root = parent.children[0]!;
  const lit = () => root.children.filter((el) => el.getAttribute('data-lit') === 'true').map((el) => Number(el.getAttribute('data-midi'))).sort((a, b) => a - b);
  return { lights, lit };
});
