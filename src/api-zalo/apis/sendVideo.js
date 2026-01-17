// src/api-zalo/apis/sendVideo.js
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import ffmpeg from "fluent-ffmpeg";

import { appContext } from "../context.js";
import { ZaloApiError } from "../Errors/ZaloApiError.js";
import { encodeAES, getVideoMetadata, handleZaloResponse, makeURL, request } from "../utils.js";
import { Zalo } from "../index.js";
import { MessageType } from "../models/Message.js";
import { deleteFile } from "../../utils/util.js";
import { tempDir } from "../../utils/io-json.js";

// ======== FORCE SYSTEM BINARIES (avoid static johnvansickle) ========
const execFileAsync = promisify(execFile);
const SYSTEM_FFPROBE = process.env.FFPROBE_PATH || "/usr/bin/ffprobe";
const SYSTEM_FFMPEG  = process.env.FFMPEG_PATH  || "/usr/bin/ffmpeg";

// Ép fluent-ffmpeg dùng binary hệ thống (nếu tồn tại)
try {
  ffmpeg.setFfprobePath(SYSTEM_FFPROBE);
} catch {}
try {
  ffmpeg.setFfmpegPath(SYSTEM_FFMPEG);
} catch {}

// Helper: ffprobe JSON bằng path tuyệt đối
async function ffprobeJson(input) {
  const args = ["-v", "error", "-show_format", "-show_streams", "-print_format", "json", input];
  const { stdout } = await execFileAsync(SYSTEM_FFPROBE, args, { maxBuffer: 20 * 1024 * 1024 });
  return JSON.parse(stdout || "{}");
}

// Helper: lấy metadata an toàn, không làm vỡ flow khi ffprobe lỗi
async function safeGetMeta(inputUrl) {
  // 1) Thử util sẵn có (nếu nó dùng ffprobe/fluent thì ta đã set path)
  try {
    const { duration, width, height, fileSize } = await getVideoMetadata(inputUrl);
    return {
      duration: Number(duration) || 0,
      width: Number(width) || 1280,
      height: Number(height) || 720,
      fileSize: Number(fileSize) || 0,
    };
  } catch (e1) {
    // 2) Thử gọi ffprobe hệ thống trực tiếp
    try {
      const meta = await ffprobeJson(inputUrl);
      const fmt = meta?.format || {};
      const streams = meta?.streams || [];
      const vStream = streams.find((s) => s.codec_type === "video");

      const duration =
        Number(fmt.duration) ||
        Number(vStream?.duration) ||
        0;

      const width = Number(vStream?.width) || 1280;
      const height = Number(vStream?.height) || 720;

      // ffprobe thường trả size cho file local; remote có thể không có
      const fileSize = Number(fmt.size) || 0;

      return { duration, width, height, fileSize };
    } catch (e2) {
      // 3) Fallback cuối: không quăng lỗi, trả default
      console.warn("ffprobe failed, fallback meta. Reason:", e2?.message || e2);
      return { duration: 0, width: 1280, height: 720, fileSize: 0 };
    }
  }
}

export function sendVideoFactory(api) {
  const directMessageServiceURL = makeURL(`${api.zpwServiceMap.file[0]}/api/message/forward`, {
    zpw_ver: Zalo.API_VERSION,
    zpw_type: Zalo.API_TYPE,
    nretry: 0,
  });
  const groupMessageServiceURL = makeURL(`${api.zpwServiceMap.file[0]}/api/group/forward`, {
    zpw_ver: Zalo.API_VERSION,
    zpw_type: Zalo.API_TYPE,
    nretry: 0,
  });

  function handleMentions(type, msg, mentions) {
    let totalMentionLen = 0;
    const mentionsFinal =
      Array.isArray(mentions) && type === MessageType.GroupMessage
        ? mentions
            .filter((m) => m.pos >= 0 && m.uid && m.len > 0)
            .map((m) => {
              totalMentionLen += m.len;
              return {
                pos: m.pos,
                uid: m.uid,
                len: m.len,
                type: m.uid === "-1" ? 1 : 0,
              };
            })
        : [];
    if (totalMentionLen > msg.length) {
      throw new ZaloApiError("Invalid mentions: total mention characters exceed message length");
    }
    return { mentionsFinal, msgFinal: msg };
  }

  return async function sendVideo({
    videoUrl,
    threadId,
    threadType,
    message = null,
    thumbnail = null,
    ttl = 0,
    duration = 0,
  }) {
    if (!appContext.secretKey || !appContext.imei || !appContext.cookie || !appContext.userAgent) {
      throw new ZaloApiError("Missing required app context fields");
    }

    let width = 1280;
    let height = 720;
    let thumbnailUrl = null;
    let fileSize = 0;

    try {
      // Lấy metadata an toàn (không throw nếu ffprobe chết)
      const meta = await safeGetMeta(videoUrl);
      duration = meta.duration || duration || 0;
      width = meta.width || 1280;
      height = meta.height || 720;
      fileSize = meta.fileSize || 0;

      // Thumbnail
      if (thumbnail) {
        thumbnailUrl = thumbnail;
      } else if (message) {
        const tempThumbnail = path.join(tempDir, `thumbnail_${Date.now()}.jpg`);
        // Dùng ffmpeg hệ thống (đã set path ở đầu)
        await new Promise((resolve, reject) => {
          ffmpeg(videoUrl)
            .inputOptions(["-ss", "3"])
            .frames(1)
            .output(tempThumbnail)
            .on("end", resolve)
            .on("error", reject)
            .run();
        });

        const linkThumbnail = await api.uploadAttachment([tempThumbnail], threadId, message.type);
        await deleteFile(tempThumbnail);

        thumbnailUrl = linkThumbnail?.[0]?.hdUrl || linkThumbnail?.[0]?.normalUrl || null;
      } else {
        thumbnailUrl = videoUrl.replace(/\.[^/.]+$/, ".jpg") || null;
      }
    } catch (error) {
      // ĐỪNG ném lỗi ở đây nữa (trước đây throw làm hỏng cả flow)
      // Chỉ log, để tiếp tục gửi video với metadata mặc định
      console.warn("Unable to probe video metadata, continue with fallback:", error?.message || error);
      duration = duration || 0;
      width = width || 1280;
      height = height || 720;
      fileSize = fileSize || 0;
      thumbnailUrl = thumbnailUrl || (thumbnail || null);
    }

    const payload = {
      params: {
        clientId: String(Date.now()),
        ttl,
        zsource: 704,
        msgType: 5,
        msgInfo: JSON.stringify({
          videoUrl: String(videoUrl),
          thumbUrl: String(thumbnailUrl || ""),
          duration: Number(duration) || 0,
          width: Number(width) || 1280,
          height: Number(height) || 720,
          fileSize: Number(fileSize) || 0,
          properties: {
            color: -1,
            size: -1,
            type: 1003,
            subType: 0,
            ext: {
              sSrcType: -1,
              sSrcStr: "",
              msg_warning_type: 0,
            },
          },
          title: message ? message.text : "",
        }),
      },
    };

    if (message && message.mentions) {
      const { mentionsFinal } = handleMentions(message.type, message.text, message.mentions);
      payload.params.mentionInfo = mentionsFinal;
    }

    let url;
    if (threadType === MessageType.DirectMessage) {
      url = directMessageServiceURL;
      payload.params.toId = String(threadId);
      payload.params.imei = appContext.imei;
    } else if (threadType === MessageType.GroupMessage) {
      url = groupMessageServiceURL;
      payload.params.visibility = 0;
      payload.params.grid = String(threadId);
      payload.params.imei = appContext.imei;
    } else {
      throw new ZaloApiError("Thread type is invalid");
    }

    const encryptedParams = encodeAES(appContext.secretKey, JSON.stringify(payload.params));
    if (!encryptedParams) throw new ZaloApiError("Failed to encrypt message");

    const response = await request(url, {
      method: "POST",
      body: new URLSearchParams({ params: encryptedParams }),
    });

    const result = await handleZaloResponse(response);
    if (result.error) throw new ZaloApiError(result.error.message, result.error.code);
    return result.data;
  };
}
