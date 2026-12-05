import {
  FigmaAPITypes,
  type FigmaAPIAnswers,
  type FigmaAPIParams,
  type UIParams,
  type UIRequests,
} from "@shared/types";
import { FigmaAPI } from "./figmaApi";
import { randomUUID } from "@/lib/randomId";
import { FigmaAPIError } from "@shared/errors";
import { AppError, ErrorCode } from "@/outcomes/errors";

export class FigmaHandler {
  errors: string = "";
  private api: FigmaAPI;

  constructor(api: FigmaAPI) {
    this.api = api;
  }

  subscribeSelection(listener: (frames: string[]) => void): void {
    void listener;
  }

  getSelectedFrames(): string[] {
    return [];
  }

  getActivePageNodes(): string[] {
    return [];
  }

  command<P extends UIParams[FigmaAPITypes]>(
    params: P
  ): Promise<FigmaAPIAnswers[P["type"]]>;

  async command(params: UIParams[FigmaAPITypes]) {
    try {
      return await this.api.postMessage({
        id: randomUUID(),
        ...params,
      });
    } catch (e) {
      if (e instanceof FigmaAPIError)
        throw new AppError(
          ErrorCode.UnknownFigmaExportError,
          `${e.code}: ${e.message}`
        );
      console.error(e);
      throw e;
    }
  }
}
