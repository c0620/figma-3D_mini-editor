import { NavLink } from "react-router";
import { ActionButton } from "@atoms/buttons/Button";
import styles from "./../cardsBase.module.scss";
import { Tag } from "@atoms/outputs/Tag";
import { Canvas, useFrame } from "@react-three/fiber";
import { Torus } from "@react-three/drei";
import { useRef, useState } from "react";
import { Mesh, Object3D } from "three";

export type CardAsset = {
  id: string;
  tag: string;
  title: string;
  description: string;
  image: string;
};

function Asset() {
  const torus = useRef<Mesh | null>(null);
  useFrame((_, delta) => {
    if (torus.current) {
      torus.current.rotateY(delta);
    }
  });
  return <Torus ref={torus}></Torus>;
}

export function CardAsset({
  card,
  toggleActiveID,
  onClick,
  isActive,
}: {
  card: CardAsset;
  toggleActiveID: (id: string | null) => void;
  onClick: () => void;
  isActive: boolean;
}) {
  const slotRef = useRef(null);
  return (
    <div
      className={styles.cardChoice}
      onMouseEnter={() => toggleActiveID(card.id)}
      onMouseLeave={() => toggleActiveID(null)}
    >
      <Tag text={card.tag} />

      {isActive ? (
        <Canvas>
          <Torus />
        </Canvas>
      ) : (
        <img src={card.image} />
      )}
      <h2>{card.tag}</h2>
      <p>{card.description}</p>
      <ActionButton text="Добавить в сцену" onClick={onClick} />
    </div>
  );
}
