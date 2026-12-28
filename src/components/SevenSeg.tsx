interface SevenSegProps {
  value: string;
  className?: string;
  label?: string;
}

const SEG_MAP: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
};

const SEG_POINTS: Record<string, string> = {
  a: '3,2 5,0 15,0 17,2 15,4 5,4',
  g: '3,18 5,16 15,16 17,18 15,20 5,20',
  d: '3,34 5,32 15,32 17,34 15,36 5,36',
  f: '2,3 4,5 4,15 2,17 0,15 0,5',
  b: '18,3 20,5 20,15 18,17 16,15 16,5',
  e: '2,19 4,21 4,31 2,33 0,31 0,21',
  c: '18,19 20,21 20,31 18,33 16,31 16,21',
};

export function SevenSeg({ value, className = '', label }: SevenSegProps) {
  let x = 0;
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === ':') {
      elements.push(
        <g key={`colon-${i}`}>
          <circle cx={x + 3} cy={12} r={2.5} />
          <circle cx={x + 3} cy={24} r={2.5} />
        </g>
      );
      x += 10;
    } else if (SEG_MAP[ch]) {
      const lit = SEG_MAP[ch];
      elements.push(
        <g key={`digit-${i}`} transform={`translate(${x})`}>
          {Object.keys(SEG_POINTS).map((seg) => (
            <polygon
              key={seg}
              points={SEG_POINTS[seg]}
              opacity={lit.includes(seg) ? 1 : 0.08}
            />
          ))}
        </g>
      );
      x += 24;
    }
  }

  const width = Math.max(20, x - 4);

  return (
    <svg
      viewBox={`0 0 ${width} 36`}
      role="img"
      aria-label={label || value}
      className={`fill-current max-w-full ${className}`}
    >
      {elements}
    </svg>
  );
}
