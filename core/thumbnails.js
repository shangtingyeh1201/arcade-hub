/**
 * 全平台小遊戲專屬「16:9 實機畫面感」精美 SVG 封面生成器
 * 100% 本地向量程式繪製（無外部圖片連結），支援 4K/Retina 銳利顯示。
 */

// ==================== 共用立體造型（光源一律在左上） ====================
const ball = (x, y, r, color) => `
    <circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>
    <path d="M${x - r} ${y}A${r} ${r} 0 0 0 ${x + r} ${y}A${r * 1.2} ${r * 1.2} 0 0 1 ${x - r} ${y}z" fill="#000" opacity="0.18"/>
    <ellipse cx="${x - r * 0.35}" cy="${y - r * 0.45}" rx="${r * 0.3}" ry="${r * 0.18}" fill="#fff" opacity="0.7" transform="rotate(-35 ${x - r * 0.35} ${y - r * 0.45})"/>`;

const block = (x, y, s, color, r = 4) => `
    <rect x="${x}" y="${y}" width="${s - 2}" height="${s - 2}" rx="${r}" fill="${color}"/>
    <rect x="${x}" y="${y + s * 0.68}" width="${s - 2}" height="${s * 0.32 - 2}" rx="${r}" fill="#000" opacity="0.2"/>
    <rect x="${x + s * 0.14}" y="${y + s * 0.12}" width="${s * 0.6}" height="${s * 0.12}" rx="${s * 0.06}" fill="#fff" opacity="0.55"/>`;

const blocks = (cells, s, color) => cells.map(([x, y]) => block(x, y, s, color)).join('');

const star = (x, y, s, color) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? s * 0.52 : s;
    return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
  return `<polygon points="${pts}" fill="${color}" stroke="${color}" stroke-width="6" stroke-linejoin="round"/>`;
};

const THUMB_SCENES = {
  'xinhai-tunnel': `
    <defs>
      <radialGradient id="xt" cx=".5" cy=".62" r=".75"><stop offset="0" stop-color="#e08a35"/><stop offset=".22" stop-color="#8a4a18"/><stop offset=".6" stop-color="#2c190c"/><stop offset="1" stop-color="#0b0705"/></radialGradient>
      <linearGradient id="xr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a431a"/><stop offset=".35" stop-color="#2a1a10"/><stop offset="1" stop-color="#0d0a08"/></linearGradient>
    </defs>
    <rect width="320" height="180" fill="url(#xt)"/>
    ${[150, 112, 80, 54, 34]
      .map((r, i) => `<path d="M${160 - r} 180V${112 - r * 0.12}A${r} ${r * 0.92} 0 0 1 ${160 + r} ${112 - r * 0.12}V180" fill="none" stroke="#0a0604" stroke-width="${7 - i}" opacity="${0.6 - i * 0.07}"/>`)
      .join('')}
    <path d="M0 180L146 108h28L320 180z" fill="url(#xr)"/>
    <path d="M0 160L142 106h4L22 180H0zM320 160L178 106h-4L298 180h22z" fill="#54341d"/>
    <path d="M157 112h2l-9 68h-8zM161 112h2l15 68h-8z" fill="#e7b25a" opacity=".8"/>
    <ellipse cx="92" cy="164" rx="46" ry="8" fill="#e08a35" opacity=".34"/>
    ${[[104, 34, 13], [216, 34, 13], [125, 59, 8], [195, 59, 8], [138, 77, 5], [182, 77, 5]]
      .map(([x, y, s]) => `<ellipse cx="${x}" cy="${y}" rx="${s * 1.9}" ry="${s}" fill="#ff9d3c" opacity=".28"/><rect x="${x - s * 0.8}" y="${y - s * 0.22}" width="${s * 1.6}" height="${s * 0.44}" rx="${s * 0.2}" fill="#ffdca0"/>`)
      .join('')}
    <circle cx="160" cy="87" r="4.4" fill="#160d08"/><path d="M152 116l1.6-20q6.4-6 12.8 0l1.6 20z" fill="#160d08"/><path d="M154 101h12M155 107h10" stroke="#d9e84a" stroke-width="1.8"/>
    <g>
      <ellipse cx="238" cy="170" rx="34" ry="6" fill="#000" opacity=".5"/>
      <rect x="231" y="142" width="14" height="30" rx="7" fill="#0b0b0c"/>
      <path d="M217 118q21-12 42 0l-5 34q-16 8-32 0z" fill="#1c5a45"/><path d="M217 118q21-12 42 0l-1 6q-20-9-40 0z" fill="#fff" opacity=".22"/>
      <rect x="228" y="136" width="20" height="7" rx="3.5" fill="#ff3b2a"/><ellipse cx="238" cy="139" rx="22" ry="10" fill="#ff3b2a" opacity=".25"/>
      <path d="M212 118q-3-40 26-42 29 2 26 42-26 12-52 0z" fill="#a62a22"/><path d="M214 97q24 8 48 0v6q-24 8-48 0z" fill="#efe6d2"/>
      <path d="M212 88q-14 10-10 24M264 88q14 10 10 24" stroke="#7d1f1a" stroke-width="10" stroke-linecap="round" fill="none"/>
      <circle cx="238" cy="60" r="19" fill="#efe6d2"/><path d="M234 41.500h8v37h-8z" fill="#c8382c"/><path d="M219 60a19 19 0 0 0 38 0 22 24 0 0 1-38 0z" fill="#000" opacity=".22"/>
      <path d="M205 112l-9-20M271 112l9-20" stroke="#111" stroke-width="3"/><ellipse cx="194" cy="87" rx="11" ry="8" fill="#0c0c0e"/><ellipse cx="282" cy="87" rx="11" ry="8" fill="#0c0c0e"/>
      <ellipse cx="194" cy="87" rx="8.500" ry="5.800" fill="#4a2a16"/><ellipse cx="282" cy="87" rx="8.500" ry="5.800" fill="#4a2a16"/>
      <circle cx="282" cy="84.500" r="1.900" fill="#bfe6ff"/><path d="M278.500 92q3.500-8 7 0z" fill="#bfe6ff"/>
    </g>
  `,
  // 台灣疾速：夕陽下的山路髮夾彎，跑車噴著藍焰衝出來
  'taiwan-racer': `
    <defs>
      <linearGradient id="g-rc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4f8f"/><stop offset="0.6" stop-color="#e78a63"/><stop offset="1" stop-color="#ffd48c"/></linearGradient>
      <linearGradient id="g-rc-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a4d"/><stop offset="0.45" stop-color="#dc2418"/><stop offset="1" stop-color="#83100b"/></linearGradient>
      <linearGradient id="g-rc-jet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3fbff"/><stop offset="0.35" stop-color="#53b4ff"/><stop offset="1" stop-color="#2a4bff" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="320" height="180" fill="url(#g-rc-sky)"/>
    <circle cx="232" cy="66" r="17" fill="#fff0c4"/><circle cx="232" cy="66" r="30" fill="#ffe2a0" opacity="0.3"/>
    <path d="M0 84l38-26 34 18 46-40 44 34 40-22 52 30 66-24v60H0z" fill="#6c5f86"/>
    <path d="M0 102l54-24 48 18 58-22 70 24 90-28v50H0z" fill="#47506a"/>
    <path d="M0 180V96c26 2 52 10 74 24 20 14 24 34 8 60z" fill="#3a5230"/><path d="M0 180v-58c22 4 42 14 54 28 8 10 8 20 4 30z" fill="#2b3f25"/>
    <path d="M320 180v-76c-34 2-66 10-88 22 20 14 36 34 44 54z" fill="#45603a"/>
    <path d="M58 180c30-30 34-46 14-62 40-10 92-14 142-14 22 0 20 10 6 16 34 12 62 34 74 60z" fill="#33363b"/>
    <path d="M58 180c30-30 34-46 14-62l9-2c22 18 18 38-9 64z" fill="#e8e8e4"/>
    <path d="M62 176l10-11 11 3-9 12H58zM84 150l5-10 11 1-5 12zM92 131l-2-8 9-2 3 9z" fill="#dc2418"/>
    <path d="M166 180c4-24 6-44 10-60l3 0c-3 18-3 38-5 60zM178 180c2-24 3-42 5-60h3c-1 18-1 38 0 60z" fill="#ffc61a"/>
    <path d="M214 104c22 0 20 10 6 16l100 44v-10l-88-36c14-8 10-16-8-19z" fill="#d6d9dc"/><path d="M214 104c22 0 20 10 6 16l100 44v-4l-94-41c12-8 6-14-12-15z" fill="#8f979e"/>
    <path d="M126 150l-7 30h18l-3-30zM196 150l3 30h18l-7-30z" fill="url(#g-rc-jet)"/>
    <ellipse cx="168" cy="155" rx="62" ry="7" fill="#000" opacity="0.42"/>
    <rect x="112" y="128" width="20" height="27" rx="6" fill="#101214"/><rect x="204" y="128" width="20" height="27" rx="6" fill="#101214"/>
    <path d="M128 104c4-12 14-18 40-18s36 6 40 18l6 10h-92z" fill="#a5170f"/><path d="M135 106c4-10 12-14 33-14s29 4 33 14l2 6h-70z" fill="#16202c"/><path d="M139 104c4-7 11-9 25-9l-10 15h-18z" fill="#8fb6d8" opacity="0.5"/>
    <path d="M108 128c0-10 8-16 18-17 12-2 72-2 84 0 10 1 18 7 18 17v15c0 6-4 9-10 9H118c-6 0-10-3-10-9z" fill="url(#g-rc-red)"/>
    <path d="M160 88h6l-3 26h-9zM170 88h6l6 26h-9z" fill="#fff" opacity="0.92"/><path d="M116 116c14-3 90-3 104 0" fill="none" stroke="#fff" stroke-width="2" opacity="0.5" stroke-linecap="round"/>
    <rect x="102" y="97" width="132" height="6" rx="3" fill="#191c1f"/><path d="M126 102h6l2 10h-6zM204 102h6l-2 10h-6z" fill="#191c1f"/><rect x="104" y="98" width="128" height="1.800" rx="0.900" fill="#fff" opacity="0.4"/>
    <path d="M116 137h104v8c0 4-3 7-7 7h-90c-4 0-7-3-7-7z" fill="#17191c"/>
    ${[123, 139, 197, 213].map((x) => `<circle cx="${x}" cy="128" r="6.500" fill="#4a0805"/><circle cx="${x}" cy="128" r="4.600" fill="#ff4a35"/><circle cx="${x}" cy="128" r="1.900" fill="#ffd9cf"/>`).join('')}
    <rect x="152" y="139" width="32" height="10" rx="1.500" fill="#f4f5f2"/><path d="M157 142v4M162 142v4M168 142v4M173 142v4M179 142v4" stroke="#22262a" stroke-width="2"/>
    <circle cx="129" cy="149" r="4.600" fill="#c9d1d9"/><circle cx="129" cy="149" r="3" fill="#dff3ff"/><circle cx="207" cy="149" r="4.600" fill="#c9d1d9"/><circle cx="207" cy="149" r="3" fill="#dff3ff"/>
    <path d="M36 52c-12-7-23-13-23-28 0-8 2-13 4-16 7 2 13 1 19-3 6 4 12 5 19 3 2 3 4 8 4 16 0 15-11 21-23 28z" fill="#1657b8" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M41 22a5 5 0 1 0-1 4c0 6-2 10-6 13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <path d="M22 92l3-14 4 14M286 118l4-16 4 16" stroke="#2c4425" stroke-width="5" fill="none" stroke-linecap="round"/>
    <g fill="#fff" opacity="0.6"><path d="M4 128l58-6-58 9zM316 134l-52-12 52 16zM8 160l44-10-44 14z"/></g>`,
  'taiwan-mahjong': `
    <defs><linearGradient id="mjs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1f58"/><stop offset=".55" stop-color="#5a3488"/><stop offset="1" stop-color="#ff9a62"/></linearGradient><radialGradient id="mjt" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#2fa583"/><stop offset="1" stop-color="#0a473d"/></radialGradient><linearGradient id="mjw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c47a3e"/><stop offset="1" stop-color="#6b3315"/></linearGradient><linearGradient id="mjf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffffb"/><stop offset="1" stop-color="#f3ebd6"/></linearGradient><linearGradient id="mja" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c8730f"/><stop offset=".35" stop-color="#ffb640"/><stop offset="1" stop-color="#b8650b"/></linearGradient><linearGradient id="mjl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b81a16"/><stop offset=".5" stop-color="#ff8a4a"/><stop offset="1" stop-color="#a81512"/></linearGradient></defs>
    <rect width="320" height="180" fill="#4b2c48"/><rect width="320" height="110" fill="url(#mjs)"/><circle cx="222" cy="26" r="11" fill="#fff6d6"/><path d="M0 84Q50 52 100 74T210 66T320 72V110H0z" fill="#4c2d70"/>
    ${[[-6, 62, '#a04a38'], [264, 62, '#d8a672']].map(([x, w, c]) => `<rect x="${x}" y="34" width="${w}" height="70" fill="${c}"/><path d="M${x - 5} 36L${x + 5} 22H${x + w - 5}L${x + w + 5} 36z" fill="#2f5f50"/>${[8, 36].map((q) => `<rect x="${x + q}" y="44" width="17" height="24" rx="2" fill="#ffe08e" stroke="#5a2418" stroke-width="2"/><path d="M${x + q + 8.5} 44v24" stroke="#5a2418" stroke-width="1.4"/>`).join('')}`).join('')}
    <path d="M0 6Q160 34 320 6" fill="none" stroke="#2a1430" stroke-width="1.6"/>${[[34, 11], [90, 17], [230, 17], [286, 11]].map(([x, y]) => `<circle cx="${x}" cy="${y + 11}" r="19" fill="#ff9a3c" opacity=".2"/><ellipse cx="${x}" cy="${y + 11}" rx="11" ry="9.5" fill="url(#mjl)"/><rect x="${x - 4}" y="${y}" width="8" height="3" rx="1" fill="#e8b04c"/><rect x="${x - 4}" y="${y + 19}" width="8" height="3" rx="1" fill="#e8b04c"/><path d="M${x} ${y + 22}v7" stroke="#ffc64a" stroke-width="2"/>`).join('')}
    <path d="M52 78H268L352 190H-32z" fill="url(#mjw)" stroke="#e8b04c" stroke-width="1.4"/><path d="M60 86H260L332 190H-12z" fill="url(#mjt)" stroke="#e8b04c" stroke-width="1.6"/>
    ${[[36, '東', '#1a2136', -6], [100, '8', '', -2], [166, '中', '#d3222f', 2], [230, '發', '#17894f', 6]].map(([x, t, c, a]) => `<g transform="translate(${x} 84) rotate(${a} 27 37)"><rect x="3" y="7" width="54" height="74" rx="8" fill="#04231c" opacity=".4"/><rect x="-1" y="-1" width="56" height="76" rx="9" fill="#3b210f"/><rect width="54" height="74" rx="8" fill="url(#mja)"/><rect width="54" height="68" rx="8" fill="#e4dabf"/><rect width="54" height="61" rx="8" fill="url(#mjf)"/>${t === '8' ? `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${[['#0b5433', 7], ['#17894f', 4.4], ['#8fe0a8', 1.3]].map(([s, w]) => `<path d="M10 9v17M44 9v17M10 35v17M44 35v17M14 25L27 12L40 25M14 36L27 49L40 36" stroke="${s}" stroke-width="${w}"/>`).join('')}</g>` : `<text x="27" y="46" text-anchor="middle" font-size="44" font-weight="900" fill="${c}" font-family="DFKai-SB,BiauKai,KaiTi,Microsoft JhengHei,sans-serif">${t}</text>`}</g>`).join('')}
    <g transform="translate(160 62)"><text text-anchor="middle" font-size="33" font-weight="900" fill="#ffe066" stroke="#5b1208" stroke-width="7" stroke-linejoin="round" paint-order="stroke" font-family="Microsoft JhengHei,PingFang TC,sans-serif">自摸！</text></g>`,
  'big-two': `
    <defs><radialGradient id="b2t" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#36a273"/><stop offset="1" stop-color="#0d4f38"/></radialGradient><linearGradient id="b2c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#efe8d8"/></linearGradient></defs>
    <rect width="320" height="180" fill="#a5141f"/><g fill="none" stroke="#ffcf6e" stroke-width="1.6" opacity=".25">${Array.from({ length: 27 }, (_, i) => `<path d="M${(i % 9) * 40 + (Math.floor(i / 9) % 2 ? 20 : 0) - 18} ${Math.floor(i / 9) * 20 + 18}a18 18 0 0 1 36 0"/>`).join('')}</g>
    <ellipse cx="160" cy="196" rx="214" ry="142" fill="#8a4a1f"/><ellipse cx="160" cy="198" rx="205" ry="135" fill="url(#b2t)"/>
    ${[34, 286].map((x) => `<path d="M${x} 0v14" stroke="#5b0b10" stroke-width="3"/><ellipse cx="${x}" cy="36" rx="25" ry="21" fill="#ff4b33"/><ellipse cx="${x}" cy="36" rx="13" ry="21" fill="#ff7a4d"/><rect x="${x - 12}" y="12" width="24" height="6" rx="2" fill="#ffd763"/><rect x="${x - 12}" y="54" width="24" height="6" rx="2" fill="#ffd763"/><path d="M${x - 5} 60v13M${x} 60v15M${x + 5} 60v13" stroke="#ffd763" stroke-width="2"/>`).join('')}
    ${[[-36, '3', 0], [-18, 'J', 1], [0, 'K', 2], [18, 'A', 1], [36, '2', 3]]
      .map(([a, t, s]) => {
        const c = s === 1 || s === 2 ? '#d8232f' : '#1d2230';
        const suit = ['<circle cy="-6" r="6"/><circle cx="6.5" cy="3" r="6"/><circle cx="-6.5" cy="3" r="6"/><path d="M-1.5 0h3l3 13h-9z"/>', '<path d="M0-13l10 13L0 13-10 0z"/>', '<path d="M0 12C-19-1-11-16 0-6 11-16 19-1 0 12z"/>', '<path d="M0-13C19 0 11 13 1.5 5l3 9h-9l3-9C-11 13-19 0 0-13z"/>'][s];
        return `<g transform="translate(160 262) rotate(${a})"><rect x="-33" y="-206" width="70" height="104" rx="9" fill="#04261b" opacity=".4"/><rect x="-36" y="-210" width="70" height="104" rx="9" fill="url(#b2c)" stroke="${t === '2' ? '#f2b62c' : '#8d8678'}" stroke-width="${t === '2' ? 4 : 1.6}"/><text x="-19" y="-179" text-anchor="middle" font-size="31" font-weight="900" font-family="Arial,sans-serif" fill="${c}">${t}</text><g fill="${c}"><g transform="translate(-19 -164) scale(.72)">${suit}</g><g transform="translate(9 -140) scale(1.5)">${suit}</g></g></g>`;
      })
      .join('')}
    ${[[268, 158], [292, 162], [280, 145]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#ff9a2e"/><ellipse cx="${x - 4}" cy="${y - 5}" rx="4" ry="2.6" fill="#ffd49a"/><ellipse cx="${x + 2}" cy="${y - 12}" rx="4.5" ry="2.2" fill="#3a8d3d"/>`).join('')}
    <g transform="translate(44 154) rotate(-12)"><rect x="-22" y="-17" width="44" height="34" rx="4" fill="#e0242f"/><path d="M-22-13q22 22 44 0" fill="none" stroke="#ffd763" stroke-width="2.6"/><circle r="8" cy="2" fill="#ffd763"/></g>
  `,
  'mosquito-defense': `
    <defs><linearGradient id="mdf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#40347a"/><stop offset="1" stop-color="#6a58a8"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#mdf)"/><g stroke="#332a63" stroke-width="2" opacity=".6"><path d="M40 0v180M80 0v180M120 0v180M160 0v180M200 0v180M240 0v180M280 0v180"/></g>
    <path d="M-20 44H232q28 0 28 28v0q0 28-28 28H120q-24 0-24 24v0q0 24 24 24H340" fill="none" stroke="#2b2352" stroke-width="42"/><path d="M-20 44H232q28 0 28 28v0q0 28-28 28H120q-24 0-24 24v0q0 24 24 24H340" fill="none" stroke="#a49ae0" stroke-width="35"/>
    <g transform="translate(278 146)"><rect x="-34" y="-25" width="88" height="50" rx="10" fill="#6b4326"/><rect x="-29" y="-21" width="83" height="42" rx="7" fill="#f4efe2"/><rect x="4" y="-19" width="50" height="38" rx="8" fill="#4b7fc7"/><path d="M16-19v38M30-19v38" stroke="#a9c7f0" stroke-width="3"/><circle cx="-10" r="16" fill="#f0c39a"/><path d="M-10-16a16 16 0 0 0 0 32q-14-16 0-32z" fill="#e8e6e2"/><path d="M-8-9v7M-8 4v7" stroke="#4a2f22" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="0" cy="1" rx="2" ry="3.4" fill="#8d2f2a"/><circle cx="-13" cy="-9" r="4" fill="#ff5a4a"/><text x="10" y="-28" fill="#fff" font-size="17" font-weight="900">z</text><text x="21" y="-41" fill="#fff" font-size="23" font-weight="900">Z</text></g>
    <g transform="translate(48 124)"><ellipse cy="36" rx="38" ry="8" fill="#1f1840" opacity=".5"/><ellipse cx="-27" cy="26" rx="13" ry="10" fill="#3c8f33"/><ellipse cx="27" cy="26" rx="13" ry="10" fill="#3c8f33"/><ellipse cy="12" rx="33" ry="27" fill="#62bf4d"/><ellipse cy="21" rx="22" ry="15" fill="#f1f7d2"/><ellipse cy="-7" rx="31" ry="21" fill="#62bf4d"/><circle cx="-18" cy="-25" r="13" fill="#62bf4d"/><circle cx="18" cy="-25" r="13" fill="#62bf4d"/><circle cx="-18" cy="-26" r="9" fill="#fff"/><circle cx="18" cy="-26" r="9" fill="#fff"/><circle cx="-15" cy="-28" r="5" fill="#17171c"/><circle cx="21" cy="-28" r="5" fill="#17171c"/><path d="M-20-7q20 17 40 0" fill="#8d2f3a" stroke="#3c8f33" stroke-width="3"/><ellipse cx="-25" cy="-5" rx="5" ry="3" fill="#ff8d80"/><ellipse cx="25" cy="-5" rx="5" ry="3" fill="#ff8d80"/></g>
    <path d="M50 119Q86 92 128 53" fill="none" stroke="#ff6f8f" stroke-width="7" stroke-linecap="round"/><circle cx="129" cy="52" r="7" fill="#ff4f78"/>
    ${[[142, 42, 1.35, 0], [205, 40, 1.1, 8], [34, 34, 0.95, -6], [82, 52, 0.85, 6], [246, 76, 1, 96]]
      .map(([x, y, k, r]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M-3 4q-5 9-12 14M2 4q0 9-3 17M6 4q5 7 12 12" fill="none" stroke="#2c3150" stroke-width="1.8"/><ellipse cx="-3" cy="-9" rx="14" ry="6" fill="#e6f2ff" opacity=".88" transform="rotate(28 -3 -9)" stroke="#8d9cc8"/><ellipse cx="-9" cy="1" rx="14" ry="5" fill="#3f4660"/><path d="M-16-3v8M-10-4v10M-4-4v10" stroke="#eef1fa" stroke-width="2.4"/><circle cx="6" r="7" fill="#3f4660"/><circle cx="15" cy="1" r="6" fill="#3f4660"/><circle cx="16.5" cy="-1.5" r="2.5" fill="#ff6b5a"/><path d="M20 2l12 4" stroke="#3f4660" stroke-width="2.4" stroke-linecap="round"/></g>`)
      .join('')}
    <g transform="translate(180 114) rotate(24)"><rect x="-6" y="18" width="12" height="36" rx="6" fill="#2f8cf0"/><ellipse rx="25" ry="28" fill="#2f8cf0"/><ellipse rx="19" ry="22" fill="#1d2438"/><path d="M-18-6h36M-19 2h38M-17 10h34M-14-14h28M-10-18v36M-3-21v42M4-21v42M11-17v34" stroke="#c7d6f5" stroke-width="1.7"/><path d="M-9-7l8 4-4 6 12 7" fill="none" stroke="#fff27a" stroke-width="3.6" stroke-linejoin="round"/></g>
  `,
  'gold-miner': `
    <defs><linearGradient id="gms" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3380"/><stop offset="1" stop-color="#ffb060"/></linearGradient><linearGradient id="gmd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f5d36"/><stop offset="1" stop-color="#3b231c"/></linearGradient><radialGradient id="gmg" cx=".34" cy=".3" r=".8"><stop offset="0" stop-color="#fff3a6"/><stop offset=".5" stop-color="#ffc928"/><stop offset="1" stop-color="#c67a06"/></radialGradient></defs>
    <rect width="320" height="62" fill="url(#gms)"/><circle cx="44" cy="46" r="16" fill="#ffe9a8"/><path d="M196 62l44-22 80-28v50z" fill="#3c284f"/>${[[238, 45], [256, 38], [276, 34], [296, 26], [268, 50], [290, 46], [308, 42]].map(([x, y]) => `<rect x="${x}" y="${y}" width="14" height="11" fill="#74505e"/><path d="M${x - 2} ${y}l9-6 9 6z" fill="#271a33"/><rect x="${x + 3}" y="${y + 3}" width="4" height="5" fill="#ffd873"/>`).join('')}
    <path d="M206 8q56 22 114 0" fill="none" stroke="#271a33" stroke-width="1.6"/>${[[226, 18], [252, 22], [278, 21], [302, 16]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="7" fill="#ff4433"/><ellipse cx="${x}" cy="${y}" rx="2.8" ry="7" fill="#ff9060"/>`).join('')}
    <rect y="62" width="320" height="118" fill="url(#gmd)"/><path d="M0 100q80-20 160 4t160-8v18q-80 20-160-2T0 118z" fill="#fff" opacity=".07"/><rect y="58" width="320" height="8" fill="#67803c"/>
    <rect x="86" y="50" width="92" height="8" rx="3" fill="#b87b42"/><path d="M92 58h7v12h-7zM165 58h7v12h-7z" fill="#7a4a24"/>
    <g transform="translate(118 51) scale(.9)"><path d="M-9-13h7v13h-7zM2-13h7v13H2z" fill="#3a5a94"/><rect x="-12" y="-31" width="24" height="21" rx="6" fill="#4a72b8"/><circle cy="-38" r="12" fill="#f0bd90"/><path d="M0-34q6-3 9 3-6 1-9-1-3 2-9 1 3-6 9-3z" fill="#5c3a26"/><path d="M-6-40q2-3 4 0M3-40q2-3 4 0" fill="none" stroke="#33211a" stroke-width="1.8"/><path d="M-13-42a13 12 0 0 1 26 0z" fill="#ffc928"/><rect x="-15" y="-44" width="30" height="4" rx="2" fill="#e39c0e"/><circle cy="-49" r="4" fill="#fff9d0"/></g>
    <circle cx="142" cy="43" r="8" fill="#4a4e58"/><circle cx="142" cy="43" r="4" fill="#9aa1b0"/><path d="M142 48L214 110" stroke="#2e2a30" stroke-width="4.5"/><path d="M142 48L214 110" stroke="#e0b87e" stroke-width="2.2"/>
    <path d="M196 124q4-21 26-23 25-4 36 14 15 20 0 40-14 18-38 13-26-4-29-22-3-12 5-22z" fill="url(#gmg)" stroke="#8f5200" stroke-width="3.4"/><ellipse cx="216" cy="118" rx="11" ry="6" fill="#fff" opacity=".85" transform="rotate(-34 216 118)"/><path d="M236 128l12 8-4 14M214 146l14 8" fill="none" stroke="#a96a05" stroke-width="3" opacity=".6"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M214 110q-21 2-17 22M214 110q18-13 30 3" stroke="#2e2a30" stroke-width="9"/><path d="M214 110q-21 2-17 22M214 110q18-13 30 3" stroke="#d5dae2" stroke-width="4.6"/></g><circle cx="214" cy="109" r="6" fill="#ffc928" stroke="#2e2a30" stroke-width="2"/>
    <g transform="translate(62 138)"><path d="M-26-9l14-15h24l14 15L0 25z" fill="#6fd8f5"/><path d="M-26-9h16L0 25z" fill="#3fb0dd"/><path d="M26-9H10L0 25z" fill="#2c93c7"/><path d="M-12-24H0l-10 15z" fill="#e6fcff"/><path d="M12-24H0L10-9z" fill="#a9ecff"/><path d="M-26-9h52" stroke="#fff" stroke-width="1.8"/></g>
    <g transform="translate(130 150)"><rect x="-17" y="-20" width="34" height="38" rx="6" fill="#d9382b" stroke="#7c1710" stroke-width="2.4"/><path d="M-17-12h34M-17 12h34" stroke="#4c2a22" stroke-width="4"/><rect x="-17" y="-7" width="34" height="14" fill="#fff0c9"/><text y="5" text-anchor="middle" font-size="13" font-weight="900" font-family="Arial,sans-serif" fill="#8e1b14">TNT</text></g>
    <path d="M290 84q13 0 14 12t-13 13-15-12 14-13z" fill="url(#gmg)" stroke="#8f5200" stroke-width="2.4"/><path d="M14 92q14-4 18 8t-10 15-19-5 11-18z" fill="#9a9492" stroke="#3b3638" stroke-width="2.4"/>
    ${star(40, 112, 7, '#fff')}${star(262, 104, 9, '#fff')}${star(88, 126, 6, '#fff')}
  `,
  'alishan-train': `
    <defs><linearGradient id="ats" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8f5a"/><stop offset="1" stop-color="#ffe3a0"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#ats)"/><circle cx="246" cy="52" r="27" fill="#fff6cf"/><circle cx="246" cy="52" r="42" fill="#fff6cf" opacity=".28"/>
    <path d="M0 84l46-38 40 28 44-44 56 46 38-20 96 34v90H0z" fill="#b0708c"/><path d="M0 100q30-16 58-4t60-6 66 4 60-8 76 8v86H0z" fill="#fff" opacity=".8"/><path d="M0 116q60-24 130-8t190-12v84H0z" fill="#3f9d62"/><path d="M0 146q80-22 170-8t150-10v52H0z" fill="#2c7f4e"/>
    ${[[18, 116, 1.1], [46, 108, 0.85], [300, 108, 1.15], [274, 102, 0.8], [152, 104, 0.7]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-3" y="-4" width="6" height="12" fill="#7a5230"/><path d="M0-56l13 22H-13zM0-42l17 24H-17zM0-26l21 28H-21z" fill="#1f6a45"/><path d="M0-56l13 22H2zM0-42l17 24H2zM0-26l21 28H2z" fill="#0c3b26" opacity=".35"/></g>`).join('')}
    <g fill="none"><path d="M-10 158H330M196 158q50 0 70-26t64-22" stroke="#7d5a3c" stroke-width="24" stroke-dasharray="6 6"/><path d="M-10 151H330M-10 165H330" stroke="#3a4048" stroke-width="5"/><path d="M196 151q46 0 66-25t64-23M196 165q56 0 76-27t58-21" stroke="#3a4048" stroke-width="5"/><path d="M-10 150H330M-10 164H330M196 150q46 0 66-25t64-23M196 164q56 0 76-27t58-21" stroke="#dfe5ec" stroke-width="2"/></g>
    <g transform="translate(-2 0)"><g><rect x="4" y="98" width="70" height="44" rx="6" fill="#a91f18"/><rect x="4" y="98" width="70" height="38" rx="6" fill="#e8392c"/><rect x="0" y="90" width="78" height="12" rx="5" fill="#8a1a14"/>${[14, 34, 54].map((x) => `<rect x="${x}" y="108" width="14" height="14" rx="2" fill="#bfeaf6"/>`).join('')}<path d="M4 128h70" stroke="#ffd763" stroke-width="3"/><circle cx="22" cy="146" r="10" fill="#23262d"/><circle cx="22" cy="146" r="4" fill="#9aa1b0"/><circle cx="58" cy="146" r="10" fill="#23262d"/><circle cx="58" cy="146" r="4" fill="#9aa1b0"/></g>
      <rect x="74" y="132" width="14" height="6" fill="#23262d"/><rect x="86" y="86" width="46" height="54" rx="5" fill="#a91f18"/><rect x="86" y="86" width="46" height="46" rx="5" fill="#e8392c"/><rect x="80" y="76" width="58" height="12" rx="5" fill="#23262d"/><rect x="95" y="94" width="28" height="19" rx="3" fill="#ffe9a8"/><circle cx="109" cy="106" r="8" fill="#f0bd90"/><path d="M99 102h20l-3-7h-14z" fill="#23408a"/>
      <rect x="128" y="100" width="66" height="36" rx="10" fill="#2f343e"/><rect x="132" y="104" width="58" height="8" rx="4" fill="#6d7584"/><path d="M146 100v36M168 100v36" stroke="#ffc928" stroke-width="3.6"/><path d="M176 100l-4-26h20l-4 26z" fill="#23262d"/><rect x="169" y="68" width="26" height="8" rx="3" fill="#e8392c"/><path d="M144 100q0-12 9-12t9 12z" fill="#ffc928"/><circle cx="194" cy="116" r="9" fill="#fff4b0" stroke="#ffc928" stroke-width="3"/><path d="M190 134l22 16h-26z" fill="#e8392c"/>
      <circle cx="104" cy="145" r="12" fill="#23262d"/><circle cx="104" cy="145" r="5" fill="#e8392c"/><circle cx="142" cy="145" r="12" fill="#23262d"/><circle cx="142" cy="145" r="5" fill="#e8392c"/><circle cx="174" cy="145" r="12" fill="#23262d"/><circle cx="174" cy="145" r="5" fill="#e8392c"/><path d="M104 145h70" stroke="#c9ced6" stroke-width="4.5"/></g>
    <g fill="#fff" opacity=".93"><circle cx="178" cy="52" r="12"/><circle cx="160" cy="38" r="16"/><circle cx="132" cy="28" r="19"/><circle cx="102" cy="22" r="15"/></g>
    <circle cx="214" cy="158" r="17" fill="#7a4a00"/><circle cx="214" cy="158" r="14" fill="#ffd22e"/><path d="M208 164q10-2 13-13M213 150l9-1 1 9" fill="none" stroke="#7a4a00" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'bowling': `
    <defs><linearGradient id="bwl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a0"/><stop offset="1" stop-color="#b9682a"/></linearGradient><radialGradient id="bwb" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#8fd0ff"/><stop offset=".35" stop-color="#3a55f0"/><stop offset="1" stop-color="#1a0a52"/></radialGradient></defs>
    <rect width="320" height="180" fill="#150833"/><rect width="320" height="60" fill="#2b1168"/>
    <circle cx="40" cy="30" r="17" fill="none" stroke="#39d5ff" stroke-width="4"/><circle cx="280" cy="30" r="17" fill="none" stroke="#ff4fa8" stroke-width="4"/>${[[36, 25], [44, 25], [40, 33]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#39d5ff"/><circle cx="${x + 240}" cy="${y}" r="2.4" fill="#ff4fa8"/>`).join('')}
    <path d="M116 58h88l112 122H4z" fill="url(#bwl)"/><g stroke="#8f4d1c" stroke-width="1.6" opacity=".55"><path d="M127 58L43 180M138 58L82 180M149 58l-28 122M171 58l28 122M182 58l56 122M193 58l84 122"/></g>
    <path d="M110 58L-8 172" stroke="#ff4fa8" stroke-width="7" stroke-linecap="round"/><path d="M110 58L-8 172" stroke="#ffd0e8" stroke-width="2.4"/><path d="M210 58L328 172" stroke="#39d5ff" stroke-width="7" stroke-linecap="round"/><path d="M210 58L328 172" stroke="#d8f6ff" stroke-width="2.4"/>
    <polygon points="${Array.from({ length: 24 }, (_, i) => {
      const a = (i * Math.PI) / 12;
      const r = i % 2 ? 46 : 78;
      return `${(160 + Math.cos(a) * r).toFixed(1)},${(82 + Math.sin(a) * r * 0.86).toFixed(1)}`;
    }).join(' ')}" fill="#ffe14d"/><polygon points="${Array.from({ length: 24 }, (_, i) => {
      const a = (i * Math.PI) / 12;
      const r = i % 2 ? 32 : 56;
      return `${(160 + Math.cos(a) * r).toFixed(1)},${(82 + Math.sin(a) * r * 0.86).toFixed(1)}`;
    }).join(' ')}" fill="#fff8d8"/>
    ${[[72, 62, -58, 1.05], [250, 58, 54, 1.05], [112, 36, -26, 0.95], [208, 34, 28, 0.95], [160, 38, 5, 0.9], [44, 118, -82, 1], [280, 114, 80, 1]]
      .map(([x, y, r, k]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M0-34c-6 0-8 5-8 10 0 6 3.500 8 3.500 14 0 7-7.500 10-7.500 22 0 9 3 17 5 21H7c2-4 5-12 5-21 0-12-7.500-15-7.500-22 0-6 3.500-8 3.500-14 0-5-2-10-8-10z" fill="#fff" stroke="#7a6a9a" stroke-width="2"/><path d="M3-32c4 2 5 5 5 8 0 6-3.500 8-3.500 14 0 7 7.500 10 7.500 22 0 9-3 17-5 21H2c5-8 6-16 5-23C5 2 1-2 1-10c0-7 5-12 2-22z" fill="#c9c3e0"/><path d="M-5.200-13h10.400M-5.600-8h11.200" stroke="#ee2f45" stroke-width="3.200"/></g>`)
      .join('')}
    <ellipse cx="164" cy="166" rx="46" ry="9" fill="#3a1500" opacity=".5"/><circle cx="160" cy="124" r="43" fill="url(#bwb)"/><path d="M121 141a43 43 0 0 0 79-2q-34 30-79 2z" fill="#ff5fc0" opacity=".55"/><ellipse cx="141" cy="101" rx="14" ry="8" fill="#fff" opacity=".75" transform="rotate(-36 141 101)"/><g fill="#0c0530"><ellipse cx="166" cy="106" rx="6" ry="5"/><ellipse cx="183" cy="112" rx="6" ry="5"/><ellipse cx="170" cy="124" rx="6.500" ry="5.500"/></g>
  `,
  xiangqi: `
    <defs><linearGradient id="xqw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3cd8e"/><stop offset="1" stop-color="#d59a4e"/></linearGradient><radialGradient id="xqp" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fff6dc"/><stop offset=".6" stop-color="#f1d29a"/><stop offset="1" stop-color="#cf9850"/></radialGradient></defs>
    <rect width="320" height="180" fill="url(#xqw)"/>
    <path d="M0 12h320M0 58h320M0 122h320M0 168h320M22 0v58M68 0v58M114 0v58M160 0v58M206 0v58M252 0v58M298 0v58M22 122v58M68 122v58M114 122v58M160 122v58M206 122v58M252 122v58M298 122v58" stroke="#6b3510" stroke-width="2.400"/>
    <g font-size="38" font-weight="900" text-anchor="middle" font-family="DFKai-SB,BiauKai,KaiTi,STKaiti,serif" fill="#7a3f14"><text x="38" y="104">楚</text><text x="282" y="104">漢</text></g>
    ${[[22, 12, '車', '#1f1b1b'], [298, 12, '馬', '#1f1b1b'], [68, 168, '兵', '#c4161c'], [252, 168, '炮', '#c4161c'], [206, 12, '士', '#1f1b1b'], [22, 168, '俥', '#c4161c']]
      .map(([x, y, t, c]) => `<circle cx="${x + 2}" cy="${y + 5}" r="21" fill="#4a2508" opacity=".5"/><circle cx="${x}" cy="${y}" r="21" fill="url(#xqp)" stroke="#8b5a26" stroke-width="1.600"/><circle cx="${x}" cy="${y}" r="17" fill="none" stroke="${c}" stroke-width="1.800"/><text x="${x}" y="${y + 9}" font-size="25" font-weight="900" text-anchor="middle" font-family="DFKai-SB,BiauKai,KaiTi,STKaiti,serif" fill="${c}">${t}</text>`)
      .join('')}
    <path d="M150 146Q128 108 152 70" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 11" opacity=".95"/>
    ${[[196, 62, 48, '將', '#1f1b1b'], [122, 112, 54, '俥', '#c4161c']]
      .map(([x, y, r, t, c]) => `<ellipse cx="${x + 5}" cy="${y + 12}" rx="${r + 1}" ry="${r - 3}" fill="#3d1c04" opacity=".5"/><circle cx="${x}" cy="${y + 5}" r="${r}" fill="#8b5a26"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#xqp)"/><circle cx="${x}" cy="${y}" r="${r * 0.81}" fill="none" stroke="${c}" stroke-width="3.600"/><text x="${x}" y="${y + r * 0.41}" font-size="${r * 1.17}" font-weight="900" text-anchor="middle" font-family="DFKai-SB,BiauKai,KaiTi,STKaiti,serif" fill="${c}" stroke="${c}" stroke-width="1.400">${t}</text>`)
      .join('')}
    <g transform="rotate(-8 246 124)"><rect x="196" y="100" width="104" height="44" rx="10" fill="#d8281e" stroke="#fff3c4" stroke-width="3.600"/><text x="248" y="132" font-size="29" font-weight="900" text-anchor="middle" fill="#fff3c4">將軍！</text></g>
  `,
  'dark-chess': `
    <defs><linearGradient id="dcw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9b878"/><stop offset="1" stop-color="#c0803e"/></linearGradient><radialGradient id="dcp" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fff6dc"/><stop offset=".6" stop-color="#f1d29a"/><stop offset="1" stop-color="#cf9850"/></radialGradient><radialGradient id="dcb" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#e2ab66"/><stop offset=".6" stop-color="#bd7c38"/><stop offset="1" stop-color="#8b5220"/></radialGradient></defs>
    <rect width="320" height="180" fill="url(#dcw)"/><path d="M0 60h320M0 120h320M40 0v180M100 0v180M160 0v180M220 0v180M280 0v180" stroke="#7a4517" stroke-width="3"/>
    ${[[10, 30], [70, 30], [130, 30], [190, 30], [250, 30], [310, 30], [10, 90], [310, 90], [10, 150], [310, 150], [130, 150], [190, 150]]
      .map(([x, y]) => `<ellipse cx="${x + 2}" cy="${y + 6}" rx="25" ry="24" fill="#4a2508" opacity=".5"/><circle cx="${x}" cy="${y}" r="25" fill="url(#dcb)"/><circle cx="${x}" cy="${y}" r="18" fill="none" stroke="#6b3a10" stroke-width="2.400"/><path d="M${x - 8} ${y}q0-8 8-8t8 8-8 8M${x} ${y + 8}q-5-3-3-7" fill="none" stroke="#6b3a10" stroke-width="2.600" stroke-linecap="round"/>`)
      .join('')}
    <g transform="translate(160 70)"><ellipse cx="4" cy="30" rx="24" ry="9" fill="#4a2508" opacity=".45"/><ellipse cx="4" rx="17" ry="33" fill="#8b5220"/><ellipse cx="-1" rx="15" ry="33" fill="url(#dcp)" stroke="#c4161c" stroke-width="2.400"/><path d="M-34-34q-8 10-8 22M36 34q8-10 8-22" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".9"/></g>
    ${[[78, 104, '帥', '#c4161c'], [242, 104, '將', '#1f1b1b']]
      .map(([x, y, t, c]) => `<ellipse cx="${x + 5}" cy="${y + 13}" rx="60" ry="55" fill="#3d1c04" opacity=".5"/><circle cx="${x}" cy="${y + 5}" r="58" fill="#8b5a26"/><circle cx="${x}" cy="${y}" r="58" fill="url(#dcp)"/><circle cx="${x}" cy="${y}" r="47" fill="none" stroke="${c}" stroke-width="4"/><text x="${x}" y="${y + 24}" font-size="68" font-weight="900" text-anchor="middle" font-family="DFKai-SB,BiauKai,KaiTi,STKaiti,serif" fill="${c}" stroke="${c}" stroke-width="1.500">${t}</text><path d="M${x - 45} ${y - 30}q14-20 38-24" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`)
      .join('')}
    ${star(160, 128, 11, '#ffe14d')}
  `,
  'shrimp-pond': `
    <defs><linearGradient id="spw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fa59b"/><stop offset="1" stop-color="#17585f"/></linearGradient><linearGradient id="sps" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2f3dc"/><stop offset=".5" stop-color="#b9c7a6"/><stop offset="1" stop-color="#6f8a7c"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#spw)"/><rect width="320" height="38" fill="#1f3340"/><path d="M0 38h320v7H0z" fill="#7cc4cc"/>
    <g fill="none" stroke="#c9fff0" stroke-width="3" opacity=".42" stroke-linejoin="round"><path d="M-6 66l34 12 30-18 40 16 26-22M28 78l-8 40 36 22 40-14 2-50M56 140l-10 44M96 126l30 26 44-10 8-40M126 152l-6 32M170 142l40 24 44-16 10-42 34-14M210 166l-4 20M254 150l36 20 36-14M264 108l-22-34 30-22M242 74l-44 6"/></g>
    <rect x="12" y="6" width="104" height="27" rx="6" fill="#d8281e" stroke="#ffd45e" stroke-width="3"/><text x="64" y="26" font-size="19" font-weight="900" text-anchor="middle" fill="#fff3c4">釣蝦場</text>
    <path d="M334 44Q268-6 196 12" fill="none" stroke="#e2582c" stroke-width="6.500" stroke-linecap="round"/><path d="M196 12L190 46" stroke="#fff" stroke-width="2"/>
    <ellipse cx="188" cy="158" rx="70" ry="15" fill="none" stroke="#e4fff8" stroke-width="4" opacity=".75"/><ellipse cx="188" cy="158" rx="42" ry="8" fill="none" stroke="#e4fff8" stroke-width="3" opacity=".8"/>
    <g fill="#e9fffa"><circle cx="118" cy="138" r="5"/><circle cx="106" cy="118" r="3.400"/><circle cx="262" cy="136" r="5"/><circle cx="276" cy="116" r="3.600"/><circle cx="140" cy="150" r="3.600"/><circle cx="244" cy="150" r="4"/></g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M172 76Q120 60 92 84M176 72Q136 44 100 52" stroke="#e58a4a" stroke-width="2.600"/><path d="M180 88Q150 116 116 98" stroke="#1d55d6" stroke-width="8"/><path d="M117 98Q104 96 98 82M117 98Q104 106 90 100" stroke="#1d55d6" stroke-width="7"/><path d="M188 98Q172 140 134 132" stroke="#2f74ff" stroke-width="9"/><path d="M135 132Q120 126 116 112M135 132Q120 140 104 134" stroke="#2f74ff" stroke-width="7.500"/><path d="M180 104Q168 130 142 128" stroke="#9cc4ff" stroke-width="2.400"/></g>
    <g stroke="#46625a" stroke-width="2.400" stroke-linecap="round"><path d="M206 98l-8 16M216 104l-6 17M226 108l-2 17M236 110l3 16"/></g>
    <g fill="#2f74ff" stroke="#173f9c" stroke-width="2"><ellipse cx="270" cy="146" rx="8" ry="17" transform="rotate(-48 270 146)"/><ellipse cx="256" cy="152" rx="8" ry="17" transform="rotate(-8 256 152)"/><ellipse cx="243" cy="146" rx="7" ry="15" transform="rotate(34 243 146)"/></g>
    <g fill="url(#sps)" stroke="#46625a" stroke-width="2.600"><ellipse cx="258" cy="130" rx="13" ry="11"/><ellipse cx="262" cy="114" rx="16" ry="13"/><ellipse cx="257" cy="97" rx="18" ry="16"/><ellipse cx="246" cy="83" rx="19" ry="18"/><ellipse cx="230" cy="74" rx="19" ry="19"/><path d="M232 50Q196 44 176 66L148 72 178 84Q196 104 228 96 214 74 232 50z"/></g>
    <circle cx="187" cy="69" r="6.500" fill="#12121a"/><circle cx="185" cy="67" r="2.200" fill="#fff"/><path d="M204 56q12-4 22-1" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/><path d="M190 46q-2 14 6 18" fill="none" stroke="#fff" stroke-width="2"/>
    <g transform="translate(44 124)"><ellipse cy="16" rx="26" ry="7" fill="none" stroke="#e4fff8" stroke-width="3.400" opacity=".8"/><rect x="-7" y="-28" width="14" height="44" rx="7" fill="#fdfdf6"/><path d="M-7-14v-7a7 7 0 0 1 14 0v7zM-7 0H7v8H-7z" fill="#2f86d1"/><path d="M0-28v-13" stroke="#ff5a3c" stroke-width="4" stroke-linecap="round"/></g>
    ${star(292, 74, 9, '#ffe14d')}${star(150, 34, 7, '#ffe14d')}
  `,
  'alley-cars': `
    <defs><linearGradient id="acr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#767d8b"/><stop offset="1" stop-color="#565c69"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#acr)"/><path d="M0 60h320M0 120h320M40 0v180M100 0v180M160 0v180M220 0v180M280 0v180" stroke="#fff" stroke-width="2" stroke-dasharray="9 7" opacity=".35"/>
    <path d="M160 2l20 22h-11v20h-18V24h-11z" fill="#ffe14d" stroke="#8a6400" stroke-width="2.400" stroke-linejoin="round"/>
    ${[[70, 30, 108, 50, 90, '#ffc91f', '#d99a00', 1], [250, 32, 108, 50, -90, '#ea4a40', '#b32c26'], [36, 122, 50, 106, 0, '#8a6fd1', '#6149a5'], [286, 124, 50, 106, 180, '#f4f5f7', '#c3c9d2'], [226, 122, 50, 106, 0, '#4db471', '#2f7d4b']]
      .map(([x, y, a, b, r, c, d, taxi]) => {
        const h = Math.max(a, b);
        return `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-22" y="${-h / 2 + 5}" width="50" height="${h}" rx="14" fill="#12161f" opacity=".35"/><g fill="#1f232c"><rect x="-28" y="-38" width="7" height="17" rx="3"/><rect x="21" y="-38" width="7" height="17" rx="3"/><rect x="-28" y="22" width="7" height="17" rx="3"/><rect x="21" y="22" width="7" height="17" rx="3"/></g><rect x="-25" y="${-h / 2}" width="50" height="${h}" rx="14" fill="${c}"/><path d="M11 ${-h / 2}a14 14 0 0 1 14 14v${h - 28}a14 14 0 0 1-14 14z" fill="${d}"/><path d="M-19-14q19-14 38 0l-4-15q-15-9-30 0z" fill="#2c4257"/><path d="M-17 26q17 9 34 0l-3 12q-14 7-28 0z" fill="#2c4257"/><rect x="-17" y="-13" width="34" height="38" rx="7" fill="${c}" stroke="${d}" stroke-width="2"/><g fill="#fff6c9"><rect x="-21" y="${-h / 2 + 1}" width="11" height="6" rx="3"/><rect x="10" y="${-h / 2 + 1}" width="11" height="6" rx="3"/></g><g fill="#e02d2d"><rect x="-21" y="${h / 2 - 6}" width="11" height="5" rx="2"/><rect x="10" y="${h / 2 - 6}" width="11" height="5" rx="2"/></g>${taxi ? '<rect x="-15" y="-1" width="30" height="15" rx="4" fill="#fffbe6"/><text y="11" font-size="11" font-weight="900" text-anchor="middle" fill="#c23321">TAXI</text>' : ''}</g>`;
      })
      .join('')}
    <g transform="translate(96 122)">${[['#ea4a40', -34], ['#f4f5f7', 0], ['#2f9c95', 34]].map(([c, y]) => `<g transform="translate(0 ${y})"><ellipse cx="2" cy="5" rx="25" ry="9" fill="#12161f" opacity=".35"/><rect x="-26" y="-4" width="12" height="8" rx="4" fill="#1f232c"/><rect x="14" y="-4" width="12" height="8" rx="4" fill="#1f232c"/><path d="M-13-12v24" stroke="#2b303a" stroke-width="4" stroke-linecap="round"/><rect x="-19" y="-9" width="15" height="18" rx="7" fill="${c}"/><rect x="-3" y="-10" width="24" height="20" rx="9" fill="${c}"/><rect x="0" y="-7" width="17" height="14" rx="6" fill="#2b303a"/></g>`).join('')}</g>
    <g transform="translate(160 118)"><rect x="-25" y="-66" width="56" height="138" rx="9" fill="#12161f" opacity=".4"/><g fill="#1f232c"><rect x="-32" y="-48" width="8" height="20" rx="3"/><rect x="24" y="-48" width="8" height="20" rx="3"/><rect x="-32" y="18" width="8" height="20" rx="3"/><rect x="24" y="18" width="8" height="20" rx="3"/></g><rect x="-27" y="-70" width="54" height="46" rx="9" fill="#ffd429"/><path d="M14-70h4a9 9 0 0 1 9 9v37H14z" fill="#e0a800"/><path d="M-21-44q21-9 42 0l-3-17q-18-8-36 0z" fill="#2c4257"/><rect x="-22" y="-69" width="12" height="6" rx="3" fill="#fff6c9"/><rect x="10" y="-69" width="12" height="6" rx="3" fill="#fff6c9"/><rect x="-29" y="-28" width="58" height="98" rx="6" fill="#3fb56a"/><path d="M15-28h8a6 6 0 0 1 6 6v92H15z" fill="#268547"/><rect x="-20" y="-18" width="40" height="52" rx="6" fill="#2f9a57"/><g fill="none" stroke="#fff" stroke-width="4.600" stroke-linecap="round">${[0, 120, 240].map((a) => `<g transform="translate(0 8) rotate(${a})"><path d="M-5-12.500a13.500 13.500 0 0 1 14 2.500"/><path d="M10-18v9H1" stroke-width="3.600" stroke-linejoin="round"/></g>`).join('')}</g><rect x="-22" y="42" width="44" height="22" rx="5" fill="#12331d"/><circle cx="-12" cy="52" r="8" fill="#ff9dbb"/><circle cx="2" cy="54" r="8" fill="#f3f3f3"/><circle cx="14" cy="51" r="7" fill="#7fc7ff"/></g>
    <g fill="#fff" stroke="#2b303a" stroke-width="2" stroke-linejoin="round"><path d="M196 74V50l18-5v24a6 5 0 1 1-4-4.500V54l-10 2.800V79a6 5 0 1 1-4-5z"/><path d="M120 78V56l12 5v7l-8-3v18a6 5 0 1 1-4-5z"/></g>
  `,
  'new-year-fireworks': `
    <defs><linearGradient id="nk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0f33"/><stop offset=".7" stop-color="#3a2a6e"/><stop offset="1" stop-color="#7a4585"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#nk)"/>
    ${[[58, 58, 50, '#ff4d5e', '#ffd0d4'], [262, 52, 54, '#ffcf33', '#fff4c2'], [226, 122, 28, '#4aa8ff', '#d5ebff'], [104, 118, 26, '#35d67c', '#d0ffe3']]
      .map(([x, y, r, c, p]) =>
        Array.from({ length: 18 }, (_, i) => {
          const a = (i * Math.PI) / 9;
          const k = i % 2 ? 0.74 : 1;
          const q = (m, dy = 0) => `${(x + Math.cos(a) * r * m * k).toFixed(1)} ${(y + Math.sin(a) * r * m * k + dy).toFixed(1)}`;
          return `<path d="M${q(0.26)}Q${q(0.7)} ${q(1, r * 0.1)}" fill="none" stroke="${i % 2 ? p : c}" stroke-width="${r > 40 ? 3.6 : 2.6}" stroke-linecap="round"/><circle cx="${q(1, r * 0.1).replace(' ', '" cy="')}" r="${r > 40 ? 2.8 : 2}" fill="#fff"/>`;
        }).join('')
      )
      .join('')}
    <path d="M0 146h18v-22h20v14h16v-26h22v30h18v-18h20v22h92v-20h18v-14h20v26h16v-32h22v24h18v-12h20v34H0z" fill="#1a1846"/>
    <g fill="#ffd98a">${[[22, 130], [30, 138], [60, 118], [68, 128], [60, 138], [100, 134], [108, 144], [214, 132], [222, 142], [234, 118], [242, 130], [270, 118], [278, 128], [270, 140], [306, 134]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="5"/>`).join('')}</g>
    <g stroke="#aef5ea" stroke-width="1.6"><path d="M142 152l5-32h26l5 32z" fill="#235069"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${145.5 + i} ${120 - i * 12}l-3-12h35l-3 12z" transform="translate(${-i} 0)" fill="${['#ff6b7a', '#ffcf33', '#35d67c', '#4aa8ff', '#c77dff', '#ff8fd0'][i]}"/>`).join('')}<path d="M152 48h16v-8h-16zM156 40h8v-8h-8zM160 32V14" fill="#2f6a80"/></g>
    <rect y="152" width="320" height="28" fill="#1c1b4a"/><g stroke-width="2.4" stroke-linecap="round" opacity=".8"><path d="M30 160h50M44 168h26" stroke="#ff8f9b"/><path d="M236 160h54M250 168h26" stroke="#ffe08a"/><path d="M146 160h28M152 168h16" stroke="#c9b8ff"/></g>
    <path d="M36 104L96 70 160 92 224 60" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${[[36, 104], [96, 70], [160, 92], [224, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="17" fill="#c77dff" opacity=".45"/><circle cx="${x}" cy="${y}" r="13" fill="#a94df5" stroke="#fff" stroke-width="3"/><path d="M${x} ${y - 7}l2.2 4.6 5 .6-3.7 3.5 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.5 5-.6z" fill="#fff"/>`).join('')}
  `,
  'home-run': `
    <defs><linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141c4d"/><stop offset="1" stop-color="#6a4a96"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#hs)"/>
    <g fill="#fff"><circle cx="126" cy="18" r="1.6"/><circle cx="164" cy="34" r="1.4"/><circle cx="92" cy="40" r="1.4"/><circle cx="296" cy="16" r="1.6"/></g>
    <path d="M22 104V34M298 104V34" stroke="#3a3560" stroke-width="6"/><g fill="#fff7c9"><rect x="2" y="12" width="42" height="24" rx="4"/><rect x="278" y="12" width="42" height="24" rx="4"/></g><g fill="#fff"><circle cx="12" cy="20" r="4"/><circle cx="23" cy="20" r="4"/><circle cx="34" cy="20" r="4"/><circle cx="288" cy="20" r="4"/><circle cx="299" cy="20" r="4"/><circle cx="310" cy="20" r="4"/></g>
    <path d="M0 74q160 30 320 0v52H0z" fill="#2d2a5c"/>
    ${Array.from({ length: 96 }, (_, i) => {
      const x = (i % 32) * 10 + (i >= 32 && i < 64 ? 5 : 0);
      const y = 90 + Math.floor(i / 32) * 10 - Math.abs(160 - x) * 0.07;
      return `<circle cx="${x}" cy="${y.toFixed(1)}" r="4" fill="${['#ff8fa3', '#ffd34d', '#7be0ff', '#ffffff', '#9ee37d', '#c9a2ff'][(i * 5 + Math.floor(i / 7)) % 6]}"/>`;
    }).join('')}
    <path d="M0 114q160 18 320 0v14H0z" fill="#17407c"/><path d="M0 113q160 18 320 0" fill="none" stroke="#ffd34d" stroke-width="3"/>
    <path d="M0 125q160 18 320 0v55H0z" fill="#33a852"/><path d="M0 160q150-26 320 2v18H0z" fill="#c27a42"/>
    <path d="M96 128Q150 104 206 66" fill="none" stroke="#ffe066" stroke-width="22" stroke-linecap="round" opacity=".4"/><path d="M112 121Q156 100 206 66" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".75"/>
    <polygon points="${Array.from({ length: 20 }, (_, i) => {
      const a = (i * Math.PI) / 10;
      const r = i % 2 ? 15 : 33;
      return `${(118 + Math.cos(a) * r).toFixed(1)},${(120 + Math.sin(a) * r).toFixed(1)}`;
    }).join(' ')}" fill="#ffe066"/>
    <path d="M62 150L132 112" stroke="#8a5320" stroke-width="17" stroke-linecap="round"/><path d="M62 150L132 112" stroke="#e0a45c" stroke-width="12" stroke-linecap="round"/>
    <path d="M10 180q2-40 34-40t36 40z" fill="#2f74e0"/><path d="M44 146l26 8" stroke="#2f74e0" stroke-width="15" stroke-linecap="round"/><circle cx="70" cy="150" r="9" fill="#fff"/>
    <path d="M20 88l2-23 17 12zM58 88l-2-23-17 12z" fill="#5a3a20"/><path d="M23 82l1-11 9 6zM55 82l-1-11-9 6z" fill="#fff"/><circle cx="39" cy="112" r="28" fill="#d9a767"/><path d="M11 110a28 28 0 0 1 56 0z" fill="#1f5fc4"/><path d="M50 106h34q4 0 3 5l-2 5H50z" fill="#17498f"/><ellipse cx="28" cy="94" rx="9" ry="5" fill="#fff" opacity=".5" transform="rotate(-28 28 94)"/>
    <path d="M51 116v14M42 118v12" stroke="#6b4423" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="123" r="3.6" fill="#1a1a24"/>
    <g transform="translate(228 54) rotate(18)"><circle r="37" fill="#fff"/><path d="M-37 0A37 37 0 0 0 37 0 44 44 0 0 1-37 0z" fill="#c9cfe2"/><path d="M-25-27Q-8 0-25 27M25-27Q8 0 25 27" fill="none" stroke="#e0303a" stroke-width="4"/><path d="M-24-16l9-4M-20-5h10M-20 6l10 1M-24 17l9 5M24-16l-9-4M20-5H10M20 6L10 7M24 17l-9 5" stroke="#e0303a" stroke-width="3" stroke-linecap="round"/></g>
  `,
  'billiards': `
    <rect width="320" height="180" fill="#6b3a1c"/><path d="M0 0h320v9H0zM0 171h320v9H0z" fill="#8f5529"/><rect x="16" y="16" width="288" height="148" rx="8" fill="#0d5f47"/><rect x="26" y="26" width="268" height="128" fill="#16916a"/>
    <ellipse cx="170" cy="84" rx="118" ry="52" fill="#22ab7e" opacity=".75"/>
    <g fill="#0a0d12">${[[22, 22], [160, 17], [298, 22], [22, 158], [160, 163], [298, 158]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14"/>`).join('')}</g><g fill="none" stroke="#d9a441" stroke-width="3">${[[22, 22], [160, 17], [298, 22], [22, 158], [160, 163], [298, 158]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15"/>`).join('')}</g>
    <path d="M112 96L196 88" stroke="#fff" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round" opacity=".9"/>
    <path d="M-10 122L76 100" stroke="#3b1d10" stroke-width="13"/><path d="M-10 122L76 100" stroke="#e2b36c" stroke-width="9"/><path d="M62 103.6L78 99.6" stroke="#fff" stroke-width="9"/><path d="M78 99.6l5-1.3" stroke="#3f8fe0" stroke-width="9"/>
    <ellipse cx="103" cy="112" rx="17" ry="8" fill="#000" opacity=".3"/><circle cx="100" cy="97" r="16" fill="#fdfdf6"/><path d="M84 97a16 16 0 0 0 32 0 19 19 0 0 1-32 0z" fill="#b9bfc6"/><ellipse cx="94" cy="90" rx="5.5" ry="3.4" fill="#fff" transform="rotate(-35 94 90)"/>
    ${[[212, 88, '#f6c21c', 1], [240, 72, '#2560d8', 2], [240, 104, '#e03131', 3], [268, 56, '#7a35c9', 12, 1], [268, 88, '#15181f', 8], [268, 120, '#f07c1c', 13, 1]]
      .map(([x, y, c, n, stripe]) => `<ellipse cx="${x + 3}" cy="${y + 14}" rx="16" ry="7" fill="#000" opacity=".28"/><circle cx="${x}" cy="${y}" r="16" fill="${stripe ? '#fdfdf6' : c}"/>${stripe ? `<path d="M${x - 14.4} ${y - 7}h28.8a16 16 0 0 1 0 14h-28.8a16 16 0 0 1 0-14z" fill="${c}"/>` : ''}<path d="M${x - 16} ${y}a16 16 0 0 0 32 0 19 19 0 0 1-32 0z" fill="#000" opacity=".22"/><circle cx="${x}" cy="${y}" r="8" fill="#fff"/><text x="${x}" y="${y + 4.2}" font-size="${n > 9 ? 10 : 12}" font-weight="900" text-anchor="middle" fill="#15181f">${n}</text><ellipse cx="${x - 6}" cy="${y - 9}" rx="4.6" ry="2.7" fill="#fff" opacity=".85" transform="rotate(-35 ${x - 6} ${y - 9})"/>`)
      .join('')}
    ${star(42, 52, 9, '#ffe066')}${star(196, 136, 7, '#ffe066')}
  `,
  'snack-link': `
    <defs><linearGradient id="sl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a57"/><stop offset="1" stop-color="#a34a63"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#sl)"/>
    <path d="M-4 8Q160 46 324 8" fill="none" stroke="#150d30" stroke-width="2.5"/>${[[22, 18], [68, 25], [114, 29], [160, 31], [206, 29], [252, 25], [298, 18]].map(([x, y], i) => `<circle cx="${x}" cy="${y + 4}" r="17" fill="#ff8a4a" opacity=".25"/><ellipse cx="${x}" cy="${y + 4}" rx="11" ry="9.5" fill="${i % 2 ? '#ffb02e' : '#f0453a'}"/><ellipse cx="${x}" cy="${y + 4}" rx="4" ry="9" fill="#fff0c0" opacity=".6"/>`).join('')}
    ${[[12, 48, '#fff6dc'], [76, 48, '#e6f6ff'], [184, 48, '#ffeaf1'], [248, 48, '#ecfade'], [12, 114, '#ecfade'], [76, 114, '#ffeaf1'], [184, 114, '#e6f6ff'], [248, 114, '#fff6dc']]
      .map(([x, y, c]) => `<rect x="${x}" y="${y + 4}" width="60" height="58" rx="11" fill="#c98d4e"/><rect x="${x}" y="${y}" width="60" height="57" rx="11" fill="${c}" stroke="#9a6b3a" stroke-width="2"/>`)
      .join('')}
    ${[[42, 77], [278, 143]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-32" y="-31" width="64" height="62" rx="13" fill="none" stroke="#ffcf1f" stroke-width="6"/><path d="M4-10l5-15" stroke="#ff5d8f" stroke-width="5.5" stroke-linecap="round"/><path d="M-15-9h30l-4 33h-22z" fill="#d8a877" stroke="#8a5a34" stroke-width="2.4" stroke-linejoin="round"/><g fill="#3a2118"><circle cx="-7" cy="19" r="3.4"/><circle cx="0" cy="20" r="3.4"/><circle cx="7" cy="18.6" r="3.4"/><circle cx="-3" cy="13" r="3.4"/><circle cx="4" cy="12.6" r="3.4"/></g><rect x="-18" y="-14" width="36" height="7" rx="3.5" fill="#fff" stroke="#b9a48e" stroke-width="1.6"/></g>`).join('')}
    <g transform="translate(106 77)"><path d="M-24-9h48a24 24 0 0 1-48 0z" fill="#2f9e4c"/><path d="M-20-9h40a20 20 0 0 1-40 0z" fill="#eafbd6"/><path d="M-17.500-9h35a17.500 17.500 0 0 1-35 0z" fill="#ff4f5c"/><g fill="#2a0d10"><ellipse cx="-8" cy="-4" rx="1.700" ry="2.700"/><ellipse cy="-2" rx="1.700" ry="2.700"/><ellipse cx="8" cy="-4" rx="1.700" ry="2.700"/></g></g>
    <g transform="translate(214 77)"><path d="M-17 24L16-24" stroke="#c79a5b" stroke-width="4"/>${[[-7, 11], [1, -1], [9, -13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9.500" fill="#e02c38" stroke="#8f1019" stroke-width="2"/><ellipse cx="${x - 3}" cy="${y - 4}" rx="3.200" ry="2" fill="#fff" opacity=".9"/>`).join('')}</g>
    <g transform="translate(278 77)"><path d="M0-7Q-15-15-12-23-4-20 0-25 4-20 12-23 15-15 0-7z" fill="#3fae5a"/><ellipse cy="8" rx="14.500" ry="17" fill="#ffc62e" stroke="#b97a0b" stroke-width="2.200"/><path d="M-11-2L10 19M-13 7L3 23M11-2L-10 19M13 7L-3 23M-4-8L14 9M4-8L-14 9" stroke="#d9930f" stroke-width="1.800"/></g>
    <g transform="translate(42 143)"><path d="M-17 7C-17-13-6-23 0-24 6-23 17-13 17 7z" fill="#f4fbff" stroke="#a9cfe3" stroke-width="2"/><g fill="#ffab1a" stroke="#cc6f00" stroke-width="1.500"><rect x="-13" y="-5" width="9" height="9" rx="2"/><rect x="-3" y="-10" width="9" height="9" rx="2"/><rect x="5" y="-3" width="9" height="9" rx="2"/></g><path d="M-23 6h46q-4 17-15 17H-8q-11 0-15-17z" fill="#58b8e8" stroke="#22719c" stroke-width="2.200"/></g>
    <g transform="translate(106 143)"><g fill="#e39a3c" stroke="#8f5410" stroke-width="2"><circle cx="-11" cy="8" r="11"/><circle cx="11" cy="8" r="11"/><circle cy="-7" r="11"/></g><g fill="#6b2c10"><path d="M-21 6a10 10 0 0 1 20 0q-5 5-10 0-5 4-10 0zM1 6a10 10 0 0 1 20 0q-5 5-10 0-5 4-10 0zM-10-9a10 10 0 0 1 20 0q-5 5-10 0-5 4-10 0z"/></g><path d="M-24 11h48l-6 14h-36z" fill="#f6e2b6" stroke="#b18f4e" stroke-width="2"/></g>
    <g transform="translate(214 143)"><circle r="21" fill="#efc777" stroke="#a5711f" stroke-width="2.400"/><path d="M0 0q6-5 8 3t-10 8-13-11 14-15 18 17" fill="none" stroke="#c98f35" stroke-width="2.600"/><g fill="#3f9e3b"><ellipse cx="-10" cy="-7" rx="3.500" ry="2" transform="rotate(30 -10 -7)"/><ellipse cx="9" cy="-10" rx="3.500" ry="2" transform="rotate(-24 9 -10)"/><ellipse cx="12" cy="7" rx="3.500" ry="2" transform="rotate(60 12 7)"/><ellipse cx="-7" cy="10" rx="3.500" ry="2" transform="rotate(-40 -7 10)"/></g></g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M42 108v2h118v0h118v2" stroke="#ff8a1f" stroke-width="13"/><path d="M42 108v2h118v0h118v2" stroke="#ffe066" stroke-width="7.500"/><path d="M42 108v2h118v0h118v2" stroke="#fff" stroke-width="3"/></g>
    ${star(160, 74, 11, '#ffe066')}${star(160, 146, 8, '#fff3b0')}
  `,
  'minesweeper': `
    <rect width="320" height="180" fill="#241a5c"/>
    ${['##1..1##', '#F2..2F#', '##3..3##', '#F2..2##', '##1..1##']
      .map((row, r) =>
        [...row]
          .map((c, k) => {
            const x = k * 40;
            const y = r * 40 - 10;
            if (c === '#' || c === 'F') {
              return `<rect x="${x + 1}" y="${y + 1}" width="38" height="38" rx="7" fill="#40239a"/><rect x="${x + 1}" y="${y + 1}" width="38" height="34" rx="7" fill="${(k + r) % 2 ? '#7d58f0' : '#7350e8'}"/><rect x="${x + 6}" y="${y + 4}" width="28" height="5" rx="2.5" fill="#fff" opacity="0.4"/>${c === 'F' ? `<path d="M${x + 15} ${y + 30}V${y + 8}" stroke="#fff4d0" stroke-width="3.5" stroke-linecap="round"/><path d="M${x + 16} ${y + 7}q10 0 17 7q-8 5-17 7z" fill="#ff3348"/>` : ''}`;
            }
            const floor = `<rect x="${x}" y="${y}" width="40" height="40" fill="${(k + r) % 2 ? '#ebe3d0' : '#f7f1e2'}"/>`;
            return c === '.' ? floor : `${floor}<text x="${x + 20}" y="${y + 31}" font-size="31" font-weight="900" text-anchor="middle" fill="${['', '#1d5fe0', '#137a38', '#d92a1c'][c]}">${c}</text>`;
          })
          .join('')
      )
      .join('')}
    <polygon points="${Array.from({ length: 28 }, (_, i) => {
      const a = (i * Math.PI) / 14 - Math.PI / 2;
      const r = i % 2 ? 56 : 78;
      return `${(160 + Math.cos(a) * r).toFixed(1)},${(90 + Math.sin(a) * r).toFixed(1)}`;
    }).join(' ')}" fill="#ff8a3c" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="160" cy="90" r="50" fill="#ffd45c"/>
    <path d="M160 36v108M106 90h108M122 52l76 76M198 52l-76 76" stroke="#12162a" stroke-width="11" stroke-linecap="round"/><circle cx="160" cy="90" r="37" fill="#12162a"/><circle cx="154" cy="84" r="27" fill="#2c3456"/><circle cx="150" cy="79" r="17" fill="#4a5583"/><ellipse cx="145" cy="73" rx="9" ry="5.5" fill="#fff" transform="rotate(-38 145 73)"/>
  `,
  'fruit-slice': `
    <rect width="320" height="180" fill="#84522f"/><path d="M0 45h320v45H0zM0 135h320v45H0z" fill="#7a4a2a"/><path d="M0 43h320v3H0zM0 89h320v3H0zM0 134h320v3H0z" fill="#5f381e"/>
    <g fill="#ff4d5a" opacity="0.4"><circle cx="150" cy="98" r="44"/><circle cx="92" cy="122" r="7"/><circle cx="214" cy="60" r="8"/><circle cx="206" cy="136" r="6"/></g>
    <g transform="translate(120,74) rotate(-24)"><path d="M-46 0a46 46 0 0 1 92 0z" fill="#2f8f3f"/><path d="M-30-6q4-24 14-32M0-6v-38M30-6q-4-24-14-32" fill="none" stroke="#1c5f29" stroke-width="5"/><ellipse rx="45" ry="15" fill="#dff5c9"/><ellipse rx="39" ry="11" fill="#ff4d5a"/><g fill="#2a1512"><circle cx="-22" r="2.5"/><circle cx="-7" cy="4" r="2.5"/><circle cx="9" cy="-3" r="2.5"/><circle cx="24" cy="2" r="2.5"/></g></g>
    <g transform="translate(168,122) rotate(-24)"><path d="M-46 0a46 46 0 0 0 92 0z" fill="#2f8f3f"/><path d="M-30 6q4 24 14 32M0 6v38M30 6q-4 24-14 32" fill="none" stroke="#1c5f29" stroke-width="5"/><ellipse rx="45" ry="15" fill="#dff5c9"/><ellipse rx="39" ry="11" fill="#ff4d5a"/><g fill="#2a1512"><circle cx="-24" cy="2" r="2.5"/><circle cx="-8" cy="-3" r="2.5"/><circle cx="8" cy="4" r="2.5"/><circle cx="23" r="2.5"/></g></g>
    <path d="M28 158Q150 104 296 22Q160 116 28 158z" fill="#fff"/>
    <g transform="translate(46,56)"><ellipse rx="30" ry="24" fill="#ff9f2e" transform="rotate(24)"/><ellipse cx="9" cy="5" rx="15" ry="12" fill="#ff6f3c"/><ellipse cy="-1" rx="20" ry="15" fill="#ff9f2e" transform="rotate(24)"/><ellipse cx="-10" cy="-11" rx="7" ry="4" fill="#fff" opacity="0.65"/></g>
    <g transform="translate(262,122)"><g fill="#7ccf5a"><path d="M-8-22L0-39 8-22z" transform="rotate(0)"/><path d="M-8-22L0-39 8-22z" transform="rotate(45)"/><path d="M-8-22L0-39 8-22z" transform="rotate(90)"/><path d="M-8-22L0-39 8-22z" transform="rotate(135)"/><path d="M-8-22L0-39 8-22z" transform="rotate(180)"/><path d="M-8-22L0-39 8-22z" transform="rotate(225)"/><path d="M-8-22L0-39 8-22z" transform="rotate(270)"/><path d="M-8-22L0-39 8-22z" transform="rotate(315)"/></g><circle r="28" fill="#e8388a"/><ellipse cx="-6" cy="-6" rx="16" ry="14" fill="#f25aa2"/></g>
    <g transform="translate(238,34) rotate(-10)"><g fill="#c9252d"><rect x="-22" y="-14" width="13" height="30" rx="4"/><rect x="-6" y="-18" width="13" height="30" rx="4"/><rect x="10" y="-14" width="13" height="30" rx="4"/></g><g fill="#ffd23f"><path d="M-22-9h13v5h-13zM-6-13H7v5H-6zM10-9h13v5H10z"/></g><path d="M0-18q8-8 16-4" fill="none" stroke="#f2e3c2" stroke-width="3"/><circle cx="18" cy="-22" r="7" fill="#ff9f43"/><circle cx="18" cy="-22" r="3.5" fill="#fff6c2"/></g>
  `,
  'mahjong-merge': `
    <rect width="320" height="180" fill="#12523c"/><path d="M0 0h54v45H0zM108 0h54v45h-54zM216 0h54v45h-54zM54 45h54v45H54zM162 45h54v45h-54zM270 45h50v45h-50zM0 90h54v45H0zM108 90h54v45h-54zM216 90h54v45h-54zM54 135h54v45H54zM162 135h54v45h-54zM270 135h50v45h-50z" fill="#165d45"/>
    <circle cx="160" cy="88" r="70" fill="#ffe066" opacity="0.16"/><circle cx="160" cy="88" r="52" fill="#ffe066" opacity="0.18"/>
    <g font-family="'DFKai-SB','BiauKai','Kaiti TC','Noto Serif TC',serif" font-weight="900" text-anchor="middle"><g transform="translate(58,92) rotate(-8) scale(1.05)"><rect x="-26" y="-31" width="52" height="68" rx="8" fill="#1d7a53"/><rect x="-26" y="-34" width="52" height="66" rx="8" fill="#d9cba4"/><rect x="-26" y="-36" width="52" height="62" rx="8" fill="#ffecb8"/><text y="-9" font-size="25" fill="#1c2b4a">三</text><text y="18" font-size="24" fill="#c9252d">萬</text></g><g transform="translate(262,92) rotate(8) scale(1.05)"><rect x="-26" y="-31" width="52" height="68" rx="8" fill="#1d7a53"/><rect x="-26" y="-34" width="52" height="66" rx="8" fill="#d9cba4"/><rect x="-26" y="-36" width="52" height="62" rx="8" fill="#ffecb8"/><text y="-9" font-size="25" fill="#1c2b4a">三</text><text y="18" font-size="24" fill="#c9252d">萬</text></g><g transform="translate(160,92) rotate(0) scale(1.6)"><rect x="-26" y="-31" width="52" height="68" rx="8" fill="#1d7a53"/><rect x="-26" y="-34" width="52" height="66" rx="8" fill="#d9cba4"/><rect x="-26" y="-36" width="52" height="62" rx="8" fill="#ffdfa0"/><text y="-9" font-size="25" fill="#1c2b4a">四</text><text y="18" font-size="24" fill="#c9252d">萬</text></g><g transform="translate(24,28) rotate(-12) scale(0.62)"><rect x="-26" y="-31" width="52" height="68" rx="8" fill="#1d7a53"/><rect x="-26" y="-34" width="52" height="66" rx="8" fill="#d9cba4"/><rect x="-26" y="-36" width="52" height="62" rx="8" fill="#ffd0cc"/><text y="12" font-size="44" fill="#d3202a">中</text></g><g transform="translate(296,28) rotate(12) scale(0.62)"><rect x="-26" y="-31" width="52" height="68" rx="8" fill="#1d7a53"/><rect x="-26" y="-34" width="52" height="66" rx="8" fill="#d9cba4"/><rect x="-26" y="-36" width="52" height="62" rx="8" fill="#d2f5b8"/><text y="12" font-size="42" fill="#12803f">發</text></g><g transform="translate(30,164) rotate(10) scale(0.62)"><rect x="-26" y="-31" width="52" height="68" rx="8" fill="#1d7a53"/><rect x="-26" y="-34" width="52" height="66" rx="8" fill="#d9cba4"/><rect x="-26" y="-36" width="52" height="62" rx="8" fill="#e6bcf5"/><text y="12" font-size="44" fill="#1c2b6a">東</text></g><g transform="translate(290,164) rotate(-10) scale(0.62)"><rect x="-26" y="-31" width="52" height="68" rx="8" fill="#1d7a53"/><rect x="-26" y="-34" width="52" height="66" rx="8" fill="#d9cba4"/><rect x="-26" y="-36" width="52" height="62" rx="8" fill="#fffdf3"/><text y="-9" font-size="25" fill="#1c2b4a">一</text><text y="18" font-size="24" fill="#c9252d">萬</text></g></g>
    <g fill="#ffe066"><path d="M94 82v-10l16 16-16 16V94H86V82zM226 82v-10l-16 16 16 16V94h8V82z"/><path d="M118 22l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM206 142l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></g>
  `,
  'pipe-garden': `
    <rect width="320" height="180" fill="#bfe7f7"/><g fill="#fff"><circle cx="30" cy="26" r="11"/><circle cx="46" cy="21" r="14"/><circle cx="62" cy="27" r="10"/></g><rect y="144" width="320" height="36" fill="#8a5a34"/><path d="M0 150h320v8H0zM0 166h320v7H0z" fill="#a06c42"/><rect y="134" width="320" height="12" fill="#8fcf6a"/>
    <rect x="72" y="8" width="168" height="126" rx="9" fill="#6d4526"/><path d="M78 14h52v38H78zM130 52h52v38h-52zM182 14h52v38h-52zM78 90h52v38H78zM182 90h52v38h-52z" fill="#e2c496"/><path d="M130 14h52v38h-52zM78 52h52v38H78zM182 52h52v38h-52zM130 90h52v38h-52z" fill="#ecd6b0"/>
    <g fill="none" stroke-linejoin="round"><path d="M36 33H104V71H156V109H262" stroke="#1766a6" stroke-width="20"/><path d="M36 33H104V71H156V109H262" stroke="#39b6f5" stroke-width="14"/><path d="M36 33H104V71H156V109H262" stroke="#c9efff" stroke-width="4"/><path d="M156 16V33H180M208 52V71H232M80 109H104V126" stroke="#59636e" stroke-width="18"/><path d="M156 16V33H180M208 52V71H232M80 109H104V126" stroke="#a9b4be" stroke-width="12"/><path d="M156 16V33H180M208 52V71H232M80 109H104V126" stroke="#e3e9ee" stroke-width="3"/></g>
    <circle cx="44" cy="33" r="15" fill="#d8342b"/><path d="M34 31h20v4H34zM42 23h4v20h-4z" fill="#fff"/>
    <g transform="translate(280,112)"><ellipse cx="-16" cy="12" rx="18" ry="11" fill="#4c9e3f" transform="rotate(24 -16 12)"/><ellipse cx="16" cy="12" rx="18" ry="11" fill="#4c9e3f" transform="rotate(-24 16 12)"/><circle r="22" fill="#79c95d"/><circle cx="-4" cy="-5" r="13" fill="#a6e384"/><circle cx="-7" r="2.5" fill="#24481c"/><circle cx="7" r="2.5" fill="#24481c"/><path d="M-5 7q5 5 10 0" fill="none" stroke="#24481c" stroke-width="2.5" stroke-linecap="round"/></g>
    <g fill="#39b6f5"><circle cx="256" cy="84" r="4"/><circle cx="270" cy="76" r="3"/><circle cx="296" cy="80" r="4"/></g>
  `,
  'temple-drum': `
    <rect width="320" height="180" fill="#2a1744"/><g fill="#fff"><circle cx="20" cy="14" r="1.5"/><circle cx="96" cy="10" r="1.5"/><circle cx="212" cy="12" r="1.5"/><circle cx="296" cy="18" r="1.5"/></g>
    <path d="M0 62Q34 58 50 24Q160 42 270 24Q286 58 320 62V82H0z" fill="#c8452e"/><rect y="78" width="320" height="6" fill="#f0b429"/><rect y="84" width="320" height="96" fill="#6d1f2b"/><path d="M4 84h22v96H4zM294 84h22v96h-22z" fill="#b5342c"/>
    <g><ellipse cx="84" cy="146" rx="60" ry="30" fill="#7a1016"/><rect x="24" y="110" width="120" height="36" fill="#c4242b"/><ellipse cx="84" cy="110" rx="60" ry="22" fill="#e2c89a"/><ellipse cx="84" cy="110" rx="51" ry="17" fill="#fbeed2"/><g fill="#f0b429"><circle cx="34" cy="136" r="3.5"/><circle cx="54" cy="136" r="3.5"/><circle cx="74" cy="136" r="3.5"/><circle cx="94" cy="136" r="3.5"/><circle cx="114" cy="136" r="3.5"/><circle cx="130" cy="136" r="3.5"/></g></g>
    <g stroke="#e8b679" stroke-width="7" stroke-linecap="round"><path d="M60 100L26 58M108 100l30-44"/></g><circle cx="60" cy="102" r="7" fill="#fff"/><circle cx="108" cy="102" r="7" fill="#fff"/>
    <path d="M186 176V92h104v84" fill="none" stroke="#7a1016" stroke-width="8"/><circle cx="238" cy="134" r="38" fill="#93620a"/><circle cx="238" cy="132" r="36" fill="#e2a62a"/><circle cx="238" cy="132" r="26" fill="#f0b429"/><circle cx="238" cy="132" r="11" fill="#ffe28a"/>
    <g font-weight="900" fill="#fff" text-anchor="middle" font-size="22"><circle cx="84" cy="34" r="24"/><circle cx="84" cy="34" r="20" fill="#e5383b"/><text x="84" y="42">咚</text><circle cx="238" cy="48" r="24"/><circle cx="238" cy="48" r="20" fill="#f0b429"/><text x="238" y="56">鏘</text></g>
    <g><ellipse cx="162" cy="86" rx="19" ry="10" fill="#fff"/><circle cx="162" cy="64" r="27" fill="#e5383b"/><circle cx="141" cy="44" r="8" fill="#f0b429"/><circle cx="183" cy="44" r="8" fill="#f0b429"/><circle cx="162" cy="40" r="7" fill="#2f9e6e"/><circle cx="151" cy="60" r="8.5" fill="#fff"/><circle cx="173" cy="60" r="8.5" fill="#fff"/><circle cx="151" cy="61" r="4" fill="#20130f"/><circle cx="173" cy="61" r="4" fill="#20130f"/><ellipse cx="162" cy="74" rx="10" ry="6" fill="#f0b429"/></g>
  `,
  'chick-home': `
    <rect width="320" height="180" fill="#86c95f"/><path d="M0 40h320v28H0zM0 96h320v28H0zM0 152h320v28H0z" fill="#93d36b"/>
    <path d="M14 78h84v-34h-84z" fill="#b5482f"/><path d="M14 50h84v6H14zM14 62h84v6H14z" fill="#c95a3d"/><path d="M4 48l52-36 52 36z" fill="#6e2f1d"/><path d="M42 78V60a14 14 0 0 1 28 0v18z" fill="#3b1a10"/>
    <g fill="#fff"><circle cx="130" cy="30" r="4"/><circle cx="236" cy="70" r="4"/><circle cx="22" cy="130" r="4"/><circle cx="300" cy="118" r="4"/></g><g fill="#ff9eb5"><circle cx="172" cy="22" r="4"/><circle cx="62" cy="166" r="4"/><circle cx="196" cy="166" r="4"/></g>
    <g><ellipse cx="124" cy="140" rx="36" ry="7" opacity="0.18"/><path d="M116 128v14M134 128v14" stroke="#f08c1e" stroke-width="6"/><path d="M146 104l26-20-6 36z" fill="#e8dfd0"/><ellipse cx="124" cy="108" rx="34" ry="27" fill="#fff"/><circle cx="98" cy="84" r="20" fill="#fff"/><ellipse cx="130" cy="111" rx="18" ry="13" fill="#e8dfd0"/><circle cx="92" cy="63" r="8" fill="#e5383b"/><circle cx="104" cy="62" r="8" fill="#e5383b"/><path d="M80 80l-17 8 17 7z" fill="#f5a21b"/><ellipse cx="84" cy="101" rx="5" ry="8" fill="#e5383b"/><circle cx="92" cy="81" r="4" fill="#2b1a10"/></g>
    <g transform="translate(186,124) scale(1)"><ellipse cy="15" rx="13" ry="4" opacity="0.18"/><circle r="15" fill="#ffe14d"/><circle cx="-2" cy="-3" r="11" fill="#fff08a"/><circle cx="-1" cy="-4" r="2.2" fill="#3a2a10"/><circle cx="8" cy="-4" r="2.2" fill="#3a2a10"/><path d="M0 1h8l-4 6z" fill="#f28c1a"/></g><g transform="translate(222,130) scale(1)"><ellipse cy="15" rx="13" ry="4" opacity="0.18"/><circle r="15" fill="#ffe14d"/><circle cx="-2" cy="-3" r="11" fill="#fff08a"/><circle cx="-1" cy="-4" r="2.2" fill="#3a2a10"/><circle cx="8" cy="-4" r="2.2" fill="#3a2a10"/><path d="M0 1h8l-4 6z" fill="#f28c1a"/></g><g transform="translate(256,122) scale(1)"><ellipse cy="15" rx="13" ry="4" opacity="0.18"/><circle r="15" fill="#ffe14d"/><circle cx="-2" cy="-3" r="11" fill="#fff08a"/><circle cx="-1" cy="-4" r="2.2" fill="#3a2a10"/><circle cx="8" cy="-4" r="2.2" fill="#3a2a10"/><path d="M0 1h8l-4 6z" fill="#f28c1a"/></g>
    <g transform="translate(284,84)"><ellipse cy="30" rx="30" ry="6" opacity="0.18"/><path d="M-26-10l6-24 18 14zM26-10l-6-24-18 14z" fill="#7d8797"/><ellipse rx="29" ry="25" fill="#7d8797"/><ellipse cx="-11" cy="-3" rx="4.5" ry="6" fill="#ffe066"/><ellipse cx="11" cy="-3" rx="4.5" ry="6" fill="#ffe066"/><path d="M-11-8v10M11-8v10" stroke="#1d1712" stroke-width="2.5"/><path d="M-4 6h8l-4 5z" fill="#ff9eb5"/><path d="M-18 8l-14-3M-18 12l-14 3M18 8l14-3M18 12l14 3" stroke="#fff" stroke-width="2"/></g>
  `,
  'sheep-count': `
    <rect width="320" height="180" fill="#30306a"/><g fill="#fff"><circle cx="30" cy="26" r="2"/><circle cx="84" cy="14" r="1.5"/><circle cx="118" cy="40" r="2"/><circle cx="206" cy="18" r="2"/><circle cx="250" cy="66" r="1.5"/><circle cx="20" cy="72" r="1.5"/><circle cx="300" cy="80" r="2"/></g>
    <circle cx="52" cy="44" r="24" fill="#fff2c0"/><circle cx="42" cy="37" r="21" fill="#30306a"/><ellipse cx="70" cy="178" rx="170" ry="62" fill="#3d5a63"/><ellipse cx="270" cy="186" rx="150" ry="62" fill="#466a6c"/><rect y="142" width="320" height="38" fill="#5c8f6d"/>
    <g fill="#e9d3ad" stroke="#b08d5b" stroke-width="2"><rect x="112" y="116" width="98" height="9" rx="3"/><rect x="112" y="136" width="98" height="9" rx="3"/><rect x="120" y="98" width="12" height="66" rx="4"/><rect x="155" y="98" width="12" height="66" rx="4"/><rect x="190" y="98" width="12" height="66" rx="4"/></g>
    <g transform="translate(164,62) rotate(0)"><path d="M-14 14l-9 12M14 14l9 12" stroke="#4b3b45" stroke-width="7" stroke-linecap="round"/><g fill="#d9d6e6"><circle cx="-17" cy="-1" r="15"/><circle cy="-7" r="17"/><circle cx="17" cy="-1" r="15"/><circle cx="-9" cy="10" r="13"/><circle cx="11" cy="10" r="13"/></g><g fill="#fff"><circle cx="-17" cy="-4" r="14"/><circle cy="-10" r="16"/><circle cx="17" cy="-4" r="14"/><circle cx="-9" cy="6" r="13"/><circle cx="11" cy="6" r="13"/><circle cx="29" cy="2" r="8"/></g><ellipse cx="-31" cy="-6" rx="11" ry="14" fill="#5a4752"/><ellipse cx="-27" cy="-18" rx="11" ry="8" fill="#fff"/><circle cx="-35" cy="-7" r="3" fill="#fff"/><circle cx="-36" cy="-7" r="1.6" fill="#20160f"/></g><g transform="translate(268,128) rotate(8)"><path d="M-14 14l-9 12M14 14l9 12" stroke="#4b3b45" stroke-width="7" stroke-linecap="round"/><g fill="#d9d6e6"><circle cx="-17" cy="-1" r="15"/><circle cy="-7" r="17"/><circle cx="17" cy="-1" r="15"/><circle cx="-9" cy="10" r="13"/><circle cx="11" cy="10" r="13"/></g><g fill="#fff"><circle cx="-17" cy="-4" r="14"/><circle cy="-10" r="16"/><circle cx="17" cy="-4" r="14"/><circle cx="-9" cy="6" r="13"/><circle cx="11" cy="6" r="13"/><circle cx="29" cy="2" r="8"/></g><ellipse cx="-31" cy="-6" rx="11" ry="14" fill="#5a4752"/><ellipse cx="-27" cy="-18" rx="11" ry="8" fill="#fff"/><circle cx="-35" cy="-7" r="3" fill="#fff"/><circle cx="-36" cy="-7" r="1.6" fill="#20160f"/></g><g transform="translate(56,134) rotate(-6)"><path d="M-14 14l-9 12M14 14l9 12" stroke="#4b3b45" stroke-width="7" stroke-linecap="round"/><g fill="#d9d6e6"><circle cx="-17" cy="-1" r="15"/><circle cy="-7" r="17"/><circle cx="17" cy="-1" r="15"/><circle cx="-9" cy="10" r="13"/><circle cx="11" cy="10" r="13"/></g><g fill="#fff"><circle cx="-17" cy="-4" r="14"/><circle cy="-10" r="16"/><circle cx="17" cy="-4" r="14"/><circle cx="-9" cy="6" r="13"/><circle cx="11" cy="6" r="13"/><circle cx="29" cy="2" r="8"/></g><ellipse cx="-31" cy="-6" rx="11" ry="14" fill="#5a4752"/><ellipse cx="-27" cy="-18" rx="11" ry="8" fill="#fff"/><circle cx="-35" cy="-7" r="3" fill="#fff"/><circle cx="-36" cy="-7" r="1.6" fill="#20160f"/></g>
    <g font-family="sans-serif" font-weight="900" fill="#ffe066" text-anchor="middle"><text x="100" y="98" font-size="26">1</text><text x="222" y="48" font-size="32">2</text></g>
  `,
  'rubber-band': `
    <rect width="320" height="180" fill="#7c3049"/><path d="M0 0h32v128H0zM64 0h32v128H64zM128 0h32v128h-32zM192 0h32v128h-32zM256 0h32v128h-32z" fill="#87384f"/>
    <path d="M0 0h40v12a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="#e5484d"/><path d="M40 0h40v12a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="#fff3e0"/><path d="M80 0h40v12a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="#e5484d"/><path d="M120 0h40v12a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="#fff3e0"/><path d="M160 0h40v12a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="#e5484d"/><path d="M200 0h40v12a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="#fff3e0"/><path d="M240 0h40v12a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="#e5484d"/><path d="M280 0h40v12a14 14 0 0 1-14 14h-12a14 14 0 0 1-14-14z" fill="#fff3e0"/>
    <rect y="96" width="320" height="10" fill="#d9a066"/><rect y="106" width="320" height="6" opacity="0.22"/>
    <rect x="17" y="50" width="34" height="46" rx="5" fill="#c9d2da"/><rect x="17" y="57" width="34" height="32" fill="#2f9e8f"/><rect x="22" y="57" width="6" height="32" fill="#fff" opacity="0.45"/><circle cx="38" cy="73" r="8" fill="#fff"/><rect x="65" y="50" width="34" height="46" rx="5" fill="#c9d2da"/><rect x="65" y="57" width="34" height="32" fill="#f08c2e"/><rect x="70" y="57" width="6" height="32" fill="#fff" opacity="0.45"/><circle cx="86" cy="73" r="8" fill="#fff"/><rect x="267" y="50" width="34" height="46" rx="5" fill="#c9d2da"/><rect x="267" y="57" width="34" height="32" fill="#7a5af0"/><rect x="272" y="57" width="6" height="32" fill="#fff" opacity="0.45"/><circle cx="288" cy="73" r="8" fill="#fff"/>
    <path d="M128 92q7-6 8-20q3-22 24-22t24 22q1 14 8 20z" fill="#ffcf33"/><circle cx="160" cy="96" r="7" fill="#c98a10"/><ellipse cx="150" cy="68" rx="4" ry="9" fill="#fff3b8"/>
    <ellipse cx="236" cy="68" rx="19" ry="22" fill="#4db5ff"/><ellipse cx="229" cy="59" rx="4" ry="6" fill="#fff" opacity="0.8"/><path d="M236 90l-4 6h8z" fill="#4db5ff"/>
    <rect y="136" width="320" height="44" fill="#b06a3b"/><rect y="136" width="320" height="6" fill="#c47d4a"/>
    <g fill="#fff"><circle cx="166" cy="122" r="4"/><circle cx="169" cy="140" r="4" opacity="0.8"/><circle cx="172" cy="156" r="3.5" opacity="0.6"/></g>
    <ellipse cx="163" cy="104" rx="19" ry="11" fill="none" stroke="#ff9f43" stroke-width="7" transform="rotate(-70 163 104)"/>
    <g stroke="#ffe066" stroke-width="5" stroke-linecap="round"><path d="M126 46l-9-9M194 46l9-9M160 40V30"/></g>
  `,
  'sky-lantern': `
    <rect width="320" height="180" fill="#232a5c"/><rect y="110" width="320" height="70" fill="#4c4a86"/><g fill="#fff"><circle cx="24" cy="30" r="2"/><circle cx="70" cy="60" r="1.5"/><circle cx="110" cy="22" r="2"/><circle cx="222" cy="30" r="1.5"/><circle cx="250" cy="92" r="2"/><circle cx="208" cy="66" r="1.5"/></g>
    <ellipse cx="60" cy="184" rx="130" ry="50" fill="#28365c"/><ellipse cx="270" cy="188" rx="120" ry="48" fill="#22304f"/>
    <rect x="6" y="154" width="44" height="34" fill="#17213a"/><rect x="1" y="149" width="54" height="7" fill="#6e2f2f"/><rect x="14" y="162" width="9" height="10" fill="#ffd27a"/><rect x="32" y="162" width="9" height="10" fill="#ffd27a"/><rect x="60" y="146" width="44" height="34" fill="#17213a"/><rect x="55" y="141" width="54" height="7" fill="#6e2f2f"/><rect x="68" y="154" width="9" height="10" fill="#ffd27a"/><rect x="86" y="154" width="9" height="10" fill="#ffd27a"/><rect x="114" y="154" width="44" height="34" fill="#17213a"/><rect x="109" y="149" width="54" height="7" fill="#6e2f2f"/><rect x="122" y="162" width="9" height="10" fill="#ffd27a"/><rect x="140" y="162" width="9" height="10" fill="#ffd27a"/><rect x="168" y="146" width="44" height="34" fill="#17213a"/><rect x="163" y="141" width="54" height="7" fill="#6e2f2f"/><rect x="176" y="154" width="9" height="10" fill="#ffd27a"/><rect x="194" y="154" width="9" height="10" fill="#ffd27a"/><rect x="222" y="154" width="44" height="34" fill="#17213a"/><rect x="217" y="149" width="54" height="7" fill="#6e2f2f"/><rect x="230" y="162" width="9" height="10" fill="#ffd27a"/><rect x="248" y="162" width="9" height="10" fill="#ffd27a"/><rect x="276" y="146" width="44" height="34" fill="#17213a"/><rect x="271" y="141" width="54" height="7" fill="#6e2f2f"/><rect x="284" y="154" width="9" height="10" fill="#ffd27a"/><rect x="302" y="154" width="9" height="10" fill="#ffd27a"/>
    <circle cx="160" cy="76" r="76" fill="#ffbe5a" opacity="0.2"/><circle cx="160" cy="76" r="56" fill="#ffbe5a" opacity="0.2"/>
    <path d="M136 126Q112 70 126 34Q160 8 194 34Q208 70 184 126z" fill="#f0663a"/><path d="M136 126Q124 98 119 78h82Q196 98 184 126z" fill="#ffb14d"/><path d="M150 126Q142 70 148 22M170 126Q178 70 172 22" fill="none" stroke="#8a2a10" stroke-width="2" opacity="0.4"/><ellipse cx="160" cy="126" rx="24" ry="6" fill="#8a3a12"/><path d="M160 104q13 14 0 26q-13-12 0-26z" fill="#fff2a8"/>
    <text x="160" y="86" text-anchor="middle" font-size="38" font-weight="900" font-family="sans-serif" fill="#5e1408">福</text>
    <g transform="translate(52,96) scale(0.42)"><path d="M-24 50Q-48-6-34-42Q0-68 34-42Q48-6 24 50z" fill="#f0763f"/><path d="M-24 50Q-36 22-41 2h82Q36 22 24 50z" fill="#ffc45c"/></g><g transform="translate(92,40) scale(0.26)"><path d="M-24 50Q-48-6-34-42Q0-68 34-42Q48-6 24 50z" fill="#f0763f"/><path d="M-24 50Q-36 22-41 2h82Q36 22 24 50z" fill="#ffc45c"/></g><g transform="translate(272,72) scale(0.36)"><path d="M-24 50Q-48-6-34-42Q0-68 34-42Q48-6 24 50z" fill="#f0763f"/><path d="M-24 50Q-36 22-41 2h82Q36 22 24 50z" fill="#ffc45c"/></g><g transform="translate(232,110) scale(0.24)"><path d="M-24 50Q-48-6-34-42Q0-68 34-42Q48-6 24 50z" fill="#f0763f"/><path d="M-24 50Q-36 22-41 2h82Q36 22 24 50z" fill="#ffc45c"/></g>
  `,
  'coin-pusher': `
    <rect width="320" height="180" fill="#5b2a86"/><rect x="20" y="0" width="280" height="150" fill="#1f8a70"/><path d="M52 0h32v150H52zM116 0h32v150h-32zM180 0h32v150h-32zM244 0h32v150h-32z" fill="#239b7e"/>
    <rect x="20" y="0" width="280" height="52" fill="#ffcf5c"/><rect x="20" y="46" width="280" height="12" fill="#f0b429"/><rect x="20" y="58" width="280" height="5" opacity="0.2"/>
    <g fill="#c98a10">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${34 + i * 38}" y="49" width="20" height="5"/>`).join('')}</g>
    <rect x="20" y="146" width="280" height="8" fill="#14614e"/><rect x="20" y="154" width="280" height="26" fill="#2b0f45"/>
    ${[[42, 84, 0], [76, 76, 0], [108, 92, 1], [52, 118, 0], [86, 112, 0], [120, 126, 0], [212, 80, 0], [244, 90, 1], [278, 78, 0], [206, 114, 0], [238, 124, 0], [272, 112, 0], [64, 144, 1], [262, 146, 0], [100, 160, 0], [214, 160, 1]].map(([x, y, g]) => `<circle cx="${x}" cy="${y + 4}" r="17" fill="${g ? '#9a6200' : '#7c4a22'}"/><circle cx="${x}" cy="${y}" r="17" fill="${g ? '#ffcf33' : '#d99a5b'}"/><circle cx="${x}" cy="${y}" r="12" fill="none" stroke="${g ? '#e2a200' : '#b57438'}" stroke-width="2.5"/>`).join('')}
    <g><path d="M130 98l4-34 22 12zM194 98l-4-34-22 12z" fill="#fffaf0"/><ellipse cx="162" cy="108" rx="36" ry="33" fill="#d9c3a5"/><ellipse cx="162" cy="106" rx="35" ry="32" fill="#fffaf0"/><ellipse cx="149" cy="101" rx="4" ry="5.5" fill="#3a2115"/><ellipse cx="175" cy="101" rx="4" ry="5.5" fill="#3a2115"/><ellipse cx="162" cy="109" rx="3.4" ry="2.6" fill="#e0645a"/><path d="M155 113q3.5 5 7 0q3.5 5 7 0" fill="none" stroke="#3a2115" stroke-width="2.2" stroke-linecap="round"/><rect x="139" y="121" width="46" height="7" rx="3" fill="#d8342b"/><circle cx="162" cy="129" r="7.5" fill="#ffcf33"/></g>
  `,
  'traffic-police': `
    <rect width="320" height="180" fill="#a5d6a0"/><rect x="12" y="10" width="92" height="42" rx="7" fill="#f3c9a0"/><rect x="216" y="10" width="92" height="42" rx="7" fill="#b9d7ea"/><rect x="12" y="134" width="92" height="40" rx="7" fill="#f5b5b0"/><rect x="216" y="134" width="92" height="40" rx="7" fill="#f6dd97"/>
    <path d="M116 0h88v180h-88zM0 60h320v66H0z" fill="#596673"/><path d="M160 0v56M160 130v50M0 93h112M208 93h112" stroke="#ffd54f" stroke-width="3" stroke-dasharray="13 9"/>
    <g fill="#fff" opacity="0.85">${[0, 1, 2, 3, 4].map((i) => `<rect x="${121 + i * 17}" y="47" width="9" height="10"/><rect x="${121 + i * 17}" y="129" width="9" height="10"/>`).join('')}</g>
    <circle cx="160" cy="93" r="29" fill="#17232b" stroke="#4cdb7f" stroke-width="5"/><path d="M155 85h10v16h-10zM160 70l-12 16h24zM160 116l-12-16h24z" fill="#4cdb7f"/>
    <rect x="124" y="2" width="24" height="40" rx="6" fill="#ef5350"/><rect x="127" y="12" width="18" height="20" rx="3" fill="#263238"/><rect x="129" y="15" width="14" height="13" rx="2" fill="#ef5350"/>
    <rect x="172" y="140" width="24" height="38" rx="6" fill="#42a5f5"/><rect x="175" y="149" width="18" height="20" rx="3" fill="#263238"/><rect x="177" y="152" width="14" height="13" rx="2" fill="#42a5f5"/>
    <rect x="28" y="97" width="66" height="26" rx="5" fill="#fff"/><rect x="76" y="100" width="8" height="20" fill="#263238"/><path d="M40 107h8v-6h7v6h8v7h-8v6h-7v-6h-8z" fill="#e53935"/><rect x="66" y="98" width="6" height="9" fill="#ff5252"/><rect x="66" y="113" width="6" height="9" fill="#40c4ff"/>
    <rect x="226" y="64" width="78" height="25" rx="5" fill="#2e9e6b"/><rect x="238" y="68" width="60" height="17" rx="3" fill="#e8f5e9"/><rect x="229" y="66" width="6" height="21" fill="#263238"/>
    <g stroke="#17232b" stroke-width="4"><circle cx="106" cy="140" r="8" fill="#ff5252"/><circle cx="214" cy="46" r="8" fill="#ff5252"/></g>
  `,
  'bento-rush': `
    <rect width="320" height="180" fill="#2f7f79"/><path d="M0 0h32v90H0zM64 0h32v90H64zM128 0h32v90h-32zM192 0h32v90h-32zM256 0h32v90h-32z" fill="#378e87"/><rect y="86" width="320" height="94" fill="#c98b52"/><rect y="86" width="320" height="6" fill="#dba067"/>
    <rect x="42" y="38" width="240" height="132" rx="18" fill="#7a3f1c" opacity="0.35"/><rect x="38" y="30" width="240" height="132" rx="18" fill="#b5342c"/><rect x="47" y="39" width="222" height="114" rx="12" fill="#fff8ea"/>
    <path d="M158 39v114M158 96h111" stroke="#b5342c" stroke-width="6"/>
    <g fill="#e6d8bf"><circle cx="66" cy="136" r="3"/><circle cx="84" cy="144" r="3"/><circle cx="104" cy="140" r="3"/><circle cx="126" cy="144" r="3"/><circle cx="144" cy="136" r="3"/><circle cx="62" cy="54" r="3"/><circle cx="142" cy="52" r="3"/></g>
    <path d="M60 96q4-34 44-30q46-2 44 26q-8 34-48 30q-42-2-40-26z" fill="#8f4a1b"/><ellipse cx="104" cy="90" rx="38" ry="22" fill="#c4742d"/><g fill="#8f4a1b"><ellipse cx="86" cy="84" rx="5" ry="3"/><ellipse cx="108" cy="98" rx="5" ry="3"/><ellipse cx="122" cy="82" rx="5" ry="3"/><ellipse cx="94" cy="102" rx="4" ry="2.5"/></g><path d="M104 46h1" stroke="#1f2937" stroke-width="7" stroke-linecap="round"/>
    <g><ellipse cx="190" cy="68" rx="23" ry="19" fill="#b97a45"/><ellipse cx="192" cy="69" rx="17" ry="14" fill="#fff6e6"/><circle cx="193" cy="69" r="8.5" fill="#f5a623"/><ellipse cx="236" cy="70" rx="22" ry="18" fill="#b97a45"/><ellipse cx="238" cy="71" rx="16" ry="13" fill="#fff6e6"/><circle cx="239" cy="71" r="8" fill="#f5a623"/></g>
    <g fill="#3f9a45"><ellipse cx="180" cy="120" rx="14" ry="10"/><ellipse cx="198" cy="132" rx="14" ry="10"/><ellipse cx="202" cy="114" rx="13" ry="9"/></g><g fill="#7cc56a"><ellipse cx="182" cy="117" rx="7" ry="4"/><ellipse cx="203" cy="112" rx="7" ry="4"/><ellipse cx="198" cy="130" rx="7" ry="4"/></g>
    <circle cx="242" cy="125" r="19" fill="#d99a10"/><circle cx="242" cy="122" r="19" fill="#ffd23f"/><circle cx="242" cy="122" r="7" fill="#f3e2a2"/>
    <g stroke="#6b3a1c" stroke-width="6" stroke-linecap="round"><path d="M314 176L262 96M298 180L254 100"/></g>
  `,
  'bubble-wrap': `
    <rect width="320" height="180" fill="#f9cfdd"/>
    ${[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => {
      const x = 14 + c * 50 + (r % 2 ? 24 : 0);
      const y = 20 + r * 47;
      const k = r * 7 + c;
      if ([9, 16, 17, 11].includes(k)) return `<circle cx="${x}" cy="${y}" r="21" fill="#f3aac3"/><circle cx="${x}" cy="${y + 1}" r="17" fill="#f6bfd1"/><path d="M${x - 11} ${y - 4}q9 2 8 12M${x + 10} ${y - 7}q-9 4-4 14" fill="none" stroke="#d07a99" stroke-width="2.6" stroke-linecap="round"/>`;
      const g = k === 8 || k === 18;
      return `<circle cx="${x}" cy="${y + 4}" r="22" fill="${g ? '#b87a00' : '#d07a99'}"/><circle cx="${x}" cy="${y}" r="22" fill="${g ? '#ffc928' : '#f3aac3'}"/><circle cx="${x - 1}" cy="${y - 2}" r="17" fill="${g ? '#ffdf73' : '#fff0f5'}"/><ellipse cx="${x - 7}" cy="${y - 10}" rx="7" ry="4" fill="#fff" transform="rotate(-35 ${x - 7} ${y - 10})"/>${g ? `<circle cx="${x - 5}" cy="${y + 2}" r="2.4" fill="#8a5a00"/><circle cx="${x + 6}" cy="${y + 2}" r="2.4" fill="#8a5a00"/><path d="M${x - 4} ${y + 7}q4.5 5 9 0" fill="none" stroke="#8a5a00" stroke-width="2.4" stroke-linecap="round"/>` : ''}`;
    })).join('')}
    <g stroke="#ff5a7a" stroke-width="5" stroke-linecap="round"><path d="M164 84l-8-10M190 76v-13M214 86l9-9"/></g>
    <path d="M176 188v-66q0-13 12-13t12 13v26l26 6q16 4 14 20l-2 14z" fill="#ffd9b8" stroke="#d99a6c" stroke-width="3"/><path d="M181 122q0-8 7-8t7 8v5h-14z" fill="#fff" opacity="0.75"/>
  `,
  'pendulum-cup': `
    <rect width="320" height="180" fill="#ffc79c"/><path d="M0 60h320M0 112h320M54 0v60M144 0v60M234 0v60M99 60v52M189 60v52M279 60v52" stroke="#fff" stroke-width="3" opacity="0.35"/>
    <rect y="160" width="320" height="20" fill="#8a4a36"/><rect x="66" y="6" width="100" height="9" rx="4" fill="#7a3b2e"/>
    <path d="M116 14L62 84" stroke="#7a3b2e" stroke-width="4"/><circle cx="116" cy="13" r="8" fill="#f2b705"/>
    <g fill="#7a3b2e" opacity="0.6"><circle cx="92" cy="104" r="4"/><circle cx="122" cy="104" r="4"/><circle cx="152" cy="92" r="4"/><circle cx="178" cy="78" r="4"/><circle cx="204" cy="72" r="4"/></g>
    <circle cx="60" cy="88" r="21" fill="#24110a"/><circle cx="60" cy="87" r="18" fill="#4a2414"/><ellipse cx="53" cy="79" rx="6" ry="3.6" fill="#fff" opacity="0.65" transform="rotate(-38 53 79)"/>
    <path d="M182 82h92l-12 80h-68z" fill="#fff"/><path d="M186 108h84l-8 52h-68z" fill="#d9a06b"/><ellipse cx="228" cy="108" rx="42" ry="7" fill="#f5e3cc"/><path d="M182 82h92l-12 80h-68z" fill="none" stroke="#7a3b2e" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="215" cy="130" r="4" fill="#4a2414"/><circle cx="241" cy="130" r="4" fill="#4a2414"/><path d="M221 138q7 8 14 0" stroke="#4a2414" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  `,
  'monkey-swing': `
    <defs><linearGradient id="g-monkey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2a63"/><stop offset="0.6" stop-color="#7a4a8c"/><stop offset="1" stop-color="#f08a5d"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#g-monkey)"/><circle cx="40" cy="62" r="18" fill="#fff1c9"/>
    <path d="M0 180v-52l22-14 22 14v18h16v-34l28-16 28 16v40h30v-28l24-14 24 14v24h34v-38l26-15 26 15v26h40v44z" fill="#2e2150"/><g fill="#ffc460"><rect x="14" y="138" width="11" height="11"/><rect x="74" y="122" width="11" height="11"/><rect x="92" y="122" width="11" height="11"/><rect x="164" y="136" width="11" height="11"/><rect x="246" y="120" width="11" height="11"/></g>
    <path d="M0 12Q50 30 100 20T210 22T320 10" fill="none" stroke="#1b1435" stroke-width="3"/>
    <rect x="91" y="20" width="18" height="6" fill="#5a1d1d"/><rect x="91" y="58" width="18" height="6" fill="#5a1d1d"/><ellipse cx="100" cy="42" rx="21" ry="18" fill="#e2382f"/><ellipse cx="100" cy="42" rx="10" ry="18" fill="#ff6a55"/><rect x="205" y="22" width="18" height="6" fill="#5a1d1d"/><rect x="205" y="60" width="18" height="6" fill="#5a1d1d"/><ellipse cx="214" cy="44" rx="21" ry="18" fill="#f28c28"/><ellipse cx="214" cy="44" rx="10" ry="18" fill="#ffb354"/>
    <path d="M100 62L148 96" stroke="#f6e2b3" stroke-width="5"/>
    <g transform="translate(164,112) rotate(-38)"><path d="M-8 28q-28 10-26-16" stroke="#7d5231" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-8 32l-2 18M8 32l10 14M-9 14L-2 -22M9 14L2 -18" stroke="#a9764a" stroke-width="9" stroke-linecap="round"/><ellipse cy="24" rx="15" ry="16" fill="#a9764a"/><circle cx="-20" r="8" fill="#7d5231"/><circle cx="20" r="8" fill="#7d5231"/><circle r="20" fill="#a9764a"/><ellipse cx="-6" cy="2" rx="9" ry="10" fill="#f6c9a8"/><ellipse cx="6" cy="2" rx="9" ry="10" fill="#f6c9a8"/><ellipse cy="9" rx="12" ry="8" fill="#f6c9a8"/><circle cx="-6.500" cy="0" r="3" fill="#3a2115"/><circle cx="6.500" cy="0" r="3" fill="#3a2115"/><path d="M-5 9q5 6 10 0" stroke="#3a2115" stroke-width="2.600" fill="none" stroke-linecap="round"/></g>
    <path d="M238 104q14 18 34 4" stroke="#8a5a00" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M238 104q14 18 34 4" stroke="#ffd23f" stroke-width="10" fill="none" stroke-linecap="round"/>
  `,
  'fishball-spin': `
    <rect width="320" height="180" fill="#f3d3ae"/><g fill="#f7e3c8"><path d="M0 0h54v60H0zM108 0h54v60h-54zM216 0h54v60h-54zM54 60h54v60H54zM162 60h54v60h-54zM270 60h50v60h-50zM0 120h54v60H0zM108 120h54v60h-54zM216 120h54v60h-54z"/></g>
    <circle cx="150" cy="94" r="84" fill="#2f6fb3"/><circle cx="150" cy="94" r="78" fill="#fff"/><circle cx="150" cy="94" r="70" fill="#ffe4ab"/>
    <path d="M94 128A66 66 0 0 1 150 30" fill="none" stroke="#fff" stroke-width="20" stroke-linecap="round" opacity="0.75"/>
    <path d="M166 80L196 52" stroke="#8a5a34" stroke-width="5"/>
    <g transform="translate(144,102)"><path d="M-30 -8l2 -34 24 16zM30 -8l-2 -34 -24 16z" fill="#fff6ea"/><path d="M-30 -8l2 -34 24 16z" fill="#f0a04b"/><ellipse rx="34" ry="29" fill="#fff6ea"/><path d="M-34 0a34 29 0 0 1 26 -28q4 22 -26 28z" fill="#f0a04b"/><path d="M-31 -14Q0 -32 31 -14l-1 9Q0 -22 -30 -5z" fill="#2f6fb3"/><ellipse cx="-12" cy="2" rx="4.600" ry="5.600" fill="#4a2a1c"/><ellipse cx="12" cy="2" rx="4.600" ry="5.600" fill="#4a2a1c"/><ellipse cy="10" rx="3.400" ry="2.600" fill="#e0726a"/><path d="M-8 14q4 5 8 0q4 5 8 0" stroke="#4a2a1c" stroke-width="2.400" fill="none" stroke-linecap="round"/></g>
    <circle cx="206" cy="42" r="27" fill="#d9b98f"/><circle cx="206" cy="40" r="25" fill="#fffaf0"/><ellipse cx="197" cy="31" rx="8" ry="4.600" fill="#fff" transform="rotate(-35 197 31)"/>
    <g transform="translate(270,120) rotate(-150)"><ellipse cx="-6" cy="-14" rx="14" ry="8" fill="#e4f4ff" opacity="0.9" transform="rotate(-30 -6 -14)"/><ellipse cx="-6" cy="14" rx="14" ry="8" fill="#e4f4ff" opacity="0.9" transform="rotate(30 -6 14)"/><ellipse rx="17" ry="12" fill="#3f5b63"/><circle cx="13" cy="-6" r="6" fill="#e4553f"/><circle cx="13" cy="6" r="6" fill="#e4553f"/></g><g transform="translate(34,36) rotate(40)"><ellipse cx="-6" cy="-14" rx="14" ry="8" fill="#e4f4ff" opacity="0.9" transform="rotate(-30 -6 -14)"/><ellipse cx="-6" cy="14" rx="14" ry="8" fill="#e4f4ff" opacity="0.9" transform="rotate(30 -6 14)"/><ellipse rx="17" ry="12" fill="#3f5b63"/><circle cx="13" cy="-6" r="6" fill="#e4553f"/><circle cx="13" cy="6" r="6" fill="#e4553f"/></g>
    <g transform="translate(-6,100)"><path d="M258 62q18 6 32 -10" stroke="#8f1612" stroke-width="17" fill="none" stroke-linecap="round"/><path d="M258 62q18 6 32 -10" stroke="#ee3b2f" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M256 62l-10 -6" stroke="#3f9a45" stroke-width="8" stroke-linecap="round"/></g>
  `,
  'claw-machine': `
    <rect width="320" height="180" fill="#3b4c9c"/><rect y="112" width="320" height="68" fill="#7c6bc9"/>
    <rect width="320" height="12" fill="#aab3c4"/><rect x="138" y="4" width="44" height="16" rx="5" fill="#e9edf4"/><rect x="158" y="18" width="4" height="22" fill="#e5e9f0"/>
    <g transform="translate(58,146) scale(1.05)"><ellipse cx="-10" cy="-30" rx="7" ry="15" fill="#e2a9bf"/><ellipse cx="10" cy="-30" rx="7" ry="15" fill="#e2a9bf"/><circle r="25" cy="2" fill="#e2a9bf"/><circle r="24" fill="#fbe4ec"/><ellipse cy="13" rx="14" ry="10" fill="#ffffff"/><circle cx="-9" cy="-5" r="3.6" fill="#2b1b14"/><circle cx="9" cy="-5" r="3.6" fill="#2b1b14"/><ellipse rx="3" ry="2.2" fill="#4a2a18"/><circle cx="-15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/><circle cx="15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/></g><g transform="translate(262,146) scale(1.05)"><path d="M-25 -8L-22 -33L-5 -20zM25 -8L22 -33L5 -20z" fill="#cf7420"/><circle r="25" cy="2" fill="#cf7420"/><circle r="24" fill="#f6a04a"/><ellipse cy="13" rx="14" ry="10" fill="#fff1dc"/><circle cx="-9" cy="-5" r="3.6" fill="#2b1b14"/><circle cx="9" cy="-5" r="3.6" fill="#2b1b14"/><ellipse rx="3" ry="2.2" fill="#4a2a18"/><circle cx="-15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/><circle cx="15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/></g>
    <g transform="translate(118,160) scale(0.95)"><circle cx="-18" cy="-20" r="9" fill="#8d5627"/><circle cx="18" cy="-20" r="9" fill="#8d5627"/><circle cx="-18" cy="-19" r="5" fill="#f3d9b1"/><circle cx="18" cy="-19" r="5" fill="#f3d9b1"/><circle r="25" cy="2" fill="#8d5627"/><circle r="24" fill="#b9783f"/><ellipse cy="13" rx="14" ry="10" fill="#f3d9b1"/><circle cx="-9" cy="-5" r="3.6" fill="#2b1b14"/><circle cx="9" cy="-5" r="3.6" fill="#2b1b14"/><ellipse rx="3" ry="2.2" fill="#4a2a18"/><circle cx="-15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/><circle cx="15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/></g><g transform="translate(206,160) scale(0.95)"><circle cx="-18" cy="-20" r="9" fill="#8d5627"/><circle cx="18" cy="-20" r="9" fill="#8d5627"/><circle cx="-18" cy="-19" r="5" fill="#f3d9b1"/><circle cx="18" cy="-19" r="5" fill="#f3d9b1"/><circle r="25" cy="2" fill="#8d5627"/><circle r="24" fill="#b9783f"/><ellipse cy="13" rx="14" ry="10" fill="#f3d9b1"/><circle cx="-9" cy="-5" r="3.6" fill="#2b1b14"/><circle cx="9" cy="-5" r="3.6" fill="#2b1b14"/><ellipse rx="3" ry="2.2" fill="#4a2a18"/><circle cx="-15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/><circle cx="15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/></g>
    <g transform="translate(160,92) scale(1.1)"><circle cx="-18" cy="-20" r="9" fill="#d79a12"/><circle cx="18" cy="-20" r="9" fill="#d79a12"/><circle cx="-18" cy="-19" r="5" fill="#fff6c9"/><circle cx="18" cy="-19" r="5" fill="#fff6c9"/><circle r="25" cy="2" fill="#d79a12"/><circle r="24" fill="#ffd84d"/><ellipse cy="13" rx="14" ry="10" fill="#fff6c9"/><circle cx="-9" cy="-5" r="3.6" fill="#2b1b14"/><circle cx="9" cy="-5" r="3.6" fill="#2b1b14"/><ellipse rx="3" ry="2.2" fill="#4a2a18"/><circle cx="-15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/><circle cx="15" cy="3" r="3.6" fill="#f0606e" opacity="0.45"/></g>
    <path d="M150 50L122 74L133 106M170 50L198 74L187 106" fill="none" stroke="#5b6577" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M150 50L122 74L133 106M170 50L198 74L187 106" fill="none" stroke="#d4dbe6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="140" y="38" width="40" height="20" rx="7" fill="#f0563f"/>
  `,
  'night-change': `
    <rect width="320" height="180" fill="#7a3a46"/><rect y="128" width="320" height="52" fill="#9c5c31"/>
    <path d="M0 0h40v18a20 20 0 0 1-40 0z" fill="#dc3f36"/><path d="M40 0h40v18a20 20 0 0 1-40 0z" fill="#fff4e2"/><path d="M80 0h40v18a20 20 0 0 1-40 0z" fill="#dc3f36"/><path d="M120 0h40v18a20 20 0 0 1-40 0z" fill="#fff4e2"/><path d="M160 0h40v18a20 20 0 0 1-40 0z" fill="#dc3f36"/><path d="M200 0h40v18a20 20 0 0 1-40 0z" fill="#fff4e2"/><path d="M240 0h40v18a20 20 0 0 1-40 0z" fill="#dc3f36"/><path d="M280 0h40v18a20 20 0 0 1-40 0z" fill="#fff4e2"/>
    <rect x="34" y="112" width="92" height="40" rx="20" fill="#38bdf8"/><circle cx="80" cy="86" r="33" fill="#fcd9b8"/><path d="M46 82q-2-38 34-38t34 38q-12-16-34-16t-34 16z" fill="#3f2a1d"/>
    <path d="M62 88q6-8 12 0M86 88q6-8 12 0" stroke="#3b2314" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M70 99h20a10 10 0 0 1-20 0z" fill="#b4412f"/>
    <rect y="148" width="320" height="32" fill="#7a4524"/>
    <rect x="150" y="56" width="152" height="50" rx="12" fill="#fffaf0"/><path d="M154 84l-22 10 24 4z" fill="#fffaf0"/><text x="208" y="92" text-anchor="middle" font-size="30" font-weight="900" font-family="sans-serif" fill="#c2410c">找 $65</text>
    <circle cx="176" cy="145" r="25" fill="#000" opacity="0.25"/><circle cx="176" cy="142" r="25" fill="#c9962a"/><circle cx="176" cy="141" r="21" fill="#f7cf55"/><text x="176" y="150.25" text-anchor="middle" font-size="25" font-weight="900" font-family="sans-serif" fill="#3f2a12">50</text><circle cx="228" cy="149" r="22" fill="#000" opacity="0.25"/><circle cx="228" cy="146" r="22" fill="#b4bfcc"/><circle cx="228" cy="145" r="18" fill="#eef2f6"/><text x="228" y="153.26" text-anchor="middle" font-size="22" font-weight="900" font-family="sans-serif" fill="#3f2a12">10</text><circle cx="274" cy="151" r="20" fill="#000" opacity="0.25"/><circle cx="274" cy="148" r="20" fill="#a3afbd"/><circle cx="274" cy="147" r="16" fill="#dfe5ec"/><text x="274" y="154.6" text-anchor="middle" font-size="20" font-weight="900" font-family="sans-serif" fill="#3f2a12">5</text>
  `,
  'takoyaki-flip': `
    <rect width="320" height="180" fill="#343a44"/>
    <circle cx="54" cy="50" r="35" fill="#17191e"/><circle cx="54" cy="52" r="28" fill="#a05f1f"/><circle cx="54" cy="50" r="27" fill="#e2943a"/><circle cx="54" cy="50" r="21" fill="#fbe3a2"/><ellipse cx="51" cy="51" rx="8" ry="6" fill="#d3566b"/><rect x="62" y="41" width="5" height="4" fill="#4d9c45"/><rect x="40" y="57" width="5" height="4" fill="#4d9c45"/><circle cx="125" cy="50" r="35" fill="#17191e"/><circle cx="125" cy="52" r="28" fill="#a05f1f"/><circle cx="125" cy="50" r="27" fill="#e2943a"/><ellipse cx="125" cy="46" rx="20" ry="15" fill="#6b2c12"/><polyline points="110,41 119,53 125,40 132,53 140,41" fill="none" stroke="#fff7df" stroke-width="4" stroke-linejoin="round"/><circle cx="196" cy="50" r="35" fill="#17191e"/><circle cx="196" cy="52" r="28" fill="#a05f1f"/><circle cx="196" cy="50" r="27" fill="#e2943a"/><circle cx="196" cy="50" r="21" fill="#fbe3a2"/><ellipse cx="193" cy="51" rx="8" ry="6" fill="#d3566b"/><rect x="204" y="41" width="5" height="4" fill="#4d9c45"/><rect x="182" y="57" width="5" height="4" fill="#4d9c45"/><circle cx="267" cy="50" r="35" fill="#17191e"/><circle cx="267" cy="52" r="28" fill="#a05f1f"/><circle cx="267" cy="50" r="27" fill="#e2943a"/><ellipse cx="267" cy="46" rx="20" ry="15" fill="#6b2c12"/><polyline points="252,41 261,53 267,40 274,53 282,41" fill="none" stroke="#fff7df" stroke-width="4" stroke-linejoin="round"/><circle cx="54" cy="132" r="35" fill="#17191e"/><circle cx="54" cy="134" r="28" fill="#a05f1f"/><circle cx="54" cy="132" r="27" fill="#e2943a"/><ellipse cx="54" cy="128" rx="20" ry="15" fill="#6b2c12"/><polyline points="39,123 48,135 54,122 61,135 69,123" fill="none" stroke="#fff7df" stroke-width="4" stroke-linejoin="round"/><circle cx="125" cy="132" r="35" fill="#17191e"/><circle cx="125" cy="134" r="28" fill="#a05f1f"/><circle cx="125" cy="132" r="27" fill="#e2943a"/><circle cx="125" cy="132" r="21" fill="#fbe3a2"/><ellipse cx="122" cy="133" rx="8" ry="6" fill="#d3566b"/><rect x="133" y="123" width="5" height="4" fill="#4d9c45"/><rect x="111" y="139" width="5" height="4" fill="#4d9c45"/><circle cx="196" cy="132" r="35" fill="#17191e"/><circle cx="196" cy="134" r="28" fill="#a05f1f"/><circle cx="196" cy="132" r="27" fill="#e2943a"/><ellipse cx="196" cy="128" rx="20" ry="15" fill="#6b2c12"/><polyline points="181,123 190,135 196,122 203,135 211,123" fill="none" stroke="#fff7df" stroke-width="4" stroke-linejoin="round"/><circle cx="267" cy="132" r="35" fill="#17191e"/><circle cx="267" cy="134" r="28" fill="#a05f1f"/><circle cx="267" cy="132" r="27" fill="#e2943a"/><circle cx="267" cy="132" r="21" fill="#fbe3a2"/><ellipse cx="264" cy="133" rx="8" ry="6" fill="#d3566b"/><rect x="275" y="123" width="5" height="4" fill="#4d9c45"/><rect x="253" y="139" width="5" height="4" fill="#4d9c45"/>
    <circle cx="196" cy="50" r="36" fill="none" stroke="#35c46a" stroke-width="7" stroke-dasharray="60 167" transform="rotate(130 196 50)"/>
    <path d="M320 26L214 74" stroke="#d9a35c" stroke-width="8" stroke-linecap="round"/><path d="M236 64L212 75" stroke="#e5e9f0" stroke-width="4" stroke-linecap="round"/>
  `,
  'pancake-cut': `
    <rect width="320" height="180" fill="#65402a"/><ellipse cx="160" cy="98" rx="126" ry="78" fill="#3c434d"/><ellipse cx="160" cy="94" rx="118" ry="72" fill="#525b67"/>
    <g stroke="#a65c18" stroke-width="2.5" stroke-linejoin="round" fill="#f0b95a"><path d="M154 86V26A94 60 0 0 0 62 86z"/><path d="M168 86V26A94 60 0 0 1 260 86z"/><path d="M154 98V158A94 60 0 0 1 62 98z"/><path d="M168 98V158A94 60 0 0 0 260 98z"/></g>
    <g fill="none" stroke="#c98232" stroke-width="3"><path d="M154 50A58 36 0 0 0 98 86M168 50A58 36 0 0 1 224 86M154 134A58 36 0 0 1 98 98M168 134A58 36 0 0 0 224 98"/></g>
    <g fill="#3f9142"><rect x="86" y="68" width="12" height="5" rx="2"/><rect x="128" y="62" width="12" height="5" rx="2"/><rect x="196" y="44" width="12" height="5" rx="2"/><rect x="232" y="72" width="12" height="5" rx="2"/><rect x="108" y="116" width="12" height="5" rx="2"/><rect x="138" y="138" width="12" height="5" rx="2"/><rect x="186" y="112" width="12" height="5" rx="2"/><rect x="214" y="132" width="12" height="5" rx="2"/></g>
    <g font-size="17" font-weight="900" font-family="sans-serif" text-anchor="middle" fill="#5b2c0b"><text x="118" y="82">25%</text><text x="206" y="82">25%</text><text x="118" y="117">25%</text><text x="206" y="134">25%</text></g>
    <g transform="translate(262,150) rotate(-42)"><path d="M-54 0h58q8-18-8-20h-50z" fill="#e5ebf2"/><rect x="2" y="-20" width="40" height="12" rx="5" fill="#a63a22"/></g>
  `,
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
    <defs>
      <linearGradient id="g-soft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#58bdbd"/><stop offset="1" stop-color="#1c6377"/></linearGradient>
      <linearGradient id="g-soft-c"><stop offset="0" stop-color="#fffdf6"/><stop offset=".6" stop-color="#fff0d8"/><stop offset="1" stop-color="#e3bb90"/></linearGradient>
      <linearGradient id="g-soft-m"><stop offset="0" stop-color="#8c9aa6"/><stop offset=".35" stop-color="#f4f8fb"/><stop offset="1" stop-color="#6f7d89"/></linearGradient>
    </defs>
    <rect width="320" height="180" fill="url(#g-soft)"/>
    <g fill="#fff" opacity="0.13"><circle cx="40" cy="134" r="28"/><circle cx="276" cy="46" r="34"/><circle cx="294" cy="142" r="20"/><circle cx="74" cy="40" r="15"/></g>
    <path d="M0 0h320v12H0z" fill="#a9b7c1"/>
    <path d="M196 14l30 24" stroke="#dfe7ec" stroke-width="5" stroke-linecap="round"/><circle cx="229" cy="41" r="9" fill="#e93a44"/><circle cx="226" cy="38" r="3" fill="#fff" opacity="0.6"/>
    <path d="M144 28q-2 12-14 18l44 4q8-10 4-22z" fill="url(#g-soft-c)"/>
    <path d="M118 8h84v14q0 5-5 5h-74q-5 0-5-5z" fill="url(#g-soft-m)"/><path d="M136 27h48l-4 10h-40z" fill="#3c4a56"/>
    <path d="M100 140h120l-13 40H113z" fill="#dd9640"/>
    <path d="M118 140l40 40M146 140l40 40M174 140l33 33M202 140l-40 40M174 140l-40 40M146 140l-33 33" stroke="#a9621f" stroke-width="3" fill="none"/>
    <path d="M97 132h126q5 0 4 6l-2 8H95l-2-8q-1-6 4-6z" fill="#f0b35f" stroke="#a9621f" stroke-width="2"/>
    ${[[136, 60], [112, 54], [89, 46], [67, 37]].map(([y, w]) => `<path d="M${160 - w} ${y}q-13-14 2-23L${160 + w - 6} ${y - 34}q16 4 8 19Q${160 + w * 0.5} ${y + 9} ${160 - w} ${y}z" fill="url(#g-soft-c)" stroke="#b98a5e" stroke-width="2" stroke-linejoin="round"/><path d="M${160 - w + 4} ${y - 9}Q160 ${y - 5} ${160 + w - 3} ${y - 25}M${160 - w + 3} ${y - 16}Q160 ${y - 14} ${160 + w - 10} ${y - 31}" stroke="#d9b48c" stroke-width="2.5" fill="none" stroke-linecap="round"/>`).join('')}
    <g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M44 52v98M44 52h14M44 76h9M44 101h14M44 126h9M44 150h14"/></g>
    <g font-family="sans-serif" font-weight="900" text-anchor="middle"><text x="262" y="100" font-size="30" fill="#fff" stroke="#124554" stroke-width="7" stroke-linejoin="round" paint-order="stroke">32.4</text><text x="262" y="122" font-size="15" fill="#ffe08a" stroke="#124554" stroke-width="5" stroke-linejoin="round" paint-order="stroke">公分</text></g>
  `,
  'candy-crush': `
    <defs><linearGradient id="g-candy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fb2f2"/><stop offset="1" stop-color="#c8f0ff"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#g-candy)"/>
    <path d="M0 180v-28q80-36 160-8t160-6v42z" fill="#6cc644"/>
    <rect x="24" y="14" width="272" height="152" rx="16" fill="#5d2f12"/><rect x="28" y="18" width="264" height="144" rx="13" fill="#c98245"/><rect x="34" y="24" width="252" height="132" rx="8" fill="#2c4580"/>
    ${[['#ff5c8d', '#ff9330', '#3fa9ff', '#a561f5'], ['#3fa9ff', '#ffd83d', '#ff5c8d', '#3ecf6b']].map((row, r) => row.map((c, i) => {
      const x = 65.5 + i * 63;
      const y = 60 + r * 65;
      return `<path d="M${x - 24} ${y + 4}L${x - 20} ${y - 28}L${x - 7} ${y - 17}H${x + 7}L${x + 20} ${y - 28}L${x + 24} ${y + 4}Q${x + 24} ${y + 24} ${x} ${y + 24}T${x - 24} ${y + 4}z" fill="${c}" stroke="rgba(0,0,0,.35)" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="${x}" cy="${y + 13}" rx="8" ry="5.5" fill="#fff"/><path d="M${x - 2.5} ${y + 9}h5l-2.5 3z" fill="#e8486e"/><ellipse cx="${x - 10}" cy="${y + 1}" rx="4" ry="5" fill="#2b1b2e"/><ellipse cx="${x + 10}" cy="${y + 1}" rx="4" ry="5" fill="#2b1b2e"/><circle cx="${x - 11.4}" cy="${y - 1}" r="1.7" fill="#fff"/><circle cx="${x + 8.6}" cy="${y - 1}" r="1.7" fill="#fff"/>`;
    }).join('')).join('')}
  `,
  'tetris': `
    <defs><linearGradient id="g-tetris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2a63"/><stop offset="1" stop-color="#3a2a7a"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#g-tetris)"/>
    <path d="M128 0h96v128h-96z" fill="#fff" opacity="0.06"/>
    ${blocks([[128, 8], [160, 8], [192, 8], [160, 40]], 32, '#b07cf7')}
    ${blocks([[0, 148], [32, 148], [0, 116], [32, 116]], 32, '#ffd23f')}
    ${blocks([[64, 148], [96, 148], [96, 116], [128, 116]], 32, '#34c759')}
    ${blocks([[128, 148], [160, 148], [192, 148], [224, 148]], 32, '#3bb8ff')}
    ${blocks([[256, 148], [288, 148], [288, 116], [288, 84]], 32, '#ff9f2e')}
    ${blocks([[224, 116], [256, 116]], 32, '#ff5a6e')}
    ${blocks([[0, 84], [64, 116]], 32, '#ff5a6e')}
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
    <defs><linearGradient id="g-bubble" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15497f"/><stop offset="1" stop-color="#58b3b4"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#g-bubble)"/>
    <rect y="128" width="320" height="30" fill="#4cc4c6"/>
    <path d="M0 156Q80 144 160 156T320 152V180H0z" fill="#ffe2a0"/>
    ${['#ff4fb0', '#ffd91a', '#2f9bff', '#2f9bff', '#3fd23a', '#ff4fb0', '#ffd91a'].map((c, i) => ball(28 + i * 44, 34, 21.5, c)).join('')}
    ${['#ffd91a', '#3fd23a', '#2f9bff', '#ff4fb0', '#ff4fb0', '#a670ff'].map((c, i) => ball(50 + i * 44, 72, 21.5, c)).join('')}
    <path d="M0 0H320V12L304 20 288 12 272 20 256 12 240 20 224 12 208 20 192 12 176 20 160 12 144 20 128 12 112 20 96 12 80 20 64 12 48 20 32 12 16 20 0 12z" fill="#4db83c"/>
    <path d="M160 132V96" stroke="#ff9fd2" stroke-width="5" stroke-dasharray="1 10" stroke-linecap="round"/>
    <path d="M122 152q12-9 19 0 9-9 19 0 9-9 19 0 9-9 19 0-5 24-22 28h-32q-17-4-22-28z" fill="#f99fb2"/>
    ${ball(160, 146, 19, '#ff4fb0')}
  `,
  'retro-pinball': `
    <defs><linearGradient id="g-pin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#231455"/><stop offset="1" stop-color="#1a2f7a"/></linearGradient></defs>
    <rect width="320" height="180" fill="#05040f"/>
    <path d="M78 6H242L292 180H28z" fill="#7a8094"/>
    <path d="M84 12H236L282 180H38z" fill="url(#g-pin)" stroke="#e8324f" stroke-width="4"/>
    <circle cx="160" cy="74" r="34" fill="#e0637e"/><path d="M128 62a34 34 0 0 1 60-8z" fill="#ffc37a"/><ellipse cx="160" cy="74" rx="56" ry="13" fill="none" stroke="#ffe0a0" stroke-width="5" transform="rotate(-14 160 74)"/>
    <g fill="#fff"><circle cx="100" cy="34" r="1.5"/><circle cx="226" cy="42" r="1.5"/><circle cx="86" cy="104" r="1.5"/><circle cx="238" cy="112" r="1.5"/><circle cx="160" cy="24" r="1.5"/></g>
    <ellipse cx="122" cy="61" rx="19" ry="15" fill="#3b7bff"/><rect x="111" y="52" width="23" height="10" fill="#dfe4f2"/><ellipse cx="122" cy="52" rx="19" ry="15" fill="#fffaf0"/><ellipse cx="122" cy="52" rx="15" ry="12" fill="none" stroke="#e0323e" stroke-width="6" stroke-dasharray="6 6"/><circle cx="122" cy="52" r="7" fill="#ffd23a"/>
    <ellipse cx="202" cy="65" rx="19" ry="15" fill="#3b7bff"/><rect x="191" y="56" width="23" height="10" fill="#dfe4f2"/><ellipse cx="202" cy="56" rx="19" ry="15" fill="#fffaf0"/><ellipse cx="202" cy="56" rx="15" ry="12" fill="none" stroke="#e0323e" stroke-width="6" stroke-dasharray="6 6"/><circle cx="202" cy="56" r="7" fill="#ffd23a"/>
    <ellipse cx="160" cy="107" rx="21" ry="17" fill="#3b7bff"/><rect x="147" y="98" width="25" height="10" fill="#dfe4f2"/><ellipse cx="160" cy="98" rx="21" ry="17" fill="#fffaf0"/><ellipse cx="160" cy="98" rx="16" ry="13" fill="none" stroke="#e0323e" stroke-width="6" stroke-dasharray="6 6"/><circle cx="160" cy="98" r="8" fill="#ffd23a"/>
    <path d="M44 132L102 158M276 132L218 158" stroke="#e8324f" stroke-width="6" stroke-linecap="round"/>
    <path d="M102 158L146 172M218 158L174 172" stroke="#f4f7ff" stroke-width="11" stroke-linecap="round"/>
    ${ball(160, 144, 9, '#c9d3ea')}
  `,
  'battle-city': `
    <defs><linearGradient id="g-tank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b180a"/><stop offset=".55" stop-color="#f2701a"/><stop offset="1" stop-color="#ffe08a"/></linearGradient><linearGradient id="g-tank2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd487"/><stop offset="1" stop-color="#7a481b"/></linearGradient></defs>
    <rect width="320" height="130" fill="url(#g-tank)"/>
    <circle cx="246" cy="74" r="30" fill="#e0621c"/><circle cx="272" cy="88" r="26" fill="#c93a10"/><circle cx="242" cy="86" r="20" fill="#ffd05a"/>
    <path d="M0 124V92h18V80h16v22h22v-14l14 10v26zM214 124v-18h22v-10h20v14h22V90h18v12h24v22z" fill="#3a130c"/>
    <rect y="122" width="320" height="58" fill="#4a1f0e"/>
    <path d="M82 122h34v50H90zM204 122h34l-8 50h-26z" fill="#1a0f0a"/><path d="M86 132h30M88 142h28M89 152h27M91 162h25M204 132h30M204 142h28M204 152h27M204 162h25" stroke="#7a5230" stroke-width="5"/>
    <path d="M76 120l8-12h152l8 12-6 12H82z" fill="#a56a2c"/><path d="M108 112h104l10 28H98z" fill="url(#g-tank2)"/><path d="M98 140h124l-14 24h-96z" fill="#3f2410"/>
    <path d="M116 112l8-28 18-12h42l18 12 8 28z" fill="url(#g-tank2)" stroke="#2e1809" stroke-width="3"/>
    <path d="M160 94L228 36" stroke="#2e1809" stroke-width="22"/><path d="M160 94L228 36" stroke="#d0924a" stroke-width="16"/><ellipse cx="229" cy="35" rx="8" ry="13" transform="rotate(-40 229 35)" fill="#e9b061"/><ellipse cx="230" cy="34" rx="5" ry="9" transform="rotate(-40 230 34)" fill="#0d0604"/>
    <circle cx="118" cy="108" r="6" fill="#fff3c4"/><circle cx="202" cy="108" r="6" fill="#fff3c4"/>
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
    <defs><linearGradient id="g-brick" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a5e"/><stop offset="1" stop-color="#5a2470"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#g-brick)"/>
    ${['#ff5a6e', '#ff9f2e', '#ffd23f', '#34c759'].map((c, r) => [0, 1, 2, 3, 4, 5].map((i) => {
      if ((r === 3 && (i === 2 || i === 3)) || (r === 2 && i === 3)) return '';
      const x = i * 54 - 1;
      const y = 10 + r * 22;
      return `<rect x="${x}" y="${y}" width="50" height="18" rx="4" fill="${c}"/><rect x="${x}" y="${y + 12}" width="50" height="6" rx="3" fill="#000" opacity="0.18"/><rect x="${x + 5}" y="${y + 3}" width="30" height="3" rx="1.5" fill="#fff" opacity="0.6"/>`;
    }).join('')).join('')}
    <path d="M232 156L176 96" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity="0.14"/>
    <path d="M204 126l-28-30" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity="0.2"/>
    ${ball(174, 92, 12, '#ffffff')}
    <path d="M196 78l10-8M186 70l4-12M160 72l-6-10" stroke="#ffd23f" stroke-width="4" stroke-linecap="round"/>
    <rect x="180" y="156" width="100" height="16" rx="8" fill="#3bb8ff"/><rect x="190" y="159" width="70" height="4" rx="2" fill="#fff" opacity="0.6"/>
  `,
  'snake': `<rect width="320" height="180" fill="#a5dc5e"/><path d="M0 0h40v40h-40zM80 0h40v40h-40zM160 0h40v40h-40zM240 0h40v40h-40zM40 40h40v40h-40zM120 40h40v40h-40zM200 40h40v40h-40zM280 40h40v40h-40zM0 80h40v40h-40zM80 80h40v40h-40zM160 80h40v40h-40zM240 80h40v40h-40zM40 120h40v40h-40zM120 120h40v40h-40zM200 120h40v40h-40zM280 120h40v40h-40zM0 160h40v40h-40zM80 160h40v40h-40zM160 160h40v40h-40zM240 160h40v40h-40z" fill="#b4e66e"/><g transform="translate(28 26)"><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(0)"/><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(72)"/><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(144)"/><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(216)"/><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(288)"/><circle r="3" fill="#ffd65c"/></g><g transform="translate(112 160)"><circle cx="0" cy="-5" r="4" fill="#ffd5e4" transform="rotate(0)"/><circle cx="0" cy="-5" r="4" fill="#ffd5e4" transform="rotate(72)"/><circle cx="0" cy="-5" r="4" fill="#ffd5e4" transform="rotate(144)"/><circle cx="0" cy="-5" r="4" fill="#ffd5e4" transform="rotate(216)"/><circle cx="0" cy="-5" r="4" fill="#ffd5e4" transform="rotate(288)"/><circle r="3" fill="#ffd65c"/></g><g transform="translate(300 100)"><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(0)"/><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(72)"/><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(144)"/><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(216)"/><circle cx="0" cy="-5" r="4" fill="#fff" transform="rotate(288)"/><circle r="3" fill="#ffd65c"/></g><ellipse cx="92" cy="52.480000000000004" rx="14.3" ry="3.8" fill="#2c6f35" opacity=".28"/><g transform="translate(92 34) rotate(-8) scale(0.42)"><path d="M-30 22Q-46-14-6-34T40-8q2 30-26 40t-44-10z" fill="#ffb02e" /><path d="M-30 22Q-46-14-6-34q-18 30 4 66-18 2-28-10z" fill="#ff7a4a" opacity=".55"/><g transform="translate(14 -28) rotate(60) scale(1)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><path d="M4-34l6-10" fill="none" stroke="#7a5230" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></g><ellipse cx="172" cy="165.36" rx="15" ry="4" fill="#2c6f35" opacity=".28"/><g transform="translate(172 146) rotate(0) scale(0.44)"><path d="M-46-10h92q-6 50-46 50T-46-10z" fill="#2f8a42" /><path d="M-40-10h80q-6 43-40 43T-40-10z" fill="#e9f7c9" /><path d="M-35-10h70q-6 37-35 37T-35-10z" fill="#f0414a" /><ellipse cx="-18" cy="0" rx="2.5" ry="4" fill="#2a1a18" /><ellipse cx="0" cy="4" rx="2.5" ry="4" fill="#2a1a18" /><ellipse cx="18" cy="0" rx="2.5" ry="4" fill="#2a1a18" /><ellipse cx="-9" cy="14" rx="2.5" ry="4" fill="#2a1a18" /><ellipse cx="9" cy="14" rx="2.5" ry="4" fill="#2a1a18" /></g><ellipse cx="168" cy="46.72" rx="12.9" ry="3.4" fill="#2c6f35" opacity=".28"/><g transform="translate(168 30) rotate(8) scale(0.38)"><path d="M0 44Q-40 14-32-14 -20-30 0-22 20-30 32-14 40 14 0 44z" fill="#e8323f" /><ellipse cx="-16" cy="-6" rx="2" ry="3" fill="#ffd98a" /><ellipse cx="0" cy="-2" rx="2" ry="3" fill="#ffd98a" /><ellipse cx="16" cy="-6" rx="2" ry="3" fill="#ffd98a" /><ellipse cx="-8" cy="10" rx="2" ry="3" fill="#ffd98a" /><ellipse cx="9" cy="10" rx="2" ry="3" fill="#ffd98a" /><ellipse cx="0" cy="24" rx="2" ry="3" fill="#ffd98a" /><g transform="translate(0 -18) rotate(-80) scale(0.8)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><g transform="translate(0 -18) rotate(80) scale(0.8)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><g transform="translate(0 -16) rotate(-30) scale(0.7)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><g transform="translate(0 -16) rotate(30) scale(0.7)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g></g><circle cx="282" cy="127" r="36" fill="#ffe45c" opacity=".55"/><ellipse cx="282" cy="152.28" rx="21.1" ry="5.6" fill="#2c6f35" opacity=".28"/><g transform="translate(282 125) rotate(6) scale(0.62)"><g transform="translate(-8 -14) rotate(-26) scale(1)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><g transform="translate(8 -14) rotate(26) scale(1)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><g transform="translate(0 -14) rotate(0) scale(1.2)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#3f8d3a" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><g transform="translate(-14 -12) rotate(-54) scale(0.8)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><g transform="translate(14 -12) rotate(54) scale(0.8)"><path d="M0 0Q9-13 0-27Q-9-13 0 0z" fill="#4fa845" /><path d="M0-2V-21" fill="none" stroke="#ffffff66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g><ellipse cx="0" cy="15" rx="25" ry="31" fill="#f0a72a" /><path d="M-20-2L12 40M-24 14L0 44M-8-14L24 22M20-2L-12 40M24 14L0 44M8-14L-24 22" fill="none" stroke="#b86f10" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" /></g><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M14 120.1L20.8 127.7L27.7 133.9L34.5 138.5L41.3 141.2L48.2 142L55 140.7L61.8 137.5L68.7 132.4L75.5 125.8L82.3 117.9L89.2 109.2L96 100.1L102.8 90.9L109.7 82.2L116.5 74.3L123.3 67.7L130.2 62.6L137 59.3L143.8 58L150.7 58.7L157.5 61.4L164.3 66L171.2 72.2L178 79.7L184.8 88.3L191.7 97.3L198.5 106.6L205.3 115.5L212.2 123.6L219 130.6" stroke="#2c6f35" stroke-width="32" opacity=".3" transform="translate(0 7)"/><path d="M14 120.1L20.8 127.7L27.7 133.9L34.5 138.5L41.3 141.2L48.2 142L55 140.7L61.8 137.5L68.7 132.4L75.5 125.8L82.3 117.9L89.2 109.2L96 100.1L102.8 90.9L109.7 82.2L116.5 74.3L123.3 67.7L130.2 62.6L137 59.3L143.8 58L150.7 58.7L157.5 61.4L164.3 66L171.2 72.2L178 79.7L184.8 88.3L191.7 97.3L198.5 106.6L205.3 115.5L212.2 123.6L219 130.6" stroke="#1d1846" stroke-width="34"/><g stroke-width="26"><path d="M14 120.1L20.8 127.7L27.7 133.9" stroke="hsl(330,88%,58%)"/><path d="M27.7 133.9L34.5 138.5L41.3 141.2" stroke="hsl(308,88%,58%)"/><path d="M41.3 141.2L48.2 142L55 140.7" stroke="hsl(286,88%,58%)"/><path d="M55 140.7L61.8 137.5L68.7 132.4" stroke="hsl(264,88%,58%)"/><path d="M68.7 132.4L75.5 125.8L82.3 117.9" stroke="hsl(242,88%,58%)"/><path d="M82.3 117.9L89.2 109.2L96 100.1" stroke="hsl(220,88%,58%)"/><path d="M96 100.1L102.8 90.9L109.7 82.2" stroke="hsl(198,88%,58%)"/><path d="M109.7 82.2L116.5 74.3L123.3 67.7" stroke="hsl(176,88%,58%)"/><path d="M123.3 67.7L130.2 62.6L137 59.3" stroke="hsl(154,88%,58%)"/><path d="M137 59.3L143.8 58L150.7 58.7" stroke="hsl(132,88%,58%)"/><path d="M150.7 58.7L157.5 61.4L164.3 66" stroke="hsl(110,88%,58%)"/><path d="M164.3 66L171.2 72.2L178 79.7" stroke="hsl(88,88%,58%)"/><path d="M178 79.7L184.8 88.3L191.7 97.3" stroke="hsl(66,88%,58%)"/><path d="M191.7 97.3L198.5 106.6L205.3 115.5" stroke="hsl(44,88%,58%)"/><path d="M205.3 115.5L212.2 123.6L219 130.6" stroke="hsl(22,88%,58%)"/></g><path d="M14 120.1L20.8 127.7L27.7 133.9L34.5 138.5L41.3 141.2L48.2 142L55 140.7L61.8 137.5L68.7 132.4L75.5 125.8L82.3 117.9L89.2 109.2L96 100.1L102.8 90.9L109.7 82.2L116.5 74.3L123.3 67.7L130.2 62.6L137 59.3L143.8 58L150.7 58.7L157.5 61.4L164.3 66L171.2 72.2L178 79.7L184.8 88.3L191.7 97.3L198.5 106.6L205.3 115.5L212.2 123.6L219 130.6" stroke="#fff" stroke-width="4.5" opacity=".5" transform="translate(-2 -7)"/></g><g transform="translate(219 131)"><ellipse rx="27" ry="24" fill="#1d1846"/><ellipse rx="23" ry="20" fill="hsl(8,90%,62%)"/><ellipse cx="17" cy="1" rx="8" ry="10" fill="#6b1236"/><ellipse cx="19" cy="6" rx="5" ry="4" fill="#ff7a9a"/><circle cx="2" cy="-12" r="9.5" fill="#fff"/><circle cx="2" cy="12" r="9.5" fill="#fff"/><circle cx="5" cy="-12" r="5.5" fill="#1a1440"/><circle cx="5" cy="12" r="5.5" fill="#1a1440"/><circle cx="7" cy="-14" r="1.8" fill="#fff"/><circle cx="7" cy="10" r="1.8" fill="#fff"/></g><path transform="translate(238 24) scale(1.15)" d="M0 8C-14-2-8-11 0-4.6 8-11 14-2 0 8z" fill="#ff4d6d" stroke="#8e1637" stroke-width="2.4" stroke-linejoin="round"/><path transform="translate(262 24) scale(1.15)" d="M0 8C-14-2-8-11 0-4.6 8-11 14-2 0 8z" fill="#ff4d6d" stroke="#8e1637" stroke-width="2.4" stroke-linejoin="round"/><path transform="translate(286 24) scale(1.15)" d="M0 8C-14-2-8-11 0-4.6 8-11 14-2 0 8z" fill="#ff4d6d" stroke="#8e1637" stroke-width="2.4" stroke-linejoin="round"/>`,
  'arcade-hoops': `
    <defs><linearGradient id="g-hoop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b1f6e"/><stop offset="1" stop-color="#7a2a6b"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#g-hoop)"/>
    <path d="M60 0h44l76 180H-20zM216 0h44l80 180H140z" fill="#fff" opacity="0.06"/>
    <path d="M0 150h320v30H0z" fill="#c46a2c"/><path d="M0 150h320v5H0z" fill="#e88f45"/>
    <rect x="98" y="10" width="148" height="88" rx="8" fill="#fff"/><rect x="98" y="10" width="148" height="88" rx="8" fill="none" stroke="#e5352f" stroke-width="6"/>
    <rect x="146" y="40" width="52" height="38" fill="none" stroke="#e5352f" stroke-width="5"/>
    <path d="M138 88l10 46M154 92l5 46M172 93v46M190 92l-5 46M206 88l-10 46M142 106h60M146 122h52" stroke="#fff" stroke-width="2.6" fill="none"/>
    <ellipse cx="172" cy="88" rx="36" ry="8" fill="none" stroke="#ff6f2e" stroke-width="6"/>
    <path d="M30 168Q50 40 112 44" fill="none" stroke="#ffd23f" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
    ${ball(70, 112, 34, '#f58a2c')}
    <path d="M36 112h68M70 78v68M46 88q22 24 0 48M94 88q-22 24 0 48" stroke="#5b2a10" stroke-width="3" fill="none"/>
  `,
  'burger-stack': `
    <defs><linearGradient id="g-burger" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc857"/><stop offset="1" stop-color="#ff9f45"/></linearGradient></defs>
    <rect width="320" height="180" fill="url(#g-burger)"/>
    <path d="M0 160h320v20H0z" fill="#b5512a"/>
    <ellipse cx="160" cy="163" rx="92" ry="8" fill="#000" opacity="0.2"/>
    <path d="M84 138h152v8c0 10-8 16-18 16H102c-10 0-18-6-18-16z" fill="#d98a3d"/>
    <rect x="80" y="120" width="160" height="20" rx="10" fill="#6b3420"/><rect x="88" y="123" width="120" height="4" rx="2" fill="#94513a"/>
    <path d="M82 108h156l-22 8-14 12-16-12H82z" fill="#ffd23f"/>
    <path d="M76 108c6-12 16-4 22-8s14-4 20 0 14 4 20 0 14-4 20 0 14 4 20 0 14-4 20 0 14-2 20 2 22-2 26 6c-6 8-14 4-22 4H92c-8 0-12 2-16-4z" fill="#4fb84a"/>
    <rect x="90" y="84" width="140" height="15" rx="7.5" fill="#e5483a"/><rect x="98" y="87" width="100" height="3.5" rx="1.7" fill="#ff8a7a"/>
    <rect x="84" y="66" width="156" height="18" rx="9" fill="#6b3420"/><rect x="92" y="69" width="116" height="4" rx="2" fill="#94513a"/>
    <path d="M94 62c0-30 28-48 70-48s70 18 70 48c0 4-4 6-8 6H102c-4 0-8-2-8-6z" fill="#e79a48"/>
    <path d="M94 62c0-4 1-8 2-12 10 8 34 10 68 10s58-2 68-10c1 4 2 8 2 12 0 4-4 6-8 6H102c-4 0-8-2-8-6z" fill="#000" opacity="0.1"/>
    <g fill="#fff1cf"><ellipse cx="132" cy="34" rx="5" ry="3" transform="rotate(-25 132 34)"/><ellipse cx="158" cy="25" rx="5" ry="3"/><ellipse cx="186" cy="33" rx="5" ry="3" transform="rotate(25 186 33)"/><ellipse cx="146" cy="44" rx="5" ry="3" transform="rotate(-10 146 44)"/><ellipse cx="206" cy="46" rx="5" ry="3" transform="rotate(35 206 46)"/><ellipse cx="172" cy="45" rx="5" ry="3" transform="rotate(12 172 45)"/></g>
  `,
  'snack-hole': `
    <rect width="320" height="180" fill="#59b377"/>
    <path d="M0 0h100v54H0zM224 0h96v54h-96zM0 136h84v44H0zM236 136h84v44h-84z" fill="#7cc98f"/>
    <path d="M0 62h320v12H0z" fill="#fff" opacity="0.12"/>
    <ellipse cx="160" cy="96" rx="88" ry="66" fill="#3b2a6e"/><ellipse cx="160" cy="98" rx="76" ry="56" fill="#1d1440"/><ellipse cx="160" cy="104" rx="60" ry="42" fill="#0a0718"/>
    <path d="M74 88q10-52 86-58" fill="none" stroke="#b79bff" stroke-width="5" stroke-linecap="round"/>
    <g transform="rotate(24 206 70)"><path d="M186 46h38l-5 46h-28z" fill="#f3d7b5"/><path d="M189 66h32l-3 26h-24z" fill="#a8683c"/><rect x="183" y="40" width="44" height="8" rx="4" fill="#fff"/><path d="M208 42l8-26" stroke="#ff5a6e" stroke-width="6" stroke-linecap="round"/><g fill="#2a160c"><circle cx="198" cy="86" r="3.5"/><circle cx="206" cy="87" r="3.5"/><circle cx="213" cy="85" r="3.5"/></g></g>
    <g transform="rotate(-18 112 84)"><path d="M88 80c0-16 12-22 26-22s26 6 26 22z" fill="#e79a48"/><path d="M86 82h56v6H86z" fill="#4fb84a"/><rect x="86" y="88" width="56" height="8" rx="4" fill="#6b3420"/><path d="M88 96h52c0 8-4 10-10 10H98c-6 0-10-2-10-10z" fill="#d98a3d"/></g>
    <g><path d="M22 38l18-22 18 22z" fill="#e5483a"/><rect x="26" y="36" width="28" height="22" fill="#fff3dc"/><rect x="36" y="44" width="8" height="14" fill="#9a5b34"/></g>
    <g><rect x="262" y="142" width="46" height="18" rx="6" fill="#ff5a6e"/><path d="M270 143l6-11h18l7 11z" fill="#cdeefb"/><circle cx="273" cy="160" r="5.5" fill="#26304f"/><circle cx="298" cy="160" r="5.5" fill="#26304f"/></g>
    <g><rect x="33" y="150" width="7" height="18" fill="#9a5b34"/><circle cx="36" cy="142" r="15" fill="#2f8f53"/><circle cx="31" cy="137" r="6" fill="#57b878"/></g>
    <g><rect x="283" y="28" width="7" height="18" fill="#9a5b34"/><circle cx="286" cy="22" r="15" fill="#2f8f53"/><circle cx="281" cy="17" r="6" fill="#57b878"/></g>
  `,
  'taipei-street': `
    <rect width="320" height="180" fill="#f2a36b"/>
    <rect width="320" height="70" fill="#5a7fb8"/>
    <path d="M0 70h320v30H0z" fill="#f7c892" opacity="0.6"/>
    <path d="M153 88l3-60 4-16 4 16 3 60zM150 78h20v4h-20zM151 62h18v4h-18zM152 46h16v4h-16z" fill="#3f6e68"/>
    <path d="M0 0h84l34 70v36L0 142z" fill="#3a4354"/><path d="M320 0h-84l-34 70v36l118 36z" fill="#2d3546"/>
    <g fill="#ffd98a"><path d="M10 18h22v20H10zM44 26h18v18H44zM12 56h22v18H12zM46 60h18v15H46zM80 48h12v12H80zM82 74h12v10H82z"/><path d="M288 18h22v20h-22zM256 28h18v18h-18zM286 56h22v18h-22zM254 60h18v15h-18z"/></g>
    <rect x="70" y="30" width="22" height="66" rx="2" fill="#e8352b"/><text x="81" y="57" text-anchor="middle" fill="#fff3a6" font-size="17" font-weight="900">火</text><text x="81" y="80" text-anchor="middle" fill="#fff3a6" font-size="17" font-weight="900">鍋</text>
    <rect x="226" y="36" width="20" height="58" rx="2" fill="#f7d417"/><text x="236" y="60" text-anchor="middle" fill="#c4161c" font-size="15" font-weight="900">當</text><text x="236" y="82" text-anchor="middle" fill="#c4161c" font-size="15" font-weight="900">舖</text>
    <path d="M128 100h64l92 80H36z" fill="#4a4f5a"/><path d="M158 104h4l2 14h-8zM155 126h10l4 22h-18z" fill="#f4f4ee"/>
    <g><rect x="178" y="104" width="34" height="20" rx="5" fill="#ffc400"/><rect x="183" y="98" width="24" height="10" rx="3" fill="#1b2730"/><circle cx="183" cy="116" r="2.500" fill="#ff3b30"/><circle cx="207" cy="116" r="2.500" fill="#ff3b30"/></g>
    <g><circle cx="106" cy="100" r="5" fill="#e6b88f"/><path d="M99 107h14l2 20h-18z" fill="#3f6ea8"/><path d="M100 126h5v16h-5zM107 126h5v16h-5z" fill="#23262d"/></g>
    <path d="M52 180c10-26 60-38 108-38s98 12 108 38z" fill="#20242b"/><path d="M110 180a50 40 0 0 1 100 0" fill="none" stroke="#0e1013" stroke-width="11"/>
    <circle cx="118" cy="158" r="9" fill="#e0b08a"/><circle cx="202" cy="158" r="9" fill="#e0b08a"/>
  `,
  'taipei-commute': `
    <rect width="320" height="180" fill="#ffd21f"/>
    <path d="M0 34h320M0 92h92M228 92h92M0 146h62M258 146h62M40 0v180M282 0v180M96 0v60M224 0v60" stroke="#fff3bd" stroke-width="7" fill="none"/>
    <path d="M136 0h48l70 180H66z" fill="#4a505c"/>
    <path d="M157 0h6l3 22h-12zM153 38h14l3 28h-20zM149 84h22l5 38h-32z" fill="#f4f4ee"/>
    <path d="M170 0h8l46 180h-34z" fill="#19c37d"/>
    <g>
      <rect x="92" y="34" width="38" height="46" rx="5" fill="#2f8f5b"/><rect x="96" y="40" width="30" height="15" rx="2" fill="#26323f"/>
      <rect x="92" y="70" width="38" height="5" fill="#fff" opacity="0.5"/><circle cx="98" cy="64" r="3" fill="#ff3b30"/><circle cx="124" cy="64" r="3" fill="#ff3b30"/>
    </g>
    <g>
      <ellipse cx="188" cy="168" rx="28" ry="6" opacity="0.28"/>
      <rect x="182" y="138" width="12" height="30" rx="6" fill="#1c2028"/>
      <path d="M170 124h36l-4 28h-28z" fill="#ff5a1f"/><rect x="181" y="136" width="14" height="6" rx="3" fill="#ff3b30"/>
      <path d="M158 108h60" stroke="#20242c" stroke-width="6" stroke-linecap="round"/>
      <path d="M170 84c0-8 36-8 36 0l4 40h-44z" fill="#2b6cff"/>
      <circle cx="188" cy="68" r="17" fill="#ffd21f" stroke="#17181a" stroke-width="3"/><path d="M174 74h28" stroke="#17181a" stroke-width="4"/>
    </g>
    <g><rect x="228" y="22" width="78" height="40" rx="9" fill="#17181a"/><text x="267" y="50" text-anchor="middle" fill="#ffd21f" font-size="24" font-weight="900">09:00</text></g>
    <g><rect x="16" y="112" width="46" height="46" rx="9" fill="#1268ff"/><path d="M28 148v-24h22M44 118l6 6-6 6" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
  `,
  'reflex-duel': `
    <rect width="320" height="180" fill="#064e3b"/>
    <circle cx="160" cy="86" r="50" fill="#22c55e" stroke="#bbf7d0" stroke-width="4"/>
    <text x="160" y="94" text-anchor="middle" fill="#ffffff" font-size="26" font-weight="900">GO!</text>
    <text x="160" y="160" text-anchor="middle" fill="#facc15" font-size="14" font-weight="bold" font-family="monospace">⚡ 184 ms</text>
  `,
  'speed-mash': `
    <rect width="320" height="180" fill="#d94b3d"/>
    ${[0, 1, 2, 3].map((i) => `<path d="M0 ${i * 45 + 43}h320v4H0z" fill="#fff" opacity="0.75"/>`).join('')}
    <path d="M278 0h10v180h-10z" fill="#fff"/>${Array.from({ length: 16 }, (_, i) => `<rect x="${288 + (i % 2) * 10}" y="${i * 11.25}" width="10" height="11.25" fill="#1b2033"/><rect x="${298 - (i % 2) * 10}" y="${i * 11.25}" width="10" height="11.25" fill="#fff"/>`).join('')}
    <path d="M8 62h60M22 78h52M4 106h70M20 122h44" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.5"/>
    <ellipse cx="156" cy="164" rx="62" ry="7" fill="#000" opacity="0.22"/>
    <path d="M140 104l-32 22-22-6" fill="none" stroke="#f0b98d" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M152 108l32 14-6 34" fill="none" stroke="#ffcfa3" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M78 110l2 20" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="M176 158h20" stroke="#fff" stroke-width="13" stroke-linecap="round"/>
    <path d="M134 98l22 16" stroke="#1d3f8f" stroke-width="26" stroke-linecap="round"/>
    <path d="M146 100l22-42" stroke="#2f7de0" stroke-width="30" stroke-linecap="round"/>
    <path d="M166 58l-30 8-10 22" fill="none" stroke="#f0b98d" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M170 62l20 22 24-12" fill="none" stroke="#ffcfa3" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="186" cy="32" r="18" fill="#ffcfa3"/><path d="M168 32a18 18 0 0 1 34-8q-18 6-34 8z" fill="#3a2418"/><path d="M168 30l35-9 2 6-36 9z" fill="#ffd23f"/><path d="M169 34l-16-2M169 35l-14 6" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/><circle cx="195" cy="34" r="2.5" fill="#1b2033"/>
  `,
  'road-fighter': `
    <rect width="320" height="180" fill="#14532d"/>
    <rect x="64" y="0" width="192" height="180" fill="#1e293b"/>
    <line x1="160" y1="0" x2="160" y2="180" stroke="#f8fafc" stroke-width="3" stroke-dasharray="16 14"/>
    <rect x="102" y="34" width="26" height="44" rx="4" fill="#ef4444"/>
    <rect x="196" y="46" width="24" height="28" rx="4" fill="#22c55e"/><text x="208" y="65" text-anchor="middle" fill="#fff" font-size="14" font-weight="bold">F</text>
    <rect x="148" y="114" width="26" height="46" rx="4" fill="#38bdf8"/>
  `,
  // 這兩張由遊戲的圖庫（games/_shared/taiwan-art.js）組成，存成固定的圖，首頁不用載入整個圖庫
  'taiwan-trivia': `<defs><linearGradient id="g-trivia" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fe0f5"/><stop offset="1" stop-color="#3fa8dc"/></linearGradient><linearGradient id="g-trivia2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bde67c"/><stop offset="1" stop-color="#56ad66"/></linearGradient></defs><rect width="320" height="180" fill="url(#g-trivia)"/><path d="M12 40q7-7 14 0t14 0M20 150q7-7 14 0t14 0M250 20q7-7 14 0t14 0M196 170q7-7 14 0t14 0M96 24q7-7 14 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/><g transform="translate(66 1) scale(.485)"><path d="M196 10C198.6 9.8 201.1 13.5 203.4 15C205.6 16.5 207.8 17.5 209.8 19C211.7 20.5 213 22.7 215.3 24C217.5 25.3 220.8 26.5 223.5 27C226.3 27.5 229.3 25 231.7 27C234.2 29 238.2 36 238.2 39C238.2 42 234.3 42.5 231.7 45C229.2 47.5 224.3 50.2 222.6 54C220.9 57.8 221.1 63.5 221.7 68C222.3 72.5 225.6 76.8 226.3 81C226.9 85.2 226.9 88.5 225.3 93C223.8 97.5 220.1 102.2 217.1 108C214 113.8 209.2 122.3 207 128C204.9 133.7 205.5 136.7 204.3 142C203 147.3 201.2 153.7 199.7 160C198.2 166.3 196.3 174.3 195.1 180C193.9 185.7 193.4 189.3 192.4 194C191.3 198.7 190.5 202 188.7 208C186.9 214 183.8 224 181.4 230C178.9 236 177.2 238.3 174 244C170.8 249.7 166.4 258.2 162.1 264C157.9 269.8 152.4 272.3 148.4 279C144.4 285.7 140.1 296.8 138.3 304C136.5 311.2 138 315.8 137.4 322C136.8 328.2 135.4 336.3 134.7 341C133.9 345.7 134.2 349.3 132.8 350C131.4 350.7 128.2 345.3 126.4 345C124.6 344.7 123 349.8 121.8 348C120.6 346.2 120 339 119.1 334C118.2 329 118 323.2 116.3 318C114.7 312.8 112.2 306.8 109 303C105.8 299.2 101.2 297.7 97.1 295C93 292.3 87.3 290.2 84.3 287C81.2 283.8 80.5 280.5 78.8 276C77.1 271.5 75.7 265 74.2 260C72.7 255 71.8 250.2 69.6 246C67.5 241.8 63.1 238.5 61.4 235C59.7 231.5 59.1 228.7 59.5 225C60 221.3 62.7 216.8 64.1 213C65.5 209.2 67.3 206.2 67.8 202C68.2 197.8 66.4 192.7 66.9 188C67.3 183.3 69.6 178.7 70.5 174C71.4 169.3 70.5 163.7 72.4 160C74.2 156.3 78.9 155.3 81.5 152C84.1 148.7 86 143.8 87.9 140C89.9 136.2 91.1 133.3 93.4 129C95.7 124.7 99.1 118.8 101.7 114C104.3 109.2 106.3 104.3 109 100C111.8 95.7 115.1 92.3 118.2 88C121.2 83.7 124.1 78.2 127.3 74C130.5 69.8 135.1 66.7 137.4 63C139.7 59.3 138.9 56.2 141.1 52C143.2 47.8 146.7 41.7 150.2 38C153.7 34.3 158.2 32 162.1 30C166.1 28 170.5 27.2 174 26C177.6 24.8 180.9 24.7 183.2 23C185.5 21.3 185.6 18.2 187.8 16C189.9 13.8 193.4 10.2 196 10z" fill="none" stroke="#e6faff" stroke-width="18" stroke-linejoin="round" opacity=".8"/><path d="M196 10C198.6 9.8 201.1 13.5 203.4 15C205.6 16.5 207.8 17.5 209.8 19C211.7 20.5 213 22.7 215.3 24C217.5 25.3 220.8 26.5 223.5 27C226.3 27.5 229.3 25 231.7 27C234.2 29 238.2 36 238.2 39C238.2 42 234.3 42.5 231.7 45C229.2 47.5 224.3 50.2 222.6 54C220.9 57.8 221.1 63.5 221.7 68C222.3 72.5 225.6 76.8 226.3 81C226.9 85.2 226.9 88.5 225.3 93C223.8 97.5 220.1 102.2 217.1 108C214 113.8 209.2 122.3 207 128C204.9 133.7 205.5 136.7 204.3 142C203 147.3 201.2 153.7 199.7 160C198.2 166.3 196.3 174.3 195.1 180C193.9 185.7 193.4 189.3 192.4 194C191.3 198.7 190.5 202 188.7 208C186.9 214 183.8 224 181.4 230C178.9 236 177.2 238.3 174 244C170.8 249.7 166.4 258.2 162.1 264C157.9 269.8 152.4 272.3 148.4 279C144.4 285.7 140.1 296.8 138.3 304C136.5 311.2 138 315.8 137.4 322C136.8 328.2 135.4 336.3 134.7 341C133.9 345.7 134.2 349.3 132.8 350C131.4 350.7 128.2 345.3 126.4 345C124.6 344.7 123 349.8 121.8 348C120.6 346.2 120 339 119.1 334C118.2 329 118 323.2 116.3 318C114.7 312.8 112.2 306.8 109 303C105.8 299.2 101.2 297.7 97.1 295C93 292.3 87.3 290.2 84.3 287C81.2 283.8 80.5 280.5 78.8 276C77.1 271.5 75.7 265 74.2 260C72.7 255 71.8 250.2 69.6 246C67.5 241.8 63.1 238.5 61.4 235C59.7 231.5 59.1 228.7 59.5 225C60 221.3 62.7 216.8 64.1 213C65.5 209.2 67.3 206.2 67.8 202C68.2 197.8 66.4 192.7 66.9 188C67.3 183.3 69.6 178.7 70.5 174C71.4 169.3 70.5 163.7 72.4 160C74.2 156.3 78.9 155.3 81.5 152C84.1 148.7 86 143.8 87.9 140C89.9 136.2 91.1 133.3 93.4 129C95.7 124.7 99.1 118.8 101.7 114C104.3 109.2 106.3 104.3 109 100C111.8 95.7 115.1 92.3 118.2 88C121.2 83.7 124.1 78.2 127.3 74C130.5 69.8 135.1 66.7 137.4 63C139.7 59.3 138.9 56.2 141.1 52C143.2 47.8 146.7 41.7 150.2 38C153.7 34.3 158.2 32 162.1 30C166.1 28 170.5 27.2 174 26C177.6 24.8 180.9 24.7 183.2 23C185.5 21.3 185.6 18.2 187.8 16C189.9 13.8 193.4 10.2 196 10z" fill="url(#g-trivia2)" stroke="#f8ebb8" stroke-width="6"/><path transform="translate(185 78) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(167 104) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(180 120) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(156 135) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(165 158) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(145 185) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(158 198) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(134 220) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(145 238) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path transform="translate(125 268) scale(1.2)" d="M-14 10L0-14 14 10z" fill="#43905c"/><path d="M194.2 35C197.6 33.8 210.8 22.7 214.3 28C217.9 33.3 217.7 48 215.3 67C212.8 86 209.5 109.3 199.7 142C189.9 174.7 169.8 233.3 156.6 263C143.5 292.7 132.8 317.7 120.9 320C109 322.3 93 290.3 85.2 277C77.4 263.7 72.8 254.5 74.2 240C75.6 225.5 87.5 206.3 93.4 190C99.4 173.7 105.3 154.5 109.9 142C114.5 129.5 114.3 129.2 120.9 115C127.5 100.8 137.1 70.3 149.3 57C161.5 43.7 186.7 38.7 194.2 35" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="3 12" stroke-linecap="round"/><circle cx="194" cy="35" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="214" cy="28" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="215" cy="67" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="200" cy="142" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="157" cy="263" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="121" cy="320" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="85" cy="277" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="74" cy="240" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="93" cy="190" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="110" cy="142" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="121" cy="115" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/><circle cx="149" cy="57" r="8" fill="#ffc62e" stroke="#fff" stroke-width="3"/></g><g transform="translate(40 92) rotate(-8)"><rect x="-27" y="-23" width="54" height="54" rx="10" fill="#1f6f94" opacity=".35"/><rect x="-27" y="-27" width="54" height="54" rx="10" fill="#fff"/><g transform="scale(0.47)"><path d="M6-26L14-49" fill="none" stroke="#ff6f61" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" /><path d="M-25-24h50l-7 62q-1 7-8 7h-20q-7 0-8-7z" fill="#ffffff" stroke="#c9d3dd" stroke-width="2"/><path d="M-23-10h46l-5 48q-1 6-7 6h-22q-6 0-7-6z" fill="#d9a873" /><circle cx="-13" cy="36" r="4.6" fill="#3a2018" /><circle cx="-3" cy="38" r="4.6" fill="#3a2018" /><circle cx="8" cy="37" r="4.6" fill="#3a2018" /><circle cx="-9" cy="28" r="4.6" fill="#3a2018" /><circle cx="2" cy="29" r="4.6" fill="#3a2018" /><circle cx="12" cy="28" r="4.6" fill="#3a2018" /><circle cx="-14" cy="20" r="4.6" fill="#3a2018" /><path d="M8-24h17l-7 62q-1 7-8 7H4z" fill="#000" opacity=".08"/><path d="M-19-18h7l5 54h-6z" fill="#fff" opacity=".45"/><rect x="-29" y="-31" width="58" height="9" rx="4" fill="#f4f7fa" stroke="#c9d3dd" stroke-width="1.5"/></g></g><g transform="translate(222 44) rotate(7)"><rect x="-27" y="-23" width="54" height="54" rx="10" fill="#1f6f94" opacity=".35"/><rect x="-27" y="-27" width="54" height="54" rx="10" fill="#fff"/><g transform="scale(0.47)"><path d="M-6 10Q-30 24-46 46-20 42 4 22z" fill="#2f6fd8" /><path d="M-42 42L-6 18" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /><ellipse cx="6" cy="6" rx="22" ry="15" fill="#2f6fd8" transform="rotate(-24 6 6)"/><path d="M-4 2q12-8 24-2-10 14-22 12z" fill="#1f4fa8" /><circle cx="24" cy="-18" r="13" fill="#16181f" /><path d="M10-8q8-4 18 0-4 10-14 8z" fill="#16181f" /><circle cx="28" cy="-20" r="4" fill="#ffd23b" /><circle cx="28" cy="-20" r="2" fill="#111" /><path d="M35-20l14 3-14 5z" fill="#e8302f" /><path d="M4 20v18M13 18v20" fill="none" stroke="#e8302f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" /></g></g><g transform="translate(218 132) rotate(0) scale(0.62)"><circle cx="-26" cy="28" r="14" fill="#2b2f38" /><circle cx="-26" cy="28" r="6" fill="#c3ccd6" /><circle cx="28" cy="28" r="14" fill="#2b2f38" /><circle cx="28" cy="28" r="6" fill="#c3ccd6" /><path d="M-42 14q4-20 26-20h16l6 20h10L10-32h10l14 46q-2 8-10 8H-40z" fill="#2fb5a5" /><rect x="-34" y="-14" width="38" height="9" rx="4" fill="#4a342a" /><path d="M8-32l14-4" fill="none" stroke="#4a505c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /><circle cx="20" cy="-18" r="5" fill="#fff3b0" /><path d="M-40 10q10-8 22-7" fill="none" stroke="#fff" stroke-width="3" opacity=".5"/></g><g transform="translate(211 96) rotate(0) scale(0.5)"><circle cx="-27" cy="-30" r="12" fill="#2b2a30" /><circle cx="27" cy="-30" r="12" fill="#2b2a30" /><circle cx="-27" cy="-30" r="6" fill="#7a6560" /><circle cx="27" cy="-30" r="6" fill="#7a6560" /><path d="M-38 50q2-28 38-28t38 28z" fill="#2b2a30" /><path d="M-24 28L0 44l24-16 3 6L0 54l-27-20z" fill="#fff6dc" /><circle cx="0" cy="-4" r="36" fill="#35343c" /><ellipse cx="0" cy="8" rx="18" ry="13" fill="#d0ae90" /><ellipse cx="0" cy="2" rx="6.5" ry="4.6" fill="#16161a" /><path d="M-19-8q6-8 12 0M7-8q6-8 12 0" fill="none" stroke="#16161a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" /><path d="M-8 11q8 13 16 0z" fill="#c4404a" /></g><g transform="translate(284 76)"><path d="M-26-26h52q9 0 9 9v36q0 9-9 9H-6l-16 15 1-15h-5q-9 0-9-9v-36q0-9 9-9z" fill="#ff5f4a"/><text y="17" text-anchor="middle" font-size="46" font-weight="900" fill="#fff">?</text></g>`,
  'taiwan-shop-guess': `<defs><linearGradient id="g-shop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d4390"/><stop offset=".6" stop-color="#b8669a"/><stop offset="1" stop-color="#ffab7a"/></linearGradient></defs><rect width="320" height="180" fill="url(#g-shop)"/><circle cx="30" cy="24" r="11" fill="#fff0c4"/><rect x="-6" y="42" width="76" height="120" fill="#c98a72"/><rect x="250" y="30" width="76" height="132" fill="#7f9aa8"/><rect x="8" y="58" width="17" height="15" fill="#ffd98a" stroke="#e6ded0" stroke-width="2"/><rect x="38" y="58" width="17" height="15" fill="#3f4a72" stroke="#e6ded0" stroke-width="2"/><rect x="8" y="88" width="17" height="15" fill="#3f4a72" stroke="#e6ded0" stroke-width="2"/><rect x="38" y="88" width="17" height="15" fill="#ffd98a" stroke="#e6ded0" stroke-width="2"/><rect x="262" y="46" width="17" height="15" fill="#3f4a72" stroke="#e6ded0" stroke-width="2"/><rect x="292" y="46" width="17" height="15" fill="#ffd98a" stroke="#e6ded0" stroke-width="2"/><rect x="262" y="78" width="17" height="15" fill="#ffd98a" stroke="#e6ded0" stroke-width="2"/><rect x="292" y="78" width="17" height="15" fill="#3f4a72" stroke="#e6ded0" stroke-width="2"/><rect x="-6" y="122" width="76" height="40" fill="#8d97a5"/><rect x="250" y="112" width="76" height="50" fill="#8d97a5"/><rect x="68" y="4" width="184" height="158" fill="#e7c9a9"/><path d="M68 14h184M68 24h184" stroke="#d3ae8a" stroke-width="1.5"/><rect x="80" y="64" width="160" height="98" fill="#7a5238"/><rect x="86" y="68" width="148" height="92" fill="#ffeab8"/><rect x="86" y="144" width="148" height="16" fill="#c98a4c"/><g transform="translate(160 134) rotate(0) scale(0.5)"><path d="M-36-10l-4-34 26 13zM36-10l4-34-26 13z" fill="#f0963a" /><path d="M-31-18l-3-17 14 7zM31-18l3-17-14 7z" fill="#ffc9b0" /><path d="M-34 50q0-26 34-26t34 26z" fill="#3f8f6a" /><rect x="-14" y="34" width="28" height="16" rx="4" fill="#fff3d0" /><circle cx="0" cy="-2" r="36" fill="#f7a548" /><path d="M-4-38h8l-2 14h-4zM-18-34l7-2 1 12-4 1zM18-34l-7-2-1 12 4 1z" fill="#d9762a" /><path d="M-36-2l11 2M-35 8l11-1M36-2l-11 2M35 8l-11-1" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="-6" cy="8" rx="9" ry="7" fill="#fff4e2" /><ellipse cx="6" cy="8" rx="9" ry="7" fill="#fff4e2" /><path d="M-4 3h8l-4 5z" fill="#e8707a" /><path d="M-19-8q6-8 12 0M7-8q6-8 12 0" fill="none" stroke="#16161a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" /><path d="M-8 11q8 13 16 0z" fill="#c4404a" /></g><g transform="translate(108 132) rotate(0) scale(0.36)"><path d="M6-26L14-49" fill="none" stroke="#ff6f61" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" /><path d="M-25-24h50l-7 62q-1 7-8 7h-20q-7 0-8-7z" fill="#ffffff" stroke="#c9d3dd" stroke-width="2"/><path d="M-23-10h46l-5 48q-1 6-7 6h-22q-6 0-7-6z" fill="#d9a873" /><circle cx="-13" cy="36" r="4.6" fill="#3a2018" /><circle cx="-3" cy="38" r="4.6" fill="#3a2018" /><circle cx="8" cy="37" r="4.6" fill="#3a2018" /><circle cx="-9" cy="28" r="4.6" fill="#3a2018" /><circle cx="2" cy="29" r="4.6" fill="#3a2018" /><circle cx="12" cy="28" r="4.6" fill="#3a2018" /><circle cx="-14" cy="20" r="4.6" fill="#3a2018" /><path d="M8-24h17l-7 62q-1 7-8 7H4z" fill="#000" opacity=".08"/><path d="M-19-18h7l5 54h-6z" fill="#fff" opacity=".45"/><rect x="-29" y="-31" width="58" height="9" rx="4" fill="#f4f7fa" stroke="#c9d3dd" stroke-width="1.5"/></g><g transform="translate(212 134) rotate(0) scale(0.36)"><g transform="translate(0 4) rotate(-14) scale(1)"><rect x="-46" y="-4" width="92" height="28" rx="14" fill="#e0a052" /><rect x="-49" y="-14" width="98" height="21" rx="10" fill="#c4482f" /><rect x="-46" y="-11" width="90" height="6" rx="3" fill="#e6795f" /><rect x="-46" y="6" width="92" height="20" rx="10" fill="#f0bb70" /><path d="M-38-5q8-8 15 0t15 0 15 0 15 0 14 0" fill="none" stroke="#ffd23b" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" /></g></g><rect x="86" y="68" width="148" height="9" fill="#aab6c4"/><rect x="86" y="68" width="148" height="2.5" fill="#d8e0e8"/><rect x="86" y="77" width="148" height="9" fill="#aab6c4"/><rect x="86" y="77" width="148" height="2.5" fill="#d8e0e8"/><rect x="86" y="86" width="148" height="9" fill="#aab6c4"/><rect x="86" y="86" width="148" height="2.5" fill="#d8e0e8"/><rect x="86" y="95" width="148" height="9" fill="#aab6c4"/><rect x="86" y="95" width="148" height="2.5" fill="#d8e0e8"/><rect x="86" y="104" width="148" height="9" fill="#aab6c4"/><rect x="86" y="104" width="148" height="2.5" fill="#d8e0e8"/><rect x="86" y="110" width="148" height="5" fill="#5f6b7a"/><circle cx="160" cy="90" r="15" fill="#fff"/><text x="160" y="100" text-anchor="middle" font-size="27" font-weight="900" fill="#e8563c">?</text><rect x="62" y="18" width="196" height="44" rx="8" fill="#ffe9a8" opacity=".45"/><rect x="68" y="22" width="184" height="36" rx="5" fill="#fff6dc"/><rect x="73" y="26" width="174" height="28" rx="3" fill="#e8413a"/><rect x="77" y="29" width="166" height="22" rx="2" fill="none" stroke="#ffd23b" stroke-width="1.5"/><text x="160" y="48" text-anchor="middle" font-size="21" font-weight="900" fill="#ffe98a" letter-spacing="3">這是哪家店</text><circle cx="76" cy="19" r="2.4" fill="#fff3b0"/><circle cx="97" cy="19" r="2.4" fill="#fff3b0"/><circle cx="118" cy="19" r="2.4" fill="#fff3b0"/><circle cx="139" cy="19" r="2.4" fill="#fff3b0"/><circle cx="160" cy="19" r="2.4" fill="#fff3b0"/><circle cx="181" cy="19" r="2.4" fill="#fff3b0"/><circle cx="202" cy="19" r="2.4" fill="#fff3b0"/><circle cx="223" cy="19" r="2.4" fill="#fff3b0"/><circle cx="244" cy="19" r="2.4" fill="#fff3b0"/><rect y="160" width="320" height="20" fill="#5c5668"/><rect y="160" width="320" height="6" fill="#c9c0c6"/><g transform="translate(38 148) rotate(0) scale(0.42)"><circle cx="-26" cy="28" r="14" fill="#2b2f38" /><circle cx="-26" cy="28" r="6" fill="#c3ccd6" /><circle cx="28" cy="28" r="14" fill="#2b2f38" /><circle cx="28" cy="28" r="6" fill="#c3ccd6" /><path d="M-42 14q4-20 26-20h16l6 20h10L10-32h10l14 46q-2 8-10 8H-40z" fill="#2fb5a5" /><rect x="-34" y="-14" width="38" height="9" rx="4" fill="#4a342a" /><path d="M8-32l14-4" fill="none" stroke="#4a505c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /><circle cx="20" cy="-18" r="5" fill="#fff3b0" /><path d="M-40 10q10-8 22-7" fill="none" stroke="#fff" stroke-width="3" opacity=".5"/></g><g transform="translate(282 144) rotate(0) scale(0.42)"><g transform="translate(-22 0) rotate(0) scale(1)"><rect x="-18" y="-30" width="36" height="54" rx="6" fill="#1f8a4c" /><path d="M-18-24q0-16 18-16t18 16z" fill="#1f8a4c" /><rect x="-12" y="-20" width="24" height="5" rx="2" fill="#15202b" /><rect x="-10" y="-8" width="20" height="14" rx="2" fill="#fff" opacity=".9"/><path d="M-9-7l9 7 9-7" fill="none" stroke="#1f8a4c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><rect x="-13" y="24" width="6" height="18" rx="0" fill="#4a4f58" /><rect x="7" y="24" width="6" height="18" rx="0" fill="#4a4f58" /><rect x="-14" y="-27" width="6" height="46" rx="3" fill="#fff" opacity=".22"/></g><g transform="translate(22 0) rotate(0) scale(1)"><rect x="-18" y="-30" width="36" height="54" rx="6" fill="#d8302f" /><path d="M-18-24q0-16 18-16t18 16z" fill="#d8302f" /><rect x="-12" y="-20" width="24" height="5" rx="2" fill="#15202b" /><rect x="-10" y="-8" width="20" height="14" rx="2" fill="#fff" opacity=".9"/><path d="M-9-7l9 7 9-7" fill="none" stroke="#d8302f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><rect x="-13" y="24" width="6" height="18" rx="0" fill="#4a4f58" /><rect x="7" y="24" width="6" height="18" rx="0" fill="#4a4f58" /><rect x="-14" y="-27" width="6" height="46" rx="3" fill="#fff" opacity=".22"/></g></g>`
};

const thumbUrls = new Map();

/** 封面以圖片載入：直接把上千個圖形放進首頁，捲動時瀏覽器會卡住 */
export function renderGameThumbnail(game) {
  const scene = THUMB_SCENES[game.id];
  if (!scene) {
    return `<span class="game-card-icon" aria-hidden="true">${game.icon}</span>`;
  }
  let url = thumbUrls.get(game.id);
  if (!url) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 320 180" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif">${scene}</svg>`;
    url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    thumbUrls.set(game.id, url);
  }
  return `<img class="game-thumb-svg" src="${url}" alt="" decoding="async" draggable="false" />`;
}

/**
 * 把封面拍成一般圖片。原本的向量圖每捲到一次就要重畫上百個圖形，遊戲一多就會卡；
 * 拍成圖片後，捲動只要貼圖。中間有任何一步失敗，就繼續用原本的封面。
 */
export async function flattenThumbnail(img) {
  const w = Math.min(960, Math.max(640, Math.ceil(img.clientWidth * (window.devicePixelRatio || 1))));
  const h = Math.round((w * 9) / 16);
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.94));
  if (!blob) return;
  const next = new Image();
  next.src = URL.createObjectURL(blob);
  await next.decode(); // 先解好再換，畫面不會閃
  img.src = next.src;
}
