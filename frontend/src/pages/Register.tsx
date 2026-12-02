import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; confirm?: string }>({});

  const validate = () => {
    const newErrors: { name?: string; email?: string; password?: string; confirm?: string } = {};
    if (!form.name.trim()) newErrors.name = 'Nome richiesto';
    else if (form.name.trim().length < 2) newErrors.name = 'Nome troppo breve';
    if (!form.email) newErrors.email = 'Email richiesta';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Email non valida';
    if (!form.password) newErrors.password = 'Password richiesta';
    else if (form.password.length < 8) newErrors.password = 'Minimo 8 caratteri';
    if (form.password !== form.confirm) newErrors.confirm = 'Le password non coincidono';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    try {
      await register(form.email, form.password, form.name.trim());
      toast.success('Registrazione completata');
      navigate('/');
    } catch (err: any) {
      if (err.response?.status === 409) {
        setErrors({ email: 'Email già registrata' });
      } else {
        toast.error('Errore durante la registrazione');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const passwordStrength = getPasswordStrength(form.password);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6">
            <svg className="h-10 w-10 text-atm-blue-600 dark:text-atm-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2v20M17 5H7" />
              <circle cx="12" cy="12" r="10" />
            </svg>
            <span className="text-2xl font-bold text-gray-900 dark:text-white">ATM Orario</span>
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Crea il tuo account</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Sincronizza i preferiti su tutti i tuoi dispositivi</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="card p-6 space-y-4" noValidate>
          <div>
            <label htmlFor="name" className="label">Nome</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" aria-hidden="true" />
              <input
                id="name"
                type="text"
                value={form.name}
                onChange={(e) => { setForm(prev => ({ ...prev, name: e.target.value })); if (errors.name) setErrors(prev => ({ ...prev, name: undefined })); }}
                className={`input pl-10 ${errors.name ? 'input-error' : ''}`}
                placeholder="Mario Rossi"
                autoComplete="name"
                disabled={isLoading}
                aria-invalid={errors.name ? 'true' : 'false'}
                aria-describedby={errors.name ? 'name-error' : undefined}
              />
            </div>
            {errors.name && (
              <p id="name-error" className="mt-1 text-sm text-red-600 dark:text-red-400 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="email" className="label">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" aria-hidden="true" />
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => { setForm(prev => ({ ...prev, email: e.target.value })); if (errors.email) setErrors(prev => ({ ...prev, email: undefined })); }}
                className={`input pl-10 ${errors.email ? 'input-error' : ''}`}
                placeholder="mario.rossi@email.it"
                autoComplete="email"
                disabled={isLoading}
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
            </div>
            {errors.email && (
              <p id="email-error" className="mt-1 text-sm text-red-600 dark:text-red-400 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="label">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" aria-hidden="true" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => { setForm(prev => ({ ...prev, password: e.target.value })); if (errors.password) setErrors(prev => ({ ...prev, password: undefined })); }}
                className={`input pl-10 pr-10 ${errors.password ? 'input-error' : ''}`}
                placeholder="••••••••"
                autoComplete="new-password"
                disabled={isLoading}
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? 'password-error' : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                aria-label={showPassword ? 'Nascondi password' : 'Mostra password'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {errors.password && (
              <p id="password-error" className="mt-1 text-sm text-red-600 dark:text-red-400 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {errors.password}
              </p>
            )}

            {/* Password strength */}
            {form.password && (
              <div className="mt-2">
                <div className="flex gap-1 h-1.5" role="progressbar" aria-valuenow={passwordStrength.score} aria-valuemin={0} aria-valuemax={4} aria-label="Forza password">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded transition-colors ${
                        i < passwordStrength.score
                          ? passwordStrength.color
                          : 'bg-gray-200 dark:bg-gray-700'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{passwordStrength.label}</p>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="confirm" className="label">Conferma password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" aria-hidden="true" />
              <input
                id="confirm"
                type={showPassword ? 'text' : 'password'}
                value={form.confirm}
                onChange={(e) => { setForm(prev => ({ ...prev, confirm: e.target.value })); if (errors.confirm) setErrors(prev => ({ ...prev, confirm: undefined })); }}
                className={`input pl-10 ${errors.confirm ? 'input-error' : ''}`}
                placeholder="••••••••"
                autoComplete="new-password"
                disabled={isLoading}
                aria-invalid={errors.confirm ? 'true' : 'false'}
                aria-describedby={errors.confirm ? 'confirm-error' : undefined}
              />
            </div>
            {errors.confirm && (
              <p id="confirm-error" className="mt-1 text-sm text-red-600 dark:text-red-400 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {errors.confirm}
              </p>
            )}
          </div>

          {/* Requirements */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
            <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">La password deve contenere:</p>
            <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
              <li className="flex items-center gap-2">
                {form.password.length >= 8 ? <CheckCircle className="h-4 w-4 text-green-500" /> : <span className="h-4 w-4 text-gray-300">•</span>}
                Almeno 8 caratteri
              </li>
              <li className="flex items-center gap-2">
                {/[A-Z]/.test(form.password) ? <CheckCircle className="h-4 w-4 text-green-500" /> : <span className="h-4 w-4 text-gray-300">•</span>}
                Una maiuscola
              </li>
              <li className="flex items-center gap-2">
                {/[a-z]/.test(form.password) ? <CheckCircle className="h-4 w-4 text-green-500" /> : <span className="h-4 w-4 text-gray-300">•</span>}
                Una minuscola
              </li>
              <li className="flex items-center gap-2">
                {/[0-9]/.test(form.password) ? <CheckCircle className="h-4 w-4 text-green-500" /> : <span className="h-4 w-4 text-gray-300">•</span>}
                Un numero
              </li>
            </ul>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full py-3"
          >
            {isLoading ? 'Registrazione in corso...' : 'Crea account'}
          </button>
        </form>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200 dark:border-gray-700" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white dark:bg-gray-900 text-gray-500">Hai già un account?</span>
          </div>
        </div>

        {/* Login link */}
        <p className="text-center text-gray-600 dark:text-gray-400">
          <Link to="/login" className="font-medium text-atm-blue-600 dark:text-atm-blue-400 hover:underline">Accedi</Link>
        </p>
      </div>
    </div>
  );
}

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const levels = [
    { score: 0, label: 'Molto debole', color: 'bg-red-500' },
    { score: 1, label: 'Debole', color: 'bg-red-500' },
    { score: 2, label: 'Media', color: 'bg-yellow-500' },
    { score: 3, label: 'Buona', color: 'bg-blue-500' },
    { score: 4, label: 'Fortissima', color: 'bg-green-500' },
    { score: 5, label: 'Eccellente', color: 'bg-green-600' },
  ];

  return levels[Math.min(score, 5)];
}