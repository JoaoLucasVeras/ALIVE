import type { MapSize } from '@alive/mapgen';
import { LAND_REGIONS, LAND_SHAPES, MAP_SIZES } from '@alive/mapgen';
import { useState } from 'preact/hooks';
import type { NewGame, OpenChoices } from '../session/new-game.ts';
import {
  mostRivals,
  MOODS,
  randomWorld,
  readWorld,
  withSize,
  WORLD_DIGITS,
} from '../session/new-game.ts';
import { GivesCosts, Name, Pick, Stepper, Switch } from './setup-controls.tsx';
import { MOOD_WORDS, SHAPE_WORDS, SIZE_WORDS, withCommas } from './setup-words.ts';

interface Props {
  game: NewGame;
  open: OpenChoices;
  onChange: (game: NewGame) => void;
}

/** The first screen's choices: the world, and who else lives in it. */
export function WorldChoices({ game, open, onChange }: Props) {
  const { size, shape, rivals, mood, changeSides, world } = game;
  // What is being typed, which may be no number yet.
  const [typed, setTyped] = useState<string>();
  const most = mostRivals(size);
  return (
    <>
      <fieldset>
        <legend>
          Size<span>{withCommas(LAND_REGIONS[size])} land regions</span>
        </legend>
        <Pick<MapSize>
          name="size"
          options={MAP_SIZES.map((value) => ({
            value,
            label: SIZE_WORDS[value][0],
            open: open.sizes.includes(value),
          }))}
          picked={size}
          onPick={(value) => onChange(withSize(game, value))}
        />
        <GivesCosts words={SIZE_WORDS[size]} />
      </fieldset>
      <fieldset>
        <legend>Land</legend>
        <Pick
          name="shape"
          options={LAND_SHAPES.map((value) => ({
            value,
            label: SHAPE_WORDS[value][0],
            open: open.shapes.includes(value),
          }))}
          picked={shape}
          onPick={(value) => onChange({ ...game, shape: value })}
        />
        <GivesCosts words={SHAPE_WORDS[shape]} />
      </fieldset>
      <div class={`one ${open.rivals ? '' : 'later'}`}>
        <div class="txt">
          <b>
            <Name open={open.rivals}>Rivals</Name>
          </b>
          {open.rivals ? `Up to ${most} in this world` : 'For now, no other people plays'}
        </div>
        {open.rivals && (
          <Stepper
            label="rivals"
            shown={String(rivals)}
            smallest={rivals <= 1}
            largest={rivals >= most}
            onStep={(by) => onChange({ ...game, rivals: rivals + by })}
          />
        )}
      </div>
      <fieldset class={open.moods ? undefined : 'later'}>
        <legend>
          <Name open={open.moods}>How rivals behave</Name>
        </legend>
        <Pick
          name="mood"
          options={MOODS.map((value) => ({
            value,
            label: MOOD_WORDS[value][0],
            open: open.moods,
          }))}
          picked={open.moods ? mood : undefined}
          onPick={(value) => onChange({ ...game, mood: value })}
        />
        {open.moods && <GivesCosts words={MOOD_WORDS[mood]} />}
      </fieldset>
      <div class={`one ${open.changeSides ? '' : 'later'}`}>
        <div class="txt">
          <b>
            <Name open={open.changeSides}>Places can change sides</Name>
          </b>
          A town may vote to join a neighbour
        </div>
        <Switch
          name="changeSides"
          label="Places can change sides"
          on={changeSides}
          open={open.changeSides}
          onTurn={() => onChange({ ...game, changeSides: !changeSides })}
        />
      </div>
      <div class="one">
        <div class="txt">
          <b>
            <label for="worldNumber">World number</label>
          </b>
          The same number gives the same world
        </div>
        <div class="world">
          <input
            id="worldNumber"
            inputMode="numeric"
            maxLength={WORLD_DIGITS}
            autoComplete="off"
            value={typed ?? String(world)}
            onInput={({ currentTarget }) => {
              const text = currentTarget.value.replace(/\D/g, '');
              // Letters disappear at once, also when what is left is the same as before.
              currentTarget.value = text;
              setTyped(text);
              onChange({ ...game, world: readWorld(text) ?? world });
            }}
            onBlur={() => setTyped(undefined)}
          />
          <button
            type="button"
            class="btn"
            aria-label="New world number"
            onClick={() => onChange({ ...game, world: randomWorld() })}
          >
            New
          </button>
        </div>
      </div>
    </>
  );
}
