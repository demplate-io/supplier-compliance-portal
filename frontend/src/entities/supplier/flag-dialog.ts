import { createContext, useContext } from "react";

/** Opens the flag dialog, with `supplierId` already picked. The flag-supplier feature provides it. */
export const FlagDialogContext = createContext<(supplierId?: string) => void>(() => {});

export const useFlagDialog = () => useContext(FlagDialogContext);
