export const routes = {
  home: "/",
  editor: "/editor",
  library: "/library",
  loadLocal: "/load/local",
  loadFigma: "/load/figma",
} as const;
export type AppRoute = (typeof routes)[keyof typeof routes];
