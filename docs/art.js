// All machines are inline vector drawings so they stay sharp in the enlarged view.
function machine(kind, id) {
  const palette = {
    client: ["#bacff6", "#7297dd", "#3d60ab", "#213f83"],
    api: ["#88beff", "#3e87ff", "#1656df", "#0b309e"],
    cache: ["#ff9183", "#fa5044", "#d62b29", "#9f1d28"],
    db: ["#68deda", "#15b9bc", "#098395", "#085373"],
    pool: ["#b8a4ff", "#9367ed", "#7141cb", "#482490"],
    queue: ["#ffc274", "#ffa32b", "#e57a12", "#a84311"],
    doc: ["#70e3b2", "#30bf86", "#178c65", "#0e604d"],
  };
  const [a, b, c, d] = palette[kind] || palette.api;
  const ref = (n) => "url(#" + id + n + ")";
  const grad = (n, x, y, z = y) =>
    `<linearGradient id="${id + n}" x2="1" y2="${n === "body" ? 0 : 1}"><stop stop-color="${x}"/><stop offset=".6" stop-color="${y}"/><stop offset="1" stop-color="${z}"/></linearGradient>`;
  const tile = (y, h) => `<g transform="translate(0,${y})">
  <path d="M16 30v${h}q0 4 6 7l48 22q10 5 20 0l48-22q6-3 6-7V30Z" fill="${ref("body")}"/>
  <path d="M80 59v${h + 3}q4 0 10-3l48-22q6-3 6-7V30Z" fill="${d}" opacity=".48"/>
  <path d="M22 25 71 3Q80-1 89 3l49 22q12 5 0 11L89 58Q80 62 71 58L22 36Q10 30 22 25" fill="${ref("top")}" stroke="${a}" stroke-width="1.2"/>
  </g>`;
  let art = "";
  if (kind === "client")
    art = `
  <path d="M9 88v6q0 3 5 6l79 36q6 3 12 0l42-21q4-2 4-6v-4Z" fill="${ref("body")}"/>
  <path d="m10 87 46-22 95 40-47 25q-5 3-11 0L10 92Z" fill="#d6e5ff" stroke="#89a9e6"/>
  <path d="M46 78V13q0-6 8-7l90 39q7 3 7 10v51l-7 4Z" fill="#819fde"/>
  <g transform="matrix(1 .435 0 1 44 8)">
  <rect width="102" height="62" rx="5" fill="#152c59"/><rect x="5" y="5" width="92" height="51" rx="2" fill="#234684"/>
  <path d="M5 5h92L66 56H5Z" fill="#335897"/>
  <path d="M22 20l-7 6 7 6M36 20l7 6-7 6M32 16l-6 20" fill="none" stroke="#b4f5ff" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M52 20h29M52 27h16M52 34h23" stroke="#81b5ff" stroke-width="3" stroke-linecap="round"/>
  </g><g transform="matrix(1 .44 -1 .52 47 73)">
  <rect width="89" height="19" rx="2" fill="#425d91"/>
  <path d="M2 5h85M2 10h85M2 15h85" stroke="#9fbae4" stroke-width="1.3"/>
  ${Array.from({ length: 11 }, (_, i) => '<path d="M' + (i * 7.4 + 7) + ' 1v17" stroke="#9fbae4"/>').join("")}
  <rect x="32" y="22" width="27" height="9" rx="1.5" fill="#aec6ec"/></g>`;
  else if (kind === "db" || kind === "doc") {
    for (const y of [83, 55, 27])
      art += `<g transform="translate(0 ${y})"><path d="M27 0v26a53 21 0 0 0 106 0V0" fill="${ref("body")}"/><ellipse cx="80" rx="53" ry="21" fill="${y === 27 ? ref("top") : d}" stroke="${a}" stroke-width="1.5"/><circle cx="47" cy="28" r="2.8" fill="#bcfff1"/><path d="M58 31l8 1" stroke="#cafffa" stroke-width="3" stroke-linecap="round"/></g>`;
    art +=
      '<ellipse cx="80" cy="27" rx="42" ry="15" fill="none" stroke="#fff" opacity=".4" stroke-width="2"/>';
  } else if (kind === "cache") {
    art =
      [61, 38, 15].map((y) => tile(y, 12)).join("") +
      `
    <g transform="translate(80,45) scale(1,.48) rotate(45)" fill="white">
    <path d="M-31-18h22l-18 17Z"/><circle cx="-14" cy="14" r="10"/>
    <path d="m11-34 4 8 10-3-6 9 9 6-11 1-2 10-5-9-10 3 6-10-7-6 11 1Z"/>
    <rect x="5" y="7" width="22" height="17" rx="1" fill="#802134"/><path d="M5 7h22L17 16Z" fill="#c32d25"/></g>`;
  } else {
    for (const y of [69, 40, 11])
      art +=
        tile(y, 18) +
        `<g transform="translate(0,${y})">
    <path d="M26 47l24 11" stroke="${d}" stroke-width="5" stroke-linecap="round"/>
    <path d="M26 46l22 10" stroke="#cdeaff" stroke-width="2" stroke-linecap="round"/>
    <circle cx="65" cy="64" r="2.8" fill="#82ffe8"/>
    ${[0, 1, 2, 3, 4, 5, 6].map((n) => '<path d="M' + (103 + n * 5) + " " + (56 - n * 2.3) + 'v7" stroke="' + d + '" stroke-width="2.5" stroke-linecap="round"/>').join("")}</g>`;
    art += `<g transform="translate(80 41) scale(1 .5) rotate(45)" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M-13-10-24 0l11 10M13-10 24 0 13 10M6-16-6 16"/></g>`;
  }
  return `<svg aria-hidden="true" class="machine" viewBox="0 0 160 144"><defs>${grad("body", b, c, d) + grad("top", a, b)}</defs>${art}</svg>`;
}
