import { SPRITE_GROUPS } from './render/sprites/catalogue.ts';
import { Pen } from './render/sprites/pen.ts';
import type { Sprite } from './render/sprites/sprite.ts';
import type { Theme } from './theme.ts';
import { THEMES } from './theme.ts';

const ZOOM = 2;

/** `tree1` becomes "Tree 1" and `resource:copperOre` becomes "Copper ore". */
function title(name: string): string {
  const words = (name.split(':').at(-1) ?? name).replace(/([A-Z]|\d+)/g, ' $1').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function element(tag: string, text = ''): HTMLElement {
  const made = document.createElement(tag);
  made.textContent = text;
  return made;
}

function picture({ box, draw }: Sprite, theme: Theme): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const sharp = ZOOM * Math.max(2, devicePixelRatio);
  const width = box[2] - box[0];
  canvas.width = width * sharp;
  canvas.height = (box[3] - box[1]) * sharp;
  canvas.style.width = `${width * ZOOM}px`;
  const context = canvas.getContext('2d');
  if (context) {
    context.scale(sharp, sharp);
    context.translate(-box[0], -box[1]);
    draw(new Pen(context, theme));
  }
  return canvas;
}

function themeSection(heading: string, theme: Theme): HTMLElement {
  const section = element('section');
  section.style.setProperty('--ground', theme.fog);
  section.style.setProperty('--tile', theme.plains);
  section.style.setProperty('--ink', theme.ink);
  section.append(element('h1', heading));
  for (const [group, sprites] of Object.entries(SPRITE_GROUPS)) {
    const grid = element('div');
    grid.className = 'grid';
    for (const [name, sprite] of Object.entries(sprites)) {
      const figure = element('figure');
      figure.append(picture(sprite, theme), element('figcaption', title(name)));
      grid.append(figure);
    }
    section.append(element('h2', group), grid);
  }
  return section;
}

document
  .getElementById('gallery')
  ?.append(themeSection('Light theme', THEMES.light), themeSection('Dark theme', THEMES.dark));
