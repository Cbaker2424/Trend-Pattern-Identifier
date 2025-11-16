import powerbi from "powerbi-visuals-api";
import "./../style/visual.less";
import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
export declare class Visual implements IVisual {
    private selectionManager;
    private pointSelectionIds;
    private persistedSelection;
    private host;
    private dataView;
    private tooltipService;
    private target;
    private formattingSettings;
    private formattingSettingsService;
    private events;
    constructor(options: VisualConstructorOptions);
    private clearContainer;
    update(options: VisualUpdateOptions): void;
    private createMessage;
    getFormattingModel(): any;
}
