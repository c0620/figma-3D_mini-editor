import { Loader } from "@atoms/indicators/Loader";
import { BaseModal } from "../BaseModal";

export function LoaderModal() {
  return (
    <BaseModal size="mini">
      <div
        style={{
          display: "flex",
          flexGrow: 1,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader />
      </div>
    </BaseModal>
  );
}
