export function PageLoader() {
  return (
    <div className="loader" role="status">
      <svg aria-hidden="true" viewBox="0 0 64 88">
        <clipPath id="loader-cup">
          <path d="M10 22h44l-5 56a6 6 0 0 1-6 5H21a6 6 0 0 1-6-5z" />
        </clipPath>
        <path d="M36 22 44 3" stroke="var(--cup-line)" strokeWidth="5" />
        <g clipPath="url(#loader-cup)">
          <rect fill="#fbe3c3" height="88" width="64" />
          <g className="loader-tea">
            <rect fill="#f38821" height="62" width="64" y="32" />
          </g>
          <circle
            className="loader-pearl"
            cx="23"
            cy="74"
            fill="#1e2d3d"
            r="5"
          />
          <circle
            className="loader-pearl"
            cx="33"
            cy="77"
            fill="#1e2d3d"
            r="5"
          />
          <circle
            className="loader-pearl"
            cx="42"
            cy="73"
            fill="#1e2d3d"
            r="5"
          />
        </g>
        <path
          d="M10 22h44l-5 56a6 6 0 0 1-6 5H21a6 6 0 0 1-6-5zM6 22h52"
          fill="none"
          stroke="var(--cup-line)"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="4"
        />
      </svg>
      <span>Loading…</span>
    </div>
  );
}
