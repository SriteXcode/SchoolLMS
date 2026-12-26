import Calendar from '@/views/Calendar';
import { dbConnect } from '@/server/db';
import Event from '@/server/models/eventSchema';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Academic Calendar & Events — EduManage Pro',
  description: 'View upcoming institutional events, holidays, celebrations, and universal exam timetables.',
};

export default async function CalendarPage() {
  let initialEvents = [];
  try {
    await dbConnect();
    const docs = await Event.find().sort({ date: 1 }).lean();
    initialEvents = JSON.parse(JSON.stringify(docs));
  } catch {
    initialEvents = [];
  }
  return <Calendar initialEvents={initialEvents} />;
}
