// visual.ts — D3/SVG trend renderer (Chart.js block replaced)
// [1] Imports and Style ------------------------------------------------------------

"use strict";

import powerbi from "powerbi-visuals-api";
import { FormattingSettingsService } from "powerbi-visuals-utils-formattingmodel";
import { VisualFormattingSettingsModel } from "./settings";
import "./../style/visual.less";
import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions      = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual                  = powerbi.extensibility.visual.IVisual;
import { valueFormatter }   from "powerbi-visuals-utils-formattingutils";
import ITooltipService = powerbi.extensibility.ITooltipService;
import * as d3 from "d3";
import ISelectionId = powerbi.extensibility.ISelectionId;
import ISelectionManager = powerbi.extensibility.ISelectionManager;
import IVisualEventService = powerbi.extensibility.IVisualEventService;


// [2] Visual Class Declaration and Fields ------------------------------------------------------------

export class Visual implements IVisual {
  private selectionManager: ISelectionManager;
  private pointSelectionIds: ISelectionId[] = []; // same order as recent window
  private persistedSelection: ISelectionId[] = []; // <-- persists host selection
  private host: powerbi.extensibility.visual.IVisualHost;
  private dataView: powerbi.DataView | undefined;
  private tooltipService: ITooltipService;
  private target: HTMLElement;
  private formattingSettings: VisualFormattingSettingsModel = new VisualFormattingSettingsModel();
  private formattingSettingsService: FormattingSettingsService = new FormattingSettingsService();
  private events: IVisualEventService;


  // [3] Constructor and Container Clearing ------------------------------------------------------------

  constructor(options: VisualConstructorOptions) {
    this.host = options.host;
    this.target = options.element;
    this.tooltipService = options.host.tooltipService;
    this.selectionManager = this.host.createSelectionManager();
    this.events = this.host.eventService;

    // Persist host-driven selection changes (e.g., from other visuals)
    const smAny = this.selectionManager as any;
    if (typeof smAny.registerOnSelectCallback === "function") {
      smAny.registerOnSelectCallback((ids: ISelectionId[]) => {
        this.persistedSelection = ids || [];
        // No redraw here; styling is reapplied after (re)render.
      });
    }

    this.clearContainer();
  }

  private clearContainer(): void {
    while (this.target.firstChild) {
      this.target.removeChild(this.target.firstChild);
    }
  }

  // Beginning of Update ---------------------------------------------------------------------------------
  public update(options: VisualUpdateOptions): void {
    this.events?.renderingStarted(options);
    try {
      this.dataView = options.dataViews?.[0];
      this.clearContainer();
      const dataView = options.dataViews?.[0];
      if (!dataView) return;

      const measureColumn = dataView.metadata.columns.find(col => col.roles?.measure);
      const measureFormat = measureColumn?.format || "";

      const formatter = valueFormatter.create({
        format: measureFormat,
        cultureSelector: undefined
      });

      const categorySrc = dataView.categorical.categories[0].source;
      const categoryFormatter = valueFormatter.create({
        format: categorySrc.format || undefined
      });

      // Correct usage: pass the model class and the dataview
      this.formattingSettings = this.formattingSettingsService.populateFormattingSettingsModel(
        VisualFormattingSettingsModel, // <- pass the class
        dataView                       // <- pass the dataview
      );

      if (!dataView.categorical || !dataView.categorical.categories?.length || !dataView.categorical.values?.length) {
        const msg = this.createMessage("Please bind a Category and a Measure.");
        this.target.appendChild(msg);
        return;
      }

      // Ensure categorical data is bound (defensive double-check)
      if (!dataView?.categorical ||
          !dataView.categorical.categories?.length ||
          !dataView.categorical.values?.length) {
        const msg = this.createMessage("Please bind a Category and a Measure.");
        this.target.appendChild(msg);
        return;
      }

      // Settings  ------------------------------------------------------------------------------------------
      const rawTotalWindow = this.formattingSettings.timeSegments.totalWindow.value;
      const midWindow      = this.formattingSettings.timeSegments.midWindow.value;
      const longWindow     = this.formattingSettings.timeSegments.longWindow.value;
      const rawShortWindow = this.formattingSettings.timeSegments.shortWindow.value;
      const axisFontSize   = this.formattingSettings.axis.axisFontSize.value;
      const labelFontSize  = this.formattingSettings.axis.labelFontSize.value;
      const showGrid       = this.formattingSettings.axis.showGrid.value;
      const trendAxisColor = this.formattingSettings.axis.trendAxisColor.value.value;
      const customTooltip  = this.formattingSettings.axis.customTooltip.value;

      const yMin = this.formattingSettings.axis.autoMinY.value
        ? undefined
        : this.formattingSettings.axis.minY.value;

      const yMax = this.formattingSettings.axis.autoMaxY.value
        ? undefined
        : this.formattingSettings.axis.maxY.value;

      // Display
      const showTrend = this.formattingSettings.display.showTrend.value;
      const showSummary = this.formattingSettings.display.showSummary.value;
      const showDetails = this.formattingSettings.display.showDetails.value;
      const showPeriods = this.formattingSettings.display.showPeriods.value;
      const showOutliers = this.formattingSettings.display.showOutliers.value;

      // Time Segments
      const totalLineColor  = this.formattingSettings.trendSettings.totalMarkerLineColor.value.value;
      const midLineColor    = this.formattingSettings.trendSettings.midMarkerLineColor.value.value;
      const shortLineColor  = this.formattingSettings.trendSettings.shortMarkerLineColor.value.value;
      const trendLineColor  = this.formattingSettings.trendSettings.trendLineColor.value.value;
      const lineWidth       = this.formattingSettings.trendSettings.lineWidth.value;
      const rawTension      = (10 - this.formattingSettings.trendSettings.trendTension.value)/10;
      const trendTension    = rawTension < 0? 0: rawTension > 1? 1: rawTension;
      const rawMarkerSize   = this.formattingSettings.trendSettings.markerSize.value;
      const markerSize      = rawMarkerSize < .5? .5: rawMarkerSize > 16? 16: rawMarkerSize;
      const showShortWindow = this.formattingSettings.trendSettings.showShortMarker.value;
      const showMidWindow   = this.formattingSettings.trendSettings.showMidMarker.value;
      const showTotalWindow = this.formattingSettings.trendSettings.showTotalMarker.value;

      // Outliers
      const showOutlierBands = this.formattingSettings.outliers.showOutlierBands.value;
      const showOutlierMarkers = this.formattingSettings.outliers.showOutlierMarkers.value;
      const rawoutlierStdev   = this.formattingSettings.outliers.stdevValue.value;

      // Data Labels (RESTORED)
      const showDataLabels          = this.formattingSettings.dataLabels.showDataLabels.value;
      const dataLabelFont           = this.formattingSettings.dataLabels.dataLabelFont.value;
      const dataLabelFreq           = this.formattingSettings.dataLabels.dataLabelFreq.value;
      const dataLabelColor          = this.formattingSettings.dataLabels.dataLabelColor.value.value;
      const dataLabelBackground     = this.formattingSettings.dataLabels.dataLabelBackground.value.value;
      const showDataLabelBackground = this.formattingSettings.dataLabels.showDataLabelBackground.value;
      const outliersOnly            = this.formattingSettings.dataLabels.outliersOnly.value;

      // Core Metrics
      const categories   = dataView.categorical.categories[0].values as (number | Date)[];
      const sales        = dataView.categorical.values[0].values   as number[];
      const shortWindow  = rawShortWindow < 2? 2: rawShortWindow > midWindow-1? midWindow-1: rawShortWindow; // clamp
      const totalWindow  = Math.min(Math.max(rawTotalWindow, midWindow + 1), sales.length);
      const recentCategories = categories.slice(categories.length - totalWindow);

      // Axis / helpers
      const showXAxisTitle = this.formattingSettings.axis.showXAxisTitle.value;
      const showYAxisTitle = this.formattingSettings.axis.showYAxisTitle.value;
      const formatDate = (d: number | Date): string => d instanceof Date ? `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}` : d.toString();
      const initialPeriod = formatDate(categories[categories.length - midWindow]);
      const currentPeriod = formatDate(categories[categories.length - 1]);
      const recentSales = sales.slice(sales.length - totalWindow);
      const mean = (arr: number[]): number => arr.reduce((sum, v) => sum + v, 0) / arr.length;

      function rollingAvg(data: number[], windowSize: number): (number | null)[] {
        const result: (number | null)[] = [];
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          sum += data[i];
          if (i < windowSize - 1) {
            result.push(sum / (i + 1));
          } else {
            if (i >= windowSize) {
              sum -= data[i - windowSize];
            }
            result.push(sum / windowSize);
          }
        }
        return result;
      }

      const longRollingFull  = rollingAvg(sales, longWindow);
      const longRolling = longRollingFull.slice(sales.length - totalWindow);
      const shortRolling = tailRollingAvg(sales, shortWindow, totalWindow);
      const midRolling   = tailRollingAvg(sales, midWindow, totalWindow);

      function tailRollingAvg(
        data: number[],
        windowSize: number,
        totalWindow: number
      ): (number | null)[] {
        const result: (number | null)[] = [];
        const startIndex = totalWindow - windowSize;
        for (let i = 0; i < totalWindow; i++) {
          if (i < startIndex) {
            result.push(null);
          } else {
            const globalIndex = data.length - totalWindow + i;
            const slice = data.slice(globalIndex - windowSize + 1, globalIndex + 1);
            const avg = slice.reduce((sum, val) => sum + val, 0) / slice.length;
            result.push(avg);
          }
        }
        return result;
      }

      const rollingDiff = recentSales.map((value, i) => value - (longRolling[i] as number));
      const rollingPctDiff = recentSales.map((value, i) => (value - (longRolling[i] as number)) / (longRolling[i] as number));

      const finalValue         = recentSales.at(-1)!;
      const priorValue         = recentSales.at(-2)!;
      const avgShort           = mean(recentSales.slice(-shortWindow));
      const avgMid             = mean(recentSales.slice(-midWindow));
      const avgMidStart        = mean(recentSales.slice((-2 * midWindow)+1, -midWindow+1));
      const avgMidPrior        = mean(recentSales.slice(-midWindow - 1, -1));
      const avgShortStart      = mean(recentSales.slice((-2 * shortWindow)+1, -shortWindow+1));
      const ChangePrior        = priorValue !== 0 ? (finalValue - priorValue) : NaN;
      const pctChangePrior     = priorValue !== 0 ? (finalValue - priorValue) / priorValue : NaN;
      const pctChangeMidAvg    = avgMidPrior !== 0 ? (finalValue - avgMidPrior) / avgMidPrior : NaN;
      const pctChangeShortTrend= avgShortStart !== 0 ? (avgShort - avgShortStart) / avgShortStart : NaN;
      const pctChangeMidTrend  = avgMidStart !== 0 ? (avgMid - avgMidStart) / avgMidStart : NaN;
      const pctChangePerPeriodShort = !isNaN(pctChangeShortTrend) ? pctChangeShortTrend / (shortWindow-1) : NaN;
      const pctChangePerPeriodMid   = !isNaN(pctChangeMidTrend) ? pctChangeMidTrend / (midWindow-1) : NaN;
      const pctChangePerPeriodDelta = !isNaN(pctChangePerPeriodShort) && !isNaN(pctChangePerPeriodMid)
        ? pctChangePerPeriodShort - pctChangePerPeriodMid
        : NaN;

      const measureName  = dataView.categorical.values[0].source.displayName || "Measure";
      const categoryName = dataView.categorical.categories[0].source.displayName || "Period";

      function convertToRgba(hex: string, alpha: number): string {
        const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        const fullHex = hex.replace(shorthandRegex, (_, r, g, b) => r + r + g + g + b + b);
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
        if (!result) return hex;
        const r = parseInt(result[1], 16);
        const g = parseInt(result[2], 16);
        const b = parseInt(result[3], 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }

      const midShadeColor   = convertToRgba(midLineColor, 0.08);
      const shortShadeColor = convertToRgba(shortLineColor, 0.08);

      const periodFontColor  = this.formattingSettings.tableSettings.periodFontColor.value.value;
      const summaryFontColor = this.formattingSettings.tableSettings.summaryFontColor.value.value;
      const periodFontSize   = this.formattingSettings.tableSettings.periodFontSize.value + "px";

      const outlierStdev = rawoutlierStdev < 1? 1: rawoutlierStdev > 3? 3: rawoutlierStdev;

      function calcRollingStdDev(data: number[], windowSize: number): number[] {
        const result: number[] = [];
        for (let i = 0; i < data.length; i++) {
          const currentWindow = Math.min(windowSize, i);
          if (currentWindow === 0) {
            result.push(0);
            continue;
          }
          const slice = data.slice(i - currentWindow, i);
          const μ = slice.reduce((sum, v) => sum + v, 0) / slice.length;
          const variance = slice.reduce((sum, v) => sum + (v - μ) ** 2, 0) / slice.length;
          result.push(Math.sqrt(variance));
        }
        return result;
      }

      const rollingStdDevFull = calcRollingStdDev(sales, longWindow);
      const rollingStdDev = rollingStdDevFull.slice(sales.length - totalWindow);
      const upperBand = longRolling.map((m, i) => (m as number) + outlierStdev * (rollingStdDev[i] ?? 0));
      const lowerBand = longRolling.map((m, i) => (m as number) - outlierStdev * (rollingStdDev[i] ?? 0));
      const stdevsFromMean = recentSales.map((value, i) => {
        const std = rollingStdDev[i] ?? 0;
        const mean = longRolling[i] ?? 0;
        return std === 0 ? 0 : (value - (mean as number)) / std;
      });

      // Display Periods (Metrics) -------------------------------------------------------------------------------------

      if (categories.length !== sales.length || sales.length < 2) {
        const msg = this.createMessage("Insufficient data.");
        this.target.appendChild(msg);
        return;
      }
      if (sales.length < (midWindow * 2) - 1) {
        const msg = this.createMessage(
          `Need at least ${(midWindow * 2) - 1} data points (you only have ${sales.length}).`);
        this.target.appendChild(msg);
        return;
      }

      // Display Periods (Display) -------------------------------------------------------------------------------------

      if (showPeriods) {
        const info = document.createElement("div");
        info.innerText = `Initial Period: ${initialPeriod}, Current Period: ${currentPeriod}`;
        info.style.marginTop = "8px";
        info.style.marginBottom = "8px";
        info.style.fontWeight = "bold";
        info.style.textAlign = "center";
        info.style.fontSize = periodFontSize;
        info.style.color = periodFontColor;

        this.target.appendChild(info);
      }

      // Display Trend --------------------------------------------------------------------------------------------------
      const markers = [
        ...(showMidWindow
          ? [
              {
                index: totalWindow - midWindow,
                lineColor: midLineColor,
                shade: true,
                shadeColor: midShadeColor,
              },
            ]
          : []),
        ...(showShortWindow
          ? [
              {
                index: totalWindow - shortWindow,
                lineColor: shortLineColor,
                shade: true,
                shadeColor: shortShadeColor,
              },
            ]
          : []),
      ];

      // [#2] Build selection IDs for the recent window (aligned to the original column)
      const categoryColumn = dataView.categorical.categories[0]; // category
      const startIdx = categories.length - totalWindow; // index of first point in tail
      this.pointSelectionIds = recentCategories.map((_, i) => {
        const globalIndex = startIdx + i;
        return this.host
          .createSelectionIdBuilder()
          .withCategory(categoryColumn, globalIndex)
          .createSelectionId();
      });

      const selectionIds = this.pointSelectionIds;

      // --- D3 replacement for Chart.js rendering ---
      const renderTrendWithD3 = (
        trendWrapper: HTMLDivElement,
        recentCategoriesFormatted: string[],
        recentSalesArr: number[],
        shortRollingArr: (number | null)[],
        midRollingArr: (number | null)[],
        longRollingArr: (number | null)[],
        upperBandArr: number[],
        lowerBandArr: number[],
        selectionIds: ISelectionId[],
        currentSelection: ISelectionId[] = [], // <-- pass persisted selection
        labelOpts?: {
          showDataLabels: boolean;
          outliersOnly: boolean;
          dataLabelFreq: number;
          dataLabelFont: number;
          dataLabelColor: string;
          showDataLabelBackground: boolean;
          dataLabelBackground: string;
        }
      ) => {
        d3.select(trendWrapper).selectAll("svg").remove();

        const rect = trendWrapper.getBoundingClientRect();
        const n = recentCategoriesFormatted.length;

// base margins (do NOT include labelFontSize here; that’s for titles)
const baseBottom = Math.round(axisFontSize * 2 + 16);
const baseLeft = Math.round(axisFontSize * 2 + 6);
const baseRight = 24;
const baseTop = 12;

// provisional
let margin = { top: baseTop, right: baseRight, bottom: baseBottom, left: baseLeft };
        let provisionalWidth = Math.max(200, rect.width);
        let provisionalHeight = Math.max(120, rect.height);

        // --- label settings (derived) ---
        const labelShow = !!labelOpts?.showDataLabels;
        const onlyOutliers = !!labelOpts?.outliersOnly;
        const labelEvery = Math.max(1, Math.floor(labelOpts?.dataLabelFreq ?? 1));
        const labelFontPx = Math.max(8, Math.floor(labelOpts?.dataLabelFont ?? 10));
        const labelFill = labelOpts?.dataLabelColor ?? trendLineColor;
        const labelBgOn = !!labelOpts?.showDataLabelBackground;
        const labelBg = labelOpts?.dataLabelBackground ?? "transparent";

        const xProv = d3
          .scalePoint<string>()
          .domain(recentCategoriesFormatted)
          .range([0, provisionalWidth - margin.left - margin.right])
          .padding(0);

        const yDomainMin =
          typeof yMin === "number" ? yMin : (d3.min([d3.min(recentSalesArr), d3.min(lowerBandArr)]) as number);
        const yDomainMax =
          typeof yMax === "number" ? yMax : (d3.max([d3.max(recentSalesArr), d3.max(upperBandArr)]) as number);

        const yProv = d3
          .scaleLinear()
          .domain([yDomainMin, yDomainMax])
          .nice()
          .range([provisionalHeight - margin.top - margin.bottom, 0]);

        const yTickValues = yProv.ticks(5).map((v) => formatter.format(v));

        const xTickValues = xProv.domain().filter((d, i) => {
          const maxTicks = Math.max(2, Math.floor(provisionalWidth / 80));
          return i % Math.ceil(n / maxTicks) === 0 || i === n - 1;
        });


// ---- Simple tick measurement + margins -------------------------------------
const axisFontFamily = "Segoe UI";

const tmpSvg = d3.create("svg").attr("xmlns", "http://www.w3.org/2000/svg");
(tmpSvg.node() as SVGSVGElement).style.position = "absolute";
(tmpSvg.node() as SVGSVGElement).style.visibility = "hidden";
(tmpSvg.node() as SVGSVGElement).style.left = "-9999px";
(tmpSvg.node() as SVGSVGElement).style.top = "-9999px";

// Build temp groups with the tick texts using the SAME font as axes
const tmpGroupY = tmpSvg.append("g");
yTickValues.forEach((txt) =>
  tmpGroupY
    .append("text")
    .attr("font-size", `${axisFontSize}px`)
    .style("font-family", axisFontFamily)
    .text(txt)
);

const tmpGroupX = tmpSvg.append("g");
xTickValues.forEach((txt) =>
  tmpGroupX
    .append("text")
    .attr("font-size", `${axisFontSize}px`)
    .style("font-family", axisFontFamily)
    .text(txt)
);

document.body.appendChild(tmpSvg.node() as Node);

// Y ticks: width directly from bbox
const yTicksBBox = (tmpGroupY.node() as SVGGElement).getBBox();
const maxYTickWidth = Math.ceil(yTicksBBox.width);

// X ticks: account for the -30° rotation used in the chart
const theta = Math.PI / 6; // 30 degrees
let maxXRotatedHeight = 0;
tmpGroupX.selectAll("text").each(function () {
  const b = (this as SVGTextElement).getBBox(); // unrotated bbox
  // Estimated vertical extent after rotation:
  const rotatedH =
    Math.abs(b.height * Math.cos(theta)) + Math.abs(b.width * Math.sin(theta));
  if (rotatedH > maxXRotatedHeight) maxXRotatedHeight = rotatedH;
});

document.body.removeChild(tmpSvg.node() as Node);

// Spacing constants
const innerTick = 6;
const tickPad = Math.max(6, Math.round(axisFontSize * 0.6)); // gap between axis line and labels
const titleGap = 6; // gap between labels and title

// Final LEFT margin = base + tick block + optional title
margin.left = Math.max(
  baseLeft,
  baseLeft +
    tickPad +
    maxYTickWidth +
    (showYAxisTitle ? labelFontSize + titleGap : 0)
);

// --- NEW: lean bottom margin & clearer title offset ---
const baseBottomNoTitle = Math.max(6, Math.round(axisFontSize * 0.3)); // small floor
const xTitleGap = 10; // space between tick labels and the X title (pushes title away from ticks)

// Final BOTTOM margin = small floor + measured tick block + optional title size+gap
margin.bottom =
  baseBottomNoTitle +
  Math.ceil(maxXRotatedHeight) +
  (showXAxisTitle ? labelFontSize + xTitleGap : 0);

  const bottomTitleBand = Math.max(
  0,
  margin.bottom - (baseBottomNoTitle + Math.ceil(maxXRotatedHeight))
);

// How much of the left margin is reserved for the Y title (for centering outward)
const leftTitleBand = Math.max(
  0,
  margin.left - (baseLeft + innerTick + tickPad + maxYTickWidth)
);
// -----------------------------------------------------------------------------


// sizes
let width = Math.max(200, rect.width) - margin.left - margin.right;
let height = Math.max(120, rect.height) - margin.top - margin.bottom;

// scales
const x = d3
  .scalePoint<string>()
  .domain(recentCategoriesFormatted)
  .range([0, width])
  .padding(0);
const y = d3
  .scaleLinear()
  .domain([yDomainMin, yDomainMax])
  .nice()
  .range([height, 0]);

// unified data
const data = d3.range(n).map((i) => ({
  i,
  category: recentCategoriesFormatted[i],
  raw: recentSalesArr[i],
  short: shortRollingArr[i] ?? null,
  mid: midRollingArr[i] ?? null,
  long: longRollingArr[i] ?? null,
  upper: upperBandArr[i],
  lower: lowerBandArr[i],
  selectionId: selectionIds[i],
}));

// ---- Unique selection mapping: selectionId -> point index -------------------
const keyOf = (s: ISelectionId) => {
  const anySel = s as any;
  if (typeof anySel.getKey === "function") return anySel.getKey();
  return JSON.stringify(anySel.getSelector?.() ?? {});
};

const selectionKeyToIndex = new Map<string, number>();
selectionIds.forEach((sid, idx) => selectionKeyToIndex.set(keyOf(sid), idx));

let selectedIndexSet = new Set<number>(
  (currentSelection ?? [])
    .map((s) => selectionKeyToIndex.get(keyOf(s)))
    .filter((v): v is number => typeof v === "number")
);

const hasSelection = () => selectedIndexSet.size > 0;
const isSelectedIndex = (idx: number) => selectedIndexSet.has(idx);

// >>> Only change radius/opacity. No strokes.
const applyLocalSelectionStyles = () => {
  const selectedRadius = Math.max(markerSize * 1.5, markerSize + 2);
  const hasSel = hasSelection();
  g.selectAll<SVGCircleElement, any>(".pt")
    .attr("opacity", (d: any) => (hasSel ? (isSelectedIndex(d.i) ? 1 : 0.25) : 0.95))
    .attr("r", (d: any) =>
      hasSel ? (isSelectedIndex(d.i) ? selectedRadius : markerSize) : markerSize
    )
    .attr("stroke", "none");
};
// -----------------------------------------------------------------------------

d3.select(trendWrapper).selectAll("svg").remove();

// Use natural pixel sizes (avoid blur from scale/viewBox tricks)
const pixelWidth = width + margin.left + margin.right;
const pixelHeight = height + margin.top + margin.bottom;

const svg = d3
  .select(trendWrapper)
  .append("svg")
  .attr("width", pixelWidth)
  .attr("height", pixelHeight)
  .style("width", `${pixelWidth}px`)
  .style("height", `${pixelHeight}px`)
  .style("display", "block");

const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

// grid
if (showGrid) {
  g.append("g")
    .attr("class", "grid")
    .call(d3.axisLeft(y).ticks(5).tickSize(-width).tickFormat(() => "" as any))
    .selectAll("line")
    .attr("stroke", "rgba(0,0,0,0.1)");
}

// y axis
const yAxis = d3
  .axisLeft(y)
  .ticks(5)
  .tickSizeInner(innerTick)
  .tickSizeOuter(0)
  .tickPadding(tickPad)
  .tickFormat((d: any) => formatter.format(Number(d)));

g.append("g")
  .call(yAxis)
  .selectAll("text")
  .style("fill", trendAxisColor)
  .style("font-size", `${axisFontSize}px`)
  .style("font-family", axisFontFamily);

if (showYAxisTitle) {
  const edgeInset = 2; // small safety so it doesn't touch/clip the edge
  // Put the title almost at the outer edge of the left margin band
  const yTitleOffset =
    -(tickPad + maxYTickWidth + 12 + Math.max(0, leftTitleBand - edgeInset));

  g.append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", yTitleOffset)
    .attr("text-anchor", "middle")
    .style("dominant-baseline", "middle")
    .style("font-size", `${labelFontSize}px`)
    .style("font-family", axisFontFamily)
    .style("fill", trendAxisColor)
    .text(measureName);
}

// x axis
const xAxis = d3
  .axisBottom(x)
  .tickValues(
    x.domain().filter((d, i) => {
      const maxTicks = Math.max(2, Math.floor((width + margin.left + margin.right) / 80));
      return i % Math.ceil(n / maxTicks) === 0 || i === n - 1;
    })
  )
  .tickFormat((d: string) => d)
  .tickPadding(6);

const xg = g.append("g").attr("transform", `translate(0,${height})`).call(xAxis);

xg
  .selectAll("text")
  .attr("transform", "rotate(-30)")
  .style("text-anchor", "end")
  .style("font-size", `${axisFontSize}px`)
  .style("font-family", axisFontFamily)
  .style("fill", trendAxisColor);

// X axis title — place below ticks with explicit gap so it doesn’t hug them
if (showXAxisTitle) {
  const edgeInset = 2; // small safety so it doesn't touch/clip the edge
  // Put the title almost at the outer edge of the bottom margin band
  const xTitleY =
    height + Math.ceil(maxXRotatedHeight) + Math.max(0, bottomTitleBand - edgeInset);

  g.append("text")
    .attr("x", width / 2)
    .attr("y", xTitleY)
    .attr("text-anchor", "middle")
    .style("font-size", `${labelFontSize}px`)
    .style("font-family", axisFontFamily)
    .style("fill", trendAxisColor)
    .text(categoryName);
}


// curve + series (unchanged below this line)


        // curve + series
        const curve = d3.curveCardinal.tension(trendTension);

        if (showOutlierBands) {
          const area = d3
            .area<any>()
            .x((d: any) => x(d.category)!)
            .y0((d: any) => y(d.lower))
            .y1((d: any) => y(d.upper))
            .defined((d: any) => d.upper != null && d.lower != null)
            .curve(curve);

          g.append("path")
            .datum(data)
            .attr("d", area as any)
            .attr("fill", "rgba(100,100,100,0.05)")
            .attr("stroke", "rgba(100,100,100,0.7)")
            .attr("stroke-dasharray", "4 2");
        }

        const makeLine = (field: "raw" | "short" | "mid" | "long") =>
          d3
            .line<any>()
            .x((d: any) => x(d.category)!)
            .y((d: any) => y(d[field]))
            .defined((d: any) => d[field] != null)
            .curve(curve);

        const drawSeries = (field: "long" | "mid" | "short" | "raw", color: string, dash: string | null, strokeW: number) => {
          const line = makeLine(field);
          g.append("path")
            .datum(data)
            .attr("fill", "none")
            .attr("stroke", color)
            .attr("stroke-width", strokeW)
            .attr("stroke-dasharray", dash ?? null)
            .attr("d", line as any);
        };

        if (showTotalWindow) drawSeries("long", totalLineColor, "6 4", Math.max(1, lineWidth - 1));
        if (showMidWindow) drawSeries("mid", midLineColor, "6 4", Math.max(1, lineWidth - 1));
        if (showShortWindow) drawSeries("short", shortLineColor, "6 4", Math.max(1, lineWidth - 1));
        drawSeries("raw", trendLineColor, null, lineWidth);

        // --- Interaction overlay (add BEFORE points so circles remain clickable) ---
        const overlay = g
          .append("rect")
          .attr("class", "overlay")
          .attr("width", width)
          .attr("height", height)
          .attr("fill", "transparent")
          .style("cursor", "pointer")
          .style("pointer-events", "all");

        const hoverLine = g
          .append("line")
          .attr("class", "hoverLine")
          .attr("y1", 0)
          .attr("y2", height)
          .attr("stroke", "rgba(0,0,0,0.4)")
          .attr("stroke-width", 1)
          .attr("visibility", "hidden")
          .style("pointer-events", "none");

        const hoverCircle = g
          .append("circle")
          .attr("r", markerSize + 2)
          .attr("fill", "transparent")
          .attr("stroke", "white")
          .attr("visibility", "hidden")
          .style("pointer-events", "none");

        const xPositions = data.map((d) => x(d.category)!);
        let lastHoverIndex = -1;
        const tooltipOffset = 12;

        const showHoverAt = (mx: number) => {
          let nearestIndex = 0;
          let minDist = Infinity;
          for (let i = 0; i < xPositions.length; i++) {
            const dist = Math.abs(xPositions[i] - mx);
            if (dist < minDist) {
              minDist = dist;
              nearestIndex = i;
            }
          }

          const d = data[nearestIndex];
          const cx = xPositions[nearestIndex];
          const yValForCircle = (d.raw ?? d.short ?? d.mid ?? d.long ?? d.upper ?? d.lower) as
            | number
            | undefined;

          if (yValForCircle === undefined || yValForCircle === null || Number.isNaN(yValForCircle)) return;

          hoverLine.attr("x1", cx).attr("x2", cx).attr("visibility", "visible");

          const highlightColor =
            d.raw != null
              ? trendLineColor
              : showShortWindow && d.short != null
              ? shortLineColor
              : showMidWindow && d.mid != null
              ? midLineColor
              : showTotalWindow && d.long != null
              ? totalLineColor
              : "rgba(0,0,0,0.5)";

          hoverCircle
            .attr("cx", cx)
            .attr("cy", y(yValForCircle))
            .attr("fill", highlightColor)
            .attr("r", markerSize + 2)
            .attr("visibility", "visible");

          if (!this.tooltipService || !this.host || !this.dataView) return;
          if (nearestIndex === lastHoverIndex) return;
          lastHoverIndex = nearestIndex;

          const items: powerbi.extensibility.VisualTooltipDataItem[] = [];
          const pushIf = (label: string, val: number | null | undefined, color?: string) => {
            if (val !== null && val !== undefined && !Number.isNaN(Number(val))) {
              items.push({
                displayName: label,
                value: formatter.format(Number(val)),
                color: color ?? trendLineColor,
              } as powerbi.extensibility.VisualTooltipDataItem);
            }
          };

          items.push({
            displayName: `${categoryName}:`,
            value: `${d.category}`,
            color: undefined,
          } as powerbi.extensibility.VisualTooltipDataItem);

          pushIf(measureName, d.raw, trendLineColor);
          if (showShortWindow) pushIf("Short Avg:", d.short, shortLineColor);
          if (showMidWindow) pushIf("Mid Avg:", d.mid, midLineColor);
          if (showTotalWindow) pushIf("Long Avg:", d.long, totalLineColor);

          if (showOutlierBands) {
            pushIf("Upper Band: ", d.upper);
            pushIf("Lower Band: ", d.lower);
          }

          const wrapperRect = trendWrapper.getBoundingClientRect();
          let xCoord = Math.round(wrapperRect.left + margin.left + cx + tooltipOffset);
          let yCoord = Math.round(wrapperRect.top + margin.top + y(yValForCircle) - tooltipOffset);

          const marginEdge = 8;
          xCoord = Math.min(Math.max(marginEdge, xCoord), window.innerWidth - marginEdge);
          yCoord = Math.min(Math.max(marginEdge, yCoord), window.innerHeight - marginEdge);

          this.tooltipService.show({
            coordinates: [xCoord, yCoord],
            dataItems: items,
            identities: [],          // <-- satisfies the type and suppresses Drillthrough hint
            isTouchEvent: false,
          });
        };

        let rafId: number | null = null;

        overlay.on("mousemove", (event: any) => {
          const pt = d3.pointer(event);
          if (rafId !== null) cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(() => {
            showHoverAt(pt[0]);
            rafId = null;
          });
        });

        overlay.on("click", (event: MouseEvent) => {
          const [mx] = d3.pointer(event);
          let nearestIndex = 0;
          let minDist = Infinity;
          for (let i = 0; i < xPositions.length; i++) {
            const dist = Math.abs(xPositions[i] - mx);
            if (dist < minDist) {
              minDist = dist;
              nearestIndex = i;
            }
          }

          const multi = event.ctrlKey || event.metaKey || event.shiftKey;

          this.selectionManager.select([data[nearestIndex].selectionId], multi).then((ids: ISelectionId[]) => {
            const indices = (ids ?? [])
              .map((s) => selectionKeyToIndex.get(keyOf(s)))
              .filter((v): v is number => typeof v === "number");
            selectedIndexSet = new Set<number>(indices);
            this.persistedSelection = ids ?? [];
            applyLocalSelectionStyles();
          });

          event.stopPropagation();
        });

        overlay.on("dblclick", () => {
          this.selectionManager.clear().then(() => {
            selectedIndexSet = new Set<number>();
            this.persistedSelection = [];
            applyLocalSelectionStyles(); // will revert to baseline styling
          });
          if (this.tooltipService) {
            this.tooltipService.hide({ immediately: false, isTouchEvent: false });
          }
        });

        overlay.on("mouseout", (event: any) => {
          const related = event.relatedTarget as Element | null;
          if (!related || !related.closest || !related.closest(".trend-wrapper")) {
            hoverLine.attr("visibility", "hidden");
            hoverCircle.attr("visibility", "hidden");
            lastHoverIndex = -1;
            if (this.tooltipService) this.tooltipService.hide({ immediately: false, isTouchEvent: false });
          }
        });

        // outlier points
        if (showOutlierMarkers) {
          const outlierIdx = data.filter(
            (d: any) => d.raw != null && (d.raw > (d.upper ?? Infinity) || d.raw < (d.lower ?? -Infinity))
          );
          g
            .selectAll(".outlier")
            .data(outlierIdx)
            .enter()
            .append("circle")
            .attr("class", "outlier")
            .attr("cx", (d: any) => x(d.category)!)
            .attr("cy", (d: any) => y(d.raw))
            .attr("r", markerSize + 3)
            .attr("fill", "rgba(150,0,0,1)")
            .attr("stroke", "rgba(0,0,0,0)");
        }

        // points (above overlay)
        g
          .selectAll(".pt")
          .data(data)
          .enter()
          .append("circle")
          .attr("class", "pt")
          .attr("cx", (d: any) => x(d.category)!)
          .attr("cy", (d: any) => y(d.raw))
          .attr("r", markerSize)
          .attr("fill", trendLineColor)
          .attr("opacity", 0.95)
          .attr("stroke", "none")
          .on("click", (event: MouseEvent, d: any) => {
            const multi = event.ctrlKey || event.metaKey || event.shiftKey;
            this.selectionManager.select([d.selectionId], multi).then((ids: ISelectionId[]) => {
              const indices = (ids ?? [])
                .map((s) => selectionKeyToIndex.get(keyOf(s)))
                .filter((v): v is number => typeof v === "number");
              selectedIndexSet = new Set<number>(indices);
              this.persistedSelection = ids ?? [];
              applyLocalSelectionStyles();
            });
            event.stopPropagation();
          })
          .on("contextmenu", (event: MouseEvent, d: any) => {
            event.preventDefault();
            this.selectionManager.showContextMenu(d.selectionId, { x: event.clientX, y: event.clientY });
          });

        // initial styling
        applyLocalSelectionStyles();

        // ---- Data labels (RESTORED) ---------------------------------------------------------
if (labelShow) {
  // choose which indices to label
  const indicesToLabel: number[] = [];
  for (let i = 0; i < data.length; i++) {
    if (onlyOutliers) {
      const d = data[i];
      if (d.raw != null && (d.raw > (d.upper ?? Infinity) || d.raw < (d.lower ?? -Infinity))) {
        indicesToLabel.push(i);
      }
    } else if (i % labelEvery === 0 || i === data.length - 1) {
      indicesToLabel.push(i);
    }
  }

  const pad = 4; // background padding around text

  const labels = g.selectAll(".datalabel")
    .data(indicesToLabel.map(i => data[i]))
    .enter()
    .append("g")
    .attr("class", "datalabel")
    // place the label group slightly above the point; we will center text+rect at (0,0)
    .attr("transform", (d: any) => `translate(${x(d.category)}, ${y(d.raw) - (markerSize + 6)})`)
    .style("pointer-events", "none");

  // draw text first, centered at group origin
  const texts = labels.append("text")
    .text((d: any) => formatter.format(Number(d.raw)))
    .attr("text-anchor", "middle")
    .attr("x", 0)
    .attr("y", 0)
    .style("font-size", `${labelFontPx}px`)
    .style("font-family", "Segoe UI")
    .style("fill", labelFill)
    .style("dominant-baseline", "middle"); // center vertically

  if (labelBgOn) {
    // measure text bbox and place rect around it with padding
    labels.each(function () {
      const gThis = d3.select(this);
      const textEl = gThis.select("text").node() as SVGTextElement | null;
      if (!textEl) return;

      const bbox = textEl.getBBox();
      const rectW = bbox.width + pad * 2;
      const rectH = bbox.height + pad * 2;

      // add rect behind text, centered on (0,0)
      gThis.insert("rect", "text")
        .attr("x", -rectW / 2)
        .attr("y", -rectH / 2)
        .attr("width", rectW)
        .attr("height", rectH)
        .attr("rx", 3).attr("ry", 3)
        .attr("fill", labelBg)
        .attr("stroke", "none")
        .attr("opacity", 0.9);
    });
  }
}
        // ------------------------------------------------------------------------------------

        // Vertical window markers & right-side shading
        markers.forEach((m: any) => {
          const idx = m.index;
          if (idx < 0 || idx >= n) return;
          const cat = recentCategoriesFormatted[idx];
          const xPos = x(cat)!;

          g.append("line")
            .attr("x1", xPos)
            .attr("x2", xPos)
            .attr("y1", 0)
            .attr("y2", height)
            .attr("stroke", m.lineColor)
            .attr("stroke-width", 2)
            .style("pointer-events", "none");

          g.append("rect")
            .attr("x", xPos)
            .attr("y", 0)
            .attr("width", Math.max(0, width - xPos))
            .attr("height", height)
            .attr("fill", m.shadeColor)
            .attr("opacity", 0.12)
            .style("pointer-events", "none");
        });

      }; // end renderTrendWithD3

      // Create / invoke the D3 trend renderer
      if (showTrend) {
        const oldTrendWrapper = this.target.querySelector(".trend-wrapper");
        if (oldTrendWrapper) {
          this.target.removeChild(oldTrendWrapper);
        }

        const trendWrapper = document.createElement("div");
        trendWrapper.className = "trend-wrapper";
        trendWrapper.style.width = "100%";
        trendWrapper.style.height = "100%";
        trendWrapper.style.marginBottom = "12px";
        trendWrapper.style.position = "relative";
        this.target.prepend(trendWrapper);

        const recentCategoriesFormatted = recentCategories.map((v) => categoryFormatter.format(v as any));

        renderTrendWithD3(
          trendWrapper,
          recentCategoriesFormatted,
          recentSales,
          shortRolling,
          midRolling,
          longRolling,
          upperBand,
          lowerBand,
          this.pointSelectionIds,
          this.persistedSelection, // <-- pass persisted selection so it sticks
          {
            showDataLabels,
            outliersOnly,
            dataLabelFreq,
            dataLabelFont,
            dataLabelColor,
            showDataLabelBackground,
            dataLabelBackground
          }
        );
      } else {
        // clear any legacy chart
      }

      // END OF TREND ===================================================================================================

      // [8] Thresholds
      const A = 0.2; // Crash, Surge, Rapid Increase, Rapid Decrease
      const B = 0.1;
      const C = 0.01; // Acceleration, Deceleration
      const D = 0.02;

      // 1) Prior-week classification
      const isConsistent = Math.abs(ChangePrior) < B * avgMidPrior;
      const isCrash      = ChangePrior < -A * avgMidPrior;
      const isDrop       = ChangePrior <= -B * avgMidPrior && ChangePrior >= -A * avgMidPrior;
      const isSpike      = ChangePrior >=  B * avgMidPrior && ChangePrior <=  A * avgMidPrior;
      const isSurge      = ChangePrior >  A * avgMidPrior;

      // 2) 13-week “rate of change” classification
      const isMidConsistency  = Math.abs(pctChangeMidTrend) < B;
      const isMidDecline      = pctChangeMidTrend <= -B && pctChangeMidTrend >= -A;
      const isMidGrowth       = pctChangeMidTrend >=  B && pctChangeMidTrend <=  A;
      const isMidRapidDecline = pctChangeMidTrend <  -A;
      const isMidRapidGrowth  = pctChangeMidTrend >   A;

      // 3) 13-week “level”
      const isConsistentMidAvg = Math.abs(pctChangeMidAvg) < B;
      const isCrashMidAvg      = pctChangeMidAvg < -A;
      const isDropMidAvg       = pctChangeMidAvg <= -B && pctChangeMidAvg >= -A;
      const isSpikeMidAvg      = pctChangeMidAvg >=  B && pctChangeMidAvg <=  A;
      const isSurgeMidAvg      = pctChangeMidAvg >   A;

      // 4) 5-week “rate of change”
      const isRapidRecentAcceleration   = (pctChangePerPeriodDelta > D && pctChangePerPeriodMid > 0)
                                       || (pctChangePerPeriodDelta < -D && pctChangePerPeriodMid < 0);
      const isRecentAcceleration        = (pctChangePerPeriodDelta > C && pctChangePerPeriodDelta < D && pctChangePerPeriodMid > 0)
                                       || (pctChangePerPeriodDelta < -C && pctChangePerPeriodDelta > -D  && pctChangePerPeriodMid < 0);
      const isRecentStability           = (pctChangePerPeriodDelta <= C  && pctChangePerPeriodDelta >= -C);
      const isRecentDeceleration        =  (pctChangePerPeriodDelta < -C && pctChangePerPeriodDelta > -D && pctChangePerPeriodMid > 0)
                                       || (pctChangePerPeriodDelta > C && pctChangePerPeriodDelta < D && pctChangePerPeriodMid < 0);
      const isRapidRecentDeceleration   = (pctChangePerPeriodDelta > D && pctChangePerPeriodMid < 0)
                                       || (pctChangePerPeriodDelta < -D && pctChangePerPeriodMid > 0);

      // Current Period Class
      function getCombinedLabel(): string {
        if ((isSpike || isSurge) && (isSpikeMidAvg || isSurgeMidAvg)) return "a Spike from the Prior Period";
        if ((isSpike || isSurge) && (isDropMidAvg || isCrashMidAvg)) return "a Partial Recovery from the Prior Period";
        if ((isSpike || isSurge) && isConsistentMidAvg)               return "a Recovery from the Prior Period";
        if ((isDrop || isCrash) && (isSpikeMidAvg || isSurgeMidAvg)) return "a Partial Falloff from the Prior Period";
        if ((isDrop || isCrash) && (isDropMidAvg || isCrashMidAvg))  return "a Drop from the Prior Period";
        if ((isDrop || isCrash) && isConsistentMidAvg)               return "a Spike End from the Prior Period";
        if (isConsistent && (isSpikeMidAvg || isSurgeMidAvg))        return "Continuous with the Prior Period";
        if (isConsistent && (isDropMidAvg || isCrashMidAvg))         return "Continuous with the Prior Period";
        if (isConsistent && isConsistentMidAvg)                      return "Continuous with the Prior Period";
        return "Undefined";
      }

      const currentPeriodClass = getCombinedLabel();

      // Mid Period Class
      let midPeriodClass: string;
      if      (isMidConsistency)    midPeriodClass = " Stable Pattern";
      else if (isMidDecline)        midPeriodClass = " Decrease";
      else if (isMidRapidDecline)   midPeriodClass = " Significant Decrease";
      else if (isMidGrowth)         midPeriodClass = "n Increase";
      else if (isMidRapidGrowth)    midPeriodClass = " Significant Increase";
      else                          midPeriodClass = " Undefined";

      // Short Period Class
      let shortPeriodClass: string;
      if      (isRecentAcceleration)          shortPeriodClass = "Acceleration";
      else if (isRecentDeceleration)          shortPeriodClass = "Deceleration";
      else if (isRecentStability)             shortPeriodClass = "Continuation";
      else if (isRapidRecentAcceleration)     shortPeriodClass = "Rapid Acceleration";
      else if (isRapidRecentDeceleration)     shortPeriodClass = "Rapid Deceleration";
      else                                    shortPeriodClass = "Undefined";

      // Layout containers --------------------------------------------------------------------------------

      const targetElement = this.target as HTMLElement;
      targetElement.style.display = "flex";
      targetElement.style.flexDirection = "column";
      targetElement.style.height = "100%";
      targetElement.style.width = "100%";
      targetElement.style.overflow = "hidden";

      function createOrGetSection(this: Visual, className: string): HTMLElement {
        let el = this.target.querySelector(`.${className}`) as HTMLElement | null;
        if (!el) {
          el = document.createElement("div");
          el.className = className;
          this.target.appendChild(el);
        }
        el.style.display = "";
        return el;
      }

      // SUMMARY
      let summaryDiv: HTMLElement | null = null;
      if (showSummary) {
        summaryDiv = createOrGetSection.call(this, "summary-wrapper");
        summaryDiv.style.flexGrow = "0";
        summaryDiv.style.height = "auto";
        summaryDiv.style.overflow = "visible";
        summaryDiv.style.fontSize = this.formattingSettings.tableSettings.summaryFontSize.value + "px";
        summaryDiv.style.fontWeight = "600";
        summaryDiv.style.color = summaryFontColor;
        summaryDiv.style.textAlign = "left";
        summaryDiv.style.padding = "12px";

        while (summaryDiv.firstChild) summaryDiv.removeChild(summaryDiv.firstChild);

        const line1 = document.createElement("div");
        line1.innerText = `- The current period is ${currentPeriodClass}.`;
        const line2 = document.createElement("div");
        line2.innerText = `- The Overall Trend shows a${midPeriodClass} with recent ${shortPeriodClass}.`;

        summaryDiv.appendChild(line1);
        summaryDiv.appendChild(line2);
      } else {
        const existingSummary = targetElement.querySelector(".summary-wrapper") as HTMLElement | null;
        if (existingSummary) existingSummary.style.display = "none";
      }

      // DETAILS TABLE
      let detailsDiv: HTMLElement | null = null;
      if (showDetails) {
        detailsDiv = createOrGetSection.call(this, "details-wrapper");
        detailsDiv.style.flexGrow = "1";
        detailsDiv.style.height = "";
        detailsDiv.style.overflow = "auto";
        detailsDiv.style.padding = "12px";

        while (detailsDiv.firstChild) detailsDiv.removeChild(detailsDiv.firstChild);

        const table = document.createElement("table");
        table.style.borderCollapse = "collapse";
        table.style.width = "100%";
        table.style.fontSize = this.formattingSettings.tableSettings.tableFontSize.value + "px";

        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");
        ["Period", "Total Change", "Equation", "Classification"].forEach(text => {
          const th = document.createElement("th");
          th.innerText = text;
          th.style.padding = "6px 10px";
          th.style.border = "1px solid #ccc";
          th.style.textAlign = "center";
          headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");
        table.appendChild(tbody);

        function makeCell(text: string, monospace = false): HTMLTableCellElement {
          const td = document.createElement("td");
          td.innerText = text;
          td.style.padding = "4px 8px";
          td.style.border = "1px solid #ccc";
          td.style.textAlign = "center";
          if (monospace) td.style.fontFamily = "monospace";
          return td;
        }

        function addRow(label: string, value: number, equation: string, cls: string) {
          const row = document.createElement("tr");
          row.append(
            makeCell(label),
            makeCell(isNaN(value) ? "n/a" : `${(value * 100).toFixed(1)}%`),
            makeCell(equation, true),
            makeCell(cls)
          );
          tbody.appendChild(row);
        }

        const currentMap: Record<string, string> = {
          "a Spike from the Prior Period": "Spike",
          "a Partial Recovery from the Prior Period": "Partial Recovery",
          "a Recovery from the Prior Period": "Recovery",
          "a Partial Falloff from the Prior Period": "Partial Falloff",
          "a Drop from the Prior Period": "Drop",
          "a Spike End from the Prior Period": "Spike End",
          "Continuous with the Prior Period": "Continuous"
        };

        const midMap: Record<string, string> = {
          " Stable Pattern": "Stable Pattern",
          " Decrease": "Decrease",
          " Significant Decrease": "Significant Decrease",
          "n Increase": "Increase",
          " Significant Increase": "Significant Increase",
          " Undefined": "Undefined"
        };

        const simpleCurrent = currentMap[currentPeriodClass] || "Undefined";
        const simpleMid = midMap[midPeriodClass] || midPeriodClass.trim();
        const simpleShort = shortPeriodClass;

        addRow(
          "Current Period",
          pctChangePrior,
          `(${formatter.format(finalValue)} – ${formatter.format(priorValue)}) / ${formatter.format(priorValue)}`,
          simpleCurrent
        );
        addRow(
          "Short Period",
          pctChangeShortTrend,
          `(${formatter.format(avgShort)} – ${formatter.format(avgShortStart)}) / ${formatter.format(avgShortStart)}`,
          simpleShort
        );
        addRow(
          "Mid Period",
          pctChangeMidTrend,
          `(${formatter.format(avgMid)} – ${formatter.format(avgMidStart)}) / ${formatter.format(avgMidStart)}`,
          simpleMid
        );

        detailsDiv.appendChild(table);
      } else {
        const existingDetails = targetElement.querySelector(".details-wrapper") as HTMLElement | null;
        if (existingDetails) existingDetails.style.display = "none";
      }

      // OUTLIERS TABLE
      let outlierDiv: HTMLElement | null = null;
      if (showOutliers) {
        outlierDiv = createOrGetSection.call(this, "outlier-wrapper");
        outlierDiv.style.flexGrow = "1";
        outlierDiv.style.height = "";
        outlierDiv.style.overflow = "hidden";
        outlierDiv.style.display = "flex";
        outlierDiv.style.flexDirection = "column";
        outlierDiv.style.borderTop = "1px solid #ccc";

        let scrollContainer = outlierDiv.querySelector(".scroll-container") as HTMLElement | null;
        if (!scrollContainer) {
          scrollContainer = document.createElement("div");
          scrollContainer.className = "scroll-container";
          outlierDiv.appendChild(scrollContainer);
        }
        scrollContainer.style.flex = "1 1 auto";
        scrollContainer.style.minHeight = "0";
        scrollContainer.style.minWidth = "0";
        scrollContainer.style.overflow = "auto";
        scrollContainer.style.padding = "0 12px";

        let outlierTable = scrollContainer.querySelector("table");
        if (!outlierTable) {
          outlierTable = document.createElement("table");
          scrollContainer.appendChild(outlierTable);
        }

        outlierTable.style.borderCollapse = "collapse";
        outlierTable.style.width = "100%";
        outlierTable.style.fontSize = this.formattingSettings.tableSettings.tableFontSize.value + "px";

        while (outlierTable.firstChild) outlierTable.removeChild(outlierTable.firstChild);

        const outlierThead = document.createElement("thead");
        const outlierHeader = document.createElement("tr");
        ["Outliers", "Variance from Avg", "Variance % from Avg", "Stdevs from Mean"].forEach(text => {
          const th = document.createElement("th");
          th.innerText = text;
          th.style.padding = "6px 10px";
          th.style.border = "1px solid #ccc";
          th.style.textAlign = "center";
          outlierHeader.appendChild(th);
        });
        outlierThead.appendChild(outlierHeader);
        outlierTable.appendChild(outlierThead);

        const outlierTbody = document.createElement("tbody");
        outlierTable.appendChild(outlierTbody);

        function makeCell(text: string, monospace = false) {
          const td = document.createElement("td");
          td.innerText = text;
          td.style.padding = "4px 8px";
          td.style.border = "1px solid #ccc";
          td.style.textAlign = "center";
          if (monospace) td.style.fontFamily = "monospace";
          return td;
        }
        function addOutlierRow(period: string, change: number, pctChange: number, stdevs: number) {
          const row = document.createElement("tr");
          row.append(
            makeCell(period),
            makeCell(formatter.format(change)),
            makeCell((pctChange * 100).toFixed(1) + "%"),
            makeCell(stdevs.toFixed(3))
          );
          outlierTbody.appendChild(row);
        }

        const outlierIndices = recentSales.map((value, i) =>
          value > upperBand[i] || value < lowerBand[i] ? i : null
        ).filter(i => i !== null) as number[];

        outlierIndices.forEach(i => {
          addOutlierRow(
            formatDate(recentCategories[i]),
            rollingDiff[i] ?? 0,
            rollingPctDiff[i] ?? 0,
            stdevsFromMean[i] ?? 0
          );
        });
      } else {
        const existingOutlier = targetElement.querySelector(".outlier-wrapper") as HTMLElement | null;
        if (existingOutlier) existingOutlier.style.display = "none";
      }

      // Finally, set flex container styles on this.target to stack visible sections vertically
      targetElement.style.display = "flex";
      targetElement.style.flexDirection = "column";
      targetElement.style.height = "100%";
      targetElement.style.width = "100%";
      targetElement.style.overflow = "hidden";

      // Reset flexGrow and display for sections based on visibility
      [
        { el: summaryDiv, show: showSummary, grow: 0 },
        { el: detailsDiv, show: showDetails, grow: 1 },
        { el: outlierDiv, show: showOutliers, grow: 1 }
      ].forEach(({ el, show, grow }) => {
        if (el) {
          el.style.display = show ? "flex" : "none";
          el.style.flexGrow = show ? grow.toString() : "0";
          el.style.minHeight = "0";
          el.style.minWidth = "0";
          el.style.flexDirection = "column";
          el.style.overflow = "auto";
        }
      });
    } finally {
      // finished rendering event
      this.events?.renderingFinished(options);
    }
  } 

  // [9] Formatting Model
  private createMessage(text: string): HTMLElement {
    const div = document.createElement("div");
    div.innerText = text;
    div.style.color = "#a00";
    div.style.marginBottom = "8px";
    return div;
  }

  public getFormattingModel(): any {
    return this.formattingSettingsService.buildFormattingModel(this.formattingSettings);
  }
}  // ←– close class Visual
