"use client";

import { useEffect, useEffectEvent, useRef } from "react";

/** Not in TypeScript yet, and not on every phone. */
type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorClass = new (options: { formats: string[] }) => Detector;

interface Props {
  /** The camera is only on while this is true. */
  active: boolean;
  /** Called once. Set active to false and back to true for the next code. */
  onCode: (text: string) => void;
  onProblem: (problem: "denied" | "no-camera" | "insecure") => void;
}

/**
 * The back camera, with a frame in the middle. UI-13 makes it read codes on phones without BarcodeDetector.
 * The package "qr" is installed for that. It is plain JavaScript, and has a class that works like the browser's own.
 * Load it only when it is needed: const { BarcodeDetector } = await import("qr/decode.js");
 */
export function QrScanner({ active, onCode, onProblem }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const found = useEffectEvent(onCode);
  const report = useEffectEvent(onProblem);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function stop() {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    }

    async function start() {
      if (!window.isSecureContext) return report("insecure");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      } catch (error) {
        const denied = error instanceof DOMException && error.name === "NotAllowedError";
        if (!stopped) report(denied ? "denied" : "no-camera");
        return;
      }
      const picture = video.current;
      // Closed while the phone was still asking for permission.
      if (stopped || !picture) return stop();
      picture.srcObject = stream;

      const Detector = (window as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
      if (!Detector) return;
      const detector = new Detector({ formats: ["qr_code"] });
      const look = async () => {
        // Fails while the first picture is still loading.
        const codes = await detector.detect(picture).catch(() => []);
        if (stopped) return;
        if (codes.length > 0) found(codes[0].rawValue);
        else timer = setTimeout(look, 200);
      };
      void look();
    }

    void start();
    return stop;
  }, [active]);

  return (
    <div className="relative aspect-square overflow-hidden rounded-card bg-ink">
      <video ref={video} autoPlay muted playsInline className="size-full object-cover" />
      <div className="pointer-events-none absolute inset-[18%] rounded-card border-4 border-white/90" />
    </div>
  );
}
