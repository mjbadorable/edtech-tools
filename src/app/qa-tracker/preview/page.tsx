import { notFound } from 'next/navigation';
import { QaPreviewClient } from './QaPreviewClient';

export default function QaPreviewPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }
  return <QaPreviewClient />;
}
