import type { Speed } from '@alive/sim';
import { render } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { GameKeeper } from '../session/game-keeper.ts';
import type { SaveShelf } from '../session/save-shelf.ts';
import type { Selection } from '../session/selection.ts';
import { nextSettlement } from '../session/selection.ts';
import type { Message, SessionView } from '../session/session-view.ts';
import { AdvisorsFeed } from './advisors-feed.tsx';
import { DecisionCard } from './decision-card.tsx';
import { GuidancePanel } from './guidance-panel.tsx';
import { GuideCard } from './guide-card.tsx';
import { HoverCard } from './hover-card.tsx';
import { OrderComposer } from './order-composer.tsx';
import { NotSavedCard } from './not-saved-card.tsx';
import { RegionPanel } from './region-panel.tsx';
import type { LoadGame } from './saves-screen.tsx';
import { SavesScreen } from './saves-screen.tsx';
import { SettlementPanel } from './settlement-panel.tsx';
import type { MapControl } from './small-map.tsx';
import { SmallMap } from './small-map.tsx';
import { StoppedCard } from './stopped-card.tsx';
import { TechnologyTree } from './technology-tree.tsx';
import { TopBar } from './top-bar.tsx';
import { useSelection } from './use-selection.ts';
import { useGame } from './use-session.ts';

/** The research box of the top bar, unless it has no room there, and the button for phones. */
const WAYS_TO_TREE = '.toTree:not(.unseen), .toggles .research';
type Side = 'guidance' | 'settlement';

interface Props {
  session: SessionView;
  map: MapControl;
  selection: Selection;
  /** Left out for a game that cannot be saved. */
  saving?: Saving | undefined;
}

/** What the panels need to save this game and to load another. */
export interface Saving {
  keeper: GameKeeper;
  shelf: SaveShelf;
  load: LoadGame;
}

/** Every panel around the map. On a phone the side panels open with buttons, one at a time. */
function App({ session, map, selection, saving }: Props) {
  const picked = useSelection(selection, (from) => from.picked);
  const [side, setSide] = useState<Side>();
  const [composing, setComposing] = useState(false);
  const [saves, setSaves] = useState(false);
  const [treeAsked, setTree] = useState(false);
  const canLearn = useGame(session, (game) => game.learning !== undefined);
  const tree = treeAsked && canLearn;
  /** Whether something holds the game still. */
  const held = composing || saves;
  /** Whether something in front of the map has the keyboard. */
  const busy = held || tree;
  const speedBefore = useRef<Speed>(1);

  const openSaves = (): void => {
    saving?.keeper.hold();
    setSide(undefined);
    setTree(false);
    setSaves(true);
  };
  const closeSaves = (): void => {
    saving?.keeper.goOn();
    setSaves(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.toSaves')?.focus());
  };

  /** What opened the tree, to give the keyboard back to it. */
  const way = useRef<HTMLElement | undefined>(undefined);
  /** The game goes on behind the tree. */
  const openTree = (): void => {
    const pressed = document.activeElement;
    way.current =
      pressed instanceof HTMLElement && pressed.matches(WAYS_TO_TREE) ? pressed : undefined;
    setSide(undefined);
    setTree(true);
  };
  const closeTree = useCallback((): void => {
    setTree(false);
    requestAnimationFrame(() => {
      const ways = [way.current, ...document.querySelectorAll<HTMLElement>(WAYS_TO_TREE)];
      ways.find((one) => one?.isConnected && one.offsetParent !== null)?.focus();
    });
  }, []);

  /** Takes the map to the place of a message. On a phone no panel opens, so that the map stays in sight. */
  const onlyMap = useRef(false);
  const jump = ({ settlement, region }: NonNullable<Message['place']>): void => {
    if (selection.picked?.settlement !== settlement) {
      onlyMap.current = true;
      selection.pick({ settlement, region });
    }
    setSide(undefined);
    map.showRegion(region);
  };

  const openComposer = (): void => {
    speedBefore.current = session.getState().speed;
    session.send({ type: 'SetSpeed', speed: 0 });
    setSide(undefined);
    setTree(false);
    setComposing(true);
  };
  const closeComposer = (): void => {
    session.send({ type: 'SetSpeed', speed: speedBefore.current });
    setComposing(false);
    requestAnimationFrame(() => document.getElementById('giveOrder')?.focus());
  };
  useEffect(() => {
    if (!composing) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeComposer();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [composing]);

  // On a phone, what was tapped opens its panel.
  useEffect(() => {
    if (picked && !onlyMap.current) setSide('settlement');
    onlyMap.current = false;
  }, [picked]);
  // The panel must not hide the land it is about.
  useEffect(() => {
    const panel = document.querySelector('.panel.right')?.getBoundingClientRect();
    if (picked && panel && panel.width > 0) map.uncover(picked.region, panel);
  }, [picked, side]);
  useEffect(() => {
    if (busy) return;
    // Tab goes through the settlements, unless the keyboard is what brought the player to a button.
    let clicked = false;
    const onPress = (): void => void (clicked = true);
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        selection.pick(undefined);
        leaveButton();
      } else if (event.key === 'Tab') {
        const onMap = clicked || document.activeElement === document.body;
        clicked = false;
        if (event.shiftKey || !onMap) return;
        const next = nextSettlement(session.getState().settlements, selection.picked);
        if (!next) return;
        event.preventDefault();
        leaveButton();
        selection.pick(next);
        map.showRegion(next.region);
      }
    };
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', onPress, true);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('pointerdown', onPress, true);
    };
  }, [busy]);

  const toggle = (name: Side, label: string) => (
    <button
      aria-expanded={side === name}
      aria-controls={name}
      onClick={() => setSide(side === name ? undefined : name)}
    >
      {label}
    </button>
  );
  return (
    <>
      <TopBar
        session={session}
        held={held}
        tree={{ open: tree, toggle: tree ? closeTree : openTree }}
        onSaves={saving && !composing ? openSaves : undefined}
      />
      <GuidancePanel session={session} open={side === 'guidance'} onGiveOrder={openComposer} />
      {picked && picked.settlement === undefined ? (
        <RegionPanel
          session={session}
          region={picked.region}
          open={side === 'settlement'}
          onClose={() => {
            selection.pick(undefined);
            setSide(undefined);
          }}
          onSettlement={(id) => selection.pick({ settlement: id, region: picked.region })}
        />
      ) : (
        <SettlementPanel
          session={session}
          picked={picked?.settlement}
          open={side === 'settlement'}
          onLand={({ regions: [centre = 0] }) =>
            selection.pick({ region: picked?.region ?? centre })
          }
        />
      )}
      <AdvisorsFeed session={session} onPlace={jump} />
      {tree && <TechnologyTree session={session} onClose={closeTree} />}
      {composing && <OrderComposer session={session} onClose={closeComposer} />}
      {!composing && <DecisionCard session={session} />}
      <StoppedCard session={session} keeper={saving?.keeper} onSaves={saving && openSaves} />
      {saving && !saves && <NotSavedCard keeper={saving.keeper} onSaves={openSaves} />}
      <GuideCard session={session} hidden={composing} onGiveOrder={openComposer} />
      <SmallMap map={map} />
      {!busy && <HoverCard session={session} selection={selection} />}
      <div class="toggles">
        {toggle('guidance', 'Orders')}
        {toggle('settlement', picked && picked.settlement === undefined ? 'Land' : 'Settlement')}
        {canLearn && (
          <button class="research" aria-expanded={tree} onClick={openTree}>
            Research
          </button>
        )}
      </div>
      {saving && saves && (
        <SavesScreen
          shelf={saving.shelf}
          playing={{ keeper: saving.keeper, session }}
          load={saving.load}
          onClose={closeSaves}
        />
      )}
    </>
  );
}

/** Gives the keyboard back to the map, so Tab is for settlements again. */
function leaveButton(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export function showPanels(place: HTMLElement, props: Props): void {
  render(<App {...props} />, place);
}

/** Takes everything away that this or another screen shows there. */
export function clearPanels(place: HTMLElement): void {
  render(null, place);
}

/** Only the small map, for land without a game. */
export function showOnlySmallMap(place: HTMLElement, map: MapControl): void {
  render(<SmallMap map={map} />, place);
}
