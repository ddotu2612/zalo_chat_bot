import schedule from "node-schedule";
import { MessageType } from "zlbotdqt";
import { dequeueJoin, canJoinNow, markJoinSuccess, enterSafeMode } from "./auto-join.queue.js";
import { checkGroupHealth } from "../group-state/group-state.check.js";

export function startAutoJoinWorker(api, botId) {
  schedule.scheduleJob("*/30 * * * * *", async () => {
    const job = dequeueJoin();
    if (!job) return;
    if (!canJoinNow()) return;

    try {
      await api.joinGroup(job.link);
      markJoinSuccess();

      // hậu kiểm
      const groupId = extractGroupId(job.link);
      const groupInfo = await api.getGroupInfo(groupId);
      const ok = await checkGroupHealth(api, groupId, groupInfo, botId);

      if (!ok) {
        console.log(`⛔ Auto out group ${groupId} (FORBIDDEN)`);
        // await api.leaveGroup(groupId);
      }
    } catch (e) {
      enterSafeMode();
    }
  });
}
