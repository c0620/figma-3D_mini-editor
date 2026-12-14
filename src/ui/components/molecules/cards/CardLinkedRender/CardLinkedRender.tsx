import type { RefCallback } from "react";
import { MidiButton } from "@atoms/buttons/Button";
import styles from "./../cardsBase.module.scss";

export function CardLinkedRender({
  id,
  title,
  onRef,
  action,
}: {
  id: string;
  title: string;
  onRef: RefCallback<HTMLDivElement>;
  action: () => void;
}) {
  return (
    <div className={styles.cardChoice} id={id} ref={onRef}>
      <div className={styles.cardImageContainer}>
        <img className={styles.choiceImage} />
      </div>
      <h3>{title}</h3>
      <MidiButton onClick={action} text="Загрузить" />
    </div>
  );
}
