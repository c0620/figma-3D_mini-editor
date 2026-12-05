import { SceneStorage } from "../store/sceneStorage";
import { SceneEncoder } from "./sceneEncoder";
import type { Scene } from "@/types/scene";
import { OperationContext } from "@/services/alert/operationContext";
import { threeAssetRegistry } from "@/store/threeAssetRegistry";
import type { DeviceExportFormat, DeviceImportFormat } from "@/types/io";
import { AppError, ErrorCode } from "@/outcomes/errors";

export class DeviceImportExportService {
  encoder: SceneEncoder;
  scene: SceneStorage;

  constructor(encoder: SceneEncoder, scene: SceneStorage) {
    this.encoder = encoder;
    this.scene = scene;
  }

  async exportToDevice(onlyVisible?: boolean): Promise<Blob> {
    let result: string | ArrayBuffer | undefined = undefined;

    let raw = await this.encoder.exportGLB(onlyVisible);

    if (
      !(raw instanceof ArrayBuffer) &&
      !(raw instanceof Uint8Array) &&
      typeof raw === "object" &&
      !Array.isArray(raw) &&
      raw !== null
    ) {
      result = JSON.stringify(raw);
    } else result = raw as ArrayBuffer;
    if (!result)
      throw new AppError(ErrorCode.UnknownError, "Failed to export scene");
    return new Blob([result], {
      type: "application/octet-stream",
    });
  }

  async importFromDevice(
    type: DeviceImportFormat,
    input: ArrayBuffer | string,
    context: OperationContext,
    name: string
  ): Promise<Scene | undefined> {
    const result = await this.encoder.importFile(
      type,
      input,
      "LoadScene",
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

    this.scene.setProjectName(name);
    this.scene.load(result.scene);

    return result.scene;
  }

  async addFromDevice(
    type: DeviceImportFormat,
    input: ArrayBuffer | string,
    context: OperationContext
  ): Promise<Scene | undefined> {
    const result = await this.encoder.importFile(
      type,
      input,
      "AddScene",
      context
    );
    if (context.isAborted()) {
      result.registry.clear();
      return undefined;
    }

    threeAssetRegistry.merge(result.registry.assets, result.registry.materials);

    Object.values(result.scene.cameras).forEach((object) =>
      this.scene.addObject(object)
    );

    Object.values(result.scene.groups).forEach((object) =>
      this.scene.addObject(object)
    );

    Object.values(result.scene.lights).forEach((object) =>
      this.scene.addObject(object)
    );

    Object.values(result.scene.meshes).forEach((object) =>
      this.scene.addObject(object)
    );

    Object.values(result.scene.materials).forEach((material) =>
      this.scene.addMaterial(material)
    );

    return result.scene;
  }
}
