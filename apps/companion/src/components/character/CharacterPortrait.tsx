import { useEffect, useState, type ChangeEvent } from 'react';

import {
  getPortrait,
  putPortrait,
  removePortrait,
  processPortrait,
  notifyPortraitUpdated,
  PORTRAIT_UPDATED_EVENT,
} from '../../engine/portraitStorage';

interface Props {
  characterId: string;
  editable?: boolean;
}

/**
 * Each character receives an independent portrait session.
 * Portraits are stored locally and never uploaded to a server.
 */
export default function CharacterPortrait(props: Props) {
  return (
    <PortraitSession
      key={props.characterId}
      {...props}
    />
  );
}

function PortraitSession({
  characterId,
  editable = false,
}: Props) {
  const [portrait, setPortrait] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    let requestId = 0;

    const refresh = () => {
      const currentRequest = ++requestId;

      void getPortrait(characterId)
        .then((value) => {
          if (live && currentRequest === requestId) {
            setPortrait(value);
            setReadError(null);
          }
        })
        .catch(() => {
          if (live && currentRequest === requestId) {
            setReadError(
              'Local portrait storage is unavailable.',
            );
          }
        });
    };

    const onUpdated = (event: Event) => {
      if (
        (event as CustomEvent<string>).detail === characterId
      ) {
        refresh();
      }
    };

    window.addEventListener(
      PORTRAIT_UPDATED_EVENT,
      onUpdated,
    );

    refresh();

    return () => {
      live = false;

      window.removeEventListener(
        PORTRAIT_UPDATED_EVENT,
        onUpdated,
      );
    };
  }, [characterId]);

  const upload = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    event.target.value = '';

    if (!file) return;

    setBusy(true);
    setSaveError(null);

    try {
      const data = await processPortrait(file);

      await putPortrait(characterId, data);

      setPortrait(data);
      setReadError(null);

      notifyPortraitUpdated(characterId);
    } catch (cause: unknown) {
      setSaveError(
        cause instanceof Error
          ? cause.message
          : 'Unable to save portrait.',
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setSaveError(null);

    try {
      await removePortrait(characterId);

      setPortrait(null);
      setReadError(null);

      notifyPortraitUpdated(characterId);
    } catch {
      setSaveError('Unable to remove portrait.');
    } finally {
      setBusy(false);
    }
  };

  const error = saveError ?? readError;

  return (
    <div className="space-y-2">
      <div
        className="
          flex h-36 w-28 items-center justify-center
          overflow-hidden rounded-lg
          border border-cyan-500/70 bg-arc-bg
          shadow-[0_0_0_1px_rgba(34,211,238,.12),0_0_18px_rgba(34,211,238,.08)]
        "
        aria-label="Character portrait"
      >
        {portrait ? (
          <img
            src={portrait}
            alt="Character portrait"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="px-2 text-center text-xs text-slate-400">
            No portrait
          </span>
        )}
      </div>

      {editable && (
        <div className="space-y-2">
          <label
            className="
              inline-block cursor-pointer rounded
              border border-arc-border px-2 py-1
              text-xs text-arc-accent
            "
          >
            {busy ? 'Saving…' : 'Upload portrait'}

            <input
              type="file"
              className="sr-only"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={upload}
            />
          </label>

          {portrait && (
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className="block text-xs text-rose-300"
            >
              Remove portrait
            </button>
          )}

          <p className="text-[11px] text-slate-400">
            PNG, JPEG, WebP · max 8 MB · stored on this device
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}