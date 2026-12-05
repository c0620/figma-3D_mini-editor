export enum FigmaErrorCode {
  unknownError = "unknownError",
  nodeIsNotFound = "nodeIsNotFound",
  pluginNodeHasWrongType = "pluginNodeHasWrongType",
  unknownNodeType = "unknownNodeType",
  nodeIsNotLinkedRender = "nodeIsNotLinkedRender",
  failedToParseFrameImage = "failedToParseFrameImage",
}

export type FigmaAPIErrorParams = { code: FigmaErrorCode; message?: string };

export class FigmaAPIError extends Error {
  readonly code: FigmaErrorCode;
  readonly type = "error";
  constructor({ code, message }: FigmaAPIErrorParams) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}
