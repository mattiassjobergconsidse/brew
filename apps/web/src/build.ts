/** This app build's ID (injected by Vite; see vite.config.ts). Sent in every network hello. */
declare const __BRYGD_BUILD__: string | undefined;

export const BUILD_ID: string = typeof __BRYGD_BUILD__ === "string" ? __BRYGD_BUILD__ : "test";
