import { useTransfer } from "@/app/ApplicationKernelContext";
import { BaseModal } from "../BaseModal";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useSessionStore } from "@/store/sessionStore";
import {
  type ExportOptions,
  type FigmaOptions,
  type FileOptions,
  ExportTypes,
} from "@/types/io";
import { MidiButton } from "@atoms/buttons/Button";
import { TextBlock } from "@atoms/outputs/TextBlock";
import { ToggleSettings } from "@molecules/inputs/ToggleSettings";
import styles from "./ExportModal.module.scss";
import { NumberFieldPairSettings } from "@/ui/components/molecules/inputs/NumberFieldSettings";
import type { RenderOptions } from "@/types/render";
import { produce } from "immer";
import clsx from "clsx";
import { useSceneStore } from "@/store/sceneStore";
import { Loader } from "@/ui/components/atoms/indicators/Loader";

import infoIcon from "@images/icons/descriptive/info.svg?react";
import type { InputPairValues } from "@/ui/components/atoms/inputs/TextInputs";
import type { SceneCamera } from "@/types/scene";
import { ExportFigma } from "./ExportFigma";
import { ExportDevice } from "./ExportDevice";

type ModalType = "figma" | "device";
type ModalState = "settings" | "loading" | "success" | "finish";
type ModalData = { type: ModalType; state: ModalState };

export const ExportModalContext = createContext<
  [ModalData, Dispatch<SetStateAction<ModalData>>] | null
>(null);

function toRatio(
  [width, height]: InputPairValues,
  aspect: SceneCamera["aspect"]
): [number, number] {
  const other = width
    ? (width * aspect[1]) / aspect[0]
    : (height! * aspect[0]) / aspect[1];

  return [width ?? other, height ?? other];
}

export function ImageSettings({
  renderOptions,
  aspect,
  updateOption,
  children,
}: {
  renderOptions: RenderOptions;
  aspect: SceneCamera["aspect"];
  updateOption: <K extends keyof ExportOptions>(
    k: K,
    v: ExportOptions[K]
  ) => void;
  children?: ReactNode;
}) {
  return (
    <>
      <h3 className="h2">Изображение</h3>
      <div className={styles.gridInner}>
        <ToggleSettings
          title="Экспортировать рендер"
          value={renderOptions.render!}
          frozen={false}
          onChange={() =>
            updateOption("renderOptions", {
              ...renderOptions,
              render: !renderOptions.render,
            })
          }
        />
        <div
          className={clsx(styles.gridInner, {
            [styles.gridInnerFrozen]: !renderOptions.render,
          })}
        >
          <NumberFieldPairSettings
            title="Разрешение"
            label="Соотношение сторон рендера"
            field={{
              label1: "w",
              label2: "h",
              value1: renderOptions.width + "",
              value2: renderOptions.height + "",
              onApply: (...values: InputPairValues) => {
                const [newWidth, newHeight] = toRatio(values, aspect);
                updateOption("renderOptions", {
                  ...renderOptions,
                  width: newWidth,
                  height: newHeight,
                });
              },
              isActive: false,
            }}
          />
          <ToggleSettings
            title="Прозрачность"
            label="Сохранить прозрачный фон изображения вместо белого"
            value={renderOptions.transparentBackground}
            frozen={!renderOptions.render}
            onChange={() =>
              updateOption("renderOptions", {
                ...renderOptions,
                transparentBackground: !renderOptions.transparentBackground,
              })
            }
          />
          {children}
        </div>
      </div>
    </>
  );
}

export function ExportModalLayout({
  show,
  info,
  left,
  right,
  button,
}: {
  show: boolean;
  info: ReactNode;
  left: ReactNode;
  right: ReactNode;
  button: ReactNode;
}) {
  return (
    <div className={clsx(styles.grid, { [styles.hidden]: !show })}>
      <TextBlock className={styles.gridInfo} Icon={infoIcon}>
        {info}
      </TextBlock>
      <TextBlock max className={styles.gridSetL}>
        {left}
      </TextBlock>
      <TextBlock max className={styles.gridSetR}>
        {right}
      </TextBlock>
      <div className={styles.gridButton}>{button}</div>
    </div>
  );
}

function ModalStateWrapper({ children }: { children: React.ReactNode }) {
  const [modalData, setModalData] = useContext(ExportModalContext)!;
  return (
    <>
      <BaseModal
        size={
          modalData.state == "loading" || modalData.state == "success"
            ? "mini"
            : "default"
        }
        title="Export Scene"
        buttonTitle={modalData.type == "device" ? "figma" : "device"}
        buttonAction={() =>
          setModalData({
            ...modalData,
            type: modalData.type == "device" ? "figma" : "device",
          })
        }
      >
        {children}
      </BaseModal>
    </>
  );
}

export function ExportModal({ hidden }: { hidden: boolean }) {
  const type = useSessionStore((s) => s.modalType);
  const setType = useSessionStore((s) => s.setModalType);
  const transfer = useTransfer();

  const activeCameraID = useSessionStore((s) => s.activeCameraID);
  const cameras = useSceneStore((s) => s.scene?.cameras);

  const [modalData, setModalData] = useState<ModalData>({
    state: "settings",
    type: "device",
  });

  const getPreviousRenders = useMemo(transfer.getPreviousRenderNodes, [
    modalData.state,
  ]);

  useEffect(() => {
    if (modalData.state == "finish") {
      setType(null);
      setModalData({ state: "settings", type: "device" });
    }
  }, [type, setType, modalData.state]);

  const activeCamera = cameras ? cameras[activeCameraID] : null;
  const aspect = activeCamera ? activeCamera.aspect : [0, 0];

  const initialRenderSize: InputPairValues =
    aspect[0] > aspect[1] ? [undefined, 1000] : [1000, undefined];

  const [exportOptions, setExportOptions] = useState<ExportOptions>(() => {
    const renderOptions: RenderOptions = {
      transparentBackground: false,
      width: toRatio(initialRenderSize, aspect)[0],
      height: toRatio(initialRenderSize, aspect)[1],
      render: true,
    };

    const fileOptions: FileOptions = {
      appendTextures: false,
      onlyVisible: true,
      file: false,
    };

    const figmaOptions: FigmaOptions = {
      linkedRender: false,
      overwriteRenders: false,
      framesToUpdate: [],
    };

    return {
      renderOptions,
      fileOptions,
      figmaOptions,
    };
  });

  if (!activeCamera || hidden) return;

  const updateOption = <K extends keyof ExportOptions>(
    k: K,
    v: ExportOptions[K]
  ) => {
    setExportOptions((state: ExportOptions) =>
      produce(state, (d: ExportOptions) => {
        d[k] = v;
      })
    );
  };

  return (
    <>
      {type == "export" && (
        <ExportModalContext value={[modalData, setModalData]}>
          <ModalStateWrapper>
            {modalData.type == "device" && (
              <ExportDevice
                options={exportOptions}
                updateOption={updateOption}
                action={() =>
                  transfer.exportScene({
                    format: exportOptions,
                    to: ExportTypes.device,
                  })
                }
                aspect={activeCamera.aspect}
                showContent={modalData.state == "settings"}
              />
            )}
            {modalData.type == "figma" && (
              <ExportFigma
                options={exportOptions}
                updateOption={updateOption}
                action={() =>
                  transfer.exportScene({
                    format: exportOptions,
                    to: ExportTypes.figma,
                  })
                }
                aspect={activeCamera.aspect}
                showContent={modalData.state == "settings"}
                rendersToReplace={Array.from(getPreviousRenders.values())}
              />
            )}
            {modalData.state == "loading" && (
              <div
                style={{
                  display: "flex",
                  flexGrow: 1,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Loader />
              </div>
            )}
            {modalData.state == "success" && (
              <div className={styles.success}>
                <div>
                  <h2 className={clsx("h2", styles.successHeader)}>Успех!</h2>
                  <p className="t2">
                    Экспорт завершён.
                    <br />
                    Можете продолжить работу с проектом, начать новый или
                    закрыть плагин
                  </p>
                </div>
                <MidiButton
                  onClick={() => {
                    setModalData((prev) => ({ ...prev, state: "finish" }));
                    setType(null);
                  }}
                  isActive={true}
                  text="Закрыть окно"
                />
              </div>
            )}
          </ModalStateWrapper>
        </ExportModalContext>
      )}
    </>
  );
}
