import { redirect } from 'next/navigation';

export default function IndexRedirect() {
  redirect('/cell/management/dashboard');
}
