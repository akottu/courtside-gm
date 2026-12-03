import { drawStoryFrame, storyLength, STORY_FPS, STORY_H, STORY_W, type StoryData } from "./storyFrames";

export interface StoryFile {
  file: File;
  /** True for a video; false when this browser can't record one and we made a still instead. */
  video: boolean;
}

// MP4 first: Instagram and TikTok take it everywhere. WebM where MP4 isn't recordable (Firefox).
const TYPES = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

/**
 * Records the story clip in real time (about 8 to 10 seconds), calling `onProgress`
 * with 0 to 1. Falls back to the final frame as a PNG when the browser can't record.
 */
export async function recordStory(data: StoryData, onProgress: (p: number) => void): Promise<StoryFile | null> {
  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const length = storyLength(data);

  const type =
    typeof MediaRecorder !== "undefined" && typeof canvas.captureStream === "function"
      ? TYPES.find((t) => MediaRecorder.isTypeSupported(t))
      : undefined;
  // The last frame as a picture, for a browser that can't record a video.
  const still = async (): Promise<StoryFile | null> => {
    drawStoryFrame(ctx, data, length);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    onProgress(1);
    return blob ? { file: new File([blob], "courtside-gm-draft.png", { type: "image/png" }), video: false } : null;
  };
  if (!type) return still();

  try {
    // Safari records nothing from a canvas that isn't on the page: put it there, out of sight.
    canvas.style.cssText = "position:fixed;left:-10000px;top:0;width:108px;height:192px;pointer-events:none;";
    document.body.appendChild(canvas);

    const stream = canvas.captureStream(STORY_FPS);
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    drawStoryFrame(ctx, data, 0);
    recorder.start(250); // in pieces, so a browser that never fires a final chunk still hands some over
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        drawStoryFrame(ctx, data, Math.min(t, length));
        onProgress(Math.min(1, t / length));
        if (t >= length) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((track) => track.stop());

    const blobType = type.split(";")[0];
    const ext = blobType === "video/mp4" ? "mp4" : "webm";
    const blob = new Blob(chunks, { type: blobType });
    // Recorded nothing (an older Safari): hand over the final frame as a picture instead.
    if (blob.size === 0) return still();
    return { file: new File([blob], `courtside-gm-draft.${ext}`, { type: blobType }), video: true };
  } catch (err) {
    console.warn("[story] couldn't record a video, saving a picture:", err);
    return still();
  } finally {
    canvas.remove();
  }
}
