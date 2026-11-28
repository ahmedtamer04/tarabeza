// Generates nice-looking SVG pictures for the demo venues so the app works with no photo hosting.
export const dynamic = 'force-dynamic';

const THEMES = {
  nile: ['#0f5c63', '#2aa6a0', '🌊'], pyramids: ['#b9702f', '#f3c77a', '🔺'], cafe: ['#5e3b1f', '#d9a066', '☕'],
  koshary: ['#a63a26', '#f0a35e', '🍲'], brunch: ['#47813f', '#e8d27a', '🍳'], lebanese: ['#6f2a35', '#e0a96d', '🥙'],
  grill: ['#33241f', '#b8473a', '🥩'], burger: ['#b83226', '#f4b942', '🍔'], lounge: ['#2a1a4a', '#d1478c', '🍸'],
  sea: ['#0b6e99', '#7fd6e8', '🏖️'], seafood: ['#0a5a78', '#6fc7b8', '🦐'], khan: ['#6e4219', '#e1b867', '🕌'],
  sushi: ['#1b2836', '#e66b5b', '🍣'], pizza: ['#b02d27', '#f2c16b', '🍕'], shisha: ['#392a58', '#e08a4a', '💨'],
  dessert: ['#9b3b66', '#f3b6c8', '🍰'],
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

export async function GET(req, ctx) {
  const { theme } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const v = Math.max(1, Math.min(9, Number.parseInt(sp.get('v') || '1', 10) || 1));
  let svg;
  if (theme === 'menu') {
    const name = esc((sp.get('n') || 'Menu').slice(0, 40));
    const lines = Array.from({ length: 11 }, (_, i) => {
      const y = 190 + i * 38;
      const w = 120 + ((i * 53 + v * 31) % 120);
      return `<rect x="110" y="${y}" width="${w}" height="9" rx="4" fill="#8a7a63" opacity=".55"/><rect x="${620 - 60 - (i % 3) * 8}" y="${y}" width="60" height="9" rx="4" fill="#8a7a63" opacity=".75"/>`;
    }).join('');
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="#e9dfcc"/>
      <rect x="70" y="40" width="660" height="520" rx="10" fill="#fbf6ea" stroke="#cdbf9f" stroke-width="3"/>
      <text x="400" y="110" text-anchor="middle" font-family="Georgia,serif" font-size="38" fill="#4a3b25">${name}</text>
      <text x="400" y="150" text-anchor="middle" font-family="Georgia,serif" font-size="20" letter-spacing="6" fill="#8a7a63">MENU · ${v}</text>${lines}</svg>`;
  } else {
    const [c1, c2, emoji] = THEMES[theme] || THEMES.cafe;
    const angle = [0, 1, 0.3, 0.8, 0.1, 0.6, 0.9, 0.4, 0.2][v - 1];
    const cx = 160 + ((v * 97) % 480);
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs>
      <linearGradient id="g" x1="0" y1="${angle}" x2="1" y2="${1 - angle}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
      <rect width="800" height="600" fill="url(#g)"/>
      <circle cx="${cx}" cy="${120 + (v % 3) * 40}" r="${90 + v * 6}" fill="#fff" opacity=".10"/>
      <circle cx="${700 - (cx % 300)}" cy="470" r="150" fill="#000" opacity=".08"/>
      <path d="M0 470 Q 200 ${410 + v * 8} 400 470 T 800 470 V600 H0Z" fill="#fff" opacity=".13"/>
      <path d="M0 520 Q 220 ${470 - v * 6} 450 520 T 800 510 V600 H0Z" fill="#000" opacity=".16"/>
      <text x="400" y="360" text-anchor="middle" font-size="190">${emoji}</text></svg>`;
  }
  return new Response(svg, {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
  });
}
