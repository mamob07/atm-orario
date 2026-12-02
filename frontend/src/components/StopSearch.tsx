import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Search, MapPin, ChevronRight, Clock, Heart, HeartOff } from 'lucide-react';
import { api } from '../services/api';
import { useFavorites } from '../context/FavoritesContext';
import { useDebounce } from '../hooks/useDebounce';
import type { Stop, Line, StopLinesResponse } from '../types';
import toast from 'react-hot-toast';

interface StopSearchProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectStop?: (stop: Stop) => void;
  initialQuery?: string;
}

export function StopSearch({ isOpen, onClose, onSelectStop, initialQuery = '' }: StopSearchProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Stop[]>([]);
  const [selectedStop, setSelectedStop] = useState<Stop | null>(null);
  const [stopLines, setStopLines] = useState<StopLinesResponse | null>(null);
  const [selectedLine, setSelectedLine] = useState<Line | null>(null);
  const [selectedDirection, setSelectedDirection] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingLines, setIsLoadingLines] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isFavorite, addFavorite } = useFavorites();
  const inputRef = useRef<HTMLInputElement>(null);
  const debouncedQuery = useDebounce(query, 300);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  // Search stops
  useEffect(() => {
    if (debouncedQuery.length < 2) {
      setResults([]);
      return;
    }

    const search = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await api.searchStops(debouncedQuery, 20);
        setResults(data.results);
      } catch {
        setError('Errore nella ricerca');
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    };

    search();
  }, [debouncedQuery]);

  // Load lines when stop selected
  useEffect(() => {
    if (!selectedStop) {
      setStopLines(null);
      return;
    }

    const loadLines = async () => {
      setIsLoadingLines(true);
      try {
        const data = await api.getStopLines(selectedStop.stopId);
        setStopLines(data);
      } catch {
        toast.error('Impossibile caricare le linee');
      } finally {
        setIsLoadingLines(false);
      }
    };

    loadLines();
  }, [selectedStop]);

  const handleStopClick = (stop: Stop) => {
    setSelectedStop(stop);
    setSelectedLine(null);
    setSelectedDirection('');
    if (onSelectStop) onSelectStop(stop);
  };

  const handleLineClick = (line: Line) => {
    setSelectedLine(line);
    setSelectedDirection('');
  };

  const handleDirectionClick = (direction: string) => {
    setSelectedDirection(direction);
  };

  const handleAddFavorite = async () => {
    if (!selectedStop || !selectedLine || !selectedDirection) return;

    try {
      await addFavorite({
        stopId: selectedStop.stopId,
        lineCode: selectedLine.lineCode,
        direction: selectedDirection,
      });
      toast.success('Aggiunto ai preferiti');
    } catch {
      // Error handled in context
    }
  };

  const isFav = selectedStop && selectedLine && selectedDirection
    ? isFavorite(selectedStop.stopId, selectedLine.lineCode, selectedDirection)
    : false;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-labelledby="search-title">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div className="absolute inset-0 bg-white dark:bg-gray-900 flex flex-col animate-slide-in">
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm z-10">
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Chiudi ricerca"
          >
            <X className="h-6 w-6" />
          </button>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca fermata..."
              className="input pl-10 pr-4"
              autoComplete="off"
              aria-label="Cerca fermata"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
                aria-label="Cancella ricerca"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Selected stop with lines */}
          {selectedStop && (
            <div className="space-y-4">
              {/* Stop header */}
              <div className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                <MapPin className="h-8 w-8 text-atm-blue-600 dark:text-atm-blue-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <div className="flex-1">
                  <h3 id="search-title" className="font-semibold text-gray-900 dark:text-white">{selectedStop.stopName}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Stop ID: {selectedStop.stopId}</p>
                </div>
                <button
                  onClick={() => setSelectedStop(null)}
                  className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                  aria-label="Cambia fermata"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Lines */}
              {isLoadingLines ? (
                <div className="space-y-2" aria-busy="true">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-16 animate-pulse bg-gray-200 dark:bg-gray-700 rounded-lg" />
                  ))}
                </div>
              ) : stopLines?.lines.length === 0 ? (
                <p className="text-center text-gray-500 dark:text-gray-400 py-8">
                  Nessuna linea trovata per questa fermata
                </p>
              ) : (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Linee disponibili
                  </h4>
                  {stopLines?.lines.map((line) => {
                    const isSelected = selectedLine?.lineCode === line.lineCode && selectedLine?.direction === line.direction;
                    const lineClassName = `w-full flex items-center gap-3 p-3 rounded-xl border transition-all ${
                      isSelected
                        ? 'border-atm-blue-500 bg-atm-blue-50 dark:bg-atm-blue-900/20'
                        : 'border-gray-200 dark:border-gray-700 hover:border-atm-blue-200 dark:hover:border-atm-blue-800'
                    }`;
                    return (
                      <button
                        key={`${line.lineCode}-${line.direction}`}
                        onClick={() => handleLineClick(line)}
                        className={lineClassName}
                      >
                      <span className={`line-badge ${getLineTypeColor(line.type)}`}>
                        {line.lineCode}
                      </span>
                      <div className="flex-1 text-left">
                        <p className="font-medium text-gray-900 dark:text-white">{line.lineName}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{line.directionName}</p>
                      </div>
                      <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Selected line with directions */}
          {selectedLine && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`line-badge ${getLineTypeColor(selectedLine.type)}`}>
                    {selectedLine.lineCode}
                  </span>
                  <span className="font-medium text-gray-900 dark:text-white">{selectedLine.lineName}</span>
                </div>
                <button
                  onClick={() => setSelectedLine(null)}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  aria-label="Cambia linea"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {stopLines && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Direzioni
                  </h4>
                  {stopLines.lines
                    .filter(l => l.lineCode === selectedLine.lineCode)
                    .map((line) => {
                      const isDirSelected = selectedDirection === line.direction;
                      const dirClassName = `w-full flex items-center justify-between p-3 rounded-xl border transition-all ${
                        isDirSelected
                          ? 'border-atm-blue-500 bg-atm-blue-50 dark:bg-atm-blue-900/20'
                          : 'border-gray-200 dark:border-gray-700 hover:border-atm-blue-200 dark:hover:border-atm-blue-800'
                      }`;
                      return (
                        <button
                          key={line.direction}
                          onClick={() => handleDirectionClick(line.direction)}
                          className={dirClassName}
                        >
                        <div className="flex items-center gap-2">
                          <Clock className="h-5 w-5 text-gray-400" aria-hidden="true" />
                          <span className="font-medium text-gray-900 dark:text-white">{line.directionName}</span>
                        </div>
                        {isDirSelected && (
                          <svg className="h-5 w-5 text-atm-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Add to favorites button */}
              {selectedDirection && (
                <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                  <button
                    onClick={handleAddFavorite}
                    disabled={isFav}
                    className={`w-full btn ${isFav ? 'btn-ghost' : 'btn-primary'} flex items-center justify-center gap-2`}
                  >
                    {isFav ? <HeartOff className="h-5 w-5" /> : <Heart className="h-5 w-5" />}
                    {isFav ? 'Nei preferiti' : 'Aggiungi ai preferiti'}
                  </button>
                  <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-2">
                    Troverai questo preferito nel pannello laterale
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Search results */}
          {!selectedStop && (
            <div>
              {error && (
                <div className="text-center py-8 text-red-600 dark:text-red-400" role="alert">
                  {error}
                </div>
              )}

              {isLoading && !error && (
                <div className="space-y-3" aria-busy="true">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-14 animate-pulse bg-gray-200 dark:bg-gray-700 rounded-lg" />
                  ))}
                </div>
              )}

              {!isLoading && results.length === 0 && query.length >= 2 && !error && (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" aria-hidden="true" />
                  <p>Nessuna fermata trovata per "{query}"</p>
                </div>
              )}

              {!isLoading && results.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                    Risultati ({results.length})
                  </h4>
                  <ul className="space-y-1" role="list">
                    {results.map((stop) => (
                      <button
                        key={stop.stopId}
                        onClick={() => handleStopClick(stop)}
                        className="w-full flex items-center gap-3 p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-atm-blue-200 dark:hover:border-atm-blue-800 transition-colors text-left"
                      >
                        <MapPin className="h-6 w-6 text-atm-blue-600 dark:text-atm-blue-400 flex-shrink-0" aria-hidden="true" />
                        <div className="flex-1 text-left min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white truncate">{stop.stopName}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">Stop ID: {stop.stopId}</p>
                        </div>
                        <ChevronRight className="h-5 w-5 text-gray-400 flex-shrink-0" aria-hidden="true" />
                      </button>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function getLineTypeColor(type: string): string {
  const colors: Record<string, string> = {
    metro: 'bg-purple-600',
    tram: 'bg-green-600',
    bus: 'bg-blue-600',
    trolleybus: 'bg-orange-600',
  };
  return colors[type] || colors.bus;
}