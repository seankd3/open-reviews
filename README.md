# ⭐ OpenReviews

**Self-hosted review system. Own your reviews. Stop paying Trustpilot.**

<p align="center">
  <a href="https://github.com/sponsors/Sean-Kenneth-Doherty">💝 Sponsor</a> •
  <a href="https://buy.stripe.com/test_xxx">💰 Pay What You Want</a>
</p>

> **Free & Open Source** - This project is MIT licensed and always will be.  
> If it saves you money (Trustpilot charges $299/mo), consider paying what you think it's worth.

Trustpilot charges $299/mo to embed reviews YOUR customers wrote. That's insane.

OpenReviews is a free, self-hosted alternative you can deploy in one command.

## Quick Start

### Option 1: Docker (Recommended)

```bash
git clone https://github.com/yourname/openreviews
cd openreviews
docker compose up -d
```

Visit http://localhost:3000

### Option 2: Node.js

```bash
git clone https://github.com/yourname/openreviews
cd openreviews
npm install
npm run dev
```

## Configuration

Environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Server port |
| `ADMIN_PASSWORD` | admin | Admin panel password |
| `DATABASE_PATH` | ./data/reviews.db | SQLite database path |

## Embed the Widget

Add this to your website:

```html
<div id="openreviews" data-site="default"></div>
<script src="https://your-server.com/widget.js"></script>
```

### Widget Options

```html
<div id="openreviews"
  data-site="default"
  data-theme="light"           <!-- light | dark -->
  data-limit="5"               <!-- number of reviews to show -->
  data-show-form="true"        <!-- show write review button -->
  data-primary-color="#667eea" <!-- brand color -->
></div>
```

## API

### Submit a Review

```bash
curl -X POST http://localhost:3000/api/v1/reviews \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "default",
    "rating": 5,
    "title": "Amazing!",
    "body": "Best product ever.",
    "author_name": "John D.",
    "author_email": "john@example.com"
  }'
```

### Get Widget Data

```bash
curl http://localhost:3000/api/v1/widget/default
```

## Admin Panel

Visit `/admin` and login with your `ADMIN_PASSWORD`.

Features:
- View all reviews (filter by status)
- Approve/reject pending reviews
- Delete spam

## Features

- ✅ Embeddable widget (vanilla JS, Shadow DOM)
- ✅ Star ratings with distribution
- ✅ Spam detection (length, duplicates, links)
- ✅ Admin approval workflow
- ✅ SQLite database (zero config)
- ✅ Docker deployment
- ✅ Dark mode support
- ✅ Mobile responsive

## Roadmap

- [ ] Email verification
- [ ] Review request emails
- [ ] Import from Trustpilot/Google
- [ ] Multi-site support
- [ ] QR code generation
- [ ] Webhooks

## License

MIT - Do whatever you want. Just don't lock people into monthly fees for their own data.

## 💝 Support

This is free software. If it's useful to you, consider:

- ⭐ **Star this repo** - helps others find it
- 💰 **[Pay what you want](https://buy.stripe.com/test_xxx)** - if it saves you $299/mo, maybe throw $20 my way?
- 🐛 **Report bugs** - open an issue
- 🔧 **Contribute** - PRs welcome

---

*Your customers wrote those reviews. You should own them.*
