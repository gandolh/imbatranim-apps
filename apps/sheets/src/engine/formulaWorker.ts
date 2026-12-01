import { createUniver, LocaleType } from "@univerjs/presets";
import { UniverSheetsCoreWorkerPreset } from "@univerjs/preset-sheets-core/worker";

createUniver({
  locale: LocaleType.EN_US,
  presets: [UniverSheetsCoreWorkerPreset()],
});
