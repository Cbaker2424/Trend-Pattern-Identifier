"use strict";

import { formattingSettings } from "powerbi-visuals-utils-formattingmodel";
import powerbi from "powerbi-visuals-api";

import FormattingSettingsCard  = formattingSettings.SimpleCard;
import FormattingSettingsSlice = formattingSettings.Slice;
import FormattingSettingsModel = formattingSettings.Model;
import NumUpDown               = formattingSettings.NumUpDown;
import ToggleSwitch            = formattingSettings.ToggleSwitch;
import ColorPicker             = formattingSettings.ColorPicker;

/** helper to pull values out of DataView */
function populate(model: any, objects?: powerbi.DataViewObjects) {
  if (!objects) return;
  model.cards.forEach((card: any) => {
    card.slices.forEach((slice: any) => {
      const obj = (objects as any)[card.name];
      if (obj && obj.hasOwnProperty(slice.name)) {
        slice.value = obj[slice.name];
      }
    });
  });
}

/** helper to serialize your cards back to Power BI */
function serialize(model: any): powerbi.visuals.FormattingModel {
  return {
    cards: model.cards.map((card: any) => ({
      name:        card.name,
      displayName: card.displayName,
      slices:      card.slices.map((s: any) => ({
        name:        s.name,
        displayName: s.displayName,
        description: s.description,
        value:       s.value
      }))
    }))
  };
}

/* ─────────────────────────────────────────────────────────────────
 * Display (show-only toggles)
 * ───────────────────────────────────────────────────────────────── */
class DisplayCard extends FormattingSettingsCard {
public showTrend = new ToggleSwitch({name:        "showTrend",displayName: "Show Trend",value:       true,description: "Trend will override summary"});
public showSummary = new ToggleSwitch({ name: "showSummary", displayName: "Show Summary", value: false });
public showPeriods = new ToggleSwitch({ name: "showPeriods", displayName: "Show Periods", value: false });
public showDetails   = new ToggleSwitch({ name: "showDetails", displayName: "Show Details", value: false });
public showOutliers  = new ToggleSwitch({ name: "showOutliers", displayName: "Show Outliers", value: false })

  // If you want to keep this card “show-only”, leave other toggles elsewhere.
  // (You can move customTooltip here later if you prefer.)
  public name        = "display";
  public displayName = "Display";
  public slices: FormattingSettingsSlice[] = [
    this.showTrend,
    this.showPeriods,
    this.showSummary,
    this.showDetails,
    this.showOutliers
  ];
}

/* ─────────────────────────────────────────────────────────────────
 * Time Segments (windows + trend/segment styling)
 * ───────────────────────────────────────────────────────────────── */
class TimeSegmentsCard extends FormattingSettingsCard {
  public shortWindow = new NumUpDown({ name: "shortWindow", displayName: "Short Window (periods)", value: 5 });
  public midWindow   = new NumUpDown({ name: "midWindow",   displayName: "Mid Window (periods)",   value: 13 });
  public longWindow  = new NumUpDown({ name: "longWindow",  displayName: "Long Window (periods)",  value: 20 });
  public totalWindow = new NumUpDown({ name: "totalWindow", displayName: "Total Window (periods)", value: 40 });

  public name        = "timeSegments";
  public displayName = "Time Segments";
  public slices: FormattingSettingsSlice[] = [
    this.totalWindow,
    this.longWindow,
    this.midWindow,
    this.shortWindow
  ];
}
//Trend Settings
class TrendSettingsCard extends FormattingSettingsCard {

  public trendLineColor = new ColorPicker({
    name: "trendLineColor", displayName: "Trend Line Color", value: { value: "#0064C8" }
  });
  public lineWidth = new NumUpDown({ name: "lineWidth", displayName: "Line Thickness", value: 3 });
  public trendTension = new NumUpDown({
    name: "trendTension", displayName: "Trend Tension", value: 5, description: "Enter a value between 0 and 10"
  });

  public showTotalMarker = new ToggleSwitch({ name: "showTotalMarker", displayName: "Show Total Average", value: true });
  public totalMarkerLineColor = new ColorPicker({
    name: "totalMarkerLineColor", displayName: "Total Average Line Color", value: { value: "#018a8fff" }
  });

  public showMidMarker = new ToggleSwitch({ name: "showMidMarker", displayName: "Show Mid Average", value: true });
  public midMarkerLineColor = new ColorPicker({
    name: "midMarkerLineColor", displayName: "Mid Average Line Color", value: { value: "#006400" }
  });

  public showShortMarker = new ToggleSwitch({ name: "showShortMarker", displayName: "Show Short Average", value: true });
  public shortMarkerLineColor = new ColorPicker({
    name: "shortMarkerLineColor", displayName: "Short Average Line Color", value: { value: "#757500" }
  });

  public markerSize = new NumUpDown({ name: "markerSize", displayName: "Data Marker Size", value: 2 });

  public name        = "trendSettings";
  public displayName = "Trend Settings";
  public slices: FormattingSettingsSlice[] = [
    this.showTotalMarker,
    this.showMidMarker,
    this.showShortMarker,
    this.trendLineColor,
    this.totalMarkerLineColor,
    this.midMarkerLineColor,
    this.shortMarkerLineColor,
    this.lineWidth,
    this.trendTension,
    this.markerSize
  ];
}

/* ─────────────────────────────────────────────────────────────────
 * Axis (grid, range, fonts, axis color, tooltip toggle if desired)
 * ───────────────────────────────────────────────────────────────── */
class AxisCard extends FormattingSettingsCard {
  public showGrid   = new ToggleSwitch({ name: "showGrid",   displayName: "Gridlines", value: false });

  public autoMinY   = new ToggleSwitch({ name: "autoMinY",   displayName: "Auto Y-Axis Min", value: true });
  public minY       = new NumUpDown    ({ name: "minY",      displayName: "Y-Axis Min", value: 0 });

  public autoMaxY   = new ToggleSwitch({ name: "autoMaxY",   displayName: "Auto Y-Axis Max", value: true });
  public maxY       = new NumUpDown    ({ name: "maxY",      displayName: "Y-Axis Max", value: null });

  public axisFontSize  = new NumUpDown({ name: "axisFontSize",  displayName: "Axis Font Size", value: 14 });
  public labelFontSize = new NumUpDown({ name: "labelFontSize", displayName: "Label Font Size", value: 16 });
  public showXAxisTitle = new ToggleSwitch({ name: "showXAxisTitle", displayName: "Show X-Axis Title", value: true });
  public showYAxisTitle = new ToggleSwitch({ name: "showYAxisTitle", displayName: "Show Y-Axis Title", value: true });
  public trendAxisColor = new ColorPicker({
    name: "trendAxisColor", displayName: "Axis Color", value: { value: "#000000" }
  });

  // If you don't want this here, move it to Display. It affects visual behavior.
  public customTooltip = new ToggleSwitch({
    name: "customTooltip",
    displayName: "Use Custom Tooltip",
    value: false,
    description: "Allows use of Report Page Tooltips"
  });

  public name        = "axis";
  public displayName = "Axis";
  public slices: FormattingSettingsSlice[] = [
    this.showGrid,
    this.autoMinY,
    this.autoMaxY,
    this.showYAxisTitle,
    this.showXAxisTitle,
    this.minY,
    this.maxY,
    this.axisFontSize,
    this.labelFontSize,
    this.trendAxisColor,
    this.customTooltip
  ];
}

/* ─────────────────────────────────────────────────────────────────
 * Outliers (band toggle + stdev)
 * ───────────────────────────────────────────────────────────────── */
class OutliersCard extends FormattingSettingsCard {
  public showOutlierBands = new ToggleSwitch({
    name: "showOutlierBands", displayName: "Outliers Bands", value: true
  });
  public showOutlierMarkers = new ToggleSwitch({
    name: "showOutlierMarkers", displayName: "Outlier Markers", value: true
  });
  public stdevValue = new NumUpDown({
    name: "stdevValue", displayName: "Outlier Stdev", value: 3, description: "Enter a value between 1 and 3"
  });

  public name        = "outliers";
  public displayName = "Outliers";
  public slices: FormattingSettingsSlice[] = [
    this.showOutlierBands,
    this.showOutlierMarkers,
    this.stdevValue
  ];
}

/* ─────────────────────────────────────────────────────────────────
 * Data Labels
 * ───────────────────────────────────────────────────────────────── */
class DataLabelsCard extends FormattingSettingsCard {
  public showDataLabels = new ToggleSwitch({
    name: "showDataLabels", displayName: "Data Labels", value: false
  });
    public outliersOnly = new ToggleSwitch({
    name: "outliersOnly", displayName: "Outliers Only", value: false
  });
  public dataLabelFreq = new NumUpDown({
    name: "dataLabelFreq", displayName: "Label Frequency", value: 1
  });
  public dataLabelFont = new NumUpDown({
    name: "dataLabelFont", displayName: "Data Label Font Size", value: 12
  });
  public dataLabelColor = new ColorPicker({
    name: "dataLabelColor", displayName: "Data Label Color", value: { value: "#ffffffff" }
  });
  public showDataLabelBackground = new ToggleSwitch({
    name: "showDataLabelBackground", displayName: "Data Label Background", value: true
  });
  public dataLabelBackground = new ColorPicker({
    name: "dataLabelBackground", displayName: "Data Label Background", value: { value: "#808080cc" }
  });

  public name        = "dataLabels";
  public displayName = "Data Labels";
  public slices: FormattingSettingsSlice[] = [
    this.showDataLabels,
    this.outliersOnly,
    this.dataLabelFreq,
    this.dataLabelFont,
    this.dataLabelColor,
    this.showDataLabelBackground,
    this.dataLabelBackground
  ];
}

/* ─────────────────────────────────────────────────────────────────
 * Table Settings (kept as your original separate card)
 * ───────────────────────────────────────────────────────────────── */
class TableSettingsCard extends FormattingSettingsCard {
  // Summary
  public summaryFontSize = new NumUpDown({ name: "summaryFontSize", displayName: "Summary Font Size", value: 16 });
  public summaryFontColor = new ColorPicker({
    name: "summaryFontColor", displayName: "Summary Font Color", value: { value: "#000000" }
  });

  public periodFontSize = new NumUpDown({ name: "periodFontSize", displayName: "Periods Font Size", value: 16 });
  public periodFontColor = new ColorPicker({
    name: "periodFontColor", displayName: "Period Font Color", value: { value: "#000000" }
  });

  // Table details
  public tableFontSize = new NumUpDown({ name: "tableFontSize", displayName: "Table Font Size", value: 16 });

  public name        = "tableSettings";
  public displayName = "Table Settings";
  public slices: FormattingSettingsSlice[] = [

    this.summaryFontSize,
    this.summaryFontColor,
    this.periodFontSize,
    this.periodFontColor,
    this.tableFontSize
  ];
}

/* ─────────────────────────────────────────────────────────────────
 * Model
 * ───────────────────────────────────────────────────────────────── */
export class VisualFormattingSettingsModel extends FormattingSettingsModel {
  public display       = new DisplayCard();
  public timeSegments  = new TimeSegmentsCard();
public trendSettings  = new TrendSettingsCard();
  public axis          = new AxisCard();
  public outliers      = new OutliersCard();
  public dataLabels    = new DataLabelsCard();
  public tableSettings = new TableSettingsCard();

  public cards = [
    this.display,
    this.timeSegments,
    this.trendSettings,
    this.axis,
    this.outliers,
    this.dataLabels,
    this.tableSettings
  ];

  /** read incoming DataView objects into your cards */
  static parse(dataView: powerbi.DataView): VisualFormattingSettingsModel {
    const model = new VisualFormattingSettingsModel();
    if (dataView?.metadata?.objects) {
      populate(model, dataView.metadata.objects);
    }
    return model;
  }

  /** hand back to Power BI */
  toFormattingModel(): powerbi.visuals.FormattingModel {
    return serialize(this);
  }
}
