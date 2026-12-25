import { useId } from "react";
import { DEFAULT_BOT_CUSTOMIZATION, type BotCustomization } from "../lib/config";
import type { Character, Tier } from "../types";

export type MascotAnimation = "idle" | "focus" | "paused";

interface Props {
  tier: Tier;
  character: Character;
  className?: string;
  /** Per-bot wardrobe (glasses, headphones, hoodie, aura colour). Locked look in Cooked. */
  customization?: BotCustomization;
  /** idle = breathing/blinking, focus = timer running, paused = glitch/side-eye. */
  animation?: MascotAnimation;
}

const STATE_LABEL: Record<Tier, string> = {
  bad: "Cooked — messy burnt hoodie, tired, low aura",
  mid: "Performative — stylish, sunglasses, fake busy, medium aura",
  good: "Locked In — sharp suit, confident, high aura",
};

/**
 * LOCKY — original mascot. Same character identity across all states;
 * only expression, outfit, background and aura evolve with behaviour.
 * (Cooked / Performative / Locked In — male & female variants.)
 *
 * Part 5 adds layered customisation: glasses (none / round / shades), headphones,
 * hoodie and aura colour. Customisation is visible only outside Cooked, where it's locked.
 */
export function Mascot({ tier, character, className = "", customization, animation = "idle" }: Props) {
  const uid = useId().replace(/:/g, "");
  const female = character === "female";
  const hairColor = female ? "#4a1f3d" : "#1e1b2e";
  const locked = tier === "bad";
  // Cooked bots ignore the wardrobe — the burnt look is the punishment.
  const wear = locked ? DEFAULT_BOT_CUSTOMIZATION : (customization ?? DEFAULT_BOT_CUSTOMIZATION);
  const accent = locked ? "#ff7a3d" : wear.auraColor;

  return (
    <svg
      viewBox="0 0 320 340"
      className={`mascot mascot-${tier} mascot-anim-${animation} ${className}`}
      role="img"
      aria-label={`${STATE_LABEL[tier]}. Animation: ${animation}.`}
      data-animation={animation}
      data-custom-glasses={locked ? "locked" : wear.glasses}
      data-custom-headphones={locked ? "locked" : String(wear.headphones)}
      data-custom-hoodie={locked ? "locked" : String(wear.hoodie)}
      data-custom-aura={accent}
    >
      <defs>
        {tier === "bad" && (
          <>
            <radialGradient id={`${uid}-bg`} cx="50%" cy="60%" r="55%">
              <stop offset="0%" stopColor="#ff5a2a" stopOpacity="0.75" />
              <stop offset="60%" stopColor="#a11b0a" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#1a0503" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-flame`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#ff2d1a" />
              <stop offset="60%" stopColor="#ff8a1f" />
              <stop offset="100%" stopColor="#ffd23f" />
            </linearGradient>
          </>
        )}
        {tier === "mid" && (
          <>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity="0.72" />
              <stop offset="100%" stopColor="#ff3fa4" stopOpacity="0.45" />
            </linearGradient>
            <linearGradient id={`${uid}-jacket`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8a4dff" />
              <stop offset="100%" stopColor="#5b2bc4" />
            </linearGradient>
          </>
        )}
        {tier === "good" && (
          <>
            <radialGradient id={`${uid}-bg`} cx="50%" cy="55%" r="55%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.85" />
              <stop offset="45%" stopColor="#3dffa8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#06140f" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-suit`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c2438" />
              <stop offset="100%" stopColor="#0a0f1c" />
            </linearGradient>
          </>
        )}
      </defs>

      {/* ---------- AURA BACKGROUND ---------- */}
      {tier === "bad" && (
        <g className="m-aura">
          <circle cx="160" cy="185" r="150" fill={`url(#${uid}-bg)`} />
          {/* smoke puffs */}
          <circle cx="62" cy="88" r="20" fill="#7a7a7a" opacity="0.3" className="smoke s1" />
          <circle cx="258" cy="72" r="16" fill="#8a8a8a" opacity="0.28" className="smoke s2" />
          <circle cx="282" cy="128" r="12" fill="#6b6b6b" opacity="0.25" className="smoke s1" />
          {/* flickering flames */}
          <g className="flames">
            <path d="M34 332 Q40 286 58 306 Q66 268 82 322 Q92 302 98 332 Z" fill={`url(#${uid}-flame)`} opacity="0.85" className="flame f1" />
            <path d="M222 332 Q230 292 246 310 Q255 276 270 320 Q280 300 288 332 Z" fill={`url(#${uid}-flame)`} opacity="0.8" className="flame f2" />
            <path d="M120 334 Q126 308 138 318 Q144 296 154 330 Z" fill="#ff7a1f" opacity="0.7" className="flame f3" />
            <path d="M172 334 Q178 310 190 320 Q196 300 204 332 Z" fill="#ff9a2a" opacity="0.65" className="flame f2" />
          </g>
          {/* low aura ring */}
          <circle cx="160" cy="175" r="118" fill="none" stroke="#ff5a2a" strokeWidth="2" strokeDasharray="4 10" opacity="0.45" className="aura-ring-low" />
        </g>
      )}

      {tier === "mid" && (
        <g className="m-aura">
          <circle cx="160" cy="170" r="140" fill={`url(#${uid}-bg)`} opacity="0.55" />
          <ellipse cx="70" cy="250" rx="46" ry="38" fill={accent} opacity="0.28" />
          <ellipse cx="252" cy="240" rx="50" ry="40" fill="#ff3fa4" opacity="0.22" />
          {/* medium aura ring */}
          <circle cx="160" cy="175" r="122" fill="none" stroke={accent} strokeWidth="2.5" strokeDasharray="10 8" opacity="0.6" className="aura-ring-mid" />
          {/* sparkles */}
          <path d="M60 120 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill={accent} className="spark sp1" />
          <path d="M262 150 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" fill="#fff" className="spark sp2" />
          <path d="M86 58 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#ff9df0" className="spark sp3" />
        </g>
      )}

      {tier === "good" && (
        <g className="m-aura">
          <circle cx="160" cy="170" r="150" fill={`url(#${uid}-bg)`} />
          {/* radiant rays */}
          <g className="rays" opacity="0.5">
            {Array.from({ length: 12 }).map((_, i) => (
              <path
                key={i}
                d="M160 170 L152 20 L168 20 Z"
                fill={i % 2 === 0 ? accent : "#3dffa8"}
                opacity="0.5"
                transform={`rotate(${i * 30} 160 170)`}
              />
            ))}
          </g>
          {/* high aura rings */}
          <circle cx="160" cy="175" r="118" fill="none" stroke={accent} strokeWidth="3" opacity="0.7" className="aura-ring-hi" />
          <circle cx="160" cy="175" r="130" fill="none" stroke="#3dffa8" strokeWidth="2" strokeDasharray="6 10" opacity="0.65" className="aura-ring-hi-2" />
          {/* glow particles */}
          <circle cx="52" cy="96" r="4" fill="#ffe985" className="spark sp1" />
          <circle cx="272" cy="86" r="3.5" fill="#7dffcf" className="spark sp2" />
          <circle cx="284" cy="216" r="4" fill={accent} className="spark sp3" />
          <circle cx="36" cy="214" r="3" fill="#3dffa8" className="spark sp2" />
          <path d="M64 150 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" fill="#ffe985" className="spark sp1" />
          <path d="M256 120 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#7dffcf" className="spark sp3" />
          <path d="M232 44 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#fff" className="spark sp2" />
        </g>
      )}

      {/* ---------- GROUND SHADOW ---------- */}
      <ellipse cx="160" cy="314" rx="92" ry="14" fill="#000" opacity="0.4" />

      {/* ---------- CHARACTER (same identity across states) ---------- */}
      <g className={tier === "bad" ? "char char-slump" : tier === "mid" ? "char char-mid" : "char char-confident"}>
        {/* female long hair behind body */}
        {female && (
          <path
            d="M112 118 Q98 170 106 238 Q114 256 132 242 Q126 180 134 132 Z M208 118 Q222 170 214 238 Q206 256 188 242 Q194 180 186 132 Z"
            fill={hairColor}
            stroke="#14090f"
            strokeWidth="3"
          />
        )}

        {/* ----- OUTFIT ----- */}
        {tier === "bad" && (
          <g>
            {/* messy burnt hoodie */}
            <path
              d="M96 292 Q84 232 108 204 Q132 188 160 188 Q188 188 212 204 Q236 232 224 292 Z"
              fill="#6f5b45"
              stroke="#2b2118"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* hood */}
            <path d="M118 206 Q124 176 160 176 Q196 176 202 206 Q182 194 160 194 Q138 194 118 206 Z" fill="#5a4937" stroke="#2b2118" strokeWidth="3.5" />
            {/* burnt patches */}
            <circle cx="128" cy="262" r="12" fill="#2f251c" opacity="0.85" />
            <circle cx="196" cy="246" r="9" fill="#2f251c" opacity="0.8" />
            <circle cx="178" cy="276" r="6" fill="#1f1814" opacity="0.8" />
            <path d="M118 232 l10 6 -6 8 12 2" fill="none" stroke="#2b2118" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
            {/* ash specks */}
            <circle cx="142" cy="222" r="2" fill="#d8c7b0" opacity="0.7" />
            <circle cx="204" cy="266" r="2.2" fill="#d8c7b0" opacity="0.6" />
            <circle cx="108" cy="250" r="1.8" fill="#d8c7b0" opacity="0.6" />
            {/* hoodie strings */}
            <path d="M150 206 Q148 224 152 238 M170 206 Q172 222 168 236" fill="none" stroke="#d8c7b0" strokeWidth="3" strokeLinecap="round" />
            {/* arms down (slumped) */}
            <path d="M100 230 Q84 262 90 292" fill="none" stroke="#5a4937" strokeWidth="16" strokeLinecap="round" />
            <path d="M220 230 Q236 262 230 292" fill="none" stroke="#5a4937" strokeWidth="16" strokeLinecap="round" />
          </g>
        )}

        {tier === "mid" && (
          <g>
            {/* stylish jacket */}
            <path
              d="M98 292 L110 204 Q134 190 160 190 Q186 190 210 204 L222 292 Z"
              fill={`url(#${uid}-jacket)`}
              stroke="#2a1260"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* inner tee */}
            <path d="M146 194 L160 224 L174 194 Z" fill="#fff6d8" stroke="#2a1260" strokeWidth="2.5" />
            {/* yellow lapels */}
            <path d="M128 198 L146 198 L152 244 L138 232 Z" fill="#ffd93d" stroke="#2a1260" strokeWidth="2" />
            <path d="M192 198 L174 198 L168 244 L182 232 Z" fill="#ffd93d" stroke="#2a1260" strokeWidth="2" />
            {/* sleeves */}
            <path d="M104 224 Q90 250 94 272" fill="none" stroke="#6a35e0" strokeWidth="15" strokeLinecap="round" />
            <path d="M216 224 Q232 250 236 264" fill="none" stroke="#6a35e0" strokeWidth="15" strokeLinecap="round" />
            {/* coffee cup (fake busy prop) */}
            <g className="prop">
              <rect x="224" y="262" width="24" height="32" rx="4" fill="#fff6d8" stroke="#2a1260" strokeWidth="3" />
              <rect x="222" y="258" width="28" height="8" rx="3" fill="#ffd93d" stroke="#2a1260" strokeWidth="2.5" />
              <path d="M230 250 q4 -6 0 -10 M240 248 q4 -6 0 -10" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" className="steam" />
            </g>
            {/* planner book prop */}
            <g className="prop">
              <rect x="62" y="256" width="30" height="38" rx="4" fill="#ffd93d" stroke="#2a1260" strokeWidth="3" transform="rotate(-10 77 275)" />
              <path d="M70 268 h16 M70 276 h14 M70 284 h16" stroke="#2a1260" strokeWidth="2" strokeLinecap="round" transform="rotate(-10 77 275)" />
            </g>
          </g>
        )}

        {tier === "good" && (
          <g>
            {/* sharp suit */}
            <path
              d="M96 292 L106 202 Q132 186 160 186 Q188 186 214 202 L224 292 Z"
              fill={`url(#${uid}-suit)`}
              stroke="#000"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* white shirt */}
            <path d="M140 192 L160 236 L180 192 Z" fill="#ffffff" stroke="#000" strokeWidth="2.5" />
            {/* gold lapels */}
            <path d="M126 196 L140 192 L160 236 L144 226 Z" fill="#ffd23f" stroke="#7a5b00" strokeWidth="1.5" />
            <path d="M194 196 L180 192 L160 236 L176 226 Z" fill="#ffd23f" stroke="#7a5b00" strokeWidth="1.5" />
            {/* gold tie */}
            <path d="M160 238 L168 254 L164 286 L160 292 L156 286 L152 254 Z" fill="#ffd23f" stroke="#7a5b00" strokeWidth="1.5" />
            {/* sleeves */}
            <path d="M104 222 Q92 250 96 272" fill="none" stroke="#16203a" strokeWidth="15" strokeLinecap="round" />
            <path d="M216 222 Q228 250 224 272" fill="none" stroke="#16203a" strokeWidth="15" strokeLinecap="round" />
            {/* pocket square */}
            <path d="M182 226 l8 -4 4 8 -8 3 Z" fill="#3dffa8" opacity="0.9" />
          </g>
        )}

        {/* ----- HOODIE LAYER (customisation, not available in Cooked) ----- */}
        {!locked && wear.hoodie && (
          <g className="m-hoodie">
            <path
              d="M102 216 Q110 174 160 170 Q210 174 218 216 Q198 236 160 236 Q122 236 102 216 Z"
              fill="#241d3a"
              stroke="#0b0914"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M124 210 Q160 190 196 210" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" />
            <path d="M150 224 L146 266 M170 224 L174 266" fill="none" stroke="#ece8ff" strokeWidth="4" strokeLinecap="round" />
            <circle cx="146" cy="268" r="4" fill={accent} />
            <circle cx="174" cy="268" r="4" fill={accent} />
          </g>
        )}

        {/* ----- HEAD ----- */}
        <circle cx="160" cy="132" r="50" fill="#f2c29b" stroke="#1b1b26" strokeWidth="4" />

        {/* hair */}
        {female ? (
          <g>
            <path
              d="M112 122 Q112 70 160 70 Q208 70 208 122 Q198 94 170 98 Q160 84 146 98 Q124 94 112 122 Z"
              fill={hairColor}
              stroke="#14090f"
              strokeWidth="3"
            />
            {/* bangs */}
            <path d="M132 104 Q146 84 160 96 Q174 84 190 106 Q176 92 160 104 Q146 92 132 104 Z" fill={hairColor} />
            {/* hair highlight */}
            <path d="M138 84 Q158 72 182 84" fill="none" stroke="#ff8fd0" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
            {/* earrings */}
            <circle cx="108" cy="156" r="5" fill="none" stroke="#ffd23f" strokeWidth="2.5" />
            <circle cx="212" cy="156" r="5" fill="none" stroke="#ffd23f" strokeWidth="2.5" />
          </g>
        ) : (
          <path
            d="M112 122 Q110 70 160 70 Q210 70 208 122 Q198 94 180 100 Q172 80 160 100 Q144 82 136 100 Q120 94 112 122 Z"
            fill={hairColor}
            stroke="#0b0914"
            strokeWidth="3"
          />
        )}

        {/* ----- HEADPHONES (customisation toggle; default on) ----- */}
        {wear.headphones && (
          <g className="m-headphones" transform={tier === "bad" ? "rotate(-9 160 118)" : undefined}>
            <path
              d="M106 126 Q102 72 160 68 Q218 72 214 126"
              fill="none"
              stroke="#1b1b26"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <path
              d="M106 126 Q102 72 160 68 Q218 72 214 126"
              fill="none"
              stroke={accent}
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.9"
              strokeDasharray={tier === "bad" ? "18 12" : undefined}
            />
            {/* left ear cup */}
            <rect x="94" y="120" width="20" height="40" rx="9" fill="#1b1b26" stroke={accent} strokeWidth="3" />
            {/* right ear cup */}
            <rect x="206" y="120" width="20" height="40" rx="9" fill="#1b1b26" stroke={accent} strokeWidth="3" />
          </g>
        )}

        {/* ----- FACE / EXPRESSION ----- */}
        {tier === "bad" && (
          <g>
            {/* tired half-closed eyes */}
            <path d="M130 132 q12 10 24 0" fill="none" stroke="#1b1b26" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M166 132 q12 10 24 0" fill="none" stroke="#1b1b26" strokeWidth="4.5" strokeLinecap="round" />
            {/* eyebags */}
            <path d="M132 142 q10 5 20 0 M168 142 q10 5 20 0" fill="none" stroke="#b98463" strokeWidth="2.5" strokeLinecap="round" />
            {/* wavy tired mouth */}
            <path d="M142 162 q7 -7 14 0 q7 7 14 0 q5 -5 8 0" fill="none" stroke="#1b1b26" strokeWidth="4" strokeLinecap="round" />
            {/* sweat drops */}
            <path d="M214 104 q6 10 0 14 q-6 -4 0 -14 Z" fill="#6bd6ff" className="sweat" />
            <path d="M118 92 q4 7 0 10 q-4 -3 0 -10 Z" fill="#6bd6ff" opacity="0.8" />
            {/* crooked sunglasses pushed up on hair */}
            <g transform="rotate(10 160 86)">
              <rect x="132" y="78" width="26" height="14" rx="6" fill="#1b1b26" stroke="#ff7a3d" strokeWidth="2" />
              <rect x="162" y="78" width="26" height="14" rx="6" fill="#1b1b26" stroke="#ff7a3d" strokeWidth="2" />
              <path d="M158 84 h4" stroke="#1b1b26" strokeWidth="3" />
            </g>
          </g>
        )}

        {tier !== "bad" && (
          <g>
            {/* eyewear from the bot's wardrobe */}
            {wear.glasses === "shades" && (
              <g className="m-glasses m-glasses-shades">
                <rect x={tier === "good" ? 124 : 126} y={tier === "good" ? 120 : 122} width="34" height="23" rx="9" fill="#12121c" stroke={accent} strokeWidth="3.5" />
                <rect x="162" y={tier === "good" ? 120 : 122} width="34" height="23" rx="9" fill="#12121c" stroke={accent} strokeWidth="3.5" />
                <path d="M158 131 h4" stroke={accent} strokeWidth="4" />
                <path d="M131 126 l11 9 M169 126 l11 9" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
              </g>
            )}
            {wear.glasses === "round" && (
              <g className="m-glasses m-glasses-round">
                <circle cx="142" cy="133" r="14" fill="rgba(18,18,28,0.5)" stroke={accent} strokeWidth="3.5" />
                <circle cx="178" cy="133" r="14" fill="rgba(18,18,28,0.5)" stroke={accent} strokeWidth="3.5" />
                <path d="M156 132 h8" stroke={accent} strokeWidth="3.5" />
                <path d="M136 129 l6 5 M172 129 l6 5" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
              </g>
            )}
            {wear.glasses === "none" && (
              <g className="m-eyes">
                <circle cx="142" cy="133" r="4.5" fill="#1b1b26" />
                <circle cx="178" cy="133" r="4.5" fill="#1b1b26" />
                <circle cx="143.5" cy="131.5" r="1.6" fill="#fff" />
                <circle cx="179.5" cy="131.5" r="1.6" fill="#fff" />
                <path d="M128 121 Q142 116 154 122 M166 122 Q178 116 192 121" fill="none" stroke="#1b1b26" strokeWidth="3.5" strokeLinecap="round" />
              </g>
            )}

            {/* mouth */}
            {tier === "mid" ? (
              <>
                <path d="M146 164 q16 10 30 -3" fill="none" stroke="#1b1b26" strokeWidth="4" strokeLinecap="round" />
                {female && <path d="M140 168 l-6 -4 M194 162 l6 -3" stroke="#1b1b26" strokeWidth="2.5" strokeLinecap="round" />}
              </>
            ) : (
              <>
                <path d="M138 158 q22 18 44 0" fill="#fff" stroke="#1b1b26" strokeWidth="3.5" strokeLinejoin="round" />
                <path d="M150 166 q10 5 20 0" fill="none" stroke="#1b1b26" strokeWidth="2" />
              </>
            )}
          </g>
        )}
      </g>

      {/* ----- AURA LABEL ----- */}
      <g transform="translate(160 326)">
        <rect
          x="-52"
          y="-14"
          width="104"
          height="24"
          rx="12"
          fill="#12121c"
          stroke={accent}
          strokeWidth="2.5"
        />
        <text
          textAnchor="middle"
          y="4"
          fill={accent}
          fontSize="12"
          fontWeight="900"
          fontFamily="Impact, Arial Black, sans-serif"
          letterSpacing="1.5"
        >
          {tier === "bad" ? "LOW AURA" : tier === "mid" ? "MED AURA" : "MAX AURA"}
        </text>
      </g>
    </svg>
  );
}
