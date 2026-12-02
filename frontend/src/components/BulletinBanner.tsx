import { useState, useEffect } from 'react';
import { X, AlertTriangle, AlertCircle, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import type { Bulletin } from '../types';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

export function BulletinBanner() {
  const { isAuthenticated } = useAuth();
  const { favorites } = useFavorites();
  const [bulletins, setBulletins] = useState<Bulletin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadBulletins();
  }, [isAuthenticated, favorites.length]);

  const loadBulletins = async () => {
    try {
      let data: { bulletins: Bulletin[] };
      if (isAuthenticated && favorites.length > 0) {
        data = await api.getBulletinsForFavorites();
      } else {
        data = await api.getBulletins();
      }
      setBulletins(data.bulletins);
    } catch (error) {
      console.error('Failed to load bulletins:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const activeBulletins = bulletins.filter(b => !dismissedIds.has(b.id));

  if (activeBulletins.length === 0 || isLoading) {
    return null;
  }

  const severityIcons = {
    info: Info,
    warning: AlertTriangle,
    critical: AlertCircle,
  };

  const severityColors = {
    info: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300',
    warning: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-800 dark:text-yellow-300',
    critical: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300',
  };

  const severityTextColors = {
    info: 'text-blue-700 dark:text-blue-300',
    warning: 'text-yellow-700 dark:text-yellow-300',
    critical: 'text-red-700 dark:text-red-300',
  };

  return (
    <div className="sticky top-16 z-30 px-4 pb-2 animate-slide-in" role="region" aria-label="Avvisi e deviazioni">
      <div className="mx-auto max-w-7xl">
        {expanded ? (
          <div className="space-y-2">
            {activeBulletins.map((bulletin) => {
              const SeverityIcon = severityIcons[bulletin.severity];
              return (
                <div
                  key={bulletin.id}
                  className={`border rounded-xl p-3 ${severityColors[bulletin.severity]}`}
                >
                  <div className="flex items-start gap-3">
                    <SeverityIcon className={`h-5 w-5 flex-shrink-0 mt-0.5 ${severityTextColors[bulletin.severity]}`} aria-hidden="true" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">{bulletin.title}</h4>
                        <button
                          onClick={() => setDismissedIds(prev => new Set(prev).add(bulletin.id))}
                          className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                          aria-label="Nascondi questo avviso"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      {bulletin.description && (
                        <p className="text-sm mt-1">{bulletin.description}</p>
                      )}
                      <p className="text-xs mt-2 opacity-80">
                        Valido dal {format(new Date(bulletin.publicationDate), 'dd/MM/yyyy', { locale: it })} al {format(new Date(bulletin.expirationDate), 'dd/MM/yyyy', { locale: it })}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}

            <button
              onClick={() => setExpanded(false)}
              className="w-full btn-ghost text-sm"
            >
              <ChevronUp className="h-4 w-4 mr-2" aria-hidden="true" />
              Chiudi avvisi
            </button>
          </div>
        ) : (
          <div className={`border rounded-xl ${severityColors[activeBulletins[0].severity]}`}>
            <button
              onClick={() => setExpanded(true)}
              className="w-full p-3 flex items-center gap-3 text-left"
            >
              {(() => {
                const SeverityIcon = severityIcons[activeBulletins[0].severity];
                return <SeverityIcon className={`h-5 w-5 flex-shrink-0 ${severityTextColors[activeBulletins[0].severity]}`} aria-hidden="true" />;
              })()}
              <div className="flex-1 text-left">
                <p className="font-medium truncate">{activeBulletins[0].title}</p>
                {activeBulletins.length > 1 && (
                  <p className="text-sm opacity-80">+{activeBulletins.length - 1} altri avvisi</p>
                )}
              </div>
              <ChevronDown className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}