"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { brandedFilename } from "@/config/video";
import {
  brandVideo,
  browserSupported,
  sizeWarning,
  type BrandResult,
} from "@/lib/video/brand";

/**
 * In-browser video brander, built for a broker who has never used it. The whole
 * encode runs on the broker's own device: nothing is uploaded. See brand.ts and
 * docs/BROKER-GUIDE.md for the numbers behind the size warning.
 */

type Phase = "idle" | "running" | "done" | "error";

/** Read a file's duration (seconds) via a throwaway video element. */
function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.preload = "metadata";
    const cleanup = () => URL.revokeObjectURL(url);
    probe.onloadedmetadata = () => {
      const d = probe.duration;
      cleanup();
      resolve(Number.isFinite(d) && d > 0 ? d : null);
    };
    probe.onerror = () => {
      cleanup();
      resolve(null);
    };
    probe.src = url;
  });
}

function assetLabel(name: string, used: boolean): string {
  return used ? `${name}: added` : `${name}: none yet`;
}

export default function BrandVideoTool() {
  const searchParams = useSearchParams();
  const rawName = searchParams.get("name");
  const outputName = useMemo(() => brandedFilename(rawName), [rawName]);

  const [supported, setSupported] = useState<boolean | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [durationSeconds, setDurationSeconds] = useState<number | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [keepAudio, setKeepAudio] = useState(true);
  const [dragging, setDragging] = useState(false);

  const [phase, setPhase] = useState<Phase>("idle");
  const [stage, setStage] = useState<string>("");
  const [progress, setProgress] = useState<number>(0);
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<BrandResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Object URL for the finished download. Revoked on cleanup or a fresh run.
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const downloadUrlRef = useRef<string | null>(null);

  // browserSupported() touches window, so resolve it after mount only.
  useEffect(() => {
    setSupported(browserSupported());
  }, []);

  const clearDownloadUrl = useCallback(() => {
    if (downloadUrlRef.current) {
      URL.revokeObjectURL(downloadUrlRef.current);
      downloadUrlRef.current = null;
    }
    setDownloadUrl(null);
  }, []);

  // Revoke any live object URL when the tool unmounts.
  useEffect(() => clearDownloadUrl, [clearDownloadUrl]);

  const acceptFile = useCallback(async (picked: File) => {
    setFile(picked);
    setWarning(sizeWarning(picked));
    setResult(null);
    setErrorMessage("");
    setPhase("idle");
    setProgress(0);
    setDurationSeconds(null);
    const d = await readDuration(picked);
    setDurationSeconds(d);
  }, []);

  const onPick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const picked = e.target.files?.[0];
      if (picked) void acceptFile(picked);
    },
    [acceptFile],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragging(false);
      const picked = e.dataTransfer.files?.[0];
      if (picked) void acceptFile(picked);
    },
    [acceptFile],
  );

  const run = useCallback(async () => {
    if (!file) return;
    clearDownloadUrl();
    setPhase("running");
    setStage("Getting ready");
    setProgress(0);
    setStarted(true);
    setResult(null);
    setErrorMessage("");
    try {
      const res = await brandVideo({
        file,
        keepAudio,
        onProgress: (fraction) => setProgress(fraction),
        onStage: (s) => setStage(s),
      });
      const url = URL.createObjectURL(res.blob);
      downloadUrlRef.current = url;
      setDownloadUrl(url);
      setResult(res);
      setPhase("done");

      // Kick off the download for the broker so the file lands without a hunt.
      const a = document.createElement("a");
      a.href = url;
      a.download = outputName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
      setPhase("error");
    }
  }, [file, keepAudio, outputName, clearDownloadUrl]);

  const perMinute = useMemo(() => {
    if (!result || !durationSeconds || durationSeconds <= 0) return null;
    const seconds = result.encodeMs / 1000 / (durationSeconds / 60);
    return seconds;
  }, [result, durationSeconds]);

  // Unsupported browser: replace the whole tool with a plain message.
  if (supported === false) {
    return (
      <div className="card border-quay-red/40 p-5">
        <h2 className="h-title mb-2 text-base">This browser will not run the brander</h2>
        <p className="text-sm text-ink">
          The branding runs on your own device and needs a recent desktop browser.
          Please open this page in an up to date Chrome, Edge, Firefox or Safari on a
          laptop or desktop, then try again.
        </p>
      </div>
    );
  }

  const running = phase === "running";
  const showIndeterminate = running && started && progress === 0;
  const pct = Math.round(progress * 100);

  return (
    <div className="space-y-6">
      {/* How it works: three plain steps for a first-time broker. */}
      <section className="card p-5">
        <h2 className="h-title mb-3 text-base">How it works</h2>
        <ol className="space-y-3 text-sm text-ink">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-quay-yellow text-xs font-bold text-quay-navy">
              1
            </span>
            <span>Pick your walkthrough video.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-quay-yellow text-xs font-bold text-quay-navy">
              2
            </span>
            <span>
              Press Brand my video and wait while it adds the Quay 1 intro, outro and
              logo, all on your own device.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-quay-yellow text-xs font-bold text-quay-navy">
              3
            </span>
            <span>
              Download the branded file, then upload it to YouTube and paste the ID into
              the listing, as you do now.
            </span>
          </li>
        </ol>
      </section>

      {/* File picker and drag and drop zone. */}
      <section className="card p-5">
        <h2 className="h-title mb-3 text-base">Your video</h2>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center gap-3 rounded-xl2 border-2 border-dashed p-6 text-center transition ${
            dragging
              ? "border-quay-blue bg-quay-light-blue/20"
              : "border-line bg-surface-2"
          }`}
        >
          <p className="text-sm text-muted">Drag a video here, or pick one from your device.</p>
          <label className="btn btn-ghost cursor-pointer">
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={onPick}
              disabled={running}
            />
            Choose a video
          </label>
          {file && (
            <div className="text-xs text-ink">
              <span className="font-semibold">{file.name}</span>
              {durationSeconds != null && (
                <span className="text-muted"> - about {Math.round(durationSeconds)} seconds long</span>
              )}
            </div>
          )}
        </div>

        {warning && (
          <div className="mt-3 rounded-lg border border-quay-yellow bg-quay-yellow/15 p-3 text-sm text-ink">
            {warning}
          </div>
        )}

        <label className="mt-4 flex items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={keepAudio}
            onChange={(e) => setKeepAudio(e.target.checked)}
            disabled={running}
            className="mt-1 h-4 w-4 accent-quay-blue"
          />
          <span>
            <span className="font-semibold">Keep original audio</span>
            <span className="block text-xs text-muted">
              Brokers sometimes film with the sound off. Leave this on to keep the clip&apos;s
              sound.
            </span>
          </span>
        </label>

        <div className="mt-4">
          <button
            type="button"
            onClick={run}
            disabled={!file || running}
            className="btn btn-yellow disabled:cursor-not-allowed disabled:opacity-50"
          >
            {running ? "Branding your video..." : "Brand my video"}
          </button>
        </div>

        {running && (
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-xs text-muted">
              <span>{stage}</span>
              {!showIndeterminate && <span>{pct}%</span>}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              {showIndeterminate ? (
                <div className="h-full w-1/3 animate-pulse rounded-full bg-quay-blue" />
              ) : (
                <div
                  className="h-full rounded-full bg-quay-blue transition-[width]"
                  style={{ width: `${pct}%` }}
                />
              )}
            </div>
          </div>
        )}
      </section>

      {/* Success card. */}
      {phase === "done" && result && (
        <section className="card border-quay-blue/30 p-5">
          <h2 className="h-title mb-3 text-base">Your branded video is ready</h2>
          <p className="text-sm text-ink">
            The download should have started on its own. If not, use the button below.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {downloadUrl && (
              <a href={downloadUrl} download={outputName} className="btn btn-primary">
                Download branded video
              </a>
            )}
            <span className="text-xs text-muted">Saves as {outputName}</span>
          </div>
          <ul className="mt-4 space-y-1 text-sm text-ink">
            <li>{assetLabel("Intro", result.used.intro)}</li>
            <li>{assetLabel("Outro", result.used.outro)}</li>
            <li>{assetLabel("Logo", result.used.watermark)}</li>
          </ul>
          <p className="mt-3 text-xs text-muted">
            Took about {(result.encodeMs / 1000).toFixed(0)} seconds
            {perMinute != null && `, about ${perMinute.toFixed(0)} seconds per minute of video`}.
          </p>
        </section>
      )}

      {/* Error card. */}
      {phase === "error" && (
        <section className="card border-quay-red/50 p-5">
          <h2 className="h-title mb-2 text-base text-quay-red">That did not work</h2>
          <p className="text-sm text-ink">{errorMessage}</p>
          <div className="mt-4">
            <button type="button" onClick={run} disabled={!file} className="btn btn-ghost">
              Try again
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
