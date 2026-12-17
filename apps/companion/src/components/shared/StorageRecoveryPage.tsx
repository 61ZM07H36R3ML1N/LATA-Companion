import { useState } from 'react';
import { AlertCircle, Download } from 'lucide-react';
import { useCharacterStore } from '../../store/useCharacterStore';
import { CHARACTER_STORAGE_KEY, type StorageHealth } from '../../store/storageHealth';
import { downloadRecoveryFile, serializeRosterRecovery } from '../../engine/rosterRecovery';

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-arc-border bg-arc-bg px-4 py-2 text-sm font-semibold text-slate-200 hover:border-arc-gold focus-visible:outline-2 focus-visible:outline-arc-accent';

function downloadSaved(): void {
  const raw = window.localStorage.getItem(CHARACTER_STORAGE_KEY);
  if (raw === null) throw new Error('No previous saved character data is available in this browser.');
  // A malformed save is still valuable recovery evidence. Export it verbatim.
  downloadRecoveryFile(raw, 'saved');
}

function downloadCurrent(): void {
  const { roster, atlasEnabled } = useCharacterStore.getState();
  downloadRecoveryFile(serializeRosterRecovery(roster, atlasEnabled), 'current');
}

function useRecoveryDownload() {
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);

  function run(action: () => void, success: string) {
    try {
      action();
      setFeedback({ error: false, message: success });
    } catch (error: unknown) {
      setFeedback({ error: true, message: error instanceof Error ? error.message : 'Unable to download recovery data.' });
    }
  }

  return { feedback, run };
}

function DownloadFeedback({ feedback }: { feedback: { error: boolean; message: string } | null }) {
  return feedback ? (
    <p role={feedback.error ? 'alert' : 'status'} className={'text-sm ' + (feedback.error ? 'text-rose-300' : 'text-emerald-300')}>
      {feedback.message}
    </p>
  ) : null;
}

export default function StorageRecoveryPage({ health }: { health: StorageHealth }) {
  const { feedback, run } = useRecoveryDownload();

  if (health.kind === 'ready') return null;

  if (health.kind === 'loading') {
    return (
      <div className="mx-auto max-w-xl p-6 text-slate-200" role="status">
        <h1 className="font-serif text-2xl font-semibold">Loading saved characters</h1>
        <p className="mt-2 text-sm text-slate-400">Checking your local roster before opening the companion.</p>
      </div>
    );
  }

  const writeFailed = health.kind === 'write-error';
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-4 sm:p-8">
      <section className="space-y-4 rounded-xl border border-amber-500/40 bg-arc-card p-5 sm:p-6">
        <AlertCircle size={32} className="text-amber-300" aria-hidden="true" />
        <h1 className="font-serif text-2xl font-bold text-slate-100">{writeFailed ? 'Character changes could not be saved' : 'Saved characters could not be loaded'}</h1>
        <p className="text-sm leading-relaxed text-slate-300">
          {writeFailed
            ? 'Your latest changes may exist only in this open tab. Download the current recovery file before closing or reloading the app.'
            : 'The companion cannot safely open the saved roster. Character changes have been blocked to protect your existing data.'}
        </p>
        <p className="rounded-lg border border-arc-border bg-arc-bg p-3 text-sm text-amber-200" role="alert">{health.message}</p>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {writeFailed && (
            <button type="button" className={button} onClick={() => run(downloadCurrent, 'Current recovery download requested. Keep the file somewhere safe.')}>
              <Download size={16} aria-hidden="true" /> Download current recovery file
            </button>
          )}
          <button type="button" className={button} onClick={() => run(downloadSaved, 'Saved recovery download requested. Keep the original file unchanged.')}>
            <Download size={16} aria-hidden="true" /> Download existing saved data
          </button>
          {!writeFailed && (
            <button type="button" className={button} onClick={() => {
              void useCharacterStore.persist.rehydrate();
            }}>Retry loading</button>
          )}
        </div>
        <DownloadFeedback feedback={feedback} />

        <p className="text-xs leading-relaxed text-slate-400">These recovery files contain character save data, not portrait images stored separately in IndexedDB. Do not clear browser storage or uninstall the app before making backups. Recovery files may contain personal campaign notes; share them only with someone you trust.</p>
      </section>
    </main>
  );
}

export function RosterBackupPanel() {
  const { feedback, run } = useRecoveryDownload();
  return (
    <section className="space-y-3 rounded-lg border border-arc-border bg-arc-bg p-4">
      <h3 className="font-semibold text-slate-100">Roster recovery</h3>
      <p className="text-xs leading-relaxed text-slate-400">Download a recovery copy of every saved character and roster settings. This is a developer recovery file, separate from single-character imports and portrait backups.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => run(downloadCurrent, 'Roster recovery download requested.')}>
          <Download size={16} aria-hidden="true" /> Download current roster
        </button>
        <button type="button" className={button} onClick={() => run(downloadSaved, 'Original save download requested.')}>
          Download existing saved data
        </button>
      </div>
      <DownloadFeedback feedback={feedback} />
    </section>
  );
}
