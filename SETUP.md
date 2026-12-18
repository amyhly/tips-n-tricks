# Setup

## Firebase

1. Create a Firebase project and register a web app.
2. Update `js/firebase-config.js` with the project's public web configuration.
3. Enable **Authentication > Sign-in method > Email/Password**.
4. Create staff accounts in **Authentication > Users**.
5. Create a Realtime Database and set `databaseURL` in `js/firebase-config.js`.
6. Create a Storage bucket for profile images.

## Realtime Database rules

Posts, including their author email addresses, are publicly readable so guests can browse them; only the signed-in owner can write to their posts.

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid"
      }
    },
    "posts": {
      ".read": true,
      "$uid": {
        ".write": "auth != null && auth.uid === $uid"
      }
    },
    "topicTags": {
      ".read": "auth != null",
      ".write": "auth != null"
    },
    "occupationTags": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}
```

## Storage rules

```text
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /profile-images/{userId}/{fileName} {
      allow read: if request.auth != null;
      allow write: if request.auth != null
        && request.auth.uid == userId
        && request.resource.size < 5 * 1024 * 1024
        && request.resource.contentType.matches('image/.*');
    }
  }
}
```
