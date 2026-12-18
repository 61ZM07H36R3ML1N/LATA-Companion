import { useState, useSyncExternalStore } from 'react';
import { DownloadCloud, RefreshCw } from 'lucide-react';
// Vite resolves this virtual module when the PWA plugin is enabled.
import { useRegisterSW } from 'virtual:pwa-register/react';

import {
  getStorageHealth,
  subscribeStorageHealth,
} from '../../store/storageHealth';

export default function PwaLifecycle() {
  const storageHealth = useSyncExternalStore(
    subscribeStorageHealth,
    getStorageHealth,
    getStorageHealth,
  );

  const [deferred, setDeferred] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error(
        'Last Arc service worker registration failed:',
        error,
      );
    },
  });

  async function applyUpdate() {
    if (getStorageHealth().kind !== 'ready') {
      return;
    }

    const confirmed = window.confirm(
      'Finish saving any open character edits and close other ' +
      'Last Arc tabs before updating. Reload the companion now?',
    );

    if (!confirmed) return;

    setUpdating(true);
    setError(null);

    try {
      await updateServiceWorker(true);
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to apply the application update.',
      );
    } finally {
      setUpdating(false);
    }
  }

  if (storageHealth.kind !== 'ready') {
    return null;
  }

  if (needRefresh && deferred) {
    return (
      <button
        type="button"
        onClick={() => setDeferred(false)}
        className="
          fixed right-4 top-4 z-40
          flex items-center gap-2
          rounded-lg border border-arc-gold
          bg-arc-card px-4 py-2
          text-sm font-semibold text-arc-gold
          shadow-lg
        "
      >
        <RefreshCw size={16} aria-hidden="true" />
        Update available
      </button>
    );
  }

  if (!offlineReady && !needRefresh) {
    return null;
  }

  return (
    <aside
      aria-label="Application update"
      className="
        fixed left-3 right-3 top-4 z-40
        space-y-3 rounded-xl
        border border-arc-border
        bg-arc-card p-4 shadow-2xl
        sm:left-auto sm:right-4 sm:w-96
      "
    >
      <div className="flex items-center gap-3">
        {needRefresh ? (
          <RefreshCw
            size={22}
            className="text-arc-gold"
            aria-hidden="true"
          />
        ) : (
          <DownloadCloud
            size={22}
            className="text-emerald-400"
            aria-hidden="true"
          />
        )}

        <h2 className="font-semibold text-slate-100">
          {needRefresh
            ? 'Companion update available'
            : 'Offline assets downloaded'}
        </h2>
      </div>

      <p
        role="status"
        className="text-sm leading-relaxed text-slate-300"
      >
        {needRefresh
          ? 'Finish your current session before installing the new version.'
          : 'Last Arc has downloaded its offline application assets.'}
      </p>

      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={updating}
          onClick={() => {
            if (needRefresh) {
              setDeferred(true);
            } else {
              setOfflineReady(false);
            }
          }}
          className="
            rounded-lg border border-arc-border
            px-4 py-2 text-sm text-slate-300
            hover:bg-arc-cardHover
            disabled:opacity-50
          "
        >
          {needRefresh ? 'Later' : 'Dismiss'}
        </button>

        {needRefresh && (
          <button
            type="button"
            disabled={updating}
            onClick={() => void applyUpdate()}
            className="
              rounded-lg bg-arc-gold
              px-4 py-2 text-sm font-bold
              text-slate-950
              hover:brightness-110
              disabled:opacity-50
            "
          >
            {updating ? 'Updating…' : 'Update now'}
          </button>
        )}
      </div>
    </aside>
  );
}