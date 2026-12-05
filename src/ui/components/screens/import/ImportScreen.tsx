import { useTransfer } from "@/app/ApplicationKernelContext";
import { useState } from "react";
import { ImportDevice } from "./ImportDevice";
import { ImportFigma } from "./ImportFigma";
import { LoaderModal } from "../../templates/modal/loader/LoaderModal";

export function ImportScreen({ type }: { type: "Local" | "Figma" }) {
  const transferFacade = useTransfer();
  const [loadStatus, setLoadStatus] = useState(false);
  return (
    <>
      {type == "Local" && (
        <ImportDevice
          action={transferFacade.importScene}
          setLoadStatus={setLoadStatus}
        />
      )}
      {type == "Figma" && (
        <ImportFigma
          action={transferFacade.importScene}
          setLoadStatus={setLoadStatus}
          getImportCandidates={transferFacade.getFigmaImportCandidates}
        />
      )}
      {loadStatus && <LoaderModal />}
    </>
  );
}
