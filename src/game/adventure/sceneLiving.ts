/**
 * What lives in each painted place, said kind by kind (small
 * details and nuances are to be considered in future scenes too). A place is not done when its picture is painted: for each
 * kind below its painter says what moves there, or `none:` and why nothing does. A new place cannot be added without
 * its list (`SceneLife.living` is required, and `sceneLiving.test.ts` fails for a scene in `content/scenes/` with no
 * list or an empty answer), so the question is asked every time. How each kind is made, and the verdicts on
 * them: `projects/painter/artists-notes/living-things.md`.
 */

/**
 * The kinds of life asked after in every place:
 * - `fire`: flames, embers, a lamp's or a window's light, sparks, smoke (`flicker.ts`, `motes.ts`, `paint/smoke.ts`);
 * - `water`: the sea's strokes, glints, rings, surf and spray, a boat on the swell, what swims and sways under it
 *   (`liveWater.ts`, `sway.ts`, `swimMotion.ts`, `leap.ts`);
 * - `wind`: what the place's one wind moves: clouds, grass, a flag, washing, smoke's lean (`windField.ts`, `sway.ts`);
 * - `birds`: gulls and other flocks (`flock.ts`);
 * - `small`: the small lives and lights: fireflies, moths, dust, steam, a sleeper's breath (`motes.ts`, `wisps.ts`).
 */
export const LIFE_KINDS = ['fire', 'water', 'wind', 'birds', 'small'] as const;
export type LifeKind = (typeof LIFE_KINDS)[number];

/** A place's answers, one sentence for each kind. */
export type Living = Readonly<Record<LifeKind, string>>;

/** How an answer starts when the place has nothing of a kind; the reason follows. */
export const NO_LIFE = 'none:';

/** The places' lists, by scene id (`content/scenes/<id>.json`). */
export const SCENE_LIVING: Readonly<Record<string, Living>> = {
  knoll: {
    fire: 'the embers glow up and down in no set rhythm; sharp sparks leave the whole bed and swirl and dance up on the fire\'s eddies, some into the sky, steady with no burst; a thread of smoke by day and in the half light, none at night; with somebody around it a high fire licks and tears in the breeze instead, its glow going with it',
    water: 'the far sea is lit live: strokes and glints come and go on their own',
    wind: 'the smoke leans in a gust and the sparks a little downwind; clouds surge with the gusts; the grass and the stems stand still',
    birds: 'three gulls fly as a flock over the sea by day and in the half light',
    small: 'fireflies light up and fade over the grass from dusk to dawn',
  },
  docks: {
    fire: 'the fire in the stone fairy\'s pan leaps and its light wanders at dusk and night; by day the pan is cold',
    water: 'strokes, glints, rings and surf are lit live; spray flies off the rocks in a gust',
    wind: 'clouds surge with the gusts; the water and the gulls lean with them',
    birds: 'three gulls fly as a flock by day and in the half light',
    small: 'moths circle the firepan while it burns',
  },
  'docks-hut': {
    fire: 'the fire in the stone fairy\'s pan burns live at dusk and night, blown by the wind, sparks bursting out of it; its light moves over her, the rock, the straw, the walk and the water; by day the pan is cold',
    water: 'strokes, glints and the bands round the walk\'s legs and the boat are lit live; in the hut\'s shade the water is still',
    wind: 'clouds surge with the gusts, and the fire leans and curls in its own wind',
    birds: 'three gulls fly as a flock by day and in the half light; one sits on the roof',
    small: 'moths circle the firepan while it burns',
  },
  'docks-hut-inside': {
    fire: 'none: no fire burns in the hut, and the fairy\'s stands out of its sight',
    water: 'the sea beyond the rail is lit live: strokes and glints come and go on their own',
    wind: 'clouds surge with the gusts behind the posts; the net and the drying fish hang still',
    birds: 'three gulls fly as a flock by day and in the half light, behind the posts',
    small: 'none: the floor is what the place is for, so nothing moves over it',
  },
  'lighthouse-foot': {
    fire: 'the lamp high in the lighthouse burns steady behind its glass at dusk and night, and its beam stands out over the student',
    water: 'none: the tower hides the sea from its own foot',
    wind: 'clouds surge with the gusts behind the red top; the yellow flowers in the corner sway in bunches, faster in a gust',
    birds: 'four gulls fly as a flock round the red top by day and in the half light, seen as one looks up',
    small: 'fireflies light up and fade over the grass from dusk to dawn',
  },
  'lighthouse-back': {
    fire: 'the lamp high in the lighthouse burns steady behind its glass at dusk and night, and its beam stands out over the student',
    water: 'none: the tower hides the sea from its own foot',
    wind: 'clouds surge with the gusts behind the red top; the yellow flowers in the corner sway in bunches, faster in a gust',
    birds: 'four gulls fly as a flock round the red top by day and in the half light, seen as one looks up',
    small: 'fireflies light up and fade over the grass from dusk to dawn',
  },
  crossroads: {
    fire: 'none: no fire or lamp burns in this view; the window\'s light stands still until a look of its own is painted',
    water: 'the far sea is lit live: strokes and glints come and go on their own',
    wind: 'clouds surge with the gusts; the grass and the roses stand still until their looks are painted',
    birds: 'two gulls fly as a flock by day and in the half light',
    small: 'fireflies light up and fade over the grass from dusk to dawn',
  },
  pier: {
    fire: 'the fire in the stone woman\'s great pan burns live at dusk and night, blown by the sea wind, with sparks; its light moves over the pier, the stairs\' edge and the sea, and she stands in the pan\'s shadow; by day charred ends lie cold in it',
    water: 'pale strokes come and go on the swell, slide with the wind and stretch, longer toward the viewer',
    wind: 'clouds surge with the gusts behind her; the fire leans and curls in its own wind',
    birds: 'three gulls fly as a flock over the open sea by day and in the half light',
    small: 'none: out here there is only stone and water; the grass on the near rocks stands still until its looks are painted',
  },
  'pier-platform': {
    fire: 'the fire stands over the pan\'s edge as one looks up at dusk and night, live, and the circles under the chalice\'s foot glow as faint embers; down on the platform the pan hides it',
    water: 'pale strokes come and go on the swell round the platform and in the harbour',
    wind: 'the fire leans in the wind; the clouds are painted, for they turn with the view as one walks round',
    birds: 'three gulls fly as a flock beside her by day and in the half light, seen as one looks up',
    small: 'none: grass and thrift in the joints stand still until their looks are painted',
  },
  'pier-down': {
    fire: 'none: nothing burns here, and her fire is behind the viewer\'s back',
    water: 'pale strokes come and go on the swell over the old steps',
    wind: 'none: one looks straight down, and the rocks and their weed hold still',
    birds: 'none: no sky and no far water show here',
    small: 'a breath of bubbles comes up out of the dark now and then, wider and larger as it nears the air',
  },
  'under-water': {
    fire: 'none: nothing burns under water; at dusk and night sparks of plankton glow and go out one by one',
    water: 'the waves far above throw a slow net of light on the sand; bubbles come up in breaths out of the dark and grow as they rise',
    wind: 'none: no wind reaches down here; the kelp leans with the slow swell',
    birds: 'a loose school of fish swims round the boulder by day and in the half light, behind it on the far side; at night they are gone',
    small: 'one curious fish creeps up to the carved stone, stands before it and darts off; fine silt sinks through the light',
  },
  plaza: {
    fire: 'a thin thread of smoke rises from the far knoll\'s fire by day and in the half light; the windows\' lamps burn steady behind their glass, as does the lighthouse\'s beam',
    water: 'the sea is lit live: strokes come and go on their own',
    wind: 'every carnival flag swings from its rope, harder as a gust reaches it; clouds surge with the gusts and the smoke bends',
    birds: 'four gulls fly as a flock over the sea by day and in the half light; one sits on the chimney, two on the skerry',
    small: 'fireflies light up and fade over the meadow from dusk to dawn',
  },
};

/** What is wrong with a place's list: an answer missing, too short to say anything, or a `none:` with no reason. Empty when it is in order. */
export function livingGaps(living: Partial<Living> | undefined): string[] {
  if (!living) return LIFE_KINDS.map((kind) => `${kind}: no answer`);
  return LIFE_KINDS.flatMap((kind) => {
    const answer = (living[kind] ?? '').trim();
    if (answer === '') return [`${kind}: no answer`];
    const said = answer.startsWith(NO_LIFE) ? answer.slice(NO_LIFE.length).trim() : answer;
    return said.split(/\s+/).length < 4 ? [`${kind}: says too little ("${answer}")`] : [];
  });
}
