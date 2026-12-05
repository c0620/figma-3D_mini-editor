import { create } from "zustand";

import type { ObjectRef, ObjectID, SceneCamera } from "@/types/scene";
import { IDs } from "@/io/sceneEncoder";
import type {
  Notification,
  PendingQuestion,
  StackedNotification,
} from "@/services/alert/types";
import type { QuestionCode } from "@/outcomes/errors";

type colorTheme = "Light" | "Dark";
type windowSize = "Small" | "Large";
export type ObjectToolMode = "translate" | "rotate" | "scale";
export type ModalType = "addObject" | "export" | "help" | null;

export interface UiState {
  colorTheme: colorTheme;
  windowSize: windowSize;
  activeObjectRef: ObjectRef | null;
  activeCameraID: ObjectID;
  projectName: string;
  notifications: StackedNotification[];
  decisions: PendingQuestion[];
  canUndo: boolean;
  canRedo: boolean;
  activeObjectTool: ObjectToolMode | null;
  isCameraPreview: boolean;
  isParamsClosed: boolean;
  cameraCustomAngle: Pick<SceneCamera, "azimuth" | "polar" | "target"> | null;
  modalType: ModalType;
  isFastOpen: boolean;
}

interface UiActions {
  setColorTheme(theme: colorTheme): void;
  setWindowSize(size: windowSize): void;
  setActiveObjectRef(ref: ObjectRef | null): void;
  setActiveCameraID(id: ObjectID): void;
  setProjectName(name: string): void;
  pushNotification(notification: StackedNotification): void;
  removeNotification(id: string): void;
  pushDecision(question: PendingQuestion): void;
  removeDecision(id: string): void;
  setHistoryFlags(canUndo: boolean, canRedo: boolean): void;
  setActiveObjectTool(tool: ObjectToolMode | null): void;
  toggleCameraPreview(): void;
  toggleParamsClosed(): void;
  setCameraCustomAngle(
    value: Pick<SceneCamera, "azimuth" | "polar" | "target">
  ): void;
  setModalType(type: ModalType): void;
  setFastOpen(isFast: boolean): void;
}

export const useSessionStore = create<UiState & UiActions>((set) => ({
  colorTheme: "Dark",
  windowSize: "Large",
  activeObjectRef: null,
  activeCameraID: IDs.PluginCamera,
  projectName: "",
  notifications: [],
  decisions: [],
  canUndo: false,
  canRedo: false,
  activeObjectTool: null,
  isCameraPreview: false,
  isParamsClosed: false,
  cameraCustomAngle: null,
  modalType: null,
  isFastOpen: true,

  setColorTheme: (theme) => set({ colorTheme: theme }),
  setWindowSize: (size) => set({ windowSize: size }),
  setActiveObjectRef: (ref) => set({ activeObjectRef: ref }),
  setActiveCameraID: (id) => set({ activeCameraID: id }),
  setProjectName: (name) => set({ projectName: name }),
  pushNotification: (notification) =>
    set((s) => ({ notifications: [...s.notifications, notification] })),
  removeNotification: (id) =>
    set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
  pushDecision: (question) =>
    set((s) => ({ decisions: [...s.decisions, question] })),
  removeDecision: (id) =>
    set((s) => ({ decisions: s.decisions.filter((q) => q.id != id) })),
  setHistoryFlags: (canUndo, canRedo) => set({ canUndo, canRedo }),
  setActiveObjectTool: (tool) => set({ activeObjectTool: tool }),
  toggleCameraPreview: () =>
    set((state) => ({
      isCameraPreview: !state.isCameraPreview,
    })),
  toggleParamsClosed: () =>
    set((state) => ({ isParamsClosed: !state.isParamsClosed })),
  setCameraCustomAngle: (value) =>
    set({
      cameraCustomAngle: {
        azimuth: value.azimuth,
        polar: value.polar,
        target: value.target,
      },
    }),
  setModalType: (type) => set({ modalType: type }),
  setFastOpen: (isFast) =>
    set({
      isFastOpen: isFast,
    }),
}));
