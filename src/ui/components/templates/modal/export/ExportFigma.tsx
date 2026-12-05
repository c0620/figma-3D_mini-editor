import type { ExportOptions, FigmaExportResults } from "@/types/io";
import styles from "./ExportModal.module.scss";
import clsx from "clsx";
import type { SceneCamera } from "@/types/scene";
import { PluginNodeType, type PluginRenderNode } from "@shared/types";
import {
  ExportModalContext,
  ExportModalLayout,
  ImageSettings,
} from "./ExportModal";
import { ToggleSettings } from "@molecules/inputs/ToggleSettings";
import { useContext, useRef } from "react";
import { useNotifications } from "@/app/ApplicationKernelContext";
import { randomUUID } from "@/lib/randomId";
import { AppError, ErrorCode } from "@/outcomes/errors";
import { ChoiceButton, MainButton, OptionButton } from "@atoms/buttons/Button";
import LinkedIcon from "@images/icons/descriptive/linkedRender.svg?react";
import { Radio } from "@atoms/inputs/Radio";
import { ScrollPanel } from "@atoms/outputs/ScrollPanel";

function FigmaLoader({
  action,
  text,
  frozen,
}: {
  action: () => Promise<FigmaExportResults | undefined>;
  text: string;
  frozen: boolean;
}) {
  const [modalData, setModalData] = useContext(ExportModalContext)!;
  const notifications = useNotifications();

  const id = useRef(randomUUID());

  async function loadFrame() {
    try {
      const result = await action();
      if (result?.success)
        setModalData((prev) => ({ ...prev, state: "success" }));
      else {
        setModalData((prev) => ({ ...prev, state: "finish" }));
        return;
      }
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

  return (
    <>
      <MainButton
        text={text}
        onClick={() => {
          if (!frozen) {
            setModalData((prev) => ({ ...prev, state: "loading" }));
            loadFrame();
          }
        }}
        frozen={frozen}
      />
    </>
  );
}

export function ExportFigma({
  options,
  updateOption,
  action,
  aspect,
  showContent,
  rendersToReplace,
}: {
  options: ExportOptions;
  updateOption: <K extends keyof ExportOptions>(
    k: K,
    v: ExportOptions[K]
  ) => void;
  action: () => Promise<FigmaExportResults | undefined>;
  aspect: SceneCamera["aspect"];
  showContent: boolean;
  rendersToReplace: PluginRenderNode[];
}) {
  const info = (
    <p>
      Продолжайте работу с ранее загруженной в Figma 3D-сценой без повторной
      настройки материалов и камеры. Вы можете импортировать сцену с любого
      аккаунта и устройства. Для работы с данной функцией: Экспортируйте сцену в
      Figma как связанный рендер Не удаляйте файлы текстур, экспортированные
      вместе с рендером
    </p>
  );

  const left = (
    <ImageSettings
      renderOptions={options.renderOptions}
      aspect={aspect}
      updateOption={updateOption}
    >
      <ToggleSettings
        title="Связанный рендер"
        label="Сохранить сцену для возможности быстрого редактирования (для сцены до 5МБ)"
        value={options.figmaOptions.linkedRender}
        frozen={!options.renderOptions.render}
        onChange={() =>
          updateOption("figmaOptions", {
            ...options.figmaOptions,
            linkedRender: !options.figmaOptions.linkedRender,
          })
        }
      />
    </ImageSettings>
  );

  const right = (
    <>
      <h3 className="h2">Обновить фреймы с этой сценой</h3>
      <ToggleSettings
        title="Перезаписать сцену и камеру"
        value={options.figmaOptions.overwriteRenders}
        frozen={false}
        onChange={() =>
          updateOption("figmaOptions", {
            ...options.figmaOptions,
            overwriteRenders: !options.figmaOptions.overwriteRenders,
          })
        }
      />

      {rendersToReplace.length == 0 && (
        <div>
          <h5>Не найдены рендеры для замены</h5>
          <p className="t2">
            Экспортируйте хотя бы один рендер или проверьте название проекта —
            оно должно совпадать с названием искомых фреймов
          </p>
        </div>
      )}
      <ScrollPanel isOpen fill disableScroll={false}>
        <div style={{ display: "flex", gap: "10px" }}>
          {rendersToReplace.map((render) => {
            const selected =
              options.figmaOptions.framesToUpdate.includes(render);
            return (
              <Radio
                text={render.name}
                icon={
                  render.nodeData.type == PluginNodeType.linkedRender
                    ? LinkedIcon
                    : undefined
                }
                onClick={() => {
                  if (selected)
                    updateOption("figmaOptions", {
                      ...options.figmaOptions,
                      framesToUpdate:
                        options.figmaOptions.framesToUpdate.filter(
                          (frame) => frame !== render
                        ),
                    });
                  else
                    updateOption("figmaOptions", {
                      ...options.figmaOptions,
                      framesToUpdate: [
                        ...options.figmaOptions.framesToUpdate,
                        render,
                      ],
                    });
                }}
                isActive={selected}
                darker={!selected}
              />
            );
          })}
        </div>
      </ScrollPanel>
    </>
  );

  const button = (
    <FigmaLoader
      action={action}
      text="Экспорт в Figma"
      frozen={
        !(
          options.renderOptions.render ||
          options.figmaOptions.linkedRender ||
          options.figmaOptions.framesToUpdate.length > 0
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
