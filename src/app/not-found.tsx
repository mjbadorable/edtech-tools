import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/buttonStyles';

export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl py-16">
      <div className="rounded-[20px] bg-qa-s1 p-8 sm:p-10 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-qa-ink">This page isn&apos;t here</h1>
          <p className="text-base leading-relaxed text-qa-ink3">
            The link may be outdated or the address might have a typo. Head back to the hub or jump straight into Grade
            report.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/" className={`${BTN_PRIMARY} w-full sm:w-auto`}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to the hub
          </Link>
          <Link href="/grade-report" className={`${BTN_SECONDARY} w-full sm:w-auto`}>
            Open Grade report
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
