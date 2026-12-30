import mongoose from 'mongoose';

// Ensure all Mongoose schemas are registered once before any .populate() runs
import './models/achievementSchema';
import './models/attendanceSchema';
import './models/busSchema';
import './models/carouselSchema';
import './models/classSchema';
import './models/commSchema';
import './models/contactMessageSchema';
import './models/dataDeletionRequestSchema';
import './models/disciplineSchema';
import './models/eventSchema';
import './models/examSchema';
import './models/feeSchema';
import './models/gallerySchema';
import './models/homeworkSchema';
import './models/homeworkStatusSchema';
import './models/leaveSchema';
import './models/marksSchema';
import './models/mockTestAttemptSchema';
import './models/mockTestSchema';
import './models/noticeSchema';
import './models/participationEntrySchema';
import './models/participationFormSchema';
import './models/pushSubscriptionSchema';
import './models/salarySchema';
import './models/schedulePhaseSchema';
import './models/schoolSchema';
import './models/sportsEventSchema';
import './models/sportsRecordSchema';
import './models/staffSchema';
import './models/studentSchema';
import './models/syllabusSchema';
import './models/teacherSchema';
import './models/timetableSchema';
import './models/userSchema';

const globalForMongoose = globalThis;

if (!globalForMongoose.__edumanageMongoose) {
  globalForMongoose.__edumanageMongoose = { conn: null, promise: null };
}

export async function dbConnect() {
  const cached = globalForMongoose.__edumanageMongoose;
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/school_management';
    cached.promise = mongoose
      .connect(uri, { bufferCommands: false })
      .then((m) => m)
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
