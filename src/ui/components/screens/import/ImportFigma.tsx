import { NavTitle } from "@atoms/buttons/Navigation";
import styles from "./ImportScreen.module.scss";
import { TextBlock } from "@atoms/outputs/TextBlock";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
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

  const [nodes, setNodes] = useState<Record<
    LinkedRenderNode["nodeID"],
    LinkedRenderNode
  > | null>(null);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  const observerRef = useRef<IntersectionObserver>(null);
  const urlsRef = useRef<Record<LinkedRenderNode["nodeID"], string | null>>({});

  useEffect(() => {
    async function loadNodes() {
      const candidates = await getImportCandidates();
      if (candidates) {
        const mappedNodes: Record<
          LinkedRenderNode["nodeID"],
          LinkedRenderNode
        > = {};
        candidates.forEach((c) => {
          mappedNodes[c.nodeID] = c;
        });
        setNodes(mappedNodes);
      }
    }
    loadNodes();
  }, [getImportCandidates]);

  useEffect(() => {
    if (!observerRef.current) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && nodesRef.current) {
            const node = nodesRef.current[entry.target.id];

            if (node && node.preview) {
              const url =
                urlsRef.current[node.nodeID] ??
                URL.createObjectURL(new Blob([node.preview]));
              urlsRef.current[node.nodeID] = url;
              entry.target.getElementsByTagName("img")[0].src = url;
            }
          }
          if (!entry.isIntersecting) {
            const url = urlsRef.current[entry.target.id];
            if (url) {
              URL.revokeObjectURL(url);
              urlsRef.current[entry.target.id] = null;
              entry.target
                .getElementsByTagName("img")[0]
                .removeAttribute("src");
            }
          }
        });
      });
      observerRef.current = observer;
    }

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;

        for (const url of Object.values(urlsRef.current)) {
          if (url) URL.revokeObjectURL(url);
        }
        urlsRef.current = {};
      }
    };
  }, []);

  const cardOnRef = useCallback((element: HTMLDivElement | null) => {
    if (!observerRef.current || !element) return;
    observerRef.current.observe(element);
    return () => observerRef.current?.unobserve(element);
  }, []);

  const createCard = (node: LinkedRenderNode) => (
    <CardLinkedRender
      id={node.nodeID}
      key={node.nodeID}
      title={node.name}
      onRef={cardOnRef}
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
  );

  return (
    <div className={styles.loadScreen}>
      <NavTitle title={"Загрузка из Figma"} to={routes.home} />
      <div className={styles.stackScrollable}>
        <TextBlock Icon={InfoIcon}>
          <p>
            Продолжайте работу с ранее загруженной в Figma 3D-сценой без
            повторной настройки материалов и камеры. Вы можете импортировать
            сцену с любого аккаунта и устройства. Для работы с данной функцией:
          </p>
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
        </TextBlock>
        <div className={styles.cardsContainer}>
          {nodes && Object.values(nodes).map((node) => createCard(node))}
        </div>
      </div>
    </div>
  );
}
