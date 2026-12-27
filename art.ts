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
  if (id === "scatter") {
    const points: [number, number, number, number][] = [
      [60, 105, 3.2, 0.32],
      [72, 90, 3.4, 0.32],
      [57, 72, 3.2, 0.32],
      [70, 48, 3.4, 0.32],
      [112, 39, 3.4, 0.32],
      [129, 31, 3.2, 0.32],
      [239, 40, 3.4, 0.32],
      [247, 67, 3.2, 0.32],
      [228, 89, 3.4, 0.32],
      [208, 103, 3.2, 0.32],
      [242, 104, 3.4, 0.32],
      [98, 72, 3.8, 0.96],
      [108, 59, 3.8, 0.96],
      [119, 79, 3.8, 0.96],
      [133, 65, 3.8, 0.96],
      [143, 84, 3.8, 0.96],
      [128, 89, 3.8, 0.96],
      [99, 86, 3.8, 0.96],
      [152, 75, 3.8, 0.96],
      [146, 57, 3.8, 0.96],
    ];
    drawing =
      seq(
        4,
        (i) =>
          line(`M${52 + i * 52} 22V118`).replace(
            'stroke-width="2.3"',
            'stroke-width="1" opacity=".12"',
          ) +
          line(`M42 ${34 + i * 24}H252`).replace(
            'stroke-width="2.3"',
            'stroke-width="1" opacity=".12"',
          ),
      ) +
      line("M42 20V120H254").replace(
        'stroke-width="2.3"',
        'stroke-width="1.5" opacity=".5"',
      ) +
      `<rect x="86" y="45" width="88" height="57" rx="4" fill="#f59e0b" fill-opacity=".08" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="5 4"/>` +
      points
        .map(
          ([x, y, r, opacity]) =>
            `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" fill-opacity="${opacity}" stroke="white" stroke-opacity="${opacity > 0.8 ? 0.9 : 0.25}" stroke-width="1.5"/>`,
        )
        .join("") +
      `<circle cx="133" cy="65" r="10" fill="none" stroke="#f59e0b" stroke-width="1.4"/>` +
      `<circle cx="133" cy="65" r="5.5" fill="#f59e0b" stroke="white" stroke-width="2"/>` +
      line("M42 114h6M42 90h4M42 66h4M42 42h6M70 120v-6M120 120v-4M170 120v-4M220 120v-6").replace(
        'stroke-width="2.3"',
        'stroke-width="1.3" opacity=".55"',
      );
  }
  if (id === "record-table") {
    const rows: [string, string, string, string][] = [
      ["r1", "甲", "10", "20"],
      ["r2", "乙", "30", "40"],
      ["r3", "甲", "52", "28"],
      ["r4", "乙", "68", "74"],
    ];
    drawing =
      `<rect x="24" y="22" width="232" height="104" rx="10" fill="currentColor" fill-opacity=".05" stroke="currentColor" stroke-opacity=".42" stroke-width="1.5"/>` +
      `<path d="M34 22h212a10 10 0 0 1 10 10v18H24V32a10 10 0 0 1 10-10Z" fill="currentColor" opacity=".9"/>` +
      `<path d="M88 50v76M144 50v76M194 50v76" stroke="currentColor" stroke-width="1" opacity=".16"/>` +
      `<rect x="24" y="70" width="232" height="19" fill="#f59e0b" fill-opacity=".14"/><rect x="24" y="70" width="3" height="19" fill="#f59e0b"/>` +
      `<text x="36" y="40" fill="white" fill-opacity=".92" font-family="Consolas,monospace" font-size="11" font-weight="700">ID</text><text x="102" y="40" fill="white" fill-opacity=".92" font-family="Consolas,monospace" font-size="11" font-weight="700">类别</text><text x="159" y="40" fill="white" fill-opacity=".92" font-family="Consolas,monospace" font-size="11" font-weight="700">x</text><text x="209" y="40" fill="white" fill-opacity=".92" font-family="Consolas,monospace" font-size="11" font-weight="700">y</text>` +
      rows
        .map(([rowId, category, x, y], index) => {
          const baseline = 64 + index * 19;
          const active = index === 1;
          const ink = active ? "#ffffff" : "rgba(255,255,255,.62)";
          return `<circle cx="36" cy="${baseline - 4}" r="${active ? 3.4 : 2}" fill="${active ? "#f59e0b" : "currentColor"}" opacity="${active ? 1 : 0.45}"/><text x="45" y="${baseline}" fill="${ink}" font-family="Consolas,monospace" font-size="11.5">${rowId}</text><text x="108" y="${baseline}" fill="${ink}" font-family="Consolas,monospace" font-size="11.5">${category}</text><text x="171" y="${baseline}" fill="${ink}" font-family="Consolas,monospace" font-size="11.5">${x}</text><text x="220" y="${baseline}" fill="${ink}" font-family="Consolas,monospace" font-size="11.5">${y}</text>`;
        })
        .join("") +
      `<path d="M242 75l5 4-5 4" fill="none" stroke="#f59e0b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  if (id === "math-section") {
    // The six highlighted points are midpoints of the cube edges.
    drawing = `<defs><linearGradient id="cut" x2=".8" y2="1"><stop stop-color="#a7fcdf"/><stop offset="1" stop-color="#08ac98"/></linearGradient></defs>
      <path d="M140 12 218 42 218 108 140 136 62 106 62 40Z" fill="currentColor" opacity=".1"/>
      <g fill="none" stroke="currentColor" stroke-linejoin="round">
        <path d="M62 106 140 78 218 108M140 78V12" stroke-dasharray="4 3" opacity=".7"/>
        <path d="M140 12 218 42V108L140 136 62 106V40Z" stroke-width="1.8"/>
      </g>
      <path d="M101 26 179 27 218 75 179 122 101 121 62 73Z" fill="url(#cut)" fill-opacity=".7" stroke="#adffe6" stroke-width="2"/>
      <path d="M62 40 140 70 218 42M140 70V136" stroke="#e0deff" stroke-width="2.2" fill="none"/>
      <path d="M101 26 179 122M179 27 101 121M62 73 218 75" stroke="#edf9ff" stroke-dasharray="3 4" opacity=".45"/>
      ${[[101,26],[179,27],[218,75],[179,122],[101,121],[62,73]].map(([x,y])=>dot(x,y,3.6)).join("")}`;
  }
  if (id === "tech-crank") {
    drawing = `<defs><linearGradient id="steel" x2=".1" y2="1"><stop stop-color="#c4e8ec"/><stop offset=".5" stop-color="#658597"/><stop offset="1" stop-color="#315168"/></linearGradient></defs>
      <rect x="117" y="66" width="145" height="40" rx="5" fill="#1b373a" stroke="#75b9bc"/>
      <path d="M123 70H256M123 102H256" stroke="url(#steel)" stroke-width="5"/>
      <rect x="171" y="72" width="47" height="28" rx="4" fill="currentColor"/>
      <circle cx="74" cy="86" r="48" fill="#173945" stroke="#7eaaa9" stroke-width="7"/>
      ${seq(6, i => `<circle cx="74" cy="55" r="10" fill="#0b171d" stroke="#366272" transform="rotate(${i*60} 74 86)"/>`)}
      <path d="M74 86V46" stroke="#efa43c" stroke-width="19" stroke-linecap="round"/>
      <path d="M74 46 194 86" stroke="#274956" stroke-width="21" stroke-linecap="round"/>
      <path d="M74 46 194 86" stroke="url(#steel)" stroke-width="16" stroke-linecap="round"/>
      <path d="M92 52 176 80" stroke="#d9f8ff" stroke-width="2"/>
      ${dot(74,86,5)}${dot(74,46,5)}${dot(194,86,5)}
      ${line("M165 118H230m-7-5 7 5-7 5M172 113l-7 5 7 5")}`;
  }
  if (id === "phy-field") {
    drawing = `<defs><linearGradient id="copper"><stop stop-color="#9e482b"/><stop offset=".4" stop-color="#ffcf8a"/><stop offset=".9" stop-color="#ac512c"/></linearGradient></defs>
      <g fill="none" stroke="#62e6d3" stroke-width="1.8">
        ${[39,72,108].map(r => `<ellipse cx="140" cy="78" rx="${r}" ry="${r*.4}" opacity=".68"/><path transform="translate(${140+r*.5} ${78+r*.3464}) rotate(-13)" d="M-5 5 6 0-5-5Z" fill="#62e6d3"/>`).join("")}
      </g>
      <rect x="133" y="10" width="14" height="128" rx="5" fill="url(#copper)"/>
      <path d="M140 78H212" stroke="#ffd895" stroke-dasharray="4 3"/>
      <path d="M162 51V15m-6 8 6-8 6 8" stroke="currentColor" stroke-width="3" fill="none"/>
      <circle cx="212" cy="78" r="19" fill="#092934" stroke="#b1d1dc" stroke-width="2"/>
      <path d="M212 61 217 78H207Z" fill="#fc7759"/><path d="M212 95 217 78H207Z" fill="#cbedf9"/>`;
  }
  if (id === "math-cone")
    drawing = `
      <defs><linearGradient id="cone-ink"><stop stop-color="#086b72"/><stop offset=".65" stop-color="currentColor"/><stop offset="1" stop-color="#20878c"/></linearGradient></defs>
      <path d="M76 20 33 108a43 13 0 0 0 86 0Z" fill="url(#cone-ink)" stroke="currentColor" stroke-width="1.6"/>
      <ellipse cx="76" cy="108" rx="43" ry="13" fill="none" stroke="#d8fffb" stroke-dasharray="4 3"/>
      <path d="M76 20 93 120M76 108H33" stroke="#ffb548" stroke-width="2.5"/>
      <path d="M76 20V108" stroke="#053642" stroke-dasharray="4 3"/>
      ${line("M120 73h22m-7-6 7 6-7 6")}
      <path d="M201 47 151 31A52.5 52.5 0 1 0 251 31Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.8"/>
      <path d="M151 31 201 47 251 31" stroke="#ffb548" fill="none" stroke-width="2.5"/>
      <path d="M201 47V99" stroke="currentColor" stroke-dasharray="3 3"/>
      <text x="207" y="79" fill="white" font-style="italic">ℓ</text>
      <text x="201" y="119" fill="#ffc167" text-anchor="middle" font-size="14">2πr</text>`;
  if (id === "tech-gears") {
    const gear = (x:number,teeth:number,ink:string,phase:number) => {
      const r=teeth*1.25;
      return `<g transform="translate(${x} 76) rotate(${phase})" stroke="${ink}" fill="${ink}">
        ${seq(teeth,i=>`<path transform="rotate(${i*360/teeth})" d="M-2.4 ${2-r}l.9 -4h3l.9 4Z" stroke-width=".6"/>`)}
        <circle r="${r-3}" fill-opacity=".14" stroke-width="3"/>
        ${seq(6,i=>`<path transform="rotate(${i*60})" d="M0 -6V${4-r}" stroke-width="3"/>`)}
        <circle r="7" fill="#11223b" stroke-width="3"/><circle cy="${7-r}" r="2.5" fill="white" stroke="none"/>
      </g>`;
    };
    drawing = gear(72,24,"#57e3ca",0)+gear(122,16,"#b2c4d9",11.25)+gear(182,32,"#ffba58",0)+
      line("M44 46q26-25 57-2m-10 0h10l-1-10 M216 111q-34 28-68 0m10 1-10-1 1 10");
  }
  if (id === "phy-pendulum")
    drawing = `
      <defs><radialGradient id="pendulum-ball" cx=".32" cy=".24" r=".8"><stop stop-color="#fff7d4"/><stop offset=".47" stop-color="#ffb235"/><stop offset="1" stop-color="#9e4c13"/></radialGradient></defs>
      ${line("M86 21h108M140 21l51 88")}
      <path d="M89 109 140 21v102M89 109a102 102 0 0 0 102 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 4"/>
      ${seq(5,i=>`<circle cx="${140+102*Math.sin((i-2)*Math.PI/12)}" cy="${21+102*Math.cos((i-2)*Math.PI/12)}" r="10" fill="currentColor" opacity="${.1+i*.09}"/>`)}
      <path d="M140 58a37 37 0 0 0 18-5" stroke="#ffbd54" stroke-width="2" fill="none"/>
      <circle cx="191" cy="109" r="12" fill="url(#pendulum-ball)"/>${dot(140,21,4)}`;
  if (id === "math-cylinder")
    drawing =
      `<ellipse cx="84" cy="38" rx="32" ry="11" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="1.8"/>` +
      `<path d="M52 38v61c0 7 14 12 32 12s32-5 32-12V38" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-width="1.8"/>` +
      `<path d="M114 43c3 19 3 39 0 57" fill="none" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>` +
      line("M126 76h22m-7-6 7 6-7 6").replace("currentColor", "#f59e0b") +
      `<circle cx="196" cy="31" r="15" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.7"/><rect x="162" y="47" width="68" height="51" rx="2" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="1.7"/><circle cx="196" cy="113" r="15" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.7"/>` +
      `<path d="M162 47h68M162 98h68" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4" opacity=".45"/>` +
      `<text x="196" y="77" fill="white" fill-opacity=".68" font-family="Consolas,monospace" font-size="12" text-anchor="middle">2πr</text>`;
  if (id === "sci-circuit")
    drawing =
      `<path d="M54 40h172v66H54V80M54 52V40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M54 60v10M54 78v11" stroke="currentColor" stroke-width="2.5"/>` +
      line("M42 65H66").replace("currentColor", "#f59e0b") +
      line("M47 78H61").replace("currentColor", "#f59e0b").replace('stroke-width="2.3"', 'stroke-width="4.2"') +
      line("M82 40h32").replace("currentColor", "#f59e0b") +
      `<circle cx="82" cy="40" r="3.5" fill="#f59e0b"/><circle cx="114" cy="40" r="3.5" fill="#f59e0b"/>` +
      `<path d="M150 40v19M150 87v19M202 40v19M202 87v19" stroke="currentColor" stroke-width="2.5"/>` +
      `<circle cx="150" cy="73" r="20" fill="#f59e0b" fill-opacity=".07"/><circle cx="202" cy="73" r="20" fill="#f59e0b" fill-opacity=".07"/><circle cx="150" cy="73" r="14" fill="#f59e0b" fill-opacity=".16" stroke="#fbbf24" stroke-width="2.2"/><circle cx="202" cy="73" r="14" fill="#f59e0b" fill-opacity=".16" stroke="#fbbf24" stroke-width="2.2"/>` +
      `<path d="M143 73q3.5-9 7 0t7 0M195 73q3.5-9 7 0t7 0" fill="none" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/>` +
      seq(
        3,
        (i) =>
          `<circle cx="${122 + i * 32}" cy="106" r="3.2" fill="#fbbf24" stroke="#0d1418" stroke-width="1.2"/>`,
      );
  if (id === "sci-moon")
    drawing =
      `<ellipse cx="126" cy="75" rx="98" ry="43" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 5" opacity=".55"/>` +
      `<circle cx="64" cy="80" r="19" fill="#164e63" stroke="#67e8f9" stroke-width="1.7"/>` +
      `<path d="M52 71q8-8 17-3l5 7-7 5-2 10-9-5Zm16 15 8-2 4 6-9 4Z" fill="#4ade80" fill-opacity=".82"/>` +
      `<circle cx="190" cy="70" r="36" fill="#132231" stroke="#dbeafe" stroke-opacity=".38" stroke-width="1.7"/>` +
      `<path d="M190 34a36 36 0 0 1 0 72Z" fill="#e2edf5"/>` +
      `<circle cx="205" cy="58" r="6" fill="#cbd5e1" opacity=".82"/><circle cx="215" cy="78" r="4" fill="#cbd5e1" opacity=".78"/><circle cx="198" cy="91" r="3" fill="#cbd5e1" opacity=".7"/>` +
      `<path d="M92 110c28 13 66 12 96-3m-8-2 9 1-4 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity=".78"/>` +
      `<circle cx="255" cy="31" r="7" fill="#fbbf24"/><path d="M255 18v5M255 39v5M242 31h5M263 31h5M246 22l4 4M260 36l4 4M264 22l-4 4M250 36l-4 4" stroke="#fbbf24" stroke-width="1.5" stroke-linecap="round" opacity=".85"/>` +
      `<circle cx="28" cy="28" r="1.7" fill="white" opacity=".55"/><circle cx="112" cy="22" r="1.4" fill="white" opacity=".45"/><circle cx="151" cy="35" r="1.6" fill="white" opacity=".5"/><path d="M36 50v8m-4-4h8" stroke="white" stroke-width="1.2" opacity=".42"/>`;
  if (id === "sci-shadow")
    drawing =
      `<circle cx="46" cy="35" r="14" fill="#fbbf24"/><path d="M46 11v7M46 52v7M22 35h7M63 35h7M29 18l5 5M58 47l5 5M63 18l-5 5M34 47l-5 5" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round" opacity=".82"/>` +
      line("M22 120H258").replace('stroke-width="2.3"', 'stroke-width="1.6" opacity=".45"') +
      `<path d="M108 120L228 120L214 127L108 124Z" fill="#f59e0b" fill-opacity=".25" stroke="#f59e0b" stroke-opacity=".7" stroke-width="1.3"/>` +
      `<path d="M108 52V120" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="108" cy="52" r="5" fill="currentColor" stroke="white" stroke-width="1.7"/>` +
      `<path d="M56 42L108 54" stroke="#fbbf24" stroke-width="1.8" opacity=".85"/><path d="M108 54L223 119" stroke="#fbbf24" stroke-width="1.8" stroke-dasharray="6 4" opacity=".85"/>` +
      `<path d="M128 54a20 20 0 0 1-4 12" fill="none" stroke="white" stroke-width="1.4" opacity=".65"/>` +
      `<text x="89" y="90" fill="white" fill-opacity=".6" font-family="Consolas,monospace" font-size="11">h</text><text x="167" y="114" fill="white" fill-opacity=".72" font-family="Consolas,monospace" font-size="11" font-style="italic">L</text>`;
  if (id === "tech-system")
    drawing =
      line("M64 62h20m-5-4 5 4-5 4M124 62h20m-5-4 5 4-5 4M184 62h28m-5-4 5 4-5 4").replace(
        'stroke-width="2.3"',
        'stroke-width="1.8" opacity=".72"',
      ) +
      `<circle cx="44" cy="62" r="21" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="1.7"/><path d="M44 46c-6 8-10 13-10 19a10 10 0 0 0 20 0c0-6-4-11-10-19Z" fill="currentColor" fill-opacity=".8"/>` +
      `<circle cx="104" cy="62" r="21" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="1.7"/><path d="M92 54l24 16v-16L92 70Z" fill="currentColor" fill-opacity=".72" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>` +
      `<circle cx="164" cy="62" r="21" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="1.7"/><circle cx="164" cy="62" r="5" fill="currentColor"/><path d="M164 49v8M164 67v8M151 62h8M169 62h8M155 53l6 6M167 65l6 6M173 53l-6 6M161 65l-6 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>` +
      `<circle cx="232" cy="62" r="18" fill="#f59e0b" fill-opacity=".12" stroke="#f59e0b" stroke-width="1.7"/><path d="M224 70v-8M232 70V52M240 70V60" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M164 83v15" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 3" opacity=".55"/><circle cx="164" cy="109" r="10" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 2" opacity=".65"/><path d="M164 104v10M159 109h10" stroke="currentColor" stroke-width="1.4" opacity=".7"/>` +
      `<rect x="38" y="130" width="204" height="7" rx="3.5" fill="white" fill-opacity=".08"/><rect x="38" y="130" width="158" height="7" rx="3.5" fill="currentColor"/><rect x="196" y="130" width="24" height="7" rx="3.5" fill="#f59e0b"/>`;
  if (id === "tech-control")
    drawing =
      line("M20 68h22m-6-4 6 4-6 4M64 68h15m-5-4 5 4-5 4M142 68h23m-6-4 6 4-6 4M236 68h29m-6-4 6 4-6 4").replace(
        'stroke-width="2.3"',
        'stroke-width="1.8" opacity=".78"',
      ) +
      `<circle cx="54" cy="68" r="12" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.8"/><path d="M54 60v16M46 68h16" stroke="currentColor" stroke-width="1.6"/>` +
      `<rect x="80" y="44" width="62" height="48" rx="8" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="1.7"/><rect x="166" y="44" width="70" height="48" rx="8" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="1.7"/>` +
      `<text x="111" y="72" fill="white" fill-opacity=".76" font-family="sans-serif" font-size="12" text-anchor="middle">控制器</text><text x="201" y="72" fill="white" fill-opacity=".76" font-family="sans-serif" font-size="11.5" text-anchor="middle">被控对象</text>` +
      `<path d="M246 92v31H54v-13m-4 6 4-6 4 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="5 4" stroke-linejoin="round" stroke-linecap="round" opacity=".78"/>` +
      `<path d="M202 14v25m-4-6 4 6 4-6" fill="none" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><text x="212" y="27" fill="#fbbf24" font-family="Consolas,monospace" font-size="11">d</text>` +
      `<text x="27" y="57" fill="white" fill-opacity=".55" font-family="Consolas,monospace" font-size="11">r</text><text x="248" y="57" fill="white" fill-opacity=".55" font-family="Consolas,monospace" font-size="11">y</text>`;
  if (id === "geo-climate") {
    const rain = [47, 43, 36, 28, 18, 8, 4, 7, 15, 28, 42, 50];
    drawing =
      `<path d="M36 22V116H252" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".45"/>` +
      rain
        .map((height, index) => {
          const x = 43 + index * 17.2;
          return `<rect x="${x.toFixed(1)}" y="${116 - height}" width="11" height="${height}" rx="2" fill="currentColor" opacity="${0.34 + height / 125}"/>`;
        })
        .join("") +
      seq(
        6,
        (i) =>
          `<path d="M${36 + i * 43} 116v4" stroke="currentColor" stroke-width="1.1" opacity=".35"/>`,
      ) +
      `<path d="M49 85C77 88 94 38 139 27C175 18 206 57 227 79C235 87 240 86 245 83" fill="none" stroke="#f59e0b" stroke-width="2.8" stroke-linecap="round"/>` +
      `<circle cx="49" cy="85" r="3.2" fill="#f59e0b"/><circle cx="139" cy="27" r="3.2" fill="#f59e0b"/><circle cx="245" cy="83" r="3.2" fill="#f59e0b"/>` +
      `<rect x="164" y="10" width="9" height="5" rx="1" fill="currentColor" opacity=".72"/><text x="177" y="15" fill="white" fill-opacity=".58" font-family="sans-serif" font-size="9.5">降水</text><path d="M207 13h11" stroke="#f59e0b" stroke-width="2"/><text x="222" y="15" fill="white" fill-opacity=".58" font-family="sans-serif" font-size="9.5">气温</text>`;
  }
  if (id === "geo-wind")
    drawing =
      `<path d="M102 122L151 45L174 73L194 52L258 122Z" fill="currentColor" fill-opacity=".11" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>` +
      `<path d="M151 45l10 16-18 2Z" fill="white" fill-opacity=".34"/>` +
      `<path d="M24 109q8-5 16 0t16 0M46 119q8-5 16 0t16 0" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".48"/>` +
      `<path d="M22 79c28 0 51-4 75 2m-7-5 7 5-7 5M26 96c33 0 53-7 83 7m-7-6 7 6-7 5" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".78"/>` +
      `<path d="M119 45c0-9 7-14 16-14 8 0 14 4 17 10 8 0 14 5 14 12H113c0-4 2-7 6-8Z" fill="white" fill-opacity=".15" stroke="white" stroke-opacity=".52" stroke-width="1.4" transform="translate(6 -2)"/>` +
      `<path d="M132 60l-4 10M143 59l-4 10M154 60l-4 10" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/>` +
      `<circle cx="236" cy="36" r="10" fill="#fbbf24"/><path d="M236 19v5M236 48v5M219 36h5M248 36h5M224 24l4 4M244 44l4 4M248 24l-4 4M228 44l-4 4" stroke="#fbbf24" stroke-width="1.5" stroke-linecap="round" opacity=".84"/>`;
  if (id === "geo-plate")
    drawing =
      `<path d="M20 82h92q22 1 39 25l22 25h-34l-26-27q-13-13-31-13H20Z" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>` +
      `<path d="M116 82l46-3 34-48 42 49h22v22h-119q-9-10-25-20Z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>` +
      `<path d="M178 46l8 12-15 5-6-8Z" fill="white" fill-opacity=".35"/>` +
      `<path d="M34 56h62m-8-6 8 6-8 6M230 56h-58m8-6-8 6 8 6" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M113 84q20 5 34 24" fill="none" stroke="white" stroke-width="1.4" stroke-dasharray="4 4" opacity=".55"/>` +
      `<circle cx="141" cy="109" r="3" fill="#fbbf24"/><circle cx="141" cy="109" r="8" fill="none" stroke="#fbbf24" stroke-width="1.2" opacity=".58"/><circle cx="141" cy="109" r="13" fill="none" stroke="#fbbf24" stroke-width="1" opacity=".3"/>`;
  return `<svg viewBox="0 0 280 148" aria-hidden="true">${drawing}</svg>`;
}

const chemistryPreviews = import.meta.glob<string>(
  "./docs/chemistry/previews/*-panel.png",
  { eager: true, import: "default", query: "?url" },
);

export function cardArt(name: string) {
  const src = chemistryPreviews["./docs/chemistry/previews/" + name + "-panel.png"];
  return src ? `<img loading="lazy" alt="" src="${src}">` : art(name);
}
