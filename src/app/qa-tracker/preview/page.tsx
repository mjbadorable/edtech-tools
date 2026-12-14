import { notFound } from 'next/navigation';
import { QaPreviewClient } from './QaPreviewClient';

export default function QaPreviewPage() {
  if (process.env.NODE_ENV !== 'development' || process.env.NEXT_PUBLIC_QA_PREVIEW !== '1') {
    notFound();
  }
  return <QaPreviewClient />;
}
