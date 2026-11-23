import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  backupFileName,
  backupStore,
  createBackup,
  createBackupFromSave,
  hasSave,
  lastBackup,
  parseBackup,
  restoreBackup,
  runBackup,
} from "./backup";

const APP_VERSION = __APP_VERSION__;

function labelFor(name) {
  const m = name.match(/(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})/);
  if (!m) return name;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
const whenLabel = (iso) =>
  iso
    ? new Date(iso).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;
const quiet = (error) => (error?.message === "cancelled" ? null : error.message);

/** Restore list, file import and the confirmation step. Used in Settings and on the welcome screen. */
export function RestoreFromBackup({ onDone }) {
  const store = useMemo(() => backupStore(localStorage), []);
  const [files, setFiles] = useState([]);
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const found = [];
    for (const location of ["folder", "app"]) {
      try {
        if (location === "folder") {
          const info = await store.status();
          if (!info.hasFolder || !info.available) continue;
        }
        for (const f of await store.list(location))
          found.push({ ...f, location });
      } catch {}
    }
    found.sort((a, b) => b.name.localeCompare(a.name));
    setFiles(found.slice(0, 20));
  }, [store]);
  useEffect(() => {
    refresh();
  }, [refresh]);

  async function choose(load) {
    setBusy(true);
    setMessage("");
    try {
      setPending(await parseBackup(await load()));
    } catch (error) {
      setMessage(quiet(error) ?? "");
    } finally {
      setBusy(false);
    }
  }
  function confirm() {
    restoreBackup(localStorage, pending);
    setPending(null);
    onDone ? onDone() : window.location.reload();
  }

  if (pending)
    return (
      <section className="panel settings-card backup-confirm">
        <h2>Replace your save?</h2>
        <p>
          {pending.trainerName} · {pending.pokemon} Pokémon · {pending.mode}
          <br />
          Backed up {whenLabel(pending.createdAt)} ({pending.appVersion})
        </p>
        <p>
          This replaces your current save. A safety copy is kept.
        </p>
        <div className="backup-actions">
          <button className="btn primary" onClick={confirm}>
            Replace my save
          </button>
          <button className="btn secondary" onClick={() => setPending(null)}>
            Cancel
          </button>
        </div>
      </section>
    );

  return (
    <section className="panel settings-card">
      <div className="card-title-row">
        <h2>Restore</h2>
      </div>
      {files.length > 0 && (
        <ul className="backup-list">
          {files.map((f) => (
            <li key={f.location + f.name}>
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => choose(() => store.read(f.location, f.name))}
              >
                <span>{labelFor(f.name)}</span>
                <small>{f.location === "folder" ? "Your folder" : "On this device"}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        className="btn secondary"
        disabled={busy}
        onClick={() => choose(() => store.pickFile())}
      >
        Import a backup file
      </button>
      {message && (
        <p className="backup-error" role="alert">
          {message}
        </p>
      )}
    </section>
  );
}

// `onExportAccount` (online accounts only) returns the account as a Guest save to put in a backup file.
export default function BackupSettings({ onExportAccount }) {
  const store = useMemo(() => backupStore(localStorage), []);
  const [info, setInfo] = useState({ hasFolder: false, available: true });
  const [last, setLast] = useState(() => lastBackup(localStorage));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const saved = hasSave(localStorage);

  useEffect(() => {
    store.status().then(setInfo, () => {});
  }, [store]);

  async function act(task, done) {
    setBusy(true);
    setMessage("");
    try {
      await task();
      if (done) setMessage(done);
    } catch (error) {
      setMessage(quiet(error) ?? "");
    } finally {
      setBusy(false);
      setLast(lastBackup(localStorage));
      store.status().then(setInfo, () => {});
    }
  }
  const backUpNow = () =>
    act(async () => {
      const result = await runBackup({
        storage: localStorage,
        store,
        appVersion: APP_VERSION,
        force: true,
      });
      setMessage(
        result.fellBack
          ? "Folder unavailable; backup kept on this device."
          : "Backup saved.",
      );
    });
  const exportCopy = () =>
    act(async () => {
      const backup = await createBackup(localStorage, APP_VERSION);
      await store.share(backupFileName(), JSON.stringify(backup));
    });

  return (
    <>
      <section className="panel settings-card">
        <div className="card-title-row">
          <h2>Backup location</h2>
        </div>
        <p>
          {info.hasFolder
            ? `${info.folderName || "Chosen folder"}${info.available ? "" : " · unavailable"}`
            : "This device only"}
        </p>
        <p className="backup-hint">
          {store.native
            ? "Pick a folder in Files (iCloud Drive, Google Drive…) so backups survive deleting the app or changing phones."
            : "Folders need the iPhone app. Backups stay in this browser."}
        </p>
        {store.native && (
          <div className="backup-actions">
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => act(() => store.chooseFolder())}
            >
              {info.hasFolder ? "Change folder" : "Choose folder"}
            </button>
            {info.hasFolder && (
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => act(() => store.clearFolder())}
              >
                Use this device only
              </button>
            )}
          </div>
        )}
      </section>
      <section className="panel settings-card">
        <div className="card-title-row">
          <h2>Daily backup</h2>
        </div>
        <p>
          {last
            ? `Last backup ${whenLabel(last.at)}${last.location === "folder" ? " · your folder" : " · this device"}`
            : saved
              ? "Runs the first time you open the app each day."
              : "Your first backup is made once you start playing."}
        </p>
        <p className="backup-hint">Last 7 daily backups kept.</p>
        <div className="backup-actions">
          <button
            className="btn primary"
            disabled={busy || !saved}
            onClick={backUpNow}
          >
            Back up now
          </button>
          <button
            className="btn secondary"
            disabled={busy || !saved}
            onClick={exportCopy}
          >
            Export a copy
          </button>
        </div>
        {message && (
          <p className="backup-hint" role="status">
            {message}
          </p>
        )}
      </section>
      {onExportAccount && (
        <section className="panel settings-card">
          <div className="card-title-row">
            <h2>Online account</h2>
          </div>
          <p>Keep a copy of your online save that you can play offline on this device.</p>
          <p className="backup-hint">
            The file is restored from Import a backup file, here or on the welcome screen, and opens as a Guest save. It no longer syncs with your account, and
            friends and battles stay online.
          </p>
          <button
            className="btn secondary"
            disabled={busy}
            onClick={() =>
              act(async () => {
                const { save } = await onExportAccount();
                const backup = await createBackupFromSave(save, APP_VERSION);
                await store.share(backupFileName(), JSON.stringify(backup));
              })
            }
          >
            Export my online save
          </button>
        </section>
      )}
      <RestoreFromBackup />
    </>
  );
}
