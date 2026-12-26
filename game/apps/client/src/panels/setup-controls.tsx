import type { ComponentChildren } from 'preact';

/** What a control that the game cannot play yet says, instead of being there to pick. */
export const LATER = 'comes later';

interface PickProps<T extends string> {
  name: string;
  options: readonly { value: T; label: string; open: boolean }[];
  /** Nothing is picked when left out, as when the whole row comes later. */
  picked?: T | undefined;
  onPick: (value: T) => void;
}

/** A few choices side by side. One that is not open is grey, and says so when others are open. */
export function Pick<T extends string>({ name, options, picked, onPick }: PickProps<T>) {
  const some = options.some(({ open }) => open);
  return (
    <div class={`three ${options.length === 4 ? 'four' : ''}`}>
      {options.map(({ value, label, open }) => (
        <label key={value} class={open ? undefined : 'later'}>
          <input
            type="radio"
            name={name}
            value={value}
            checked={value === picked}
            disabled={!open}
            onChange={() => onPick(value)}
          />
          <span>
            {label}
            {some && !open && <small>{LATER}</small>}
          </span>
        </label>
      ))}
    </div>
  );
}

/** What a choice gives and what it costs. */
export function GivesCosts({ words: [, gives, costs] }: { words: readonly string[] }) {
  return (
    <div class="fx" aria-live="polite">
      <span class="gain">
        <b>+</b> {gives}
      </span>
      <span class="cost">
        <b>−</b> {costs}
      </span>
    </div>
  );
}

interface SwitchProps {
  name: string;
  label: string;
  on: boolean;
  open: boolean;
  onTurn: () => void;
}

export function Switch({ name, label, on, open, onTurn }: SwitchProps) {
  return (
    <label class={`switch ${open ? '' : 'later'}`}>
      <input
        type="checkbox"
        role="switch"
        name={name}
        aria-label={label}
        checked={on}
        disabled={!open}
        onChange={({ currentTarget }) => {
          // The last way to win stays on, whatever the browser has already drawn.
          currentTarget.checked = on;
          onTurn();
        }}
      />
      <i />
    </label>
  );
}

interface StepperProps {
  label: string;
  shown: string;
  smallest: boolean;
  largest: boolean;
  onStep: (by: 1 | -1) => void;
}

/** A value with a button for less and one for more. The buttons keep the keyboard at the ends. */
export function Stepper({ label, shown, smallest, largest, onStep }: StepperProps) {
  const button = (by: 1 | -1, name: string, sign: string, ended: boolean) => (
    <button
      type="button"
      aria-label={`${name}: ${label}`}
      aria-disabled={ended}
      onClick={() => {
        if (!ended) onStep(by);
      }}
    >
      {sign}
    </button>
  );
  return (
    <div class="steps" role="group" aria-label={label}>
      {button(-1, 'Less', '−', smallest)}
      <output aria-live="polite">{shown}</output>
      {button(1, 'More', '+', largest)}
    </div>
  );
}

/** The name of a row, and whether it comes later. */
export function Name({ children, open }: { children: ComponentChildren; open: boolean }) {
  return (
    <>
      {children}
      {!open && <span class="tag">{LATER}</span>}
    </>
  );
}
