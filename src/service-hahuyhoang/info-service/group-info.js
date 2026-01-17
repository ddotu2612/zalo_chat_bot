import { MessageType } from "zlbotdqt";
import { createGroupCardV2, clearImagePath } from "../../utils/canvas/index.js";
import { sendMessageWarning } from "../chat-zalo/chat-style/chat-style.js";
import { getUserInfoData } from "./user-info.js";


const groupInfoCache = new Map();
const CACHE_DURATION = 10000; // cache 10s

// ========== Lệnh .group ==========
export async function groupInfoCommand(api, message) {
  const threadId = message.threadId;

  try {
    const groupInfo = await getGroupInfoData(api, threadId);
    const owner = await getUserInfoData(api, groupInfo.creatorId);

    // build object groupInfo cho card
    const cardInfo = {
      name: groupInfo.name,
      ownerName: owner?.name || "Unknown",
      groupId: groupInfo.groupId,
      avatar: groupInfo.fullAvt || groupInfo.avt,
      createdAt: groupInfo.createdTime,
      members: groupInfo.totalMember || groupInfo.memberCount,
      admins: groupInfo.adminIds?.length || 0,
      desc: groupInfo.desc || "",
    };

    const imgPath = await createGroupCardV2(cardInfo, []); // configs truyền [] hoặc tuỳ bạn
    await api.sendMessage(
      { msg: "", attachments: [imgPath], ttl:300000, quote: message },
      threadId,
      MessageType.GroupMessage
    );
    clearImagePath(imgPath);
  } catch (error) {
    console.error("Lỗi khi xử lý .group:", error);
    await sendMessageWarning(api, message, "Đã xảy ra lỗi khi lấy thông tin nhóm. Vui lòng thử lại sau!");
  }
}

// ========== Helper lấy admin ==========
export async function getGroupAdmins(groupInfo) {
  try {
    const admins = groupInfo.adminIds || [];
    const creatorId = groupInfo.creatorId;

    if (creatorId && !admins.includes(creatorId)) {
      admins.push(creatorId);
    }

    return admins;
  } catch (error) {
    console.error("Lỗi khi lấy danh sách quản trị viên nhóm:", error);
    return [];
  }
}

// ========== Helper lấy tên nhóm ==========
export async function getGroupName(api, threadId) {
  try {
    const groupInfoResponse = await api.getGroupInfo(threadId);
    return groupInfoResponse.gridInfoMap[threadId].name;
  } catch (error) {
    console.error("Lỗi khi lấy tên nhóm:", error);
    return "Unknown";
  }
}

// ========== Cache group info ==========
export async function getGroupInfoData(api, threadId) {
  const now = Date.now();
  const cachedData = groupInfoCache.get(threadId);

  if (cachedData && now - cachedData.timestamp < CACHE_DURATION) {
    return cachedData.data;
  }

  const groupInfo = await api.getGroupInfo(threadId);
  const processedInfo = getAllInfoGroup(groupInfo, threadId);

  groupInfoCache.set(threadId, {
    data: processedInfo,
    timestamp: now,
  });

  return processedInfo;
}

// Chuẩn hoá dữ liệu group từ API
function getAllInfoGroup(groupInfo, threadId) {
  const grid = groupInfo.gridInfoMap[threadId];
  return {
    name: grid.name,
    memberCount: grid.memVerList?.length,
    createdTime: new Date(grid.createdTime).toLocaleString(),
    groupType: grid.type,
    memVerList: grid.memVerList,
    creatorId: grid.creatorId,
    adminIds: grid.adminIds,
    admins: grid.admins,
    avt: grid.avt,
    fullAvt: grid.fullAvt,
    globalId: grid.globalId,
    groupId: grid.groupId,
    desc: grid.desc,
    setting: grid.setting,
    totalMember: grid.totalMember,
  };
}

// ========== Lấy tất cả group (cho bulk-message.js) ==========
export async function getDataAllGroup(api) {
  try {
    const allGroupsResult = await api.getAllGroups();

    if (!allGroupsResult || !allGroupsResult.gridVerMap) {
      throw new Error("Không thể lấy danh sách nhóm");
    }

    const groupIds = Object.keys(allGroupsResult.gridVerMap);

    const allGroupsInfo = await Promise.all(
      groupIds.map(async (threadId) => {
        try {
          return await getGroupInfoData(api, threadId);
        } catch (error) {
          console.error(`Lỗi khi lấy thông tin nhóm ${threadId}:`, error);
          return null;
        }
      })
    );

    return allGroupsInfo.filter((info) => info !== null);
  } catch (error) {
    console.error("Lỗi khi lấy thông tin tất cả các nhóm:", error);
    throw error;
  }
}
