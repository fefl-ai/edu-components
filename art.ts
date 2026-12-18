const seq = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
export function cover() {
  return `<svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="ink"><stop stop-color="#29acae"/><stop offset=".5" stop-color="#5142db"/><stop offset="1" stop-color="#9457fa"/></linearGradient></defs>
${seq(42, (i) => {
  const points = seq(151, (j) => {
    const x = j * 4,
      t = i / 41,
      y =
        122 +
        55 * t +
        (30 + 54 * Math.sin(x / 200)) * Math.sin(x / 71 - 2.5 * t) +
        18 * Math.cos(x / 45 + 3 * t);
    return `${x},${y.toFixed(1)} `;
  });
  return `<polyline points="${points}" fill="none" stroke="url(#ink)" stroke-width="1.2" opacity="${0.25 + i / 90}"/>`;
})}
${[
  [170, 60],
  [255, 190],
  [409, 48],
  [485, 183],
  [551, 60],
]
  .map(
    ([x, y]) =>
      `<circle cx="${x}" cy="${y}" r="5" fill="white" stroke="#6359e6" stroke-width="2"/><path d="M${x} ${y + 7}v51" stroke="#6559cf" stroke-dasharray="3 4"/>`,
  )
  .join("")}</svg>`;
}
export function art(id: string) {
  const dot = (x: number, y: number, r = 5) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="white" stroke-width="2"/>`;
  const rect = (x: number, y: number, w: number, h: number, t: string) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="white" stroke="currentColor" stroke-width="1.6"/><text x="${x + w / 2}" y="${y + h / 2 + 5}" fill="currentColor" font-family="Consolas,monospace" font-size="15" text-anchor="middle">${t}</text>`;
  const line = (d: string) =>
    `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>`;
  let drawing = "";
  if (id === "signal" || id === "waveform") {
    const y = (x: number) =>
      77 - 37 * Math.sin(x / 19) * (id === "signal" ? 1 : Math.cos(x / 45));
    drawing =
      line("M20 77H260").replace("stroke=", 'opacity=".22" stroke=') +
      line("M" + seq(241, (i) => `${i + 20},${y(i).toFixed(1)} `));
    if (id === "signal")
      drawing +=
        line(
          "M20 77" + seq(16, (i) => `V${Math.round(y(i * 15) / 10) * 10}h15`),
        ).replace("currentColor", "#f49742") +
        seq(16, (i) => dot(20 + i * 15, y(i * 15), 4));
    else
      drawing +=
        line("M164 21V129").replace(
          "stroke=",
          'stroke-dasharray="4 4" stroke=',
        ) +
        dot(164, y(144), 8) +
        rect(174, 22, 49, 24, "t₁");
  }
  if (id === "expression")
    drawing =
      line("M140 34V46H78V62M140 46H188V62M188 76V92H149V108M188 92H227V108") +
      rect(119, 10, 42, 26, "+") +
      rect(55, 57, 46, 28, "a") +
      rect(165, 57, 46, 28, "×") +
      rect(126, 105, 46, 28, "b") +
      rect(204, 105, 46, 28, "4");
  if (id === "branch")
    drawing =
      line("M140 13V30M98 56H76V101M182 56H204V101") +
      `<path d="M140 26L188 56L140 86L92 56Z" fill="currentColor"/><text x="140" y="61" text-anchor="middle" fill="white" font-family="monospace">x &gt; 60</text>` +
      rect(43, 98, 66, 28, "True") +
      rect(171, 98, 66, 28, "False");
  if (id === "loop")
    drawing =
      seq(
        24,
        (i) =>
          `<rect x="${65 + (i % 6) * 26}" y="${26 + Math.floor(i / 6) * 25}" width="20" height="19" rx="4" fill="currentColor" opacity="${i < 14 ? 0.85 : 0.16}"/>`,
      ) + line("M228 34h12v45h-11m6-6-6 6 6 6");
  if (id === "parameter")
    drawing = seq(3, (i) => {
      const y = 42 + i * 34,
        x = [184, 105, 152][i];
      return (
        line(`M58 ${y}H222`).replace("stroke=", 'opacity=".25" stroke=') +
        line(`M58 ${y}H${x}`) +
        dot(x, y, 9)
      );
    });
  if (id === "playback")
    drawing =
      `<circle cx="140" cy="60" r="30" fill="currentColor"/><path d="M133 47l20 13-20 13Z" fill="white"/><path d="M85 49v22l-18-11ZM195 49v22l18-11Z" fill="currentColor"/>` +
      line("M45 113H235") +
      dot(115, 113, 8);
  if (id === "sorter")
    drawing =
      `<path d="M32 82l146-51 69 32-146 54Z" fill="#516782"/><path d="M32 82v14l69 35v-14Z" fill="#6d89a4"/><path d="M101 117l146-54v14l-146 54Z" fill="#253f62"/>${seq(10, (i) => line(`M${42 + 14 * i} ${79 - 4.9 * i}l59 30`).replace("currentColor", "#a9c3d1"))}<path d="M86 65l26-10 25 12-26 10Z" fill="#ffd483"/><path d="M86 65v25l25 12V77Z" fill="#faac45"/><path d="M111 77v25l26-10V67Z" fill="#df7726"/><path d="M145 46V17l58 28v59" fill="none" stroke="#187f85" stroke-width="12"/><path d="M140 13l64 31" stroke="#53c9bc" stroke-width="8"/>` +
      line("M170 31v18m-10 10V49h20v10");
  return `<svg viewBox="0 0 280 148" aria-hidden="true">${drawing}</svg>`;
}
