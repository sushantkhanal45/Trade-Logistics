/**
 * Drawings for the home page's cargo section (CargoScene.tsx): a container ship, a cargo plane
 * and a quayside crane. Small, flat shapes in the site's colours; decoration only, inside a scene
 * that is hidden from screen readers. Each <svg> is moved as a whole (globals.css: .cargo-*).
 */

const GREEN = "#144224";
const INK = "#0c2d17";
const GOLD = "#e9b949";
const BRASS = "#b08a3e";
const OLIVE = "#6b8e4e";
const WHITE = "#ffffff";
const MIST = "#cfe0d2";

/** Container ship, bow to the right: a green hull, a gold stripe, stacked containers and the bridge at the stern. */
export function CargoShip() {
  // Two tiers of containers between the bridge and the bow.
  const colours = [GOLD, WHITE, OLIVE, BRASS, GOLD, OLIVE, WHITE, BRASS];
  return (
    <svg viewBox="0 0 160 60" className="block h-auto w-full">
      {/* Containers */}
      {colours.map((c, i) => (
        <rect key={`a${i}`} x={34 + i * 13} y="29" width="12" height="9" rx="1" fill={c} />
      ))}
      {colours.slice(1, 7).map((c, i) => (
        <rect key={`b${i}`} x={47 + i * 13} y="19" width="12" height="9" rx="1" fill={colours[(i + 3) % colours.length]} />
      ))}
      {/* Bridge and funnel at the stern */}
      <rect x="12" y="14" width="18" height="24" rx="1.5" fill={WHITE} />
      <rect x="14" y="18" width="14" height="3" rx="1" fill={INK} />
      <rect x="18" y="6" width="6" height="9" rx="1" fill={GREEN} />
      <rect x="18" y="6" width="6" height="2.5" fill={GOLD} />
      {/* Hull: flat stern on the left, raked bow on the right */}
      <path d="M4 38H152L158 38L148 54H14L4 44Z" fill={GREEN} />
      <path d="M8 48H152L148 54H14Z" fill={INK} />
      <path d="M5 40H154L153 42H6Z" fill={GOLD} />
    </svg>
  );
}

/** Cargo plane, nose to the right, in white so it reads on the dark green sky. */
export function CargoPlane() {
  return (
    <svg viewBox="0 0 80 30" className="block h-auto w-full">
      {/* Fuselage */}
      <path d="M8 15C8 12 11 11 15 11H62C70 11 76 13 78 15C76 17 70 19 62 19H15C11 19 8 18 8 15Z" fill={WHITE} />
      {/* Tail fin and tailplane */}
      <path d="M8 15L4 3H10L20 12Z" fill={WHITE} />
      <path d="M10 16L2 21H9L18 17Z" fill={MIST} />
      {/* Wing */}
      <path d="M34 15L48 28H54L46 15Z" fill={MIST} />
      {/* Cockpit windows and a gold stripe */}
      <path d="M68 13.5H73C74.5 14 75.5 14.5 76 15H68Z" fill={INK} />
      <rect x="14" y="16.2" width="50" height="1.4" rx=".7" fill={GOLD} />
    </svg>
  );
}

/** Quayside container crane, standing on the right-hand edge of the scene. */
export function CargoCrane() {
  return (
    <svg viewBox="0 0 70 90" className="block h-auto w-full">
      {/* Legs and cross-brace */}
      <path d="M14 90V34H20V90ZM44 90V34H50V90Z" fill={GREEN} />
      <path d="M17 60L47 40V44L17 64Z" fill={GREEN} />
      {/* Boom reaching out over the water, and the cab */}
      <rect x="0" y="28" width="70" height="6" rx="1" fill={GREEN} />
      <rect x="40" y="18" width="14" height="10" rx="1.5" fill={INK} />
      <rect x="2" y="29.5" width="66" height="1.4" fill={GOLD} />
      {/* Cable and a container on the hook */}
      <rect x="8.4" y="34" width="1.2" height="16" fill={INK} />
      <rect x="2" y="50" width="14" height="8" rx="1" fill={BRASS} />
    </svg>
  );
}
