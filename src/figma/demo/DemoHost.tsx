import { useEffect, useRef, useState } from "react";
import {
  attachFigmaAPIEmulator,
  FigmaAPIEmulator,
  type EmulatePluginNodes,
} from "./figmaApiEmulator";
import { type DragEvent, type MouseEvent } from "react";

import styles from "./DemoHost.module.scss";
import { PluginNodeType } from "@shared/types";
import { FigmaNode } from "./FigmaNode";
import Close from "@images/icons/descriptive/closeX.svg?react";
import logo from "@images/3Deditor.png";

export type DemoNode = {
  [T in PluginNodeType]: EmulatePluginNodes[T] &
    (T extends PluginNodeType.textureSection
      ? { urls: string[] }
      : { url: string });
};

const emulator = new FigmaAPIEmulator();

export function isEmulatedNode<T extends PluginNodeType>(
  node: EmulatePluginNodes[PluginNodeType],
  type: T
): node is EmulatePluginNodes[T] {
  return node.nodeData.type === type;
}

export function calcClickCoords(
  e: MouseEvent<HTMLDivElement> | DragEvent<HTMLDivElement>
) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  return { x: x, y: y };
}

export function useDragPosition() {
  const clickPosition = useRef({ x: 0, y: 0 });
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);

  const onDragStart = (e: DragEvent<HTMLDivElement>) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "");
    clickPosition.current = calcClickCoords(e);
  };
  const move = (e: DragEvent<HTMLElement>) => {
    if (e.pageX === 0 && e.pageY === 0) return;
    setCoords({
      x: e.pageX - clickPosition.current.x,
      y: e.pageY - clickPosition.current.y,
    });
  };

  return { coords, onDragStart, onDrag: move, onDragEnd: move };
}

function createDemoNodes(urlsToDispose: string[]) {
  return Array.from(emulator.nodes.values()).map((node) => {
    if (isEmulatedNode(node, PluginNodeType.textureSection)) {
      const urls: string[] = [];
      node.textures.map((t) => {
        const u = URL.createObjectURL(new Blob([t.bytes]));
        urlsToDispose.push(u);
        urls.push(u);
      });
      return { ...node, urls };
    } else {
      const url = URL.createObjectURL(new Blob([node.bytes]));
      urlsToDispose.push(url);
      return { ...node, url };
    }
  });
}

export function DemoHost() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [windowOpen, setWindowOpen] = useState(true);

  const [nodes, setNodes] = useState<DemoNode[PluginNodeType][]>([]);

  const topElementRef = useRef<HTMLDivElement>(null);
  const urlsRef = useRef<string[]>([]);

  const { coords, onDragStart, onDrag, onDragEnd } = useDragPosition();

  useEffect(() => {
    if (!windowOpen) {
      emulator.fastOpenNode = null;
      return;
    }

    const iframe = iframeRef.current;
    if (!iframe) return;
    return attachFigmaAPIEmulator(iframe, emulator);
  }, [windowOpen]);

  useEffect(() => {
    return emulator.subscribe(() => {
      const urlsToDispose: string[] = [];
      setNodes(() => createDemoNodes(urlsToDispose));
      urlsRef.current = urlsToDispose;
    });
  }, []);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [nodes]);

  return (
    <div
      className={styles.figmaBg}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
    >
      {windowOpen && (
        <div
          draggable
          className={styles.pluginWindow}
          style={
            coords
              ? { top: coords.y, left: coords.x, transform: "none" }
              : undefined
          }
          onDragStart={(e) => {
            iframeRef.current?.style.setProperty("pointer-events", "none");
            onDragStart(e);
          }}
          onDrag={onDrag}
          onDragEnd={(e) => {
            iframeRef.current?.style.removeProperty("pointer-events");
            onDragEnd(e);
          }}
        >
          <div className={styles.windowNav}>
            <div className={styles.navGroup}>
              <img src={logo} />
              <h1>3D: mini-editor</h1>
            </div>
            <button onClick={() => setWindowOpen(false)}>
              <Close />
            </button>
          </div>
          <iframe
            ref={iframeRef}
            src={window.location.href}
            title="3D mini-editor"
            style={{ width: "1600px", height: "900px", border: "none" }}
          />
        </div>
      )}
      <div className={styles.buttons}>
        {!windowOpen && (
          <button
            className={styles.openPlugin}
            onClick={() => setWindowOpen(true)}
          >
            Open
          </button>
        )}
        <button className={styles.openPlugin}>Try in figma</button>
      </div>
      {nodes.map((node) => (
        <FigmaNode
          key={node.nodeID}
          node={node}
          topElement={topElementRef}
          openAction={() => {
            if (!windowOpen) {
              emulator.fastOpenNode = isEmulatedNode(
                node,
                PluginNodeType.linkedRender
              )
                ? node
                : null;
              setWindowOpen(true);
            } else {
              setWindowOpen(false);

              setTimeout(() => {
                emulator.fastOpenNode = isEmulatedNode(
                  node,
                  PluginNodeType.linkedRender
                )
                  ? node
                  : null;
                setWindowOpen(() => true);
              }, 1);
            }
          }}
          deleteAction={() => emulator.deleteNode(node)}
        />
      ))}
    </div>
  );
}
