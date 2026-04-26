import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import nodemailer from "nodemailer";
import { 
  addDays, 
  addWeeks, 
  addMonths, 
  addHours,
  parseISO, 
  format, 
  isBefore, 
  isEqual,
  isValid
} from 'date-fns';
import rrulePkg from "rrule";
const { RRule, Frequency } = rrulePkg;
import dotenv from "dotenv";

dotenv.config();

const db = new Database("training.db");

// Initialize Database
db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS trainers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS trainings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trainer_id INTEGER,
    title TEXT NOT NULL,
    description TEXT,
    trainer TEXT NOT NULL, -- Legacy field
    date TEXT NOT NULL,
    end_date TEXT,
    location TEXT NOT NULL,
    reminder_sent INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (trainer_id) REFERENCES trainers(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS training_categories (
    training_id INTEGER,
    category_id INTEGER,
    PRIMARY KEY (training_id, category_id),
    FOREIGN KEY (training_id) REFERENCES trainings(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    training_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    email TEXT,
    status TEXT DEFAULT 'Present',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (training_id) REFERENCES trainings(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    training_id INTEGER NOT NULL,
    attendance_id INTEGER,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (training_id) REFERENCES trainings(id) ON DELETE CASCADE,
    FOREIGN KEY (attendance_id) REFERENCES attendance(id) ON DELETE SET NULL
  );
`);

// Migrations for existing databases
try {
  db.exec("ALTER TABLE trainers ADD COLUMN email TEXT NOT NULL UNIQUE DEFAULT 'unknown@example.com'");
} catch (e) {}

try {
  db.exec("ALTER TABLE trainings ADD COLUMN recurrence_id TEXT");
} catch (e) {}

try {
  db.exec("ALTER TABLE trainings ADD COLUMN trainer_id INTEGER REFERENCES trainers(id) ON DELETE SET NULL");
} catch (e) {}

try {
  db.exec("ALTER TABLE trainings ADD COLUMN end_date TEXT");
} catch (e) {}

try {
  db.exec("ALTER TABLE trainings ADD COLUMN reminder_sent INTEGER DEFAULT 0");
} catch (e) {}

// Seed initial data if empty
const trainerCount = db.prepare("SELECT COUNT(*) as count FROM trainers").get();
if (trainerCount.count === 0) {
  const insertTrainer = db.prepare("INSERT INTO trainers (name, email) VALUES (?, ?)");
  insertTrainer.run("Default Trainer", "default@training.com");
  insertTrainer.run("John Smith", "john@example.com");
  insertTrainer.run("Sarah Connor", "sarah@example.com");
} else {
  // Ensure Default Trainer exists
  const defaultTrainer = db.prepare("SELECT * FROM trainers WHERE name = ?").get("Default Trainer");
  if (!defaultTrainer) {
    db.prepare("INSERT INTO trainers (name, email) VALUES (?, ?)").run("Default Trainer", "default@training.com");
  }
}

const categoryCount = db.prepare("SELECT COUNT(*) as count FROM categories").get();
if (categoryCount.count === 0) {
  const insertCategory = db.prepare("INSERT INTO categories (name) VALUES (?)");
  insertCategory.run("Technical");
  insertCategory.run("Soft Skills");
  insertCategory.run("Leadership");
  insertCategory.run("Compliance");
  insertCategory.run("Onboarding");
}

// --- EMAIL SERVICE ---
let transporter: nodemailer.Transporter | null = null;

const getTransporter = () => {
  if (!transporter) {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS) {
      transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: parseInt(SMTP_PORT),
        secure: parseInt(SMTP_PORT) === 465,
        auth: {
          user: SMTP_USER,
          password: SMTP_PASS,
        },
        // Add timeouts to prevent hanging connections
        connectionTimeout: 5000, // 5 seconds
        greetingTimeout: 5000,   // 5 seconds
        socketTimeout: 10000,    // 10 seconds
      } as any);
    }
  }
  return transporter;
};

const sendEmail = async (to: string, subject: string, text: string, html?: string) => {
  const mailTransporter = getTransporter();
  if (!mailTransporter) {
    console.warn("Email service not configured. Skipping email notification.");
    return;
  }

  try {
    // We don't await this in the main flow to avoid blocking, 
    // but we catch errors internally.
    mailTransporter.sendMail({
      from: process.env.EMAIL_FROM || '"Training App" <noreply@trainingapp.com>',
      to,
      subject,
      text,
      html,
    }).then(() => {
      console.log(`Email sent successfully to ${to}: ${subject}`);
    }).catch((error) => {
      if (error?.code === 'ETIMEDOUT' || error?.message?.includes('timeout')) {
        console.error(`Email timeout for ${to}. The SMTP server at ${process.env.SMTP_HOST} is unreachable.`);
      } else {
        console.error(`Failed to send email to ${to}:`, error?.message);
      }
    });
  } catch (error) {
    console.error("Unexpected error in email service:", error);
  }
};

// --- REMINDER SERVICE ---
const checkReminders = async () => {
  try {
    console.log("Checking for upcoming trainings that need reminders...");
    // Get logical "tomorrow" date string (YYYY-MM-DD)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    // Find trainings starting tomorrow that haven't sent reminders
    const potentialTrainings = db.prepare(`
      SELECT * FROM trainings 
      WHERE reminder_sent = 0 
      AND date = ?
    `).all(tomorrowStr) as any[];

    for (const training of potentialTrainings) {
      try {
        const trainingTime = parseISO(training.date);
        if (!isValid(trainingTime)) {
          console.error(`Invalid date for training ${training.id}: ${training.date}`);
          continue;
        }
        
        console.log(`Sending reminders for training: ${training.title} (${training.date})`);

        // 1. Get Trainer Email
        const trainer = training.trainer_id ? db.prepare("SELECT email, name FROM trainers WHERE id = ?").get(training.trainer_id) : null;
        
        // 2. Get Attendees
        const attendees = db.prepare("SELECT email, name FROM attendance WHERE training_id = ?").all(training.id) as any[];

        const subject = `Reminder: Training Session "${training.title}" is starting soon!`;
        const commonHtml = `
          <h3>Reminder: Upcoming Training Session</h3>
          <p>This is a reminder that the training session <strong>"${training.title}"</strong> is scheduled for tomorrow.</p>
          <ul>
            <li><strong>Date:</strong> ${format(trainingTime, 'MMMM do, yyyy')}</li>
            <li><strong>Time:</strong> ${format(trainingTime, 'HH:mm')}</li>
            <li><strong>Location:</strong> ${training.location}</li>
          </ul>
          <p>We look forward to seeing you there!</p>
          <p>Best regards,<br>Training Team</p>
        `;

        // Send to trainer
        if (trainer && trainer.email) {
          sendEmail(
            trainer.email,
            subject,
            `Hello ${trainer.name}, your training "${training.title}" starts in 24 hours!`,
            `<h4>Hello ${trainer.name},</h4>${commonHtml}`
          );
        }

        // Send to attendees
        for (const attendee of attendees) {
          if (attendee.email) {
            sendEmail(
              attendee.email,
              subject,
              `Hello ${attendee.name}, the training "${training.title}" you registered for starts in 24 hours!`,
              `<h4>Hello ${attendee.name},</h4>${commonHtml}`
            );
          }
        }

        // Mark as sent
        db.prepare("UPDATE trainings SET reminder_sent = 1 WHERE id = ?").run(training.id);
      } catch (err) {
        console.error(`Error processing reminder for training ${training.id}:`, err);
      }
    }
  } catch (err) {
    console.error("Critical error in checkReminders service:", err);
  }
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- TRAINER ROUTES ---
  app.get("/api/trainers", (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 5;
    const sort = req.query.sort as string || 'name';
    const order = (req.query.order as string || 'ASC').toUpperCase();
    const search = req.query.search as string || '';
    const offset = (page - 1) * limit;

    // Validate sort column to prevent SQL injection
    const allowedSortColumns = ['name', 'email', 'created_at'];
    const finalSort = allowedSortColumns.includes(sort) ? sort : 'name';
    const finalOrder = order === 'DESC' ? 'DESC' : 'ASC';

    let totalQuery = "SELECT COUNT(*) as count FROM trainers";
    let trainersQuery = `SELECT * FROM trainers ORDER BY ${finalSort} ${finalOrder} LIMIT ? OFFSET ?`;
    let params: any[] = [limit, offset];

    if (search) {
      totalQuery = "SELECT COUNT(*) as count FROM trainers WHERE name LIKE ? OR email LIKE ?";
      trainersQuery = `SELECT * FROM trainers WHERE name LIKE ? OR email LIKE ? ORDER BY ${finalSort} ${finalOrder} LIMIT ? OFFSET ?`;
      params = [`%${search}%`, `%${search}%`, limit, offset];
    }

    const total = db.prepare(totalQuery).get(search ? [`%${search}%`, `%${search}%`] : []).count;
    const trainers = db.prepare(trainersQuery).all(params);
    
    res.json({
      data: trainers,
      meta: {
        total,
        page,
        limit,
        last_page: Math.ceil(total / limit)
      }
    });
  });

  app.post("/api/trainers", (req, res) => {
    const { name, email } = req.body;
    try {
      const info = db.prepare("INSERT INTO trainers (name, email) VALUES (?, ?)").run(name, email);
      res.status(201).json({ id: info.lastInsertRowid });
    } catch (e) {
      res.status(400).json({ error: "Email already exists" });
    }
  });

  app.put("/api/trainers/:id", (req, res) => {
    const { name, email } = req.body;
    db.prepare("UPDATE trainers SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(name, email, req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/trainers/:id", (req, res) => {
    const trainerId = req.params.id;
    const reassignTo = req.query.reassignTo;

    try {
      // Check for associated trainings
      const trainingCount = db.prepare("SELECT COUNT(*) as count FROM trainings WHERE trainer_id = ?").get(trainerId).count;

      if (trainingCount > 0) {
        if (reassignTo) {
          // Reassign trainings
          db.prepare("UPDATE trainings SET trainer_id = ?, trainer = (SELECT name FROM trainers WHERE id = ?) WHERE trainer_id = ?")
            .run(reassignTo, reassignTo, trainerId);
        } else {
          return res.status(400).json({ 
            error: "TRAINER_IN_USE", 
            message: `This trainer is assigned to ${trainingCount} training sessions.`,
            count: trainingCount
          });
        }
      }

      const result = db.prepare("DELETE FROM trainers WHERE id = ?").run(trainerId);
      if (result.changes === 0) {
        return res.status(404).json({ error: "Trainer not found" });
      }
      res.json({ success: true });
    } catch (error: any) {
      console.error("Delete error:", error);
      res.status(500).json({ error: "Failed to delete trainer." });
    }
  });

  // --- CATEGORY ROUTES ---
  app.get("/api/categories", (req, res) => {
    const categories = db.prepare("SELECT * FROM categories").all();
    res.json(categories);
  });

  // --- TRAINING ROUTES ---
  app.get("/api/trainings", (req, res) => {
    const search = req.query.search ? `%${req.query.search}%` : null;
    const categoryId = req.query.category_id;
    const trainerId = req.query.trainer_id;
    
    let query = `
      SELECT t.* 
      FROM trainings t 
    `;
    
    let params: any[] = [];
    let whereClauses: string[] = [];
    
    if (search) {
      whereClauses.push(`(t.title LIKE ? OR t.description LIKE ? OR t.trainer LIKE ?)`);
      params.push(search, search, search);
    }

    if (categoryId) {
      whereClauses.push(`t.id IN (SELECT training_id FROM training_categories WHERE category_id = ?)`);
      params.push(categoryId);
    }

    if (trainerId) {
      whereClauses.push(`t.trainer_id = ?`);
      params.push(trainerId);
    }
    
    if (whereClauses.length > 0) {
      query += ` WHERE ` + whereClauses.join(" AND ");
    }
    
    query += ` ORDER BY t.created_at DESC `;
    
    const trainings = db.prepare(query).all(...params) as any[];
    
    // Attach categories and feedback stats to each training
    const trainingsWithDetails = trainings.map(t => {
      const categories = db.prepare(`
        SELECT c.* FROM categories c
        JOIN training_categories tc ON c.id = tc.category_id
        WHERE tc.training_id = ?
      `).all(t.id);

      const feedbackStats = db.prepare(`
        SELECT AVG(rating) as avg_rating, COUNT(*) as count 
        FROM feedback 
        WHERE training_id = ?
      `).get(t.id);

      const attendanceCount = db.prepare(`
        SELECT COUNT(*) as count 
        FROM attendance 
        WHERE training_id = ?
      `).get(t.id).count;

      return { 
        ...t, 
        categories,
        average_rating: feedbackStats.avg_rating || 0,
        feedback_count: feedbackStats.count || 0,
        attendance_count: attendanceCount
      };
    });
    
    res.json(trainingsWithDetails);
  });

  app.get("/api/trainings/:id", (req, res) => {
    const training = db.prepare("SELECT * FROM trainings WHERE id = ?").get(req.params.id);
    if (!training) return res.status(404).json({ error: "Not found" });

    const categories = db.prepare(`
      SELECT c.* FROM categories c
      JOIN training_categories tc ON c.id = tc.category_id
      WHERE tc.training_id = ?
    `).all(training.id);

    const feedbackStats = db.prepare(`
      SELECT AVG(rating) as avg_rating, COUNT(*) as count 
      FROM feedback 
      WHERE training_id = ?
    `).get(training.id);

    const attendanceCount = db.prepare(`
      SELECT COUNT(*) as count 
      FROM attendance 
      WHERE training_id = ?
    `).get(training.id).count;

    res.json({ 
      ...training, 
      categories,
      average_rating: feedbackStats.avg_rating || 0,
      feedback_count: feedbackStats.count || 0,
      attendance_count: attendanceCount
    });
  });

  app.post("/api/trainings", (req, res) => {
    const { title, description, trainer_id, date, end_date, location, category_ids } = req.body;
    
    const trainer = db.prepare("SELECT name FROM trainers WHERE id = ?").get(trainer_id)?.name || "Unknown";

    try {
      const info = db.prepare(
        "INSERT INTO trainings (title, description, trainer, trainer_id, date, end_date, location) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(title, description, trainer, trainer_id, date, end_date, location);
      
      const trainingId = info.lastInsertRowid;

      if (category_ids && Array.isArray(category_ids)) {
        const insertCategory = db.prepare("INSERT INTO training_categories (training_id, category_id) VALUES (?, ?)");
        for (const catId of category_ids) {
          insertCategory.run(trainingId, catId);
        }
      }

      // Send notification to trainer
      const trainerData = db.prepare("SELECT name, email FROM trainers WHERE id = ?").get(trainer_id);
      if (trainerData && trainerData.email) {
        sendEmail(
          trainerData.email,
          `New Training Assignment: ${title}`,
          `Hello ${trainerData.name},\n\nYou have been assigned to a new training session: "${title}" scheduled for ${date} at ${location}.\n\nBest regards,\nTraining Team`,
          `<h3>Hello ${trainerData.name},</h3><p>You have been assigned to a new training session: <strong>"${title}"</strong>.</p><ul><li><strong>Date:</strong> ${date}</li><li><strong>Location:</strong> ${location}</li></ul><p>Best regards,<br>Training Team</p>`
        );
      }

      res.status(201).json({ id: trainingId });
    } catch (error) {
      console.error("Create training error:", error);
      res.status(500).json({ error: "Failed to create training" });
    }
  });

  app.put("/api/trainings/:id", (req, res) => {
    const { title, description, trainer_id, date, end_date, location, category_ids } = req.body;
    const trainingId = req.params.id;
    
    // Get old training to check for changes
    const oldTraining = db.prepare("SELECT * FROM trainings WHERE id = ?").get(trainingId);
    if (!oldTraining) return res.status(404).json({ error: "Not found" });

    const trainerData = db.prepare("SELECT name, email FROM trainers WHERE id = ?").get(trainer_id);
    const trainerName = trainerData?.name || "Unknown";

    const transaction = db.transaction(() => {
      const updateQuery = "UPDATE trainings SET title = ?, description = ?, trainer = ?, trainer_id = ?, date = ?, end_date = ?, location = ?, reminder_sent = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
      
      // Update only this training
      db.prepare(updateQuery).run(title, description, trainerName, trainer_id, date, end_date, location, trainingId);

      // Sync categories
      db.prepare("DELETE FROM training_categories WHERE training_id = ?").run(trainingId);
      if (category_ids && Array.isArray(category_ids)) {
        const insertCategory = db.prepare("INSERT INTO training_categories (training_id, category_id) VALUES (?, ?)");
        for (const catId of category_ids) {
          insertCategory.run(trainingId, catId);
        }
      }
    });

    transaction();

    // Send notification if trainer changed
    if (oldTraining && oldTraining.trainer_id !== parseInt(trainer_id as string)) {
      if (trainerData && trainerData.email) {
        sendEmail(
          trainerData.email,
          `New Training Assignment: ${title}`,
          `Hello ${trainerData.name},\n\nYou have been assigned to a training session: "${title}" scheduled for ${date} at ${location}.\n\nBest regards,\nTraining Team`,
          `<h3>Hello ${trainerData.name},</h3><p>You have been assigned to a training session: <strong>"${title}"</strong>.</p><ul><li><strong>Date:</strong> ${date}</li><li><strong>Location:</strong> ${location}</li></ul><p>Best regards,<br>Training Team</p>`
        );
      }
    }

    res.json({ success: true });
  });

  // DELETE /api/trainings/:id (Destroy)
  app.delete("/api/trainings/:id", (req, res) => {
    const trainingId = req.params.id;

    const training = db.prepare("SELECT id FROM trainings WHERE id = ?").get(trainingId);
    if (!training) return res.status(404).json({ error: "Not found" });

    db.prepare("DELETE FROM trainings WHERE id = ?").run(trainingId);
    
    res.json({ success: true });
  });

  // --- ATTENDANCE ROUTES ---
  app.get("/api/trainings/:id/attendance", (req, res) => {
    const attendance = db.prepare("SELECT * FROM attendance WHERE training_id = ? ORDER BY created_at DESC").all(req.params.id);
    res.json(attendance);
  });

  app.post("/api/trainings/:id/attendance", (req, res) => {
    const { name, email, status } = req.body;
    const trainingId = req.params.id;
    
    try {
      const info = db.prepare(
        "INSERT INTO attendance (training_id, name, email, status) VALUES (?, ?, ?, ?)"
      ).run(trainingId, name, email, status || 'Present');
      
      res.status(201).json({ id: info.lastInsertRowid });
    } catch (error) {
      res.status(500).json({ error: "Failed to record attendance" });
    }
  });

  app.delete("/api/attendance/:id", (req, res) => {
    const result = db.prepare("DELETE FROM attendance WHERE id = ?").run(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  });

  // --- FEEDBACK ROUTES ---
  app.get("/api/trainings/:id/feedback", (req, res) => {
    const trainingId = req.params.id;
    try {
      const feedback = db.prepare(`
        SELECT f.*, a.name as participant_name 
        FROM feedback f
        LEFT JOIN attendance a ON f.attendance_id = a.id
        WHERE f.training_id = ?
        ORDER BY f.created_at DESC
      `).all(trainingId);
      res.json(feedback);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch feedback." });
    }
  });

  app.post("/api/trainings/:id/feedback", (req, res) => {
    const trainingId = req.params.id;
    const { attendance_id, rating, comment } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Invalid rating. Must be between 1 and 5." });
    }

    try {
      db.prepare("INSERT INTO feedback (training_id, attendance_id, rating, comment) VALUES (?, ?, ?, ?)")
        .run(trainingId, attendance_id || null, rating, comment || "");
      
      // Send notification to trainer about new feedback
      const trainingData = db.prepare(`
        SELECT t.title, tr.name, tr.email 
        FROM trainings t
        JOIN trainers tr ON t.trainer_id = tr.id
        WHERE t.id = ?
      `).get(trainingId) as any;

      if (trainingData && trainingData.email) {
        sendEmail(
          trainingData.email,
          `New Feedback for Session: ${trainingData.title}`,
          `Hello ${trainingData.name},\n\nA new feedback has been submitted for your training session "${trainingData.title}".\n\nRating: ${rating}/5\nComment: ${comment || "No comment provided."}\n\nBest regards,\nTraining Team`,
          `<h3>Hello ${trainingData.name},</h3><p>A new feedback has been submitted for your training session <strong>"${trainingData.title}"</strong>.</p><p><strong>Rating:</strong> ${rating}/5<br><strong>Comment:</strong> ${comment || "No comment provided."}</p><p>Best regards,<br>Training Team</p>`
        );
      }

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to submit feedback." });
    }
  });

  // --- STATS ROUTE ---
  app.get("/api/stats", (req, res) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const totalTrainings = db.prepare("SELECT COUNT(*) as count FROM trainings").get().count;
      const upcomingTrainings = db.prepare("SELECT COUNT(*) as count FROM trainings WHERE date >= ?").get(today).count;
      const completedTrainings = db.prepare("SELECT COUNT(*) as count FROM trainings WHERE date < ?").get(today).count;
      const averageRating = db.prepare("SELECT AVG(rating) as avg_rating FROM feedback").get().avg_rating || 0;
      
      const trainerWorkload = db.prepare(`
        SELECT t.name as name, COUNT(tr.id) as count 
        FROM trainers t
        LEFT JOIN trainings tr ON t.id = tr.trainer_id
        GROUP BY t.id
        ORDER BY count DESC
      `).all();

      const categoryDistribution = db.prepare(`
        SELECT c.name as name, COUNT(tc.training_id) as count 
        FROM categories c
        LEFT JOIN training_categories tc ON c.id = tc.category_id
        GROUP BY c.id
        ORDER BY count DESC
      `).all();


      res.json({
        totalTrainings,
        upcomingTrainings,
        completedTrainings,
        averageRating,
        trainerWorkload,
        categoryDistribution
      });
    } catch (error) {
      console.error("Stats error:", error);
      res.status(500).json({ error: "Failed to fetch stats." });
    }
  });

  // Global Error Handler
  app.use((err: any, req: any, res: any, next: any) => {
    console.error("Unhandled Error:", err);
    res.status(500).json({ error: "An unexpected error occurred on the server." });
  });

  // --- VITE MIDDLEWARE ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Training System running at http://localhost:${PORT}`);
    
    // Start the reminder check every hour
    setInterval(checkReminders, 1000 * 60 * 60);
    // Also run an initial check
    checkReminders();
  });
}

startServer().catch(err => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
