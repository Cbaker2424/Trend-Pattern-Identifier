import { formattingSettings } from "powerbi-visuals-utils-formattingmodel";
import powerbi from "powerbi-visuals-api";
import FormattingSettingsCard = formattingSettings.SimpleCard;
import FormattingSettingsSlice = formattingSettings.Slice;
import FormattingSettingsModel = formattingSettings.Model;
declare class DisplayCard extends FormattingSettingsCard {
    showTrend: formattingSettings.ToggleSwitch;
    showSummary: formattingSettings.ToggleSwitch;
    showPeriods: formattingSettings.ToggleSwitch;
    showDetails: formattingSettings.ToggleSwitch;
    showOutliers: formattingSettings.ToggleSwitch;
    name: string;
    displayName: string;
    slices: FormattingSettingsSlice[];
}
declare class TimeSegmentsCard extends FormattingSettingsCard {
    shortWindow: formattingSettings.NumUpDown;
    midWindow: formattingSettings.NumUpDown;
    longWindow: formattingSettings.NumUpDown;
    totalWindow: formattingSettings.NumUpDown;
    name: string;
    displayName: string;
    slices: FormattingSettingsSlice[];
}
declare class TrendSettingsCard extends FormattingSettingsCard {
    trendLineColor: formattingSettings.ColorPicker;
    lineWidth: formattingSettings.NumUpDown;
    trendTension: formattingSettings.NumUpDown;
    showTotalMarker: formattingSettings.ToggleSwitch;
    totalMarkerLineColor: formattingSettings.ColorPicker;
    showMidMarker: formattingSettings.ToggleSwitch;
    midMarkerLineColor: formattingSettings.ColorPicker;
    showShortMarker: formattingSettings.ToggleSwitch;
    shortMarkerLineColor: formattingSettings.ColorPicker;
    markerSize: formattingSettings.NumUpDown;
    name: string;
    displayName: string;
    slices: FormattingSettingsSlice[];
}
declare class AxisCard extends FormattingSettingsCard {
    showGrid: formattingSettings.ToggleSwitch;
    autoMinY: formattingSettings.ToggleSwitch;
    minY: formattingSettings.NumUpDown;
    autoMaxY: formattingSettings.ToggleSwitch;
    maxY: formattingSettings.NumUpDown;
    axisFontSize: formattingSettings.NumUpDown;
    labelFontSize: formattingSettings.NumUpDown;
    showXAxisTitle: formattingSettings.ToggleSwitch;
    showYAxisTitle: formattingSettings.ToggleSwitch;
    trendAxisColor: formattingSettings.ColorPicker;
    customTooltip: formattingSettings.ToggleSwitch;
    name: string;
    displayName: string;
    slices: FormattingSettingsSlice[];
}
declare class OutliersCard extends FormattingSettingsCard {
    showOutlierBands: formattingSettings.ToggleSwitch;
    showOutlierMarkers: formattingSettings.ToggleSwitch;
    stdevValue: formattingSettings.NumUpDown;
    name: string;
    displayName: string;
    slices: FormattingSettingsSlice[];
}
declare class DataLabelsCard extends FormattingSettingsCard {
    showDataLabels: formattingSettings.ToggleSwitch;
    outliersOnly: formattingSettings.ToggleSwitch;
    dataLabelFreq: formattingSettings.NumUpDown;
    dataLabelFont: formattingSettings.NumUpDown;
    dataLabelColor: formattingSettings.ColorPicker;
    showDataLabelBackground: formattingSettings.ToggleSwitch;
    dataLabelBackground: formattingSettings.ColorPicker;
    name: string;
    displayName: string;
    slices: FormattingSettingsSlice[];
}
declare class TableSettingsCard extends FormattingSettingsCard {
    summaryFontSize: formattingSettings.NumUpDown;
    summaryFontColor: formattingSettings.ColorPicker;
    periodFontSize: formattingSettings.NumUpDown;
    periodFontColor: formattingSettings.ColorPicker;
    tableFontSize: formattingSettings.NumUpDown;
    name: string;
    displayName: string;
    slices: FormattingSettingsSlice[];
}
export declare class VisualFormattingSettingsModel extends FormattingSettingsModel {
    display: DisplayCard;
    timeSegments: TimeSegmentsCard;
    trendSettings: TrendSettingsCard;
    axis: AxisCard;
    outliers: OutliersCard;
    dataLabels: DataLabelsCard;
    tableSettings: TableSettingsCard;
    cards: (DisplayCard | TimeSegmentsCard | TrendSettingsCard | AxisCard | OutliersCard | DataLabelsCard | TableSettingsCard)[];
    /** read incoming DataView objects into your cards */
    static parse(dataView: powerbi.DataView): VisualFormattingSettingsModel;
    /** hand back to Power BI */
    toFormattingModel(): powerbi.visuals.FormattingModel;
}
export {};
