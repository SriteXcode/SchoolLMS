import ParticipationFormsManager from '@/components/ParticipationFormsManager';

export default async function EditParticipationFormPage({ params }) {
  const { id } = await params;
  return <ParticipationFormsManager standalone initialMode="edit" initialFormId={id} />;
}
