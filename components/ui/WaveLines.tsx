// Fine flowing lines, like silk, used as a decorative background on dark and light sections.
type Props = { className?: string; color?: string };

export default function WaveLines({ className = '', color = '#22D3EE' }: Props) {
  const lines = Array.from({ length: 18 }, (_, i) => i);
  return (
    <svg className={className} viewBox="0 0 1200 400" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {lines.map((i) => (
        <path
          key={i}
          d={`M-50 ${260 + i * 4} C 200 ${120 - i * 6}, 420 ${380 + i * 3}, 640 ${220 - i * 2} S 1050 ${80 + i * 7}, 1260 ${200 + i * 3}`}
          fill="none"
          stroke={color}
          strokeWidth="1"
          strokeOpacity={0.15 + (i % 6) * 0.07}
        />
      ))}
    </svg>
  );
}
