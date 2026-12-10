import { useEffect, useState } from 'react';
import { ArrowLeft, Building2, Clock, Loader2, Navigation, Phone, Route as RouteIcon, Stethoscope, X } from 'lucide-react';
import { CONTACT_DIRECTORY } from '../../data/contacts';
import {
  fetchNearbyMedicalFacilities,
  findNearestReachableFacility,
  type MedicalCategory,
  type MedicalFacility,
} from '../../utils/medicalFacilities';

interface ContactsModalProps {
  open: boolean;
  onClose: () => void;
  onNavigateMedical?: (category: MedicalCategory) => void;
}

interface MedicalLookupState {
  category: MedicalCategory;
  facility: MedicalFacility;
  distanceMeters?: number;
  estimatedMinutes?: number;
}

function formatDistance(meters: number): string {
  const m = Math.round(meters);
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

export function ContactsModal({ open, onClose, onNavigateMedical }: ContactsModalProps) {
  const [loadingCat, setLoadingCat] = useState<MedicalCategory | null>(null);
  const [medicalResult, setMedicalResult] = useState<MedicalLookupState | null>(null);
  const [medicalError, setMedicalError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const findNearby = (category: MedicalCategory) => {
    setMedicalError('');
    if (!window.isSecureContext || !navigator.geolocation) {
      setMedicalError('Location access requires HTTPS and a supported browser.');
      return;
    }
    setLoadingCat(category);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const candidates = await fetchNearbyMedicalFacilities(
            pos.coords.latitude,
            pos.coords.longitude,
            category,
            5000,
          );
          if (candidates.length === 0) {
            setMedicalResult(null);
            setMedicalError(`No ${category}s found within 5 km on OpenStreetMap.`);
            setLoadingCat(null);
            return;
          }
          try {
            const nearest = await findNearestReachableFacility(
              { latitude: pos.coords.latitude, longitude: pos.coords.longitude },
              candidates,
            );
            setMedicalResult({
              category,
              facility: nearest.facility,
              distanceMeters: nearest.route.totalDistanceMeters,
              estimatedMinutes: nearest.estimatedMinutes,
            });
          } catch {
            // If walking-route service is unavailable, still show the nearest OSM facility & contact.
            setMedicalResult({ category, facility: candidates[0] });
          }
        } catch (err) {
          setMedicalResult(null);
          setMedicalError(err instanceof Error ? err.message : `Could not fetch nearby ${category}s.`);
        } finally {
          setLoadingCat(null);
        }
      },
      (geoErr) => {
        setLoadingCat(null);
        setMedicalError(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission was denied. Allow location access and try again.'
            : 'Could not get your GPS location. Move outdoors and try again.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
    );
  };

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

        <div className="p-3 sm:p-5 overflow-y-auto flex-1 space-y-4">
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

          <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5 space-y-3" data-testid="contacts-medical-section">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  Nearby Medical Support (Live GPS)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Find the nearest reachable hospital or clinic and its contact number.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => findNearby('hospital')}
                  disabled={loadingCat !== null}
                  data-testid="contacts-nearby-hospital"
                  className="px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  {loadingCat === 'hospital' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Building2 className="w-3.5 h-3.5" />
                  )}
                  <span>Nearby Hospital</span>
                </button>
                <button
                  type="button"
                  onClick={() => findNearby('clinic')}
                  disabled={loadingCat !== null}
                  data-testid="contacts-nearby-clinic"
                  className="px-3 py-1.5 rounded-lg bg-sky-600/90 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  {loadingCat === 'clinic' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Stethoscope className="w-3.5 h-3.5" />
                  )}
                  <span>Nearby Clinic</span>
                </button>
              </div>
            </div>

            {medicalError && (
              <p role="alert" className="text-xs text-amber-200 bg-amber-950/40 border border-amber-500/30 rounded-lg p-2.5">
                {medicalError}
              </p>
            )}

            {medicalResult && (
              <div className="rounded-xl border border-emerald-500/30 bg-slate-900/90 p-3 space-y-2" data-testid="contacts-medical-result">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                      {medicalResult.category === 'hospital' ? 'Hospital' : 'Clinic'}
                    </span>
                    <p className="mt-1 text-sm font-bold text-white break-words">{medicalResult.facility.name}</p>
                    {medicalResult.facility.address && (
                      <p className="text-[11px] text-slate-400 break-words">{medicalResult.facility.address}</p>
                    )}
                  </div>
                  {onNavigateMedical && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateMedical(medicalResult.category);
                      }}
                      className="shrink-0 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Navigate</span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-sky-400" />
                    <span className="text-sky-300 font-medium">{medicalResult.facility.contact}</span>
                  </span>
                  {medicalResult.distanceMeters !== undefined && (
                    <span className="inline-flex items-center gap-1.5">
                      <RouteIcon className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{formatDistance(medicalResult.distanceMeters)}</span>
                    </span>
                  )}
                  {medicalResult.estimatedMinutes !== undefined && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span>~{medicalResult.estimatedMinutes} min walk</span>
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-400">
                  Source: OpenStreetMap (community-maintained listing, not a verified emergency contact).
                </p>
              </div>
            )}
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
