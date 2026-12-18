# Features and architecture

## Features

- Firebase Email/Password authentication
- Protected dashboard and seed pages
- User profile editing
- Profile image uploads through Firebase Storage
- Create, edit, and delete posts
- Shared topic and occupation tag management
- Sample data loader

## Architecture

- `js/firebase-config.js` initializes Firebase and exports the app services.
- `js/auth.js` contains authentication operations.
- `js/db.js` contains Realtime Database and Storage operations.
- `js/ui.js` manages page routing, DOM updates, forms, and rendering.
- `css/styles.css` contains the shared responsive interface styles.
