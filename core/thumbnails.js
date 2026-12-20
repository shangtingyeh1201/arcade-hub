/**
 * 全平台小遊戲專屬「16:9 實機畫面感」精美 SVG 封面生成器
 * 100% 本地向量程式繪製（無外部圖片連結），支援 4K/Retina 銳利顯示。
 */

const THUMB_SCENES = {
  'ns-stairs': `
    <defs>
      <linearGradient id="g-ns-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <rect width="320" height="180" fill="url(#g-ns-bg)"/>
    <rect x="0" y="0" width="22" height="180" fill="#334155"/>
    <rect x="298" y="0" width="22" height="180" fill="#334155"/>
    <polygon points="22,0 34,14 46,0 58,14 70,0 82,14 94,0 106,14 118,0 130,14 142,0 154,14 166,0 178,14 190,0 202,14 214,0 226,14 238,0 250,14 262,0 274,14 286,0 298,14 298,0" fill="#cbd5e1"/>
    <rect x="50" y="54" width="84" height="12" rx="4" fill="#3b82f6"/>
    <rect x="54" y="56" width="76" height="3" fill="#93c5fd"/>
    <rect x="182" y="92" width="88" height="12" rx="6" fill="#334155" stroke="#f59e0b" stroke-width="2"/>
    <text x="226" y="102" fill="#fde047" font-size="10" font-weight="bold" text-anchor="middle">▸ ▸ ▸ ▸</text>
    <rect x="116" y="130" width="88" height="7" rx="3" fill="#22c55e"/>
    <polyline points="130,144 142,136 178,144 190,136" fill="none" stroke="#94a3b8" stroke-width="2"/>
    <rect x="44" y="156" width="76" height="9" rx="3" fill="#475569"/>
    <polygon points="48,156 56,146 64,156 72,146 80,156 88,146 96,156 104,146 112,156" fill="#e2e8f0"/>
    <g transform="translate(160,112)">
      <rect x="-8" y="4" width="16" height="8" rx="2" fill="#2563eb"/>
      <rect x="-9" y="-5" width="18" height="10" rx="3" fill="#ef4444"/>
      <rect x="-8" y="-2" width="16" height="2.5" fill="#ffffff"/>
      <circle cx="0" cy="-11" r="8" fill="#fed7aa"/>
      <path d="M-8,-12 A8,8 0 0,1 8,-12 Z" fill="#dc2626"/>
      <rect x="-1" y="-14" width="11" height="3" fill="#dc2626"/>
      <circle cx="0" cy="-10" r="1.4" fill="#0f172a"/><circle cx="4.5" cy="-10" r="1.4" fill="#0f172a"/>
    </g>
    <text x="288" y="34" fill="#facc15" font-size="12" font-weight="bold" font-family="monospace" text-anchor="end">B042F</text>
  `,
  'happy-aquarium': `
    <defs>
      <linearGradient id="g-aq-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0284c7"/>
        <stop offset="65%" stop-color="#0369a1"/>
        <stop offset="100%" stop-color="#0c4a6e"/>
      </linearGradient>
    </defs>
    <rect width="320" height="180" fill="url(#g-aq-bg)"/>
    <path d="M0,152 Q80,140 160,150 T320,148 L320,180 L0,180 Z" fill="#f59e0b" opacity="0.88"/>
    <path d="M26,158 Q36,118 28,96 Q44,120 40,158 Z" fill="#10b981"/>
    <path d="M276,156 Q266,114 282,88 Q292,118 288,156 Z" fill="#14b8a6"/>
    <circle cx="62" cy="48" r="5" fill="#bae6fd" opacity="0.55"/>
    <circle cx="72" cy="30" r="3.5" fill="#e0f2fe" opacity="0.65"/>
    <circle cx="254" cy="42" r="4.5" fill="#bae6fd" opacity="0.5"/>
    <g transform="translate(112,86)">
      <polygon points="-32,0 -48,-14 -48,14" fill="#fb923c"/>
      <ellipse cx="0" cy="0" rx="34" ry="19" fill="#f97316"/>
      <path d="M-8,-18 Q-2,0 -8,18 L2,18 Q8,0 2,-18 Z" fill="#ffffff"/>
      <path d="M12,-14 Q16,0 12,14 L18,12 Q22,0 18,-12 Z" fill="#ffffff"/>
      <circle cx="21" cy="-4" r="3.2" fill="#0f172a"/><circle cx="22" cy="-5" r="1.2" fill="#ffffff"/>
    </g>
    <g transform="translate(216,64) scale(0.8)">
      <polygon points="28,0 44,-12 44,12" fill="#facc15"/>
      <ellipse cx="0" cy="0" rx="30" ry="17" fill="#38bdf8"/>
      <path d="M-12,-14 Q4,-6 14,0 Q4,8 -12,14" fill="#1d4ed8"/>
      <circle cx="-18" cy="-4" r="3" fill="#0f172a"/><circle cx="-19" cy="-5" r="1.1" fill="#ffffff"/>
    </g>
    <polygon points="164,132 174,142 164,154 154,142" fill="#f472b6" stroke="#fdf2f8" stroke-width="1.5"/>
    <polygon points="196,138 204,146 196,156 188,146" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.5"/>
  `,
  'night-elevator': `
    <rect width="320" height="180" fill="#2b3136"/>
    <rect x="84" y="20" width="152" height="160" fill="#101a1c"/>
    <polygon points="84,180 236,180 190,104 130,104" fill="#34413c"/>
    <rect x="130" y="44" width="60" height="60" fill="#1c2a2b"/><rect x="146" y="42" width="28" height="9" fill="#1c8a55"/>
    <circle cx="160" cy="96" r="58" fill="#fff1c2" opacity="0.2"/>
    <path d="M136 180 L140 116 Q160 98 180 116 L184 180 Z" fill="#c9c3b4"/>
    <path d="M138 128 Q134 58 160 56 Q186 58 182 128 Z" fill="#08090b"/>
    <ellipse cx="160" cy="86" rx="15" ry="19" fill="#c9cdbf"/>
    <circle cx="154" cy="84" r="4.4" fill="#020203"/><circle cx="166" cy="84" r="4.4" fill="#020203"/>
    <rect x="84" y="20" width="24" height="160" fill="#707a7e"/><rect x="212" y="20" width="24" height="160" fill="#707a7e"/>
    <rect x="134" y="3" width="52" height="15" rx="3" fill="#0a0405"/><text x="160" y="15" text-anchor="middle" font-size="12" font-weight="bold" font-family="monospace" fill="#ff4335">4F</text>
    <circle cx="42" cy="48" r="23" fill="#b5691f"/><circle cx="42" cy="48" r="19" fill="#59686a"/>
    <rect x="264" y="40" width="30" height="76" fill="#c99a2e"/><path d="M270 54 H288 M279 48 V106 M271 70 Q294 78 271 90" stroke="#8f1d16" stroke-width="3" fill="none"/>
  `,
  'boba-merge': `
    <rect width="320" height="180" fill="#f6d3ad"/>
    <polygon points="76,26 92,170 228,170 244,26" fill="#fffaf0"/>
    <circle cx="128" cy="134" r="35" fill="#fcd34d"/><path d="M97,118 A35,35 0 0,1 159,118 Z" fill="#92400e"/>
    <circle cx="194" cy="138" r="31" fill="#7fb850"/>
    <circle cx="166" cy="88" r="22" fill="#fb9b3c"/><circle cx="208" cy="88" r="18" fill="#a78bda"/>
    <circle cx="118" cy="82" r="16" fill="#b4233a"/><circle cx="160" cy="40" r="13" fill="#3b1d0f"/>
    <g fill="#2b1408"><circle cx="118" cy="134" r="3.4"/><circle cx="138" cy="134" r="3.4"/><circle cx="185" cy="138" r="3"/><circle cx="203" cy="138" r="3"/><circle cx="159" cy="88" r="2.4"/><circle cx="173" cy="88" r="2.4"/><circle cx="202" cy="88" r="2"/><circle cx="214" cy="88" r="2"/></g>
    <path d="M76,26 L92,170 L228,170 L244,26" fill="none" stroke="#b45309" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
  `,
  'night-mouse': `
    <rect width="320" height="180" fill="#312e81"/>
    <g><circle cx="130" cy="16" r="8" fill="#facc15"/><circle cx="180" cy="18" r="8" fill="#f43f5e"/><circle cx="230" cy="16" r="8" fill="#facc15"/></g>
    <g fill="#94a3b8"><rect x="66" y="72" width="68" height="76" rx="32"/><circle cx="72" cy="74" r="17"/><circle cx="128" cy="74" r="17"/></g>
    <g fill="#f9a8d4"><circle cx="72" cy="74" r="9"/><circle cx="128" cy="74" r="9"/></g>
    <circle cx="88" cy="100" r="5" fill="#1e293b"/><circle cx="112" cy="100" r="5" fill="#1e293b"/><circle cx="100" cy="112" r="4.5" fill="#ec4899"/>
    <g fill="#f59e0b"><rect x="196" y="76" width="66" height="72" rx="30"/><polygon points="198,96 198,56 222,80"/><polygon points="260,96 260,56 236,80"/></g>
    <circle cx="217" cy="104" r="5" fill="#1e293b"/><circle cx="241" cy="104" r="5" fill="#1e293b"/><rect x="196" y="126" width="66" height="8" fill="#dc2626"/>
    <rect x="44" y="138" width="112" height="32" rx="12" fill="#d97706"/><rect x="172" y="138" width="112" height="32" rx="12" fill="#d97706"/>
    <g transform="rotate(24 152 54)"><rect x="148" y="52" width="8" height="46" fill="#78350f"/><rect x="122" y="34" width="60" height="28" rx="8" fill="#ef4444"/></g>
  `,
  'goldfish-scoop': `
    <rect width="320" height="180" fill="#7c2d12"/>
    <rect x="14" y="30" width="292" height="138" rx="18" fill="#0e7490" stroke="#38bdf8" stroke-width="4"/>
    <g fill="none" stroke="#67e8f9" stroke-width="2" opacity="0.4"><ellipse cx="80" cy="130" rx="34" ry="10"/><ellipse cx="256" cy="64" rx="30" ry="9"/></g>
    <g fill="#f97316"><ellipse cx="78" cy="78" rx="22" ry="11"/><polygon points="58,78 38,64 38,92"/><ellipse cx="256" cy="130" rx="22" ry="11"/><polygon points="276,130 296,116 296,144"/></g>
    <g fill="#facc15"><ellipse cx="166" cy="98" rx="20" ry="10"/><polygon points="148,98 130,86 130,110"/></g>
    <circle cx="92" cy="75" r="2.6" fill="#0f172a"/><circle cx="242" cy="127" r="2.6" fill="#0f172a"/><circle cx="179" cy="95" r="2.6" fill="#0f172a"/>
    <line x1="194" y1="126" x2="236" y2="172" stroke="#f43f5e" stroke-width="10" stroke-linecap="round"/>
    <circle cx="164" cy="98" r="40" fill="#ffffff" fill-opacity="0.35" stroke="#f43f5e" stroke-width="6"/>
    <g><circle cx="50" cy="14" r="9" fill="#ef4444"/><circle cx="124" cy="14" r="9" fill="#facc15"/><circle cx="198" cy="14" r="9" fill="#ef4444"/><circle cx="272" cy="14" r="9" fill="#facc15"/></g>
  `,
  'soft-serve': `
    <rect width="320" height="180" fill="url(#g-soft)"/>
    <defs><linearGradient id="g-soft" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312e81"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs>
    <rect x="115" y="10" width="90" height="24" rx="6" fill="#cbd5e1"/>
    <polygon points="145,34 175,34 168,48 152,48" fill="#94a3b8"/>
    <line x1="65" y1="68" x2="255" y2="68" stroke="#4ade80" stroke-width="2" stroke-dasharray="6 4"/>
    <ellipse cx="160" cy="108" rx="44" ry="13" fill="#fbcfe8" stroke="#db2777" stroke-width="2"/>
    <ellipse cx="160" cy="95" rx="36" ry="12" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
    <ellipse cx="160" cy="82" rx="26" ry="11" fill="#fbcfe8" stroke="#db2777" stroke-width="2"/>
    <ellipse cx="160" cy="70" rx="16" ry="9" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
    <polygon points="122,116 198,116 160,174" fill="#d97706" stroke="#92400e" stroke-width="2.5"/>
    <circle cx="145" cy="92" r="2.5" fill="#38bdf8"/><circle cx="172" cy="84" r="2.5" fill="#4ade80"/><circle cx="155" cy="74" r="2.5" fill="#f43f5e"/>
    <text x="242" y="64" fill="#4ade80" font-size="11" font-weight="bold" font-family="monospace">3.5 圈!</text>
  `,
  'candy-crush': `
    <rect width="320" height="180" fill="#17153b"/>
    <rect x="64" y="18" width="192" height="144" rx="10" fill="#0f172a" stroke="#a855f7" stroke-width="2"/>
    <circle cx="96" cy="48" r="14" fill="#f43f5e"/><rect x="128" y="34" width="28" height="28" rx="7" fill="#22c55e"/><polygon points="190,33 204,48 190,63 176,48" fill="#38bdf8"/><circle cx="232" cy="48" r="14" fill="#facc15"/>
    <rect x="82" y="76" width="28" height="28" rx="7" fill="#f97316"/><circle cx="142" cy="90" r="14" fill="#f43f5e"/><circle cx="190" cy="90" r="14" fill="#f43f5e"/><circle cx="232" cy="90" r="14" fill="#f43f5e"/>
    <rect x="124" y="86" width="124" height="8" rx="4" fill="#ffffff" opacity="0.7"/>
    <polygon points="96,118 110,133 96,148 82,133" fill="#38bdf8"/><circle cx="142" cy="133" r="14" fill="#a855f7"/><circle cx="190" cy="133" r="14" fill="#facc15"/><rect x="218" y="119" width="28" height="28" rx="7" fill="#22c55e"/>
    <text x="160" y="94" text-anchor="middle" fill="#facc15" font-size="15" font-weight="900" font-family="sans-serif">SWEET! +180</text>
  `,
  'tetris': `
    <rect width="320" height="180" fill="#090d16"/>
    <rect x="92" y="12" width="136" height="156" fill="#0f172a" stroke="#334155" stroke-width="2"/>
    <g fill="#38bdf8"><rect x="116" y="36" width="18" height="18" rx="2"/><rect x="136" y="36" width="18" height="18" rx="2"/><rect x="156" y="36" width="18" height="18" rx="2"/><rect x="176" y="36" width="18" height="18" rx="2"/></g>
    <g fill="#a855f7"><rect x="136" y="96" width="18" height="18" rx="2"/><rect x="116" y="116" width="18" height="18" rx="2"/><rect x="136" y="116" width="18" height="18" rx="2"/><rect x="156" y="116" width="18" height="18" rx="2"/></g>
    <g fill="#facc15"><rect x="96" y="136" width="18" height="18" rx="2"/><rect x="116" y="136" width="18" height="18" rx="2"/><rect x="96" y="150" width="18" height="16" rx="2"/><rect x="116" y="150" width="18" height="16" rx="2"/></g>
    <g fill="#22c55e"><rect x="156" y="136" width="18" height="18" rx="2"/><rect x="176" y="136" width="18" height="18" rx="2"/><rect x="176" y="150" width="18" height="16" rx="2"/><rect x="196" y="150" width="18" height="16" rx="2"/></g>
    <rect x="240" y="20" width="60" height="46" rx="6" fill="#172033" stroke="#38bdf8"/><text x="270" y="34" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="monospace">NEXT</text><rect x="256" y="42" width="28" height="12" rx="2" fill="#f97316"/>
  `,
  'fc-bubble-bobble': `
    <rect width="320" height="180" fill="#000000"/>
    <rect x="14" y="14" width="292" height="12" fill="#36c924"/><rect x="14" y="154" width="292" height="12" fill="#36c924"/>
    <rect x="14" y="14" width="12" height="152" fill="#36c924"/><rect x="294" y="14" width="12" height="152" fill="#36c924"/>
    <rect x="64" y="66" width="192" height="10" fill="#36c924"/><rect x="44" y="114" width="100" height="10" fill="#36c924"/><rect x="176" y="114" width="100" height="10" fill="#36c924"/>
    <rect x="52" y="132" width="22" height="22" rx="4" fill="#22c55e"/><rect x="62" y="136" width="6" height="6" fill="#fff"/>
    <circle cx="116" cy="138" r="14" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="2.5"/>
    <circle cx="164" cy="96" r="16" fill="rgba(34,197,94,0.25)" stroke="#22c55e" stroke-width="2.5"/>
    <rect x="155" y="87" width="18" height="18" rx="3" fill="#f97316"/>
    <circle cx="222" cy="48" r="14" fill="rgba(250,204,21,0.28)" stroke="#facc15" stroke-width="2.5"/>
    <text x="222" y="53" text-anchor="middle" fill="#facc15" font-size="13" font-weight="bold" font-family="monospace">E</text>
  `,
  'bubble-bobble': `
    <rect width="320" height="180" fill="#0f172a"/>
    <circle cx="90" cy="34" r="16" fill="#ff4ca3"/><circle cx="124" cy="34" r="16" fill="#ff4ca3"/><circle cx="158" cy="34" r="16" fill="#ffd21f"/><circle cx="192" cy="34" r="16" fill="#2da6ff"/><circle cx="226" cy="34" r="16" fill="#48d63a"/>
    <circle cx="107" cy="64" r="16" fill="#ffd21f"/><circle cx="141" cy="64" r="16" fill="#2da6ff"/><circle cx="175" cy="64" r="16" fill="#ff4ca3"/><circle cx="209" cy="64" r="16" fill="#b084ff"/>
    <line x1="160" y1="158" x2="215" y2="85" stroke="#f8fafc" stroke-width="2.5" stroke-dasharray="6 5"/>
    <circle cx="160" cy="158" r="16" fill="#ff4ca3" stroke="#ffffff" stroke-width="2"/>
  `,
  'retro-pinball': `
    <rect width="320" height="180" fill="#070a1c"/>
    <path d="M58 168 L58 46 Q160 4 262 46 L262 168" fill="none" stroke="#ec4899" stroke-width="5"/>
    <circle cx="124" cy="68" r="17" fill="#ec4899" stroke="#fff" stroke-width="3"/><circle cx="196" cy="68" r="17" fill="#facc15" stroke="#fff" stroke-width="3"/><circle cx="160" cy="108" r="15" fill="#38bdf8" stroke="#fff" stroke-width="3"/>
    <line x1="100" y1="148" x2="148" y2="162" stroke="#38bdf8" stroke-width="8" stroke-linecap="round"/>
    <line x1="220" y1="148" x2="172" y2="162" stroke="#38bdf8" stroke-width="8" stroke-linecap="round"/>
    <circle cx="160" cy="136" r="7" fill="#ffffff"/>
  `,
  'battle-city': `
    <rect width="320" height="180" fill="#090d16"/>
    <g fill="#b45309"><rect x="64" y="34" width="28" height="28"/><rect x="96" y="34" width="28" height="28"/><rect x="196" y="34" width="28" height="28"/><rect x="228" y="34" width="28" height="28"/><rect x="132" y="138" width="56" height="28"/></g>
    <rect x="148" y="144" width="24" height="22" rx="4" fill="#facc15"/>
    <rect x="148" y="88" width="24" height="24" rx="3" fill="#22c55e"/><rect x="157" y="72" width="6" height="18" fill="#f8fafc"/>
    <rect x="74" y="90" width="24" height="24" rx="3" fill="#ef4444"/><rect x="222" y="90" width="24" height="24" rx="3" fill="#fb923c"/>
    <circle cx="160" cy="56" r="4" fill="#facc15"/>
  `,
  'pac-maze': `
    <rect width="320" height="180" fill="#060a14"/>
    <rect x="24" y="16" width="272" height="148" rx="8" fill="none" stroke="#3b82f6" stroke-width="4"/>
    <rect x="60" y="44" width="68" height="24" rx="4" fill="none" stroke="#3b82f6" stroke-width="3"/><rect x="192" y="44" width="68" height="24" rx="4" fill="none" stroke="#3b82f6" stroke-width="3"/>
    <circle cx="152" cy="96" r="4" fill="#fde68a"/><circle cx="176" cy="96" r="4" fill="#fde68a"/><circle cx="200" cy="96" r="4" fill="#fde68a"/>
    <path d="M116 96 L134 84 A20 20 0 1 0 134 108 Z" fill="#facc15"/>
    <path d="M226 112 V92 A14 14 0 0 1 254 92 V112 Z" fill="#ef4444"/><circle cx="235" cy="92" r="3" fill="#fff"/><circle cx="245" cy="92" r="3" fill="#fff"/>
  `,
  'space-invaders': `
    <rect width="320" height="180" fill="#060913"/>
    <g fill="#f43f5e"><rect x="66" y="26" width="22" height="14" rx="2"/><rect x="108" y="26" width="22" height="14" rx="2"/><rect x="150" y="26" width="22" height="14" rx="2"/><rect x="192" y="26" width="22" height="14" rx="2"/><rect x="234" y="26" width="22" height="14" rx="2"/></g>
    <g fill="#facc15"><rect x="86" y="54" width="22" height="14" rx="2"/><rect x="128" y="54" width="22" height="14" rx="2"/><rect x="170" y="54" width="22" height="14" rx="2"/><rect x="212" y="54" width="22" height="14" rx="2"/></g>
    <g fill="#22c55e"><rect x="64" y="118" width="38" height="16" rx="3"/><rect x="141" y="118" width="38" height="16" rx="3"/><rect x="218" y="118" width="38" height="16" rx="3"/></g>
    <rect x="158" y="76" width="4" height="32" fill="#facc15"/>
    <polygon points="160,144 176,162 144,162" fill="#38bdf8"/>
  `,
  'brick-breaker': `
    <rect width="320" height="180" fill="#070b14"/>
    <g><rect x="34" y="22" width="58" height="16" rx="4" fill="#f43f5e"/><rect x="98" y="22" width="58" height="16" rx="4" fill="#fb923c"/><rect x="162" y="22" width="58" height="16" rx="4" fill="#facc15"/><rect x="226" y="22" width="58" height="16" rx="4" fill="#4ade80"/></g>
    <g><rect x="34" y="44" width="58" height="16" rx="4" fill="#38bdf8"/><rect x="98" y="44" width="58" height="16" rx="4" fill="#a855f7"/><rect x="162" y="44" width="58" height="16" rx="4" fill="#ec4899"/><rect x="226" y="44" width="58" height="16" rx="4" fill="#e2e8f0"/></g>
    <circle cx="164" cy="108" r="8" fill="#fb923c"/><circle cx="152" cy="120" r="5" fill="#fb923c" opacity="0.5"/>
    <rect x="116" y="150" width="88" height="12" rx="6" fill="#38bdf8"/>
  `,
  'snake': `
    <rect width="320" height="180" fill="#090d16"/>
    <g fill="#22c55e"><rect x="70" y="100" width="22" height="22" rx="5"/><rect x="94" y="100" width="22" height="22" rx="5"/><rect x="118" y="100" width="22" height="22" rx="5"/><rect x="118" y="76" width="22" height="22" rx="5"/><rect x="142" y="76" width="22" height="22" rx="5"/></g>
    <rect x="166" y="76" width="24" height="24" rx="6" fill="#38bdf8"/>
    <circle cx="236" cy="88" r="12" fill="#f43f5e"/>
  `,
  'arcade-hoops': `
    <rect width="320" height="180" fill="#1e1b4b"/>
    <rect x="108" y="20" width="104" height="60" rx="4" fill="#f8fafc" stroke="#ef4444" stroke-width="3"/>
    <rect x="138" y="42" width="44" height="28" fill="none" stroke="#ef4444" stroke-width="2.5"/>
    <line x1="126" y1="76" x2="194" y2="76" stroke="#f97316" stroke-width="6" stroke-linecap="round"/>
    <circle cx="160" cy="126" r="24" fill="#ea580c" stroke="#7c2d12" stroke-width="2"/>
    <text x="256" y="42" text-anchor="middle" fill="#facc15" font-size="13" font-weight="900">🔥 2X</text>
  `,
  'burger-stack': `
    <rect width="320" height="180" fill="#1e293b"/>
    <rect x="92" y="140" width="136" height="20" rx="8" fill="#d97706"/>
    <rect x="96" y="118" width="128" height="18" rx="6" fill="#7c2d12"/>
    <rect x="94" y="104" width="132" height="12" rx="4" fill="#facc15"/>
    <rect x="98" y="84" width="124" height="16" rx="6" fill="#22c55e"/>
    <rect x="102" y="62" width="116" height="18" rx="6" fill="#ef4444"/>
    <rect x="116" y="28" width="110" height="18" rx="8" fill="#f59e0b"/>
    <text x="160" y="54" text-anchor="middle" fill="#4ade80" font-size="12" font-weight="900">✨ PERFECT!</text>
  `,
  'snack-hole': `
    <rect width="320" height="180" fill="#0f172a"/>
    <circle cx="160" cy="96" r="46" fill="#000000" stroke="#a855f7" stroke-width="5"/>
    <text x="84" y="64" font-size="24">🍩</text><text x="224" y="66" font-size="24">🧋</text>
    <text x="86" y="142" font-size="26">🍔</text><text x="220" y="146" font-size="28">🚗</text>
  `,
  'scooter-rush': `
    <rect width="320" height="180" fill="#1e293b"/>
    <rect x="52" y="0" width="216" height="180" fill="#334155"/>
    <line x1="124" y1="0" x2="124" y2="180" stroke="#facc15" stroke-width="4" stroke-dasharray="18 14"/>
    <line x1="196" y1="0" x2="196" y2="180" stroke="#facc15" stroke-width="4" stroke-dasharray="18 14"/>
    <text x="88" y="56" text-anchor="middle" font-size="30">🚌</text>
    <text x="232" y="72" text-anchor="middle" font-size="28">🧋</text>
    <text x="160" y="142" text-anchor="middle" font-size="34">🛵</text>
  `,
  'reflex-duel': `
    <rect width="320" height="180" fill="#064e3b"/>
    <circle cx="160" cy="86" r="50" fill="#22c55e" stroke="#bbf7d0" stroke-width="4"/>
    <text x="160" y="94" text-anchor="middle" fill="#ffffff" font-size="26" font-weight="900">GO!</text>
    <text x="160" y="160" text-anchor="middle" fill="#facc15" font-size="14" font-weight="bold" font-family="monospace">⚡ 184 ms</text>
  `,
  'speed-mash': `
    <rect width="320" height="180" fill="#090d16"/>
    <rect x="34" y="42" width="252" height="36" rx="8" fill="#1e293b"/><rect x="132" y="48" width="22" height="24" rx="4" fill="#ef4444"/>
    <rect x="34" y="92" width="252" height="36" rx="8" fill="#1e293b"/><rect x="218" y="98" width="22" height="24" rx="4" fill="#22c55e"/>
    <text x="160" y="158" text-anchor="middle" fill="#38bdf8" font-size="15" font-weight="900" font-family="monospace">12.4 CPS 🔥</text>
  `,
  'road-fighter': `
    <rect width="320" height="180" fill="#14532d"/>
    <rect x="64" y="0" width="192" height="180" fill="#1e293b"/>
    <line x1="160" y1="0" x2="160" y2="180" stroke="#f8fafc" stroke-width="3" stroke-dasharray="16 14"/>
    <rect x="102" y="34" width="26" height="44" rx="4" fill="#ef4444"/>
    <rect x="196" y="46" width="24" height="28" rx="4" fill="#22c55e"/><text x="208" y="65" text-anchor="middle" fill="#fff" font-size="14" font-weight="bold">F</text>
    <rect x="148" y="114" width="26" height="46" rx="4" fill="#38bdf8"/>
  `,
  'taiwan-trivia': `
    <rect width="320" height="180" fill="#0f2942"/>
    <polygon points="160,16 172,46 148,46" fill="#38bdf8"/>
    <rect x="142" y="46" width="36" height="106" rx="3" fill="#14b8a6"/>
    <rect x="40" y="96" width="76" height="34" rx="8" fill="#facc15"/><text x="78" y="118" text-anchor="middle" fill="#0f172a" font-size="13" font-weight="900">夜市美食</text>
    <rect x="204" y="96" width="76" height="34" rx="8" fill="#f43f5e"/><text x="242" y="118" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="900">冷知識</text>
  `,
  'taiwan-shop-guess': `
    <rect width="320" height="180" fill="#1e293b"/>
    <rect x="70" y="30" width="180" height="114" rx="12" fill="#f8fafc"/>
    <rect x="70" y="48" width="180" height="22" fill="#f97316"/>
    <rect x="70" y="76" width="180" height="22" fill="#16a34a"/>
    <rect x="70" y="104" width="180" height="22" fill="#dc2626"/>
    <rect x="70" y="30" width="58" height="114" rx="8" fill="#0f172a" opacity="0.82"/>
    <rect x="192" y="30" width="58" height="114" rx="8" fill="#0f172a" opacity="0.82"/>
    <circle cx="160" cy="87" r="22" fill="#facc15"/><text x="160" y="95" text-anchor="middle" fill="#0f172a" font-size="24" font-weight="900">?</text>
  `
};

export function renderGameThumbnail(game) {
  const scene = THUMB_SCENES[game.id];
  if (!scene) {
    return `<span class="game-card-icon" aria-hidden="true">${game.icon}</span>`;
  }
  return `<svg class="game-thumb-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${scene}</svg>`;
}
