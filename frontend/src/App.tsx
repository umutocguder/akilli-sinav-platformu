// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { apiFetch } from './api/client';
import type { AuthUser, ExamSummary, UserRole } from './types';
import { HopemLogo } from './components/HopemLogo';
import { AdminPortal } from './components/AdminPortal';
import { StudentPortal } from './components/StudentPortal';
import { ParentPortal } from './components/ParentPortal';
import { PurchaseModal } from './components/PurchaseModal';
import { LoginScreen } from './components/LoginScreen';
import { generateOpticalSheetDataUrl } from './utils/omrScanner';

type AppView = 'home' | 'login';

const ROLE_LABELS: Record<UserRole, string> = {
  student: 'Öğrenci Portalı',
  parent: 'Veli Portalı',
  admin: 'Admin Paneli',
};

const FACULTY_TEAMS = [
  {
    branch: 'Matematik & Geometri Zümresi',
    experience: '22 Yıllık Yayın & Dershane Deneyimi',
    detail: 'İlkokuldan TYT-AYT düzeyine kadar MEB ve ÖSYM kazanımlarına tam uyumlu özgün sorular ve adım adım çözümler.',
  },
  {
    branch: 'Fen Bilimleri Zümresi',
    experience: '20 Yıllık Ölçme-Değerlendirme Kadrosu',
    detail: 'Fizik, Kimya ve Biyoloji alanlarında deney temelli, yorum gücü yüksek, zümre onaylı deneme soruları.',
  },
  {
    branch: 'Türkçe & Sosyal Zümresi',
    experience: '19 Yıllık Zümre Başkanları',
    detail: 'Paragraf, dil bilgisi ve sözel mantık sorularında hatasız ifade, net çeldiriciler ve gerekçeli çözüm anahtarı.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Sorular ve çözümler nasıl hazırlanıyor?',
    a: 'Platformdaki tüm denemeler, 20 yılı aşkın dershane ve yayın tecrübesine sahip branş zümrelerimiz tarafından sıfırdan hazırlanıp onaylanır. Her sorunun adım adım çözüm rehberi yayına alınmadan önce kontrol edilir.',
  },
  {
    q: 'Web üzerinden ödeme ile WhatsApp üzerinden ödeme arasında fark var mı?',
    a: 'Web üzerinden ödeme doğrudan online ödeme akışıyla sipariş kaydınızı oluşturur. WhatsApp üzerinden ödeme ise temsilcimizle hızlı iletişim kurarak havale/kart linkiyle paket tanımlaması yapmanızı sağlar.',
  },
  {
    q: 'Kâğıt optik form okuma kamera ile nasıl çalışıyor?',
    a: 'Öğrenciniz denemeyi yazdırılmış optik form üzerinde çözdüğünde, veli veya öğrenci portalından formun fotoğrafını yüklemeniz yeterlidir. Tarayıcı içindeki perspektif hizalama motorumuz şıkları otomatik okur ve karne oluşturur.',
  },
  {
    q: 'Türkiye genelinden hangi sınıf seviyeleri katılabiliyor?',
    a: 'İlkokul 3. sınıftan başlayarak ortaokul, 8. sınıf LGS ve lise TYT-AYT düzeyine kadar tüm sınıf seviyeleri için ayrı deneme paketleri yayınlanmaktadır.',
  },
];

export default function App() {
  const [view, setView] = useState<AppView>(() => (window.location.hash === '#giris' ? 'login' : 'home'));
  const [loginRole, setLoginRole] = useState<UserRole>('student');
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('smart_exam_token'));
  const [user, setUser] = useState<AuthUser | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const [publicExams, setPublicExams] = useState<ExamSummary[]>([]);
  const [gradeFilter, setGradeFilter] = useState<'all' | 'primary' | 'lgs' | 'tyt'>('all');
  const [selectedExamForPurchase, setSelectedExamForPurchase] = useState<ExamSummary | null>(null);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactSubject, setContactSubject] = useState('Deneme Sınavları Hakkında');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ exams: ExamSummary[] }>('/public/exams')
      .then((res) => setPublicExams(res.exams))
      .catch(() => {
        // Retry silently if offline
      });
  }, []);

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

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#giris') setView('login');
      else if (view === 'login' && !window.location.hash) setView('home');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [view]);

  function openLogin(role: UserRole = 'student') {
    setLoginRole(role);
    setView('login');
    window.location.hash = 'giris';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function backToHome() {
    setView('home');
    if (window.location.hash === '#giris') {
      history.replaceState(null, '', window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleLoginSuccess(nextToken: string, loggedUser: AuthUser) {
    localStorage.setItem('smart_exam_token', nextToken);
    setToken(nextToken);
    setUser(loggedUser);
    setView('home');
    if (window.location.hash === '#giris') {
      history.replaceState(null, '', window.location.pathname);
    }
  }

  function handleLogout() {
    localStorage.removeItem('smart_exam_token');
    setToken(null);
    setUser(null);
    setView('home');
  }

  function handleDownloadSampleOptical() {
    const dataUrl = generateOpticalSheetDataUrl('AkıllıSınav Türkiye Geneli Örnek Form', 10);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'akilli-sinav-ornek-optik-form.png';
    link.click();
  }

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setContactSending(true);
    setContactError(null);
    setContactSuccess(false);
    try {
      await apiFetch('/public/contact', {
        method: 'POST',
        body: JSON.stringify({
          fullName: contactName,
          email: contactEmail,
          phone: contactPhone,
          subject: contactSubject,
          message: contactMessage,
        }),
      });
      setContactSuccess(true);
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactMessage('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Mesaj gönderilemedi.');
    } finally {
      setContactSending(false);
    }
  }

  const filteredExams = publicExams.filter((exam) => {
    const g = (exam.grade_level || '').toLowerCase();
    if (gradeFilter === 'primary') return /3\.|4\.|5\.|6\.|7\./.test(g);
    if (gradeFilter === 'lgs') return g.includes('lgs') || g.includes('8.');
    if (gradeFilter === 'tyt') return g.includes('tyt') || g.includes('ayt') || /9\.|10\.|11\.|12\./.test(g);
    return true;
  });

  // Dedicated Separate Login Screen
  if (!user && view === 'login') {
    return <LoginScreen initialRole={loginRole} onSuccess={handleLoginSuccess} onBackHome={backToHome} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-black">
      {/* Minimal Editorial Header */}
      <header className="sticky top-0 z-40 border-b border-black/15 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8">
          <a
            href="#"
            onClick={(e) => {
              if (!user) {
                e.preventDefault();
                backToHome();
              }
            }}
            className="flex items-center gap-3"
          >
            <img src="/favicon.svg" alt="AkıllıSınav Logo" className="h-8 w-8" />
            <span className="font-display-compressed text-2xl tracking-tight text-black">AKILLISINAV</span>
          </a>

          {!user ? (
            <nav className="flex flex-wrap items-center gap-5 text-sm font-medium sm:gap-8">
              <a href="#denemeler" className="hover:text-[#fe7141]">
                Denemeler
              </a>
              <a href="#nasil-calisir" className="hidden hover:text-[#fe7141] md:inline">
                Nasıl Çalışır
              </a>
              <a href="#kadro" className="hidden hover:text-[#fe7141] sm:inline">
                Kadromuz
              </a>
              <a href="#iletisim" className="hidden hover:text-[#fe7141] md:inline">
                Bize Ulaşın
              </a>
              <button
                type="button"
                onClick={() => openLogin('student')}
                className="bg-black px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#fe7141] hover:text-black"
              >
                Portal Girişi
              </button>
            </nav>
          ) : (
            <div className="flex items-center gap-4">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-bold text-black">{user.fullName}</p>
                <p className="text-xs font-medium text-neutral-500">{ROLE_LABELS[user.role]}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 border border-black px-3.5 py-2 text-xs font-bold uppercase transition hover:bg-black hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Çıkış
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      {!user || !token ? (
        <main className="flex-1">
          {/* 1. Type-led Monumental Hero */}
          <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-8 sm:pt-24">
            <h1 className="font-display-compressed text-[clamp(3rem,8vw,7rem)] text-black">
              20 YILLIK DENEYİMLE
              <br />
              TÜRKİYE GENELİ DENEMELER
            </h1>

            <div className="mt-12 grid items-end gap-8 border-t border-black pt-8 lg:grid-cols-12">
              <p className="text-lg font-normal leading-relaxed text-neutral-800 lg:col-span-7 sm:text-xl">
                Profesyonel eğitim kadromuz tarafından hazırlanan{' '}
                <strong>öğretmen onaylı soru ve adım adım çözümler</strong>. Türkiye genelinden online veya kâğıt optik
                form ile katılın, netlerinizi ve konu analizlerinizi anında görün.
              </p>
              <div className="flex flex-wrap items-center gap-4 lg:col-span-5 lg:justify-end">
                <a
                  href="#denemeler"
                  className="inline-flex items-center gap-2 bg-[#fe7141] px-7 py-4 text-sm font-extrabold uppercase tracking-wide text-black transition hover:brightness-95"
                >
                  Denemeleri İncele
                  <ArrowRight className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={() => openLogin('student')}
                  className="border-b-2 border-black pb-1 text-sm font-bold uppercase tracking-wide text-black transition hover:border-[#fe7141] hover:text-[#fe7141]"
                >
                  Öğrenci / Veli Girişi
                </button>
              </div>
            </div>
          </section>

          {/* 2. Intro: Lead Line Over Four Open Editorial Columns (tasteskill blueprint) */}
          <section className="border-t border-black/15 bg-white py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-8">
              <p className="max-w-5xl text-[clamp(1.35rem,2.3vw,2.1rem)] font-normal leading-[1.25] text-black">
                Yirmi yıllık dershane ve yayıncılık tecrübemizi dijital ölçme-değerlendirme ile birleştiriyoruz. Her soru
                branş zümrelerimiz tarafından yazılır, çözülür ve onaylanır; hiçbir öğrenci belirsiz içerikle karşılaşmaz.
              </p>

              <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                <p className="text-[15px] leading-relaxed text-neutral-600">
                  <strong className="font-bold text-black">20 yıllık kadro.</strong> İlkokul 3. sınıftan LGS ve TYT-AYT
                  hazırlığına kadar her kademede yıllardır ders veren uzman zümre öğretmenleri tarafından hazırlanır.
                </p>
                <p className="text-[15px] leading-relaxed text-neutral-600">
                  <strong className="font-bold text-black">Öğretmen onaylı çözümler.</strong> Denemelerdeki her bir soru
                  için yalnızca doğru şık değil, öğrencinin eksiklerini kapatacak adım adım çözüm rehberi sunulur.
                </p>
                <p className="text-[15px] leading-relaxed text-neutral-600">
                  <strong className="font-bold text-black">Web ve WhatsApp siparişi.</strong> Beğendiğiniz Türkiye geneli
                  deneme paketini web üzerinden veya doğrudan WhatsApp hattımızdan hızlıca satın alabilirsiniz.
                </p>
                <p className="text-[15px] leading-relaxed text-neutral-600">
                  <strong className="font-bold text-black">Türkiye geneli katılım.</strong> Sınavınızı ister ekrandan
                  online çözün, ister kâğıt optik formun fotoğrafını çekerek anında puanlayın.
                </p>
              </div>
            </div>
          </section>

          {/* 3. Report Blocks — 4 Flat Colour Fields */}
          <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-8">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="flex min-h-[220px] flex-col justify-between bg-black p-7 text-[#f4f4f4]">
                <span className="text-xs font-bold uppercase tracking-widest text-neutral-400">Tecrübe</span>
                <div>
                  <p className="font-display-compressed text-5xl text-[#f0ff1c]">20+ YIL</p>
                  <p className="mt-2 text-sm text-neutral-300">Köklü dershane ve sınav hazırlık geleneği</p>
                </div>
              </div>
              <div className="flex min-h-[220px] flex-col justify-between bg-[#fe7141] p-7 text-black">
                <span className="text-xs font-bold uppercase tracking-widest text-black/70">Kalite Standardı</span>
                <div>
                  <p className="font-display-compressed text-5xl">100% ONAYLI</p>
                  <p className="mt-2 text-sm font-medium text-black/85">Öğretmen onaylı özgün soru ve çözümler</p>
                </div>
              </div>
              <div className="flex min-h-[220px] flex-col justify-between bg-[#d1ddd3] p-7 text-black">
                <span className="text-xs font-bold uppercase tracking-widest text-black/70">Erişim</span>
                <div>
                  <p className="font-display-compressed text-5xl">81 İL</p>
                  <p className="mt-2 text-sm font-medium text-black/85">Türkiye genelinden eş zamanlı deneme katılımı</p>
                </div>
              </div>
              <div className="flex min-h-[220px] flex-col justify-between bg-[#f0ff1c] p-7 text-black">
                <span className="text-xs font-bold uppercase tracking-widest text-black/70">Ölçme Hassasiyeti</span>
                <div>
                  <p className="font-display-compressed text-5xl">4Y : 1D</p>
                  <p className="mt-2 text-sm font-medium text-black/85">Gerçek sınav kurallarıyla net ve konu karnesi</p>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Nationwide Mock Exams Catalog & Purchase */}
          <section id="denemeler" className="border-t border-black/15 bg-[#f6f6f6] py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-8">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                  <h2 className="font-display-compressed text-[clamp(2.1rem,4.5vw,3.8rem)] text-black">
                    TÜRKİYE GENELİ DENEME PAKETLERİ
                  </h2>
                  <p className="mt-2 max-w-2xl text-base text-neutral-600">
                    Sınıf seviyenize uygun denemeyi seçin; Web üzerinden ya da WhatsApp aracılığıyla satın alıp hemen katılın.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 bg-white p-1.5 border border-black/15">
                  {(
                    [
                      { id: 'all', label: 'Tümü' },
                      { id: 'primary', label: 'İlkokul & Ortaokul' },
                      { id: 'lgs', label: 'LGS' },
                      { id: 'tyt', label: 'TYT / AYT' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setGradeFilter(f.id)}
                      className={`px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide transition ${
                        gradeFilter === f.id ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {filteredExams.map((exam) => (
                  <article key={exam.id} className="flex flex-col justify-between border border-black/20 bg-white p-7">
                    <div>
                      <div className="flex items-start justify-between gap-2 text-[11px] font-bold uppercase tracking-wider">
                        <span className="bg-[#f6f6f6] px-2.5 py-1 text-neutral-700">
                          {exam.grade_level || 'Türkiye Geneli'} • {exam.subject}
                        </span>
                        <span
                          className={`shrink-0 whitespace-nowrap px-2.5 py-1 font-extrabold ${
                            exam.price_try === 0 ? 'bg-[#d1ddd3] text-black' : 'bg-[#f0ff1c] text-black'
                          }`}
                        >
                          {exam.price_try > 0 ? `${exam.price_try} ₺` : 'Ücretsiz'}
                        </span>
                      </div>

                      <h3 className="mt-5 text-xl font-extrabold leading-snug text-black">{exam.title}</h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-neutral-600">
                        {exam.description ||
                          'Öğretmen onaylı özgün sorular, adım adım çözüm rehberi ve optik form okuma desteği.'}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-3 text-xs font-bold text-neutral-700">
                        <span>{exam.question_count} Soru</span>
                        <span>•</span>
                        <span>{exam.duration_minutes} Dakika</span>
                        <span>•</span>
                        <span>Adım Adım Çözüm</span>
                      </div>
                    </div>

                    <div className="mt-6 border-t border-black/10 pt-5">
                      {exam.price_try > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedExamForPurchase(exam)}
                          className="inline-flex w-full items-center justify-center gap-2 bg-[#fe7141] px-4 py-3.5 text-xs font-extrabold uppercase tracking-wide text-black transition hover:brightness-95"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          Satın Al (Web / WhatsApp)
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openLogin('student')}
                          className="inline-flex w-full items-center justify-center gap-2 bg-black px-4 py-3.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-neutral-800"
                        >
                          Ücretsiz Denemeye Gir
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* 5. How It Works — Staggered Diagonal Staircase (tasteskill blueprint) + Single Optical Download */}
          <section id="nasil-calisir" className="border-t border-black/15 bg-white py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-8">
              <div className="space-y-12">
                <div className="lg:w-7/12">
                  <h2 className="font-display-compressed text-[clamp(2rem,4.4vw,4rem)] text-black">
                    1. DENEMEYİ SEÇİN VE EDİNİN.
                  </h2>
                  <p className="mt-3 max-w-md text-base text-neutral-600">
                    Sınıfınıza uygun Türkiye geneli denemeyi Web veya WhatsApp üzerinden satın alın.
                  </p>
                </div>

                <div className="lg:ml-[16%] lg:w-7/12">
                  <p className="font-display-compressed text-[clamp(2rem,4.4vw,4rem)] text-black">
                    2. ONLİNE YA DA KÂĞITLA ÇÖZÜN.
                  </p>
                  <p className="mt-3 max-w-md text-base text-neutral-600">
                    Öğrenciniz ister portal üzerinden süreli online sınavı çözsün, ister çıktı alınan kâğıt optik formda işaretlesin.
                  </p>
                </div>

                <div className="lg:ml-[32%] lg:w-7/12">
                  <p className="font-display-compressed text-[clamp(2rem,4.4vw,4rem)] text-black">
                    3. KAMERAYLA OPTİĞİ OKUTUN.
                  </p>
                  <p className="mt-3 max-w-md text-base text-neutral-600">
                    Veli veya öğrenci girişinden formun fotoğrafını çekin; perspektif hizalama motoru şıkları otomatik okusun.
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadSampleOptical}
                    className="mt-4 inline-flex items-center gap-2 border border-black bg-[#f6f6f6] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide text-black transition hover:bg-black hover:text-white"
                  >
                    <Download className="h-4 w-4" />
                    Örnek Optik Formunu İndir (PNG)
                  </button>
                </div>

                <div className="lg:ml-[48%] lg:w-6/12">
                  <p className="font-display-compressed text-[clamp(2rem,4.4vw,4rem)] text-[#fe7141]">
                    4. NETLERİ VE ÇÖZÜMLERİ GÖRÜN.
                  </p>
                  <p className="mt-3 max-w-md text-base text-neutral-600">
                    Doğru-yanlış dağılımını, zayıf olduğunuz konuları ve öğretmen onaylı adım adım çözümleri anında inceleyin.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 6. Professional Cadre + Long Editorial Letter (tasteskill blueprint) */}
          <section id="kadro" className="border-t border-black/15 bg-[#d1ddd3] py-20 text-black">
            <div className="mx-auto grid max-w-7xl gap-14 px-4 sm:px-8 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-5">
                <h2 className="font-display-compressed text-[clamp(2rem,4vw,3.4rem)] text-black">
                  PROFESYONEL KADROMUZ
                </h2>
                <div className="space-y-4">
                  {FACULTY_TEAMS.map((team) => (
                    <div key={team.branch} className="border-t border-black/25 pt-4">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-black/70">{team.experience}</p>
                      <h3 className="mt-1 text-lg font-extrabold text-black">{team.branch}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-black/80">{team.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* One Long Letter (no quotation marks, 38ch reading column) */}
              <div className="flex flex-col justify-center bg-white p-8 sm:p-12 lg:col-span-7">
                <p className="max-w-[38ch] text-2xl font-bold leading-snug text-black sm:text-3xl">
                  Yirmi yıl önce tek bir sınıfta başlattığımız sınav disiplinini bugün Türkiye'nin her ilindeki öğrencinin
                  masasına taşıyoruz.
                </p>
                <p className="mt-6 max-w-[46ch] text-base leading-relaxed text-black">
                  Bir deneme sınavının değeri sadece kaç net yapıldığını söylemesi değildir; öğrenciye hangi konuyu neden
                  kaçırdığını, doğru çözüm yolunun nereden geçtiğini gösterebilmesidir. Bu yüzden havuzumuzdaki her soruyu
                  ve adım adım çözümünü branş öğretmenlerimizin onayından geçiriyoruz.
                </p>
                <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-black">
                  İster büyük şehirde ister Türkiye'nin en uzak ilçesinde olun; evinizden online çözebileceğiniz ya da
                  optik formunuzu kamerayla okutabileceğiniz şeffaf, güvenilir bir ölçme-değerlendirme sistemi kurduk.
                </p>
                <div className="mt-10 border-t border-black/15 pt-4 text-sm">
                  <p className="font-extrabold text-black">Ahmet Yılmaz</p>
                  <p className="text-neutral-600">Ölçme ve Değerlendirme Zümre Koordinatörü • 20. Yıl</p>
                </div>
              </div>
            </div>
          </section>

          {/* 7. FAQ — Open Two-Column Reading Text */}
          <section className="border-t border-black/15 bg-white py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-8">
              <h2 className="font-display-compressed text-[clamp(2rem,4vw,3.4rem)] text-black">
                SIKÇA SORULAN SORULAR
              </h2>
              <div className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-2">
                {FAQ_ITEMS.map((item) => (
                  <div key={item.q} className="border-t border-black/20 pt-5">
                    <h3 className="text-lg font-extrabold text-black">{item.q}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-neutral-700">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 8. Contact Us (Bize Ulaşın) */}
          <section id="iletisim" className="border-t border-black bg-[#f6f6f6] py-20">
            <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-8 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-5">
                <h2 className="font-display-compressed text-[clamp(2.1rem,4.2vw,3.6rem)] text-black">
                  BİZE ULAŞIN
                </h2>
                <p className="text-base leading-relaxed text-neutral-700">
                  Kurumsal dershane anlaşmaları, Türkiye geneli toplu deneme katılımları veya satın alma desteği için
                  ekibimize doğrudan yazabilirsiniz.
                </p>

                <div className="space-y-4 border-t border-black/15 pt-6 text-sm">
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-4 w-4 text-[#fe7141]" />
                    <div>
                      <p className="font-extrabold text-black">Telefon & WhatsApp Destek Hattı</p>
                      <p className="text-neutral-600">+90 500 000 00 00 (Pazartesi – Cumartesi 09:00 – 19:00)</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 text-[#fe7141]" />
                    <div>
                      <p className="font-extrabold text-black">E-posta</p>
                      <p className="text-neutral-600">destek@11hopem.com</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 text-[#fe7141]" />
                    <div>
                      <p className="font-extrabold text-black">Koordinasyon Merkezi</p>
                      <p className="text-neutral-600">Çankaya, Ankara • Türkiye Geneli Online Sınav Merkezi</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-2 border-black bg-white p-6 sm:p-8 lg:col-span-7">
                <h3 className="text-xl font-extrabold text-black">İletişim Formu</h3>
                <p className="mt-1 text-sm text-neutral-600">Sorunuzu bırakın, eğitim danışmanlarımız aynı gün dönüş yapsın.</p>

                {contactSuccess && (
                  <div className="mt-4 flex items-center gap-2 bg-[#d1ddd3] px-4 py-3 text-sm font-bold text-black">
                    <CheckCircle2 className="h-4 w-4" />
                    Mesajınız alındı. En kısa sürede sizinle iletişime geçeceğiz.
                  </div>
                )}
                {contactError && (
                  <div className="mt-4 border border-red-600 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
                    {contactError}
                  </div>
                )}

                <form onSubmit={handleContactSubmit} className="mt-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider">Ad Soyad</label>
                      <input
                        type="text"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Adınız ve soyadınız"
                        className="w-full border border-black/30 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider">E-posta</label>
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="ornek@mail.com"
                        className="w-full border border-black/30 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider">Telefon (Opsiyonel)</label>
                      <input
                        type="tel"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="05XX XXX XX XX"
                        className="w-full border border-black/30 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider">Konu</label>
                      <input
                        type="text"
                        value={contactSubject}
                        onChange={(e) => setContactSubject(e.target.value)}
                        className="w-full border border-black/30 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider">Mesajınız</label>
                    <textarea
                      rows={4}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Hangi sınıf düzeyi veya deneme paketi hakkında bilgi almak istiyorsunuz?"
                      className="w-full border border-black/30 p-3 text-sm focus:border-black focus:outline-none"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={contactSending}
                    className="inline-flex items-center gap-2 bg-[#fe7141] px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-black transition hover:brightness-95 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {contactSending ? 'Gönderiliyor...' : 'Mesajı Gönder'}
                  </button>
                </form>
              </div>
            </div>
          </section>
        </main>
      ) : (
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">
          {user.role === 'admin' && <AdminPortal token={token} />}
          {user.role === 'student' && <StudentPortal token={token} />}
          {user.role === 'parent' && <ParentPortal token={token} />}
        </main>
      )}

      {/* Editorial Footer */}
      <footer className="border-t border-black bg-black text-[#f4f4f4]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
          <div className="grid gap-8 border-b border-white/15 pb-10 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <p className="font-bold text-white">Kurumsal</p>
              <p className="mt-2 text-neutral-400">20 Yıllık Dershane ve Yayın Deneyimi</p>
              <p className="mt-1 text-neutral-400">Ankara • Türkiye Geneli</p>
            </div>
            <div>
              <p className="font-bold text-white">Bölümler</p>
              <ul className="mt-2 space-y-1 text-neutral-400">
                <li>
                  <a href="#denemeler" className="hover:text-white">
                    Deneme Paketleri
                  </a>
                </li>
                <li>
                  <a href="#nasil-calisir" className="hover:text-white">
                    Nasıl Çalışır
                  </a>
                </li>
                <li>
                  <a href="#kadro" className="hover:text-white">
                    Kadromuz
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-bold text-white">Portallar</p>
              <ul className="mt-2 space-y-1 text-neutral-400">
                <li>
                  <button type="button" onClick={() => openLogin('student')} className="hover:text-white">
                    Öğrenci Girişi
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => openLogin('parent')} className="hover:text-white">
                    Veli Girişi
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => openLogin('admin')} className="hover:text-white">
                    Admin Paneli
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-bold text-white">İletişim</p>
              <p className="mt-2 text-neutral-400">destek@11hopem.com</p>
              <p className="mt-1 text-neutral-400">+90 500 000 00 00</p>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 pt-8">
            <span className="font-display-compressed text-[clamp(2.4rem,7vw,5.5rem)] leading-none text-white">
              AKILLISINAV
            </span>
            <div className="flex flex-wrap items-center gap-4 pb-2 text-xs text-neutral-400">
              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="inline-flex items-center gap-1.5 font-bold hover:text-white"
              >
                <ShieldCheck className="h-4 w-4" />
                KVKK & Gizlilik
              </button>
              <span>•</span>
              <a
                href="https://11hopem.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 py-2 hover:text-white"
              >
                Created by <HopemLogo ground="dark" />
              </a>
            </div>
          </div>
        </div>
      </footer>

      {selectedExamForPurchase && (
        <PurchaseModal exam={selectedExamForPurchase} onClose={() => setSelectedExamForPurchase(null)} />
      )}

      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-w-lg border-2 border-black bg-white p-6 text-black">
            <h3 className="text-lg font-extrabold">KVKK ve Veri Güvenliği Aydınlatma Metni</h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-700">
              6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında; öğrenci, veli, sipariş ve iletişim bilgileri
              yalnızca ölçme-değerlendirme ve deneme sınavı hizmetlerinin yürütülmesi amacıyla güvenli sunucu
              veritabanında işlenmektedir. Kamera üzerinden okutulan optik form görüntüleri tarayıcı içinde analiz edilir.
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="bg-black px-5 py-2 text-xs font-bold uppercase text-white"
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
