import {
  get,
  onValue,
  push,
  ref,
  remove,
  set,
  update
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";
import {
  getDownloadURL,
  ref as storageRef,
  uploadBytes
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";
import { database, storage } from "./firebase-config.js";

export function getProfile(uid) {
  return get(ref(database, `users/${uid}`));
}

export function saveProfile(uid, profile) {
  return set(ref(database, `users/${uid}`), profile);
}

export async function uploadProfileImage(uid, file) {
  const imageRef = storageRef(storage, `profile-images/${uid}/avatar`);
  await uploadBytes(imageRef, file, { contentType: file.type });
  return getDownloadURL(imageRef);
}

export function watchPosts(uid, callback, errorCallback) {
  return onValue(ref(database, `posts/${uid}`), callback, errorCallback);
}

export function watchAllPosts(callback, errorCallback) {
  return onValue(ref(database, "posts"), callback, errorCallback);
}

export function savePost(uid, postId, post) {
  if (postId) return update(ref(database, `posts/${uid}/${postId}`), post);
  return set(push(ref(database, `posts/${uid}`)), post);
}

export function deletePost(uid, postId) {
  return remove(ref(database, `posts/${uid}/${postId}`));
}

export function watchTags(kind, callback, errorCallback) {
  return onValue(ref(database, `${kind}Tags`), callback, errorCallback);
}

export function addTag(kind, uid, name) {
  return set(push(ref(database, `${kind}Tags`)), {
    name,
    createdBy: uid,
    createdAt: Date.now()
  });
}

export function deleteTag(kind, key) {
  return remove(ref(database, `${kind}Tags/${key}`));
}

export async function seedSampleData(uid) {
  const topicTags = {
    productivity: { name: "Productivity", createdBy: uid, createdAt: Date.now() },
    design: { name: "Design", createdBy: uid, createdAt: Date.now() },
    development: { name: "Development", createdBy: uid, createdAt: Date.now() }
  };
  const occupationTags = {
    students: { name: "Students", createdBy: uid, createdAt: Date.now() },
    designers: { name: "Designers", createdBy: uid, createdAt: Date.now() },
    developers: { name: "Developers", createdBy: uid, createdAt: Date.now() }
  };
  const posts = {
    demo: {
      title: "Start with one clear next step",
      body: "Break a large task into the smallest useful action, complete it, and use that momentum to continue.",
      topicTags: ["Productivity", "Development"],
      occupationTags: ["Students", "Developers"],
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
  };
  await update(ref(database), {
    topicTags,
    occupationTags,
    [`posts/${uid}`]: posts
  });
}
