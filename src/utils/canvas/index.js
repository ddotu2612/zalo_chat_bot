export * from "./help.js";
export * from "./info.js";
export * from "./color.js";
export * from "./shape.js";
export * from "./event-image.js";
export * from "./game.js";
export * from "./group-card.js";
export * from "./user-card.js";     
export { createUserInfoCardV2  } from "./info-card.js";

import fs from "fs";
import { deleteFile } from "../util.js";

export { createBotInfoImage } from "./info.js";      // .detail
export { createGroupCardV2 } from "./group-card.js"; // .group
export { createUserCardV3 } from "./user-card.js";   // .mycard mới

export function formatNumber(number) {
  return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function isValidUrl(urlString) {
  try {
    new URL(urlString);
    return true;
  } catch (error) {
    return false;
  }
}

export async function clearImagePath(pathFile) {
  await deleteFile(pathFile);
}