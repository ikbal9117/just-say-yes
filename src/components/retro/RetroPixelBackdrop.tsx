import React from 'react';

interface RetroPixelBackdropProps {
  compact?: boolean;
  celebrating?: boolean;
}

const SPARKLES = [
  { left: '7%', top: '11%', delay: '0s', size: 10 },
  { left: '19%', top: '22%', delay: '0.7s', size: 8 },
  { left: '84%', top: '13%', delay: '0.4s', size: 12 },
  { left: '91%', top: '27%', delay: '1.2s', size: 8 },
  { left: '34%', top: '8%', delay: '1.5s', size: 8 },
  { left: '68%', top: '9%', delay: '0.9s', size: 10 },
  { left: '12%', top: '42%', delay: '1.8s', size: 8 },
  { left: '88%', top: '44%', delay: '0.3s', size: 10 },
];

const FLOATING_HEARTS = [
  { left: '6%', top: '26%', delay: '0s', scale: 1 },
  { left: '90%', top: '34%', delay: '0.8s', scale: 0.9 },
  { left: '14%', top: '60%', delay: '1.4s', scale: 0.85 },
  { left: '84%', top: '58%', delay: '0.4s', scale: 1 },
  { left: '24%', top: '16%', delay: '1.1s', scale: 0.75 },
  { left: '75%', top: '18%', delay: '1.7s', scale: 0.8 },
];

function PixelHeartSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 11 10"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Crimson pixel outline */}
      <path
        d="M2 0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1V1h1V0z"
        fill="#9D174D"
      />
      {/* Pastel pink fill */}
      <path
        d="M2 1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V2h1V1z"
        fill="#FF6BAE"
      />
      {/* Highlight pixel */}
      <rect x="2" y="2" width="1" height="1" fill="#FFF1F7" />
      <rect x="3" y="2" width="1" height="1" fill="#FFD6E8" />
    </svg>
  );
}

function PixelStarSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 7 7"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="3" y="0" width="1" height="7" fill="#FFFDF5" />
      <rect x="0" y="3" width="7" height="1" fill="#FFFDF5" />
      <rect x="2" y="2" width="3" height="3" fill="#FFF5C4" />
      <rect x="3" y="3" width="1" height="1" fill="#FFFFFF" />
    </svg>
  );
}

export const RetroPixelBackdrop: React.FC<RetroPixelBackdropProps> = ({
  compact = false,
  celebrating = false,
}) => {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      style={{
        background:
          'linear-gradient(180deg, #FFE4F2 0%, #FFC2DF 38%, #FF96C7 70%, #FF77B4 100%)',
      }}
      aria-hidden="true"
    >
      {/* Soft pixel-stepped sunset glow orb behind skyline */}
      <div
        className="absolute left-1/2 -translate-x-1/2 rounded-full opacity-55"
        style={{
          bottom: compact ? '14%' : '18%',
          width: compact ? '210px' : '340px',
          height: compact ? '210px' : '340px',
          background:
            'radial-gradient(circle, rgba(255,245,220,0.95) 0%, rgba(255,214,232,0.6) 45%, rgba(255,150,199,0) 72%)',
        }}
      />

      {/* Twinkling 8-bit pixel stars */}
      {SPARKLES.map((s, idx) => (
        <div
          key={`star-${idx}`}
          className="animate-pixel-twinkle absolute"
          style={{
            left: s.left,
            top: s.top,
            width: compact ? Math.max(7, s.size - 2) : s.size,
            height: compact ? Math.max(7, s.size - 2) : s.size,
            animationDelay: s.delay,
          }}
        >
          <PixelStarSvg className="h-full w-full" />
        </div>
      ))}

      {/* Floating 8-bit pixel hearts */}
      {FLOATING_HEARTS.slice(0, celebrating ? 6 : 4).map((h, idx) => (
        <div
          key={`heart-${idx}`}
          className="animate-pixel-heart absolute opacity-85"
          style={{
            left: h.left,
            top: h.top,
            width: `${(compact ? 18 : 24) * h.scale}px`,
            height: `${(compact ? 16 : 22) * h.scale}px`,
            animationDelay: h.delay,
          }}
        >
          <PixelHeartSvg className="h-full w-full" />
        </div>
      ))}

      {/* Top corner fluffy 8-bit clouds */}
      <svg
        viewBox="0 0 80 32"
        className={`absolute top-3 left-2 opacity-90 ${
          compact ? 'w-20' : 'w-28 sm:w-36'
        }`}
        shapeRendering="crispEdges"
      >
        <path
          d="M12 24h56v-6h-6v-6h-8V6H38v4h-8V8H18v6h-6v10z"
          fill="#FFF4FA"
        />
        <path d="M12 24h56v-4H12v4z" fill="#FFD6E8" />
        <path d="M22 10h12v4H22v-4zm20-2h10v4H42V8z" fill="#FFFFFF" />
      </svg>

      <svg
        viewBox="0 0 80 32"
        className={`absolute top-5 right-2 opacity-90 ${
          compact ? 'w-20' : 'w-28 sm:w-36'
        }`}
        shapeRendering="crispEdges"
      >
        <path
          d="M10 24h60v-6h-6v-8H52V6H34v6H20v6H10v6z"
          fill="#FFF4FA"
        />
        <path d="M10 24h60v-4H10v4z" fill="#FFD6E8" />
        <path d="M36 8h12v4H36V8zm-14 8h10v3H22v-3z" fill="#FFFFFF" />
      </svg>

      {/* Bottom 8-bit Sunset City Skyline + Pink Pixel Hills + Pixel Clouds + Flowers */}
      <svg
        viewBox="0 0 320 96"
        preserveAspectRatio="xMidYMax slice"
        className={`absolute inset-x-0 bottom-0 w-full ${
          compact ? 'h-28' : 'h-36 sm:h-44 md:h-48'
        }`}
        shapeRendering="crispEdges"
      >
        {/* Distant pixel sunset city silhouette */}
        <g fill="#E05C9A" opacity="0.65">
          <rect x="18" y="34" width="14" height="46" />
          <rect x="22" y="28" width="6" height="6" />
          <rect x="34" y="42" width="16" height="38" />
          <rect x="54" y="26" width="18" height="54" />
          <rect x="60" y="20" width="6" height="6" />
          <rect x="74" y="38" width="14" height="42" />
          <rect x="92" y="46" width="18" height="34" />
          <rect x="128" y="32" width="16" height="48" />
          <rect x="148" y="24" width="20" height="56" />
          <rect x="154" y="18" width="8" height="6" />
          <rect x="172" y="38" width="16" height="42" />
          <rect x="206" y="44" width="14" height="36" />
          <rect x="224" y="30" width="18" height="50" />
          <rect x="246" y="22" width="18" height="58" />
          <rect x="252" y="16" width="6" height="6" />
          <rect x="268" y="36" width="16" height="44" />
          <rect x="288" y="42" width="14" height="38" />
        </g>

        {/* Warm pixel city lights */}
        <g fill="#FFF1F7" opacity="0.75">
          <rect x="22" y="40" width="2" height="2" />
          <rect x="26" y="46" width="2" height="2" />
          <rect x="58" y="32" width="2" height="2" />
          <rect x="64" y="32" width="2" height="2" />
          <rect x="58" y="38" width="2" height="2" />
          <rect x="64" y="44" width="2" height="2" />
          <rect x="152" y="30" width="2" height="2" />
          <rect x="158" y="30" width="2" height="2" />
          <rect x="152" y="36" width="2" height="2" />
          <rect x="162" y="42" width="2" height="2" />
          <rect x="228" y="36" width="2" height="2" />
          <rect x="234" y="42" width="2" height="2" />
          <rect x="250" y="28" width="2" height="2" />
          <rect x="256" y="34" width="2" height="2" />
          <rect x="272" y="42" width="2" height="2" />
        </g>

        {/* Back pixel hill (deep pastel rose) */}
        <path
          d="M0 64h24v-4h28v-4h36v4h24v4h32v-6h36v-4h40v4h28v6h24v-4h28v-4h20v44H0V64z"
          fill="#F06AA9"
        />

        {/* Mid pixel hill (bright blush pink) */}
        <path
          d="M0 72h32v-4h40v-4h32v4h28v4h44v-4h36v-4h40v4h32v4h36v24H0V72z"
          fill="#FF8BC2"
        />

        {/* Foreground pixel meadow */}
        <path
          d="M0 82h64v-4h56v4h80v-4h60v4h60v14H0V82z"
          fill="#FFA9D3"
        />

        {/* Bottom-left chunky 8-bit pixel cloud bank */}
        <path
          d="M0 74h16v4h14v4h16v6h10v8H0V74z"
          fill="#FFF4FA"
        />
        <path d="M0 84h48v4h8v8H0V84z" fill="#FFE0EF" />

        {/* Bottom-right chunky 8-bit pixel cloud bank */}
        <path
          d="M320 72h-18v4h-16v4h-14v6h-10v10h58V72z"
          fill="#FFF4FA"
        />
        <path d="M320 84h-50v4h-8v8h58V84z" fill="#FFE0EF" />

        {/* Cute 8-bit pixel flowers along bottom meadow */}
        {[
          { x: 64, y: 84, petal: '#FFFDF7', center: '#FACC15' },
          { x: 96, y: 86, petal: '#FFE4F2', center: '#E11D48' },
          { x: 148, y: 85, petal: '#FFFDF7', center: '#F43F5E' },
          { x: 186, y: 87, petal: '#FFF1F7', center: '#FACC15' },
          { x: 224, y: 84, petal: '#FFFDF7', center: '#E11D48' },
          { x: 250, y: 87, petal: '#FFE4F2', center: '#FACC15' },
        ].map((f, idx) => (
          <g key={`flower-${idx}`}>
            {/* Stem */}
            <rect x={f.x + 2} y={f.y + 4} width="2" height="5" fill="#4ADE80" />
            <rect x={f.x} y={f.y + 6} width="2" height="2" fill="#22C55E" />
            {/* Petals */}
            <rect x={f.x + 2} y={f.y} width="2" height="2" fill={f.petal} />
            <rect x={f.x} y={f.y + 2} width="2" height="2" fill={f.petal} />
            <rect x={f.x + 4} y={f.y + 2} width="2" height="2" fill={f.petal} />
            <rect x={f.x + 2} y={f.y + 4} width="2" height="2" fill={f.petal} />
            {/* Center */}
            <rect x={f.x + 2} y={f.y + 2} width="2" height="2" fill={f.center} />
          </g>
        ))}
      </svg>
    </div>
  );
};
