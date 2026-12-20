/* Figuren für die Weihnachtsgeschichte – als SVG-Gruppen.
   Jede Funktion liefert ein <g>, das man mit transform platziert. */
window.ART = (() => {
  const S = '#13243d';
  const bear = (scarf = '#d7263d', hat = false, line = '#c7d6ea', lw = 3) => `
<g>
<ellipse cx="100" cy="168" rx="64" ry="56" fill="#fbfdff" stroke="${line}" stroke-width="${lw}"/>
<ellipse cx="66" cy="214" rx="22" ry="13" fill="#fbfdff" stroke="${line}" stroke-width="${lw}"/>
<ellipse cx="134" cy="214" rx="22" ry="13" fill="#fbfdff" stroke="${line}" stroke-width="${lw}"/>
<ellipse cx="46" cy="160" rx="15" ry="26" fill="#fbfdff" stroke="${line}" stroke-width="${lw}" transform="rotate(18 46 160)"/>
<g class="arm"><ellipse cx="158" cy="118" rx="15" ry="27" fill="#fbfdff" stroke="${line}" stroke-width="${lw}" transform="rotate(-28 158 118)"/></g>
<path d="M52 124 Q100 146 148 124 L150 140 Q100 162 50 140Z" fill="${scarf}"/>
<path d="M120 136 l14 36 l-18 2 l-6 -34Z" fill="${scarf}"/>
<circle cx="56" cy="46" r="18" fill="#fbfdff" stroke="${line}" stroke-width="${lw}"/><circle cx="56" cy="46" r="9" fill="#dfe8f4"/>
${hat ? '' : `<circle cx="144" cy="46" r="18" fill="#fbfdff" stroke="${line}" stroke-width="${lw}"/><circle cx="144" cy="46" r="9" fill="#dfe8f4"/>`}
<circle cx="100" cy="82" r="54" fill="#fbfdff" stroke="${line}" stroke-width="${lw}"/>
${hat ? `<path d="M58 52 Q96 -14 168 18 Q150 30 146 50Z" fill="#d7263d"/><circle cx="170" cy="20" r="12" fill="#fff" stroke="${line}" stroke-width="2"/><path d="M52 56 Q100 30 150 52" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round"/>` : ''}
<ellipse cx="100" cy="102" rx="26" ry="20" fill="#eef4fc"/>
<ellipse cx="100" cy="93" rx="10" ry="7" fill="${S}"/>
<path d="M100 100 V108 M100 108 Q92 115 86 110 M100 108 Q108 115 114 110" stroke="${S}" stroke-width="3" fill="none" stroke-linecap="round"/>
<circle cx="80" cy="78" r="7" fill="${S}"/><circle cx="120" cy="78" r="7" fill="${S}"/>
<circle cx="82.5" cy="75.5" r="2.4" fill="#fff"/><circle cx="122.5" cy="75.5" r="2.4" fill="#fff"/>
<circle cx="68" cy="98" r="8" fill="#ff9fb2" opacity=".5"/><circle cx="132" cy="98" r="8" fill="#ff9fb2" opacity=".5"/>
</g>`;

  /* Christkind: Mädchen mit goldenen Locken, weißem Kleid und Flügeln, viewBox 0 0 120 200 */
  const christkind = (arm = 'wave') => `
<g>
<ellipse cx="60" cy="196" rx="34" ry="4" fill="#00000022"/>
<g fill="#fff8dc" stroke="#e3bd4d" stroke-width="2.5">
  <path d="M50 92 C10 60 0 110 8 140 C22 128 34 118 50 112Z"/>
  <path d="M70 92 C110 60 120 110 112 140 C98 128 86 118 70 112Z"/>
</g>
<g stroke="#e3bd4d" stroke-width="1.5" fill="none" opacity=".8"><path d="M44 100 C30 96 20 108 16 126 M76 100 C90 96 100 108 104 126"/></g>
<path d="M44 84 L26 188 H94 L76 84Z" fill="#ffffff" stroke="#d9c58a" stroke-width="2.5"/>
<path d="M27 180 H93" stroke="#e3bd4d" stroke-width="5"/>
<path d="M42 100 H78" stroke="#e3bd4d" stroke-width="4"/>
${arm === 'wave'
  ? '<path d="M78 96 Q100 84 104 62" stroke="#ffffff" stroke-width="12" stroke-linecap="round" fill="none"/><path d="M78 96 Q100 84 104 62" stroke="#d9c58a" stroke-width="2" fill="none" opacity=".5"/><circle cx="104" cy="58" r="7" fill="#ffe2c9" stroke="#e0b48f" stroke-width="2"/>'
  : '<path d="M78 96 Q98 110 104 124" stroke="#ffffff" stroke-width="12" stroke-linecap="round" fill="none"/><circle cx="105" cy="128" r="7" fill="#ffe2c9" stroke="#e0b48f" stroke-width="2"/>'}
<path d="M42 96 Q22 110 18 126" stroke="#ffffff" stroke-width="12" stroke-linecap="round" fill="none"/>
<circle cx="17" cy="130" r="7" fill="#ffe2c9" stroke="#e0b48f" stroke-width="2"/>
<g fill="#f6c945" stroke="#d9a521" stroke-width="2">
  <circle cx="34" cy="62" r="11"/><circle cx="86" cy="62" r="11"/><circle cx="32" cy="80" r="10"/><circle cx="88" cy="80" r="10"/>
</g>
<circle cx="60" cy="58" r="26" fill="#ffe2c9" stroke="#e0b48f" stroke-width="2.5"/>
<g fill="#f6c945" stroke="#d9a521" stroke-width="2">
  <circle cx="40" cy="40" r="12"/><circle cx="56" cy="32" r="13"/><circle cx="74" cy="34" r="12"/><circle cx="86" cy="46" r="10"/><circle cx="34" cy="52" r="9"/>
</g>
<path d="M60 8 L63.5 16 L72 16.5 L65.5 22 L67.5 30 L60 25.5 L52.5 30 L54.5 22 L48 16.5 L56.5 16Z" fill="#ffc861" stroke="#d9a521" stroke-width="1.5"/>
<circle cx="51" cy="62" r="3.4" fill="${S}"/><circle cx="69" cy="62" r="3.4" fill="${S}"/>
<circle cx="52" cy="61" r="1.1" fill="#fff"/><circle cx="70" cy="61" r="1.1" fill="#fff"/>
<path d="M53 72 Q60 78 67 72" stroke="#c0504d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<circle cx="44" cy="70" r="4.5" fill="#ff9fb2" opacity=".55"/><circle cx="76" cy="70" r="4.5" fill="#ff9fb2" opacity=".55"/>
</g>`;

  /* Erwachsene, viewBox 0 0 120 230 */
  const person = (sweater, hair, bun) => `
<g>
<ellipse cx="60" cy="226" rx="34" ry="4" fill="#00000022"/>
<rect x="38" y="150" width="18" height="72" rx="8" fill="#34405a"/><rect x="64" y="150" width="18" height="72" rx="8" fill="#34405a"/>
<ellipse cx="46" cy="222" rx="13" ry="6" fill="#2a2a2a"/><ellipse cx="74" cy="222" rx="13" ry="6" fill="#2a2a2a"/>
<path d="M30 92 Q60 78 90 92 L94 160 H26Z" fill="${sweater}"/>
<path d="M34 98 L14 140" stroke="${sweater}" stroke-width="16" stroke-linecap="round"/><path d="M86 98 L106 140" stroke="${sweater}" stroke-width="16" stroke-linecap="round"/>
<circle cx="13" cy="146" r="8" fill="#f6d2b5"/><circle cx="107" cy="146" r="8" fill="#f6d2b5"/>
<path d="M36 120 H84 M36 132 H84" stroke="#ffffff" stroke-width="3" stroke-dasharray="5 4" opacity=".7"/>
<rect x="53" y="70" width="14" height="14" fill="#f6d2b5"/>
<circle cx="60" cy="50" r="26" fill="#f6d2b5" stroke="#d9a98a" stroke-width="2"/>
${bun
  ? `<path d="M34 50 Q34 20 60 20 Q86 20 86 50 Q80 34 60 32 Q42 32 34 50Z" fill="${hair}"/><circle cx="60" cy="16" r="11" fill="${hair}"/>`
  : `<path d="M34 46 Q36 20 60 20 Q84 20 86 46 Q76 32 60 32 Q44 32 34 46Z" fill="${hair}"/>`}
<circle cx="51" cy="52" r="3.2" fill="${S}"/><circle cx="69" cy="52" r="3.2" fill="${S}"/>
<path d="M52 63 Q60 69 68 63" stroke="#a0463c" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<circle cx="44" cy="60" r="4" fill="#ff9fb2" opacity=".45"/><circle cx="76" cy="60" r="4" fill="#ff9fb2" opacity=".45"/>
</g>`;
  const baerbel = () => person('#c8324a', '#7a4a2a', true);
  const michl = () => person('#2f6f8f', '#3a3a3a', false);

  /* Grüner Handabdruck, Mitte bei 0,0, ca. 60 hoch */
  const hand = (x, y, s = 1, rot = 0, op = .85) => `
<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" fill="#56a82e" opacity="${op}">
<path d="M-14 4 C-18 18 -8 28 4 28 C16 28 20 16 18 4 C16 -6 -10 -8 -14 4Z"/>
<rect x="-15" y="-26" width="7" height="24" rx="3.5" transform="rotate(-8 -11 -4)"/>
<rect x="-6" y="-32" width="7" height="28" rx="3.5"/>
<rect x="3" y="-30" width="7" height="27" rx="3.5" transform="rotate(5 6 -4)"/>
<rect x="11" y="-22" width="6.5" height="21" rx="3.2" transform="rotate(14 14 -2)"/>
<rect x="-26" y="-2" width="16" height="7" rx="3.5" transform="rotate(-38 -14 2)"/>
<circle cx="-3" cy="10" r="2.5" fill="#3f8a1c"/><circle cx="8" cy="16" r="2" fill="#3f8a1c"/><circle cx="-10" cy="17" r="1.6" fill="#3f8a1c"/>
</g>`;

  const tree = () => `
<g>
<rect x="44" y="150" width="14" height="22" fill="#7a4a24"/>
<path d="M51 10 L95 80 H74 L104 130 H82 L112 160 H-10 L20 130 H-2 L28 80 H7Z" fill="#2f8a4e" stroke="#1f6b3a" stroke-width="3"/>
<path d="M51 0 L55 10 L66 10 L57 16 L60 27 L51 20 L42 27 L45 16 L36 10 L47 10Z" fill="#ffc861"/>
<g><circle cx="40" cy="70" r="6" fill="#d7263d"/><circle cx="66" cy="96" r="6" fill="#ffc861"/><circle cx="30" cy="120" r="6" fill="#36c3ff"/><circle cx="76" cy="140" r="6" fill="#d7263d"/><circle cx="50" cy="132" r="6" fill="#ffc861"/></g>
</g>`;

  const sack = () => `
<g>
<path d="M20 30 Q0 80 10 108 Q50 124 90 108 Q100 80 80 30Z" fill="#a8672f" stroke="#6e3e15" stroke-width="3"/>
<path d="M22 30 Q50 18 78 30 Q50 40 22 30Z" fill="#8a5222"/>
<path d="M32 30 Q50 40 68 30" stroke="#ffc861" stroke-width="5" fill="none"/>
<path d="M50 34 l-12 14 M50 34 l12 14" stroke="#ffc861" stroke-width="4"/>
<path d="M30 70 l8 -6 M60 88 l10 -4" stroke="#6e3e15" stroke-width="2"/>
</g>`;

  const gift = (c = '#d7263d') => `
<g>
<rect x="0" y="16" width="60" height="44" rx="4" fill="${c}"/>
<rect x="-4" y="8" width="68" height="14" rx="3" fill="${c}" stroke="#00000022"/>
<rect x="26" y="8" width="8" height="52" fill="#ffc861"/>
<path d="M30 8 C14 -8 6 6 30 8 C54 6 46 -8 30 8Z" fill="none" stroke="#ffc861" stroke-width="5"/>
</g>`;

  return { bear, christkind, baerbel, michl, hand, tree, sack, gift };
})();
