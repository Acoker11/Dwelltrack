// The split-screen layout shared by Login and Register.
//   title:    the page's one <h1>, shown above the form ("Welcome back", "Create your account")
//   children: the form and the link to the other page
//
// Wide screens (lg and up, 64rem): navy brand panel on the left, white form on the right.
// Narrow screens and 200% zoom: one column. The panel shrinks to a short band with only the
// brand and headline, and the form comes right after it, so the form is never hidden.
// Everything drawn just for looks (icon, mini cards, skyline, color stripe) is aria-hidden,
// so screen readers skip it. The brand name and headline are real text, so they are read.

// The skyline: flat rectangles, no gradients. x and width in SVG units (the viewBox is 600 wide);
// each building stands on the ground line at y = 160, so its top is at 160 - height.
const BUILDINGS = [
  { x: 0, width: 70, height: 90, fill: 'fill-primary' },
  { x: 60, width: 50, height: 130, fill: 'fill-teal' },
  { x: 105, width: 80, height: 70, fill: 'fill-rose' },
  { x: 180, width: 60, height: 140, fill: 'fill-primary' },
  { x: 235, width: 70, height: 100, fill: 'fill-teal' },
  { x: 300, width: 90, height: 60, fill: 'fill-rose' },
  { x: 385, width: 55, height: 120, fill: 'fill-primary' },
  { x: 435, width: 75, height: 85, fill: 'fill-teal' },
  { x: 505, width: 45, height: 135, fill: 'fill-rose' },
  { x: 545, width: 55, height: 95, fill: 'fill-primary' },
]

// Small amber "lit windows": [x, y] of each 8 x 10 window, all inside a building above.
const WINDOWS = [
  [12, 85], [40, 85], [12, 110],
  [72, 45], [92, 45], [72, 75], [92, 105],
  [120, 105], [150, 105], [150, 130],
  [192, 35], [215, 35], [192, 65], [215, 95],
  [250, 75], [280, 100],
  [315, 115], [345, 115], [370, 135],
  [397, 55], [420, 55], [397, 90],
  [450, 90], [480, 115],
  [515, 40], [530, 70],
  [558, 80], [580, 110],
]

export default function AuthLayout({ title, children }) {
  return (
    <div className="min-h-screen bg-surface font-body text-body text-ink lg:grid lg:grid-cols-2">
      {/* LEFT: brand panel. overflow-hidden keeps the tilted cards from causing sideways scroll. */}
      <section className="flex flex-col overflow-hidden bg-navy text-white lg:min-h-screen">
        <div className="px-6 py-6 lg:px-12 lg:pt-12">
          <p className="flex items-center gap-3 text-h2 font-bold">
            <span aria-hidden="true" className="inline-flex size-10 items-center justify-center rounded-card bg-amber">
              {/* A simple house: roof, walls and a door, in navy on the amber square. */}
              <svg viewBox="0 0 24 24" className="size-6 fill-navy">
                <path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3z" />
              </svg>
            </span>
            DwellTrack
          </p>
          {/* A <p>, not a heading: the form's title is the page's one <h1>. */}
          <p className="mt-4 text-h2 font-bold lg:mt-12 lg:text-[3rem] lg:leading-tight">
            Fix it <span className="text-amber">fast.</span> Track it <span className="text-teal">clearly.</span>
          </p>
        </div>

        {/* Two example request cards: wide screens only. Fixed tilt (no animation). The badges
            show their words, with a border, so color is not the only clue. */}
        <div aria-hidden="true" className="hidden max-w-md space-y-4 px-12 pt-4 pb-10 lg:block">
          <div className="flex -rotate-2 items-center justify-between gap-3 rounded-card bg-surface p-4 text-ink shadow-card">
            <span>Broken heater</span>
            <span className="rounded-card border-2 border-danger bg-danger-bg px-2 text-small text-danger">urgent</span>
          </div>
          <div className="ml-8 flex rotate-[1.5deg] items-center justify-between gap-3 rounded-card bg-surface p-4 text-ink shadow-card">
            <span>Leaky faucet</span>
            <span className="rounded-card border-2 border-primary bg-surface px-2 text-small text-primary">In progress</span>
          </div>
        </div>

        {/* City skyline along the bottom: wide screens only. mt-auto pushes it to the bottom. */}
        <svg aria-hidden="true" viewBox="0 0 600 160" className="mt-auto hidden h-auto w-full lg:block">
          {BUILDINGS.map((b) => (
            <rect key={b.x} x={b.x} y={160 - b.height} width={b.width} height={b.height} className={b.fill} />
          ))}
          {WINDOWS.map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="8" height="10" className="fill-amber" />
          ))}
        </svg>
      </section>

      {/* RIGHT: the form on white, under a thin 4-color stripe. */}
      <main>
        <div aria-hidden="true" className="grid h-1.5 grid-cols-4">
          <div className="bg-primary" />
          <div className="bg-teal" />
          <div className="bg-amber" />
          <div className="bg-rose" />
        </div>
        <div className="mx-auto w-full max-w-md px-6 py-section lg:py-16">
          <h1 className="mb-6 text-h1 font-bold">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  )
}
