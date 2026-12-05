import { NavTitle } from "@atoms/buttons/Navigation";
import styles from "./ImportScreen.module.scss";
import { TextBlock } from "@atoms/outputs/TextBlock";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import InfoIcon from "@images/icons/descriptive/info.svg?react";
import { ImportTypes } from "@/types/io";
import type { SceneTransferFacade } from "@/io/sceneTransferFacade";
import type { LinkedRenderNode } from "@shared/types";
import { routes } from "@/types/pages";
import { CardLinkedRender } from "@molecules/cards/CardLinkedRender/CardLinkedRender";
import { useNavigate } from "react-router";

export function ImportFigma({
  action,
  setLoadStatus,
  getImportCandidates,
}: {
  action: SceneTransferFacade["importScene"];
  setLoadStatus: Dispatch<SetStateAction<boolean>>;
  getImportCandidates: SceneTransferFacade["getFigmaImportCandidates"];
}) {
  const navigate = useNavigate();

  const [nodes, setNodes] = useState<LinkedRenderNode[] | null>(null);

  useEffect(() => {
    async function loadNodes() {
      const nodes = await getImportCandidates();
      if (nodes) setNodes(nodes);
    }
    loadNodes();
  }, []);
  return (
    <div className={styles.loadScreen}>
      <NavTitle title={"Загрузка из Figma"} to={routes.home} />
      <div className={styles.stack}>
        <TextBlock Icon={InfoIcon}>
          <p>
            Продолжайте работу с ранее загруженной в Figma 3D-сценой без
            повторной настройки материалов и камеры. Вы можете импортировать
            сцену с любого аккаунта и устройства. Для работы с данной функцией:
            <ul className="list">
              <li>Экспортируйте сцену в Figma как связанный рендер</li>
              <li>
                Не удаляйте файлы текстур, экспортированные вместе с рендером
              </li>
              <li>
                В Figma выберите фрейм со связанным рендером — сцена будет
                загружена автоматически
              </li>
            </ul>
          </p>
        </TextBlock>
        <div>
          {nodes &&
            nodes.map((node) => (
              <CardLinkedRender
                node={node}
                action={() => {
                  setLoadStatus(true);
                  action({
                    source: ImportTypes.figma,
                    frame: node,
                    intent: "LoadScene",
                  })
                    .then((result) => {
                      setLoadStatus(false);
                      if (result) navigate(routes.editor);
                    })
                    .catch((e) => {
                      console.error(e);
                      setLoadStatus(false);
                    });
                }}
              />
            ))}
        </div>
      </div>
    </div>
  );
}
