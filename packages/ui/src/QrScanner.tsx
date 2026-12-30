"use client";

import { useEffect, useEffectEvent, useRef } from "react";

type Problem = "denied" | "no-camera" | "insecure";

interface Props {
  /** The camera is only on while this is true. */
  active: boolean;
  /** Called once. Set active to false and back to true for the next code. */
  onCode: (text: string) => void;
  /** The camera is off then. Set active to false and back to true to try again. */
  onProblem: (problem: Problem) => void;
}

/** The camera's picture is read at this size, in px. A code that fills a quarter of the width is still clear. */
const SIZE = 640;
/** The rest between two looks, in ms. A slow phone rests longer, so reading never takes more than a quarter of the time. */
const REST = 150;

const LARGE = { width: { ideal: 1280 }, height: { ideal: 720 } };

/** Copies the square in the middle of the picture, which is the part on the screen. Null while there is no picture. */
function copyPicture(video: HTMLVideoElement, context: CanvasRenderingContext2D): ImageData | null {
  const { videoWidth: width, videoHeight: height } = video;
  const side = Math.min(width, height);
  if (side === 0 || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return null;
  context.drawImage(video, (width - side) / 2, (height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return context.getImageData(0, 0, SIZE, SIZE);
}

/**
 * The back camera, with a frame in the middle. It reads codes with the package "qr", the same way on every phone.
 * The browser's own BarcodeDetector is missing on iPhones, and on Android it can be there without working.
 */
export function QrScanner({ active, onCode, onProblem }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const found = useEffectEvent(onCode);
  const report = useEffectEvent(onProblem);

  useEffect(() => {
    const picture = video.current;
    if (!active || !picture) return;
    /** Goes up with each start and stop, so a late answer to an earlier start is recognised. */
    let run = 0;
    let finished = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function turnOff() {
      run++;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      stream = undefined;
    }

    /** One result for each time the scanner is active. */
    function finish(tell: () => void) {
      finished = true;
      turnOff();
      tell();
    }

    async function turnOn() {
      const own = ++run;
      // React's strict mode starts everything twice. The first one ends here, before it asks for the camera.
      await null;
      if (own !== run || !picture) return;
      if (!window.isSecureContext) return finish(() => report("insecure"));

      const library = import("qr/decode.js");
      // Handled below. The question about the camera can stay open for long.
      library.catch(() => {});
      let camera: MediaStream;
      try {
        camera = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", ...LARGE } });
      } catch (error) {
        if (own !== run) return;
        const denied = error instanceof DOMException && ["NotAllowedError", "SecurityError"].includes(error.name);
        return finish(() => report(denied ? "denied" : "no-camera"));
      }
      // Closed while the phone was still asking.
      if (own !== run) return camera.getTracks().forEach((track) => track.stop());
      stream = camera;
      // Another app took the camera, or the permission was taken away. stop() does not cause this event.
      const lost = () => {
        if (own === run) finish(() => report("no-camera"));
      };
      camera.getTracks().forEach((track) => track.addEventListener("ended", lost));
      picture.srcObject = camera;
      // iPhones do not always follow autoplay. It fails when the scanner closes at once, which is fine.
      picture.play().catch(() => {});

      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIZE;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      // Without a connection the library may be missing. Then the camera cannot help either.
      const decoder = await library.catch(() => null);
      if (own !== run) return;
      if (!decoder || !context) return lost();

      const look = () => {
        const start = performance.now();
        const image = copyPicture(picture, context);
        let text = "";
        try {
          if (image) text = decoder.decodeQR(image);
        } catch {
          // No code in this picture.
        }
        if (text) {
          picture.pause();
          return finish(() => found(text));
        }
        timer = setTimeout(look, Math.max(REST, 3 * (performance.now() - start)));
      };
      look();
    }

    function onVisibility() {
      turnOff();
      if (!document.hidden && !finished) void turnOn();
    }

    if (!document.hidden) void turnOn();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      turnOff();
      picture.srcObject = null;
    };
  }, [active]);

  return (
    <div className="relative aspect-square overflow-hidden rounded-card bg-ink">
      {/* Without playsInline and muted, an iPhone opens the picture in its own full-screen player. */}
      <video ref={video} autoPlay muted playsInline className="size-full object-cover" />
      <div className="pointer-events-none absolute inset-[18%] rounded-card border-4 border-white/90" />
    </div>
  );
}
