import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Trash2, Edit2, GripVertical, Clock, MapPin, X, ChevronRight } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { useAuth } from '../context/AuthContext';
import type { Favorite } from '../types';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

export function Favorites() {
  const { favorites, isLoading, removeFavorite, updateFavorite, reorderFavorites, loadFavorites } = useFavorites();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [draggedId, setDraggedId] = useState<number | null>(null);

  const handleRemove = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await removeFavorite(id);
    } catch {
      // Error handled in context
    }
  };

  const startEdit = (fav: Favorite) => {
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

  const handleDragStart = (e: React.DragEvent, id: number) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetId: number) => {
    e.preventDefault();
    if (draggedId !== null && draggedId !== targetId) {
      const newOrder = favorites.map(f => f.id);
      const fromIndex = newOrder.indexOf(draggedId);
      const toIndex = newOrder.indexOf(targetId);
      newOrder.splice(fromIndex, 1);
      newOrder.splice(toIndex, 0, draggedId);
      reorderFavorites(newOrder);
    }
    setDraggedId(null);
  };

  const handleNavigate = (fav: Favorite) => {
    navigate(`/schedule/${fav.stopId}/${fav.lineCode}/${fav.direction}`);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <Heart className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Accedi per vedere i preferiti</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">I tuoi preferiti saranno sincronizzati su tutti i dispositivi.</p>
          <Link to="/login" className="btn-primary">
            Accedi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-8">
      {/* Header */}
      <div className="sticky top-16 z-30 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-4">
        <div className="mx-auto max-w-3xl py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Heart className="h-6 w-6 text-atm-orange-500" aria-hidden="true" />
            Preferiti
            {favorites.length > 0 && (
              <span className="bg-atm-orange-100 dark:bg-atm-orange-900/30 text-atm-orange-700 dark:text-atm-orange-300 text-sm font-medium px-2 py-0.5 rounded-full">
                {favorites.length}
              </span>
            )}
          </h1>
        </div>
      </div>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {isLoading ? (
          <div className="space-y-3" aria-busy="true" role="status">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-24 animate-pulse bg-gray-200 dark:bg-gray-700 rounded-xl" />
            ))}
          </div>
        ) : favorites.length === 0 ? (
          <div className="text-center py-16">
            <Heart className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" aria-hidden="true" />
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Nessun preferito</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-md mx-auto">
              Inizia ad aggiungere fermate e linee ai preferiti per averle sempre a portata di mano.
            </p>
            <Link to="/" className="btn-primary inline-flex items-center gap-2">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              Cerca una fermata
            </Link>
          </div>
        ) : (
          <ul className="space-y-3" role="list" aria-label="Elenco preferiti">
            {favorites.map((fav, index) => (
              <li key={fav.id}>
                <FavoriteItem
                  favorite={fav}
                  index={index}
                  editingId={editingId}
                  editName={editName}
                  draggedId={draggedId}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onEdit={startEdit}
                  onSave={saveEdit}
                  onCancel={cancelEdit}
                  onRemove={handleRemove}
                  onNavigate={handleNavigate}
                />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

interface FavoriteItemProps {
  favorite: Favorite;
  index: number;
  editingId: number | null;
  editName: string;
  draggedId: number | null;
  onDragStart: (e: React.DragEvent, id: number) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, targetId: number) => void;
  onEdit: (fav: Favorite) => void;
  onSave: (id: number) => void;
  onCancel: () => void;
  onRemove: (id: number, e: React.MouseEvent) => void;
  onNavigate: (fav: Favorite) => void;
}

function FavoriteItem({
  favorite,
  index,
  editingId,
  editName,
  draggedId,
  onDragStart,
  onDragOver,
  onDrop,
  onEdit,
  onSave,
  onCancel,
  onRemove,
  onNavigate,
}: FavoriteItemProps) {
  const isEditing = editingId === favorite.id;
  const isDragging = draggedId === favorite.id;

  const lineTypeColors: Record<string, string> = {
    metro: 'bg-purple-600',
    tram: 'bg-green-600',
    bus: 'bg-blue-600',
    trolleybus: 'bg-orange-600',
  };

  // Default since we don't have line type in favorite
  const lineType = 'bus';

  return (
    <div
      draggable={!isEditing}
      onDragStart={(e) => onDragStart(e, favorite.id)}
      onDragOver={onDragOver}
      onDrop={(e) => onDrop(e, favorite.id)}
      className={`
        group relative card p-4 transition-all duration-200
        ${isDragging ? 'opacity-50 shadow-lg ring-2 ring-atm-blue-500' : ''}
        ${isEditing ? 'ring-2 ring-atm-blue-500 bg-atm-blue-50 dark:bg-atm-blue-900/20' : ''}
      `}
    >
      {/* Drag handle */}
      <button
        onClick={(e) => e.stopPropagation()}
        onDragStart={(e) => onDragStart(e, favorite.id)}
        onDragOver={onDragOver}
        onDrop={(e) => onDrop(e, favorite.id)}
        className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-gray-300 hover:text-gray-500 cursor-grab active:cursor-grabbing"
        aria-label="Riordina"
        tabIndex={-1}
      >
        <GripVertical className="h-6 w-6" aria-hidden="true" />
      </button>

      {/* Main content */}
      <div className="pl-12 pr-10">
        {/* Stop name and line */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {isEditing ? (
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' ? onSave(favorite.id) : e.key === 'Escape' && onCancel()}
                onBlur={onCancel}
                autoFocus
                className="input text-sm font-medium w-full"
                placeholder="Nome personalizzato"
              />
            ) : (
              <button
                onClick={() => onNavigate(favorite)}
                className="w-full text-left flex items-center gap-2"
              >
                <p className="font-medium text-gray-900 dark:text-white truncate pr-4">
                  {favorite.customName || favorite.stopName}
                </p>
                {favorite.customName && (
                  <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                    ({favorite.stopName})
                  </span>
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`line-badge ${lineTypeColors[lineType]}`}>
              {favorite.lineCode}
            </span>
          </div>
        </div>

        {/* Direction and next passage */}
        <div className="mt-2 flex items-center justify-between">
          <button
            onClick={() => onNavigate(favorite)}
            className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 w-full justify-start"
          >
            <MapPin className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
            <span className="truncate">{favorite.directionName || favorite.direction}</span>
          </button>

          {favorite.nextPassage && (
            <div className="flex items-center gap-1.5 text-sm font-medium flex-shrink-0">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className={favorite.nextPassage.isRealTime ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}>
                {favorite.nextPassage.time}
              </span>
              {favorite.nextPassage.waitTime !== undefined && favorite.nextPassage.waitTime !== null && (
                <span className="text-green-600 dark:text-green-400">({favorite.nextPassage.waitTime}')</span>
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
    </div>
  );
}