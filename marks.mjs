export const wordmark = `<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="none" stroke="currentColor"/><path fill="currentColor" d="M24 8l2 6 6 .1-5 3.7 2 6-5-3.7-5 3.7 2-6-5-3.7h6z"/><path stroke="currentColor" stroke-width="2" fill="none" d="M9 28q5-4 10 0t10 0 10 0M13 34q4-3 8 0t8 0 7 0"/></svg>`;
export const magnifier = `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></g></svg>`;
// An engraved, open volume. Mirror the fore edge and ruled leaves around
// the binding. All decoration stays outside the accessible reading order.
const repeat = (n, draw) =>
  Array.from({ length: n }, (_, i) => draw(i)).join("");
const leaf = `<path d="M0 158Q-28 144 -91 151L-155 160L-126 51L-58 37Q-18 30 0 52Z" fill="#e9e5d8"/>
${repeat(6, (i) => `<path d="M0 ${156 - i * 2}Q-19 ${140 - i * 3} -70 ${147 - i * 3}L${-152 + i} ${157 - i * 3}L${-124 + i} 50"/>`)}
<path d="M0 151C-34 118 -84 139 -145 141L-115 42C-64 42 -29 16 0 52Z" fill="#fbfaf6" stroke-width="1.65"/>
<path d="M0 147Q-17 122 -81 133M-6 134Q-5 87 -7 54" stroke-width=".8"/>
<path d="M-77 56Q-57 51 -35 50" stroke-width="2.2"/>
<path d="M-66 61L-49 58" stroke="#976329" stroke-width="2"/>
${repeat(12, (i) => `<path d="M${-106 - i * 1.42} ${72 + i * 5.15}C-91 ${72 + i * 5.1} -49 ${58 + i * 5.22} -17 ${69 + i * 5.24}" stroke-dasharray="${i % 5 === 4 ? 51 : 94} 120"/>`)}
${repeat(7, (i) => `<path d="M${-138 + i * 1.45} ${136 - i * 4.5}L${-114 + i * 1.05} ${54 + i * 5}" stroke-width=".5"/>`)}`;
export const illustration = `<svg class="illustration" aria-hidden="true" viewBox="0 0 380 200">
 <g transform="translate(190 5)" fill="none" stroke="#255064" stroke-linejoin="round" stroke-linecap="round">
 <g stroke="#bb8b4f" stroke-width=".78">
 ${repeat(34, (i) => {
   const y = 2 + i * 4;
   const x = Math.round(Math.sqrt(87 ** 2 - (y - 86) ** 2) * 10) / 10;
   return `<path d="M-${x} ${y}H${x}"/>`;
 })}</g>
 <g stroke="#46737b" stroke-width=".7">
 ${repeat(11, (i) => `<path d="M-${181 - i * 5} ${156 + i * 2}H${181 - i * 5}" stroke-dasharray="39 2 60 4 103 3 72 3 10 4"/>`)}</g>
 <path d="M0 64L130 52L162 161L161 168Q10 148 10 171Q0 176 -10 171Q-10 148 -161 168L-162 161L-130 52Z" fill="#173e53" stroke-width="2"/>
 ${leaf}<g transform="scale(-1 1)">${leaf}</g>
 <path d="M0 54L0 160" stroke-width="2"/>
 <path d="M29 39Q48 34 66 37C78 82 81 127 102 182L80 175L68 188Q57 100 45 38" stroke="#926329" fill="#c29454"/>
 <path d="M49 40Q61 105 71 179M63 40Q73 103 96 178" stroke="#f1dab4"/>
 </g></svg>`;
