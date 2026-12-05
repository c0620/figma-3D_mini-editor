import type { LinkedRenderNode, PluginRenderNode } from "@shared/types";
import type { RenderOptions } from "./render";
import type { SceneCamera } from "./scene";

export enum ImportTypes {
  device = "deviceI",
  figma = "figmaI",
  library = "libraryI",
  fastImport = "figmaFI",
}

export enum ExportTypes {
  device = "deviceE",
  figma = "figmaE",
}

export type DeviceImportFormat = "OBJ" | "FBX" | "GLB" | "GLTF";
export type DeviceExportFormat = "PNG" | "OBJ" | "GLTF";

export type FigmaLinkedImportFormat = "FigmaLinked";
export type FigmaExportFormat = "PNG" | FigmaLinkedImportFormat;

export interface FileOptions {
  appendTextures: boolean;
  onlyVisible: boolean;
  file: boolean;
}

export interface FigmaOptions {
  linkedRender: boolean;
  overwriteRenders: boolean;
  framesToUpdate: PluginRenderNode[];
}

export type ExportOptions = {
  renderOptions: RenderOptions;
  fileOptions: FileOptions;
  figmaOptions: FigmaOptions;
};

export type DeviceExportResults = {
  png: Blob | undefined;
  glb: Blob | undefined;
  zip: Blob | undefined;
};

export type FigmaExportResults = {
  success: boolean;
};

export type UploadAction = "LoadScene" | "AddScene";

export type ImportSceneRequest =
  | {
      source: ImportTypes.device;
      type: DeviceImportFormat;
      input: File;
      intent: UploadAction;
    }
  | {
      source: ImportTypes.figma;
      frame: LinkedRenderNode;
      intent: UploadAction;
    }
  | {
      source: ImportTypes.library;
      assetId: string;
    };

export type ExportSceneResults = {
  [ExportTypes.device]: DeviceExportResults;
  [ExportTypes.figma]: FigmaExportResults;
};

export type ExportSceneRequests = {
  [K in keyof ExportSceneResults]: {
    to: K;
    format: ExportOptions;
  };
};

export type FigmaFrame = { id: string; camera: SceneCamera };
