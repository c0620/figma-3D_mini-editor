import { randomUUID } from "@/lib/randomId";
import { FigmaErrorCode } from "@shared/errors";
import {
  FigmaAPITypes,
  PluginNodeType,
  type FigmaAPIAnswers,
  type FigmaAPIErrors,
  type LinkedRenderNode,
  type PlainRenderNode,
  type TextureNode,
  type TextureSectionNode,
  type UIRequests,
} from "@shared/types";

type EmulatePluginData = {
  bytes: Uint8Array;
  size: { height: number; width: number };
};

type EmulateTextureNode = TextureNode;

type EmulatedSectionNode = TextureSectionNode & {
  textures: EmulateTextureNode[];
};

export type EmulatePluginNodes = {
  [PluginNodeType.linkedRender]: LinkedRenderNode & EmulatePluginData;
  [PluginNodeType.plainRender]: PlainRenderNode & EmulatePluginData;
  [PluginNodeType.texture]: EmulateTextureNode;
  [PluginNodeType.textureSection]: EmulatedSectionNode;
};

function createErrorAnswer(
  msg: UIRequests[FigmaAPITypes],
  error: FigmaErrorCode,
  text?: string
): FigmaAPIErrors[FigmaAPITypes] {
  return { id: msg.id, type: msg.type, code: error, message: text };
}

export class FigmaAPIEmulator {
  fastOpenNode: EmulatePluginNodes[PluginNodeType.linkedRender] | null = null;
  readonly nodes = new Map<string, EmulatePluginNodes[PluginNodeType]>();
  private readonly listeners = new Set<() => void>();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateListeners() {
    for (const listener of this.listeners.values()) {
      listener();
    }
  }

  deleteNode(node: EmulatePluginNodes[PluginNodeType]) {
    this.nodes.delete(node.nodeID);
    this.updateListeners();
  }

  async handle(
    message: UIRequests[FigmaAPITypes]
  ): Promise<FigmaAPIAnswers[FigmaAPITypes] | FigmaAPIErrors[FigmaAPITypes]> {
    switch (message.type) {
      case FigmaAPITypes.findPluginNodes: {
        const isLinked = (
          node: EmulatePluginNodes[PluginNodeType]
        ): node is EmulatePluginNodes[PluginNodeType.linkedRender] => {
          return node.nodeData.type === PluginNodeType.linkedRender;
        };

        const nodes = Array.from(this.nodes.values())
          .filter((node) => {
            const isType = message.nodeTypes
              ? message.nodeTypes[node.nodeData.type]
              : true;

            const isScene = message.sceneID
              ? node.nodeData.sceneID == message.sceneID
              : true;
            return isType && isScene;
          })
          .map((node) => ({
            ...node,
            preview: message.getPreview && isLinked(node) ? node.bytes : null,
          }));
        return { id: message.id, type: message.type, nodes: nodes };
      }

      case FigmaAPITypes.closePlugin: {
        return { id: message.id, type: message.type };
      }
      case FigmaAPITypes.placeImage: {
        let node;

        if (message.nodeData.type === PluginNodeType.textureSection)
          return createErrorAnswer(
            message,
            FigmaErrorCode.pluginNodeHasWrongType
          );
        if (message.nodeID) {
          node = this.nodes.get(message.nodeID);
          if (!node)
            return createErrorAnswer(message, FigmaErrorCode.nodeIsNotFound);
        }
        switch (message.nodeData.type) {
          case PluginNodeType.plainRender:
            node = {
              ...node,
              nodeID: message.nodeID ?? randomUUID(),
              name: message.name,
              nodeData: message.nodeData,
              bytes: message.imageBytes,
              size: message.size,
            } satisfies EmulatePluginNodes[PluginNodeType.plainRender];
            break;
          case PluginNodeType.linkedRender:
            node = {
              ...node,
              nodeID: message.nodeID ?? randomUUID(),
              name: message.name,
              nodeData: message.nodeData,
              bytes: message.imageBytes,
              size: message.size,
              preview: message.imageBytes,
            } satisfies EmulatePluginNodes[PluginNodeType.linkedRender];
            break;
          case PluginNodeType.texture:
            node = {
              ...node,
              nodeID: message.nodeID ?? randomUUID(),
              name: message.name,
              nodeData: message.nodeData,
              bytes: message.imageBytes,
              size: message.size,
            } satisfies EmulatePluginNodes[PluginNodeType.texture];
            break;
        }

        this.nodes.set(node.nodeID, node);
        this.updateListeners();

        return { id: message.id, type: message.type, nodeID: node.nodeID };
      }

      case FigmaAPITypes.addTextures: {
        let section;

        const textures = message.textures.map(
          (t) =>
            ({
              name: t.name,
              nodeID: randomUUID(),
              bytes: t.bytes,
              size: t.size,
              nodeData: {
                type: PluginNodeType.texture,
                name: t.name,
                sceneID: message.sceneID,
                materialName: t.materialName,
                materialSlot: t.materialSlot,
              },
            }) satisfies EmulatePluginNodes[PluginNodeType.texture]
        );

        if (message.sectionID && message.replaceAllTextures) {
          section = this.nodes.get(message.sectionID);
          if (
            !section ||
            section.nodeData.type !== PluginNodeType.textureSection
          )
            return createErrorAnswer(message, FigmaErrorCode.nodeIsNotFound);
          (section as EmulatedSectionNode).textures = textures;
        } else {
          section = {
            textures: textures,
            name: message.name,
            nodeID: randomUUID(),
            nodeData: {
              type: PluginNodeType.textureSection,
              sceneID: message.sceneID,
            },
          } satisfies EmulatePluginNodes[PluginNodeType.textureSection];
          this.nodes.set(section.nodeID, section);
        }

        this.updateListeners();

        return {
          id: message.id,
          type: message.type,
          sectionID: section.nodeID,
        };
      }

      case FigmaAPITypes.findPluginNode: {
        const node = this.nodes.get(message.nodeID);

        return {
          id: message.id,
          type: message.type,
          node: node ?? null,
          nodeChildren:
            node?.nodeData.type === PluginNodeType.textureSection
              ? (node as EmulatedSectionNode).textures
              : undefined,
        };
      }

      case FigmaAPITypes.findFastOpenLinked: {
        return {
          id: message.id,
          type: message.type,
          node: this.fastOpenNode,
        };
      }

      case FigmaAPITypes.deleteNode: {
        this.nodes.delete(message.nodeID);
        this.updateListeners();
        return { id: message.id, type: message.type, nodeID: message.nodeID };
      }
    }
  }
}

export function attachFigmaAPIEmulator(
  iframe: HTMLIFrameElement,
  emulator: FigmaAPIEmulator
) {
  const onMessage = async (event: MessageEvent) => {
    if (event.source !== iframe.contentWindow) return;

    const request = event.data?.pluginMessage as
      UIRequests[FigmaAPITypes] | undefined;
    if (!request?.id || !request.type) return;

    const answer = await emulator.handle(request);
    iframe.contentWindow?.postMessage({ pluginMessage: answer }, "*");
  };

  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
}
