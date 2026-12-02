import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Clock, Heart, Search, Star, TramFront, Bus, Train } from 'lucide-react';
import { StopSearch } from '../components/StopSearch';
import { useFavorites } from '../context/FavoritesContext';
import { useAuth } from '../context/AuthContext';
import type { Favorite } from '../types';

export function Home() {
  const [searchOpen, setSearchOpen] = useState(false);
  const { favorites, isLoading } = useFavorites();
  const { isAuthenticated } = useAuth();

  const recentFavorites = favorites.slice(0, 4);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col">
      {/* Hero Section */}
      <section className="relative px-4 py-12 sm:py-16 lg:py-20 bg-gradient-to-b from-atm-blue-50 to-white dark:from-gray-900 dark:to-gray-900">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-atm-blue-100 dark:bg-atm-blue-900/30 text-atm-blue-700 dark:text-atm-blue-300 text-sm font-medium mb-6">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Orari ATM Milano in tempo reale
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 dark:text-white tracking-tight mb-6">
            Trova il tuo <span className="text-atm-blue-600 dark:text-atm-blue-400">prossimo passaggio</span>
          </h1>
          <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto">
            Cerca fermate, linee e orari. Aggiungi ai preferiti per avere tutto sotto controllo. Dati ufficiali ATM aggiornati quotidianamente.
          </p>

          {/* Search trigger */}
          <button
            onClick={() => setSearchOpen(true)}
            className="btn-primary text-lg px-8 py-3 gap-2 w-full sm:w-auto"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            Cerca fermata
          </button>

          {/* Quick stats */}
          <div className="mt-12 grid grid-cols-3 gap-6 text-center">
            <StatCard icon={<TramFront className="h-8 w-8" />} value="18" label="Linee tram" />
            <StatCard icon={<Bus className="h-8 w-8" />} value="100+" label="Linee bus" />
            <StatCard icon={<Train className="h-8 w-8" />} value="5" label="Linee metro" />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="px-4 py-12 bg-white dark:bg-gray-900">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-8">
            Perché usare ATM Orario
          </h2>
          <div className="grid sm:grid-cols-2 gap-6">
            <FeatureCard
              icon={<Clock className="h-6 w-6" />}
              title="Tempo reale"
              description="Visualizza i tempi di attesa reali per il prossimo passaggio, non solo l'orario teorico."
            />
            <FeatureCard
              icon={<Heart className="h-6 w-6" />}
              title="Preferiti sincronizzati"
              description="Salva le tue fermate e linee preferite. Ritrovatele su tutti i tuoi dispositivi accedendo al tuo account."
            />
            <FeatureCard
              icon={<MapPin className="h-6 w-6" />}
              title="Tratte complete"
              description="Vedi l'intero percorso della linea da capolinea a capolinea con tutte le fermate intermedie."
            />
            <FeatureCard
              icon={<Search className="h-6 w-6" />}
              title="Avvisi e deviazioni"
              description="Ricevi notifiche su deviazioni, fermate sospese e modifiche al servizio nella tua zona."
            />
          </div>
        </div>
      </section>

      {/* Favorites quick access */}
      {isAuthenticated && favorites.length > 0 && (
        <section className="px-4 py-12 bg-gray-50 dark:bg-gray-800/50">
          <div className="mx-auto max-w-3xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Star className="h-6 w-6 text-atm-orange-500" aria-hidden="true" />
                I tuoi preferiti
              </h2>
              <Link to="/favorites" className="text-sm font-medium text-atm-blue-600 dark:text-atm-blue-400 hover:underline">
                Vedi tutti →
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {recentFavorites.map((fav) => (
                <FavoriteQuickCard key={fav.id} favorite={fav} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA for non-authenticated */}
      {!isAuthenticated && (
        <section className="px-4 py-12 bg-atm-blue-600 dark:bg-atm-blue-700">
          <div className="mx-auto max-w-3xl text-center text-white">
            <h2 className="text-2xl font-bold mb-4">Vuoi salvare i tuoi preferiti?</h2>
            <p className="mb-6 text-atm-blue-100">Crea un account gratuito per sincronizzare i preferiti su tutti i tuoi dispositivi.</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link to="/register" className="btn bg-white text-atm-blue-600 hover:bg-atm-blue-50 px-6 py-3">
                Registrati gratis
              </Link>
              <Link to="/login" className="btn border-2 border-white text-white hover:bg-white/10 px-6 py-3">
                Accedi
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Footer info */}
      <footer className="px-4 py-8 border-t border-gray-200 dark:border-gray-700">
        <div className="mx-auto max-w-3xl text-center text-sm text-gray-500 dark:text-gray-400 space-y-2">
          <p>Dati orari ufficiali ATM - Comune di Milano</p>
          <p>Aggiornamento GTFS giornaliero alle 02:00</p>
          <p className="text-xs">Non affiliato ad ATM o Comune di Milano</p>
        </div>
      </footer>

      <StopSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

function StatCard({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="p-4 bg-white/50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700 backdrop-blur-sm">
      <div className="text-atm-blue-600 dark:text-atm-blue-400 mb-2">{icon}</div>
      <div className="text-2xl font-bold text-gray-900 dark:text-white">{value}</div>
      <div className="text-sm text-gray-500 dark:text-gray-400">{label}</div>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="card p-6 hover:shadow-md transition-shadow">
      <div className="text-atm-blue-600 dark:text-atm-blue-400 mb-3">{icon}</div>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">{title}</h3>
      <p className="text-gray-600 dark:text-gray-300">{description}</p>
    </div>
  );
}

function FavoriteQuickCard({ favorite }: { favorite: Favorite }) {
  const lineTypeColors: Record<string, string> = {
    metro: 'bg-purple-600',
    tram: 'bg-green-600',
    bus: 'bg-blue-600',
    trolleybus: 'bg-orange-600',
  };

  // Default to bus since we don't have line type in favorite
  const lineType = 'bus';

  return (
    <Link
      to={`/schedule/${favorite.stopId}/${favorite.lineCode}/${favorite.direction}`}
      className="card p-4 hover:shadow-md transition-all group"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-gray-900 dark:text-white truncate group-hover:text-atm-blue-600 dark:group-hover:text-atm-blue-400 transition-colors">
            {favorite.customName || favorite.stopName}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
            {favorite.stopName}
          </p>
        </div>
        <span className={`line-badge ${lineTypeColors[lineType]} flex-shrink-0`}>
          {favorite.lineCode}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <span className="flex items-center gap-1">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          {favorite.directionName || favorite.direction}
        </span>
      </div>
    </Link>
  );
}