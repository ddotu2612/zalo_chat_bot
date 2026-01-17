import { handleReactionConfirmJoinGroup } from "../commands/bot-manager/remote-action-group.js";
// import { handleReactionConfirmAutoJoin } from "../service-hahuyhoang/anti-service/auto-join.js";


//Xử Lý Sự Kiện Reaction
export async function reactionEvents(api, reaction) {
  if (await handleReactionConfirmJoinGroup(api, reaction)) return;
  // if (await handleTikTokReaction(api, reaction)) return;
  // if (await handleReactionConfirmAutoJoin(api, reaction)) return;
}
