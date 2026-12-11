import { PluginNodeType } from "@shared/types";
import {
  calcClickCoords,
  isEmulatedNode,
  useDragPosition,
  type DemoNode,
} from "./DemoHost";
import styles from "./FigmaNode.module.scss";
import { useState, type RefObject } from "react";

const MX_FRAME_SIZE = 400;

function normalizeNodeSize(
  width: number,
  height: number,
  max: number
): [number, number] {
  const longest = width > height ? width : height;
  const other = width + height - longest;
  const normalized: [number, number] =
    other === width ? [other, longest] : [longest, other];

  const kf = longest / max;
  normalized.forEach((s, i) => (normalized[i] = s / kf));

  return normalized;
}

function SectionNode({
  node,
}: {
  node: DemoNode[PluginNodeType.textureSection];
}) {
  return (
    <figure>
      <figcaption>{node.name}</figcaption>
      <div className={styles.textureSection}>
        {node.textures.map((t, i) => {
          const [width, height] = normalizeNodeSize(
            t.size.width,
            t.size.height,
            MX_FRAME_SIZE
          );

          return (
            <figure key={t.nodeID}>
              <figcaption>{t.name}</figcaption>
              <img
                draggable={false}
                src={node.urls[i]}
                style={{
                  height: height,
                  width: width,
                }}
              />
            </figure>
          );
        })}
      </div>
    </figure>
  );
}

function FrameNode({
  node,
}: {
  node: DemoNode[Exclude<PluginNodeType, PluginNodeType.textureSection>];
}) {
  return (
    <figure>
      <figcaption>{node.name}</figcaption>
      <img
        draggable={false}
        src={node.url}
        style={{
          height: node.size.height,
          width: node.size.width,
        }}
      />
    </figure>
  );
}

export function FigmaNode({
  node,
  topElement,
  openAction,
  deleteAction,
}: {
  node: DemoNode[PluginNodeType];
  topElement: RefObject<HTMLDivElement | null>;
  openAction: () => void;
  deleteAction: () => void;
}) {
  const [popoverCoords, setPopoverCoords] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const { coords, onDragStart, onDrag, onDragEnd } = useDragPosition();

  return (
    <div
      draggable
      style={{
        position: "absolute",
        left: coords?.x ?? 0,
        top: coords?.y ?? 0,
      }}
      onDragStart={(e) => {
        if (topElement.current) topElement.current.style.zIndex = "1";
        topElement.current = e.currentTarget;
        e.currentTarget.style.zIndex = "2";
        onDragStart(e);
      }}
      onDrag={onDrag}
      onDragEnd={onDragEnd}
      onClick={(e) =>
        popoverCoords
          ? setPopoverCoords(null)
          : setPopoverCoords(calcClickCoords(e))
      }
      onPointerLeave={() => setPopoverCoords(null)}
    >
      {popoverCoords && (
        <div
          className={styles.popover}
          style={{ top: popoverCoords.y, left: popoverCoords.x }}
        >
          <div>
            <h3>{node.name}</h3>
            <table>
              <thead>
                <tr>
                  <td colSpan={2}>Common properties</td>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>ID:</td>
                  <td>{node.nodeID}</td>
                </tr>
                <tr>
                  <td>Scene ID:</td>
                  <td>{node.nodeData.sceneID}</td>
                </tr>
                {!isEmulatedNode(node, PluginNodeType.textureSection) && (
                  <tr>
                    <td>Size W/H:</td>
                    <td>
                      {node.size.width} / {node.size.height}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <table>
              <thead>
                <tr>
                  <td colSpan={2}>{node.nodeData.type} properties</td>
                </tr>
              </thead>
              <tbody>
                {isEmulatedNode(node, PluginNodeType.textureSection) && (
                  <tr>
                    <td>Texture count:</td>
                    <td>{node.textures.length}</td>
                  </tr>
                )}
                {isEmulatedNode(node, PluginNodeType.texture) && (
                  <>
                    <tr>
                      <td>Material name:</td>
                      <td>{node.nodeData.materialName}</td>
                    </tr>
                    <tr>
                      <td>Material slot:</td>
                      <td>{node.nodeData.materialSlot}</td>
                    </tr>
                  </>
                )}
                {isEmulatedNode(node, PluginNodeType.linkedRender) && (
                  <>
                    <tr>
                      <td>Camera data:</td>
                      <td>
                        {node.nodeData.camera.slice(0, 80)}...{"}"}
                      </td>
                    </tr>
                    <tr>
                      <td>Texture section ID:</td>
                      <td>{node.nodeData.textureSectionID}</td>
                    </tr>
                  </>
                )}
                {isEmulatedNode(node, PluginNodeType.plainRender) && (
                  <tr>
                    <td>Camera data:</td>
                    <td>
                      {node.nodeData.camera.slice(0, 80)}...{"}"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {isEmulatedNode(node, PluginNodeType.linkedRender) && (
              <button
                className={styles.openButton}
                onClick={() => openAction()}
              >
                Open in plugin
              </button>
            )}
            <button
              className={styles.deleteButton}
              onClick={() => deleteAction()}
            >
              Delete
            </button>
          </div>
        </div>
      )}
      {isEmulatedNode(node, PluginNodeType.textureSection) ? (
        <SectionNode node={node} />
      ) : (
        <FrameNode node={node} />
      )}
    </div>
  );
}
