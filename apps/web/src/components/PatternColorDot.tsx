/**
 * Pure SVG pattern color indicator dot (zero raw div/span).
 */
export function PatternColorDot({
  color,
  active = true,
  size = 10,
}: {
  color: string;
  active?: boolean;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      aria-hidden="true"
      className="bb-pattern-dot"
    >
      {active ? (
        <>
          <circle cx="6" cy="6" r="5" fill={color} />
          <circle
            cx="6"
            cy="6"
            r="5"
            fill="none"
            stroke="var(--color-background-card)"
            strokeWidth="1.2"
            opacity="0.75"
          />
        </>
      ) : (
        <circle cx="6" cy="6" r="4.2" fill={color} opacity="0.6" />
      )}
    </svg>
  );
}
