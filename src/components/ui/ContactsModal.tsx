import { useEffect } from 'react';
import { ArrowLeft, Phone, X } from 'lucide-react';
import { CONTACT_DIRECTORY } from '../../data/contacts';

interface ContactsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ContactsModal({ open, onClose }: ContactsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[2000] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Contacts directory"
      data-testid="contacts-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">Contacts</h2>
              <p className="text-[11px] text-slate-400 truncate">
                Saifee Park Support &amp; Helpline Directory
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contacts"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-5 overflow-y-auto flex-1">
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/50">
            <table className="w-full min-w-[320px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-800/80 border-b border-slate-700/80 text-[11px] uppercase tracking-wider text-slate-300">
                  <th scope="col" className="px-3 sm:px-4 py-2.5 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-3 sm:px-4 py-2.5 font-semibold">
                    Person Name
                  </th>
                  <th scope="col" className="px-3 sm:px-4 py-2.5 font-semibold">
                    Contact
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs sm:text-sm">
                {CONTACT_DIRECTORY.map((entry) => (
                  <tr
                    key={entry.category}
                    className="hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-3 sm:px-4 py-2.5 font-medium text-slate-100 break-words">
                      {entry.category}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-slate-300 break-words">
                      {entry.personName}
                    </td>
                    <td className="px-3 sm:px-4 py-2.5 text-sky-300 font-medium break-words">
                      {entry.contact}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-slate-800 flex justify-end shrink-0 bg-slate-900/95">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Map</span>
          </button>
        </div>
      </div>
    </div>
  );
}
