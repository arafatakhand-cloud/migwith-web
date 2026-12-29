"use client";

import { StaffMfaDialog, staffMfaRowWanted } from "../_components/StaffMfa";
import { requestSessionsReset } from "../../lib/sessionReset";
import { emojiSoundsOn, setEmojiSounds } from "../_components/AnimatedEmoji";
import { setSoundsMuted, soundsMuted } from "../../lib/soundMig";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EmailAuthProvider, reauthenticateWithCredential, signOut, updatePassword } from "../../lib/auth";
import { collection, doc, getDoc, getDocs, limit, query, updateDoc, where } from "../../lib/cloud";
import { httpsCallable } from "../../lib/functions";
import { auth, db, functions } from "../../lib/firebase";
import { getLang, setLang, type Lang } from "../../lib/i18n";
import { useRequireLogin } from "../../lib/useRequireLogin";
import { useSession } from "../_components/AppSession";
import { PageShell } from "../_components/PageShell";
import { NightIcon, NightRound, NIGHT_PRIMARY, NIGHT_SECONDARY } from "../_components/night/parts";
import { WalletSheet } from "../_components/night/WalletParts";
import { AppModeCard, Group, Row, Switch, TextSizeRow } from "./_parts";
import { clearRememberedAmounts } from "../../lib/amountMemory";
import { detachPushForLogout } from "../../lib/push";
import { leaveAllOpenRooms } from "../../lib/openRooms";
import { markOfflineForLogout } from "../../lib/heartbeat";
import { getBlockedNames, saveBlockedNames } from "../../lib/blocks";
import { passwordProblem } from "../../lib/password";

// 🔒 Profile lock goes through the server (it keeps the private-chat lock too).
const setProfileLockCall = httpsCallable<{ locked: boolean }, { ok: boolean }>(functions, "setProfileLock");
// 👀 Profile views (miglife 2026-12-04): be told / visit quietly, kept on the server
const profileViewCall = httpsCallable<{ action: "prefs"; alerts?: boolean; quiet?: boolean }, { alerts?: boolean; quiet?: boolean }>(functions, "profileView");
function ProfileViewRows({ onMessage }: { onMessage: (m: string) => void }) {
  const [st, setSt] = useState<{ alerts: boolean; quiet: boolean } | null>(null);
  useEffect(() => {
    profileViewCall({ action: "prefs" })
      .then(({ data }) => setSt({ alerts: data?.alerts !== false, quiet: data?.quiet === true }))
      .catch(() => setSt({ alerts: true, quiet: false }));
  }, []);
  const set = async (args: { alerts?: boolean; quiet?: boolean }, ok: string) => {
    try {
      const { data } = await profileViewCall({ action: "prefs", ...args });
      setSt({ alerts: data?.alerts !== false, quiet: data?.quiet === true });
      onMessage(ok);
    } catch (e: any) {
      onMessage(e?.message || "Could not save setting.");
    }
  };
  return (
    <>
      <Row
        icon="eye"
        tint="#1FA2B8"
        title="Profile view alerts"
        subtitle="Get told when someone opens your profile"
        right={<Switch label="Profile view alerts" on={st?.alerts ?? true} disabled={!st} onChange={(v) => set({ alerts: v }, v ? "Profile view alerts on." : "Profile view alerts off.")} />}
      />
      <Row
        icon="eyeOff"
        tint="#6B7A90"
        title="Visit profiles quietly"
        subtitle="Others are not told when you view them"
        right={<Switch label="Visit profiles quietly" on={st?.quiet ?? false} disabled={!st} onChange={(v) => set({ quiet: v }, v ? "You now visit profiles quietly." : "Profile visits are shown again.")} />}
      />
    </>
  );
}


// Settings, like the app's: Profile Lock / Email Privacy switches, Blocked
// Users, Change Password (after the Security Question, same as the app),
// Security PIN and Recovery Email, Language. Same fields the app writes on users/{uid}.

const getSecurityQuestion = httpsCallable<Record<string, never>, { hasQuestion?: boolean; question?: string }>(
  functions,
  "getSecurityQuestion"
);
const verifySecurityAnswer = httpsCallable<{ answer: string }, unknown>(functions, "verifySecurityAnswer");
const setSecurityQuestion = httpsCallable<{ question: string; answer: string; currentAnswer?: string }, unknown>(functions, "setSecurityQuestion");
const submitFeedback = httpsCallable<{ message: string }, unknown>(functions, "submitFeedback");
const submitSupportRequest = httpsCallable<{ message: string }, unknown>(functions, "submitSupportRequest");

const SECURITY_QUESTIONS = [
  "What was your childhood nickname?",
  "What is the name of your first school?",
  "What is your favorite teacher's name?",
  "What was the name of your first pet?",
  "What city were you born in?",
  "What is your mother's maiden name?",
  "Custom question",
];

// a sheet from the bottom, like the app's dialogs
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <WalletSheet title={title} onAway={onClose} onClose={onClose}>
      <div className="space-y-3 pb-1">{children}</div>
    </WalletSheet>
  );
}

const field = "nt-field w-full px-4 text-[15.5px] font-medium text-[var(--nt-ink)] outline-none placeholder:font-normal placeholder:text-[var(--nt-muted)] disabled:opacity-60";
const input = `${field} h-12`;
const primary = `${NIGHT_PRIMARY} h-12 flex-1 text-[15.5px]`;
const secondary = `${NIGHT_SECONDARY} h-12 flex-1 text-[15px]`;
const muted = "text-[13.5px] leading-5 text-[var(--nt-soft)]";
const bad = "px-1 text-[13.5px] font-medium text-[var(--nt-error)]";

export default function SettingsPage() {
  const router = useRouter();
  const ready = useRequireLogin();
  const { user } = useSession();
  const logout = async () => {
    await detachPushForLogout();
    if (uid) await leaveAllOpenRooms(uid);
    await markOfflineForLogout(uid);
    clearRememberedAmounts();
    await signOut(auth);
  };
  const uid = user?.uid;

  const [profileLock, setProfileLock] = useState(false);
  const [emailPrivacy, setEmailPrivacy] = useState(true);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  // what a tap changed, for a moment (like the app)
  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => setMessage(""), 5000);
    return () => window.clearTimeout(t);
  }, [message]);
  const [lang, setL] = useState<Lang>("en");
  const [dialog, setDialog] = useState<"" | "blocked" | "gate" | "password" | "question" | "help" | "feedback" | "about" | "mfa">("");
  // 🔑 only staff / admin / founders (or someone who already has it on) see the 2-step row
  const [mfaRow, setMfaRow] = useState(false);
  useEffect(() => {
    if (!uid) return;
    let live = true;
    staffMfaRowWanted().then((v) => { if (live) setMfaRow(v); });
    return () => { live = false; };
  }, [uid]);

  useEffect(() => setL(getLang()), []);

  useEffect(() => {
    if (!uid) return;
    // 🔒 my block list is private now (user_blocks/{uid})
    getBlockedNames(uid)
      .then(setBlocked)
      .catch(() => {});
    getDoc(doc(db, "users", uid))
      .then((snap) => {
        setProfileLock(snap.get("profileLocked") === true);
        setEmailPrivacy(snap.get("emailPrivacy") !== false);
        setLoaded(true);
      })
      .catch((e) => setMessage(e?.message || "Could not load settings."));
  }, [uid]);

  const save = async (field: string, value: unknown, ok: string) => {
    if (!uid) return false;
    try {
      await updateDoc(doc(db, "users", uid), { [field]: value });
      setMessage(ok);
      return true;
    } catch (e: any) {
      setMessage(e?.message || "Could not save setting.");
      return false;
    }
  };

  return (
    <PageShell light pale noTopBar>
      {/* 🌙 Night look, like the app */}
      <div data-night="" data-nodark="" className="nt mx-auto min-h-dvh max-w-[520px] pb-7">
        <div className="flex items-center gap-[13px] px-[18px] pb-3.5 pt-[max(10px,env(safe-area-inset-top))]">
          <NightRound icon="back" label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push("/me"))} />
          <h1 className="nt-display min-w-0 flex-1 truncate text-[27px] font-extrabold">Settings</h1>
        </div>

        {message && (
          <div className="sticky top-2 z-20 px-[18px] pb-3">
            <p className="flex items-center gap-2.5 rounded-2xl border border-[#3D7BFF]/40 bg-[var(--nt-raise)] px-3.5 py-[11px] text-[14px] font-medium">
              <NightIcon name="info" size={17} className="text-[var(--nt-link)]" />
              <span className="min-w-0 flex-1">{message}</span>
            </p>
          </div>
        )}

        {ready && (
          <div className="space-y-[18px] px-[18px]">
            {/* 🎨 Theme: Light / Dark / Auto (saved in this browser, like the app) */}
            <AppModeCard />

            <Group title="Appearance">
              <Row
                icon="globe"
                tint="#3984D9"
                title="Language"
                subtitle="App language"
                value={lang === "bn" ? "বাংলা" : "English"}
                onClick={() => {
                  setLang(lang === "bn" ? "en" : "bn");
                  window.location.reload();
                }}
              />
              <TextSizeRow />
            </Group>

            <Group title="Privacy">
              <Row
                icon="lock"
                tint="#7B3FC7"
                title="Profile lock"
                subtitle="Only friends can see your profile"
                right={
                  <Switch label="Profile lock"
                    on={profileLock}
                    disabled={!loaded}
                    onChange={async (v) => {
                      // 🔒 through the server: it also keeps the lock the private-chat rule checks
                      try {
                        await setProfileLockCall({ locked: v });
                        setProfileLock(v);
                        setMessage(v ? "Profile locked." : "Profile unlocked.");
                      } catch (e: any) {
                        setMessage(e?.message || "Could not save setting.");
                      }
                    }}
                  />
                }
              />
              <ProfileViewRows onMessage={setMessage} />
              <Row
                icon="mail"
                tint="#2F80ED"
                title="Mail from others"
                subtitle="Let other users send you mail"
                right={
                  <Switch label="Mail from others"
                    on={emailPrivacy}
                    disabled={!loaded}
                    onChange={async (v) => {
                      if (await save("emailPrivacy", v, v ? "Email privacy updated." : "Email contact disabled.")) setEmailPrivacy(v);
                    }}
                  />
                }
              />
              <Row icon="ban" tint="#E12A2A" title="Blocked users" subtitle="People you have blocked" value={String(blocked.length)} onClick={() => setDialog("blocked")} />
              <MatesReviewRow />
            </Group>

            <StoryAutoGroup />
            <PostNotifGroup />

            <Group title="Security">
              <Row icon="help" tint="#7B1FB8" title="Security question" subtitle="Needed to change your password or PIN" onClick={() => setDialog("question")} />
              <Row icon="key" tint="#D4A017" title="Change password" subtitle="Update your login password" onClick={() => setDialog("gate")} />
              <Row icon="hash" tint="#12AFC7" title="Security PIN" subtitle="For coin transfers" href="/security" />
              {mfaRow && <Row icon="phone" tint="#16A34A" title="2-step verification" subtitle="A code from an authenticator app (needed for staff)" onClick={() => setDialog("mfa")} />}
            </Group>
            {dialog === "mfa" && <StaffMfaDialog onClose={() => setDialog("")} />}
            <EmojiSoundsGroup />

            <Group title="Help">
              <Row icon="support" tint="#43B65A" title="Help & Support" subtitle="Get help or report an issue" onClick={() => setDialog("help")} />
              <Row icon="chat" tint="#7B1FB8" title="Feedback & Report" subtitle="Tell us what to improve" onClick={() => setDialog("feedback")} />
              <Row
                icon="community"
                tint="#1877F2"
                title="Join our Facebook Group"
                subtitle="miGlife Official Community"
                onClick={() => window.open("https://www.facebook.com/share/g/1BRd2amXTK/", "_blank", "noopener,noreferrer")}
              />
            </Group>

            <Group title="About">
              <Row icon="file" tint="#7B3FC7" title="Terms & Community Rules" subtitle="What is allowed, reporting and blocking" href="/terms" />
              <Row icon="shield" tint="#3984D9" title="Privacy Policy" subtitle="What we collect and why" href="/privacy" />
              <Row icon="info" tint="#D4AF37" title="About miGlife" subtitle="miGlife Web" onClick={() => setDialog("about")} />
            </Group>

            <button type="button" onClick={logout} className={`${NIGHT_SECONDARY} h-[52px] w-full gap-2 text-[15.5px] !text-[var(--nt-error)]`}>
              <NightIcon name="logout" size={19} />
              Log out
            </button>
            <p className="text-center text-[13px] text-[var(--nt-muted)]">miGlife Web</p>
          </div>
        )}
      </div>

      {dialog === "blocked" && uid && (
        <BlockedDialog uid={uid} blocked={blocked} onUpdated={setBlocked} onMessage={setMessage} onClose={() => setDialog("")} />
      )}
      {dialog === "gate" && <SecurityGate onClose={() => setDialog("")} onVerified={() => setDialog("password")} />}
      {dialog === "question" && (
        <QuestionDialog
          onClose={() => setDialog("")}
          onDone={() => {
            setDialog("");
            setMessage("Security Question saved.");
          }}
        />
      )}
      {(dialog === "help" || dialog === "feedback") && (
        <SendDialog
          kind={dialog}
          onClose={() => setDialog("")}
          onDone={(m) => {
            setDialog("");
            setMessage(m);
          }}
        />
      )}
      {dialog === "about" && (
        <Modal title="About miGlife" onClose={() => setDialog("")}>
          <p className={muted}>
            miGlife — chat rooms, friends, gifts and games. This is the web version; it uses the same account, rooms and coins as
            the app.
          </p>
          {/* 🗑 Delete account: inside About, in a soft colour (like the app) */}
          <Link href="/delete-account" className="block text-[12px] text-[var(--nt-muted)] underline-offset-2 hover:underline">
            Delete account
          </Link>
          <div className="flex">
            <button type="button" className={primary} onClick={() => setDialog("")}>
              OK
            </button>
          </div>
        </Modal>
      )}
      {dialog === "password" && (
        <PasswordDialog
          onClose={() => setDialog("")}
          onDone={() => {
            setDialog("");
            setMessage("Password changed successfully.");
          }}
        />
      )}
    </PageShell>
  );
}

function BlockedDialog({
  uid,
  blocked,
  onUpdated,
  onMessage,
  onClose,
}: {
  uid: string;
  blocked: string[];
  onUpdated: (list: string[]) => void;
  onMessage: (m: string) => void;
  onClose: () => void;
}) {
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const write = async (list: string[], ok: string) => {
    setBusy(true);
    setError("");
    try {
      await saveBlockedNames(uid, list);
      onUpdated(list);
      onMessage(ok);
      return true;
    } catch (e: any) {
      setError(e?.message || "Could not save.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const block = async () => {
    const q = target.trim();
    if (!q) return setError("Enter a username or MIG ID.");
    if (blocked.some((b) => b.toLowerCase() === q.toLowerCase())) return setError("User is already blocked.");
    setBusy(true);
    try {
      const snap = await getDocs(query(collection(db, "profiles"), where("username", "==", q), limit(1)));
      const d = snap.docs[0];
      if (!d) return setError("User not found.");
      if (d.id === uid) return setError("You cannot block yourself.");
      const name = String(d.get("username") || q);
      if (await write(Array.from(new Set([...blocked, name])), "User blocked.")) setTarget("");
    } catch (e: any) {
      setError(e?.message || "Could not find user.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Blocked users" onClose={() => !busy && onClose()}>
      {blocked.length === 0 ? (
        <p className={muted}>No blocked users.</p>
      ) : (
        <ul className="max-h-60 space-y-1 overflow-y-auto">
          {blocked.map((name) => (
            <li key={name} className="flex items-center rounded-2xl bg-[var(--nt-raise)] px-3.5 py-2.5">
              <span data-notranslate className="flex-1 truncate font-semibold">
                {name}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => write(blocked.filter((b) => b.toLowerCase() !== name.toLowerCase()), `${name} unblocked.`)}
                className="text-[13.5px] font-semibold text-[var(--nt-link)]"
              >
                Unblock
              </button>
            </li>
          ))}
        </ul>
      )}
      <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Username / MIG ID" className={input} />
      {error && <p className={bad}>{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={secondary}>
          Close
        </button>
        <button type="button" onClick={block} disabled={busy} className={primary}>
          {busy ? "Working…" : "Block"}
        </button>
      </div>
    </Modal>
  );
}

// Same gate as the app: the account's Security Question must be answered first.
function SecurityGate({ onClose, onVerified }: { onClose: () => void; onVerified: () => void }) {
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState("");
  const [hasQuestion, setHasQuestion] = useState(true);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // No Security Question yet → set it right here, then carry straight on.
  const [setNow, setSetNow] = useState(false);

  useEffect(() => {
    getSecurityQuestion({})
      .then((r) => {
        setHasQuestion(r.data?.hasQuestion === true);
        setQuestion(String(r.data?.question || ""));
      })
      .catch((e) => setError(e?.message || "Could not load your Security Question."))
      .finally(() => setLoading(false));
  }, []);

  const verify = async () => {
    if (!answer.trim()) return setError("Enter your answer.");
    setBusy(true);
    setError("");
    try {
      await verifySecurityAnswer({ answer: answer.trim() });
      onVerified();
    } catch (e: any) {
      setError(e?.message || "That answer is not correct.");
      setBusy(false);
    }
  };

  // just made the question (and typed its answer twice) → go on
  if (setNow) return <QuestionDialog onClose={() => setSetNow(false)} onDone={onVerified} />;

  return (
    <Modal title={!loading && !hasQuestion ? "Security question needed" : "Verify it's you"} onClose={() => !busy && onClose()}>
      {loading ? (
        <div className="h-1" />
      ) : !hasQuestion ? (
        <>
          <p className={muted}>Set a Security Question first — it protects your PIN and password.</p>
          <button
            type="button"
            onClick={() => setSetNow(true)}
            className={`${NIGHT_PRIMARY} h-12 w-full text-[15px]`}
          >
            Set up the question first
          </button>
        </>
      ) : (
        <>
          <p data-notranslate className="font-bold">
            {question}
          </p>
          <input
            type="password"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && verify()}
            placeholder="Answer"
            className={input}
          />
        </>
      )}
      {error && <p className={bad}>{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={secondary}>
          Cancel
        </button>
        {hasQuestion && !loading && (
          <button type="button" onClick={verify} disabled={busy} className={primary}>
            {busy ? "Checking…" : "Verify"}
          </button>
        )}
      </div>
    </Modal>
  );
}

function PasswordDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const change = async () => {
    setError("");
    const u = auth.currentUser;
    if (!u || !u.email) return setError("Could not identify your account.");
    if (!current) return setError("Enter your current password.");
    const pwErr = passwordProblem(next);
    if (pwErr) return setError(pwErr);
    if (next !== confirm) return setError("Passwords do not match.");
    if (next === current) return setError("The new password must be different.");
    setBusy(true);
    try {
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
    } catch {
      setBusy(false);
      return setError("Current password is incorrect.");
    }
    try {
      await updatePassword(u, next);
      await requestSessionsReset();   // 🔐 every phone / browser logs out, this one too
      onDone();
    } catch (e: any) {
      setError(e?.message || "Could not change password.");
      setBusy(false);
    }
  };

  const type = show ? "text" : "password";
  return (
    <Modal title="Change password" onClose={() => !busy && onClose()}>
      <p className={muted}>Enter your current password, then choose a new one.</p>
      <div className="relative">
        <input type={type} value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" autoComplete="current-password" className={`${input} pr-12`} />
        <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--nt-muted)]" aria-label={show ? "Hide password" : "Show password"}>
          <NightIcon name={show ? "eyeOff" : "eye"} size={20} />
        </button>
      </div>
      <input type={type} value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password" autoComplete="new-password" className={input} />
      <input type={type} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm new password" autoComplete="new-password" className={input} />
      {error && <p className={bad}>{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={secondary}>
          Cancel
        </button>
        <button type="button" onClick={change} disabled={busy} className={primary}>
          {busy ? "Saving…" : "Change"}
        </button>
      </div>
    </Modal>
  );
}

// Set / change the Security Question (the server hashes the answer), like the app.
function QuestionDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [question, setQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [custom, setCustom] = useState("");
  const [answer, setAnswer] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // 🔒 2026-12-17: changing an EXISTING question needs its current answer (the server checks it)
  const [oldQuestion, setOldQuestion] = useState("");
  const [current, setCurrent] = useState("");
  useEffect(() => {
    getSecurityQuestion({})
      .then((r) => r.data?.hasQuestion && setOldQuestion(String(r.data.question || "")))
      .catch(() => {});
  }, []);
  const save = async () => {
    const q = question === "Custom question" ? custom.trim() : question;
    if (!q) return setError("Choose or write a question.");
    if (oldQuestion && !current.trim()) return setError("Enter your current answer.");
    if (!answer.trim()) return setError("Enter an answer.");
    if (answer !== confirm) return setError("Answers do not match.");
    setBusy(true);
    setError("");
    try {
      await setSecurityQuestion({ question: q, answer: answer.trim(), currentAnswer: current.trim() });
      onDone();
    } catch (e: any) {
      setError(e?.message || "Could not save Security Question.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Security Question" onClose={() => !busy && onClose()}>
      <p className={muted}>
        This answer will be required before you can change your password or Security PIN — pick something only you would know.
      </p>
      {oldQuestion && (
        <>
          <p className={muted}>Current question: {oldQuestion}</p>
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current answer" disabled={busy} className={input} />
        </>
      )}
      <select value={question} onChange={(e) => setQuestion(e.target.value)} disabled={busy} className={input}>
        {SECURITY_QUESTIONS.map((q) => (
          <option key={q}>{q}</option>
        ))}
      </select>
      {question === "Custom question" && (
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Your question" disabled={busy} className={input} />
      )}
      <input type="password" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Answer" disabled={busy} className={input} />
      <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm answer" disabled={busy} className={input} />
      {error && <p className={bad}>{error}</p>}
      <div className="flex gap-2">
        <button type="button" className={secondary} disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className={primary} disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

// Help & Support / Feedback & Report — sent to the server, like the app.
function SendDialog({ kind, onClose, onDone }: { kind: "help" | "feedback"; onClose: () => void; onDone: (m: string) => void }) {
  const help = kind === "help";
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    if (!text.trim()) return setError(help ? "Describe your issue first." : "Enter your feedback or report first.");
    setBusy(true);
    setError("");
    try {
      await (help ? submitSupportRequest : submitFeedback)({ message: text.trim() });
      onDone(help ? "Thanks — support has been contacted." : "Thanks — your feedback was sent.");
    } catch (e: any) {
      setError(e?.message || (help ? "Could not send your request. Try again." : "Could not send feedback. Try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={help ? "Help & Support" : "Feedback & Report"} onClose={() => !busy && onClose()}>
      {help && (
        <p className={muted}>
          For account, room, coin or security problems, describe what&apos;s happening below. Include your MIG ID.
        </p>
      )}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 1000))}
        placeholder={help ? "Describe your issue" : "Your feedback / report"}
        className={`${field} h-36 py-3`}
      />
      {error && <p className={bad}>{error}</p>}
      <div className="flex gap-2">
        <button type="button" className={secondary} disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className={primary} disabled={busy} onClick={send}>
          {busy ? "Sending…" : "Send"}
        </button>
      </div>
    </Modal>
  );
}

// 🤝 MigMates: when ON (default), a friend adding me to their Mig needs my ✓ Join first
const mateSettingCall = httpsCallable<{ action: string; review?: boolean }, { review?: boolean }>(functions, "blog");
function MatesReviewRow() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    mateSettingCall({ action: "mateSetting" })
      .then((r) => setOn(r.data?.review !== false))
      .catch(() => setOn(true));
  }, []);
  return (
    <Row
      icon="users"
      tint="#2563EB"
      title="Review MigMates"
      subtitle="Friends who add you to their Mig need your ✓ Join first"
      right={
        <Switch label="Review MigMates"
          on={on !== false}
          disabled={on === null}
          onChange={async (v) => {
            setOn(v);
            try {
              await mateSettingCall({ action: "mateSetting", review: v });
            } catch {
              setOn(!v);
            }
          }}
        />
      }
    />
  );
}

// 🔔 Notifications › friends' new posts (the 🔔 on a friend's profile): on / off,
// quiet hours (held for one morning notification), how many a day, and the
// friends whose bell is on.
type PostNotif = { on: boolean; quietOn: boolean; quietFrom: number; quietTo: number; maxDay: number };
const blogFn = httpsCallable<Record<string, unknown>, Record<string, unknown>>(functions, "blog");
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;
function PostNotifGroup() {
  const [p, setP] = useState<PostNotif | null>(null);
  const [bells, setBells] = useState<{ author: string; mode: string }[] | null>(null);
  const [showBells, setShowBells] = useState(false);
  useEffect(() => {
    blogFn({ action: "postNotif" })
      .then((r) => setP(r.data as unknown as PostNotif))
      .catch(() => setP({ on: true, quietOn: true, quietFrom: 23, quietTo: 7, maxDay: 4 }));
    blogFn({ action: "bellList" })
      .then((r) => setBells(((r.data as { bells?: { author: string; mode: string }[] }).bells) || []))
      .catch(() => setBells([]));
  }, []);
  const change = async (patch: Partial<PostNotif>) => {
    if (!p) return;
    const before = p;
    setP({ ...p, ...patch });
    try {
      const r = await blogFn({ action: "postNotif", ...patch });
      setP(r.data as unknown as PostNotif);
    } catch {
      setP(before);
    }
  };
  const turnOff = async (author: string) => {
    setBells((b) => (b || []).filter((x) => x.author !== author));
    try {
      await blogFn({ action: "bell", author, mode: "off" });
    } catch {
      /* it comes back next time the page opens */
    }
  };
  const sel = "rounded-xl border border-[var(--nt-line)] bg-[var(--nt-raise)] px-2 py-1.5 text-[13.5px] font-semibold text-[var(--nt-ink)] outline-none disabled:opacity-50";
  return (
    <Group title="Notifications">
      <Row
        icon="news"
        tint="#14B88F"
        title="Friends' new posts"
        subtitle="Tap the bell on a friend's profile to get them"
        right={<Switch label="Friends' new posts" on={p?.on !== false} disabled={!p} onChange={(v) => change({ on: v })} />}
      />
      <Row
        icon="moon"
        tint="#5B4BDB"
        title="Quiet at night"
        subtitle={p ? `${hourLabel(p.quietFrom)} – ${hourLabel(p.quietTo)}: sent together in the morning` : "…"}
        right={<Switch label="Quiet at night" on={p?.quietOn !== false} disabled={!p || !p.on} onChange={(v) => change({ quietOn: v })} />}
      />
      {p?.on && p.quietOn && (
        <Row
          icon="clock"
          tint="#5B4BDB"
          title="Quiet hours"
          right={
            <span className="flex shrink-0 items-center gap-1">
              <select className={sel} value={p.quietFrom} onChange={(e) => change({ quietFrom: Number(e.target.value) })}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </select>
              <span className="text-[var(--nt-muted)]">–</span>
              <select className={sel} value={p.quietTo} onChange={(e) => change({ quietTo: Number(e.target.value) })}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </select>
            </span>
          }
        />
      )}
      <Row
        icon="repeat"
        tint="#E8820C"
        title="At most a day"
        subtitle="Posts close together come as one"
        right={
          <select className={sel} disabled={!p || !p.on} value={p?.maxDay ?? 4} onChange={(e) => change({ maxDay: Number(e.target.value) })}>
            {[2, 3, 4, 6, 10].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        }
      />
      <Row
        icon="bell"
        tint="#F5A300"
        title="Friends with the bell on"
        subtitle="Mentions (@you) always come, whatever this says"
        value={bells === null ? "…" : String(bells.length)}
        onClick={() => setShowBells((v) => !v)}
      />
      {showBells && (
        <div className="border-t border-[var(--nt-line)] px-[15px] py-1">
          {bells && bells.length === 0 && <p className="py-3 text-center text-[13px] text-[var(--nt-muted)]">No one yet — open a friend&apos;s profile and tap the bell.</p>}
          {(bells || []).map((b) => (
            <div key={b.author} className="flex items-center gap-2 border-b border-[var(--nt-line)] py-2.5 last:border-0">
              <Link href={`/profile/${encodeURIComponent(b.author)}`} className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[var(--nt-ink)]" data-notranslate>
                {b.author}
              </Link>
              <span className="text-[12px] text-[var(--nt-muted)]">{b.mode === "media" ? "Photos & videos" : "All posts"}</span>
              <button type="button" onClick={() => turnOff(b.author)} className="rounded-full bg-[var(--nt-raise)] px-3 py-1 text-[12.5px] font-semibold text-[var(--nt-error)]">
                Off
              </button>
            </div>
          ))}
        </div>
      )}
    </Group>
  );
}

// 📖 Feed & Story: is "Also share to my story" ticked when I write a Mig?
function StoryAutoGroup() {
  const [p, setP] = useState<{ always: boolean; mediaOnly: boolean } | null>(null);
  useEffect(() => {
    blogFn({ action: "storyAuto" })
      .then((r) => setP({ always: r.data?.always === true, mediaOnly: r.data?.mediaOnly === true }))
      .catch(() => setP({ always: false, mediaOnly: false }));
  }, []);
  const change = async (patch: { always?: boolean; mediaOnly?: boolean }) => {
    if (!p) return;
    const before = p;
    setP({ ...p, ...patch });
    try {
      await blogFn({ action: "storyAuto", ...patch });
    } catch {
      setP(before);
    }
  };
  return (
    <Group title="Feed & Story">
      <Row
        icon="camera"
        tint="#14B88F"
        title="New Migs to my story too"
        subtitle="The “Also share to my story” box starts ticked (5 a day)"
        right={<Switch label="New Migs to my story too" on={p?.always === true} disabled={!p} onChange={(v) => change({ always: v })} />}
      />
      <Row
        icon="photo"
        tint="#2F80ED"
        title="Only photo & video Migs"
        subtitle="Words-only Migs start unticked"
        right={<Switch label="Only photo & video Migs" on={p?.mediaOnly === true} disabled={!p || !p.always} onChange={(v) => change({ mediaOnly: v })} />}
      />
    </Group>
  );
}

// 🔊 the short sound a new emoji message plays in private chat (on by default)
function EmojiSoundsGroup() {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(emojiSoundsOn()), []);
  // 🔊 SoundMig: the short sounds others play in rooms (it was in the room's ⋮ menu)
  const [soundMigOn, setSoundMigOn] = useState(true);
  useEffect(() => setSoundMigOn(!soundsMuted()), []);
  return (
    <Group title="Sounds">
      <Row icon="volume" tint="#F59E0B" title="Emoji sounds" subtitle="A short sound for emoji messages in private chat" value={on ? "On" : "Off"} onClick={() => (setEmojiSounds(!on), setOn(!on))} />
      <Row icon="volume" tint="#059669" title="SoundMig sounds" subtitle="Hear the sounds others play in rooms" value={soundMigOn ? "On" : "Off"} onClick={() => (setSoundsMuted(soundMigOn), setSoundMigOn(!soundMigOn))} />
    </Group>
  );
}
