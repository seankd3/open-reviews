import Database from 'better-sqlite3';
import { existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';

const DB_PATH = process.env.DATABASE_PATH || './data/reviews.db';

// Ensure data directory exists
const dataDir = dirname(DB_PATH);
if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
}

export const db = new Database(DB_PATH);

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    api_key TEXT UNIQUE NOT NULL,
    settings TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_id INTEGER REFERENCES sites(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT,
    body TEXT,
    author_name TEXT NOT NULL,
    author_email TEXT,
    verified_purchase INTEGER DEFAULT 0,
    status TEXT DEFAULT 'pending',
    spam_score REAL DEFAULT 0,
    source TEXT DEFAULT 'widget',
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    published_at DATETIME
  );

  CREATE TABLE IF NOT EXISTS site_stats (
    site_id INTEGER PRIMARY KEY REFERENCES sites(id) ON DELETE CASCADE,
    total_reviews INTEGER DEFAULT 0,
    average_rating REAL DEFAULT 0,
    rating_distribution TEXT DEFAULT '{"1":0,"2":0,"3":0,"4":0,"5":0}',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_reviews_site_status ON reviews(site_id, status);
  CREATE INDEX IF NOT EXISTS idx_reviews_site_created ON reviews(site_id, created_at DESC);
`);

// Create default site if none exists
const siteCount = db.prepare('SELECT COUNT(*) as count FROM sites').get();
if (siteCount.count === 0) {
  const apiKey = 'sk_' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  db.prepare('INSERT INTO sites (name, slug, api_key) VALUES (?, ?, ?)').run('My Business', 'default', apiKey);
  db.prepare('INSERT INTO site_stats (site_id) VALUES (1)').run();
  console.log(`Created default site with API key: ${apiKey}`);
}

export function getSite(slug) {
  return db.prepare('SELECT * FROM sites WHERE slug = ?').get(slug);
}

export function getReviews(siteId, status = 'approved', limit = 10, offset = 0) {
  return db.prepare(`
    SELECT id, rating, title, body, author_name, verified_purchase, created_at 
    FROM reviews 
    WHERE site_id = ? AND status = ?
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(siteId, status, limit, offset);
}

export function getAllReviews(siteId, limit = 50, offset = 0) {
  return db.prepare(`
    SELECT * FROM reviews 
    WHERE site_id = ?
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(siteId, limit, offset);
}

export function getStats(siteId) {
  return db.prepare('SELECT * FROM site_stats WHERE site_id = ?').get(siteId);
}

export function createReview(data) {
  const spamScore = calculateSpamScore(data);
  const status = spamScore > 0.7 ? 'spam' : spamScore > 0.4 ? 'pending' : 'approved';
  
  const result = db.prepare(`
    INSERT INTO reviews (site_id, rating, title, body, author_name, author_email, ip_address, spam_score, status, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.site_id, data.rating, data.title || null, data.body || null,
    data.author_name, data.author_email || null, data.ip_address || null,
    spamScore, status, status === 'approved' ? new Date().toISOString() : null
  );
  
  if (status === 'approved') {
    updateStats(data.site_id);
  }
  
  return { id: result.lastInsertRowid, status, spam_score: spamScore };
}

export function updateReviewStatus(reviewId, status) {
  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId);
  if (!review) return null;
  
  db.prepare('UPDATE reviews SET status = ?, published_at = ? WHERE id = ?')
    .run(status, status === 'approved' ? new Date().toISOString() : null, reviewId);
  
  updateStats(review.site_id);
  return { success: true };
}

export function deleteReview(reviewId) {
  const review = db.prepare('SELECT site_id FROM reviews WHERE id = ?').get(reviewId);
  if (!review) return null;
  
  db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
  updateStats(review.site_id);
  return { success: true };
}

function updateStats(siteId) {
  const stats = db.prepare(`
    SELECT 
      COUNT(*) as total,
      AVG(rating) as average,
      SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) as r1,
      SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) as r2,
      SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as r3,
      SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) as r4,
      SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as r5
    FROM reviews 
    WHERE site_id = ? AND status = 'approved'
  `).get(siteId);
  
  const distribution = JSON.stringify({
    "1": stats.r1 || 0, "2": stats.r2 || 0, "3": stats.r3 || 0,
    "4": stats.r4 || 0, "5": stats.r5 || 0
  });
  
  db.prepare(`
    INSERT OR REPLACE INTO site_stats (site_id, total_reviews, average_rating, rating_distribution, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
  `).run(siteId, stats.total, stats.average || 0, distribution);
}

function calculateSpamScore(review) {
  let score = 0;
  
  if (!review.body || review.body.length < 20) score += 0.2;
  if (review.body && review.body.length > 10 && review.body === review.body.toUpperCase()) score += 0.2;
  if (review.body && /https?:\/\//i.test(review.body)) score += 0.3;
  if (review.author_name && review.author_name.length < 2) score += 0.2;
  
  // Check for duplicate content
  const existing = db.prepare('SELECT COUNT(*) as count FROM reviews WHERE body = ? AND site_id = ?')
    .get(review.body, review.site_id);
  if (existing.count > 0) score += 0.5;
  
  return Math.min(1, Math.max(0, score));
}
