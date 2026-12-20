import type { Application, WebGLRenderer } from 'pixi.js';
import { UPDATE_PRIORITY } from 'pixi.js';

/** A small box with frames a second, work per frame and draw calls. F3 shows and hides it. */
export function addFrameStats(
  app: Application<WebGLRenderer<HTMLCanvasElement>>,
  describe: () => string,
): void {
  const box = document.createElement('pre');
  box.className = 'frame-stats';
  box.hidden = true;
  document.body.append(box);

  const drawCalls = countDrawCalls(app.canvas);
  let started = 0;
  let frames = 0;
  let work = 0;
  let since = performance.now();

  app.ticker.add(() => void (started = performance.now()), undefined, UPDATE_PRIORITY.INTERACTION);
  app.ticker.add(
    () => {
      const now = performance.now();
      work += now - started;
      frames += 1;
      if (now - since < 500) return;
      const fps = (frames * 1000) / (now - since);
      const calls = drawCalls() / frames;
      box.textContent =
        `${fps.toFixed(0)} fps\n${(work / frames).toFixed(1)} ms a frame\n` +
        `${calls.toFixed(0)} draw calls\n${describe()}`;
      frames = 0;
      work = 0;
      since = now;
    },
    undefined,
    UPDATE_PRIORITY.UTILITY, // after drawing
  );
  addEventListener('keydown', (event) => {
    if (event.key !== 'F3') return;
    event.preventDefault(); // otherwise the browser opens its search box
    box.hidden = !box.hidden;
  });
}

/** PixiJS does not report draw calls, so this counts them. Reading the count resets it. */
function countDrawCalls(canvas: HTMLCanvasElement): () => number {
  let count = 0;
  const gl = canvas.getContext('webgl2');
  if (gl) {
    const drawElements = gl.drawElements.bind(gl);
    const drawArrays = gl.drawArrays.bind(gl);
    gl.drawElements = (...args) => {
      count += 1;
      drawElements(...args);
    };
    gl.drawArrays = (...args) => {
      count += 1;
      drawArrays(...args);
    };
  }
  return () => {
    const result = count;
    count = 0;
    return result;
  };
}
