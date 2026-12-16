import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookHeart, BookOpen, HeartHandshake } from 'lucide-react';
import {
  ArchLineIllustration,
  EditorialImageFrame,
  GeometricTessellationPattern,
  GoldOrnamentalRule,
} from '../components/ArchMotifs';
import { useApp } from '../context/AppContext';

export const HomePage: React.FC = () => {
  const { preferences } = useApp();
  const heroRef = useRef<HTMLElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const [parallaxY, setParallaxY] = useState(0);

  useEffect(() => {
    const heroEl = heroRef.current;
    const glowEl = glowRef.current;
    if (!heroEl || !glowEl) return;

    const prefersReduced =
      preferences.reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (prefersReduced || !hasFinePointer) {
      glowEl.style.opacity = '0';
      return;
    }

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let active = false;

    const render = () => {
      currentX += (targetX - currentX) * 0.16;
      currentY += (targetY - currentY) * 0.16;
      glowEl.style.transform = `translate3d(${currentX - 180}px, ${currentY - 180}px, 0)`;
      if (active) {
        rafId = requestAnimationFrame(render);
      }
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = heroEl.getBoundingClientRect();
      targetX = e.clientX - rect.left;
      targetY = e.clientY - rect.top;
      if (!active) {
        active = true;
        glowEl.style.opacity = '1';
        rafId = requestAnimationFrame(render);
      }
    };

    const handleLeave = () => {
      active = false;
      glowEl.style.opacity = '0';
      if (rafId) cancelAnimationFrame(rafId);
    };

    heroEl.addEventListener('pointermove', handleMove);
    heroEl.addEventListener('pointerleave', handleLeave);
    return () => {
      heroEl.removeEventListener('pointermove', handleMove);
      heroEl.removeEventListener('pointerleave', handleLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [preferences.reducedMotion]);

  useEffect(() => {
    const prefersReduced =
      preferences.reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setParallaxY(0);
      return;
    }
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setParallaxY(Math.min(24, window.scrollY * 0.035));
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [preferences.reducedMotion]);

  return (
    <div className="bg-white text-[#202938]">
      {/* HERO */}
      <section
        ref={heroRef}
        className="relative overflow-hidden border-b border-[#E5E7EB] bg-white"
      >
        <div className="pointer-events-none absolute inset-0 opacity-60">
          <GeometricTessellationPattern id="hero-girih" opacity={0.07} />
        </div>

        <div
          ref={glowRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-[360px] w-[360px] rounded-full opacity-0 transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(circle, rgba(200,169,91,0.14) 0%, rgba(200,169,91,0.04) 45%, transparent 72%)',
          }}
        />

        <div className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="min-w-0 space-y-5 lg:col-span-6">
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#94701E]">
                  RAC Ally · Student Welfare &amp; Commons
                </p>
                <p className="text-sm font-medium text-[#697586]">
                  Your campus. Your community. Your ally.
                </p>
              </div>

              <h1 className="font-serif text-[clamp(1.9rem,5vw,2.9rem)] font-semibold leading-[1.12] tracking-tight text-[#102340] [text-wrap:balance]">
                Here for every student.
              </h1>

              <p className="max-w-lg text-sm leading-relaxed text-[#697586] sm:text-base">
                Open academic archives, free textbook sharing, lost property recovery, and dignified student support gathered in one clear campus home.
              </p>

              <GoldOrnamentalRule className="max-w-sm" />

              <div className="flex flex-col items-stretch gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  to="/vault"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B1930] sm:w-auto"
                >
                  <span>Academic Resources</span>
                  <ArrowRight className="h-4 w-4 text-[#C8A95B]" />
                </Link>
                <Link
                  to="/commons?tab=book-bank&donate=1"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-5 py-2 text-sm font-medium text-[#102340] transition-colors hover:border-[#C8A95B] sm:w-auto"
                >
                  <span>Contribute a Book</span>
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-6">
              <div
                className="mx-auto max-w-md transition-transform duration-300 ease-out"
                style={{ transform: `translate3d(0, ${parallaxY * -0.4}px, 0)` }}
              >
                <div className="overflow-hidden rounded-t-[150px] rounded-b-sm border border-[#E5E7EB] sm:rounded-t-[200px]">
                  <img
                    src="/src/assets/images/hero_arch_courtyard_1797428873704.jpg"
                    alt="Sunlit limestone and navy pointed arch colonnade in a quiet campus courtyard"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
                <p className="mt-2.5 text-center text-xs italic text-[#697586]">
                  Architecture of open inquiry — designed for dignity, clarity, and shared learning.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EDUCATION */}
      <section className="border-b border-[#E5E7EB] bg-[#F7F8FA] py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="order-2 min-w-0 lg:order-1 lg:col-span-6">
              <EditorialImageFrame
                src="/src/assets/images/education_archival_books_1797428873607.jpg"
                alt="Open hardcover textbooks and brass compass resting on limestone beside an arched window"
                caption="Faculty-verified notes, reference manuals, and past examination papers."
                aspectClass="aspect-[4/3]"
              />
            </div>

            <div className="order-1 min-w-0 space-y-4 lg:order-2 lg:col-span-6">
              <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#94701E]">
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>01 · Educational Accessibility</span>
              </div>
              <h2 className="font-serif text-[clamp(1.45rem,3.6vw,2rem)] font-semibold leading-snug text-[#102340] [text-wrap:balance]">
                Knowledge grows when it is shared.
              </h2>
              <p className="max-w-prose text-sm leading-relaxed text-[#697586] sm:text-base">
                Every student deserves dependable study materials regardless of background. Verified faculty and peers preserve past question papers, laboratory guides, and concise revision notes in one structured library.
              </p>
              <div className="flex items-center gap-5 border-t border-[#E5E7EB] pt-4">
                <ArchLineIllustration className="hidden h-16 w-20 shrink-0 sm:block" />
                <div className="space-y-2">
                  <p className="text-xs leading-relaxed text-[#202938]">
                    Organized by department, academic year, semester, and subject.
                  </p>
                  <Link
                    to="/vault"
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#102340] underline decoration-[#C8A95B] decoration-2 underline-offset-4 hover:text-[#94701E]"
                  >
                    <span>Browse Academic Resources</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMMUNITY */}
      <section className="border-b border-[#E5E7EB] bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="min-w-0 space-y-4 lg:col-span-6">
              <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#94701E]">
                <HeartHandshake className="h-4 w-4 shrink-0" />
                <span>02 · Campus Commons</span>
              </div>
              <h2 className="font-serif text-[clamp(1.45rem,3.6vw,2rem)] font-semibold leading-snug text-[#102340] [text-wrap:balance]">
                Together, we make campus better.
              </h2>
              <p className="max-w-prose text-sm leading-relaxed text-[#697586] sm:text-base">
                Returning a misplaced notebook found in a lecture hall, passing down a scientific calculator, or lending a textbook to someone starting their first semester.
              </p>
              <GoldOrnamentalRule className="max-w-xs" />
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-sm">
                <Link
                  to="/commons?tab=book-bank"
                  className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[#102340] underline decoration-[#C8A95B] decoration-2 underline-offset-4 hover:text-[#94701E]"
                >
                  <span>Visit the Free Book Bank</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/commons?tab=lost-found"
                  className="inline-flex min-h-[40px] items-center gap-1.5 font-medium text-[#697586] hover:text-[#102340]"
                >
                  <span>Check Lost &amp; Found</span>
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-6">
              <EditorialImageFrame
                src="/src/assets/images/community_study_hall_1797428876581.jpg"
                alt="Sunlit campus study hall table with linen notebooks and geometric lattice shadows"
                caption="Mutual assistance coordinated quietly through the college office."
                aspectClass="aspect-[4/3]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* STUDENT WELFARE */}
      <section className="border-b border-[#E5E7EB] bg-[#F7F8FA] py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="space-y-3 text-left sm:text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#94701E]">
              03 · Student Welfare &amp; Care
            </p>
            <h2 className="font-serif text-[clamp(1.45rem,3.6vw,2rem)] font-semibold text-[#102340] sm:mx-auto sm:max-w-xl [text-wrap:balance]">
              Every student deserves to be heard.
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#697586] sm:mx-auto sm:text-base">
              Raise facility concerns, look up verified campus offices, or reach designated welfare officers through a calm, private doorway to support.
            </p>
          </div>

          <GoldOrnamentalRule className="my-7 max-w-md sm:mx-auto" />

          <div className="grid gap-6 sm:grid-cols-3">
            <div className="space-y-1 border-t border-[#E5E7EB] pt-3.5">
              <h3 className="font-serif text-base font-semibold text-[#102340]">Student Concerns</h3>
              <p className="text-xs leading-relaxed text-[#697586]">
                Submit facility or academic concerns anonymously or confidentially with private code tracking.
              </p>
            </div>
            <div className="space-y-1 border-t border-[#E5E7EB] pt-3.5">
              <h3 className="font-serif text-base font-semibold text-[#102340]">Welfare Support</h3>
              <p className="text-xs leading-relaxed text-[#697586]">
                Sensitive safety matters stay strictly private with designated college welfare officers.
              </p>
            </div>
            <div className="space-y-1 border-t border-[#E5E7EB] pt-3.5">
              <h3 className="font-serif text-base font-semibold text-[#102340]">Important Contacts</h3>
              <p className="text-xs leading-relaxed text-[#697586]">
                Direct access to college offices, counselling support, and statutory helplines.
              </p>
            </div>
          </div>

          <div className="mt-8 sm:text-center">
            <Link
              to="/support"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B1930] sm:w-auto"
            >
              <span>Go to Student Support</span>
              <ArrowRight className="h-4 w-4 text-[#C8A95B]" />
            </Link>
          </div>
        </div>
      </section>

      {/* BOOK CONTRIBUTION */}
      <section className="relative overflow-hidden bg-[#102340] py-12 text-white sm:py-16">
        <div className="pointer-events-none absolute inset-0 opacity-20">
          <GeometricTessellationPattern id="closing-girih" strokeColor="#C8A95B" opacity={0.18} />
        </div>

        <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="min-w-0 space-y-5 lg:col-span-7">
              <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C8A95B]">
                <BookHeart className="h-4 w-4 shrink-0" />
                <span>04 · Free Book Bank</span>
              </div>

              <h2 className="font-serif text-[clamp(1.55rem,4vw,2.4rem)] font-semibold text-white [text-wrap:balance]">
                Give a book. Leave a legacy.
              </h2>

              <p className="max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                When a semester ends, your textbooks, reference volumes, and calculators still have years of service ahead of them. Pass them forward at zero cost so incoming students begin equipped.
              </p>

              <p className="text-xs text-[#C8A95B]">
                No fees, no private phone exposure — collection is coordinated respectfully by the college office.
              </p>

              <div className="pt-1">
                <Link
                  to="/commons?tab=book-bank&donate=1"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#C8A95B] px-6 py-2 text-sm font-semibold text-[#102340] transition-colors hover:bg-[#d8bc74] sm:w-auto"
                >
                  <span>Contribute a Book</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-5">
              <div className="mx-auto max-w-[260px] overflow-hidden rounded-t-[150px] rounded-b-sm border border-[#C8A95B]/45">
                <img
                  src="/src/assets/images/legacy_book_niche_1797428874293.jpg"
                  alt="Neatly bound academic reference books inside an arched navy and gold architectural niche"
                  referrerPolicy="no-referrer"
                  className="aspect-[3/4] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
