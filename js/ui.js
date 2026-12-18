import { isAuthConfigured, isDatabaseConfigured, auth } from "./firebase-config.js";
import { observeAuth, signIn, signOutUser, updateAuthProfile } from "./auth.js";
import {
  addTag,
  deletePost,
  deleteTag,
  getProfile,
  savePost,
  saveProfile,
  uploadProfileImage,
  watchAllPosts,
  watchPosts,
  watchTags
} from "./db.js";

const page = document.body.dataset.page;
const pageStatus = document.querySelector("#page-status") || document.querySelector("#seed-status");
const guestSessionKey = "tips-n-tricks-guest";
let activeUser;
let editingPostId = null;
let editingPost = null;
const tagCollections = { topic: [], occupation: [] };
const selectedPostTags = { topic: new Set(), occupation: new Set() };

function isGuestSession() {
  return sessionStorage.getItem(guestSessionKey) === "true";
}

export function showMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("is-error", isError);
  element.classList.toggle("is-success", Boolean(message) && !isError);
}

function reportError(error, element = pageStatus, prefix = "Something went wrong") {
  console.error(prefix, error);
  showMessage(element, `${prefix}: ${error.message || "Please try again."}`, true);
}

function makeElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDate(timestamp) {
  if (!Number.isFinite(timestamp)) return "Date not available";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(timestamp));
}

function createAvatarDataUrl(name) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 112 112"><rect width="112" height="112" rx="56" fill="#2285c9"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" fill="#fff">${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

async function loadProfile(user) {
  const snapshot = await getProfile(user.uid);
  const profile = snapshot.val() || {};
  const displayName = profile.displayName || user.displayName || user.email || "Tips n Tricks member";
  document.querySelector("#profile-name").textContent = displayName;
  document.querySelector("#profile-email").textContent = user.email || "";
  document.querySelector("#display-name").value = displayName;
  const avatar = document.querySelector("#profile-avatar");
  avatar.src = profile.photoURL || createAvatarDataUrl(displayName);
  avatar.alt = `${displayName}'s profile picture`;
  if (!snapshot.exists()) await saveProfile(user.uid, { displayName, photoURL: "" });
}

function setupProfileEditor(user) {
  const dialog = document.querySelector("#profile-dialog");
  document.querySelector("#edit-profile").addEventListener("click", () => dialog.showModal());
  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => dialog.close());
  });
  document.querySelector("#profile-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = document.querySelector("#profile-message");
    const displayName = form.elements.displayName.value.trim();
    const file = form.elements.profilePicture.files[0];
    if (!displayName) return showMessage(message, "Please enter a display name.", true);
    if (file && (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024)) {
      return showMessage(message, "Choose an image file smaller than 5 MB.", true);
    }
    const saveButton = form.querySelector('[type="submit"]');
    saveButton.disabled = true;
    showMessage(message, "Saving...");
    try {
      const existing = (await getProfile(user.uid)).val() || {};
      const photoURL = file ? await uploadProfileImage(user.uid, file) : existing.photoURL || "";
      await saveProfile(user.uid, { displayName, photoURL });
      await updateAuthProfile(user, displayName);
      document.querySelector("#profile-name").textContent = displayName;
      const avatar = document.querySelector("#profile-avatar");
      avatar.src = photoURL || createAvatarDataUrl(displayName);
      avatar.alt = `${displayName}'s profile picture`;
      showMessage(message, "Profile updated.");
      dialog.close();
    } catch (error) {
      reportError(error, message, "Couldn't update your profile");
    } finally {
      saveButton.disabled = false;
    }
  });
}

function appendTagGroup(container, label, values = []) {
  if (!values.length) return;
  const group = makeElement("div", "post-tag-group");
  group.append(makeElement("span", "tag-group-label", `${label}:`));
  values.forEach((value) => group.append(makeElement("span", "tag-pill", value)));
  container.append(group);
}

function renderPosts(snapshot) {
  const list = document.querySelector("#post-list");
  const empty = document.querySelector("#posts-empty");
  if (!list) return;
  const allPosts = snapshot.val() || {};
  const posts = (isGuestSession()
    ? Object.entries(allPosts).flatMap(([ownerUid, userPosts]) =>
      Object.entries(userPosts || {}).map(([key, post]) => ({ ...post, key, ownerUid })))
    : Object.entries(allPosts).map(([key, post]) => ({ ...post, key, ownerUid: activeUser.uid })))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  list.replaceChildren();
  empty.hidden = posts.length > 0;
  document.querySelector("#profile-post-count").textContent = isGuestSession() ? "0" : String(posts.length);

  posts.forEach((post) => {
    const card = makeElement("article", "panel post-card");
    const header = makeElement("div", "post-card-heading");
    const title = makeElement("h3", "post-title", post.title || "Untitled post");
    const date = makeElement("time", "post-date", formatDate(post.createdAt));
    if (Number.isFinite(post.createdAt)) date.dateTime = new Date(post.createdAt).toISOString();
    header.append(title, date);
    const authorEmail = post.authorEmail ||
      (post.ownerUid === activeUser?.uid ? activeUser?.email : "") ||
      "Email unavailable";
    card.append(
      header,
      makeElement("p", "muted", `By ${authorEmail}`),
      makeElement("p", "post-body", post.body || "")
    );
    const tags = makeElement("div", "post-tags");
    appendTagGroup(tags, "Topics", post.topicTags);
    appendTagGroup(tags, "For", post.occupationTags);
    if (tags.childElementCount) card.append(tags);

    if (!isGuestSession()) {
      const actions = makeElement("div", "post-actions");
      const editButton = makeElement("button", "text-button", "Edit");
      editButton.type = "button";
      editButton.addEventListener("click", () => openPostDialog(post));
      const deleteButton = makeElement("button", "text-button danger-text", "Delete");
      deleteButton.type = "button";
      deleteButton.addEventListener("click", async () => {
        if (!window.confirm(`Delete "${post.title || "this post"}"? This cannot be undone.`)) return;
        try {
          await deletePost(activeUser.uid, post.key);
        } catch (error) {
          reportError(error, pageStatus, "Couldn't delete the post");
        }
      });
      actions.append(editButton, deleteButton);
      card.append(actions);
    }
    list.append(card);
  });
}

function renderTagChoices(kind) {
  const container = document.querySelector(`#${kind}-choices`);
  if (!container) return;
  container.replaceChildren();
  const search = document.querySelector(`#${kind}-tag-search`).value.trim().toLocaleLowerCase();
  const matches = tagCollections[kind]
    .filter((tag) => tag.name.toLocaleLowerCase().includes(search))
    .slice(0, 4);
  const emptyMessage = document.querySelector(`#${kind}-no-tag-found`);
  emptyMessage.hidden = matches.length > 0;
  matches.forEach((tag) => {
    const label = makeElement("label", "choice-chip");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = `${kind}Tags`;
    checkbox.dataset.name = tag.name;
    const text = makeElement("span", "", tag.name);
    label.append(checkbox, text);
    container.append(label);
    checkbox.checked = selectedPostTags[kind].has(tag.name);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        selectedPostTags[kind].add(tag.name);
        document.querySelector(`#${kind}-tag-search`).value = "";
      } else {
        selectedPostTags[kind].delete(tag.name);
      }
      renderTagChoices(kind);
    });
  });
  renderSelectedPostTags(kind);
}

function renderSelectedPostTags(kind) {
  const container = document.querySelector(`#${kind}-selected-tags`);
  if (!container) return;
  container.replaceChildren();
  const selected = [...selectedPostTags[kind]];
  if (!selected.length) return;
  container.append(makeElement("span", "selected-tags-label", "Selected:"));
  selected.forEach((name) => {
    const removeButton = makeElement("button", "selected-tag-remove", `${name} (Remove)`);
    removeButton.type = "button";
    removeButton.setAttribute("aria-label", `Remove ${name} ${kind} tag`);
    removeButton.addEventListener("click", () => {
      selectedPostTags[kind].delete(name);
      renderTagChoices(kind);
    });
    container.append(removeButton);
  });
}

function renderManagedTags(kind) {
  const list = document.querySelector(`#${kind}-tag-list`);
  if (!list) return;
  list.replaceChildren();
  tagCollections[kind].forEach((tag) => {
    const item = makeElement("li", "managed-tag");
    const name = makeElement("span", "", tag.name);
    const removeButton = makeElement("button", "tag-delete", "Remove");
    removeButton.type = "button";
    removeButton.addEventListener("click", async () => {
      if (!window.confirm(`Remove the "${tag.name}" tag? Existing posts will keep their saved text.`)) return;
      try {
        await deleteTag(kind, tag.key);
      } catch (error) {
        reportError(error, pageStatus, "Couldn't remove the tag");
      }
    });
    item.append(name, removeButton);
    list.append(item);
  });
}

function openPostDialog(post = null) {
  editingPostId = post?.key || null;
  editingPost = post;
  const dialog = document.querySelector("#post-dialog");
  document.querySelector("#post-dialog-title").textContent = post ? "Edit post" : "Create a post";
  document.querySelector("#submit-post").textContent = post ? "Save changes" : "Publish post";
  document.querySelector("#post-title").value = post?.title || "";
  document.querySelector("#post-body").value = post?.body || "";
  for (const kind of ["topic", "occupation"]) {
    selectedPostTags[kind] = new Set(post?.[`${kind}Tags`] || []);
    document.querySelector(`#${kind}-tag-search`).value = "";
  }
  renderTagChoices("topic");
  renderTagChoices("occupation");
  showMessage(document.querySelector("#post-message"), "");
  dialog.showModal();
}

function setupPostEditor() {
  document.querySelector("#new-post").addEventListener("click", () => openPostDialog());
  document.querySelectorAll("[data-close-post]").forEach((button) => {
    button.addEventListener("click", () => document.querySelector("#post-dialog").close());
  });
  for (const kind of ["topic", "occupation"]) {
    document.querySelector(`#${kind}-tag-search`).addEventListener("input", () => renderTagChoices(kind));
  }
  document.querySelector("#post-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const topicTags = [...selectedPostTags.topic];
    const occupationTags = [...selectedPostTags.occupation];
    const message = document.querySelector("#post-message");
    if (!topicTags.length || !occupationTags.length) {
      return showMessage(message, "Choose at least one topic and one occupation tag.", true);
    }
    const submitButton = document.querySelector("#submit-post");
    submitButton.disabled = true;
    showMessage(message, "Saving...");
    const post = {
      title: form.elements.title.value.trim(),
      body: form.elements.body.value.trim(),
      topicTags,
      occupationTags,
      authorEmail: editingPost?.authorEmail || activeUser.email || "Email unavailable",
      createdAt: editingPost?.createdAt || Date.now(),
      updatedAt: Date.now()
    };
    try {
      await savePost(activeUser.uid, editingPostId, post);
      document.querySelector("#post-dialog").close();
      editingPostId = null;
      editingPost = null;
    } catch (error) {
      reportError(error, message, "Couldn't save the post");
    } finally {
      submitButton.disabled = false;
    }
  });
}

function setupTagForms() {
  document.querySelector("#topic-tag-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitTag("topic", event.currentTarget);
  });
  document.querySelector("#occupation-tag-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitTag("occupation", event.currentTarget);
  });
}

async function submitTag(kind, form) {
  const name = form.elements.name.value.trim();
  if (!name) return;
  if (tagCollections[kind].some((tag) => tag.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    return showMessage(pageStatus, "That tag already exists.", true);
  }
  try {
    await addTag(kind, activeUser.uid, name);
    form.reset();
    showMessage(pageStatus, "Tag added.");
  } catch (error) {
    reportError(error, pageStatus, "Couldn't add the tag");
  }
}

function watchTagCollections() {
  for (const kind of ["topic", "occupation"]) {
    watchTags(kind, (snapshot) => {
      const values = snapshot.val() || {};
      tagCollections[kind] = Object.entries(values)
        .map(([key, value]) => ({ key, name: typeof value === "string" ? value : value.name }))
        .filter((tag) => typeof tag.name === "string" && tag.name.trim())
        .sort((a, b) => a.name.localeCompare(b.name));
      renderManagedTags(kind);
      renderTagChoices(kind);
    }, (error) => reportError(error));
  }
}

function setupDashboard(user) {
  activeUser = user;
  if (isGuestSession()) {
    document.querySelector("[data-sign-out]").textContent = "Log In";
    document.querySelector("#new-post").hidden = true;
    document.querySelector("#edit-profile").hidden = true;
    document.querySelector("#profile-title").textContent = "Guest access";
    document.querySelector("#profile-name").textContent = "Guest";
    document.querySelector("#profile-email").textContent = "Browsing all posts";
    document.querySelector("#profile-avatar").src = createAvatarDataUrl("Guest");
    document.querySelector("#profile-avatar").alt = "Guest avatar";
    document.querySelector("#posts-title").textContent = "All posts";
    document.querySelector("#posts-empty").textContent = "No posts have been created yet.";
    watchAllPosts(renderPosts, (error) => reportError(error));
    return;
  }
  void loadProfile(user).catch((error) => reportError(error, pageStatus, "Couldn't load your profile"));
  watchPosts(user.uid, renderPosts, (error) => reportError(error));
  setupProfileEditor(user);
  setupPostEditor();
  watchTagCollections();
}

async function handleUser(user) {
  if (isGuestSession()) {
    if (page === "login") {
      window.location.replace("dashboard.html");
      return;
    }
    if (page === "seed") {
      window.alert("Tags are for admins only. Redirecting you to the home page.");
      window.location.replace("dashboard.html");
      return;
    }
    if (page === "dashboard") {
      if (!isDatabaseConfigured) {
        showMessage(pageStatus, "Realtime Database is not configured. Check js/firebase-config.js.", true);
        return;
      }
      setupDashboard(null);
    }
    return;
  }
  if (!user) {
    if (page !== "login") window.location.replace("index.html");
    return;
  }
  if (page === "login") {
    window.location.replace("dashboard.html");
    return;
  }
  activeUser = user;
  if (!isDatabaseConfigured) {
    showMessage(pageStatus || document.querySelector("#seed-status"), "Realtime Database is not configured. Check js/firebase-config.js.", true);
    return;
  }
  if (page === "dashboard") setupDashboard(user);
  if (page === "seed") setupSeed(user);
}

function setupSeed(user) {
  activeUser = user;
  setupTagForms();
  watchTagCollections();
}

document.querySelectorAll("[data-sign-out]").forEach((button) => {
  button.addEventListener("click", async () => {
    if (isGuestSession()) {
      sessionStorage.removeItem(guestSessionKey);
      window.location.replace("index.html");
      return;
    }
    if (!window.confirm("Are you sure you want to sign out?")) return;
    button.disabled = true;
    try {
      await signOutUser();
      window.location.replace("index.html");
    } catch (error) {
      reportError(error);
      button.disabled = false;
    }
  });
});

document.querySelector("#guest-login")?.addEventListener("click", () => {
  sessionStorage.setItem(guestSessionKey, "true");
  window.location.replace("dashboard.html");
});

document.querySelector("#login-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type="submit"]');
  const message = document.querySelector("#login-message");
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  if (!email || !password) {
    showMessage(message, "Enter both your email address and password.", true);
    return;
  }
  button.disabled = true;
  showMessage(message, "Signing in...");
  try {
    await signIn(email, password);
    sessionStorage.removeItem(guestSessionKey);
    showMessage(message, "Signed in. Opening dashboard...");
    window.location.replace("dashboard.html");
  } catch (error) {
    const code = error?.code || "";
    let friendlyMessage = "Couldn't sign in";
    if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
      friendlyMessage = "The email or password is incorrect.";
    } else if (code === "auth/invalid-email") {
      friendlyMessage = "Enter a valid email address.";
    } else if (code === "auth/user-disabled") {
      friendlyMessage = "This account has been disabled.";
    } else if (code === "auth/too-many-requests") {
      friendlyMessage = "Too many attempts. Try again later.";
    } else if (code === "auth/network-request-failed") {
      friendlyMessage = "A network error occurred. Check your connection and try again.";
    }
    showMessage(message, friendlyMessage, true);
    console.error("Couldn't sign in", error);
    button.disabled = false;
  }
});

if (!isAuthConfigured) {
  showMessage(document.querySelector("#login-message") || pageStatus, "Firebase Authentication is not configured. Check js/firebase-config.js.", true);
  document.querySelectorAll("form button[type='submit']").forEach((button) => { button.disabled = true; });
} else {
  observeAuth((user) => {
    void handleUser(user).catch((error) => reportError(error));
  });
}
