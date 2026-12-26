import Home from '@/views/Home';
import { dbConnect } from '@/server/db';
import School from '@/server/models/schoolSchema';
import Carousel from '@/server/models/carouselSchema';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  try {
    await dbConnect();
    const school = await School.findOne().select('name address email').lean();
    if (school?.name) {
      return {
        title: `${school.name} — Official Campus Portal`,
        description: `Welcome to ${school.name}${school.address ? ' (' + school.address + ')' : ''}. Access admissions, academic notices, calendar, and student portals.`,
      };
    }
  } catch {
    // Fallback when DB is unreachable during build
  }
  return {
    title: 'EduManage Pro — Official Campus Portal',
    description: 'Unified school campus portal for academics, admissions, events, and student services.',
  };
}

export default async function HomePage() {
  let initialCarousel = [];
  try {
    await dbConnect();
    const docs = await Carousel.find().sort({ order: 1, createdAt: 1 }).lean();
    initialCarousel = JSON.parse(JSON.stringify(docs));
  } catch {
    initialCarousel = [];
  }
  return <Home initialCarousel={initialCarousel} />;
}
