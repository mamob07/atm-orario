import { useState } from 'react';
import { User, Mail, Lock, Bell, Moon, Sun, Download, Trash2, LogOut, Shield, Database } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export function Settings() {
  const { user, updateProfile, changePassword, logout, refreshUser, isAuthenticated } = useAuth();
  const { favorites, loadFavorites } = useFavorites();
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications' | 'data' | 'about'>('profile');
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState({
    realTime: true,
    deviations: true,
    favorites: true,
  });
  const [profileForm, setProfileForm] = useState({ name: '', email: '' });
  const [passwordForm, setPasswordForm] = useState({ current: '', new: '', confirm: '' });
  const [saving, setSaving] = useState(false);

  // Initialize form
  useState(() => {
    if (user) {
      setProfileForm({ name: user.name || '', email: user.email });
    }
  });

  const handleProfileSave = async () => {
    setSaving(true);
    try {
      await updateProfile(profileForm);
      await refreshUser();
      toast.success('Profilo aggiornato');
    } catch {
      toast.error('Errore durante il salvataggio');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async () => {
    if (passwordForm.new !== passwordForm.confirm) {
      toast.error('Le password non coincidono');
      return;
    }
    if (passwordForm.new.length < 8) {
      toast.error('La password deve essere di almeno 8 caratteri');
      return;
    }

    setSaving(true);
    try {
      await changePassword(passwordForm.current, passwordForm.new);
      setPasswordForm({ current: '', new: '', confirm: '' });
      toast.success('Password cambiata');
    } catch {
      toast.error('Password attuale errata');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Disconnesso');
    } catch {
      toast.error('Errore durante il logout');
    }
  };

  const exportData = async () => {
    try {
      const data = {
        user: { name: user?.name, email: user?.email },
        favorites: favorites.map(f => ({
          stopId: f.stopId,
          lineCode: f.lineCode,
          direction: f.direction,
          customName: f.customName,
          sortOrder: f.sortOrder,
        })),
        exportedAt: new Date().toISOString(),
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `atm-orario-backup-${format(new Date(), 'yyyy-MM-dd')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Dati esportati');
    } catch {
      toast.error('Errore durante l\'esportazione');
    }
  };

  const handleDeleteAccount = async () => {
    if (!confirm('Sei sicuro di voler eliminare il tuo account? Questa azione è irreversibile.')) return;
    if (!confirm('Tutti i tuoi dati verranno persi definitivamente. Confermi?')) return;

    // Note: Would need a delete account API endpoint
    toast.error('Funzione non ancora implementata');
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <User className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Accedi per gestire le impostazioni</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">Devi essere connesso per accedere alle impostazioni del profilo.</p>
          <a href="/login" className="btn-primary">Accedi</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-8">
      {/* Header */}
      <div className="sticky top-16 z-30 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-4">
        <div className="mx-auto max-w-3xl py-4">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Shield className="h-6 w-6" aria-hidden="true" />
            Impostazioni
          </h1>
        </div>
      </div>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-1 mb-6" role="tablist">
          {[
            { id: 'profile', label: 'Profilo', icon: User },
            { id: 'notifications', label: 'Notifiche', icon: Bell },
            { id: 'data', label: 'Dati', icon: Database },
            { id: 'about', label: 'Info', icon: Shield },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as typeof activeTab)}
              role="tab"
              aria-selected={activeTab === id}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === id
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="space-y-6" role="tabpanel" aria-labelledby="profile-tab">
            <section className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <User className="h-5 w-5" aria-hidden="true" />
                Informazioni profilo
              </h2>
              <div className="space-y-4">
                <div>
                  <label htmlFor="name" className="label">Nome</label>
                  <input
                    id="name"
                    type="text"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, name: e.target.value }))}
                    className="input"
                    placeholder="Il tuo nome"
                  />
                </div>
                <div>
                  <label htmlFor="email" className="label">Email</label>
                  <input
                    id="email"
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, email: e.target.value }))}
                    className="input"
                    disabled
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">L'email non può essere modificata</p>
                </div>
                <button onClick={handleProfileSave} disabled={saving} className="btn-primary w-full sm:w-auto">
                  {saving ? 'Salvataggio...' : 'Salva modifiche'}
                </button>
              </div>
            </section>

            <section className="card p-6 border-red-200 dark:border-red-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Lock className="h-5 w-5" aria-hidden="true" />
                Cambia password
              </h2>
              <div className="space-y-4">
                <div>
                  <label htmlFor="currentPassword" className="label">Password attuale</label>
                  <input
                    id="currentPassword"
                    type="password"
                    value={passwordForm.current}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, current: e.target.value }))}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="newPassword" className="label">Nuova password</label>
                  <input
                    id="newPassword"
                    type="password"
                    value={passwordForm.new}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, new: e.target.value }))}
                    className="input"
                    minLength={8}
                  />
                </div>
                <div>
                  <label htmlFor="confirmPassword" className="label">Conferma nuova password</label>
                  <input
                    id="confirmPassword"
                    type="password"
                    value={passwordForm.confirm}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, confirm: e.target.value }))}
                    className="input"
                  />
                </div>
                <button onClick={handlePasswordChange} disabled={saving} className="btn-secondary w-full sm:w-auto">
                  {saving ? 'Salvataggio...' : 'Cambia password'}
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Notifications Tab */}
        {activeTab === 'notifications' && (
          <div className="space-y-6" role="tabpanel" aria-labelledby="notifications-tab">
            <section className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Preferenze notifiche</h2>
              <div className="space-y-4">
                <NotificationToggle
                  label="Tempi di attesa real-time"
                  description="Ricevi aggiornamenti sui tempi di attesa per i preferiti"
                  checked={notifications.realTime}
                  onChange={(checked) => setNotifications(prev => ({ ...prev, realTime: checked }))}
                />
                <NotificationToggle
                  label="Avvisi e deviazioni"
                  description="Notifiche per deviazioni, fermate sospese e modifiche al servizio"
                  checked={notifications.deviations}
                  onChange={(checked) => setNotifications(prev => ({ ...prev, deviations: checked }))}
                />
                <NotificationToggle
                  label="Aggiornamenti preferiti"
                  description="Notifica quando ci sono cambiamenti ai tuoi preferiti"
                  checked={notifications.favorites}
                  onChange={(checked) => setNotifications(prev => ({ ...prev, favorites: checked }))}
                />
              </div>
            </section>

            <section className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Moon className="h-5 w-5" aria-hidden="true" />
                Tema
              </h2>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setDarkMode(false)}
                  className={`flex-1 p-4 rounded-lg border-2 transition-colors ${
                    !darkMode ? 'border-atm-blue-500 bg-atm-blue-50 dark:bg-atm-blue-900/20' : 'border-gray-200 dark:border-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Sun className="h-6 w-6 text-yellow-500" aria-hidden="true" />
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">Chiaro</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Tema chiaro</p>
                    </div>
                  </div>
                </button>
                <button
                  onClick={() => setDarkMode(true)}
                  className={`flex-1 p-4 rounded-lg border-2 transition-colors ${
                    darkMode ? 'border-atm-blue-500 bg-atm-blue-50 dark:bg-atm-blue-900/20' : 'border-gray-200 dark:border-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Moon className="h-6 w-6 text-blue-500" aria-hidden="true" />
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">Scuro</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Tema scuro</p>
                    </div>
                  </div>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Data Tab */}
        {activeTab === 'data' && (
          <div className="space-y-6" role="tabpanel" aria-labelledby="data-tab">
            <section className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Download className="h-5 w-5" aria-hidden="true" />
                Esporta dati
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Scarica una copia dei tuoi preferiti e impostazioni in formato JSON.
              </p>
              <button onClick={exportData} className="btn-outline flex items-center gap-2">
                <Download className="h-4 w-4" aria-hidden="true" />
                Esporta backup
              </button>
            </section>

            <section className="card p-6 border-red-200 dark:border-red-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-red-600" aria-hidden="true" />
                Elimina account
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Elimina definitivamente il tuo account e tutti i dati associati. Questa azione è irreversibile.
              </p>
              <button onClick={handleDeleteAccount} className="btn-danger">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Elimina account
              </button>
            </section>
          </div>
        )}

        {/* About Tab */}
        {activeTab === 'about' && (
          <div className="space-y-6" role="tabpanel" aria-labelledby="about-tab">
            <section className="card p-6 text-center">
              <div className="h-16 w-16 mx-auto mb-4 bg-atm-blue-100 dark:bg-atm-blue-900/30 rounded-2xl flex items-center justify-center">
                <svg className="h-10 w-10 text-atm-blue-600 dark:text-atm-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v20M17 5H7" />
                  <circle cx="12" cy="12" r="10" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">ATM Orario Milano</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-4">Versione 1.0.0</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                Applicazione non ufficiale per consultare gli orari di bus, tram e metro ATM di Milano con dati in tempo reale.
              </p>
            </section>

            <section className="card p-6">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Fonti dati</h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                <li className="flex items-center gap-2"><span className="w-5 h-5 text-atm-blue-600">•</span> Orari teorici: API ATM Proxy</li>
                <li className="flex items-center gap-2"><span className="w-5 h-5 text-atm-blue-600">•</span> Tempi reali: API ATM Proxy</li>
                <li className="flex items-center gap-2"><span className="w-5 h-5 text-atm-blue-600">•</span> Fermate e linee: Dataset GTFS Comune di Milano</li>
                <li className="flex items-center gap-2"><span className="w-5 h-5 text-atm-blue-600">•</span> Avvisi e deviazioni: API ATM Proxy</li>
              </ul>
            </section>

            <section className="card p-6">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Link utili</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <a href="https://www.atm.it" target="_blank" rel="noopener noreferrer" className="btn-outline justify-center">Sito ATM</a>
                <a href="https://dati.comune.milano.it" target="_blank" rel="noopener noreferrer" className="btn-outline justify-center">Open Data Milano</a>
              </div>
            </section>

            <section className="card p-6">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Disclaimer</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Questa applicazione non è affiliata, autorizzata o sponsorizzata da ATM S.p.A. o dal Comune di Milano.
                I dati sono forniti "così come sono" senza garanzie. Per informazioni ufficiali consultare i canali ATM.
              </p>
            </section>
          </div>
        )}

        {/* Logout button at bottom */}
        <div className="pt-6">
          <button onClick={handleLogout} className="btn-danger w-full sm:w-auto flex items-center justify-center gap-2">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Esci dall'account
          </button>
        </div>
      </main>
    </div>
  );
}

function NotificationToggle({ label, description, checked, onChange }: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between cursor-pointer">
      <div>
        <p className="font-medium text-gray-900 dark:text-white">{label}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p>
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 rounded-full transition-colors flex items-center p-0.5 ${
          checked ? 'bg-atm-blue-600' : 'bg-gray-300 dark:bg-gray-600'
        }`}
      >
        <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-full' : 'translate-x-0'}`} aria-hidden="true" />
      </button>
    </label>
  );
}