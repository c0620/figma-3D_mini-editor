import { Texture } from "three";

type DataTextureImage = {
  data: ArrayLike<number>;
  width: number;
  height: number;
};

export function isDrawableImageSource(
  image: Texture["image"]
): image is HTMLImageElement | HTMLCanvasElement | ImageBitmap {
  return (
    image instanceof HTMLImageElement ||
    image instanceof HTMLCanvasElement ||
    image instanceof ImageBitmap
  );
}

export function isDataTextureImage(
  image: Texture["image"]
): image is DataTextureImage {
  if (typeof image !== "object" || image === null) return false;
  const candidate = image as Partial<DataTextureImage>;
  return (
    candidate.data != null &&
    typeof candidate.width === "number" &&
    typeof candidate.height === "number"
  );
}
