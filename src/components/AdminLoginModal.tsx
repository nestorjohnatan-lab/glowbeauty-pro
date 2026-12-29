import React, { useState } from 'react';
import { Lock, Mail, Key, AlertCircle, ArrowLeft, Loader2, Sparkles } from 'lucide-react';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (token: string, email: string) => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Credenciales inválidas');
      }

      onLoginSuccess(data.token, data.user?.email || email);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="modal-enter bg-[#FAF6EE] border border-[#D9CBB4] rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="bg-[#11100E] border-b border-[#C9A24D]/30 p-5 text-[#FAF6EE] relative">
          <div className="w-10 h-10 rounded-2xl bg-[#C9A24D]/15 border border-[#C9A24D]/40 flex items-center justify-center mb-3">
            <Lock className="w-5 h-5 text-[#E6C280]" />
          </div>
          <h2 className="text-lg font-bold font-serif leading-tight text-white">
            Acceso Profesional
          </h2>
          <p className="text-xs text-[#A89E94] mt-0.5">
            Ingresa a tu panel de gestión, agenda y clientes.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Email del profesional
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@glowbeauty.pro"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-200 focus:border-[#9A7222]/40 focus:ring-2 focus:ring-amber-400/20 text-xs text-zinc-900 outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <Key className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-200 focus:border-[#9A7222]/40 focus:ring-2 focus:ring-amber-400/20 text-xs text-zinc-900 outline-none transition-all"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile px-4 py-2.5 rounded-xl border border-[#D9CBB4] text-[#5A524C] text-xs font-semibold hover:bg-[#F2E9DA]"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={loading}
              className="btn-tactile flex-1 py-2.5 rounded-xl bg-[#11100E] hover:bg-[#292622] text-[#E6C280] border border-[#C9A24D]/45 font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verificando...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Entrar al Panel</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

