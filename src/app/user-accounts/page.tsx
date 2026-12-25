import type { Metadata } from 'next';
import { UserAccountsClient } from './UserAccountsClient';

export const metadata: Metadata = {
  title: 'User Accounts · EdTech Tools',
  description: 'Local-first storage for system User IDs and test accounts with one-click copy for fast switching.',
};

export default function UserAccountsPage() {
  return <UserAccountsClient />;
}
