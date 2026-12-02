import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Share2, Heart, HeartOff, MapPin, Clock } from 'lucide-react';
import { api } from '../services/api';
import { ScheduleDisplay } from '../components/ScheduleDisplay';
import { StopSearch } from '../components/StopSearch';
import { useFavorites } from '../context/FavoritesContext';
import { useAuth } from '../context/AuthContext';
import type { ScheduleResponse } from '../types';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

export function Schedule() {
  const { stopId, lineCode, direction } = useParams<{ stopId: string; lineCode: string; direction: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { isFavorite, addFavorite, removeFavorite } = useFavorites();
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const fav = schedule ? isFavorite(stopId!, lineCode!, direction!) : false;

  useEffect(() => {
    if (stopId && lineCode && direction) {
      loadSchedule();
    }
  }, [stopId, lineCode, direction]);

  const loadSchedule = async () => {
    if (!stopId || !lineCode || !direction) return;

    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getSchedule(stopId, lineCode, direction);
      setSchedule(data);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('Orari non disponibili per questa fermata/linea/direzione');
      } else {
        setError('Impossibile caricare gli orari');
      }
      toast.error('Errore nel caricamento');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddFavorite = async () => {
    if (!stopId || !lineCode || !direction || !schedule) return;

    try {
      if (fav) {
        // Need to find the favorite ID first - for now just show message
        toast.info('Usa il pannello preferiti per rimuovere');
      } else {
        await addFavorite({ stopId, lineCode, direction });
      }
    } catch {
      // Error handled in context
    }
  };

  const handleShare = async () => {
    if (!schedule) return;

    const url = window.location.href;
    const text = `${schedule.line.lineCode} - ${schedule.stop.stopName} (${schedule.route?.directionName || direction})`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'ATM Orario', text, url });
      } catch {
        // User cancelled
      }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiato negli appunti');
    }
    setShareOpen(false);
  };

  const goBack = () => {
    navigate(-1);
  };

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="text-center">
          <div className="h-12 w-12 animate-spin border-4 border-atm-blue-600 border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">Caricamento orari...</p>
        </div>
      </div>
    );
  }

  if (error || !schedule) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <MapPin className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Orari non disponibili</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">{error || 'Nessun dato trovato per questa combinazione'}</p>
          <button onClick={goBack} className="btn-primary">
            <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
            Torna alla ricerca
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-8">
      {/* Header with back button */}
      <div className="sticky top-16 z-30 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-4">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center gap-4 py-4">
            <button onClick={goBack} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors" aria-label="Indietro">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-gray-500 dark:text-gray-400">{schedule.line.lineCode} • {schedule.line.type}</p>
              <h1 className="font-semibold text-gray-900 dark:text-white truncate">{schedule.stop.stopName}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">{schedule.route?.directionName || direction}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleShare} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors" aria-label="Condividi">
                <Share2 className="h-5 w-5" />
              </button>
              {isAuthenticated && (
                <button onClick={handleAddFavorite} className={`p-2 rounded-lg transition-colors ${fav ? 'text-atm-orange-500' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}`} aria-label={fav ? 'Nei preferiti' : 'Aggiungi ai preferiti'}>
                  {fav ? <Heart className="h-5 w-5 fill-current" /> : <Heart className="h-5 w-5" />}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <ScheduleDisplay schedule={schedule} onRefresh={loadSchedule} />
      </main>

      <StopSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}