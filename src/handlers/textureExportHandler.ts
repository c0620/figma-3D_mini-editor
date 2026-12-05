import { CommandType, type HistoryEntry } from "@/types/commands";
import { SceneToolHandler } from "./sceneToolHandler";
import { threeAssetRegistry } from "@/store/threeAssetRegistry";
import { TextureService } from "@/io/textureService";
import { SceneStorage } from "@/store/sceneStorage";
import type { TextureSlot } from "@shared/types";

export type TextureExportPayload = {
  materialId: string;
  slot: TextureSlot;
  target: "local" | "figma";
};

export class TextureExportHandler extends SceneToolHandler<
  TextureExportPayload,
  TextureExportPayload
> {
  textureService: TextureService;

  constructor(scene: SceneStorage, textureService: TextureService) {
    super(scene);
    this.textureService = textureService;
  }

  execute(payload: TextureExportPayload): void {
    const texture =
      threeAssetRegistry.materials[payload.materialId].material[payload.slot];
    if (!texture) return;

    const material = this.scene.getMaterial(payload.materialId);
    const name = material?.name ?? "material";

    if (payload.target === "local") {
      this.textureService.exportTextureToFile(
        texture,
        `${name}_${payload.slot}.png`
      );
      return;
    }

    this.textureService.exportTextureFrame(texture.uuid, name);
  }

  getStateBeforeExecute(
    payload: TextureExportPayload
  ): HistoryEntry<TextureExportPayload> {
    return { type: CommandType.ExportTexture, snapshot: payload };
  }
}
