import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged as onFirebaseAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut as firebaseSignOut,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import {
  getDatabase,
  ref as dbRef,
  onValue,
  get,
  push,
  query,
  orderByChild,
  equalTo,
  set,
  update,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-database.js";
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-storage.js";
import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const SUPPORTED_UPLOAD_EXTENSIONS = [".pdf", ".doc", ".docx", ".odt"];
const MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024;

const dom = {
  welcomePanel: document.querySelector("#welcomePanel"),
  dashboard: document.querySelector("#dashboard"),
  authStatus: document.querySelector("#authStatus"),
  loginForm: document.querySelector("#loginForm"),
  registerForm: document.querySelector("#registerForm"),
  demoBox: document.querySelector(".demo-box"),
  submissionForm: document.querySelector("#submissionForm"),
  studentComposer: document.querySelector("#studentComposer"),
  signOutButton: document.querySelector("#signOutButton"),
  notificationList: document.querySelector("#notificationList"),
  submissionList: document.querySelector("#submissionList"),
  resetDemoButton: document.querySelector("#resetDemoButton"),
  modeBadge: document.querySelector("#modeBadge"),
  welcomeMessage: document.querySelector("#welcomeMessage"),
  userName: document.querySelector("#userName"),
  userMeta: document.querySelector("#userMeta"),
  totalSubmissionsStat: document.querySelector("#totalSubmissionsStat"),
  pendingReviewStat: document.querySelector("#pendingReviewStat"),
  approvedStat: document.querySelector("#approvedStat"),
  revisionStat: document.querySelector("#revisionStat"),
  submissionTemplate: document.querySelector("#submissionTemplate"),
  tabButtons: document.querySelectorAll(".tab-button"),
};

const APP_MODE = isFirebaseConfigured() ? "live" : "mock";
const service = APP_MODE === "live" ? createFirebaseService() : createMockService();

const state = {
  currentUser: null,
  currentProfile: null,
  submissions: [],
  notifications: [],
  dataUnsubscribers: [],
  commentUnsubscribers: [],
};

bootstrap();

function bootstrap() {
  bindTabs();
  bindAuthForms();
  dom.modeBadge.textContent = APP_MODE === "live" ? "Live Firebase Mode" : "Demo Preview Mode";
  renderModeGuidance();
  bindDashboardActions();

  setStatus(
    APP_MODE === "live"
      ? "Firebase is configured. If this is your first visit, click Register to create your account."
      : "Firebase config is not set yet, so the app is running in demo preview mode.",
    "success"
  );

  service.onAuthStateChanged((user, profile) => {
    clearSubscriptions();
    state.currentUser = user;
    state.currentProfile = profile;

    if (!user || !profile) {
      state.submissions = [];
      state.notifications = [];
      renderSignedOutState();
      return;
    }

    renderSignedInState();
    subscribeToDashboardData();
  });
}

function bindTabs() {
  dom.tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const tab = button.dataset.tab;
      dom.tabButtons.forEach((item) => item.classList.toggle("active", item === button));
      document.querySelectorAll(".auth-form").forEach((form) => {
        form.classList.toggle("active", form.id === `${tab}Form`);
      });
    });
  });
}

function bindAuthForms() {
  dom.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(dom.loginForm);

    try {
      setStatus("Signing in...", "success");
      await service.login({
        email: String(formData.get("email") || "").trim(),
        password: String(formData.get("password") || ""),
      });
      dom.loginForm.reset();
      setStatus("Signed in successfully.", "success");
    } catch (error) {
      setStatus(normalizeErrorMessage(error, "login"), "error");
    }
  });

  dom.registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(dom.registerForm);

    try {
      setStatus("Creating account...", "success");
      await service.register({
        fullName: String(formData.get("fullName") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        password: String(formData.get("password") || ""),
        role: String(formData.get("role") || "student"),
        course: String(formData.get("course") || "").trim(),
      });
      dom.registerForm.reset();
      showLoginTab();
      setStatus("Account created. A verification email has been sent. Please verify your email before signing in.", "success");
    } catch (error) {
      setStatus(normalizeErrorMessage(error, "register"), "error");
    }
  });
}

function renderModeGuidance() {
  if (!dom.demoBox) {
    return;
  }

  if (APP_MODE === "live") {
    dom.demoBox.innerHTML = `
      <strong>Live Firebase mode</strong>
      <p>This public app now uses your real Firebase project.</p>
      <p>New users should click <strong>Register</strong> first, then sign in with the same email and password.</p>
      <p>The example demo accounts only work in preview mode, not in the live hosted app.</p>
    `;
    return;
  }

  dom.demoBox.innerHTML = `
    <strong>Quick preview mode</strong>
    <p>If <code>firebase-config.js</code> still contains placeholders, the app runs in demo mode with local sample accounts.</p>
    <p><code>student@example.com</code> / <code>Student123!</code></p>
    <p><code>supervisor@example.com</code> / <code>Supervisor123!</code></p>
    <button class="secondary-button" id="resetDemoButton" type="button">Reset demo accounts</button>
  `;
  dom.resetDemoButton = document.querySelector("#resetDemoButton");
}

function bindDashboardActions() {
  dom.resetDemoButton?.addEventListener("click", () => {
    if (APP_MODE !== "mock" || typeof service.resetDemoData !== "function") {
      return;
    }
    service.resetDemoData();
    setStatus("Demo accounts have been reset. You can sign in again with the default demo credentials.", "success");
  });

  dom.signOutButton.addEventListener("click", async () => {
    try {
      await service.logout();
      setStatus("Signed out.", "success");
    } catch (error) {
      setStatus(error.message || "Unable to sign out.", "error");
    }
  });

  dom.submissionForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.currentUser || !state.currentProfile) {
      setStatus("Please sign in first.", "error");
      return;
    }

    const formData = new FormData(dom.submissionForm);
    const maybeFile = formData.get("dissertationFile");
    const file = maybeFile instanceof File && maybeFile.size > 0 ? maybeFile : null;

    try {
      validateSubmissionInput({
        title: String(formData.get("title") || "").trim(),
        abstractText: String(formData.get("abstractText") || "").trim(),
        file,
      });
      setStatus("Saving submission...", "success");
      await service.createSubmission({
        user: state.currentUser,
        profile: state.currentProfile,
        data: {
          title: String(formData.get("title") || "").trim(),
          course: String(formData.get("course") || "").trim(),
          abstractText: String(formData.get("abstractText") || "").trim(),
          status: "Pending",
        },
        file,
      });
      dom.submissionForm.reset();
      setStatus("Submission saved successfully.", "success");
    } catch (error) {
      setStatus(normalizeSubmissionError(error), "error");
    }
  });
}

function subscribeToDashboardData() {
  state.dataUnsubscribers.push(
    service.subscribeSubmissions(state.currentProfile, (submissions) => {
      state.submissions = submissions;
      renderStats();
      renderSubmissionList();
    })
  );

  state.dataUnsubscribers.push(
    service.subscribeNotifications(state.currentUser.uid, (notifications) => {
      state.notifications = notifications;
      renderNotifications();
    })
  );
}

function renderSignedOutState() {
  dom.welcomePanel.classList.remove("hidden");
  dom.dashboard.classList.add("hidden");
  dom.userName.textContent = "User Name";
  dom.userMeta.textContent = "role";
  dom.welcomeMessage.textContent =
    APP_MODE === "live"
      ? "Connect with Firebase by signing in or creating an account."
      : "Preview mode is active. Use the demo accounts or register a new profile.";

  renderStats();
  renderSubmissionList();
  renderNotifications();
}

function renderSignedInState() {
  const profile = state.currentProfile;
  dom.welcomePanel.classList.add("hidden");
  dom.dashboard.classList.remove("hidden");
  dom.userName.textContent = profile.fullName;
  dom.userMeta.textContent = `${capitalize(profile.role)}${profile.course ? ` | ${profile.course}` : ""}`;
  dom.welcomeMessage.textContent = `Signed in as ${profile.email}`;
  dom.studentComposer.classList.toggle("hidden", profile.role !== "student");
}

function renderStats() {
  const submissions = state.submissions;
  dom.totalSubmissionsStat.textContent = String(submissions.length);
  dom.pendingReviewStat.textContent = String(
    submissions.filter((item) => item.status === "Pending" || item.status === "Under Review").length
  );
  dom.approvedStat.textContent = String(submissions.filter((item) => item.status === "Approved").length);
  dom.revisionStat.textContent = String(submissions.filter((item) => item.status === "Revision Required").length);
}

function renderSubmissionList() {
  dom.submissionList.innerHTML = "";
  clearCommentSubscriptions();

  if (!state.submissions.length) {
    dom.submissionList.innerHTML = `<div class="empty-state">No submissions yet. ${
      state.currentProfile?.role === "student"
        ? "Create your first dissertation update using the form above."
        : "Wait for students to create dissertation records."
    }</div>`;
    return;
  }

  state.submissions.forEach((submission) => {
    const fragment = dom.submissionTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".submission-card");
    const statusPill = fragment.querySelector(".status-pill");
    const title = fragment.querySelector(".submission-title");
    const meta = fragment.querySelector(".submission-meta");
    const time = fragment.querySelector(".submission-time");
    const abstractElement = fragment.querySelector(".submission-abstract");
    const fileRow = fragment.querySelector(".submission-file-row");
    const commentList = fragment.querySelector(".comment-list");
    const supervisorControls = fragment.querySelector(".supervisor-controls");
    const statusSelect = fragment.querySelector(".status-select");
    const commentInput = fragment.querySelector(".comment-input");
    const statusButton = fragment.querySelector(".status-button");
    const commentButton = fragment.querySelector(".comment-button");

    statusPill.textContent = submission.status;
    statusPill.className = `status-pill ${statusClass(submission.status)}`;
    title.textContent = submission.title;
    meta.textContent = `${submission.studentName} | ${submission.course || "Course not specified"} | ${submission.studentEmail}`;
    time.textContent = `Updated ${formatDate(submission.updatedAt || submission.createdAt)}`;
    abstractElement.textContent = submission.abstractText;

    if (submission.fileName) {
      fileRow.innerHTML = submission.fileUrl
        ? `<a class="file-badge" href="${submission.fileUrl}" target="_blank" rel="noreferrer">Open file: ${escapeHtml(
            submission.fileName
          )}</a>`
        : `<span class="file-badge">Attached file: ${escapeHtml(submission.fileName)}</span>`;
    } else {
      fileRow.innerHTML = `<span class="file-badge">No file uploaded for this update</span>`;
    }

    const isSupervisor = state.currentProfile?.role === "supervisor";
    supervisorControls.classList.toggle("hidden", !isSupervisor);
    statusSelect.value = submission.status;

    statusButton.addEventListener("click", async () => {
      try {
        await service.updateSubmissionStatus({
          submissionId: submission.id,
          status: statusSelect.value,
          actorProfile: state.currentProfile,
        });
        setStatus("Submission status updated.", "success");
      } catch (error) {
        setStatus(error.message || "Unable to update status.", "error");
      }
    });

    commentButton.addEventListener("click", async () => {
      const message = commentInput.value.trim();
      if (!message) {
        setStatus("Please write a feedback comment before posting.", "error");
        return;
      }

      try {
        await service.addComment({
          submissionId: submission.id,
          message,
          actorProfile: state.currentProfile,
        });
        commentInput.value = "";
        setStatus("Comment posted successfully.", "success");
      } catch (error) {
        setStatus(error.message || "Unable to add comment.", "error");
      }
    });

    state.commentUnsubscribers.push(
      service.subscribeComments(submission.id, (comments) => {
        if (!comments.length) {
          commentList.innerHTML = `<div class="empty-state">No comments yet.</div>`;
          return;
        }

        commentList.innerHTML = comments
          .map(
            (comment) => `
              <article class="comment">
                <strong>${escapeHtml(comment.authorName)} | ${escapeHtml(capitalize(comment.authorRole))}</strong>
                <div>${escapeHtml(comment.message)}</div>
                <small>${formatDate(comment.createdAt)}</small>
              </article>
            `
          )
          .join("");
      })
    );

    dom.submissionList.appendChild(card);
  });
}

function renderNotifications() {
  if (!state.notifications.length) {
    dom.notificationList.innerHTML = `<div class="empty-state">No notifications yet.</div>`;
    return;
  }

  dom.notificationList.innerHTML = state.notifications
    .map(
      (notification) => `
        <article class="notification">
          <strong>${escapeHtml(notification.type || "Update")}</strong>
          <div>${escapeHtml(notification.message)}</div>
          <small>${formatDate(notification.createdAt)}</small>
        </article>
      `
    )
    .join("");
}

function setStatus(message, kind = "success") {
  dom.authStatus.textContent = message;
  dom.authStatus.className = `auth-status ${kind === "error" ? "status-error" : "status-success"}`;
}

function normalizeErrorMessage(error, action) {
  const code = error?.code || "";

  if (code === "auth/invalid-credential") {
    return action === "login"
      ? "That email and password are not registered yet. Click Register first, then sign in with the same details."
      : "Those account details could not be verified. Please check the email and password and try again.";
  }

  if (code === "auth/email-already-in-use") {
    return "That email is already registered. Sign in instead, or use a different email address.";
  }

  if (code === "auth/weak-password") {
    return "Choose a stronger password with at least 6 characters.";
  }

  if (code === "auth/invalid-email") {
    return "Please enter a valid email address.";
  }

  if (code === "auth/email-not-verified") {
    return "Your account is not verified yet. Please open the verification email and activate your account before signing in.";
  }

  return error?.message || (action === "register" ? "Unable to register." : "Unable to sign in.");
}

function normalizeSubmissionError(error) {
  const code = error?.code || "";

  if (code === "storage/unauthorized") {
    return "The file could not be uploaded because Firebase Storage permissions are still blocking this account. Publish the latest storage rules, then try again.";
  }

  if (code === "storage/canceled") {
    return "The file upload was canceled before it completed.";
  }

  if (code === "storage/quota-exceeded") {
    return "Your Firebase Storage quota has been exceeded. Please check the project billing and storage usage.";
  }

  if (code === "storage/retry-limit-exceeded") {
    return "The file upload took too long and was stopped. Please try again with a smaller file or a more stable connection.";
  }

  if (code === "storage/unknown") {
    return "The submission was blocked by Firebase Storage. Please confirm the storage bucket exists and the latest storage rules have been deployed.";
  }

  if (code === "PERMISSION_DENIED") {
    return "The submission was blocked by Firebase Database permissions. Please deploy the latest database rules and try again.";
  }

  return error?.message || "Unable to save submission.";
}

function validateSubmissionInput({ title, abstractText, file }) {
  if (!title) {
    throw new Error("Please enter a project title before saving.");
  }

  if (!abstractText) {
    throw new Error("Please add a short abstract or summary before saving.");
  }

  if (!file) {
    return;
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error("The selected file is too large. Please upload a document smaller than 20 MB.");
  }

  const fileName = file.name.toLowerCase();
  const isSupported = SUPPORTED_UPLOAD_EXTENSIONS.some((extension) => fileName.endsWith(extension));
  if (!isSupported) {
    throw new Error("Please upload a PDF, DOC, DOCX, or ODT file.");
  }
}

function clearSubscriptions() {
  state.dataUnsubscribers.forEach((unsubscribe) => unsubscribe && unsubscribe());
  state.dataUnsubscribers = [];
  clearCommentSubscriptions();
}

function clearCommentSubscriptions() {
  state.commentUnsubscribers.forEach((unsubscribe) => unsubscribe && unsubscribe());
  state.commentUnsubscribers = [];
}

function showLoginTab() {
  dom.tabButtons.forEach((item) => item.classList.toggle("active", item.dataset.tab === "login"));
  document.querySelectorAll(".auth-form").forEach((form) => {
    form.classList.toggle("active", form.id === "loginForm");
  });
}

function statusClass(status) {
  if (status === "Approved") return "approved";
  if (status === "Revision Required") return "revision";
  if (status === "Under Review") return "review";
  return "pending";
}

function capitalize(value) {
  return value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : "";
}

function formatDate(value) {
  if (!value) {
    return "Just now";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getFirebaseApp() {
  return getApps().length ? getApp() : initializeApp(firebaseConfig);
}

function createFirebaseService() {
  const app = getFirebaseApp();
  const auth = getAuth(app);
  const db = getDatabase(app);
  const storage = getStorage(app);

  return {
    onAuthStateChanged(callback) {
      return onFirebaseAuthStateChanged(auth, async (user) => {
        if (!user) {
          callback(null, null);
          return;
        }

        const profile = await waitForProfile(user.uid);
        callback(user, profile);
      });
    },

    async register({ fullName, email, password, role, course }) {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await set(dbRef(db, `users/${credential.user.uid}`), {
        fullName,
        email,
        role,
        course,
        createdAt: Date.now(),
      });
      await sendEmailVerification(credential.user);
      await firebaseSignOut(auth);
      return credential;
    },

    async login({ email, password }) {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      if (!credential.user.emailVerified) {
        try {
          await sendEmailVerification(credential.user);
        } catch (verificationError) {
          // Ignore resend failures here and still require verification.
        }
        await firebaseSignOut(auth);
        const error = new Error("Email verification required.");
        error.code = "auth/email-not-verified";
        throw error;
      }
      return credential;
    },

    logout() {
      return firebaseSignOut(auth);
    },

    subscribeSubmissions(profile, callback) {
      const submissionsRef =
        profile.role === "supervisor"
          ? dbRef(db, "submissions")
          : query(dbRef(db, "submissions"), orderByChild("studentId"), equalTo(auth.currentUser?.uid));

      return onValue(submissionsRef, (snapshot) => {
        const allSubmissions = mapCollection(snapshot.val());
        callback(sortByNewest(allSubmissions));
      });
    },

    subscribeNotifications(uid, callback) {
      return onValue(dbRef(db, `notifications/${uid}`), (snapshot) => {
        callback(sortByNewest(mapCollection(snapshot.val())));
      });
    },

    subscribeComments(submissionId, callback) {
      return onValue(dbRef(db, `comments/${submissionId}`), (snapshot) => {
        callback(sortByNewest(mapCollection(snapshot.val()), "asc"));
      });
    },

    async createSubmission({ user, profile, data, file }) {
      const submissionRef = push(dbRef(db, "submissions"));
      const submissionId = submissionRef.key;
      const now = Date.now();
      let fileMeta = {};

      if (file) {
        const safeName = `${now}-${file.name.replaceAll(/[^a-zA-Z0-9._-]/g, "-")}`;
        const uploadedRef = storageRef(storage, `submissions/${user.uid}/${submissionId}/${safeName}`);
        await uploadBytes(uploadedRef, file, {
          contentType: file.type || inferMimeType(file.name),
          customMetadata: {
            originalName: file.name,
            uploadedBy: user.uid,
          },
        });
        fileMeta = {
          fileName: file.name,
          filePath: uploadedRef.fullPath,
          fileUrl: await getDownloadURL(uploadedRef),
        };
      }

      await set(submissionRef, {
        title: data.title,
        course: data.course,
        abstractText: data.abstractText,
        status: data.status,
        studentId: user.uid,
        studentName: profile.fullName,
        studentEmail: profile.email,
        createdAt: now,
        updatedAt: now,
        ...fileMeta,
      });

      await pushNotification(db, user.uid, {
        type: "Submission saved",
        message: `Your dissertation update "${data.title}" has been saved successfully.`,
        submissionId,
      });
    },

    async updateSubmissionStatus({ submissionId, status, actorProfile }) {
      const submissionReference = dbRef(db, `submissions/${submissionId}`);
      const snapshot = await get(submissionReference);
      if (!snapshot.exists()) {
        throw new Error("Submission not found.");
      }

      const submission = snapshot.val();
      await update(submissionReference, {
        status,
        updatedAt: Date.now(),
      });

      await pushNotification(db, submission.studentId, {
        type: "Status updated",
        message: `${actorProfile.fullName} changed "${submission.title}" to ${status}.`,
        submissionId,
      });
    },

    async addComment({ submissionId, message, actorProfile }) {
      const commentRef = push(dbRef(db, `comments/${submissionId}`));
      const submissionReference = dbRef(db, `submissions/${submissionId}`);
      const submissionSnapshot = await get(submissionReference);
      if (!submissionSnapshot.exists()) {
        throw new Error("Submission not found.");
      }

      const submission = submissionSnapshot.val();
      const createdAt = Date.now();

      await set(commentRef, {
        authorId: auth.currentUser.uid,
        authorName: actorProfile.fullName,
        authorRole: actorProfile.role,
        message,
        createdAt,
      });

      await update(submissionReference, {
        updatedAt: createdAt,
      });

      if (actorProfile.role === "supervisor") {
        await pushNotification(db, submission.studentId, {
          type: "New comment",
          message: `${actorProfile.fullName} commented on "${submission.title}".`,
          submissionId,
        });
      }
    },
  };
}

function createMockService() {
  const listeners = {
    auth: new Set(),
    submissions: new Set(),
    notifications: new Map(),
    comments: new Map(),
  };

  ensureMockSeed();

  function readDb() {
    return JSON.parse(localStorage.getItem("firebase-dms-mock-db"));
  }

  function writeDb(nextDb) {
    localStorage.setItem("firebase-dms-mock-db", JSON.stringify(nextDb));
  }

  function currentAuthPayload() {
    const db = readDb();
    if (!db.currentUid || !db.users[db.currentUid]) {
      return { user: null, profile: null };
    }
    return {
      user: { uid: db.currentUid, email: db.users[db.currentUid].email },
      profile: db.users[db.currentUid],
    };
  }

  function emitAuth() {
    const payload = currentAuthPayload();
    listeners.auth.forEach((callback) => callback(payload.user, payload.profile));
  }

  function emitSubmissions() {
    listeners.submissions.forEach((entry) => {
      const db = readDb();
      const submissions = mapCollection(db.submissions).filter((item) =>
        entry.profile.role === "supervisor" ? true : item.studentId === entry.user.uid
      );
      entry.callback(sortByNewest(submissions));
    });
  }

  function emitNotifications(uid) {
    const bucket = listeners.notifications.get(uid);
    if (!bucket) {
      return;
    }
    const db = readDb();
    const notifications = sortByNewest(mapCollection(db.notifications[uid] || {}));
    bucket.forEach((callback) => callback(notifications));
  }

  function emitComments(submissionId) {
    const bucket = listeners.comments.get(submissionId);
    if (!bucket) {
      return;
    }
    const db = readDb();
    const comments = sortByNewest(mapCollection(db.comments[submissionId] || {}), "asc");
    bucket.forEach((callback) => callback(comments));
  }

  function pushMockNotification(uid, payload) {
    const db = readDb();
    if (!db.notifications[uid]) {
      db.notifications[uid] = {};
    }
    db.notifications[uid][generateId("note")] = {
      ...payload,
      createdAt: Date.now(),
    };
    writeDb(db);
    emitNotifications(uid);
  }

  return {
    onAuthStateChanged(callback) {
      listeners.auth.add(callback);
      const payload = currentAuthPayload();
      callback(payload.user, payload.profile);
      return () => listeners.auth.delete(callback);
    },

    async register({ fullName, email, password, role, course }) {
      const db = readDb();
      const duplicate = Object.values(db.accounts).find((account) => account.email === email);
      if (duplicate) {
        throw new Error("This email address is already registered.");
      }

      const uid = generateId("user");
      db.accounts[uid] = { email, password };
      db.users[uid] = {
        fullName,
        email,
        role,
        course,
        createdAt: Date.now(),
      };
      db.notifications[uid] = {};
      db.currentUid = uid;
      writeDb(db);
      emitAuth();
    },

    async login({ email, password }) {
      const db = readDb();
      const accountEntry = Object.entries(db.accounts).find(
        ([, account]) => account.email === email && account.password === password
      );
      if (!accountEntry) {
        throw new Error("Incorrect email or password.");
      }

      db.currentUid = accountEntry[0];
      writeDb(db);
      emitAuth();
    },

    async logout() {
      const db = readDb();
      db.currentUid = null;
      writeDb(db);
      emitAuth();
    },

    subscribeSubmissions(profile, callback) {
      const payload = currentAuthPayload();
      const entry = { callback, profile, user: payload.user };
      listeners.submissions.add(entry);
      emitSubmissions();
      return () => listeners.submissions.delete(entry);
    },

    subscribeNotifications(uid, callback) {
      if (!listeners.notifications.has(uid)) {
        listeners.notifications.set(uid, new Set());
      }
      listeners.notifications.get(uid).add(callback);
      emitNotifications(uid);
      return () => listeners.notifications.get(uid)?.delete(callback);
    },

    subscribeComments(submissionId, callback) {
      if (!listeners.comments.has(submissionId)) {
        listeners.comments.set(submissionId, new Set());
      }
      listeners.comments.get(submissionId).add(callback);
      emitComments(submissionId);
      return () => listeners.comments.get(submissionId)?.delete(callback);
    },

    async createSubmission({ user, profile, data, file }) {
      const db = readDb();
      const submissionId = generateId("sub");
      const now = Date.now();

      db.submissions[submissionId] = {
        title: data.title,
        course: data.course,
        abstractText: data.abstractText,
        status: data.status,
        studentId: user.uid,
        studentName: profile.fullName,
        studentEmail: profile.email,
        createdAt: now,
        updatedAt: now,
        fileName: file ? file.name : "",
        fileUrl: "",
      };
      db.comments[submissionId] = {};
      writeDb(db);

      Object.entries(db.users)
        .filter(([, accountProfile]) => accountProfile.role === "supervisor")
        .forEach(([uid]) => {
          pushMockNotification(uid, {
            type: "New submission",
            message: `${profile.fullName} uploaded a new dissertation update: ${data.title}.`,
            submissionId,
          });
        });

      emitSubmissions();
      emitComments(submissionId);
    },

    async updateSubmissionStatus({ submissionId, status, actorProfile }) {
      const db = readDb();
      const submission = db.submissions[submissionId];
      if (!submission) {
        throw new Error("Submission not found.");
      }

      submission.status = status;
      submission.updatedAt = Date.now();
      writeDb(db);

      pushMockNotification(submission.studentId, {
        type: "Status updated",
        message: `${actorProfile.fullName} changed "${submission.title}" to ${status}.`,
        submissionId,
      });

      emitSubmissions();
    },

    async addComment({ submissionId, message, actorProfile }) {
      const db = readDb();
      const submission = db.submissions[submissionId];
      if (!submission) {
        throw new Error("Submission not found.");
      }

      if (!db.comments[submissionId]) {
        db.comments[submissionId] = {};
      }

      db.comments[submissionId][generateId("com")] = {
        authorId: db.currentUid,
        authorName: actorProfile.fullName,
        authorRole: actorProfile.role,
        message,
        createdAt: Date.now(),
      };
      submission.updatedAt = Date.now();
      writeDb(db);

      if (actorProfile.role === "supervisor") {
        pushMockNotification(submission.studentId, {
          type: "New comment",
          message: `${actorProfile.fullName} commented on "${submission.title}".`,
          submissionId,
        });
      } else {
        Object.entries(db.users)
          .filter(([, profile]) => profile.role === "supervisor")
          .forEach(([uid]) => {
            pushMockNotification(uid, {
              type: "New student comment",
              message: `${actorProfile.fullName} added a comment to "${submission.title}".`,
              submissionId,
            });
          });
      }

      emitSubmissions();
      emitComments(submissionId);
    },

    resetDemoData() {
      localStorage.removeItem("firebase-dms-mock-db");
      ensureMockSeed();
      emitAuth();
    },
  };
}

async function fetchProfile(uid) {
  const app = getFirebaseApp();
  const db = getDatabase(app);
  const snapshot = await get(dbRef(db, `users/${uid}`));
  return snapshot.exists() ? snapshot.val() : null;
}

async function waitForProfile(uid) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const profile = await fetchProfile(uid);
    if (profile) {
      return profile;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 150));
  }
  return null;
}

async function pushNotification(db, uid, payload) {
  const notificationRef = push(dbRef(db, `notifications/${uid}`));
  await set(notificationRef, {
    ...payload,
    createdAt: Date.now(),
  });
}

function ensureMockSeed() {
  if (localStorage.getItem("firebase-dms-mock-db")) {
    return;
  }

  localStorage.setItem(
    "firebase-dms-mock-db",
    JSON.stringify({
      currentUid: null,
      accounts: {
        student_demo: { email: "student@example.com", password: "Student123!" },
        supervisor_demo: { email: "supervisor@example.com", password: "Supervisor123!" },
      },
      users: {
        student_demo: {
          fullName: "Arya R Patel",
          email: "student@example.com",
          role: "student",
          course: "BSc Computer Science",
          createdAt: Date.now() - 200000,
        },
        supervisor_demo: {
          fullName: "Dr Morgan Ellis",
          email: "supervisor@example.com",
          role: "supervisor",
          course: "Computer Science Department",
          createdAt: Date.now() - 180000,
        },
      },
      submissions: {
        sub_demo: {
          title: "Design and Implementation of a Firebase-Based Realtime Dissertation Management System",
          course: "BSc Computer Science",
          abstractText:
            "This project focuses on replacing passive dissertation tracking with a realtime workflow for submissions, comments, and supervisor review updates.",
          status: "Under Review",
          studentId: "student_demo",
          studentName: "Arya R Patel",
          studentEmail: "student@example.com",
          fileName: "chapter-4-system-design.docx",
          fileUrl: "",
          createdAt: Date.now() - 120000,
          updatedAt: Date.now() - 60000,
        },
      },
      comments: {
        sub_demo: {
          com_demo: {
            authorId: "supervisor_demo",
            authorName: "Dr Morgan Ellis",
            authorRole: "supervisor",
            message: "The architecture is strong. Expand the testing and evaluation justification.",
            createdAt: Date.now() - 50000,
          },
        },
      },
      notifications: {
        student_demo: {
          note_student: {
            type: "Status updated",
            message: "Dr Morgan Ellis changed your dissertation status to Under Review.",
            createdAt: Date.now() - 45000,
          },
        },
        supervisor_demo: {
          note_supervisor: {
            type: "New submission",
            message: "Arya R Patel uploaded a new dissertation update.",
            createdAt: Date.now() - 70000,
          },
        },
      },
    })
  );
}

function mapCollection(value) {
  return Object.entries(value || {}).map(([id, item]) => ({ id, ...item }));
}

function sortByNewest(list, direction = "desc") {
  return [...list].sort((left, right) => {
    const leftValue = left.updatedAt || left.createdAt || 0;
    const rightValue = right.updatedAt || right.createdAt || 0;
    return direction === "asc" ? leftValue - rightValue : rightValue - leftValue;
  });
}

function generateId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
}

function inferMimeType(fileName) {
  const normalized = fileName.toLowerCase();
  if (normalized.endsWith(".pdf")) return "application/pdf";
  if (normalized.endsWith(".doc")) return "application/msword";
  if (normalized.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (normalized.endsWith(".odt")) return "application/vnd.oasis.opendocument.text";
  return "application/octet-stream";
}
