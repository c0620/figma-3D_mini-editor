import { FigmaAPIError, type FigmaAPIErrorParams } from "@shared/errors";
import type {
  FigmaAPIAnswers,
  FigmaAPIErrors,
  FigmaAPITypes,
  UIRequests,
} from "@shared/types";

type Pending = {
  resolve: (value: any) => void;
  reject: (reason?: unknown) => void;
};

export function isFigmaError(
  message: FigmaAPIAnswers[FigmaAPITypes] | FigmaAPIErrors[FigmaAPITypes]
): message is FigmaAPIErrors[FigmaAPITypes] {
  const code: keyof FigmaAPIErrorParams = "code";
  return code in message;
}

export class FigmaAPI {
  messages = new Map<string, Pending>();

  constructor() {
    this.listenMessages();
  }

  postMessage<R extends UIRequests[FigmaAPITypes]>(
    message: R
  ): Promise<FigmaAPIAnswers[R["type"]]> {
    return new Promise((resolve, reject) => {
      this.messages.set(message.id, { resolve, reject });
      parent.postMessage({ pluginMessage: message }, "*");
    });
  }

  private listenMessages() {
    window.addEventListener("message", (event) => {
      const answer = event.data.pluginMessage as
        FigmaAPIAnswers[FigmaAPITypes] | FigmaAPIErrors[FigmaAPITypes];
      if (!answer) return;

      const pending = this.messages.get(answer.id);

      if (!pending) throw new Error("No pending promise for figma API");

      this.messages.delete(answer.id);
      if (isFigmaError(answer))
        pending.reject(
          new FigmaAPIError({ code: answer.code, message: answer.message })
        );
      else pending.resolve(answer);
    });
  }
}
