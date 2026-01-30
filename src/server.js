import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { readFileSync, existsSync } from 'fs';
import * as db from './db.js';

const app = new Hono();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin';

// CORS for widget
app.use('/api/*', cors());

// Static files
app.get('/widget.js', (c) => {
  const widgetPath = './public/widget.js';
  if (existsSync(widgetPath)) {
    c.header('Content-Type', 'application/javascript');
    return c.body(readFileSync(widgetPath, 'utf-8'));
  }
  return c.text('Widget not found', 404);
});

app.get('/widget.css', (c) => {
  const cssPath = './public/widget.css';
  if (existsSync(cssPath)) {
    c.header('Content-Type', 'text/css');
    return c.body(readFileSync(cssPath, 'utf-8'));
  }
  return c.text('CSS not found', 404);
});

// ============ API Routes ============

// Widget data endpoint (public, cached)
app.get('/api/v1/widget/:slug', (c) => {
  const { slug } = c.req.param();
  const limit = parseInt(c.req.query('limit') || '5');
  
  const site = db.getSite(slug);
  if (!site) return c.json({ error: 'Site not found' }, 404);
  
  const stats = db.getStats(site.id);
  const reviews = db.getReviews(site.id, 'approved', limit);
  
  c.header('Cache-Control', 'public, max-age=60');
  return c.json({
    site: { name: site.name, slug: site.slug },
    stats: {
      total: stats?.total_reviews || 0,
      average: parseFloat((stats?.average_rating || 0).toFixed(1)),
      distribution: JSON.parse(stats?.rating_distribution || '{}')
    },
    reviews: reviews.map(r => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      author: r.author_name,
      verified: !!r.verified_purchase,
      created_at: r.created_at
    }))
  });
});

// Submit review (public)
app.post('/api/v1/reviews', async (c) => {
  const body = await c.req.json();
  const { slug, rating, title, body: reviewBody, author_name, author_email } = body;
  
  if (!slug || !rating || !author_name) {
    return c.json({ error: 'Missing required fields: slug, rating, author_name' }, 400);
  }
  
  if (rating < 1 || rating > 5) {
    return c.json({ error: 'Rating must be between 1 and 5' }, 400);
  }
  
  const site = db.getSite(slug);
  if (!site) return c.json({ error: 'Site not found' }, 404);
  
  const ip = c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown';
  
  const result = db.createReview({
    site_id: site.id,
    rating,
    title,
    body: reviewBody,
    author_name,
    author_email,
    ip_address: ip
  });
  
  return c.json({
    success: true,
    review_id: result.id,
    status: result.status,
    message: result.status === 'approved' 
      ? 'Thank you for your review!' 
      : 'Thank you! Your review is pending approval.'
  });
});

// ============ Admin Routes ============

const requireAuth = async (c, next) => {
  const auth = c.req.header('Authorization');
  if (auth !== `Bearer ${ADMIN_PASSWORD}`) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await next();
};

// Admin: List all reviews
app.get('/api/admin/reviews', requireAuth, (c) => {
  const status = c.req.query('status');
  const site = db.getSite('default');
  
  let reviews;
  if (status) {
    reviews = db.getReviews(site.id, status, 100);
  } else {
    reviews = db.getAllReviews(site.id, 100);
  }
  
  return c.json({ reviews });
});

// Admin: Update review status
app.patch('/api/admin/reviews/:id', requireAuth, async (c) => {
  const { id } = c.req.param();
  const { status } = await c.req.json();
  
  if (!['approved', 'rejected', 'pending', 'spam'].includes(status)) {
    return c.json({ error: 'Invalid status' }, 400);
  }
  
  const result = db.updateReviewStatus(parseInt(id), status);
  if (!result) return c.json({ error: 'Review not found' }, 404);
  
  return c.json({ success: true });
});

// Admin: Delete review
app.delete('/api/admin/reviews/:id', requireAuth, (c) => {
  const { id } = c.req.param();
  const result = db.deleteReview(parseInt(id));
  if (!result) return c.json({ error: 'Review not found' }, 404);
  return c.json({ success: true });
});

// Admin: Get site info
app.get('/api/admin/site', requireAuth, (c) => {
  const site = db.getSite('default');
  const stats = db.getStats(site.id);
  return c.json({ site, stats });
});

// ============ Admin UI ============

app.get('/admin', (c) => {
  return c.html(ADMIN_HTML);
});

app.get('/', (c) => {
  return c.html(HOME_HTML);
});

// Start server
serve({ fetch: app.fetch, port: PORT });
console.log(`🚀 OpenReviews running at http://localhost:${PORT}`);
console.log(`📊 Admin panel: http://localhost:${PORT}/admin`);

// ============ HTML Templates ============

const HOME_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OpenReviews - Own Your Reviews</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #1a1a1a; }
    .container { max-width: 800px; margin: 0 auto; padding: 2rem; }
    h1 { font-size: 2.5rem; margin-bottom: 0.5rem; }
    .tagline { font-size: 1.25rem; color: #666; margin-bottom: 2rem; }
    .hero { text-align: center; padding: 4rem 2rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; }
    .hero h1, .hero .tagline { color: white; }
    code { background: #f4f4f4; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.9em; }
    pre { background: #1a1a1a; color: #fff; padding: 1rem; border-radius: 8px; overflow-x: auto; margin: 1rem 0; }
    .section { padding: 3rem 0; border-bottom: 1px solid #eee; }
    .btn { display: inline-block; background: #667eea; color: white; padding: 0.75rem 1.5rem; border-radius: 8px; text-decoration: none; font-weight: 500; }
    .btn:hover { background: #5a6fd6; }
  </style>
</head>
<body>
  <div class="hero">
    <h1>⭐ OpenReviews</h1>
    <p class="tagline">Own your reviews. Stop paying Trustpilot.</p>
    <a href="/admin" class="btn">Admin Panel →</a>
  </div>
  <div class="container">
    <div class="section">
      <h2>Quick Start</h2>
      <p>Embed the widget on your site:</p>
      <pre>&lt;div id="openreviews" data-site="default"&gt;&lt;/div&gt;
&lt;script src="${'http://localhost:' + PORT}/widget.js"&gt;&lt;/script&gt;</pre>
    </div>
    <div class="section">
      <h2>Demo Widget</h2>
      <div id="openreviews" data-site="default"></div>
      <script src="/widget.js"></script>
    </div>
  </div>
</body>
</html>`;

const ADMIN_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OpenReviews Admin</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; background: #f5f5f5; }
    .container { max-width: 1000px; margin: 0 auto; padding: 2rem; }
    h1 { margin-bottom: 1rem; }
    .card { background: white; border-radius: 12px; padding: 1.5rem; margin-bottom: 1rem; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
    .stat { text-align: center; }
    .stat-value { font-size: 2rem; font-weight: bold; color: #667eea; }
    .stat-label { color: #666; font-size: 0.875rem; }
    .review { border-bottom: 1px solid #eee; padding: 1rem 0; }
    .review:last-child { border: none; }
    .review-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
    .stars { color: #fbbf24; }
    .status { padding: 0.25rem 0.5rem; border-radius: 4px; font-size: 0.75rem; font-weight: 500; }
    .status-approved { background: #d1fae5; color: #065f46; }
    .status-pending { background: #fef3c7; color: #92400e; }
    .status-rejected { background: #fee2e2; color: #991b1b; }
    .status-spam { background: #f3f4f6; color: #6b7280; }
    .actions { display: flex; gap: 0.5rem; }
    .btn { padding: 0.5rem 1rem; border: none; border-radius: 6px; cursor: pointer; font-size: 0.875rem; }
    .btn-approve { background: #10b981; color: white; }
    .btn-reject { background: #ef4444; color: white; }
    .btn-delete { background: #6b7280; color: white; }
    .login-form { max-width: 300px; margin: 4rem auto; }
    .login-form input { width: 100%; padding: 0.75rem; margin-bottom: 1rem; border: 1px solid #ddd; border-radius: 6px; }
    .login-form button { width: 100%; padding: 0.75rem; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; }
    .filter-bar { margin-bottom: 1rem; }
    .filter-bar select { padding: 0.5rem; border-radius: 6px; border: 1px solid #ddd; }
    .author { font-weight: 500; }
    .date { color: #999; font-size: 0.875rem; }
    .review-body { margin-top: 0.5rem; color: #444; }
  </style>
</head>
<body>
  <div class="container">
    <div id="login-view" class="login-form card">
      <h2>Admin Login</h2><br>
      <input type="password" id="password" placeholder="Password" onkeypress="if(event.key==='Enter')login()">
      <button onclick="login()">Login</button>
    </div>
    
    <div id="admin-view" style="display:none">
      <h1>⭐ OpenReviews Admin</h1>
      
      <div class="stats card">
        <div class="stat"><div class="stat-value" id="stat-total">-</div><div class="stat-label">Total Reviews</div></div>
        <div class="stat"><div class="stat-value" id="stat-avg">-</div><div class="stat-label">Average Rating</div></div>
        <div class="stat"><div class="stat-value" id="stat-pending">-</div><div class="stat-label">Pending</div></div>
      </div>
      
      <div class="card">
        <div class="filter-bar">
          <select id="status-filter" onchange="loadReviews()">
            <option value="">All Reviews</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="spam">Spam</option>
          </select>
        </div>
        <div id="reviews-list"></div>
      </div>
    </div>
  </div>
  
  <script>
    let token = localStorage.getItem('or_token');
    
    function login() {
      token = document.getElementById('password').value;
      localStorage.setItem('or_token', token);
      checkAuth();
    }
    
    async function checkAuth() {
      try {
        const res = await fetch('/api/admin/site', { headers: { Authorization: 'Bearer ' + token }});
        if (res.ok) {
          document.getElementById('login-view').style.display = 'none';
          document.getElementById('admin-view').style.display = 'block';
          loadStats();
          loadReviews();
        }
      } catch(e) {}
    }
    
    async function loadStats() {
      const res = await fetch('/api/admin/site', { headers: { Authorization: 'Bearer ' + token }});
      const { stats } = await res.json();
      document.getElementById('stat-total').textContent = stats?.total_reviews || 0;
      document.getElementById('stat-avg').textContent = (stats?.average_rating || 0).toFixed(1);
      
      const pendingRes = await fetch('/api/admin/reviews?status=pending', { headers: { Authorization: 'Bearer ' + token }});
      const { reviews } = await pendingRes.json();
      document.getElementById('stat-pending').textContent = reviews.length;
    }
    
    async function loadReviews() {
      const status = document.getElementById('status-filter').value;
      const url = '/api/admin/reviews' + (status ? '?status=' + status : '');
      const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token }});
      const { reviews } = await res.json();
      
      const list = document.getElementById('reviews-list');
      list.innerHTML = reviews.map(r => \`
        <div class="review" id="review-\${r.id}">
          <div class="review-header">
            <div>
              <span class="stars">\${'★'.repeat(r.rating)}\${'☆'.repeat(5-r.rating)}</span>
              <span class="author">\${r.author_name}</span>
              <span class="date">\${new Date(r.created_at).toLocaleDateString()}</span>
            </div>
            <div>
              <span class="status status-\${r.status}">\${r.status}</span>
            </div>
          </div>
          \${r.title ? '<strong>' + r.title + '</strong>' : ''}
          <div class="review-body">\${r.body || '<em>No comment</em>'}</div>
          <div class="actions" style="margin-top:0.5rem">
            \${r.status !== 'approved' ? '<button class="btn btn-approve" onclick="updateStatus('+r.id+',\\'approved\\')">Approve</button>' : ''}
            \${r.status !== 'rejected' ? '<button class="btn btn-reject" onclick="updateStatus('+r.id+',\\'rejected\\')">Reject</button>' : ''}
            <button class="btn btn-delete" onclick="deleteReview(\${r.id})">Delete</button>
          </div>
        </div>
      \`).join('') || '<p>No reviews found.</p>';
    }
    
    async function updateStatus(id, status) {
      await fetch('/api/admin/reviews/' + id, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      loadStats();
      loadReviews();
    }
    
    async function deleteReview(id) {
      if (!confirm('Delete this review?')) return;
      await fetch('/api/admin/reviews/' + id, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + token }
      });
      loadStats();
      loadReviews();
    }
    
    if (token) checkAuth();
  </script>
</body>
</html>`;
