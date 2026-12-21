import type { Theme } from '../../theme.ts';

/** Simple shapes in map units, with 0,0 at the point where the sprite stands. */
export class Pen {
  readonly c: CanvasRenderingContext2D;
  readonly t: Theme;

  constructor(context: CanvasRenderingContext2D, theme: Theme) {
    this.c = context;
    this.t = theme;
    context.lineCap = 'round';
    context.lineJoin = 'round';
  }

  circle(ink: string, x: number, y: number, radius: number): void {
    this.ellipse(ink, x, y, radius, radius);
  }

  ellipse(ink: string, x: number, y: number, rx: number, ry: number, turn = 0): void {
    this.c.beginPath();
    this.c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    this.#fill(ink);
  }

  rect(ink: string, x: number, y: number, width: number, height: number, corner = 0): void {
    this.c.beginPath();
    this.c.roundRect(x, y, width, height, corner);
    this.#fill(ink);
  }

  /** A filled shape from x, y, x, y, ... */
  shape(ink: string, ...points: number[]): void {
    this.#path(points);
    this.c.closePath();
    this.#fill(ink);
  }

  line(ink: string, width: number, ...points: number[]): void {
    this.#path(points);
    this.#stroke(ink, width);
  }

  /** A curve from the first point to the last, pulled toward the middle one. */
  curve(ink: string, width: number, ...p: [number, number, number, number, number, number]): void {
    this.c.beginPath();
    this.c.moveTo(p[0], p[1]);
    this.c.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    this.#stroke(ink, width);
  }

  ring(ink: string, width: number, x: number, y: number, radius: number): void {
    this.c.beginPath();
    this.c.arc(x, y, radius, 0, Math.PI * 2);
    this.#stroke(ink, width);
  }

  /** A filled shape with curves, written as SVG path data. */
  path(ink: string, data: string): void {
    this.c.fillStyle = ink;
    this.c.fill(new Path2D(data));
  }

  /** Light that fades out from 0,0. The colour is three numbers, as in `255,170,70`. */
  glow(colour: string, strength: number, radius: number, inner = 0): void {
    const light = this.c.createRadialGradient(0, 0, inner, 0, 0, radius);
    light.addColorStop(0, `rgba(${colour},${strength})`);
    light.addColorStop(1, `rgba(${colour},0)`);
    this.c.fillStyle = light;
    this.c.beginPath();
    this.c.arc(0, 0, radius, 0, Math.PI * 2);
    this.c.fill();
  }

  #path(points: number[]): void {
    this.c.beginPath();
    for (let i = 0; i + 1 < points.length; i += 2) {
      this.c.lineTo(points[i] as number, points[i + 1] as number);
    }
  }

  #fill(ink: string): void {
    this.c.fillStyle = ink;
    this.c.fill();
  }

  #stroke(ink: string, width: number): void {
    this.c.strokeStyle = ink;
    this.c.lineWidth = width;
    this.c.stroke();
  }
}
