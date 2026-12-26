import ParticipationPortal from '@/views/ParticipationPortal';
import { dbConnect } from '@/server/db';
import ParticipationForm from '@/server/models/participationFormSchema';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  try {
    const { id } = await params;
    await dbConnect();
    const form = await ParticipationForm.findById(id).select('title category instructions posterUrl venue').lean();
    if (form?.title) {
      return {
        title: `${form.title} (${form.category || 'Event'}) — Registration`,
        description: form.instructions || `Register now for ${form.title}${form.venue ? ' at ' + form.venue : ''}.`,
        openGraph: {
          title: form.title,
          description: form.instructions || 'Institutional event & competition participation form.',
          images: form.posterUrl ? [form.posterUrl] : [],
        },
      };
    }
  } catch {
    // Fallback metadata if DB unavailable or invalid ID
  }
  return {
    title: 'Event & Quiz Participation — EduManage Pro',
    description: 'Register for school competitions, sports fixtures, quizzes, and events.',
  };
}

export default function ParticipateFormPage() {
  return <ParticipationPortal />;
}
