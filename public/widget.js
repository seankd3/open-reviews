(function() {
  'use strict';
  
  const container = document.getElementById('openreviews');
  if (!container) return console.error('OpenReviews: No container found');
  
  const slug = container.dataset.site || 'default';
  const theme = container.dataset.theme || 'light';
  const limit = parseInt(container.dataset.limit || '5');
  const showForm = container.dataset.showForm !== 'false';
  const primaryColor = container.dataset.primaryColor || '#667eea';
  const apiBase = container.dataset.api || new URL(document.currentScript?.src || '').origin;
  
  // Create shadow DOM
  const shadow = container.attachShadow({ mode: 'open' });
  
  const styles = `
    :host { display: block; font-family: system-ui, -apple-system, sans-serif; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    .or-widget { background: ${theme === 'dark' ? '#1a1a1a' : '#fff'}; color: ${theme === 'dark' ? '#fff' : '#1a1a1a'}; border-radius: 12px; padding: 1.5rem; border: 1px solid ${theme === 'dark' ? '#333' : '#e5e5e5'}; }
    .or-header { text-align: center; margin-bottom: 1.5rem; }
    .or-rating { font-size: 2rem; color: #fbbf24; }
    .or-average { font-size: 1.5rem; font-weight: bold; margin: 0.5rem 0; }
    .or-count { color: ${theme === 'dark' ? '#999' : '#666'}; font-size: 0.875rem; }
    .or-bars { margin: 1rem 0; }
    .or-bar { display: flex; align-items: center; gap: 0.5rem; margin: 0.25rem 0; font-size: 0.8rem; }
    .or-bar-fill { flex: 1; height: 8px; background: ${theme === 'dark' ? '#333' : '#e5e5e5'}; border-radius: 4px; overflow: hidden; }
    .or-bar-inner { height: 100%; background: ${primaryColor}; border-radius: 4px; }
    .or-btn { display: inline-block; background: ${primaryColor}; color: white; padding: 0.75rem 1.5rem; border-radius: 8px; border: none; cursor: pointer; font-size: 1rem; font-weight: 500; margin-top: 1rem; }
    .or-btn:hover { opacity: 0.9; }
    .or-reviews { margin-top: 1.5rem; border-top: 1px solid ${theme === 'dark' ? '#333' : '#e5e5e5'}; }
    .or-review { padding: 1rem 0; border-bottom: 1px solid ${theme === 'dark' ? '#333' : '#e5e5e5'}; }
    .or-review:last-child { border: none; }
    .or-review-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
    .or-review-stars { color: #fbbf24; }
    .or-review-meta { color: ${theme === 'dark' ? '#999' : '#666'}; font-size: 0.8rem; }
    .or-review-title { font-weight: 600; margin-bottom: 0.25rem; }
    .or-review-body { color: ${theme === 'dark' ? '#ccc' : '#444'}; font-size: 0.9rem; }
    .or-verified { color: #10b981; font-size: 0.75rem; }
    .or-modal { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 10000; }
    .or-modal-content { background: ${theme === 'dark' ? '#1a1a1a' : '#fff'}; border-radius: 12px; padding: 2rem; max-width: 500px; width: 90%; max-height: 90vh; overflow-y: auto; }
    .or-modal h3 { margin-bottom: 1rem; }
    .or-form-group { margin-bottom: 1rem; }
    .or-form-group label { display: block; margin-bottom: 0.25rem; font-weight: 500; }
    .or-form-group input, .or-form-group textarea { width: 100%; padding: 0.75rem; border: 1px solid ${theme === 'dark' ? '#333' : '#ddd'}; border-radius: 6px; font-size: 1rem; background: ${theme === 'dark' ? '#222' : '#fff'}; color: ${theme === 'dark' ? '#fff' : '#1a1a1a'}; }
    .or-star-input { display: flex; gap: 0.5rem; font-size: 2rem; cursor: pointer; }
    .or-star-input span { color: ${theme === 'dark' ? '#333' : '#ddd'}; transition: color 0.1s; }
    .or-star-input span.active, .or-star-input span:hover { color: #fbbf24; }
    .or-close { position: absolute; top: 1rem; right: 1rem; background: none; border: none; font-size: 1.5rem; cursor: pointer; color: ${theme === 'dark' ? '#999' : '#666'}; }
    .or-success { text-align: center; padding: 2rem; }
    .or-success-icon { font-size: 3rem; margin-bottom: 1rem; }
  `;
  
  async function load() {
    try {
      const res = await fetch(`${apiBase}/api/v1/widget/${slug}?limit=${limit}`);
      const data = await res.json();
      render(data);
    } catch (e) {
      shadow.innerHTML = '<p style="color:red">Failed to load reviews</p>';
      console.error('OpenReviews:', e);
    }
  }
  
  function render(data) {
    const { stats, reviews, site } = data;
    const total = stats.total || 0;
    const avg = stats.average || 0;
    const dist = stats.distribution || {};
    
    shadow.innerHTML = `
      <style>${styles}</style>
      <div class="or-widget">
        <div class="or-header">
          <div class="or-rating">${'★'.repeat(Math.round(avg))}${'☆'.repeat(5 - Math.round(avg))}</div>
          <div class="or-average">${avg.toFixed(1)} out of 5</div>
          <div class="or-count">Based on ${total} review${total !== 1 ? 's' : ''}</div>
          <div class="or-bars">
            ${[5,4,3,2,1].map(n => {
              const count = dist[n] || 0;
              const pct = total > 0 ? (count / total * 100) : 0;
              return `<div class="or-bar"><span>${n}★</span><div class="or-bar-fill"><div class="or-bar-inner" style="width:${pct}%"></div></div><span>${count}</span></div>`;
            }).join('')}
          </div>
          ${showForm ? '<button class="or-btn" id="or-write-btn">Write a Review</button>' : ''}
        </div>
        <div class="or-reviews">
          ${reviews.length === 0 ? '<p style="text-align:center;padding:1rem;color:#999">No reviews yet. Be the first!</p>' : ''}
          ${reviews.map(r => `
            <div class="or-review">
              <div class="or-review-header">
                <span class="or-review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span>
                <span class="or-review-meta">${r.author} ${r.verified ? '<span class="or-verified">✓ Verified</span>' : ''} · ${timeAgo(r.created_at)}</span>
              </div>
              ${r.title ? `<div class="or-review-title">${escapeHtml(r.title)}</div>` : ''}
              ${r.body ? `<div class="or-review-body">${escapeHtml(r.body)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
    
    if (showForm) {
      shadow.getElementById('or-write-btn')?.addEventListener('click', openModal);
    }
  }
  
  function openModal() {
    const modal = document.createElement('div');
    modal.className = 'or-modal';
    modal.innerHTML = `
      <style>${styles}</style>
      <div class="or-modal-content" style="position:relative">
        <button class="or-close" id="or-close">&times;</button>
        <h3>Write a Review</h3>
        <form id="or-review-form">
          <div class="or-form-group">
            <label>Rating</label>
            <div class="or-star-input" id="or-stars">
              ${[1,2,3,4,5].map(n => `<span data-value="${n}">☆</span>`).join('')}
            </div>
            <input type="hidden" name="rating" id="or-rating" required>
          </div>
          <div class="or-form-group">
            <label>Your Name</label>
            <input type="text" name="author_name" required placeholder="John D.">
          </div>
          <div class="or-form-group">
            <label>Email (optional)</label>
            <input type="email" name="author_email" placeholder="john@example.com">
          </div>
          <div class="or-form-group">
            <label>Title (optional)</label>
            <input type="text" name="title" placeholder="Great experience!">
          </div>
          <div class="or-form-group">
            <label>Your Review</label>
            <textarea name="body" rows="4" placeholder="Tell us about your experience..."></textarea>
          </div>
          <button type="submit" class="or-btn" style="width:100%">Submit Review</button>
        </form>
      </div>
    `;
    
    shadow.appendChild(modal);
    
    let selectedRating = 0;
    const stars = modal.querySelectorAll('.or-star-input span');
    stars.forEach(star => {
      star.addEventListener('click', () => {
        selectedRating = parseInt(star.dataset.value);
        modal.querySelector('#or-rating').value = selectedRating;
        stars.forEach((s, i) => {
          s.textContent = i < selectedRating ? '★' : '☆';
          s.classList.toggle('active', i < selectedRating);
        });
      });
      star.addEventListener('mouseenter', () => {
        const val = parseInt(star.dataset.value);
        stars.forEach((s, i) => s.textContent = i < val ? '★' : '☆');
      });
      star.addEventListener('mouseleave', () => {
        stars.forEach((s, i) => s.textContent = i < selectedRating ? '★' : '☆');
      });
    });
    
    modal.querySelector('#or-close').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    
    modal.querySelector('#or-review-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const data = {
        slug,
        rating: parseInt(form.rating.value),
        author_name: form.author_name.value,
        author_email: form.author_email.value || undefined,
        title: form.title.value || undefined,
        body: form.body.value || undefined
      };
      
      if (!data.rating) return alert('Please select a rating');
      
      try {
        const res = await fetch(`${apiBase}/api/v1/reviews`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        const result = await res.json();
        
        modal.querySelector('.or-modal-content').innerHTML = `
          <div class="or-success">
            <div class="or-success-icon">✓</div>
            <h3>Thank you!</h3>
            <p>${result.message || 'Your review has been submitted.'}</p>
            <button class="or-btn" id="or-done">Done</button>
          </div>
        `;
        modal.querySelector('#or-done').addEventListener('click', () => {
          modal.remove();
          load(); // Refresh
        });
      } catch (err) {
        alert('Failed to submit review. Please try again.');
      }
    });
  }
  
  function timeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    const intervals = [
      [31536000, 'year'], [2592000, 'month'], [86400, 'day'],
      [3600, 'hour'], [60, 'minute'], [1, 'second']
    ];
    for (const [secs, name] of intervals) {
      const count = Math.floor(seconds / secs);
      if (count >= 1) return `${count} ${name}${count > 1 ? 's' : ''} ago`;
    }
    return 'just now';
  }
  
  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  
  load();
})();
