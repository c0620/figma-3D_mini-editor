import phone from "@images/start-phone.png";
import sphere from "@images/start-sphere.png";
import suzanne from "@images/start-suzanne.png";

import styles from "./StartScreen.module.scss";
import { CardStart } from "@molecules/cards/CardStart/CardStart";
import { TopTools } from "../../templates/tools/TopTools";
import { useTransfer } from "@/app/ApplicationKernelContext";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { routes } from "@/types/pages";
import { useSessionStore } from "@/store/sessionStore";
import { LoaderModal } from "@/ui/components/templates/modal/loader/LoaderModal";

export default function StartScreen() {
  const transfer = useTransfer();
  const navigate = useNavigate();

  const isFast = useSessionStore((s) => s.isFastOpen);

  useEffect(() => {
    if (!isFast) return;

    (async () => {
      {
        const fastImport = await transfer.fastImportFigma();
        if (fastImport) navigate(routes.editor);
      }
    })();
  }, [transfer]);

  return (
    <>
      {isFast && <LoaderModal />}
      <div className={styles.container}>
        <div className={styles.circle} />
        <TopTools type="app" />
        <div className={styles.text}>
          <h1 className="titleStart">3D: мини-редактор</h1>
          <p className="textStart">
            Переносите собственные или готовые модели, создавайте и редактируйте
            рендеры прямо в Figma
          </p>
        </div>
        <div className={styles.cards}>
          <CardStart
            title="Библиотека ассетов"
            text="Импорт готовых простых объектов и моделей для мокапов"
            image={phone}
            to={routes.library}
          />
          <CardStart
            title="Загрузка из Figma"
            text="Восстановление сцены из фрейма Figma"
            image={sphere}
            to={routes.loadFigma}
          />
          <CardStart
            title="Загрузка с устройства"
            text="Импорт моделей в форматах .fbx, .obj и .glb"
            image={suzanne}
            to={routes.loadLocal}
          />
        </div>
      </div>
    </>
  );
}
