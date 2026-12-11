/**
 * Update Profile / Skills / Experience / Education / Projects from Mohammad Khalid's
 * resume (server/uploads/resume-1796906885980-d4655fa6e052de8f.docx, 10 Dec 2026 upload).
 *
 * Usage:
 *   node scripts/update-profile-from-resume.js            # dry-run (prints plan, writes nothing)
 *   node scripts/update-profile-from-resume.js --apply    # writes, after saving a JSON backup
 *   node scripts/update-profile-from-resume.js --apply mongodb://127.0.0.1:27017/portfolio
 *
 * Default URI: MONGODB_URI from server/.env, else mongodb://127.0.0.1:27017/portfolio.
 * WARNING: only one MongoDB can listen on 27017 at a time (Docker `mongodb` container
 * or the Windows MongoDB service). Make sure the intended one is the one running.
 *
 * Backup: affected collections are written to
 *   <os-tmpdir>/portfolio-backups/profile-update-<timestamp>.json
 * Older data is cleaned to match the resume exactly: Certifications are cleared
 * (the resume has none) and Resumes are reduced to the 10 Dec 2026 pair
 * (Master DOCX + PDF). Avatar / aiProvider / visibleSections / useBentoTheme /
 * calendlyUrl / availabilityStatus are left unchanged. Non-profile collections
 * (articles, messages, jobs/applications, analytics, admins, ...) are untouched.
 * Skill levels are not in the resume: previously rated skills keep their existing
 * level, new skills default to 85 (adjust later in Admin > Skills).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');

const Profile = require('../models/Profile');
const Skill = require('../models/Skill');
const Experience = require('../models/Experience');
const Education = require('../models/Education');
const Certification = require('../models/Certification');
const Project = require('../models/Project');
const Resume = require('../models/Resume');

// Resume files to KEEP (10 Dec 2026 pair); all older Resume rows are removed.
const KEEP_RESUME_FILES = [
  '/uploads/resume-1796906885980-d4655fa6e052de8f.docx',
  '/uploads/resume-1796906910850-7e7ebb9e6b27e698.pdf',
];

// ---- Resume-derived data -------------------------------------------------

const RESUME_PROFILE = {
  name: 'Mohammad Khalid',
  title: 'Senior Solution Architect & Full Stack Developer | AI/LLM Engineering | .NET Core, Angular, React & Node.js',
  email: 'khalid_bib@yahoo.com',
  phone: '+91 9811291878',
  location: 'Delhi, India',
  linkedIn: 'https://www.linkedin.com/in/mohammad-khalid-88b05136/',
  github: 'https://github.com/mdkhalid',
  experienceYears: 18,
  summary: [
    'Senior Solution Architect and Full Stack Developer with 18+ years of experience designing and building scalable, secure, enterprise-grade platforms across logistics, e-commerce, LMS, and document-management domains. Currently focused on AI-powered product engineering: building LLM-integrated applications with OpenAI, Gemini, and Groq, including AI match scoring, an ATS resume-analysis engine, and real-time AI chat assistants, using LangChain, LangGraph, and RAG patterns.',
    'Strong across the full stack and architecture: target architecture, API and integration strategy, microservices/SOA, event-driven patterns, RESTful/GraphQL APIs, SQL Server/Oracle/PostgreSQL data layers, real-time features with SignalR, and responsive TypeScript front ends with .NET Core, Angular, React, Node.js, and Python. Experienced with CI/CD, Docker, Kubernetes, and cloud deployment on AWS and Azure.',
    'Proven record owning technical direction for an 8-developer team on a $500,000 program, with results including a 30% operational-efficiency gain, a 25% database-performance improvement, a 15% cut in equipment downtime, a 40% rise in course completion, a 20% lift in user satisfaction, and a 95% reduction in security risk exposure. Currently freelancing in solution architecture and AI-driven full-stack product builds while evaluating full-time opportunities. Open to remote and on-site roles across India and internationally.',
  ].join('\n\n'),
};

const RESUME_SKILLS = [
  { category: 'AI & LLM Engineering', items: ['OpenAI API', 'Gemini API', 'Groq', 'LangChain', 'LangGraph', 'RAG', 'Prompt Engineering', 'LLM-based Scoring & Matching', 'AI Resume/ATS Analysis', 'Conversational AI Assistants', 'LLM Integration in Production Apps'] },
  { category: 'Architecture & Design', items: ['Microservices', 'SOA', 'Event-Driven Architecture', 'System Design', 'API & Integration Design', 'Scalability & Performance', 'Security (RBAC, JWT)'] },
  { category: 'Frontend', items: ['Angular', 'React', 'TypeScript', 'JavaScript', 'RxJS', 'Chart.js'] },
  { category: 'Backend & APIs', items: ['C#', '.NET Core', 'Entity Framework Core', 'Node.js', 'Express', 'Python', 'REST API', 'GraphQL', 'SignalR', 'Socket.io', 'JWT'] },
  { category: 'Databases', items: ['SQL Server', 'Oracle (PL/SQL)', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'VectorDB', 'ChromaDB'] },
  { category: 'Cloud & DevOps', items: ['AWS', 'Azure', 'Docker', 'Kubernetes', 'CI/CD', 'DevOps', 'Azure Service Bus / Event Grid / Event Hubs'] },
  { category: 'Leadership & Practices', items: ['Team Leadership', 'Agile', 'Technical Mentoring', 'Stakeholder Coordination', 'Problem-Solving'] },
];

const RESUME_EXPERIENCE = [
  {
    company: 'Independent Consulting (Remote)', role: 'Freelance Solution Architect & AI Full Stack Developer',
    location: 'Delhi, India', startDate: 'Dec 2025', endDate: 'Present', current: true,
    bullets: [
      'Provide independent solution-architecture consulting and full-stack delivery, defining target architecture, API contracts, and technology choices across .NET Core, Angular, React, and Node.js builds.',
      'Architect and build AI-powered products end to end, integrating LLMs (OpenAI, Groq, Gemini) into production workflows for intelligent matching, document analysis, and conversational assistance.',
      'Designed an LLM-based job-matching engine that scores candidate\u2013job fit and drives automated applications through a Redis-backed queue across Naukri, Indeed, Wellfound, and Monster.',
      'Built an AI ATS resume-analysis service that takes a resume PDF and a job description and returns a match score and keyword gaps, plus a real-time AI chat assistant over Socket.io.',
      'Apply prompt engineering and structured LLM outputs, and use LangChain, LangGraph, and RAG patterns to design reliable, context-aware AI features.',
      'Architected two production-grade platforms (see Selected Projects): a .NET 10 / Angular 21 e-commerce platform and an AI-driven MERN automation platform with JWT/CSRF security and AES-256-GCM encrypted credential storage.',
      'Own the full delivery cycle, including backend APIs, front-end UI, database design, authentication, and security, while scoping and sourcing new client engagements.',
      'Evaluate and adopt current stacks (.NET 10, Angular 21, LLM-based tooling) to keep architectures modern.',
    ],
  },
  {
    company: 'TrucksUp (Startup)', role: 'Senior Solution Architect | IT Head (Contract Engagement)',
    location: 'Delhi, India', startDate: 'Oct 2025', endDate: 'Dec 2025',
    bullets: [
      'Hands-on technology lead on a short-term leadership contract, driving technology strategy and process design and establishing a structured, efficient delivery workflow across development and operations.',
      'Owned and led development of the IOCL Card Application on .NET Core from concept to production, including payment-gateway integration, coordinating technology, development, and implementation teams.',
    ],
  },
  {
    company: 'LanceSoft Inc. (Remote)', role: 'Senior Solution Architect | Full Stack Developer',
    location: 'Delhi, India', startDate: 'Jun 2022', endDate: 'Jul 2025',
    bullets: [
      'Architected and built core modules of an enterprise logistics management platform on .NET Core and Angular 20, unifying Linehaul, ECD, and Asset Management and improving operational efficiency by 30%.',
      'Directed an 8-developer team against a $500,000 delivery budget, applying microservices/SOA principles for a scalable, maintainable system design.',
      'Designed the Oracle data-access strategy using PL/SQL tuning and SYS_REFCURSOR-based .NET Core data access, improving database performance by 25%.',
      'Architected and developed real-time dispatch, route-tracking, and equipment-monitoring features with SignalR, cutting equipment downtime by 15%.',
      'Led the UI modernization from legacy jQuery to Angular 20, TypeScript, and RxJS, lifting user satisfaction by 20%.',
      'Delivered a MERN-based module using React, Node.js, and RESTful services for high-performance user interactions.',
    ],
  },
  {
    company: 'Infinity Quest (Remote)', role: 'Senior Consultant | Full Stack Developer',
    location: 'Delhi, India', startDate: 'Jun 2021', endDate: 'May 2022',
    bullets: [
      'Architected and built a role-based Learning Management System on .NET Core 5 and Angular 11, raising course completion rates by 40%.',
      'Designed and engineered modular RESTful APIs and a Role-Based Access Control (RBAC) model, improving backend communication efficiency by 35%.',
      'Defined the security approach (secure authentication, session management, input validation), cutting risk exposure by 95% and enabling compliance tracking at 99% accuracy.',
    ],
  },
  {
    company: 'AgreeYa Solutions', role: 'Senior Software Engineer',
    location: 'Noida, India', startDate: 'Nov 2015', endDate: 'May 2021',
    bullets: [
      'Designed and built an Extended Warranty Claim System on .NET Core, Angular 8, and SQL Server, handling 10,000+ claims annually and reducing errors by 15%.',
      'Delivered SharePoint Online, Power Apps, and Power Automate document-management solutions, cutting processing time by 50%.',
      'Designed the SharePoint 2013 and Collibra integration over REST APIs, improving cross-platform data accessibility by 30%.',
    ],
  },
  {
    company: 'Plasma Softech', role: 'Software Engineer',
    location: '', startDate: 'Nov 2013', endDate: 'Nov 2015',
    bullets: ['Developed and maintained business software applications, contributing across the software development lifecycle (requirements, coding, testing, and deployment).'],
  },
  {
    company: 'Izon Technosoft', role: 'Software Engineer',
    location: '', startDate: 'Jun 2007', endDate: 'Oct 2013',
    bullets: ['Developed and maintained software applications, providing ongoing enhancements, debugging, and application support for client systems.'],
  },
];

const RESUME_PROJECTS = [
  {
    name: 'AI Job-Application Automation Platform \u2014 Portfolio',
    startDate: 'May 2026', endDate: 'Present', current: true,
    githubUrl: 'https://github.com/mdkhalid/Portfolio',
    techStack: ['React', 'Node.js', 'Express', 'MongoDB', 'Redis', 'Socket.io', 'OpenAI/Groq'],
    description: 'Architected and built a MERN job-automation engine that searches Naukri, Indeed, Wellfound, and Monster, scores matches via LLM, and auto-applies through a Redis-backed queue.',
    bullets: [
      'Designed and developed an AI ATS resume-score checker (PDF + job description \u2192 match score, keyword gaps) and a real-time AI chat assistant with Socket.io.',
      'Implemented a security-first design: validated JWT secrets, CSRF protection, rate-limited login, AES-256-GCM credential encryption, and CSP/HSTS hardening.',
    ],
  },
  {
    name: 'Enterprise E-Commerce Platform \u2014 EcomApp',
    startDate: 'May 2026', endDate: 'Present', current: true,
    githubUrl: 'https://github.com/mdkhalid/EcomApp',
    techStack: ['.NET 10', 'Angular 21', 'SQL Server', 'EF Core', 'JWT', 'SignalR', 'Chart.js'],
    description: 'Architected and built a full-stack e-commerce platform on .NET 10 and Angular 21 with 14 REST controllers, a 16-entity data model, and JWT authentication with refresh-token rotation.',
    bullets: [
      'Designed and implemented the full commerce lifecycle across 5 modules: catalog with variants/reviews, cart merge, coupons, returns, and order tracking with PDF invoicing.',
      'Built an admin analytics dashboard (Chart.js) surfacing revenue, top products, and low-stock alerts.',
    ],
  },
];

const RESUME_EDUCATION = [
  { degree: 'Master of Computer Applications (MCA)', field: 'Computer Applications', institution: "Calorx Teacher's University", location: 'Ahmedabad, India', startDate: '2013', endDate: '2015' },
  { degree: 'Bachelor of Computer Applications (BCA)', field: 'Computer Applications', institution: "Calorx Teacher's University", location: 'Ahmedabad, India', startDate: '2010', endDate: '2013' },
];

// ---- helpers -------------------------------------------------------------

const normKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const DEFAULT_SKILL_LEVEL = 85;

async function backupAffected() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(os.tmpdir(), 'portfolio-backups');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `profile-update-${stamp}.json`);
  const data = {
    createdAt: new Date().toISOString(),
    profiles: await Profile.find().lean(),
    skills: await Skill.find().lean(),
    experiences: await Experience.find().lean(),
    educations: await Education.find().lean(),
    projects: await Project.find().lean(),
    certifications: await Certification.find().lean(),
    resumes: await Resume.find().lean(),
  };
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

// ---- main ----------------------------------------------------------------

(async () => {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const uriArg = args.find((a) => a.startsWith('mongodb'));
  const uri = uriArg || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/portfolio';

  console.log(apply ? 'APPLY mode' : 'DRY-RUN mode (pass --apply to write)');
  // Never print the URI itself: it may contain credentials.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([Profile.init(), Skill.init(), Experience.init(), Education.init(), Project.init(), Certification.init(), Resume.init()]);

  const oldSkills = await Skill.find().lean();
  const carriedLevels = new Map();
  for (const cat of oldSkills) for (const it of cat.items || []) {
    if (Number.isFinite(it.level)) carriedLevels.set(normKey(it.name), it.level);
  }
  let carried = 0; let defaulted = 0;
  const skillDocs = RESUME_SKILLS.map((cat, i) => ({
    category: cat.category,
    order: i + 1,
    items: cat.items.map((name) => {
      const lvl = carriedLevels.get(normKey(name));
      if (lvl !== undefined) carried++; else defaulted++;
      return { name, level: lvl !== undefined ? lvl : DEFAULT_SKILL_LEVEL };
    }),
  }));

  console.log(`Profile: ${RESUME_PROFILE.name} | ${RESUME_PROFILE.title}`);
  console.log(`Skills: ${skillDocs.length} categories, ${skillDocs.reduce((n, c) => n + c.items.length, 0)} items (${carried} carried levels, ${defaulted} defaulted to ${DEFAULT_SKILL_LEVEL})`);
  console.log(`Experience: ${RESUME_EXPERIENCE.length} entries`);
  console.log(`Projects: ${RESUME_PROJECTS.length} entries | links: ${RESUME_PROJECTS.map((p) => p.githubUrl).join(', ')}`);
  console.log(`Education: ${RESUME_EDUCATION.length} entries`);
  console.log('Certifications: cleared (resume has no certifications section)');
  console.log(`Resumes: keep only ${KEEP_RESUME_FILES.join(', ')}`);

  if (!apply) {
    console.log('\nDry-run only. Re-run with --apply to write changes (a backup JSON is saved first).');
    await mongoose.disconnect();
    return;
  }

  const backupFile = await backupAffected();
  console.log(`\nBackup saved: ${backupFile}`);

  let profile = await Profile.findOne();
  if (!profile) profile = new Profile();
  Object.assign(profile, RESUME_PROFILE); // avatar/aiProvider/visibleSections/etc. preserved
  await profile.save();

  await Skill.deleteMany({});
  await Skill.insertMany(skillDocs);

  await Experience.deleteMany({});
  await Experience.insertMany(RESUME_EXPERIENCE.map((e, i) => ({ ...e, order: i + 1 })));

  await Education.deleteMany({});
  await Education.insertMany(RESUME_EDUCATION.map((e, i) => ({ ...e, order: i + 1 })));

  await Project.deleteMany({});
  await Project.insertMany(RESUME_PROJECTS.map((p, i) => ({ ...p, order: i + 1 })));

  // Older data not present in the resume: clear it (backed up above).
  await Certification.deleteMany({});

  await Resume.deleteMany({ fileUrl: { $nin: KEEP_RESUME_FILES } });
  if (!(await Resume.exists({ fileUrl: KEEP_RESUME_FILES[0] }))) {
    await Resume.create({ label: 'Master Resume', fileUrl: KEEP_RESUME_FILES[0], isMaster: true });
  }
  if (!(await Resume.exists({ fileUrl: KEEP_RESUME_FILES[1] }))) {
    await Resume.create({ label: 'Resume National', fileUrl: KEEP_RESUME_FILES[1] });
  }

  console.log('\nUpdate applied successfully.');
  console.log('Counts:', {
    skills: await Skill.countDocuments(),
    experiences: await Experience.countDocuments(),
    education: await Education.countDocuments(),
    projects: await Project.countDocuments(),
    certifications: await Certification.countDocuments(),
    resumes: await Resume.countDocuments(),
  });
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error('FAILED:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
