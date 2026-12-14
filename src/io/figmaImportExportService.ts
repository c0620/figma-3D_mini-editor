import type { SceneStorage } from "@/store/sceneStorage";
import type { SceneEncoder } from "./sceneEncoder";
import type { FigmaHandler } from "@/figma/figmaHandler";
import {
  FigmaAPITypes,
  PlainRenderDataKeys,
  PluginNodeType,
  type PluginRenderNode,
  LinkedRenderDataKeys,
  type LinkedRenderNode,
  type PluginTexture,
  type TextureNode,
} from "@shared/types";
import type { SceneCamera } from "@/types/scene";

import type { OperationContext } from "@/services/alert/operationContext";
import { threeAssetRegistry } from "@/store/threeAssetRegistry";
import { AppError, ErrorCode } from "@/outcomes/errors";

type ExportLinkedRenderParams = {
  blobPNG: Blob;
  sizePNG: [number, number];
  arrayScene: Uint8Array;
  camera?: SceneCamera;
  textures?: PluginTexture[];
  frameID?: FrameNode["id"];
  sectionID?: SectionNode["id"];
  replaceAllTextures?: boolean;
};

export async function ArrayToPluginData(array: Uint8Array): Promise<string> {
  let binary = "";
  const chunkSize = 0x8000;

  for (let i = 0; i < array.length; i += chunkSize) {
    binary += String.fromCharCode(...array.subarray(i, i + chunkSize));
  }

  return JSON.stringify({
    data: btoa(binary),
  });
}

export function pluginDataToArrayBuffer(data: string): ArrayBuffer {
  const { data: base64 } = JSON.parse(data) as {
    type: string;
    data: string;
  };

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes.buffer;
}

export class FigmaImportExportService {
  encoder: SceneEncoder;
  scene: SceneStorage;
  figma: FigmaHandler;

  previousRenders = new Map<PluginRenderNode["nodeID"], PluginRenderNode>();

  constructor(encoder: SceneEncoder, scene: SceneStorage, figma: FigmaHandler) {
    this.encoder = encoder;
    this.scene = scene;
    this.figma = figma;
  }

  private getCameraData(camera?: SceneCamera) {
    const activeCamera = camera ?? this.scene.getActiveCamera();
    return JSON.stringify(activeCamera);
  }

  isLinkedRenderNode(node: PluginRenderNode): node is LinkedRenderNode {
    return node.nodeData.type === PluginNodeType.linkedRender;
  }

  getCameraFromFigmaData(node: PluginRenderNode): SceneCamera {
    return JSON.parse(node.nodeData.camera);
  }

  async checkForFastLoad() {
    const node = (
      await this.figma.command({ type: FigmaAPITypes.findFastOpenLinked })
    ).node;

    if (!node) {
      this.scene.setFastOpen(false);
      return;
    }

    this.scene.setFastOpen(true);
    return node;
  }

  endFastLoad() {
    this.scene.setFastOpen(false);
  }

  async importFromLinkedRender(
    node: PluginRenderNode,
    context: OperationContext
  ) {
    // const linked = this.previousRenders.get(node.nodeID);
    // if (!linked)
    //   throw new Error(
    //     `FigmaImportExportService.importLinkedRender: ${node} is not in previousRenders`
    //   );

    if (!this.isLinkedRenderNode(node))
      throw new AppError(
        ErrorCode.UnknownError,
        `FigmaImportExportService.importLinkedRender: ${node.name} is not linked`
      );

    const sceneRaw = pluginDataToArrayBuffer(node.nodeData.scene);

    const section = await this.figma.command({
      type: FigmaAPITypes.findPluginNode,
      nodeID: node.nodeData.textureSectionID,
      sceneID: node.nodeData.sceneID,
    });
    let textures = section.nodeChildren;

    if (!textures || textures.length == 0) {
      textures = (
        await this.figma.command({
          type: FigmaAPITypes.findPluginNodes,
          sceneID: node.nodeData.sceneID,
          nodeTypes: {
            plainRender: false,
            linkedRender: false,
            textureSection: false,
            texture: true,
          },
        })
      ).nodes as TextureNode[];
    }

    const deduplicated: Record<PluginTexture["materialName"], PluginTexture[]> =
      {};

    if (textures) {
      textures.forEach((texture) => {
        const material = texture.nodeData.materialName;
        if (deduplicated[material] === undefined) {
          deduplicated[material] = [
            { ...texture.nodeData, bytes: texture.bytes, size: texture.size },
          ];
        } else
          deduplicated[material].push({
            ...texture.nodeData,
            bytes: texture.bytes,
            size: texture.size,
          });
      });
    }

    const result = await this.encoder.importFigma(
      sceneRaw,
      deduplicated,
      context
    );

    if (context.isAborted()) {
      result.registry.clear();
      return undefined;
    }
    threeAssetRegistry.replace(
      result.registry.assets,
      result.registry.materials
    );

    this.scene.setProjectName(node.nodeData.sceneID);
    this.scene.load(result.scene);

    return result.scene;
  }

  async getInitialPreviousRenders() {
    this.previousRenders.clear();

    let nodes = (
      await this.figma.command({
        type: FigmaAPITypes.findPluginNodes,
        sceneID: this.scene.getProjectName(),
        nodeTypes: {
          plainRender: true,
          linkedRender: true,
          texture: false,
          textureSection: false,
        },
      })
    ).nodes as PluginRenderNode[]; //toDo: remove type cast?

    //toDo: add DI for browser compability
    if (nodes)
      for (const node of nodes) {
        this.previousRenders.set(node.nodeID, node);
      }
    else nodes = [];
    return nodes;
  }

  async getLinkedForImport() {
    return (
      await this.figma.command({
        type: FigmaAPITypes.findPluginNodes,
        nodeTypes: {
          plainRender: false,
          linkedRender: true,
          texture: false,
          textureSection: false,
        },
        getPreview: true,
      })
    ).nodes as LinkedRenderNode[];
  }

  async exportPlainRender(
    blobPNG: Blob,
    sizePNG: [number, number],
    previousNodeData?: PluginRenderNode
  ): Promise<FrameNode["id"]> {
    const camera = previousNodeData?.nodeData.camera ?? this.getCameraData();
    const projectName = this.scene.getProjectName();

    const renderToPlace = {
      nodeID: previousNodeData?.nodeID,
      nodeData: {
        [PlainRenderDataKeys.sceneID]: projectName,
        [PlainRenderDataKeys.camera]: camera,
        type: PluginNodeType.plainRender as const,
      },
      size: {
        width: sizePNG[0],
        height: sizePNG[1],
      },
      imageBytes: await blobPNG.bytes(),
      name: previousNodeData?.name ?? `${projectName} render`,
    };

    const render = await this.figma.command({
      type: FigmaAPITypes.placeImage,
      ...renderToPlace,
    });

    this.previousRenders.set(render.nodeID, {
      ...renderToPlace,
      nodeID: render.nodeID,
    });

    return render.nodeID;
  }

  async exportLinkedRender({
    blobPNG,
    sizePNG,
    arrayScene,
    camera,
    textures,
    frameID,
    sectionID,
    replaceAllTextures,
  }: ExportLinkedRenderParams) {
    const cameraData = this.getCameraData(camera);
    const projectName = this.scene.getProjectName();

    const sceneData = await ArrayToPluginData(arrayScene);
    const entryBytes =
      sceneData.length +
      LinkedRenderDataKeys.scene.length +
      "1635328768238550916".length;

    if (entryBytes > 100 * 1000)
      throw new AppError(
        ErrorCode.ExcessLinkedRenderSize,
        `текущий размер файла: ${entryBytes}`
      );

    let textureSectionID = "";

    if (textures && textures.length !== 0)
      textureSectionID = (
        await this.figma.command({
          type: FigmaAPITypes.addTextures,
          replaceAllTextures,
          sectionID: sectionID,
          textures,
          name: `${projectName} textures`,
          sceneID: projectName,
          nodeData: {
            type: PluginNodeType.textureSection,
            sceneID: projectName,
          },
        })
      ).sectionID;

    if ((!textures || textures.length === 0) && sectionID) {
      try {
        await this.figma.command({
          type: FigmaAPITypes.deleteNode,
          nodeID: sectionID,
        });
      } catch (e) {
        console.error(e);
      }
    }

    const renderToPlace = {
      nodeID: frameID,
      nodeData: {
        [LinkedRenderDataKeys.sceneID]: this.scene.getProjectName(),
        [LinkedRenderDataKeys.camera]: cameraData,
        [LinkedRenderDataKeys.scene]: sceneData,
        [LinkedRenderDataKeys.textureSectionID]: textureSectionID,
        type: PluginNodeType.linkedRender as const,
      },
      size: {
        width: sizePNG[0],
        height: sizePNG[1],
      },
      imageBytes: await blobPNG.bytes(),
      name: `${projectName} render`,
      preview: null,
    };

    const render = await this.figma.command({
      type: FigmaAPITypes.placeImage,
      ...renderToPlace,
    });
    this.previousRenders.set(render.nodeID, {
      ...renderToPlace,
      nodeID: render.nodeID,
    });

    return render.nodeID;
  }

  async getSceneArray() {
    return await this.encoder.exportGLBLite();
  }
}
