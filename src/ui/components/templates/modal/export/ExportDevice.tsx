import { useNotifications } from "@/app/ApplicationKernelContext";
import type {
  DeviceExportResults,
  ExportOptions,
  FigmaExportResults,
} from "@/types/io";
import { useContext, useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ExportModalContext,
  ExportModalLayout,
  ImageSettings,
} from "./ExportModal";
import { randomUUID } from "@/lib/randomId";
import { AppError, ErrorCode } from "@/outcomes/errors";
import { MainButton } from "@atoms/buttons/Button";
import type { SceneCamera } from "@/types/scene";
import { ToggleSettings } from "@molecules/inputs/ToggleSettings";

import styles from "./ExportModal.module.scss";
import clsx from "clsx";

function FileLoader({
  action,
  filename,
  text,
  frozen,
}: {
  action: () => Promise<DeviceExportResults | undefined>;
  filename: string;
  text: string;
  frozen: boolean;
}) {
  type ExportResultURLs = Partial<Record<keyof DeviceExportResults, string>>;

  const [links, setLinks] = useState<ExportResultURLs | null>(null);
  const [modalData, setModalData] = useContext(ExportModalContext)!;

  const notifications = useNotifications();
  const id = useRef(randomUUID());

  const onCleanup = useEffectEvent(() => {
    if (links) {
      Object.values(links).forEach((link) => link && URL.revokeObjectURL(link));
    }
  });

  async function loadFile() {
    try {
      const resultBlobs = await action();
      const newLinks: ExportResultURLs = {
        png: "",
        glb: "",
        zip: "",
      };

      if (!resultBlobs) {
        setModalData((prev) => ({ ...prev, state: "finish" }));
        return;
      }

      (
        Object.entries(resultBlobs!) as [
          keyof DeviceExportResults,
          Blob | null,
        ][]
      ).forEach(([k, v]) => {
        if (!v) return;
        const a = document.createElement("a");
        const url = URL.createObjectURL(v);
        a.download = `${filename}.${k}`;
        a.href = url;
        a.click();
        newLinks[k] = url;
      });

      setLinks(newLinks);
      setModalData((prev) => ({ ...prev, state: "success" }));
    } catch (error) {
      if (error instanceof AppError) {
        notifications.push(error, id.current);
      } else {
        notifications.push(
          new AppError(
            ErrorCode.UnknownError,
            "Unknown error while exporting files"
          ),
          id.current
        );
        console.error(error);
      }
      setModalData((prev) => ({ ...prev, state: "finish" }));
    }
  }

  useEffect(() => {
    return () => {
      onCleanup();
    };
  }, []);
  return (
    <>
      <MainButton
        text={text}
        onClick={() => {
          if (!frozen) {
            setModalData((prev) => ({ ...prev, state: "loading" }));
            setTimeout(loadFile, 1);
          }
        }}
        frozen={frozen}
      />
    </>
  );
}

export function ExportDevice({
  options,
  updateOption,
  action,
  aspect,
  showContent,
}: {
  options: ExportOptions;
  updateOption: <K extends keyof ExportOptions>(
    k: K,
    v: ExportOptions[K]
  ) => void;
  action: () => Promise<DeviceExportResults | undefined>;
  aspect: SceneCamera["aspect"];
  showContent: boolean;
}) {
  const info = (
    <p>
      Сохраняйте настроенную сцену на устройство в виде изображения в формате
      .PNG и/или файла сцены формата .GLTF (включает геометрию и материалы)
    </p>
  );

  const left = (
    <ImageSettings
      renderOptions={options.renderOptions}
      aspect={aspect}
      updateOption={updateOption}
    />
  );

  const right = (
    <>
      <h3 className="h2">Сцена</h3>
      <ToggleSettings
        title="Экспортировать файл сцены"
        value={options.fileOptions.file!}
        onChange={() =>
          updateOption("fileOptions", {
            ...options.fileOptions,
            file: !options.fileOptions.file,
          })
        }
        frozen={false}
      />
      <div
        className={clsx(styles.gridInner, {
          [styles.gridInnerFrozen]: !options.fileOptions.file,
        })}
      >
        <ToggleSettings
          title="Только видимые"
          label="Сохранить только видимые в сцене объекты"
          value={options.fileOptions.onlyVisible}
          frozen={!options.fileOptions.file}
          onChange={() =>
            updateOption("fileOptions", {
              ...options.fileOptions,
              onlyVisible: !options.fileOptions.onlyVisible,
            })
          }
        />
      </div>
      <ToggleSettings
        title="Текстуры архивом"
        label="Дополнительно сохранить текстуры как zip-архив"
        value={options.fileOptions.appendTextures}
        frozen={false}
        onChange={() =>
          updateOption("fileOptions", {
            ...options.fileOptions,
            appendTextures: !options.fileOptions.appendTextures,
          })
        }
      />
    </>
  );

  const button = (
    <FileLoader
      action={() => action()}
      filename="scene"
      text="Экспортировать"
      frozen={
        !(
          options.renderOptions.render ||
          options.fileOptions.file ||
          options.fileOptions.appendTextures
        )
      }
    />
  );

  return (
    <ExportModalLayout
      show={showContent}
      info={info}
      left={left}
      right={right}
      button={button}
    />
  );
}
