import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { NewGame, OpenChoices } from '../session/new-game.ts';
import { randomWorld, usualGame } from '../session/new-game.ts';
import { ADVISOR_COLOURS } from './advisor-colours.ts';
import { goalAdvice, GoalChoices } from './goal-form.tsx';
import type { SavesProps } from './saves-screen.tsx';
import { SavesScreen } from './saves-screen.tsx';
import { WorldChoices } from './world-form.tsx';

interface Props {
  /** What the screens begin with. */
  first: NewGame;
  open: OpenChoices;
  /** Whether a world with these settings could not be made, and the player should try another. */
  failed?: boolean;
  /** The saves in this browser, and how to go on with one. */
  saves?: Omit<SavesProps, 'onClose'>;
  /**
   * Makes the world, or tells the story first. The screens stay until something else is shown in
   * their place, and show the reason when it fails, so the player can try again.
   */
  onStart: (game: NewGame, quick: boolean) => Promise<void>;
}

const FAILED = 'This world could not be made. Try another world number.';

/** The two screens before a game: what kind of world, and how it is won. */
function NewGameScreens({ first, open, failed, saves, onStart }: Props) {
  const [showsSaves, setShowsSaves] = useState(false);
  const [game, setGame] = useState(first);
  const [screen, setScreen] = useState<'world' | 'goals'>('world');
  const [refused, setRefused] = useState(false);
  const [making, setMaking] = useState(false);
  const [problem, setProblem] = useState(failed ? FAILED : undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const areas = useRef<HTMLDivElement>(null);
  // A new screen begins at its top, also for a screen reader.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    if (areas.current) areas.current.scrollTop = 0;
  }, [screen]);
  const show = (next: 'world' | 'goals'): void => {
    setProblem(undefined);
    setScreen(next);
  };

  const start = (chosen: NewGame, quick: boolean): void => {
    if (making) return;
    setMaking(true);
    setProblem(undefined);
    onStart(chosen, quick).catch((error: unknown) => {
      console.error(error);
      setMaking(false);
      setProblem(FAILED);
    });
  };
  const onWorld = screen === 'world';
  const screens = (
    <div class="story side">
      <div class="head">
        <b>ALIVE</b>
        {saves && (
          <button class="btn" disabled={making} onClick={() => setShowsSaves(true)}>
            Saved games
          </button>
        )}
      </div>
      <div class="words">
        <form
          class="life setup"
          aria-busy={making}
          onSubmit={(event) => {
            event.preventDefault();
            if (making) return;
            if (onWorld) show('goals');
            else start(game, false);
          }}
        >
          <header>
            <h2 tabIndex={-1} ref={heading}>
              {onWorld ? 'What kind of world?' : 'How is the game won?'}
            </h2>
            <small>
              {onWorld
                ? 'This stays the same for the whole game.'
                : 'The first people to reach a goal wins. There is no time limit.'}
            </small>
          </header>
          <div class="areas" ref={areas}>
            {onWorld ? (
              <WorldChoices game={game} open={open} onChange={setGame} />
            ) : (
              <GoalChoices
                goals={game.goals}
                open={open.goals}
                onChange={(goals, wasRefused) => {
                  setGame({ ...game, goals });
                  setRefused(wasRefused);
                }}
              />
            )}
          </div>
          {!onWorld && (
            <div class={`adv ${refused ? 'warn' : ''}`} aria-live="polite">
              <div class="av" style={{ background: ADVISOR_COLOURS.Envoy }} aria-hidden="true">
                E
              </div>
              <div>
                <b>Envoy</b> {goalAdvice(game.goals, open.goals, refused)}
              </div>
            </div>
          )}
          {problem && (
            <div class="problem-note" role="alert">
              {problem}
            </div>
          )}
          <footer>
            {onWorld ? (
              <button
                type="button"
                class="btn quiet"
                disabled={making}
                onClick={() => start(usualGame(randomWorld()), true)}
              >
                Quick start
              </button>
            ) : (
              <button
                type="button"
                class="btn quiet"
                disabled={making}
                onClick={() => {
                  setRefused(false);
                  show('world');
                }}
              >
                Back
              </button>
            )}
            <button class="btn main" disabled={making}>
              {making ? 'Making your world…' : onWorld ? 'Continue' : 'Start the story'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
  return (
    <>
      {screens}
      {saves && showsSaves && <SavesScreen {...saves} onClose={() => setShowsSaves(false)} />}
    </>
  );
}

export function showNewGame(place: HTMLElement, props: Props): void {
  render(<NewGameScreens {...props} />, place);
}
