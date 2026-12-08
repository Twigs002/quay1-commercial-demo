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
import styles from "./BrandVideoTool.module.css";

/**
 * In-browser video brander. The design is ported from the original standalone
 * page (legacy/tools/video-brander/index.html) so the live tool keeps the same
 * view, but here the drop zone really processes the video: the whole encode runs
 * on the broker's own device with ffmpeg.wasm and nothing is uploaded.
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

/** Nautical signal-flag mark, a nod to Quay 1's harbour identity. */
function FlagMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="6" fill="#fdc503" />
      <rect x="4" y="4" width="26" height="13" fill="#3d5ba6" />
      <rect x="4" y="17" width="26" height="13" fill="#d20a03" />
      <circle cx="17" cy="17" r="5" fill="#fff" />
    </svg>
  );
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

  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const downloadUrlRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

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
    return result.encodeMs / 1000 / (durationSeconds / 60);
  }, [result, durationSeconds]);

  if (supported === false) {
    return (
      <div className={styles.page}>
        <div className={styles.unsupported}>
          <h2>This browser will not run the brander</h2>
          <p>
            The branding runs on your own device and needs a recent desktop browser.
            Please open this page in an up to date Chrome, Edge, Firefox or Safari on a
            laptop or desktop, then try again.
          </p>
        </div>
      </div>
    );
  }

  const running = phase === "running";
  const showIndeterminate = running && started && progress === 0;
  const pct = Math.round(progress * 100);
  const openPicker = () => {
    if (!running) inputRef.current?.click();
  };

  return (
    <div className={styles.page}>
      {/* Hero */}
      <header className={styles.hero}>
        <div className={styles.wrap}>
          <div className={styles.brandmark}>
            <FlagMark />
            <span className={styles.name}>
              Quay 1<small>International Realty</small>
            </span>
          </div>
          <span className={styles.pill}>Commercial Toolkit</span>
          <h1>Brand your listing videos in one click.</h1>
          <p className={styles.lead}>
            Commercial brokers film walkthroughs on their phones. This tool adds the
            Quay 1 Commercial intro, outro and corner logo right here in your browser,
            ready to upload to YouTube and drop into the listing.
          </p>
          <div className={styles.ctaChip}>
            <span className={styles.dot} /> Runs in your browser. Nothing is uploaded.
          </div>
        </div>
      </header>

      {/* The problem + before/after */}
      <section className={styles.section}>
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>The problem</p>
          <h2>Raw phone clips look amateur</h2>
          <p className={styles.leadDark}>
            Next to other commercial agencies, a raw and un-branded clip looks amateur,
            so every video needs the Quay 1 Commercial identity before it goes live.
            Instead of a round trip to a video editor, this tool wraps a branded intro
            and outro around your clip, drops the logo in the corner, and hands you a
            finished MP4, so you can get to the part that matters: a YouTube video ID.
          </p>

          <div className={styles.pipeline}>
            <div>
              <div className={styles.stageLabel}>Before, raw clip</div>
              <div className={`${styles.clip} ${styles.clipRaw}`}>
                <div className={styles.playbtn} />
              </div>
              <div className={styles.caption}>Un-branded phone footage.</div>
            </div>
            <div className={styles.arrow}>&rarr;</div>
            <div>
              <div className={styles.stageLabel}>After, branded</div>
              <div className={styles.clip}>
                <div className={styles.introBand}>QUAY&nbsp;1 INTRO</div>
                <div className={styles.playbtn} />
                <div className={styles.outroBand}>QUAY&nbsp;1 OUTRO</div>
                <div className={styles.wm}>Quay 1</div>
              </div>
              <div className={styles.caption}>
                [ intro ] + [ watermarked clip ] + [ outro ]. Ready.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The tool */}
      <section className={styles.section}>
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>Brand your video</p>
          <h2>Pick a clip, press one button</h2>
          <p className={styles.leadDark}>
            It all happens on your own device, your file is never uploaded. A 2 to 5
            minute clip takes a few minutes. The branded file saves as{" "}
            <strong>{outputName}</strong>.
          </p>

          <div
            className={`${styles.dropzone} ${dragging ? styles.drag : ""}`}
            onClick={openPicker}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            role="button"
            tabIndex={0}
          >
            <svg
              className={styles.flag}
              width="60"
              height="40"
              viewBox="0 0 60 40"
              aria-hidden="true"
            >
              <rect width="60" height="40" rx="5" fill="#1a2746" />
              <rect x="5" y="5" width="50" height="15" fill="#3d5ba6" />
              <rect x="5" y="20" width="50" height="15" fill="#d20a03" />
              <circle cx="30" cy="20" r="6" fill="#fdc503" />
            </svg>
            <h3>Drop a listing video here</h3>
            <p>or click to choose a file</p>
            {file && (
              <div className={styles.filename}>
                {file.name}
                {durationSeconds != null && (
                  <span style={{ color: "var(--muted)", fontWeight: 400 }}>
                    {" "}
                    , about {Math.round(durationSeconds)} seconds long
                  </span>
                )}
              </div>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="video/*"
              hidden
              onChange={onPick}
              disabled={running}
            />
          </div>

          {warning && <div className={styles.warn}>{warning}</div>}

          <div className={styles.controls}>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={keepAudio}
                onChange={(e) => setKeepAudio(e.target.checked)}
                disabled={running}
              />
              <span>
                Keep original audio
                <small>
                  Brokers sometimes film with the sound off. Leave this on to keep the
                  clip&apos;s sound.
                </small>
              </span>
            </label>
            <button
              type="button"
              onClick={run}
              disabled={!file || running}
              className={`${styles.btn} ${styles.btnYellow}`}
            >
              {running ? "Branding your video..." : "Brand my video"}
            </button>
          </div>

          {running && (
            <div className={styles.progressWrap}>
              <div className={styles.progressHead}>
                <span>{stage}</span>
                {!showIndeterminate && <span>{pct}%</span>}
              </div>
              <div className={styles.progressTrack}>
                <div
                  className={`${styles.progressBar} ${
                    showIndeterminate ? styles.indeterminate : ""
                  }`}
                  style={showIndeterminate ? undefined : { width: `${pct}%` }}
                />
              </div>
            </div>
          )}

          {phase === "done" && result && (
            <div className={styles.result}>
              <h3>Your branded video is ready</h3>
              <p className={styles.sub}>
                The download should have started on its own. If not, use the button below.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    download={outputName}
                    className={`${styles.btn} ${styles.btnPrimary}`}
                  >
                    Download branded video
                  </a>
                )}
                <span className={styles.savename}>{outputName}</span>
              </div>
              <ul className={styles.usedList}>
                <li>
                  Intro: <span>{result.used.intro ? "added" : "none yet"}</span>
                </li>
                <li>
                  Outro: <span>{result.used.outro ? "added" : "none yet"}</span>
                </li>
                <li>
                  Logo: <span>{result.used.watermark ? "added" : "none yet"}</span>
                </li>
              </ul>
              <p className={styles.timing}>
                Took about {(result.encodeMs / 1000).toFixed(0)} seconds
                {perMinute != null &&
                  `, about ${perMinute.toFixed(0)} seconds per minute of video`}
                .
              </p>
            </div>
          )}

          {phase === "error" && (
            <div className={styles.errorCard}>
              <strong>That did not work.</strong>
              <p style={{ margin: "6px 0 12px" }}>{errorMessage}</p>
              <button
                type="button"
                onClick={run}
                disabled={!file}
                className={`${styles.btn} ${styles.btnPrimary}`}
              >
                Try again
              </button>
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className={styles.section}>
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>How it works</p>
          <h2>From phone to listing</h2>
          <ol className={styles.steps}>
            <li>
              <strong>Film the walkthrough</strong> on your phone, as normal.
            </li>
            <li>
              <strong>Press Brand my video.</strong> It normalises everything to 1920 by
              1080 at 30fps, overlays the Quay 1 logo bottom right, and stitches intro,
              clip and outro into one clean MP4, all in your browser.
            </li>
            <li>
              <strong>Upload the branded MP4 to YouTube</strong> (unlisted is fine).
            </li>
            <li>
              <strong>Copy the YouTube video ID</strong> and paste it into the listing in
              PropData, and into the property in this app.
            </li>
          </ol>
        </div>
      </section>

      {/* What gets added */}
      <section className={styles.section}>
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>What gets added</p>
          <h2>Three Quay 1 brand touches</h2>
          <p className={styles.leadDark}>
            These are preset by the marketing team, so brokers do not have to supply
            anything. A missing one is simply skipped.
          </p>
          <div className={styles.cards}>
            <div className={styles.card}>
              <div className={styles.ico}>&#9654;</div>
              <h3>Intro</h3>
              <code>opening card</code>
              <p>A short Quay 1 Commercial opening card, played before the clip.</p>
            </div>
            <div className={styles.card}>
              <div className={styles.ico}>&#10070;</div>
              <h3>Watermark</h3>
              <code>corner logo</code>
              <p>The Quay 1 tag in the bottom-right corner throughout the clip.</p>
            </div>
            <div className={styles.card}>
              <div className={styles.ico}>&#9635;</div>
              <h3>Outro</h3>
              <code>closing card</code>
              <p>The Quay 1 Commercial closing card, played after the clip.</p>
            </div>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <strong>Quay 1 International Realty</strong> &middot; Commercial Video Brander
          &middot; runs in your browser
        </div>
      </footer>
    </div>
  );
}
