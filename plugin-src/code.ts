// This plugin will open a window to prompt the user to enter a number, and
// it will then create that many rectangles on the screen.

import {
  FigmaAPITypes,
  type FigmaAPIAnswers,
  PlainRenderDataKeys,
  LinkedRenderDataKeys,
  type UIRequests,
  PluginNodeType,
  type BasePluginNode,
  type LinkedRenderNode,
  type PlainRenderNode,
  type TextureNode,
  TextureDataKeys,
  TextureSectionDataKeys,
  type TextureSectionNode,
  PluginCommand,
  type FigmaAPIErrors,
  TextureSlot,
} from "@shared/types";

import { FigmaAPIError, FigmaErrorCode } from "@shared/errors";

// This file holds the main code for plugins. Code in this file has access to
// the *figma document* via the figma global object.
// You can access browser APIs in the <script> tag inside "ui.html" which has a
// full browser environment (See https://www.figma.com/plugin-docs/how-plugins-run).
async function allFulfilled<T>(promises: Iterable<Promise<T>>): Promise<T[]> {
  const settled = await Promise.allSettled(promises);
  return settled.filter((r) => r.status === "fulfilled").map((r) => r.value);
}

async function getPluginNode(
  node: SceneNode
): Promise<
  PlainRenderNode | LinkedRenderNode | TextureNode | TextureSectionNode
> {
  const nodeType = node.getPluginData("type");

  switch (nodeType) {
    case PluginNodeType.plainRender: {
      const nodeData = Object.fromEntries(
        Object.values(PlainRenderDataKeys).map((key) => [
          key,
          node.getPluginData(key),
        ])
      ) as Omit<PlainRenderNode["nodeData"], "type">;

      const parsedNode = {
        name: node.name,
        nodeID: node.id,
        nodeData: { ...nodeData, type: PluginNodeType.plainRender },
      } satisfies PlainRenderNode;

      return parsedNode;
    }
    case PluginNodeType.linkedRender: {
      const nodeData = Object.fromEntries(
        Object.values(LinkedRenderDataKeys).map((key) => [
          key,
          node.getPluginData(key),
        ])
      ) as Omit<LinkedRenderNode["nodeData"], "type">;

      const parsedNode = {
        name: node.name,
        nodeID: node.id,
        nodeData: { ...nodeData, type: PluginNodeType.linkedRender },
      } satisfies LinkedRenderNode;

      return parsedNode;
    }
    case PluginNodeType.texture: {
      if (node.type !== "FRAME")
        throw new FigmaAPIError({
          code: FigmaErrorCode.pluginNodeHasWrongType,
          message: `getPluginNode: ${node.name} is not frame`,
        });

      if (!Array.isArray(node.fills))
        throw new FigmaAPIError({
          code: FigmaErrorCode.pluginNodeHasWrongType,
          message: `getPluginNode: ${node.name} has multiple fills`,
        });

      const fill = node.fills.at(-1);
      if (!Object.hasOwn(fill, "imageHash"))
        throw new FigmaAPIError({
          code: FigmaErrorCode.failedToParseFrameImage,
          message: `getPluginNode: ${node.name} fill has no image hash`,
        });

      const image = figma.getImageByHash(fill.imageHash);
      if (!image)
        throw new FigmaAPIError({
          code: FigmaErrorCode.failedToParseFrameImage,
          message: `getPluginNode: ${node.name} fill has no Image`,
        });

      const imageBytes = await image.getBytesAsync();
      const imageSize = await image.getSizeAsync();

      const nodeData = {
        name: node.name,
        bytes: imageBytes,
        size: {
          width: imageSize.width,
          height: imageSize.height,
        },
        materialName: node.getPluginData("materialName"),
        materialSlot: node.getPluginData("materialSlot") as TextureSlot,
      } satisfies Omit<TextureNode["nodeData"], "type">;

      const parsedNode = {
        name: node.name,
        nodeID: node.id,
        nodeData: { ...nodeData, type: PluginNodeType.texture },
      } satisfies TextureNode;

      return parsedNode;
    }
    case PluginNodeType.textureSection: {
      if (node.type !== "SECTION")
        throw new FigmaAPIError({
          code: FigmaErrorCode.unknownNodeType,
          message: `getPluginNode: ${node.name} is not section`,
        });
      const nodeData = Object.fromEntries(
        Object.values(TextureSectionDataKeys).map((key) => [
          key,
          node.getPluginData(key),
        ])
      ) as Omit<TextureSectionNode["nodeData"], "type" | "nodes">;

      const parsedNode = {
        name: node.name,
        nodeID: node.id,
        nodeData: { ...nodeData, type: PluginNodeType.textureSection },
      } satisfies TextureSectionNode;

      return parsedNode;
    }
    default:
      throw new FigmaAPIError({ code: FigmaErrorCode.unknownNodeType });
  }
}

function createErrorAnswer(
  msg: UIRequests[FigmaAPITypes],
  error: FigmaErrorCode,
  text?: string
): FigmaAPIErrors[FigmaAPITypes] {
  return { id: msg.id, type: msg.type, code: error, message: text };
}

async function processUIRequest(
  message: UIRequests[FigmaAPITypes]
): Promise<FigmaAPIAnswers[FigmaAPITypes] | FigmaAPIErrors[FigmaAPITypes]> {
  try {
    switch (message.type) {
      case FigmaAPITypes.findFastOpenLinked: {
        if (figma.command !== PluginCommand.loadLinked)
          return { id: message.id, type: message.type, node: null };
        const node = figma.currentPage.selection[0];
        if (!node) return { id: message.id, type: message.type, node: null };
        const pluginNode = await getPluginNode(node);
        if (pluginNode.nodeData.type !== PluginNodeType.linkedRender)
          return createErrorAnswer(
            message,
            FigmaErrorCode.nodeIsNotLinkedRender
          );
        return {
          id: message.id,
          type: message.type,
          node: pluginNode as LinkedRenderNode,
        };
      }

      case FigmaAPITypes.placeImage: {
        const frame = message.nodeID
          ? await figma.getNodeByIdAsync(message.nodeID)
          : figma.createFrame();

        if (frame?.type !== "FRAME")
          return createErrorAnswer(
            message,
            FigmaErrorCode.pluginNodeHasWrongType,
            `processUIRequest.placeRender(figma backend): get ${frame?.type} instead of frame`
          );

        frame.resize(message.size.width, message.size.height);
        frame.name = message.name;
        Object.entries(message.nodeData).forEach(([key, value]) => {
          frame.setPluginData(key, value + "");
        });

        if (message.nodeData.type === PluginNodeType.linkedRender) {
          frame.setRelaunchData({ loadLinked: "Load linked 3D scene" });
        }
        const image = figma.createImage(message.imageBytes);
        frame.fills = [
          { type: "IMAGE", imageHash: image.hash, scaleMode: "FILL" },
        ];
        return { id: message.id, type: message.type, nodeID: frame.id };
      }

      case FigmaAPITypes.addTextures: {
        const section = message.sectionID
          ? await figma.getNodeByIdAsync(message.sectionID)
          : figma.createSection();

        if (section?.type !== "SECTION")
          return createErrorAnswer(
            message,
            FigmaErrorCode.pluginNodeHasWrongType,
            `processUIRequest.addTextures(figma backend): get ${section?.type} instead of frame`
          );

        section.name = message.name;
        Object.entries(message.nodeData).forEach(([key, value]) => {
          section.setPluginData(key, value + "");
        });

        if (message.replaceAllTextures) {
          section.children.forEach((child) => child.remove());
        }

        const SECTION_GAP = 40;
        const SECTION_PADDING = 60;

        let contentHeight = 0;
        let previousTexturesWidth = 0;

        for (let texture of message.textures) {
          const textureFrame = figma.createFrame();
          textureFrame.name = texture.name;
          textureFrame.resize(texture.size.width, texture.size.height);

          const textureData: Record<TextureDataKeys, string> = {
            [TextureDataKeys.sceneID]: message.sceneID,
            [TextureDataKeys.materialName]: texture.materialName,
            [TextureDataKeys.materialSlot]: texture.materialSlot,
            [TextureDataKeys.type]: PluginNodeType.texture,
          };
          Object.entries(textureData).map(([k, v]) =>
            textureFrame.setPluginData(k, v)
          );

          const image = figma.createImage(texture.bytes);

          textureFrame.fills = [
            { type: "IMAGE", imageHash: image.hash, scaleMode: "FILL" },
          ];

          section.appendChild(textureFrame);

          const textureX =
            previousTexturesWidth === 0
              ? SECTION_PADDING + previousTexturesWidth
              : SECTION_GAP + previousTexturesWidth;

          textureFrame.x = textureX;
          textureFrame.y = SECTION_PADDING;

          previousTexturesWidth = textureFrame.width + textureX;

          contentHeight =
            textureFrame.height > contentHeight
              ? textureFrame.height
              : contentHeight;
        }

        section.resize(
          previousTexturesWidth + SECTION_PADDING,
          contentHeight + 2 * SECTION_PADDING
        );

        return { id: message.id, type: message.type, sectionID: section.id };
      }

      case FigmaAPITypes.closePlugin: {
        figma.closePlugin();
        return { id: message.id, type: message.type };
      }

      case FigmaAPITypes.createFrame: {
        const frame = figma.createFrame();
        frame.resize(message.width, message.height);
        frame.name = message.name;
        return { id: message.id, type: message.type, frameID: frame.id };
      }

      case FigmaAPITypes.findPluginNodes: {
        const checkNode = (node: SceneNode) => {
          if (
            message.sceneID &&
            node.getPluginData("sceneID") !== message.sceneID
          )
            return false;
          const nodeTypes = message.nodeTypes;
          if (!nodeTypes) return true;
          return nodeTypes[node.getPluginData("type") as PluginNodeType];
        };

        await figma.currentPage.loadAsync();

        const nodes = await allFulfilled(
          figma.currentPage
            .findAllWithCriteria({
              pluginData: {},
            })
            .filter((node) => checkNode(node))
            .map((node) => getPluginNode(node))
        );

        return { id: message.id, type: message.type, nodes };
      }

      case FigmaAPITypes.findPluginNode: {
        const isSceneTexture = (node: SceneNode) => {
          return (
            node.getPluginData("sceneID") === message.sceneID &&
            node.getPluginData("type") == PluginNodeType.texture
          );
        };
        await figma.currentPage.loadAsync();

        const node = figma.currentPage.findOne(
          (node) => node.id === message.nodeID
        );

        if (node) {
          return {
            id: message.id,
            type: message.type,
            node: await getPluginNode(node),
            nodeChildren:
              node.type == "SECTION"
                ? await allFulfilled(
                    node
                      .findAllWithCriteria({ pluginData: {} })
                      .filter((node) => isSceneTexture(node))
                      .map(
                        async (node) =>
                          (await getPluginNode(node)) as TextureNode
                      )
                  )
                : undefined,
          };
        }
        return { id: message.id, type: message.type, node };
      }

      case FigmaAPITypes.setPluginData: {
        await figma.currentPage.loadAsync();

        const node = figma.currentPage
          .findAllWithCriteria({ pluginData: {} })
          .find((node) => node.id === message.nodeID);
        if (!node)
          return createErrorAnswer(message, FigmaErrorCode.nodeIsNotFound);

        node.setPluginData(message.key, message.value);
        return { id: message.id, type: message.type, nodeID: node.id };
      }

      case FigmaAPITypes.getPluginData: {
        await figma.currentPage.loadAsync();

        const node = figma.currentPage.findOne(
          (node) => node.id == message.nodeID
        );

        if (!node)
          return createErrorAnswer(message, FigmaErrorCode.nodeIsNotFound);

        const data: Record<string, string> = {};
        message.keys.forEach((k) => {
          data[k] = node.getPluginData(k);
        });
        return { id: message.id, type: message.type, data, nodeID: node.id };
      }

      case FigmaAPITypes.insertImage: {
        const image = figma.createImage(message.bytes);

        await figma.currentPage.loadAsync();

        const node = figma.currentPage.findOne(
          (node) => node.id == message.frameID
        );

        if (!node || node.type !== "FRAME")
          return createErrorAnswer(
            message,
            FigmaErrorCode.pluginNodeHasWrongType
          );

        node.fills = [
          { type: "IMAGE", imageHash: image.hash, scaleMode: "FILL" },
        ];
        return { id: message.id, type: message.type, frameID: node.id };
      }
      case FigmaAPITypes.deleteNode: {
        await figma.currentPage.loadAsync();

        const node = figma.currentPage.findOne(
          (node) => node.id == message.nodeID
        );

        if (!node)
          return createErrorAnswer(message, FigmaErrorCode.nodeIsNotFound);

        node.remove();

        return { id: message.id, type: message.type, nodeID: message.nodeID };
      }
    }
  } catch (e) {
    if (e instanceof FigmaAPIError) {
      return createErrorAnswer(message, e.code, e.message);
    }
    console.error(e);
    return createErrorAnswer(message, FigmaErrorCode.unknownError);
  }
}

try {
  const uiOptions = { height: 900, title: "", width: 1600 };
  switch (figma.editorType) {
    case "figma":
      uiOptions.title = "3D: mini-editor";
      figma.notify("Running in Figma Plugin environment");

      figma.ui.onmessage = async (request) =>
        figma.ui.postMessage(await processUIRequest(request));

      break;
  }

  figma.showUI(__html__, uiOptions);
  figma.ui.resize(uiOptions.width, uiOptions.height);
} catch (error) {
  figma.notify(`An error occurred while executing task: ${error}`);
}
