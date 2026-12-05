import clsx from "clsx";
import type { IconComponent } from "../../types/icon";
import styles from "./Radio.module.scss";

export type RadioProps = {
  icon?: IconComponent;
  text: string;
  isActive: boolean;
  onClick: () => void;
  darker?: boolean;
};

export function Radio({
  icon: Icon,
  text,
  onClick,
  isActive,
  isLong = true,
  darker = false,
}: RadioProps & { isLong?: boolean }) {
  return (
    <div
      className={clsx("t3", styles.option, {
        [styles.optionActive]: isActive,
        [styles.darker]: darker,
        accent: isActive,
      })}
      onClick={onClick}
    >
      {Icon && <Icon />}
      {isLong && text}
    </div>
  );
}
