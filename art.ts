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
  if (id === "linked-analysis")
    drawing =
      line("M32 120H168M32 28V120") +
      `<rect x="64" y="42" width="70" height="52" rx="4" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-dasharray="4 3"/>` +
      dot(52, 98, 4) +
      dot(78, 76, 5) +
      dot(102, 58, 6) +
      dot(120, 82, 5) +
      dot(154, 40, 4) +
      `<rect x="188" y="40" width="52" height="12" rx="4" fill="currentColor" opacity=".85"/><rect x="188" y="64" width="36" height="12" rx="4" fill="currentColor" opacity=".55"/><rect x="188" y="88" width="22" height="12" rx="4" fill="currentColor" opacity=".3"/>`;
  if (id === "clustering")
    drawing =
      line("M46 44L78 58M46 44L62 82M46 44L95 36M218 88L178 70M218 88L192 110M218 88L235 56").replaceAll("stroke-width=\"2.3\"", 'stroke-width="1.4" stroke-dasharray="3 3"') +
      dot(78, 58, 5) +
      dot(62, 82, 5) +
      dot(95, 36, 5) +
      dot(178, 70, 5) +
      dot(192, 110, 5) +
      dot(235, 56, 5) +
      dot(46, 44, 9) +
      dot(218, 88, 9);
  if (id === "association")
    drawing =
      `<circle cx="116" cy="70" r="38" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2"/><circle cx="164" cy="70" r="38" fill="#0f7b6c" fill-opacity=".18" stroke="#0f7b6c" stroke-width="2"/>` +
      rect(72, 56, 36, 26, "甲") +
      rect(172, 56, 36, 26, "乙") +
      rect(122, 56, 36, 26, "3");
  if (id === "knn")
    drawing =
      `<path d="M20 120L240 28" stroke="currentColor" stroke-width="2" stroke-dasharray="5 4"/>` +
      dot(64, 52, 6) +
      dot(94, 42, 6) +
      dot(132, 68, 7) +
      dot(186, 102, 6) +
      dot(214, 86, 6);
  if (id === "cleaning")
    drawing =
      rect(36, 26, 78, 28, "0042") +
      rect(36, 62, 78, 28, "0007") +
      rect(36, 98, 78, 28, "0007") +
      line("M126 76H166m-8-7 8 7-8 7") +
      rect(176, 40, 74, 28, "S02+05") +
      rect(176, 80, 74, 28, "138****");
  if (id === "stream-sampling")
    drawing =
      line("M26 52H112m-8-7 8 7-8 7M26 84H112m-8-7 8 7-8 7") +
      rect(122, 34, 48, 68, "窗口") +
      `<rect x="184" y="34" width="60" height="16" rx="4" fill="currentColor" opacity=".85"/><rect x="184" y="58" width="38" height="16" rx="4" fill="currentColor" opacity=".5"/><rect x="184" y="82" width="20" height="16" rx="4" fill="currentColor" opacity=".25"/>`;
  if (id === "pathfinding")
    drawing =
      line("M54 70L140 34L226 70") +
      line("M54 70L226 70").replace('stroke-width="2.3"', 'stroke-width="1.5" stroke-dasharray="4 4"') +
      dot(54, 70, 7) +
      dot(140, 34, 7) +
      dot(226, 70, 7) +
      rect(82, 32, 26, 20, "3") +
      rect(172, 32, 26, 20, "4") +
      rect(127, 82, 26, 20, "9");
  if (id === "sequence")
    drawing =
      rect(34, 28, 72, 24, '"12"') +
      rect(34, 62, 72, 24, '"3"') +
      line("M114 40h28M114 74h28M142 40v34M142 57h24") +
      rect(170, 26, 78, 28, '"123"') +
      rect(170, 64, 78, 28, "15");
  if (id === "flowchart")
    drawing =
      line("M140 28v16M98 68H68v34M182 68h30v34") +
      rect(108, 12, 64, 22, "开始") +
      `<path d="M140 44L184 68L140 92L96 68Z" fill="currentColor"/><text x="140" y="72" text-anchor="middle" fill="white" font-size="12">判断</text>` +
      rect(42, 98, 52, 24, "是") +
      rect(186, 98, 52, 24, "否");
  if (id === "encoding")
    drawing =
      rect(34, 42, 62, 34, "E4") +
      rect(109, 42, 62, 34, "B8") +
      rect(184, 42, 62, 34, "AD") +
      line("M65 86v16h150V86");
  if (id === "binary")
    drawing =
      rect(32, 42, 48, 34, "8") +
      rect(88, 42, 48, 34, "4") +
      rect(144, 42, 48, 34, "2") +
      rect(200, 42, 48, 34, "1");
  if (id === "sort-search")
    drawing = `<rect x="44" y="84" width="28" height="36" rx="4" fill="currentColor" opacity=".3"/><rect x="82" y="54" width="28" height="66" rx="4" fill="currentColor" opacity=".6"/><rect x="120" y="34" width="28" height="86" rx="4" fill="currentColor" opacity=".9"/><rect x="158" y="68" width="28" height="52" rx="4" fill="currentColor" opacity=".5"/><rect x="196" y="46" width="28" height="74" rx="4" fill="currentColor" opacity=".75"/>`;
  if (id === "structures")
    drawing =
      line("M140 34L86 72M140 34L194 72M86 72L56 108M86 72L116 108") +
      dot(140, 34, 8) +
      dot(86, 72, 7) +
      dot(194, 72, 7) +
      dot(56, 108, 6) +
      dot(116, 108, 6);
  if (id === "network")
    drawing =
      line("M52 70H228") +
      rect(34, 52, 46, 36, "PC") +
      rect(116, 52, 48, 36, "GW") +
      rect(200, 52, 46, 36, "SRV");
  if (id === "control-loop")
    drawing =
      line("M32 94C76 26 112 110 156 54S208 88 248 56") +
      line("M32 64H248").replace('stroke-width="2.3"', 'stroke-width="1.4" stroke-dasharray="4 4"');
  if (id === "security")
    drawing =
      rect(92, 56, 96, 54, "HASH") +
      `<path d="M114 56V40a26 26 0 0 1 52 0v16" fill="none" stroke="currentColor" stroke-width="4"/>`;
  if (id === "qa-rules")
    drawing =
      rect(36, 34, 88, 28, "IF 规则") +
      line("M124 48h32") +
      rect(156, 34, 88, 28, "证据/拒答") +
      rect(96, 84, 88, 26, "反例边界");
  if (id === "logic-cpu")
    drawing =
      rect(40, 42, 60, 28, "取指") +
      rect(112, 42, 60, 28, "译码") +
      rect(184, 42, 60, 28, "执行") +
      rect(86, 84, 108, 28, "1+1 → S=0 C=1");
  if (id === "recursion")
    drawing =
      line("M68 40L38 74M68 40L98 74M38 74L24 104M38 74L54 104") +
      rect(46, 22, 46, 28, "f(3)") +
      rect(16, 66, 46, 28, "f(2)") +
      rect(76, 66, 46, 28, "f(1)") +
      rect(16, 100, 46, 24, "f(0)") +
      `<path d="M176 104h72V82h-72V60h72V38h-72" fill="none" stroke="currentColor" stroke-width="3" opacity=".45"/>`;
  if (id === "phy-wave")
    drawing =
      line("M24 76H256M24 28V124").replace('stroke-width="2.3"', 'stroke-width="1.2" opacity=".35"') +
      line("M" + seq(113, i => `${24 + i * 2},${(76 - 34 * Math.sin(i / 9)).toFixed(2)} `)) +
      line("M" + seq(113, i => `${24 + i * 2},${(76 + 34 * Math.sin(i / 9)).toFixed(2)} `)).replace("currentColor", "#f59e0b") +
      seq(7, i => dot(36 + i * 34, 76 - 34 * Math.sin((36 + i * 34 - 24) / 18), 4));
  if (id === "sorter")
    drawing =
      `<path d="M32 82l146-51 69 32-146 54Z" fill="#516782"/><path d="M32 82v14l69 35v-14Z" fill="#6d89a4"/><path d="M101 117l146-54v14l-146 54Z" fill="#253f62"/>${seq(10, (i) => line(`M${42 + 14 * i} ${79 - 4.9 * i}l59 30`).replace("currentColor", "#a9c3d1"))}<path d="M86 65l26-10 25 12-26 10Z" fill="#ffd483"/><path d="M86 65v25l25 12V77Z" fill="#faac45"/><path d="M111 77v25l26-10V67Z" fill="#df7726"/><path d="M145 46V17l58 28v59" fill="none" stroke="#187f85" stroke-width="12"/><path d="M140 13l64 31" stroke="#53c9bc" stroke-width="8"/>` +
      line("M170 31v18m-10 10V49h20v10");
  if (id === "math-fraction")
    drawing = [2, 4].map((n, row) => seq(n, i =>
      `<rect x="${32 + i * 216 / n}" y="${28 + row * 46}" width="${216 / n - 3}" height="34" rx="5" fill="currentColor" opacity="${i < n / 2 ? 1 : .17}"/>`
    )).join("") + line("M139 20v95").replace("currentColor", "white");
  if (id === "phy-lever")
    drawing = line("M28 58H252M140 58l-20 44h40Z") +
      seq(11, i => dot(40 + 20 * i, 58, 3)) +
      line("M60 58v16M180 58v16") + rect(42, 74, 36, 26, "1N") + rect(162, 74, 36, 42, "2N");
  if (id === "math-transform")
    drawing =
      seq(5, i => line(`M${40 + i * 45} 20V120`).replace('stroke-width="2.3"', 'stroke-width="1" opacity=".3"')) +
      seq(5, i => line(`M40 ${20 + i * 25}H220`).replace('stroke-width="2.3"', 'stroke-width="1" opacity=".3"')) +
      `<path d="M58 96h54v-24h-27v-24h-27Z" fill="currentColor" opacity=".28"/>` +
      `<path d="M148 42h54v24h-27v24h-27Z" fill="currentColor"/>` +
      line("M58 96L148 42").replace("currentColor", "#f59e0b") +
      dot(130, 78, 4);
  if (id === "phy-buoyancy")
    drawing =
      `<rect x="60" y="52" width="160" height="68" fill="currentColor" opacity=".16"/>` +
      line("M60 52H220") +
      line("M140 16v24") +
      `<rect x="118" y="40" width="44" height="52" rx="4" fill="currentColor"/>` +
      line("M60 120H220") +
      rect(176, 66, 40, 22, "F浮") + rect(176, 92, 40, 22, "G");
  if (id === "sci-heat")
    drawing =
      line("M36 112H244M36 112V24").replace('stroke-width="2.3"', 'stroke-width="1.4" opacity=".4"') +
      line("M36 40H244").replace("currentColor", "#f59e0b").replace('stroke-width="2.3"', 'stroke-width="1.4" stroke-dasharray="6 4"') +
      `<path d="M36 108Q90 44 244 42" fill="none" stroke="currentColor" stroke-width="3"/>` +
      `<path d="M36 108Q120 60 244 46" fill="none" stroke="currentColor" stroke-width="2.4" opacity=".62"/>` +
      `<path d="M36 108Q160 78 244 52" fill="none" stroke="currentColor" stroke-width="2" opacity=".38"/>` +
      dot(244, 42, 4);
  if (id === "math-blocks")
    drawing =
      `<path d="M70 70l40-20 40 20-40 20Z" fill="currentColor" opacity=".9"/>` +
      `<path d="M70 70v30l40 20V90Z" fill="currentColor" opacity=".55"/>` +
      `<path d="M150 70v30l-40 20V90Z" fill="currentColor" opacity=".3"/>` +
      `<path d="M110 50l40-20 40 20-40 20Z" fill="currentColor" opacity=".7"/>` +
      `<path d="M150 50v30l40-20V30Z" fill="currentColor" opacity=".4"/>` +
      rect(180, 92, 48, 26, "正视");
  if (id === "geo-contour")
    drawing =
      `<ellipse cx="120" cy="74" rx="86" ry="44" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".35"/>` +
      `<ellipse cx="120" cy="72" rx="62" ry="30" fill="none" stroke="currentColor" stroke-width="1.8" opacity=".55"/>` +
      `<ellipse cx="120" cy="70" rx="38" ry="18" fill="none" stroke="currentColor" stroke-width="2"/>` +
      `<ellipse cx="120" cy="68" rx="16" ry="7" fill="currentColor" opacity=".8"/>` +
      line("M40 108L210 40").replace("currentColor", "#f59e0b");
  if (id === "geo-graticule")
    drawing =
      `<circle cx="140" cy="72" r="50" fill="none" stroke="currentColor" stroke-width="2"/>` +
      `<ellipse cx="140" cy="72" rx="50" ry="18" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".5"/>` +
      `<ellipse cx="140" cy="72" rx="20" ry="50" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".5"/>` +
      line("M90 72H190").replace('stroke-width="2.3"', 'stroke-width="1.3" opacity=".5"') +
      dot(176, 50, 5).replace("currentColor", "#f59e0b");
  if (id === "geo-seasons")
    drawing =
      `<ellipse cx="140" cy="74" rx="102" ry="42" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4" opacity=".45"/>` +
      dot(140, 74, 16).replace("currentColor", "#f5b84b") +
      `<circle cx="220" cy="50" r="17" fill="currentColor" opacity=".72"/><path d="M220 28v44" stroke="white" stroke-width="2" transform="rotate(-23 220 50)"/>` +
      line("M140 74L220 50").replace("currentColor", "#f5b84b");
  if (id === "phy-forces")
    drawing =
      `<path d="M34 116H246L34 46Z" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2"/>` +
      `<g transform="rotate(20 128 82)"><rect x="102" y="60" width="54" height="36" rx="6" fill="currentColor"/></g>` +
      line("M128 74V24M128 74L180 94M128 74L92 108").replace("currentColor", "#f59e0b") +
      dot(128, 74, 4);
  if (id === "sci-foodweb")
    drawing =
      dot(60, 100, 7) + dot(60, 44, 7) + dot(140, 72, 7) + dot(216, 50, 7) + dot(216, 96, 7) +
      line("M60 100L140 72M60 44L140 72M140 72L216 50M140 72L216 96M60 100L216 96").replace('stroke-width="2.3"', 'stroke-width="1.8" opacity=".7"');
  if (id === "math-sampling")
    drawing =
      line("M32 68H248").replace('stroke-width="2.3"', 'stroke-width="1.5" stroke-dasharray="5 4"') +
      line("M34 106L68 44L104 82L144 64L194 70L246 68") +
      dot(246, 68, 5);
  if (id === "math-simpson")
    drawing =
      rect(34, 30, 64, 32, "A>B") +
      rect(108, 30, 64, 32, "A>B") +
      rect(182, 30, 64, 32, "总B>A") +
      rect(82, 84, 116, 28, "权重反转");
  if (id === "math-function")
    drawing =
      line("M28 110H252M140 20V124").replace('stroke-width="2.3"', 'stroke-width="1.3" opacity=".35"') +
      line("M52 34Q140 134 228 34") +
      line("M156 106L236 38").replace("currentColor", "#f59e0b") +
      dot(196, 72, 5);
  if (id === "tech-structure")
    drawing =
      line("M44 112H236M72 112L140 32L208 112ZM140 32V112") +
      dot(140, 78, 6);
  if (id === "tech-workflow")
    drawing =
      rect(34, 32, 62, 24, "T1 4m") +
      rect(104, 32, 86, 24, "T2 10m") +
      rect(104, 70, 52, 24, "T3 3m") +
      rect(198, 32, 50, 24, "T4 5m");
  if (id === "phy-kinematics")
    drawing =
      line("M32 108Q110 24 188 108") +
      line("M148 36L244 104").replace("currentColor", "#0ea5e9") +
      dot(110, 66, 5);
  if (id === "phy-circuit")
    drawing =
      rect(44, 36, 76, 32, "E, r") +
      rect(152, 36, 84, 32, "R_外") +
      line("M82 68V98H194V68") +
      rect(96, 86, 88, 26, "Pmax: R=r");
  if (id === "phy-optics")
    drawing =
      line("M28 74H252").replace('stroke-width="2.3"', 'stroke-width="1.3" opacity=".35"') +
      `<ellipse cx="140" cy="74" rx="8" ry="44" fill="none" stroke="currentColor" stroke-width="2.2"/>` +
      line("M64 74V44M216 74V104") +
      line("M64 44H140L216 104").replace("currentColor", "#f59e0b");
  return `<svg viewBox="0 0 280 148" aria-hidden="true">${drawing}</svg>`;
}
