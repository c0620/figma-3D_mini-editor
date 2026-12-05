import type { FigmaAPIErrorParams, FigmaErrorCode } from "./errors";

export enum TextureSlot {
  BaseColor = "map",
  Normal = "normalMap",
  Roughness = "roughnessMap",
  Metalness = "metalnessMap",
  Emissive = "emissiveMap",
}

export type PluginTexture = {
  name: string;
  // url?: string;
  bytes: Uint8Array;
  size: { width: number; height: number };
  materialName: string;
  materialSlot: TextureSlot;
};

export const PluginCommand = {
  loadLinked: "loadLinked",
} as const;

export type PluginCommand = (typeof PluginCommand)[keyof typeof PluginCommand];

export enum PluginNodeType {
  plainRender = "plainRender",
  linkedRender = "linkedRender",
  texture = "texture",
  textureSection = "textureSection",
}

export enum FigmaAPITypes {
  findPluginNodes = "findPluginNodes",
  createFrame = "createFrame",
  setPluginData = "setPluginData",
  getPluginData = "getPluginData",
  insertImage = "insertImage",
  closePlugin = "closePlugin",
  placeImage = "placeImage",
  addTextures = "addTextures",
  findPluginNode = "findPluginNode",
  findFastOpenLinked = "findFastOpenLinked",
  deleteNode = "deleteNode",
}

export enum PlainRenderDataKeys {
  sceneID = "sceneID",
  camera = "camera",
}

export enum LinkedRenderDataKeys {
  sceneID = "sceneID",
  camera = "camera",
  scene = "scene",
  textureSectionID = "textureSectionID",
}

export enum TextureDataKeys {
  sceneID = "sceneID",
  materialName = "materialName",
  materialSlot = "materialSlot",
  type = "type",
}

export enum TextureSectionDataKeys {
  sceneID = "sceneID",
}

export type BasePluginNode<
  NodeData extends { type: PluginNodeType | undefined } = { type: undefined },
> = {
  name: string;
  nodeID: string;
  nodeData: NodeData;
};

export type PlainRenderNode = BasePluginNode<
  {
    type: PluginNodeType.plainRender;
  } & {
    [K in PlainRenderDataKeys]: string;
  }
>;

export type LinkedRenderNode = BasePluginNode<
  {
    type: PluginNodeType.linkedRender;
  } & { [K in LinkedRenderDataKeys]: string }
>;

export type TextureNode = BasePluginNode<
  {
    type: PluginNodeType.texture;
  } & PluginTexture
>;

export type TextureSectionNode = BasePluginNode<
  {
    type: PluginNodeType.textureSection;
  } & { [K in TextureSectionDataKeys]: string }
>;

export type PluginRenderNode = PlainRenderNode | LinkedRenderNode;

export type PluginNode = PluginRenderNode | TextureNode | TextureSectionNode;

export type UIParams = {
  [FigmaAPITypes.placeImage]: Omit<PluginNode, "nodeID"> & {
    type: FigmaAPITypes.placeImage;
    nodeID?: FrameNode["id"];
    size: { width: number; height: number };
    imageBytes: Uint8Array;
    name: string;
  };

  [FigmaAPITypes.findPluginNodes]: {
    type: FigmaAPITypes.findPluginNodes;
    sceneID?: string;
  } & { nodeTypes?: Record<PluginNodeType, boolean> };

  [FigmaAPITypes.findPluginNode]: {
    type: FigmaAPITypes.findPluginNode;
    nodeID: SceneNode["id"];
    sceneID: string;
  };

  [FigmaAPITypes.createFrame]: {
    type: FigmaAPITypes.createFrame;
    name: string;
    width: number;
    height: number;
  };

  [FigmaAPITypes.setPluginData]: {
    type: FigmaAPITypes.setPluginData;
    nodeID: SceneNode["id"];
    key: PlainRenderDataKeys | LinkedRenderDataKeys | TextureDataKeys;
    value: string;
  };

  [FigmaAPITypes.getPluginData]: {
    type: FigmaAPITypes.getPluginData;
    nodeID: SceneNode["id"];
    keys: string[];
  };

  [FigmaAPITypes.insertImage]: {
    type: FigmaAPITypes.insertImage;
    frameID: FrameNode["id"];
    bytes: Uint8Array;
  };

  [FigmaAPITypes.addTextures]: Omit<TextureSectionNode, "nodeID"> & {
    type: FigmaAPITypes.addTextures;
    sectionID?: string;
    replaceAllTextures?: boolean;
    sceneID: string;
    textures: PluginTexture[];
  };

  [FigmaAPITypes.closePlugin]: { type: FigmaAPITypes.closePlugin };

  [FigmaAPITypes.findFastOpenLinked]: {
    type: FigmaAPITypes.findFastOpenLinked;
  };

  [FigmaAPITypes.deleteNode]: {
    type: FigmaAPITypes.deleteNode;
    nodeID: string;
  };
};

export type FigmaAPIParams = {
  [FigmaAPITypes.placeImage]: {
    nodeID: FrameNode["id"];
  };
  [FigmaAPITypes.findPluginNodes]: {
    nodes: PluginNode[];
  };
  [FigmaAPITypes.findPluginNode]: {
    node: PluginNode | null;
    nodeChildren?: TextureNode[];
  };
  [FigmaAPITypes.createFrame]: {
    frameID: FrameNode["id"];
  };
  [FigmaAPITypes.setPluginData]: {
    nodeID: SceneNode["id"];
  };
  [FigmaAPITypes.getPluginData]: {
    nodeID: SceneNode["id"];
    data: object; //toDo:narrow type
  };
  [FigmaAPITypes.insertImage]: { frameID: FrameNode["id"] };

  [FigmaAPITypes.addTextures]: {
    sectionID: TextureSectionNode["nodeID"];
  };

  [FigmaAPITypes.closePlugin]: {};

  [FigmaAPITypes.findFastOpenLinked]: {
    node: LinkedRenderNode | null;
  };

  [FigmaAPITypes.deleteNode]: {
    nodeID: string;
  };
};

export type UIRequests = {
  [K in FigmaAPITypes]: { id: string } & UIParams[K];
};

export type FigmaAPIAnswers = {
  [K in FigmaAPITypes]: { type: K; id: string } & FigmaAPIParams[K];
};

export type FigmaAPIErrors = {
  [K in FigmaAPITypes]: {
    type: K;
    id: string;
  } & { [P in keyof FigmaAPIErrorParams]: FigmaAPIErrorParams[P] };
};
