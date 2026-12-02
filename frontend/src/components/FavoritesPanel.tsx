import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, Heart, GripVertical, Clock, MapPin, Trash2, Edit2, Bell } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { api } from '../services/api';
import type { Passage } from '../types';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

export function FavoritesPanel() {
  const { favorites, isLoading, removeFavorite, updateFavorite, loadFavorites } = useFavorites();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');

  // Auto-open on mobile when there are favorites
  useEffect(() => {
    if (window.innerWidth < 768 && favorites.length > 0) {
      setIsOpen(true);
    }
  }, [favorites.length]);

  const handleNavigate = (fav: typeof favorites[0]) => {
    navigate(`/schedule/${fav.stopId}/${fav.lineCode}/${fav.direction}`);
    if (window.innerWidth < 768) setIsOpen(false);
  };

  const handleRemove = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await removeFavorite(id);
    } catch {
      // Error handled in context
    }
  };

  const startEdit = (fav: typeof favorites[0]) => {
    setEditingId(fav.id);
    setEditName(fav.customName || '');
  };

  const saveEdit = async (id: number) => {
    try {
      await updateFavorite(id, { customName: editName });
      setEditingId(null);
    } catch {
      // Error handled in context
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
  };

  const getNextPassage = (passages: Passage[]): Passage | null => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    for (const passage of passages) {
      const [hours, minutes] = passage.time.split(':').map(Number);
      const passageMinutes = hours * 60 + minutes;
      if (passageMinutes >= currentMinutes) {
        return passage;
      }
    }
    return passages[0] || null;
  };

  if (favorites.length === 0 && !isLoading) {
    return null;
  }

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Panel */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-80 lg:w-96 bg-white dark:bg-gray-900 shadow-xl transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0 lg:shadow-none lg:border-r lg:border-gray-200 dark:lg:border-gray-700
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
        aria-label="Preferiti"
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 lg:hidden">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Preferiti</h2>
            <button
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Chiudi preferiti"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Favorites List */}
          <div className="flex-1 overflow-y-auto p-4">
            {isLoading ? (
              <div className="space-y-3" aria-busy="true">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-20 animate-pulse bg-gray-200 dark:bg-gray-700 rounded-lg" />
                ))}
              </div>
            ) : favorites.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 dark:text-gray-400">
                <Heart className="h-12 w-12 mb-4 opacity-50" aria-hidden="true" />
                <p className="text-lg font-medium">Nessun preferito</p>
                <p className="text-sm mt-1">Aggiungi fermate e linee ai preferiti per averle sempre a portata di mano</p>
              </div>
            ) : (
              <ul className="space-y-3" role="list" aria-label="Elenco preferiti">
                {favorites.map((fav) => (
                  <li key={fav.id}>
                    <FavoriteItem
                      favorite={fav}
                      editingId={editingId}
                      editName={editName}
                      onEdit={startEdit}
                      onSave={saveEdit}
                      onCancel={cancelEdit}
                      onRemove={handleRemove}
                      onNavigate={handleNavigate}
                      getNextPassage={getNextPassage}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-200 dark:border-gray-700 lg:hidden">
            <Link
              to="/favorites"
              className="btn-primary w-full justify-center"
              onClick={() => setIsOpen(false)}
            >
              Gestisci preferiti
            </Link>
          </div>
        </div>
      </aside>

      {/* Desktop toggle button (hidden on lg+) */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`
          fixed bottom-4 right-4 z-40 lg:hidden p-3 rounded-full shadow-lg bg-atm-blue-600 text-white
          hover:bg-atm-blue-700 transition-all duration-200
          ${favorites.length > 0 ? 'animate-pulse-soft' : ''}
        `}
        aria-label={isOpen ? 'Chiudi preferiti' : 'Apri preferiti'}
        aria-expanded={isOpen}
      >
        <Heart className="h-6 w-6" aria-hidden="true" />
        {favorites.length > 0 && (
          <span className="absolute -top-1 -right-1 h-5 w-5 text-xs font-bold leading-5 text-white bg-atm-orange-500 rounded-full">
            {favorites.length > 99 ? '99+' : favorites.length}
          </span>
        )}
      </button>
    </>
  );
}

interface FavoriteItemProps {
  favorite: typeof favorites[0];
  editingId: number | null;
  editName: string;
  onEdit: (fav: typeof favorites[0]) => void;
  onSave: (id: number) => void;
  onCancel: () => void;
  onRemove: (id: number, e: React.MouseEvent) => void;
  onNavigate: (fav: typeof favorites[0]) => void;
  getNextPassage: (passages: Passage[]) => Passage | null;
}

function FavoriteItem({
  favorite,
  editingId,
  editName,
  onEdit,
  onSave,
  onCancel,
  onRemove,
  onNavigate,
  getNextPassage,
}: FavoriteItemProps) {
  const isEditing = editingId === favorite.id;
  const nextPassage = getNextPassage(favorite.nextPassage ? [favorite.nextPassage] : []);

  const lineTypeColors: Record<string, string> = {
    metro: 'bg-purple-600',
    tram: 'bg-green-600',
    bus: 'bg-blue-600',
    trolleybus: 'bg-orange-600',
  };

  const lineTypeLabels: Record<string, string> = {
    metro: 'Metro',
    tram: 'Tram',
    bus: 'Bus',
    trolleybus: 'Filobus',
  };

  // We need to fetch the line type - for now use a default
  const lineType = 'bus'; // This should come from the favorite data

  return (
    <button
      onClick={() => !isEditing && onNavigate(favorite)}
      className={`
        w-full relative group p-3 rounded-xl border transition-all duration-200
        ${isEditing ? 'border-atm-blue-500 bg-atm-blue-50 dark:bg-atm-blue-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-atm-blue-200 dark:hover:border-atm-blue-800'}
      `}
      aria-label={`Preferito: ${favorite.stopName} - Linea ${favorite.lineCode}`}
    >
      {/* Drag handle */}
      <div className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500" aria-hidden="true">
        <GripVertical className="h-6 w-6" />
      </div>

      {/* Main content */}
      <div className="pl-10 pr-12">
        {/* Stop name and line */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {isEditing ? (
              <input
                type="text"
                value={editName}
                onChange={(e) => onSave(favorite.id)}
                onKeyDown={(e) => e.key === 'Enter' ? onSave(favorite.id) : e.key === 'Escape' && onCancel()}
                onBlur={onCancel}
                autoFocus
                className="input text-sm font-medium w-full"
                placeholder="Nome personalizzato"
              />
            ) : (
              <>
                <p className="font-medium text-gray-900 dark:text-white truncate">
                  {favorite.customName || favorite.stopName}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                  {favorite.stopName}{favorite.customName && ` • ${favorite.stopName}`}
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`line-badge ${lineTypeColors[lineType]}`}>
              {favorite.lineCode}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400 hidden sm:block">
              {lineTypeLabels[lineType]}
            </span>
          </div>
        </div>

        {/* Direction and next passage */}
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <MapPin className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
            <span className="truncate">{favorite.directionName || favorite.direction}</span>
          </div>

          {nextPassage && (
            <div className="flex items-center gap-1.5 text-sm font-medium">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className={nextPassage.isRealTime ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}>
                {nextPassage.time}
              </span>
              {nextPassage.waitTime !== undefined && nextPassage.waitTime !== null && (
                <span className="text-green-600 dark:text-green-400">({nextPassage.waitTime}')</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {isEditing ? (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); onSave(favorite.id); }}
              className="p-1.5 rounded-lg text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
              aria-label="Salva"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onCancel(); }}
              className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Annulla"
            >
              <X className="h-5 w-5" />
            </button>
          </>
        ) : (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(favorite); }}
              className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Modifica nome"
            >
              <Edit2 className="h-5 w-5" />
            </button>
            <button
              onClick={(e) => onRemove(favorite.id, e)}
              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              aria-label="Rimuovi dai preferiti"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
    </button>
  );
}