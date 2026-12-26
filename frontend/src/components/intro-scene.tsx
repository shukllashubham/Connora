/** Three people: the introducer in the middle, turning to each side. */
export function IntroScene({ className = "w-full" }: { className?: string }) {
  return (
    <svg viewBox="-36 0 712 520" className={className} role="img" aria-label="One person introducing two others to each other">
      <defs>
        <clipPath id="left"><path d="M-30 520C-30 380 40 318 138 318s168 62 168 202z" /></clipPath>
        <clipPath id="right"><path d="M334 520c0-140 70-202 168-202s168 62 168 202z" /></clipPath>
        <clipPath id="mid"><path d="M150 520c0-170 72-250 170-250s170 80 170 250z" /></clipPath>
      </defs>
      <circle cx="320" cy="300" r="270" fill="#2f6a8b" />
      {/* introducer */}
      <g>
        <path d="M150 520c0-170 72-250 170-250s170 80 170 250z" fill="#f4f7fa" />
        <path clipPath="url(#mid)" d="M350 260h180v280H390c14-110 4-200-40-280z" fill="#cdd8e3" />
        <path d="M288 226h64v58c0 22-64 22-64 0z" fill="#8a4b2f" />
        <path d="M288 250c20 20 44 20 64 0v14c-20 18-44 18-64 0z" fill="#6f3a23" />
        <ellipse cx="320" cy="182" rx="58" ry="68" fill="#a55f3e" />
        <path d="M256 190c-14-80 24-112 66-112s78 30 64 112c-6-34-22-54-44-62-26 18-66 20-78 24-4 12-6 24-8 38z" fill="#111726" />
        <circle cx="320" cy="84" r="26" fill="#111726" />
        <path d="M296 208c12 16 36 16 48 0-14 4-34 4-48 0z" fill="#fff" />
        <path d="M284 284l36 46 36-46" fill="none" stroke="#215572" strokeWidth="10" strokeLinejoin="round" />
      </g>
      {/* founder */}
      <g>
        <path d="M-30 520C-30 380 40 318 138 318s168 62 168 202z" fill="#8fb9d1" />
        <path clipPath="url(#left)" d="M-40 300h110c-40 70-46 150-40 230h-90z" fill="#6d9cb8" />
        <path d="M110 276h56v52c0 22-56 22-56 0z" fill="#c98360" />
        <path d="M84 238c0-48 24-72 58-72 36 0 56 24 56 62 0 6 14 18 12 24-2 5-12 4-13 8-3 26-20 44-50 44-36 0-63-24-63-66z" fill="#e2a47f" />
        <path d="M74 246c-10-66 22-98 70-98 34 0 58 16 58 44-26 8-58 4-76-4-6 14-8 26-10 42-16-8-22 8-14 26-14 2-24 0-28-10z" fill="#47210f" />
        <path d="M160 266c12 6 24 4 32-4l-2 12c-12 6-24 4-30-8z" fill="#fff" />
        <path d="M106 326c16 24 48 24 64 0l10 6c-18 36-66 36-84 0z" fill="#e3f0f7" />
      </g>
      {/* decision maker */}
      <g>
        <path d="M334 520c0-140 70-202 168-202s168 62 168 202z" fill="#1d2740" />
        <path clipPath="url(#right)" d="M570 300h110v230h-80c6-80 0-160-30-230z" fill="#111726" />
        <path d="M474 276h56v52c0 22-56 22-56 0z" fill="#5d3322" />
        <path d="M556 238c0-48-24-72-58-72-36 0-56 24-56 62 0 6-14 18-12 24 2 5 12 4 13 8 3 26 20 44 50 44 36 0 63-24 63-66z" fill="#7a4630" />
        <path d="M566 240c8-62-22-94-68-94-34 0-56 14-58 42 22 6 56 6 78-4 8 14 8 28 10 44 14-8 22 8 14 24 12 2 20-2 24-12z" fill="#111726" />
        <path d="M480 266c-12 6-24 4-32-4l2 12c12 6 24 4 30-8z" fill="#fff" />
        <path d="M470 324l32 40 32-40 14 8-46 66-46-66z" fill="#fff" />
        <path d="M494 366h16l8 100-16 22-16-22z" fill="#8fb9d1" />
      </g>
    </svg>
  );
}
