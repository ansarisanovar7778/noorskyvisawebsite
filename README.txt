SETUP — do not overwrite your live deployment until tested.
1. Back up your GitHub repository. Copy existing logo, wallpaper, favicon, flags and other static assets into public/ alongside the supplied index.html. They were not included in the uploaded HTML.
2. Create Cloudflare D1 database noorsky-blog. Copy its ID into wrangler.toml. Confirm Worker name matches your existing deployment, or test using a separate Worker first.
3. With Node.js installed, run from this folder:
   npx wrangler login
   npx wrangler d1 execute noorsky-blog --remote --file=schema.sql
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler deploy
Choose a long unique ASCII password. Admin username: admin. Use HTTPS only. Browser Basic Auth may cache credentials; use a private browser window on shared devices.
4. Open /admin, create a draft, verify source and publish. Check /blog and homepage on another device. Test fee update. Existing custom domain may need to be attached to the deployed Worker if using a new Worker.
AI draft generation requires Workers AI availability and quota; model availability may change. No automatic news scraping, scheduled drafting, image upload or automatic sitemap included. Existing WhatsApp number preserved from uploaded file. No live deployment or cloud integration test performed.
