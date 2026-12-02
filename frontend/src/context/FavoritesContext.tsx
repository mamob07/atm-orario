import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { api } from '../services/api';
import type { Favorite, CreateFavoriteInput } from '../types';
import toast from 'react-hot-toast';

interface FavoritesContextType {
  favorites: Favorite[];
  isLoading: boolean;
  loadFavorites: () => Promise<void>;
  addFavorite: (data: CreateFavoriteInput) => Promise<void>;
  updateFavorite: (id: number, data: { customName?: string; sortOrder?: number }) => Promise<void>;
  removeFavorite: (id: number) => Promise<void>;
  reorderFavorites: (favoriteIds: number[]) => Promise<void>;
  isFavorite: (stopId: string, lineCode: string, direction: string) => boolean;
  getFavorite: (stopId: string, lineCode: string, direction: string) => Favorite | undefined;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadFavorites = useCallback(async () => {
    setIsLoading(true);
    try {
      const { favorites: data } = await api.getFavorites();
      setFavorites(data);
    } catch (error) {
      console.error('Failed to load favorites:', error);
      toast.error('Impossibile caricare i preferiti');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const addFavorite = async (data: CreateFavoriteInput) => {
    try {
      const { favorite } = await api.createFavorite(data);
      setFavorites(prev => [...prev, favorite].sort((a, b) => a.sortOrder - b.sortOrder));
      toast.success('Aggiunto ai preferiti');
    } catch (error: any) {
      if (error.response?.status === 409) {
        toast.error('Già presente nei preferiti');
      } else {
        toast.error('Impossibile aggiungere ai preferiti');
      }
      throw error;
    }
  };

  const updateFavorite = async (id: number, data: { customName?: string; sortOrder?: number }) => {
    try {
      const { favorite } = await api.updateFavorite(id, data);
      setFavorites(prev => prev.map(f => f.id === id ? favorite : f).sort((a, b) => a.sortOrder - b.sortOrder));
    } catch (error) {
      toast.error('Impossibile aggiornare il preferito');
      throw error;
    }
  };

  const removeFavorite = async (id: number) => {
    try {
      await api.deleteFavorite(id);
      setFavorites(prev => prev.filter(f => f.id !== id));
      toast.success('Rimosso dai preferiti');
    } catch (error) {
      toast.error('Impossibile rimuovere dai preferiti');
      throw error;
    }
  };

  const reorderFavorites = async (favoriteIds: number[]) => {
    try {
      await api.reorderFavorites(favoriteIds);
      setFavorites(prev => {
        const map = new Map(prev.map(f => [f.id, f]));
        return favoriteIds.map(id => map.get(id)!).filter(Boolean);
      });
    } catch (error) {
      toast.error('Impossibile riordinare i preferiti');
      throw error;
    }
  };

  const isFavorite = (stopId: string, lineCode: string, direction: string) => {
    return favorites.some(f => f.stopId === stopId && f.lineCode === lineCode && f.direction === direction);
  };

  const getFavorite = (stopId: string, lineCode: string, direction: string) => {
    return favorites.find(f => f.stopId === stopId && f.lineCode === lineCode && f.direction === direction);
  };

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        isLoading,
        loadFavorites,
        addFavorite,
        updateFavorite,
        removeFavorite,
        reorderFavorites,
        isFavorite,
        getFavorite,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
}