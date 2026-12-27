import { KnowledgeEntry } from '../models/index.js';

export const DEFAULT_APEX_JEE_KNOWLEDGE = [
  {
    category: 'batches',
    title: 'JEE Target Batch (Class 12 & Droppers)',
    content:
      '1-year intensive batch covering Physics, Chemistry, and Mathematics for JEE Main & Advanced. ' +
      'Duration: 11 months. Timings: Morning batch 8:00 AM - 1:00 PM OR Evening batch 3:30 PM - 8:30 PM (Mon-Sat). ' +
      'Tuition Fee: ₹85,000/year (installments available: ₹45,000 at admission + ₹40,000 after 3 months).',
    keywords: ['target', 'dropper', 'repeater', 'class 12', '12th', 'fee', 'fees', 'timing'],
    isActive: true,
  },
  {
    category: 'batches',
    title: '2-Year JEE Foundation Batch (Class 11)',
    content:
      '2-year integrated program for students entering Class 11 preparing for JEE Main & Advanced alongside Boards. ' +
      'Timings: Evening 4:00 PM - 7:30 PM (4 days/week) + Sunday Test. ' +
      'Total 2-Year Fee: ₹1,45,000 (₹75,000/year).',
    keywords: ['foundation', 'class 11', '11th', '2 year', 'two year', 'fee', 'fees'],
    isActive: true,
  },
  {
    category: 'test_series',
    title: 'All-India JEE Test Series (AITS)',
    content:
      '24 full-length CBT mock tests (14 JEE Main pattern + 10 JEE Advanced pattern) with video solutions and rank predictor. ' +
      'Fee: ₹4,500 (free for enrolled Target and Foundation batch students).',
    keywords: ['test series', 'aits', 'mock', 'cbt', 'test'],
    isActive: true,
  },
  {
    category: 'scholarship',
    title: 'Apex Scholarship & Admission Test (ASAT)',
    content:
      'Conducted every Sunday at 10:00 AM (online & offline). Up to 90% tuition fee waiver based on score. ' +
      'Registration is free — students just share their name, phone/email, and target class.',
    keywords: ['scholarship', 'asat', 'discount', 'waiver', 'admission test'],
    isActive: true,
  },
  {
    category: 'institute',
    title: 'Apex JEE Academy Overview & Contact',
    content:
      'Demo/fictional JEE coaching institute located in Pune (FC Road Campus) and Online Live mode across India. ' +
      'Small batch size of max 45 students, daily doubt-clearing counters, and weekly parent progress reports. ' +
      'Counseling desk hours: 9:00 AM - 7:00 PM IST. Demo phone: +91-98000-12345, email: admissions@apexjee.example.com.',
    keywords: ['location', 'address', 'pune', 'online', 'offline', 'demo', 'doubt', 'contact', 'faculty'],
    isActive: true,
  },
];

export async function ensureDefaultKnowledge(): Promise<number> {
  let created = 0;
  for (const entry of DEFAULT_APEX_JEE_KNOWLEDGE) {
    const existing = await KnowledgeEntry.findOne({ title: entry.title });
    if (!existing) {
      await KnowledgeEntry.create(entry);
      created += 1;
    }
  }
  return created;
}
