// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, LogOut, ShieldCheck, Users } from 'lucide-react';
import { apiFetch } from './api/client';
import type { AuthUser, UserRole } from './types';
import { TeacherPortal } from './components/TeacherPortal';
import { StudentPortal } from './components/StudentPortal';
import { ParentPortal } from './components/ParentPortal';

const ROLE_META: Record<
  UserRole,
  { label: string; title: string; subtitle: string; demoEmail: string; colorClass: string }
> = {
  teacher: {
    label: 'Öğretmen Portalı',
    title: 'Öğretmen Girişi',
    subtitle: 'PDF yükleyin, yapay zeka sorularını onaylayın, sınav oluşturun.',
    demoEmail: 'ogretmen@dershane.com',
    colorClass: 'bg-blue-600 text-white',
  },
  student: {
    label: 'Öğrenci Portalı',
    title: 'Öğrenci Girişi',
    subtitle: 'Online deneme çözün, optik yükleyin, adım adım çözümleri inceleyin.',
    demoEmail: 'ogrenci@dershane.com',
    colorClass: 'bg-emerald-600 text-white',
  },
  parent: {
    label: 'Veli Portalı',
    title: 'Veli Girişi',
    subtitle: 'Kamera ile optik okutun, çocuğunuzun puanını ve eksik konularını görün.',
    demoEmail: 'veli@dershane.com',
    colorClass: 'bg-indigo-600 text-white',
  },
};

export default function App() {
  const [selectedRole, setSelectedRole] = useState<UserRole>('teacher');
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('smart_exam_token'));
  const [user, setUser] = useState<AuthUser | null>(null);
  const [email, setEmail] = useState(ROLE_META.teacher.demoEmail);
  const [password, setPassword] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiFetch<AuthUser>('/auth/me', {}, token)
      .then((profile) => setUser(profile))
      .catch(() => {
        localStorage.removeItem('smart_exam_token');
        setToken(null);
        setUser(null);
      });
  }, [token]);

  function handleRoleSwitch(role: UserRole) {
    setSelectedRole(role);
    setEmail(ROLE_META[role].demoEmail);
    setPassword('123456');
    setError(null);
  }

  async function performLogin(targetEmail: string, targetPassword: string, role: UserRole) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail, password: targetPassword, role }),
      });
      localStorage.setItem('smart_exam_token', res.token);
      setToken(res.token);
      setUser(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı.');
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    performLogin(email, password, selectedRole);
  }

  function handleLogout() {
    localStorage.removeItem('smart_exam_token');
    setToken(null);
    setUser(null);
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="AkıllıSınav Logo" className="h-9 w-9 rounded-xl shadow-sm" />
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">AkıllıSınav</span>
              <p className="text-[11px] font-medium text-slate-500">
                AI Soru Havuzu • Öğretmen Onayı • Optik Analiz
              </p>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-bold text-slate-900">{user.fullName}</p>
                <p className="text-xs font-semibold text-blue-600">{ROLE_META[user.role].label}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                Çıkış
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {!user || !token ? (
          <div className="grid items-center gap-10 lg:grid-cols-2">
            {/* Hero Left */}
            <div className="space-y-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">
                Yeni Nesil Dershane & Sınav Ekosistemi
              </span>
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl">
                PDF'ten Yapay Zeka ile Soru Üretin, Öğretmen Onayıyla Yayınlayın, Kamerayla Optik Okutun.
              </h1>
              <p className="text-sm leading-relaxed text-slate-600">
                Öğretmenler örnek PDF'lerden otomatik soru ve adım adım çözüm üretir; yalnızca onaylanan sorular havuza düşer. Öğrenciler sınavları online çözerken veliler kamera üzerinden optik okutup eksik konuları ve soru çözümlerini tek tek inceler.
              </p>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <BookOpen className="mb-2 h-5 w-5 text-blue-600" />
                  <h3 className="text-xs font-bold text-slate-900">Öğretmen Onaylı Havuz</h3>
                  <p className="mt-1 text-[11px] text-slate-500">Onaylanmayan hiçbir AI sorusu öğrenciye açılmaz.</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <GraduationCap className="mb-2 h-5 w-5 text-emerald-600" />
                  <h3 className="text-xs font-bold text-slate-900">Adım Adım Çözüm</h3>
                  <p className="mt-1 text-[11px] text-slate-500">Her yanlış veya boş soruda detaylı çözüm rehberi.</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <Users className="mb-2 h-5 w-5 text-indigo-600" />
                  <h3 className="text-xs font-bold text-slate-900">Veli Optik Okuyucu</h3>
                  <p className="mt-1 text-[11px] text-slate-500">Kamera ile okut, puan ve eksik konu haritasını gör.</p>
                </div>
              </div>
            </div>

            {/* Login Card Right */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
              <div className="mb-6 grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1.5">
                {(['teacher', 'student', 'parent'] as UserRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleRoleSwitch(role)}
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      selectedRole === role ? `${ROLE_META[role].colorClass} shadow-sm` : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {role === 'teacher' ? 'Öğretmen' : role === 'student' ? 'Öğrenci' : 'Veli'}
                  </button>
                ))}
              </div>

              <div className="mb-5">
                <h2 className="text-xl font-bold text-slate-900">{ROLE_META[selectedRole].title}</h2>
                <p className="mt-1 text-xs text-slate-500">{ROLE_META[selectedRole].subtitle}</p>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">E-posta Adresi</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Şifre</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full rounded-xl py-3 text-sm font-bold shadow-sm transition disabled:opacity-50 ${ROLE_META[selectedRole].colorClass}`}
                >
                  {loading ? 'Giriş Yapılıyor...' : `${ROLE_META[selectedRole].title} Yap`}
                </button>
              </form>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Hızlı Demo Girişi (Şifre: 123456)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['teacher', 'student', 'parent'] as UserRole[]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        handleRoleSwitch(role);
                        performLogin(ROLE_META[role].demoEmail, '123456', role);
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {role === 'teacher' ? 'Demo Öğretmen' : role === 'student' ? 'Demo Öğrenci' : 'Demo Veli'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {user.role === 'teacher' && <TeacherPortal token={token} />}
            {user.role === 'student' && <StudentPortal token={token} />}
            {user.role === 'parent' && <ParentPortal token={token} />}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <div className="flex items-center gap-3">
            <span>© 2026 AkıllıSınav</span>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              KVKK & Gizlilik Politikası
            </button>
          </div>
          <div>
            Created by{' '}
            <a
              href="https://11hopem.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-slate-800 underline decoration-blue-500/50 underline-offset-2 hover:text-blue-600"
            >
              11Hopem
            </a>
          </div>
        </div>
      </footer>

      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">KVKK ve Veri Güvenliği Aydınlatma Metni</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında; öğrenci, veli ve öğretmen hesap bilgileri ile sınav/optik form sonuçları yalnızca eğitim ölçme-değerlendirme süreçlerinin yürütülmesi amacıyla yerel ve güvenli sunucu veritabanında işlenmektedir. Kamera üzerinden okutulan optik form görüntüleri tarayıcı içinde analiz edilir ve izinsiz üçüncü taraflarla paylaşılmaz.
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
