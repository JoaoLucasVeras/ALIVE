import { MAX_NAME } from '@alive/sim';
import type { ComponentChildren } from 'preact';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Story } from '../session/story.ts';
import { NAME_IDEAS } from '../session/story.ts';
import { ADVISOR_COLOURS } from './advisor-colours.ts';
import { LifeChoices } from './life-form.tsx';
import type { Advice } from './priorities-form.tsx';
import { FIRST_ADVICE, highAreas, PriorityChoices } from './priorities-form.tsx';

interface Props {
  story: Story;
  /** Tells the story once more, from the start. */
  onAgain: () => void;
}

/** The words and screens of the opening, from mockup 0.1. What happens behind them is `OpeningScene`. */
function StoryScreens({ story, onAgain }: Props) {
  const [, setChanges] = useState(0);
  useEffect(() => story.subscribe(() => setChanges((count) => count + 1)), [story]);
  const { moment } = story;
  const atSide = moment === 'life' || moment === 'goals';
  return (
    <div class={`story ${atSide ? 'side' : 'told'}`}>
      <div class="head">
        <b>ALIVE</b>
      </div>
      <div class="words" id="storyWords">
        {moment === 'lines' && (
          <Told key="lines" story={story} line={story.line}>
            <button class="btn quiet" onClick={() => story.skip()}>
              Skip story
            </button>
          </Told>
        )}
        {moment === 'name' && <NameForm story={story} />}
        {moment === 'smoke' && (
          <Told key="smoke" story={story} line="Smoke rises in the east. You are not alone here.">
            <button class="btn quiet" onClick={() => story.toLife()}>
              Continue
            </button>
          </Told>
        )}
        {moment === 'life' && <LifeForm story={story} />}
        {moment === 'goals' && <PrioritiesForm story={story} />}
        {moment === 'begin' && <Begins name={story.name} />}
        {moment === 'done' && <Done story={story} onAgain={onAgain} />}
      </div>
    </div>
  );
}

/** A line that fades in and out by itself. */
function Told({
  story,
  line,
  children,
}: {
  story: Story;
  line: string;
  children: ComponentChildren;
}) {
  return (
    <>
      <p id="storyLine" aria-live="polite">
        {line}
      </p>
      <div class="acts">
        <button class="btn quiet" onClick={() => story.pause()}>
          {story.paused ? 'Play' : 'Pause'}
        </button>
        {children}
      </div>
    </>
  );
}

function NameForm({ story }: { story: Story }) {
  const [refused, setRefused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ready = (): void => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  };
  useEffect(ready, []);
  const suggest = (): void => {
    const field = input.current;
    if (!field) return;
    const now = NAME_IDEAS.findIndex((name) => name === field.value);
    field.value = NAME_IDEAS[(now + 1) % NAME_IDEAS.length] ?? NAME_IDEAS[0];
    field.focus();
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (story.callThem(input.current?.value ?? '')) return;
        setRefused(true);
        ready();
      }}
    >
      <label for="nameText">What will your people be called?</label>
      <div class="say">
        <input
          id="nameText"
          ref={input}
          maxLength={MAX_NAME}
          autoComplete="off"
          spellcheck={false}
          defaultValue={story.name}
        />
        <button type="button" class="btn" onClick={suggest}>
          Suggest
        </button>
      </div>
      <small role="status">
        {refused
          ? 'Type a name, or press Suggest.'
          : 'Your civilization carries this name through every era.'}
      </small>
      <button class="btn main">Begin</button>
    </form>
  );
}

/** The heading of a screen gets the keyboard, so that Tab and a screen reader start at its top. */
function useHeading() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return heading;
}

function LifeForm({ story }: { story: Story }) {
  const heading = useHeading();
  return (
    <form
      class="life"
      onSubmit={(event) => {
        event.preventDefault();
        story.toGoals();
      }}
    >
      <header>
        <h2 tabIndex={-1} ref={heading}>
          How will {story.name} live?
        </h2>
        <small>Change what matters to you. You can change it again at any time.</small>
      </header>
      <div class="areas">
        <LifeChoices story={story} />
      </div>
      <footer>
        <button type="button" class="btn quiet" onClick={() => story.liveInTheMiddle()}>
          Set all to the middle
        </button>
        <button class="btn main">Continue</button>
      </footer>
    </form>
  );
}

function PrioritiesForm({ story }: { story: Story }) {
  const heading = useHeading();
  const [advice, setAdvice] = useState<Advice>(FIRST_ADVICE);
  return (
    <form
      class="life"
      onSubmit={(event) => {
        event.preventDefault();
        story.begin();
      }}
    >
      <header>
        <div class="top2">
          <h2 tabIndex={-1} ref={heading}>
            What comes first for {story.name}?
          </h2>
          <b role="status">{highAreas(story.focus).length} of 2 High</b>
        </div>
        <small>Raise up to two to High. You can change them again at any time.</small>
      </header>
      <div class="areas">
        <PriorityChoices story={story} onAdvice={setAdvice} />
      </div>
      <div class={`adv ${advice.refused ? 'warn' : ''}`} aria-live="polite">
        <div class="av" style={{ background: ADVISOR_COLOURS[advice.advisor] }} aria-hidden="true">
          {advice.advisor === 'Scholar' ? 'R' : advice.advisor.charAt(0)}
        </div>
        <div>
          <b>{advice.advisor}</b> {advice.text}
        </div>
      </div>
      <footer>
        <button type="button" class="btn quiet" onClick={() => story.toLife()}>
          Back
        </button>
        <button class="btn main">Begin</button>
      </footer>
    </form>
  );
}

function Begins({ name }: { name: string }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => line.current?.focus({ preventScroll: true }), []);
  return (
    <p id="storyLine" tabIndex={-1} ref={line}>
      The story of {name} begins.
    </p>
  );
}

function Done({ story, onAgain }: Props) {
  const play = useRef<HTMLButtonElement>(null);
  useEffect(() => play.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <p>This valley is yours to shape.</p>
      <small>Your people are waiting by the fire.</small>
      <div class="acts">
        <button class="btn main" ref={play} onClick={() => story.play()}>
          Start playing
        </button>
        <button class="btn" onClick={onAgain}>
          Watch the story again
        </button>
      </div>
    </>
  );
}

/**
 * Shows the story's screens. The result writes the line as strongly as it is at this moment, and gives
 * how far down the words begin, in pixels. Call it for each picture.
 */
export function showStory(place: HTMLElement, props: Props): () => number {
  render(<StoryScreens {...props} />, place);
  let written = -1;
  return () => {
    const words = document.getElementById('storyWords');
    if (!words) return 0;
    const line = document.getElementById('storyLine');
    if (line) line.style.opacity = String(props.story.strength);
    const top = words.offsetTop;
    // The mist gets thicker just above the words.
    if (top !== written) place.style.setProperty('--words-top', `${(written = top)}px`);
    return top;
  };
}
