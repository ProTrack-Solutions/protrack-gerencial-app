// O push é só do app instalado; no navegador nada disso existe.
export type PushPermission = "granted" | "denied" | "undetermined";

export const getPushPermission = async (): Promise<PushPermission> => "granted";
export const registerForPush = async (_deviceToken?: unknown) => {};
export const unregisterFromPush = async () => {};
