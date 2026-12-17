// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useState } from 'react';
import { ArrowLeft, Lock, UserPlus } from 'lucide-react';
import { apiFetch } from '../api/client';
import type { AuthUser, UserRole } from '../types';

interface LoginScreenProps {
  initialRole?: UserRole;
  onSuccess: (token: string, user: AuthUser) => void;
  onBackHome: () => void;
}

const ROLE_META: Record<
  UserRole,
  { label: string; title: string; subtitle: string; demoEmail: string }
> = {
  student: {
    label: 'Öğrenci',
    title: 'Öğrenci Portalı Girişi',
    subtitle: 'Satın aldığınız veya ücretsiz Türkiye geneli denemeleri online çözün, sonuç ve adım adım çözümleri inceleyin.',
    demoEmail: 'ogrenci@dershane.com',
  },
  parent: {
    label: 'Veli',
    title: 'Veli Portalı Girişi',
    subtitle: 'Öğrencinizin optik formunu kamerayla okutun, net puanını ve konu eksiklerini anlık takip edin.',
    demoEmail: 'veli@dershane.com',
  },
  admin: {
    label: 'Admin',
    title: 'Yönetici (Admin) Girişi',
    subtitle: 'Sınav sınav deneme yükleyin, yayındaki denemeleri ve Web/WhatsApp siparişlerini yönetin.',
    demoEmail: 'admin@dershane.com',
  },
};

export function LoginScreen({ initialRole = 'student', onSuccess, onBackHome }: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState(ROLE_META[initialRole].demoEmail);
  const [password, setPassword] = useState('123456');
  const [fullName, setFullName] = useState('');
  const [linkedStudentEmail, setLinkedStudentEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleRoleSwitch(role: UserRole) {
    setSelectedRole(role);
    setError(null);
    if (mode === 'login') {
      setEmail(ROLE_META[role].demoEmail);
      setPassword('123456');
    } else if (role === 'admin') {
      setSelectedRole('student');
    }
  }

  async function performLogin(targetEmail: string, targetPassword: string, role: UserRole) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail, password: targetPassword, role }),
      });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'login') {
      await performLogin(email, password, selectedRole);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const registerRole = selectedRole === 'admin' ? 'student' : selectedRole;
      const res = await apiFetch<{ token: string; user: AuthUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          fullName,
          role: registerRole,
          linkedStudentEmail: registerRole === 'parent' ? linkedStudentEmail : undefined,
        }),
      });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt işlemi başarısız.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f6f6] text-black">
      <div className="border-b border-black/15 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-black transition hover:text-[#fe7141]"
          >
            <ArrowLeft className="h-4 w-4" />
            Ana Sayfaya Dön
          </button>
          <div className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="AkıllıSınav" className="h-7 w-7" />
            <span className="font-display-compressed text-xl tracking-tight">AKILLISINAV PORTAL</span>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-8 lg:grid-cols-12 lg:py-20">
        {/* Left Editorial Column */}
        <div className="flex flex-col justify-between bg-black p-8 text-[#f4f4f4] lg:col-span-5 sm:p-10">
          <div>
            <p className="inline-block bg-[#fe7141] px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-black">
              20 Yıllık Eğitim Güvencesi
            </p>
            <h1 className="font-display-compressed mt-6 text-[clamp(2.2rem,4vw,3.5rem)] text-white">
              TEK MERKEZDEN
              <br />
              SINAV VE OPTİK
              <br />
              YÖNETİMİ
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-neutral-300">
              {ROLE_META[selectedRole].subtitle}
            </p>
          </div>

          <div className="mt-10 border-t border-white/15 pt-6 text-xs text-neutral-400">
            <p className="font-bold uppercase tracking-wider text-white">Rol İzolasyonu & KVKK</p>
            <p className="mt-1 leading-relaxed">
              Öğrenci, veli ve yönetici hesapları ayrı yetkilendirme katmanında çalışır. Her rol yalnızca kendi ekranına erişir.
            </p>
          </div>
        </div>

        {/* Right Dedicated Auth Card */}
        <div className="border-2 border-black bg-white p-6 sm:p-10 lg:col-span-7">
          <div className="mb-6 flex items-center justify-between border-b border-black/15 pb-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setEmail(ROLE_META[selectedRole].demoEmail);
                  setPassword('123456');
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider ${
                  mode === 'login' ? 'bg-black text-white' : 'bg-[#f6f6f6] text-neutral-600'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                Giriş Yap
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  if (selectedRole === 'admin') setSelectedRole('student');
                  setEmail('');
                  setPassword('');
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider ${
                  mode === 'register' ? 'bg-black text-white' : 'bg-[#f6f6f6] text-neutral-600'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Yeni Kayıt
              </button>
            </div>
          </div>

          {/* Role Switcher */}
          <div className="mb-6 grid grid-cols-3 gap-1.5 bg-[#f6f6f6] p-1.5">
            {(mode === 'register' ? (['student', 'parent'] as UserRole[]) : (['student', 'parent', 'admin'] as UserRole[])).map(
              (role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleRoleSwitch(role)}
                  className={`py-2.5 text-xs font-extrabold uppercase tracking-wide transition ${
                    selectedRole === role ? 'bg-[#fe7141] text-black' : 'text-neutral-600 hover:text-black'
                  }`}
                >
                  {ROLE_META[role].label}
                </button>
              )
            )}
          </div>

          <div className="mb-5">
            <h2 className="text-2xl font-extrabold text-black">
              {mode === 'login' ? ROLE_META[selectedRole].title : `Yeni ${ROLE_META[selectedRole].label} Kaydı`}
            </h2>
          </div>

          {error && (
            <div className="mb-4 border border-red-600 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Ad Soyad
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Örn: Zeynep Kaya"
                  className="w-full border border-black/30 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  required
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-700">
                E-posta Adresi
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-black/30 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                required
              />
            </div>

            {mode === 'register' && selectedRole === 'parent' && (
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Bağlanacak Öğrenci E-postası (Opsiyonel)
                </label>
                <input
                  type="email"
                  value={linkedStudentEmail}
                  onChange={(e) => setLinkedStudentEmail(e.target.value)}
                  placeholder="ogrenci@dershane.com"
                  className="w-full border border-black/30 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-700">
                Şifre
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                className="w-full border border-black/30 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-black py-3.5 text-sm font-extrabold uppercase tracking-wide text-white transition hover:bg-[#fe7141] hover:text-black disabled:opacity-50"
            >
              {loading
                ? 'İşleniyor...'
                : mode === 'login'
                  ? `${ROLE_META[selectedRole].label} Girişi Yap`
                  : 'Hesabı Oluştur ve Giriş Yap'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-8 border-t border-black/15 pt-5">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-neutral-500">
                Hızlı Demo Girişi (Şifre: 123456)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['student', 'parent', 'admin'] as UserRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      handleRoleSwitch(role);
                      performLogin(ROLE_META[role].demoEmail, '123456', role);
                    }}
                    className="border border-black/25 bg-[#f6f6f6] px-2 py-2.5 text-xs font-bold text-black transition hover:bg-black hover:text-white"
                  >
                    Demo {ROLE_META[role].label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
