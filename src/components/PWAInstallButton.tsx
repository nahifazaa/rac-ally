import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({
  variant = 'full',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="text-xs font-medium text-[#697586]">
        Installed on this device
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#102340] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B1930] whitespace-nowrap shrink-0 ${
          variant === 'full' ? 'w-full sm:w-auto' : ''
        }`}
      >
        <Download className="h-4 w-4 text-[#C8A95B]" />
        Install RAC Ally App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-center text-sm font-medium text-[#102340] transition-colors hover:border-[#C8A95B]"
      >
        <Smartphone className="h-4 w-4 shrink-0 text-[#94701E]" />
        <span>{isIOS ? 'Install on iPhone / iPad' : 'How to Install App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102340]/45 p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-md border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 id="pwa-guide-title" className="font-serif text-xl font-semibold text-[#102340]">
                  Install RAC Ally
                </h3>
                <p className="mt-1 text-sm text-[#697586]">
                  Add RAC Ally to your home screen for direct campus access.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#697586] hover:bg-[#F7F8FA] hover:text-[#102340]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 border-t border-[#E5E7EB] pt-4 text-sm text-[#202938]">
              <div>
                <p className="font-semibold text-[#102340]">Android (Chrome / Edge)</p>
                <p className="mt-1 text-[#697586]">
                  Open the browser menu and select <strong className="text-[#202938]">Install app</strong> or{' '}
                  <strong className="text-[#202938]">Add to Home screen</strong>.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#102340]">iPhone &amp; iPad (Safari)</p>
                <p className="mt-1 text-[#697586]">
                  Tap the <strong className="text-[#202938]">Share</strong> icon in Safari&apos;s toolbar and choose{' '}
                  <strong className="text-[#202938]">Add to Home Screen</strong>.
                </p>
              </div>
              <p className="border-l-2 border-[#C8A95B] pl-3 text-xs text-[#697586]">
                For privacy, confidential reports, credentials, and academic files are never stored offline.
              </p>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] w-full sm:w-auto rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
