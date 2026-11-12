import express from 'express';
import cors from 'cors';
import fs from 'fs';
import { config } from './config.js';
import prisma from './prisma.js';
import { errorHandler } from './middleware/error.js';

// Route imports
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import passportRoutes from './routes/passport.js';
import jobsRoutes from './routes/jobs.js';
import learningRoutes from './routes/learning.js';
import resourcesRoutes from './routes/resources.js';
import financeRoutes from './routes/finance.js';
import communityRoutes from './routes/community.js';
import employerRoutes from './routes/employer.js';
import adminRoutes from './routes/admin.js';
import aiRoutes from './routes/ai.js';
import schemesRoutes from './routes/schemes.js';
import healthcareRoutes from './routes/healthcare.js';
import ticketsRoutes from './routes/tickets.js';
import referralsRoutes from './routes/referrals.js';
import uploadsRoutes from './routes/uploads.js';

const app = express();

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow local development ports and requests with no origin (like mobile/curl)
      if (!origin || origin.startsWith('http://localhost:')) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  })
);

app.use(express.json());

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/passport', passportRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/learning', learningRoutes);
app.use('/api/resources', resourcesRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/employer', employerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/schemes', schemesRoutes);
app.use('/api/healthcare', healthcareRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/referrals', referralsRoutes);
app.use('/api/uploads', uploadsRoutes);

fs.mkdirSync(config.uploadDir, { recursive: true });
app.use('/uploads', express.static(config.uploadDir));

// Health check endpoint (includes live MySQL database check)
app.get('/api/health', async (_req, res) => {
  let dbConnected = false;
  let latencyMs = 0;
  let dbError: string | undefined;
  let tables: Record<string, number> | undefined;
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    latencyMs = Date.now() - start;
    dbConnected = true;
    const [users, jobs, resources, tickets, facilities, patients] = await Promise.all([
      prisma.user.count(),
      prisma.job.count(),
      prisma.learningResource.count(),
      prisma.supportTicket.count(),
      prisma.healthcareFacility.count(),
      prisma.maternalPatient.count(),
    ]);
    tables = {
      User: users,
      Job: jobs,
      LearningResource: resources,
      SupportTicket: tickets,
      HealthcareFacility: facilities,
      MaternalPatient: patients,
    };
  } catch (err: any) {
    latencyMs = Date.now() - start;
    dbError = err?.message || 'MySQL connection failed';
  }

  res.json({
    status: 'ok',
    appName: 'Career Bridge API',
    version: '1.0.0',
    database: {
      engine: 'MySQL',
      connected: dbConnected,
      latencyMs,
      error: dbError,
      tables,
    },
    timestamp: new Date().toISOString(),
  });
});

// Error handling middleware
app.use(errorHandler);

// Start server
if (process.env.NODE_ENV !== 'test') {
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`🚀 Career Bridge Server running on http://127.0.0.1:${config.port}`);
    console.log(`📊 Health check: http://127.0.0.1:${config.port}/api/health`);
  });
}

export default app;
