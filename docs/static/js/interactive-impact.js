(function () {
  "use strict";

  const precedingFigure = document.querySelector("#figure-5");
  if (!precedingFigure) return;

  const strategies = [
    { key: "keepOld", setting: "keep_old", label: "Keep old GPU", color: "#efbf42" },
    { key: "upgradeOnce", setting: "upgrade_once", label: "Upgrade GPU once", color: "#4b9fe1" },
    { key: "upgradeTwice", setting: "upgrade_twice", label: "Upgrade GPU twice", color: "#d94f82" },
  ];
  const [keepOld, upgradeOnce, upgradeTwice] = strategies;
  const fullServerLabels = {
    upgradeOnce: "Upgrade full server once",
    upgradeTwice: "Upgrade full server twice",
  };
  const valueFormatter = new Intl.NumberFormat("en", { maximumSignificantDigits: 3 });

  const explorer = document.createElement("section");
  explorer.className = "interactive-impact";
  explorer.setAttribute("aria-labelledby", "interactive-impact-title");
  explorer.style.setProperty("--keep-old-color", keepOld.color);
  explorer.style.setProperty("--gpu-once-color", upgradeOnce.color);
  explorer.style.setProperty("--gpu-twice-color", upgradeTwice.color);
  explorer.innerHTML = `
    <h3 id="interactive-impact-title" class="title is-4" tabindex="-1">Environmental impact simulator</h3>
    <p class="impact-intro has-text-justified">
      <span class="impact-intro-lead">Explore the environmental impact of <b>good practices</b> and daily average <b>server utilization</b>!</span><br>The plots compare your choices to a best-case scenario that turns off idle servers, keeps PyTorch up to date, upgrades only GPUs, and limits GPU power to boost efficiency. The environmental impacts in this best-case scenario are shown as <i>dashed lines</i> <svg class="impact-reference-swatch" width="14" height="6" viewBox="0 0 14 6" role="img" aria-label="dashed lines"><line x1="0" x2="14" y1="3" y2="3" stroke="black" stroke-width="2" stroke-dasharray="3 2"/></svg> across each bar.
    </p>
    <h4 class="impact-legends-title">Legend</h4>
    <div class="impact-legends">
      <fieldset class="impact-control-box impact-legend">
        <legend>GPU upgrade scenario</legend>
        <ul>
          <li class="impact-legend-keep-old">${keepOld.label}</li>
          <li class="impact-legend-gpu-once">${upgradeOnce.label}</li>
          <li class="impact-legend-gpu-twice">${upgradeTwice.label}</li>
        </ul>
      </fieldset>
      <fieldset class="impact-control-box impact-workload-legend">
        <legend>Workload evolution scenario</legend>
        <ul>
          <li><span class="impact-workload-name">Constant</span><span class="impact-workload-description">Stays constant over time</span></li>
          <li><span class="impact-workload-name">Exponential</span><span class="impact-workload-description">Doubles every 3 years</span></li>
          <li><span class="impact-workload-name">Adjusted</span><span class="impact-workload-description">Grows with throughput</span></li>
        </ul>
      </fieldset>
    </div>
    <div class="impact-controls">
      <fieldset class="impact-control-box impact-control-group">
        <legend>Good practices</legend>
        <label>
          <input type="checkbox" name="impact-practice" value="server-on" aria-label="Turn off idle servers" checked>
          <span class="impact-practice-enabled">Turn off idle servers</span>
          <span class="impact-practice-disabled">Keep servers always on</span>
        </label>
        <label>
          <input type="checkbox" name="impact-practice" value="no-pytorch" aria-label="Keep PyTorch up to date" checked>
          <span class="impact-practice-enabled">Keep PyTorch up to date</span>
          <span class="impact-practice-disabled">Never update PyTorch</span>
        </label>
        <label>
          <input type="checkbox" name="impact-practice" value="full-server" aria-label="Upgrade GPUs only" checked>
          <span class="impact-practice-enabled">Upgrade GPUs only</span>
          <span class="impact-practice-disabled">Upgrade full servers</span>
        </label>
        <label>
          <input type="checkbox" name="impact-practice" value="max-power" aria-label="Limit GPU power" checked>
          <span class="impact-practice-enabled">Limit GPU power</span>
          <span class="impact-practice-disabled">GPUs at max power</span>
        </label>
        <p class="impact-control-note"><i>Upgrade GPUs only</i> does not apply when there are no GPU upgrades (<span class="impact-legend-swatch impact-legend-keep-old" role="img" aria-label="${keepOld.label}"></span>).<br>An X means that the hardware-software setup cannot support the workload.</p>
      </fieldset>
      <fieldset class="impact-control-box">
        <legend>Daily server utilization</legend>
        <div class="impact-slider">
          <input id="impact-utilization" type="range" min="30" max="90" step="30" value="90" aria-label="Server utilization" aria-valuetext="High">
          <div class="impact-slider-labels" aria-hidden="true"><span>Low</span><span>Medium</span><span>High</span></div>
        </div>
      </fieldset>
    </div>
    <div id="impact-grid" class="impact-grid"></div>
    <p id="impact-chart-status" class="impact-sr-only" aria-live="polite"></p>
  `;
  const observations = document.querySelector(".environmental-observations");
  (observations || precedingFigure).after(explorer);

  const rows = window.environmentalAssessmentData;
  if (!Array.isArray(rows)) {
    showError("Interactive data is unavailable. Regenerate it with export_environment_data.py.");
    console.error("Expected window.environmentalAssessmentData to be an array.");
    return;
  }

  const dataIndex = new Map(
    rows.map((row) => [dataKey(
      row.upgrade_setting,
      row.country,
      row.workload_evolution,
      row.utilization,
      row.power_cap,
      row.update_software,
      row.turn_server_off,
      row.buy_servers,
    ), row]),
  );
  const countries = [
    { code: "SE3", name: "Sweden", flag: "🇸🇪" },
    { code: "DE", name: "Germany", flag: "🇩🇪" },
    { code: "PL", name: "Poland", flag: "🇵🇱" },
  ];
  const workloads = [
    { key: "constant", label: "Constant" },
    { key: "exponential", label: "Exponential" },
    { key: "adjusted", label: "Adjusted" },
  ];
  const sweden = countries[0];
  const constantWorkload = workloads[0];
  const metrics = [
    {
      key: "climate",
      title: "Climate change",
      emoji: "🌡️",
      unit: "t CO₂-eq",
      components: (row) => ({
        operational: row.gwp_oper_gCO2eq / 1e6,
        embodied: row.gwp_emb_gCO2eq / 1e6,
      }),
    },
    {
      key: "water",
      title: "Water use",
      countryCodes: ["SE3", "PL"],
      emoji: "💧",
      unit: "m³ world-eq",
      showEmbodiedByDefault: false,
      components: (row) => ({
        operational: row.wu_oper_Lworldeq / 1e3,
        embodied: row.wu_emb_Lworldeq / 1e3,
      }),
    },
    {
      key: "resources",
      title: "Abiotic depletion",
      emoji: "⛏️",
      unit: "g Sb-eq",
      embodiedOnly: true,
      useProxy: true,
      components: (row) => ({
        operational: 0,
        embodied: row.adp_emb_gSbeq,
      }),
    },
  ];
  const grid = explorer.querySelector("#impact-grid");
  const utilizationSlider = explorer.querySelector("#impact-utilization");
  const practiceInputs = Array.from(explorer.querySelectorAll('input[name="impact-practice"]'));
  const utilizationLevels = { 30: "Low", 60: "Medium", 90: "High" };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const panels = metrics.map(makePanel);
  const waterPanel = panels.find(({ metric }) => metric.key === "water");
  let waterEmbodiedBeforeFullServer;

  utilizationSlider.addEventListener("input", () => render());
  explorer.querySelector(".impact-control-group").addEventListener("change", () => render());

  function showError(message) {
    const error = document.createElement("p");
    error.className = "impact-error";
    error.setAttribute("role", "alert");
    error.textContent = message;
    explorer.append(error);
  }

  function dataKey(setting, country, workload, utilization, powerCap, updateSoftware, turnServerOff, buyServers) {
    return [
      setting,
      country,
      workload,
      utilization,
      powerCap,
      updateSoftware,
      turnServerOff,
      buyServers,
    ].join("|");
  }

  function getRow(setting, country, workload, utilization, options = {}) {
    return dataIndex.get(dataKey(
      setting,
      country,
      workload,
      utilization,
      options.powerCap ?? true,
      options.updateSoftware ?? true,
      options.turnServerOff ?? true,
      options.buyServers ?? false,
    ));
  }

  function disabledPractices() {
    return new Set(practiceInputs.filter(input => !input.checked).map(input => input.value));
  }

  function strategyLabel(strategy, practices) {
    if (practices.has("full-server")) return fullServerLabels[strategy.key] ?? strategy.label;
    return strategy.label;
  }

  function selectedRow(strategy, country, workload, utilization, practices) {
    const powerCap = !practices.has("max-power");
    const buyServers = practices.has("full-server") && strategy !== keepOld;
    const turnServerOff = !practices.has("server-on");
    const updateSoftware = !practices.has("no-pytorch");
    let setting = strategy.setting;
    if (buyServers) setting += "_and_server";
    if (!turnServerOff) setting += "_keep_on";
    if (!updateSoftware) setting += "_no_PyTorch";
    return getRow(setting, country, workload, utilization, { powerCap, buyServers, turnServerOff, updateSoftware });
  }

  function visibleComponents(metric, row, showEmbodied) {
    if (!row) return null;
    const { operational, embodied } = metric.components(row);
    if (!Number.isFinite(operational) || !Number.isFinite(embodied)) return null;
    return { operational, embodied: showEmbodied ? embodied : 0 };
  }

  function total(components) {
    return components ? components.operational + components.embodied : null;
  }

  function formatValue(value) {
    return valueFormatter.format(value);
  }

  function formatDelta(value) {
    return `${value > 0 ? "+" : ""}${value}%`;
  }

  function getNiceStep(maximum) {
    const roughStep = maximum / 4;
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const fraction = roughStep / magnitude;
    const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
    return niceFraction * magnitude;
  }

  function chartScale(metric, showEmbodied) {
    let maximum = 0;
    for (const row of rows) {
      if (metric.countryCodes && !metric.countryCodes.includes(row.country)) continue;
      if (metric.useProxy && (row.country !== sweden.code || row.workload_evolution !== constantWorkload.key)) continue;
      maximum = Math.max(maximum, total(visibleComponents(metric, row, showEmbodied)) ?? 0);
    }
    const tickStep = getNiceStep(maximum || 1);
    const tickCount = Math.ceil((maximum || 1) / tickStep);
    return { tickStep, tickCount, maxValue: tickCount * tickStep };
  }

  function makeSvgElement(name, attributes = {}) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }

  function addText(svg, x, y, text, className, anchor) {
    const element = makeSvgElement("text", { x, y, class: className });
    if (anchor) element.setAttribute("text-anchor", anchor);
    element.textContent = text;
    svg.append(element);
    return element;
  }

  function drawMarker(svg, x, y, description) {
    const marker = makeSvgElement("path", {
      d: `M ${x - 5} ${y - 5} L ${x + 5} ${y + 5} M ${x + 5} ${y - 5} L ${x - 5} ${y + 5}`,
      stroke: "#475569",
      "stroke-width": 2,
    });
    const title = makeSvgElement("title");
    title.textContent = description;
    marker.append(title);
    svg.append(marker);
  }

  function drawChart(metric, practices, utilization, showEmbodied, previousBars, scale, example) {
    const chartCountries = metric.useProxy ? [sweden]
      : countries.filter(({ code }) => !metric.countryCodes || metric.countryCodes.includes(code));
    const chartWorkloads = metric.useProxy ? [constantWorkload] : workloads;
    const countryNames = chartCountries.map(({ name }) => name).join(", ");
    const viewWidth = metric.useProxy ? 380 : 86 + 331 * chartCountries.length;
    const svg = makeSvgElement("svg", {
      viewBox: `0 0 ${viewWidth} 270`,
      role: "img",
      "aria-label": metric.useProxy
        ? `${metric.title} by hardware strategy, using Sweden and constant workload as a proxy`
        : `${metric.title} across ${countryNames}, by workload evolution and hardware strategy`,
    });
    const description = makeSvgElement("desc");
    description.textContent = `Each chart uses one vertical scale across countries. Dashed marks show the reference at ${utilization} utilization.`;
    svg.append(description);

    const points = [];
    chartCountries.forEach((country, countryIndex) => {
      chartWorkloads.forEach((workload, workloadIndex) => {
        strategies.forEach((strategy, seriesIndex) => {
          const key = `${country.code}|${workload.key}|${strategy.key}`;
          const selected = visibleComponents(metric, selectedRow(
            strategy, country.code, workload.key, utilization, practices,
          ), showEmbodied);
          const reference = total(visibleComponents(metric, getRow(
            strategy.setting, country.code, workload.key, utilization,
          ), showEmbodied));
          const value = total(selected);
          points.push({ key, strategy, workload, countryIndex, workloadIndex, seriesIndex, selected, value, reference });
        });
      });
    });

    const dataMaximum = Math.max(...points.flatMap(({ value, reference }) => [value, reference]));
    const { tickStep, tickCount, maxValue } = scale;
    const chart = { left: 58, top: 38, width: viewWidth - 86, height: 194 };
    const barWidth = 11;
    const barStep = 27;
    const bottom = chart.top + chart.height;
    const countryWidth = chart.width / chartCountries.length;
    const workloadGroupStep = (countryWidth / chartWorkloads.length) * 0.82;
    const workloadGroupCenter = (countryIndex, workloadIndex) => (
      chart.left + countryWidth * (countryIndex + 0.5)
      + (workloadIndex - (chartWorkloads.length - 1) / 2) * workloadGroupStep
    );

    if (example) {
      const series = strategies.flatMap(({ key }, index) =>
        example.strategies.includes(key) ? [index] : []
      );
      chartCountries.forEach(({ code }, countryIndex) => {
        if (example.country && example.country !== code) return;
        chartWorkloads.forEach(({ key }, workloadIndex) => {
          if (example.workload && example.workload !== key) return;
          const center = workloadGroupCenter(countryIndex, workloadIndex);
          const left = center + (series[0] - 1) * barStep - 12;
          const right = center + (series.at(-1) - 1) * barStep + 12;
          svg.append(makeSvgElement("rect", {
            x: left, y: chart.top, width: right - left, height: chart.height,
            rx: 4, class: "impact-example-band",
          }));
        });
      });
    }

    chartCountries.forEach((country, index) => {
      if (!metric.useProxy) {
        addText(svg, chart.left + countryWidth * (index + 0.5), 23,
          country.flag, "impact-country-flag", "middle");
      }
      if (index > 0) {
        const x = chart.left + countryWidth * index;
        svg.append(makeSvgElement("line", {
          x1: x,
          x2: x,
          y1: chart.top,
          y2: bottom,
          class: "impact-country-divider",
        }));
      }
    });

    for (let tickIndex = 0; tickIndex <= tickCount; tickIndex += 1) {
      const tickValue = tickIndex * tickStep;
      const fraction = tickValue / maxValue;
      const y = bottom - chart.height * fraction;
      svg.append(makeSvgElement("line", {
        x1: chart.left,
        x2: chart.left + chart.width,
        y1: y,
        y2: y,
        class: fraction === 0 ? "base-line" : "grid-line",
      }));
      addText(svg, chart.left - 7, y + 3, formatValue(tickValue), "axis-label", "end");
    }

    if (metric.key === "climate") {
      const x = chart.left + 8;
      const y = bottom - chart.height * Math.min(20 / maxValue, 1) + 6;
      svg.append(makeSvgElement("rect", {
        x, y, width: 210, height: 36, rx: 5, class: "impact-chart-note-box",
      }));
      addText(svg, x + 8, y + 14, "Lighter bar color: operational impacts", "impact-chart-note");
      addText(svg, x + 8, y + 28, "Solid bar color: embodied impacts", "impact-chart-note");
    }

    const referenceLines = [];
    const bars = new Map();
    const showingReference = practices.size === 0;
    for (const { key, strategy, workload, countryIndex, workloadIndex, seriesIndex, selected, value, reference } of points) {
      const x = workloadGroupCenter(countryIndex, workloadIndex) + (seriesIndex - 1) * barStep;
      const previous = previousBars.get(key);
      const animate = previous && !reducedMotion.matches;
      const group = makeSvgElement("g");
      const hasDelta = value !== null && reference > 0 && value !== reference;
      if (!showingReference && !hasDelta) group.classList.add("impact-bar-muted");
      if (animate && previous.reference !== reference) group.classList.add("impact-reference-updated");
      const segments = {};
      const bar = { reference, segments, referenceLine: null };
      bars.set(key, bar);

      let segmentBottom = bottom;
      for (const component of ["embodied", "operational"]) {
        const height = ((selected?.[component] ?? 0) / maxValue) * chart.height;
        segmentBottom -= height;
        const rect = makeSvgElement("rect", {
          x: x - barWidth / 2,
          y: segmentBottom,
          width: barWidth,
          height,
          fill: strategy.color,
          "fill-opacity": component === "operational" ? 0.7 : 1,
        });
        group.append(rect);
        segments[component] = rect;
        if (animate) {
          const previousRect = previous.segments[component];
          animateGeometry(rect, "y", previousRect.y.animVal.value, segmentBottom);
          animateGeometry(rect, "height", previousRect.height.animVal.value, height);
        }
      }

      const referenceY = bottom - ((reference ?? 0) / maxValue) * chart.height;
      const line = makeReferenceLine({
        x, y: referenceY, barWidth, reference, color: strategy.color,
        description: `Reference at ${utilization}: ${formatValue(reference)} ${metric.unit}`,
        previousLine: previous?.referenceLine, animate,
      });
      if (line) {
        referenceLines.push(line);
        if (reference !== null) bar.referenceLine = line;
      }

      if (selected) {
        const delta = hasDelta ? ((value - reference) / reference) * 100 : 0;
        const roundedDelta = Math.sign(delta) * Math.round(Math.abs(delta));
        const comparisonUnavailable = reference === null || (reference === 0 && value > 0);
        const title = makeSvgElement("title");
        let comparison = "";
        if (reference === null) {
          comparison = ". The reference workload exceeds GPU throughput.";
        } else if (comparisonUnavailable) {
          comparison = ". The reference impact is zero.";
        } else if (hasDelta) {
          comparison = `, ${formatDelta(roundedDelta)} relative to the reference`;
        }
        title.textContent = `${strategyLabel(strategy, practices)}: ${formatValue(value)} ${metric.unit}${comparison}`;
        group.prepend(title);
        if (hasDelta) {
          const labelX = x + 3;
          const labelY = Math.min(segmentBottom, referenceY) - 5;
          const label = addText(group, labelX, labelY, formatDelta(roundedDelta), "delta-label");
          label.setAttribute("transform", `rotate(-65 ${labelX} ${labelY})`);
        }
      } else {
        const referenceNote = reference === null ? " The reference is also unavailable." : "";
        drawMarker(group, x, bottom - 8,
          `${strategyLabel(strategy, practices)}: no data for the ${workload.label.toLowerCase()} workload.${referenceNote}`);
      }
      svg.append(group);
    }
    svg.append(...referenceLines);

    chartCountries.forEach((_, countryIndex) => {
      chartWorkloads.forEach((workload, workloadIndex) => {
        addText(svg, workloadGroupCenter(countryIndex, workloadIndex), bottom + 17,
          metric.useProxy ? "All countries and scenarios" : workload.label,
          "axis-label impact-workload-label", "middle");
      });
    });
    if (dataMaximum === 0) {
      addText(svg, chart.left + chart.width / 2, chart.top + chart.height / 2,
        "No impact to plot for this comparison", "impact-empty-label", "middle");
    }
    return { svg, bars };
  }

  function makeReferenceLine({ x, y, barWidth, reference, color, description, previousLine, animate }) {
    if (reference === null && !(animate && previousLine)) return null;

    const lineY = reference === null ? previousLine.y1.animVal.value : y;
    const line = makeSvgElement("line", {
      x1: x - barWidth / 2 - 1.5,
      x2: x + barWidth / 2 + 1.5,
      y1: lineY,
      y2: lineY,
      stroke: color,
      "stroke-width": 2,
      "stroke-dasharray": "3 2",
    });
    if (reference === null) {
      line.setAttribute("opacity", 0);
      line.setAttribute("pointer-events", "none");
      animateGeometry(line, "opacity", 1, 0);
      return line;
    }

    const title = makeSvgElement("title");
    title.textContent = description;
    line.append(title);
    if (animate && previousLine) {
      animateGeometry(line, "y1", previousLine.y1.animVal.value, y);
      animateGeometry(line, "y2", previousLine.y2.animVal.value, y);
    } else if (animate) {
      animateGeometry(line, "opacity", 0, 1);
    }
    return line;
  }

  function animateGeometry(element, attribute, from, to) {
    if (Math.abs(from - to) < 0.01) return;
    element.append(makeSvgElement("animate", {
      attributeName: attribute,
      from,
      to,
      dur: "0.28s",
      calcMode: "spline",
      keyTimes: "0;1",
      keySplines: "0.2 0.7 0.3 1",
    }));
  }

  function makePanel(metric) {
    const panel = document.createElement("article");
    panel.className = `impact-panel impact-panel--${metric.key}`;
    const heading = document.createElement("h4");
    const emoji = document.createElement("span");
    emoji.className = "impact-metric-emoji";
    emoji.setAttribute("aria-hidden", "true");
    emoji.textContent = metric.emoji;
    const unit = document.createElement("span");
    unit.className = "impact-metric-unit";
    unit.textContent = metric.unit;
    heading.append(emoji, ` ${metric.title} `, unit);
    const header = document.createElement("div");
    header.className = "impact-panel-header";
    header.append(heading);
    const chart = document.createElement("div");
    chart.className = "impact-chart-wrap";
    const panelState = {
      metric, panel, chart, bars: new Map(),
      fullScale: chartScale(metric, true),
      operationalScale: metric.key === "water" ? chartScale(metric, false) : null,
    };
    if (!metric.embodiedOnly) {
      const label = document.createElement("label");
      label.className = "impact-embodied-toggle";
      const toggle = document.createElement("input");
      panelState.embodiedToggle = toggle;
      toggle.type = "checkbox";
      toggle.checked = metric.showEmbodiedByDefault ?? true;
      toggle.setAttribute("aria-label", `Show embodied impacts for ${metric.title}`);
      label.append(toggle, " Show embodied");
      header.append(label);
      toggle.addEventListener("change", () => renderPanel(panelState, disabledPractices()));
    }
    panel.append(header, chart);
    grid.append(panel);
    return panelState;
  }

  function renderPanel(panel, practices, example) {
    const showEmbodied = panel.embodiedToggle?.checked ?? true;
    const scale = showEmbodied ? panel.fullScale : panel.operationalScale ?? panel.fullScale;
    const { svg, bars } = drawChart(panel.metric, practices, `${utilizationSlider.value}%`,
      showEmbodied, panel.bars, scale, example);
    panel.chart.replaceChildren(svg);
    if (example) {
      if (example.country && panel.chart.scrollWidth > panel.chart.clientWidth) {
        const band = svg.querySelector(".impact-example-band");
        if (band) {
          panel.chart.scrollLeft += band.getBoundingClientRect().left - panel.chart.getBoundingClientRect().left;
        }
      }
      window.setTimeout(() => svg.classList.add("impact-example-faded"), 500);
    }
    panel.bars = bars;
  }

  function render(example) {
    const practices = disabledPractices();
    const fullServer = practices.has("full-server");
    if (fullServer && waterEmbodiedBeforeFullServer === undefined) {
      waterEmbodiedBeforeFullServer = waterPanel.embodiedToggle.checked;
      waterPanel.embodiedToggle.checked = true;
    } else if (!fullServer && waterEmbodiedBeforeFullServer !== undefined) {
      waterPanel.embodiedToggle.checked = waterEmbodiedBeforeFullServer;
      waterEmbodiedBeforeFullServer = undefined;
    }
    explorer.querySelector(".impact-legend-gpu-once").textContent =
      strategyLabel(upgradeOnce, practices);
    explorer.querySelector(".impact-legend-gpu-twice").textContent =
      strategyLabel(upgradeTwice, practices);
    utilizationSlider.setAttribute("aria-valuetext", utilizationLevels[utilizationSlider.value]);
    for (const panel of panels) {
      const panelExample = example?.panelKeys.includes(panel.metric.key) ? example : undefined;
      if (panel.embodiedToggle && panelExample?.showEmbodied) {
        panel.embodiedToggle.checked = true;
      }
      renderPanel(panel, practices, panelExample);
    }
    explorer.querySelector("#impact-chart-status").textContent =
      `Charts updated. Utilization: ${utilizationLevels[utilizationSlider.value]}.`;
  }

  const examples = {
    "server-on": {
      disabledPractices: ["server-on"], utilization: "30", panelKeys: ["climate"],
      country: "PL", strategies: strategies.map(({ key }) => key),
    },
    "full-server": {
      disabledPractices: ["full-server"], panelKeys: ["climate", "water", "resources"],
      strategies: Object.keys(fullServerLabels), showEmbodied: true,
    },
    embodied: {
      disabledPractices: [], panelKeys: ["water", "resources"],
      strategies: ["upgradeOnce", "upgradeTwice"], showEmbodied: true,
    },
    rebound: {
      disabledPractices: [], utilization: "90", panelKeys: ["climate", "water"], workload: "adjusted",
      strategies: ["upgradeOnce", "upgradeTwice"],
    },
  };

  for (const button of observations?.querySelectorAll("[data-impact-example]") ?? []) {
    const example = examples[button.dataset.impactExample];
    if (!example) continue;
    button.hidden = false;
    button.addEventListener("click", () => {
      for (const input of practiceInputs) {
        input.checked = !example.disabledPractices.includes(input.value);
      }
      if (example.utilization) utilizationSlider.value = example.utilization;
      render(example);

      const { panel } = panels.find(({ metric }) => example.panelKeys.includes(metric.key));
      panel.tabIndex = -1;
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
    });
  }

  render();
})();
