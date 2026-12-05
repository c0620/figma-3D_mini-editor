import { NotificationService } from "../services/alert/notificationService";
import { SceneAnalyzer } from "../services/sceneAnalyzerService";
import { RenderService } from "../render/renderService";
import { AssetCatalogService } from "../library/assetCatalogService";
import { DeviceImportExportService } from "./deviceImportExportService";
import type { ObjectID } from "@/types/scene";

import { OperationContext } from "@/services/alert/operationContext";
import { AppError, CancelError, ErrorCode } from "@/outcomes/errors";
import {
  ExportTypes,
  ImportTypes,
  type DeviceExportResults,
  type ExportSceneRequests,
  type ExportSceneResults,
  type FigmaOptions,
  type ImportSceneRequest,
} from "@/types/io";
import type { TextureService } from "./textureService";
import JSZip from "jszip";
import type { FigmaImportExportService } from "./figmaImportExportService";
import {
  type LinkedRenderNode,
  type PlainRenderNode,
  type PluginRenderNode,
} from "@shared/types";

export class SceneTransferFacade {
  deviceIO: DeviceImportExportService;
  figmaIO: FigmaImportExportService;
  textureService: TextureService;
  renderService: RenderService;
  analyzer: SceneAnalyzer;
  notifications: NotificationService;
  assetCatalog: AssetCatalogService;
  lastImportTask: OperationContext | null = null;
  lastExportTasks: OperationContext[] = [];

  constructor(
    deviceIO: DeviceImportExportService,
    figmaIO: FigmaImportExportService,
    textureService: TextureService,
    renderService: RenderService,
    analyzer: SceneAnalyzer,
    notifications: NotificationService,
    assetCatalog: AssetCatalogService
  ) {
    this.deviceIO = deviceIO;
    this.figmaIO = figmaIO;
    this.textureService = textureService;
    this.renderService = renderService;
    this.analyzer = analyzer;
    this.notifications = notifications;
    this.assetCatalog = assetCatalog;
  }
  private cacheOperation<T>(operation: () => T): () => Promise<T> {
    let cache: undefined | T = undefined;

    return async () => {
      if (cache === undefined) {
        cache = await operation();
      }
      return cache;
    };
  }

  private async renderUpdater(
    options: FigmaOptions,
    updatePlain: (node: PlainRenderNode) => Promise<void>,
    overwritePlain: (node: PlainRenderNode) => Promise<void>,
    updateLinked: (node: LinkedRenderNode) => Promise<void>,
    overwriteLinked: (node: LinkedRenderNode) => Promise<void>
  ): Promise<(node: PluginRenderNode) => Promise<void>> {
    const processPlain = options.overwriteRenders
      ? overwritePlain
      : updatePlain;
    const processLinked = options.overwriteRenders
      ? overwriteLinked
      : updateLinked;

    return async (node) => {
      this.figmaIO.isLinkedRenderNode(node)
        ? await processLinked(node)
        : await processPlain(node);
    };
  }

  readonly getFigmaImportCandidates = async (): Promise<
    LinkedRenderNode[] | undefined
  > => {
    try {
      const candidates = await this.figmaIO.getLinkedForImport();
      return candidates;
    } catch (e) {
      if (e instanceof AppError) this.notifications.push(e, "");
      else console.error(e);
    }
  };

  readonly getPreviousRenderNodes = (): PluginRenderNode[] => {
    return Array.from(this.figmaIO.previousRenders.values());
  };

  readonly exportScene = async <R extends ExportSceneRequests[ExportTypes]>(
    request: R
  ): Promise<ExportSceneResults[R["to"]] | undefined> => {
    const context = new OperationContext(request.to, this.notifications);
    this.abortPreviousTask(context);

    const renderO = request.format.renderOptions;
    const fileO = request.format.fileOptions;
    const figmaO = request.format.figmaOptions;

    const getCurrentPNG = this.cacheOperation(() =>
      this.renderService.exportRender(renderO)
    );
    const getCurrentSceneFile = this.cacheOperation(() =>
      this.deviceIO.exportToDevice(fileO.onlyVisible)
    );
    const getCurrentSceneArray = this.cacheOperation(() =>
      this.figmaIO.getSceneArray()
    );
    const getTextures = this.cacheOperation(() =>
      this.textureService.collectTextures()
    );

    const renderSize: [number, number] = [renderO.width, renderO.height];

    try {
      if (request.to == ExportTypes.device) {
        const output: DeviceExportResults = {
          png: undefined,
          glb: undefined,
          zip: undefined,
        };

        if (renderO.render) {
          output.png = await getCurrentPNG();
        }
        if (fileO.file) {
          output.glb = await getCurrentSceneFile();
        }
        if (fileO.appendTextures) {
          const textures = await getTextures();
          if (textures) {
            const zip = new JSZip();
            textures.forEach((texture) => {
              const content = texture.bytes;
              zip.file(`${texture.name}.png`, content, { binary: true });
            });
            output.zip = await zip.generateAsync({ type: "blob" });
          }
        }
        if (!output.glb && !output.png && !output.zip) {
          throw new AppError(
            ErrorCode.UnsupportedExportFormat,
            `Unsupported export format`
          );
        }
        if (context.isAborted()) throw new CancelError("Context was aborted");
        return output as unknown as ExportSceneResults[R["to"]];
      }

      if (request.to == ExportTypes.figma) {
        if (renderO.render) {
          if (figmaO.linkedRender) {
            const textures = await getTextures();

            await this.figmaIO.exportLinkedRender({
              blobPNG: await getCurrentPNG(),
              sizePNG: [renderO.width, renderO.height],
              arrayScene: await getCurrentSceneArray(),
              textures,
            });
          } else {
            await this.figmaIO.exportPlainRender(
              await getCurrentPNG(),
              renderSize
            );
          }
        }

        const frames = figmaO.framesToUpdate;

        const updatePlain = async (node: PluginRenderNode) => {
          const frameCamera = this.figmaIO.getCameraFromFigmaData(node);
          const framePng = await this.renderService.exportRender(
            renderO,
            frameCamera
          );
          await this.figmaIO.exportPlainRender(framePng, renderSize, node);
        };

        const overwritePlain = async (node: PluginRenderNode) => {
          await this.figmaIO.exportPlainRender(
            await getCurrentPNG(),
            renderSize,
            node
          );
        };

        const updateLinked = async (node: LinkedRenderNode) => {
          const frameCamera = this.figmaIO.getCameraFromFigmaData(node);
          const framePng = await this.renderService.exportRender(
            renderO,
            frameCamera
          );

          const textures = await getTextures();

          await this.figmaIO.exportLinkedRender({
            blobPNG: framePng,
            sizePNG: renderSize,
            arrayScene: await getCurrentSceneArray(),
            camera: frameCamera,
            textures,
            frameID: node.nodeID,
            sectionID: node.nodeData.textureSectionID,
            replaceAllTextures: true,
          });
        };

        const overwriteLinked = async (node: LinkedRenderNode) => {
          const textures = await getTextures();

          await this.figmaIO.exportLinkedRender({
            blobPNG: await getCurrentPNG(),
            sizePNG: [renderO.width, renderO.height],
            arrayScene: await getCurrentSceneArray(),
            textures,
            frameID: node.nodeID,
            sectionID: node.nodeData.textureSectionID,
            replaceAllTextures: true,
          });
        };

        const frameUpdater = await this.renderUpdater(
          figmaO,
          updatePlain,
          overwritePlain,
          updateLinked,
          overwriteLinked
        );

        if (frames && frames.length !== 0) {
          for (const frame of frames) {
            await frameUpdater(frame);
          }
        }

        if (context.isAborted()) throw new CancelError("Context was aborted");
        return { success: true } as unknown as ExportSceneResults[R["to"]];
      }
    } catch (error) {
      if (error instanceof AppError) {
        this.notifications.push(error, context.id);
      } else if (error instanceof CancelError) return;
      else console.error(error);
    }
  };

  private abortPreviousTask(context: OperationContext) {
    if (this.lastImportTask?.ofType == context.ofType) {
      this.lastImportTask.abort();
    }
    this.lastImportTask = context;
  }

  readonly fastImportFigma = async () => {
    const context = new OperationContext(
      ImportTypes.fastImport,
      this.notifications
    );
    this.abortPreviousTask(context);

    try {
      const fastImportNode = await this.figmaIO.checkForFastLoad();
      if (!fastImportNode) {
        this.figmaIO.endFastLoad();
        return;
      }

      if (context.isAborted()) throw new CancelError("Context was aborted");

      const result = await this.importScene({
        source: ImportTypes.figma,
        frame: fastImportNode,
        intent: "LoadScene",
      });

      this.figmaIO.endFastLoad();

      return result;
    } catch (error) {
      this.figmaIO.endFastLoad();

      if (error instanceof AppError) this.notifications.push(error, context.id);
      else console.error(error);
    }
  };

  readonly importScene = async (
    request: ImportSceneRequest
  ): Promise<ObjectID | undefined> => {
    const context = new OperationContext(request.source, this.notifications);
    this.abortPreviousTask(context);

    try {
      let importResult;

      switch (request.source) {
        case ImportTypes.device: {
          const data =
            request.input instanceof File
              ? await request.input.arrayBuffer()
              : request.input;

          const result =
            request.intent === "LoadScene"
              ? await this.deviceIO.importFromDevice(
                  request.type,
                  data,
                  context,
                  request.input.name
                )
              : await this.deviceIO.addFromDevice(request.type, data, context);

          if (!context.isAborted()) {
            context.pushLogs();
          }

          importResult = context.isAborted() ? undefined : result?.id;
          break;
        }
        case ImportTypes.figma: {
          const result = await this.figmaIO.importFromLinkedRender(
            request.frame,
            context
          );

          if (!context.isAborted()) {
            context.pushLogs();
          }

          importResult = context.isAborted() ? undefined : result?.id;
          break;
        }
        case ImportTypes.library: {
          void request.assetId;
          throw new Error(
            "SceneTransferFacade.importScene: library is not implemented"
          );
        }
      }

      await this.figmaIO.getInitialPreviousRenders();

      return importResult;
    } catch (error) {
      if (error instanceof AppError) {
        this.notifications.push(error, context.id);
      } else if (error instanceof CancelError) return;
      else console.error(error);
    }
  };
}
