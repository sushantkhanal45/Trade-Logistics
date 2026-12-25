import { site } from "@/config/site";
import { CategoryIcon } from "@/components/product/CategoryIcon";

const GREEN = "#144224";
const INK = "#0c2d17";
const WHITE = "#ffffff";
const GOLD = "#e9b949";

/** Its own small drawing, placed over the truck's 720 × 400 one, with its centre at x. */
function Wheel({ x }: { x: number }) {
  return (
    <svg
      viewBox="-38 -38 76 76"
      className="hero-loop hero-wheel absolute"
      style={{ left: `${((x - 38) / 720) * 100}%`, top: `${((352 - 38) / 400) * 100}%`, width: `${(76 / 720) * 100}%` }}
    >
      <circle r="38" fill="#16201a" />
      <circle r="21" fill="#e3e8e4" />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} transform={`rotate(${a})`} cy="-13" r="3.5" fill="#16201a" />
      ))}
      <circle r="5" fill="#16201a" />
    </svg>
  );
}

/**
 * The firm's container truck, facing right: a plain modern cab and a green container with the
 * firm's full English name (in both languages). Only the category line under the name changes;
 * `loadKey` replays its entrance. Decoration only, so it is hidden from screen readers.
 *
 * Everything that moves (body, wheels, category line) is a separate <svg> moved as a whole.
 * Animating a part inside one <svg> makes the browser redraw it every frame, which made slow
 * phones stutter; whole elements are moved by the graphics chip instead.
 */
export function HeroTruck({ load, loadKey }: { load?: { name: string; icon: string | null | undefined }; loadKey: number }) {
  // "Pawan International" over "Trade and Logistics".
  const words = site.name.en.split(" ");
  const lines = [words.slice(0, 2).join(" "), words.slice(2).join(" ")];

  return (
    <div aria-hidden className="relative aspect-[720/400] w-full" style={{ fontFamily: "var(--font-sans)" }}>
      <span className="absolute bottom-[0.75%] left-[2%] h-[3.5%] w-[96%] rounded-[50%] bg-[#04120a]/35" />

      <div className="hero-loop hero-bob absolute inset-0">
        <svg viewBox="0 0 720 400" className="absolute inset-0 size-full">
        {/* Chassis */}
        <rect x="14" y="306" width="660" height="18" rx="4" fill="#16201a" />
        <rect x="240" y="324" width="150" height="26" rx="6" fill="#2c3a31" />

        {/* Container */}
        <g>
          <rect x="10" y="84" width="500" height="222" rx="10" fill={GREEN} />
          <rect x="10" y="292" width="500" height="14" rx="5" fill={GOLD} />
          <circle cx="80" cy="160" r="46" fill={WHITE} />
          <image href="/brand/logo.png" x="36" y="116" width="88" height="88" />
          {lines.map((line, i) => (
            <text key={line} x="144" y={153 + i * 39} fill={WHITE} fontSize="34" fontWeight="800" letterSpacing="-0.8">
              {line}
            </text>
          ))}
        </g>

        {/* Cab */}
        <path d="M526 318V136Q526 112 550 112H630Q650 112 656 130L686 226Q690 238 690 252V306Q690 318 678 318Z" fill={WHITE} />
        <path d="M526 270H690V306Q690 318 678 318H526Z" fill={GREEN} />
        <path d="M548 144Q548 136 556 136H606V218H548Z" fill="#1f3a30" />
        <path d="M618 136H630Q636 136 638 143L662 218H618Z" fill="#1f3a30" />
        <path d="M548 200L592 136H606L548 218Z" fill={WHITE} opacity=".14" />
        <path d="M612 128V270" stroke="#d5dcd7" strokeWidth="2" />
        <rect x="584" y="236" width="18" height="5" rx="2.5" fill={INK} />
        <rect x="668" y="250" width="22" height="12" rx="5" fill={GOLD} />
        {/* Wheel arch */}
        <path d="M556 324A46 46 0 0 1 648 324Z" fill="#16201a" />
        </svg>
        {load && (
          <svg key={loadKey} viewBox="0 0 720 400" className="hero-swap absolute inset-0 size-full" color={WHITE}>
            <CategoryIcon name={load.icon} x={36} y={234} width={30} height={30} strokeWidth={2} />
            <text x="80" y="256" fill={WHITE} fontSize="20" fontWeight="600">
              {load.name}
            </text>
          </svg>
        )}
      </div>

      <Wheel x={96} />
      <Wheel x={182} />
      <Wheel x={602} />
    </div>
  );
}
