# Firebase CMS

A small Firebase-backed content management system for managing user profiles, posts, and shared tags.

## Pages

- `index.html` - Email/password login or guest access
- `dashboard.html` - Profile and post management for admins; guests can view all posts
- `seed.html` - Loads sample tags and a demo post

Guests can browse posts without signing in. Profile editing, post creation and editing, and tag management are admin-only.

Firebase Authentication persists the signed-in session in the browser using its default persistence.

## Run locally

Serve the folder with a local HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/firebase-cms/index.html`.
