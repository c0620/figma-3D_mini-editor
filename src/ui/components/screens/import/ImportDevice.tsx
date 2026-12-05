import { FileInput } from "@atoms/inputs/FileInputs";
import { MainButton, SquareButton } from "@atoms/buttons/Button";
import { useTransfer } from "@/app/ApplicationKernelContext";
import { NavTitle } from "@atoms/buttons/Navigation";
import styles from "./ImportScreen.module.scss";
import { TextBlock } from "@atoms/outputs/TextBlock";
import { useState, type Dispatch, type SetStateAction } from "react";
import InfoIcon from "@images/icons/descriptive/info.svg?react";
import { ImportTypes } from "@/types/io";
import type { SceneTransferFacade } from "@/io/sceneTransferFacade";
import { routes } from "@/types/pages";
import { useNavigate } from "react-router";

export function ImportDevice({
  action,
  setLoadStatus,
}: {
  action: SceneTransferFacade["importScene"];
  setLoadStatus: Dispatch<SetStateAction<boolean>>;
}) {
  const [isLoad, setIsLoad] = useState(false);

  return (
    <div className={styles.loadScreen}>
      <NavTitle title={"Загрузка с устройства"} to={routes.home} />
      <div className={styles.stack}>
        <TextBlock Icon={InfoIcon}>
          <p>
            Загружайте для дальнейшего просмотра и редактирования модели с
            вашего устройства в форматах .obj, .fbx и .glb.
          </p>
        </TextBlock>
        <FileInput
          onUpload={(type, file) =>
            action({
              source: ImportTypes.device,
              type,
              input: file,
              intent: "LoadScene",
            })
              .then((id) => {
                setLoadStatus(false);
                if (id) setIsLoad(true);
              })
              .catch((e) => {
                console.error(e);
                setLoadStatus(false);
              })
          }
        />
      </div>
      <MainButton
        text="Импортировать модель"
        to={isLoad ? routes.editor : null}
        frozen={!isLoad}
      />
    </div>
  );
}
