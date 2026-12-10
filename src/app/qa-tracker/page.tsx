import { Suspense } from 'react';
import { QaConvexProvider } from './QaConvexProvider';
import { QaTrackerClient } from './QaTrackerClient';

export default function QaTrackerPage() {
  return (
    <QaConvexProvider>
      <Suspense
        fallback={
          <div className="rounded-[20px] bg-qa-s1 p-8 text-center text-sm text-qa-ink3">
            Loading QA tracker...
          </div>
        }
      >
        <QaTrackerClient />
      </Suspense>
    </QaConvexProvider>
  );
}
