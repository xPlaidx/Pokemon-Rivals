import React, { useRef, useState } from "react";
import { Icon } from "./art";

const MAX_SHOTS = 4;
// Where feedback emails go.
const FEEDBACK_EMAIL =
  import.meta.env.VITE_FEEDBACK_EMAIL || "jaredbarmstrong1@gmail.com";
import { lastError } from "./ErrorBoundary";
import { getServerUrl } from "./server-connection";
const serverBase = () => getServerUrl();

// Shrinks a photo so a few screenshots stay small enough to send.
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const context = canvas.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve({
                blob,
                url: URL.createObjectURL(blob),
                name: `screenshot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`,
              })
            : reject(new Error("Could not read that image.")),
        "image/jpeg",
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    img.src = url;
  });
}
const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read a screenshot."));
    reader.readAsDataURL(blob);
  });

export default function Feedback({ player }) {
  const [message, setMessage] = useState("");
  const [shots, setShots] = useState([]);
  const [status, setStatus] = useState(null); // {text, error}
  const [busy, setBusy] = useState(false);
  const [needsChoice, setNeedsChoice] = useState(false);
  const input = useRef(null);
  const details = () =>
    [
      `App: Pokémon Rivals ${__APP_VERSION__}`,
      player
        ? `Trainer: ${player.name}${player.simulated ? " (simulated)" : ""} · Lv. ${player.trainer?.level ?? "?"}`
        : null,
      `Device: ${navigator.userAgent}`,
      ...(lastError() ? [`Last error: ${lastError()}`] : []),
      `Sent: ${new Date().toString()}`,
    ]
      .filter(Boolean)
      .join("\n");
  async function addFiles(event) {
    const files = [...event.target.files].slice(0, MAX_SHOTS - shots.length);
    event.target.value = "";
    try {
      const added = await Promise.all(files.map(shrink));
      setShots((s) => [...s, ...added].slice(0, MAX_SHOTS));
      setStatus(null);
    } catch (error) {
      setStatus({ text: error.message, error: true });
    }
  }
  function removeShot(name) {
    setShots((s) => {
      s.filter((x) => x.name === name).forEach((x) => URL.revokeObjectURL(x.url));
      return s.filter((x) => x.name !== name);
    });
  }
  function done(text) {
    shots.forEach((s) => URL.revokeObjectURL(s.url));
    setShots([]);
    setMessage("");
    setStatus({ text });
  }
  const ready = message.trim().length > 0 || shots.length > 0;
  async function sendToServer() {
    setBusy(true);
    setStatus(null);
    try {
      const screenshots = await Promise.all(shots.map((s) => toDataUrl(s.blob)));
      const response = await fetch(`${serverBase()}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.trim(),
          screenshots,
          name: player?.name || "",
          trainerId: player?.trainerId || "",
          app: __APP_VERSION__,
          details: details(),
        }),
      });
      if (!response.ok)
        throw new Error(
          (await response.json().catch(() => ({}))).error ||
            "The game server could not take your feedback.",
        );
      done("Thanks! Your feedback was sent to the game server.");
    } catch (error) {
      setStatus({
        text:
          error instanceof TypeError
            ? "Could not reach the game server. Try email instead."
            : error.message,
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }
  const mailtoUrl = () =>
    `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(`${__APP_VERSION__} - Feedback`)}&body=${encodeURIComponent(`${message.trim()}\n\n---\n${details()}`)}`;
  function openMailApp() {
    window.location.href = mailtoUrl();
    setStatus({
      text: shots.length
        ? "Your mail app opened with the address and message filled in. Mail links cannot attach images, so add them from Photos or tap Share with screenshots below."
        : "Your mail app opened with your message.",
    });
  }
  async function shareSheet() {
    setBusy(true);
    try {
      const files = shots.map((s) => new File([s.blob], s.name, { type: "image/jpeg" }));
      await navigator.share({
        title: `${__APP_VERSION__} - Feedback`,
        text: `To: ${FEEDBACK_EMAIL}\n\n${message.trim()}\n\n---\n${details()}`,
        ...(files.length ? { files } : {}),
      });
      setNeedsChoice(false);
      done(`Thanks! Send it to ${FEEDBACK_EMAIL} from the share sheet.`);
    } catch (error) {
      if (error?.name !== "AbortError")
        setStatus({ text: "Could not open the share sheet.", error: true });
    } finally {
      setBusy(false);
    }
  }
  async function sendByEmail() {
    setBusy(true);
    setStatus(null);
    const subject = `${__APP_VERSION__} - Feedback`;
    const text = `${message.trim()}\n\n---\n${details()}`;
    const files = shots.map((s) => new File([s.blob], s.name, { type: "image/jpeg" }));
    try {
      // 1. In the iOS app: Mail opens addressed to the developer with the
      //    message and screenshots attached; the player just taps Send.
      const mail = window.webkit?.messageHandlers?.rivalsMail;
      if (mail) {
        const result = await mail.postMessage({
          to: FEEDBACK_EMAIL,
          subject,
          body: text,
          images: await Promise.all(shots.map((s) => toDataUrl(s.blob))),
        });
        if (result === "sent" || result === "saved") {
          done(
            result === "sent"
              ? "Thanks! Your feedback was emailed."
              : "Saved to your Mail drafts.",
          );
          return;
        }
        if (result === "cancelled") return;
        // "unavailable": the in-app composer needs a Mail account. Always open
        // the default mail app with the address, subject and message filled in.
        // A mail link can't carry attachments, so when screenshots were added
        // a "Share screenshots" button is offered afterwards.
        openMailApp();
        if (files.length && navigator.canShare?.({ files })) setNeedsChoice(true);
        return;
      }
      // 2. Share sheet (can attach screenshots; pick Mail and the address).
      if (navigator.canShare?.({ files }) || (!files.length && navigator.share)) {
        await navigator.share({
          title: subject,
          text: `To: ${FEEDBACK_EMAIL}\n\n${text}`,
          ...(files.length ? { files } : {}),
        });
        done(`Thanks! Send it to ${FEEDBACK_EMAIL} from the share sheet.`);
      } else {
        // 3. Plain mailto link: message only.
        window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
        setStatus({
          text: files.length
            ? "Your mail app opened with the message. Screenshots can't be attached from here; send them separately."
            : "Your mail app opened with your message.",
        });
      }
    } catch (error) {
      if (error?.name !== "AbortError")
        setStatus({ text: error?.message || "Could not send the email.", error: true });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel feedback-card">
      <label className="feedback-field">
        <span>What happened, or what would you change?</span>
        <textarea
          rows={6}
          maxLength={4000}
          value={message}
          placeholder="Tell me what you ran into or what you'd like to see."
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <p className="small muted">
        Your trainer name, app version and device are included. Add any
        screenshots to the email once your mail app opens.
      </p>
      {status && (
        <p role="status" className={status.error ? "feedback-error" : "feedback-ok"}>
          {status.text}
        </p>
      )}
      {needsChoice && (
        <div className="feedback-actions">
          <button
            type="button"
            className="btn secondary"
            disabled={busy}
            onClick={shareSheet}
          >
            Share with screenshots
          </button>
        </div>
      )}
      <div className="feedback-actions">
        <button
          type="button"
          className="btn primary"
          disabled={busy || !ready}
          onClick={sendByEmail}
        >
          Send by email
        </button>
        {serverBase() && (
          <button
            type="button"
            className="btn secondary"
            disabled={busy || !ready}
            onClick={sendToServer}
          >
            Send to game server
          </button>
        )}
      </div>
    </section>
  );
}
