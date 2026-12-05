import { useRef, useState } from "react";
import { BaseModal } from "../BaseModal";
import { ActionButton, MainButton, OptionButton } from "@atoms/buttons/Button";
import { CardAsset } from "@molecules/cards/CardAsset/CardAsset";
import styles from "./AddObjectModalContent.module.scss";
import { FileInput } from "@atoms/inputs/FileInputs";
import { useSceneAddition } from "@/app/ApplicationKernelContext";
import { useSessionStore } from "@/store/sessionStore";
import { Torus } from "@react-three/drei";
import { ImportTypes, type DeviceImportFormat } from "@/types/io";

export function AssetPreview({ assetId }: { assetId: string }) {
  console.log(assetId);
  return <Torus />;
}

export function AddObjectModalContent({ hidden }: { hidden: boolean }) {
  const modalAction = useSessionStore((s) => s.setModalType);
  const addObject = useSceneAddition();

  const [loadType, setLoadType] = useState<"local" | "library">("library");

  const [file, setFile] = useState<{
    type: DeviceImportFormat;
    input: File;
  } | null>(null);
  const [hoverID, setHoverID] = useState<string | null>(null);

  if (hidden) return;

  const mockCards: CardAsset[] = [];
  for (let i = 0; i < 50; i++) {
    const toPush = {
      id: i.toString(),
      title: "Test Asset",
      description: "Размер файла: 10МБ Количество полигонов: 102020",
      tag: "test",
      image: "t",
    };
    if (i % 2) {
      toPush.tag = "best";
    }
    mockCards.push(toPush);
  }

  return (
    <BaseModal
      size="default"
      title="Добавить объект"
      buttonTitle={
        loadType == "library"
          ? "Загрузить с устройства"
          : "Загрузить из библиотеки ассетов"
      }
      buttonAction={() =>
        loadType == "library" ? setLoadType("local") : setLoadType("library")
      }
    >
      {loadType == "library" ? (
        <div>
          <div className={styles.row}>
            <h3>{mockCards.length} ассетов по 1 категории</h3>
            <div className={styles.tabRow}>
              <OptionButton
                text={"Все"}
                onClick={function (): void {
                  throw new Error("Function not implemented.");
                }}
              />
              <OptionButton
                text={"Все"}
                onClick={function (): void {
                  throw new Error("Function not implemented.");
                }}
              />
              <OptionButton
                text={"Все"}
                onClick={function (): void {
                  throw new Error("Function not implemented.");
                }}
              />
            </div>
          </div>
          <div className={styles.library}>
            {mockCards.map((card) => (
              <CardAsset
                card={card}
                toggleActiveID={(v) => setHoverID(v)}
                isActive={card.id == hoverID}
                onClick={() => {
                  throw new Error("CardAsset: addition not implemented");
                }}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.loadForm}>
          <FileInput onUpload={(type, input) => setFile({ type, input })} />
          <MainButton
            text="Добавить в сцену"
            onClick={() => {
              if (file) {
                addObject({
                  source: ImportTypes.device,
                  type: file.type,
                  input: file.input,
                  intent: "AddScene",
                }).then(() => modalAction(null));
              }
            }}
            frozen={file == null}
          />
        </div>
      )}
    </BaseModal>
  );
}
