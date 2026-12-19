import { h, reducedMotion } from './dom';

// 5×7 glyphs, the classic flip-dot sign font.
const G: Record<string, string[]> = {
  '0': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '%': ['##...', '##..#', '...#.', '..#..', '.#...', '#..##', '...##'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
};

function glyph(ch: string): boolean[] {
  return [...(G[ch] ?? G[' ']).join('')].map((c) => c === '#');
}

export function textBitmap(text: string, cols: number, rows = 7, align: 'left' | 'center' | 'right' = 'center'): boolean[] {
  const bits = new Array<boolean>(cols * rows).fill(false);
  const chars = [...text];
  const width = chars.length * 6 - 1;
  let x0 = align === 'left' ? 0 : align === 'right' ? cols - width : Math.floor((cols - width) / 2);
  const top = Math.floor((rows - 7) / 2);
  for (const ch of chars) {
    const g = glyph(ch);
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 5; x++) {
        const cx = x0 + x;
        const cy = top + y;
        if (g[y * 5 + x] && cx >= 0 && cx < cols && cy >= 0 && cy < rows) bits[cy * cols + cx] = true;
      }
    }
    x0 += 6;
  }
  return bits;
}

export interface SetOptions {
  animate?: boolean;
  /** 'wave' sweeps left to right like a sign updating; 'scatter' is random. */
  pattern?: 'wave' | 'scatter';
  /** ms between columns for the wave. */
  step?: number;
}

export class DotMatrix {
  readonly el: HTMLElement;
  private dots: HTMLElement[] = [];
  private state: boolean[];

  constructor(readonly cols: number, readonly rows: number, className = '') {
    this.el = h('div', { class: `matrix ${className}`.trim(), 'aria-hidden': 'true' });
    this.el.style.setProperty('--cols', String(cols));
    this.el.style.setProperty('--rows', String(rows));
    this.state = new Array(cols * rows).fill(false);
    for (let i = 0; i < cols * rows; i++) {
      const d = h('i');
      this.dots.push(d);
      this.el.append(d);
    }
  }

  setText(text: string, opts: SetOptions & { align?: 'left' | 'center' | 'right' } = {}): void {
    this.setBits(textBitmap(text, this.cols, this.rows, opts.align), opts);
  }

  setBits(bits: boolean[], { animate = true, pattern = 'wave', step = 14 }: SetOptions = {}): void {
    const motion = animate && !reducedMotion();
    const flipMs = 150;
    for (let i = 0; i < this.dots.length; i++) {
      const on = !!bits[i];
      if (on === this.state[i]) continue;
      this.state[i] = on;
      const d = this.dots[i];
      if (!motion) {
        d.style.transitionDelay = '0ms';
        d.classList.toggle('on', on);
        continue;
      }
      const col = i % this.cols;
      const delay =
        pattern === 'wave' ? col * step + Math.random() * 40 : Math.random() * step * this.cols * 0.6;
      // The disc turns edge-on, swaps colour while invisible, then turns back.
      d.style.transitionDelay = `${Math.round(delay + flipMs / 2)}ms`;
      d.classList.toggle('on', on);
      d.animate(
        [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0.05)', offset: 0.5 }, { transform: 'scaleX(1)' }],
        { duration: flipMs, delay, easing: 'ease-in-out' },
      );
    }
  }
}
