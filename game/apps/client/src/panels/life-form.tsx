import type { LifeChoice } from '@alive/sim';
import { LIFE_AREAS, LIFE_CHOICES } from '@alive/sim';
import type { Story } from '../session/story.ts';
import { GivesCosts, Pick } from './setup-controls.tsx';
import { LIFE } from './words.ts';

/** How the people live: six areas with three choices each. The camp beside it acts them out. */
export function LifeChoices({ story }: { story: Story }) {
  return (
    <>
      {LIFE_AREAS.map((area) => {
        const { name, choices } = LIFE[area];
        const chosen = story.wayOfLife[area];
        return (
          <fieldset key={area}>
            <legend>{name}</legend>
            <Pick
              name={area}
              options={LIFE_CHOICES.map((choice) => ({
                value: String(choice),
                label: choices[choice][0],
                open: true,
              }))}
              picked={String(chosen)}
              onPick={(value) => story.live(area, Number(value) as LifeChoice)}
            />
            <GivesCosts words={choices[chosen]} />
          </fieldset>
        );
      })}
    </>
  );
}
