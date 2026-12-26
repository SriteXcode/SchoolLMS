import { redirect } from 'next/navigation';

export default function IndexRedirect() {
  redirect('/teacher/dashboard');
}
