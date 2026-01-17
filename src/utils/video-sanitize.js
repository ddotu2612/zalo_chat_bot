// src/utils/video-sanitize.js
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

/**
 * Re-mux file MP4 để ffprobe/Zalo đọc ổn định:
 * - aac_adtstoasc: chuyển ADTS -> ASC (HLS về MP4)
 * - +faststart: đưa moov atom lên đầu cho streaming
 * - avoid_negative_ts: tránh timestamp âm
 */
export async function sanitizeMp4(inputPath) {
  const outputPath = inputPath.replace(/\.mp4$/i, '.clean.mp4');
  const args = [
    '-y',
    '-i', inputPath,
    '-c:v', 'copy',
    '-c:a', 'copy',
    '-bsf:a', 'aac_adtstoasc',
    '-movflags', '+faststart',
    '-avoid_negative_ts', 'make_zero',
    outputPath,
  ];
  await execFileAsync('ffmpeg', args, { maxBuffer: 10 * 1024 * 1024 });
  return outputPath;
}
