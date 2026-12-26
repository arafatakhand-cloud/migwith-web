"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { r2Upload } from "../../../lib/r2Upload";
import { db, storage } from "../../../lib/firebase";
import { useCurrentUser } from "../../../lib/useCurrentUser";
import { PageShell } from "../../_components/PageShell";
import { PhotoCropDialog } from "../../_components/PhotoCropDialog";
import { CountryPickerDialog } from "../../_components/CountryPicker";
import { countryFlag, countryInfoFor } from "../../../lib/countries";
import { NightIcon, NightRound, NIGHT_PRIMARY, NIGHT_SECONDARY } from "../../_components/night/parts";
import { AuthField } from "../../_components/night/Auth";
import { RingPhoto } from "../../_components/night/ProfileParts";
import { WalletSheet } from "../../_components/night/WalletParts";
import { getProfileDetails, saveProfileDetails } from "../../../lib/blocks";
import { flashToast } from "../../../lib/flashToast";

// Same fields and storage paths as the app's EditProfilePage (MainActivity.kt).

const RELATIONSHIPS = ["Single", "In a Relationship", "Married", "Divorced", "Widowed", "Prefer not to say"];
const GENDERS = ["Male", "Female", "Others"];
// Nobody may look like the founder or staff through their Full Name.
const RESERVED = new Set(["migwith", "miglife", "admin", "ceo", "staff", "owner", "support", "mod", "moderator", "superadmin"]);
const nameKey = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
// 🖼 Ready-made covers (public/covers). Saved as a full https link, so the app
// (and older app versions) show them like any uploaded cover.
const COVER_BASE = "https://web.miglife.app/covers";
const READY_COVERS = ["aurora", "sunset", "mint", "night", "gold", "berry"];
const BIO_MAX = 200;

export default function EditProfilePage() {
  const router = useRouter();
  const { user, username, loading } = useCurrentUser();

  const [loaded, setLoaded] = useState(false);
  const [fullName, setFullName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("");
  const [countryOpen, setCountryOpen] = useState(false);
  // 🔒 Profile Lock (miglife secret): country locked → set once, never changed
  const [savedCountry, setSavedCountry] = useState("");
  const [countryLockOn, setCountryLockOn] = useState(false);
  useEffect(() => {
    getDoc(doc(db, "app_settings", "profile_lock"))
      .then((d) => setCountryLockOn(d.get("country") === true))
      .catch(() => {});
  }, []);
  const countryLocked = countryLockOn && !!savedCountry;
  const openCountry = () => (countryLocked ? flashToast("🔒 Country can't be changed right now.") : setCountryOpen(true));
  const [gender, setGender] = useState("Male");
  const [relationship, setRelationship] = useState("Single");
  const [photoUrl, setPhotoUrl] = useState("");
  const [coverPhotoUrl, setCoverPhotoUrl] = useState("");
  const [uploading, setUploading] = useState("");
  // A picked profile photo opens the crop editor first (like the app).
  const [cropFile, setCropFile] = useState<File | null>(null);
  // The cover gets the same editor with a wide frame (3.2 : 1, like the app).
  const [coverCropFile, setCoverCropFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  // 🖼 the "Change cover" sheet: camera / gallery / ready-made / remove
  const [coverSheet, setCoverSheet] = useState(false);
  const [pickedCover, setPickedCover] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || !username) return;
    // 🔒 the details are in profile_details/{uid} now (an account not moved
    // yet still has them on users/{uid})
    Promise.all([getDoc(doc(db, "users", user.uid)), getProfileDetails(user.uid)])
      .then(([snap, det]) => {
        const x = snap.data() || {};
        const pick = (k: keyof typeof det) => det[k] || String(x[k] || "").trim();
        setFullName(pick("fullName") || username);
        setDateOfBirth(pick("dateOfBirth"));
        setBio(pick("bio"));
        setCountry(String(x.country || "").trim());
        setSavedCountry(String(x.country || "").trim());
        if (x.gender) setGender(String(x.gender));
        if (pick("relationship")) setRelationship(pick("relationship"));
        setPhotoUrl(String(x.photoUrl || x.profilePic || x.avatarUrl || x.imageUrl || "").trim());
        setCoverPhotoUrl(pick("coverPhotoUrl"));
        setLoaded(true);
      })
      .catch(() => setError("Could not load your profile."));
  }, [user, username]);

  const upload = async (kind: "photo" | "cover", file: Blob | undefined) => {
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("The image must be smaller than 10 MB.");
      return;
    }
    setUploading(kind);
    setError("");
    try {
      // ☁️ R2 first; Firebase Storage when R2 is not set up
      let url = await r2Upload(kind === "photo" ? "profile_picture" : "cover_picture", file);
      if (!url) {
        const path = kind === "photo" ? `profile_pictures/${user.uid}.jpg` : `cover_pictures/${user.uid}.jpg`;
        const r = ref(storage, path);
        await uploadBytes(r, file, { contentType: file.type });
        url = await getDownloadURL(r);
      }
      if (kind === "photo") await setDoc(doc(db, "users", user.uid), { photoUrl: url }, { merge: true });
      else await saveProfileDetails(user.uid, username, { coverPhotoUrl: url });
      if (kind === "photo") setPhotoUrl(url);
      else setCoverPhotoUrl(url);
    } catch (err) {
      console.error(err);
      setError("Upload failed. Please try again.");
    } finally {
      setUploading("");
    }
  };

  // A ready-made cover, or "" to take the cover away.
  const setCoverLink = async (url: string) => {
    if (!user) return;
    setUploading("cover");
    setError("");
    try {
      await saveProfileDetails(user.uid, username, { coverPhotoUrl: url });
      // an account not moved yet may still keep an old cover on users/{uid}
      if (!url) await setDoc(doc(db, "users", user.uid), { coverPhotoUrl: "" }, { merge: true }).catch(() => {});
      setCoverPhotoUrl(url);
      setCoverSheet(false);
    } catch (err) {
      console.error(err);
      setError("Could not change the cover. Please try again.");
    } finally {
      setUploading("");
    }
  };

  const save = async () => {
    if (!user) return;
    const cleanName = fullName.trim() || username;
    if (RESERVED.has(nameKey(cleanName)) && nameKey(cleanName) !== nameKey(username)) {
      setError("This name is reserved. Please choose a different Full Name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await Promise.all([
        setDoc(doc(db, "users", user.uid), { country: country.trim(), gender }, { merge: true }),
        // 🔒 private details: profile_details/{uid}
        saveProfileDetails(user.uid, username, {
          fullName: cleanName,
          dateOfBirth: dateOfBirth.trim(),
          bio: bio.trim(),
          relationship,
        }),
      ]);
      leave();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Could not save profile.");
      setSaving(false);
    }
  };

  // ‹ and Save go BACK to the page that opened Edit Profile (the profile), like
  // the app. Opening the profile as a new page instead made a loop: the
  // profile's ‹ went back to Edit Profile, whose ‹ opened the profile again …
  const leave = () => {
    if (window.history.length > 1) router.back();
    else router.replace(`/profile/${encodeURIComponent(username || "me")}`);
  };

  if (!loading && !user) {
    return (
      <PageShell light pale noTopBar>
        <div data-night="" data-nodark="" className="nt mx-auto flex min-h-dvh max-w-[520px] flex-col items-center justify-center px-[18px]">
          <Link href="/login" className={`${NIGHT_PRIMARY} h-12 px-8 text-[16px]`}>
            Log in
          </Link>
        </div>
      </PageShell>
    );
  }

  const pickCoverFile = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Please choose an image.");
    setCoverSheet(false);
    setCoverCropFile(f);
  };
  const lbl = "mb-1.5 ml-2 block text-[13px] font-semibold text-[var(--nt-soft)]";
  const ci = countryInfoFor(country);
  const file = (capture: boolean) => (
    <input
      type="file"
      accept="image/*"
      capture={capture ? "environment" : undefined}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        pickCoverFile(f);
      }}
    />
  );

  return (
    <PageShell light pale noTopBar>
      {/* 🌙 Night look, like the rest of the app */}
      <div data-night="" data-nodark="" className="nt mx-auto min-h-dvh max-w-[520px]">
        <div className="flex items-center gap-[13px] px-[18px] pb-3.5 pt-[max(10px,env(safe-area-inset-top))]">
          <NightRound icon="back" label="Back" onClick={leave} />
          <h1 className="nt-display min-w-0 flex-1 truncate text-[27px] font-extrabold">Edit profile</h1>
        </div>

        {!loaded ? (
          <p className="py-16 text-center text-[var(--nt-muted)]">{error || "Loading…"}</p>
        ) : (
          <>
            {/* 👀 the cover and the photo, as others see them */}
            <div className="px-[18px]">
              <button
                type="button"
                onClick={() => {
                  setPickedCover("");
                  setCoverSheet(true);
                }}
                className="relative block h-[150px] w-full overflow-hidden rounded-[28px] bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF]"
              >
                {coverPhotoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverPhotoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                )}
                <span className="absolute right-3 top-3 flex h-9 items-center gap-1.5 rounded-full bg-black/55 px-3.5 text-[13px] font-semibold text-white">
                  <NightIcon name="camera" size={16} />
                  {uploading === "cover" ? "Uploading…" : "Change cover"}
                </span>
              </button>
            </div>
            <div className="-mt-[66px] flex justify-center">
              <label className="relative block cursor-pointer">
                <RingPhoto name={username} photo={photoUrl} vip={false} />
                {uploading === "photo" && <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-[13px] font-semibold text-white">Uploading…</span>}
                <span className="absolute bottom-1.5 right-0 flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-[var(--nt-night)] bg-gradient-to-br from-[#3D7BFF] to-[#8B5CFF] text-white">
                  <NightIcon name="camera" size={18} />
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  aria-label="Change profile photo"
                  disabled={!!uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    if (!f.type.startsWith("image/")) return setError("Please choose an image.");
                    setCropFile(f);
                  }}
                />
              </label>
            </div>
            <p data-notranslate="" className="nt-display mt-1 truncate px-[18px] text-center text-[22px] font-extrabold">{username}</p>
            <p className="text-center text-[13px] text-[var(--nt-muted)]">Tap the photo or the cover to change it</p>

            <div className="mt-5 space-y-3.5 px-[18px]">
              <div>
                <span className={lbl}>miG ID</span>
                <p className="nt-field flex h-14 items-center gap-3 px-4 text-[var(--nt-muted)]">
                  <NightIcon name="lock" size={20} />
                  <span data-notranslate="" className="min-w-0 flex-1 truncate text-[16.5px] font-medium">{username}</span>
                  <span className="shrink-0 text-[12.5px]">Can&apos;t be changed</span>
                </p>
              </div>
              <div>
                <span className={lbl}>Full name</span>
                <AuthField icon="user" aria-label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={40} />
              </div>
              <div>
                <span className={lbl}>Bio</span>
                <label className="nt-field flex items-start gap-3 px-4 py-3.5">
                  <NightIcon name="edit" size={20} className="mt-0.5 text-[var(--nt-muted)]" />
                  <textarea
                    aria-label="Bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
                    maxLength={BIO_MAX}
                    rows={3}
                    placeholder="Say something about you…"
                    className="min-w-0 flex-1 resize-none bg-transparent text-[16px] font-medium text-[var(--nt-ink)] outline-none placeholder:font-normal placeholder:text-[var(--nt-muted)]"
                  />
                </label>
                <p className="mr-2 mt-1 text-right text-[12px] text-[var(--nt-muted)]">
                  {bio.length}/{BIO_MAX}
                </p>
              </div>
              <div>
                <span className={lbl}>Gender</span>
                <div className="nt-field flex h-14 gap-1 p-1">
                  {GENDERS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={gender === g}
                      onClick={() => setGender(g)}
                      className={`flex-1 rounded-2xl text-[15.5px] ${gender === g ? "bg-gradient-to-r from-[#3D7BFF] to-[#8B5CFF] font-semibold text-white" : "font-medium text-[var(--nt-soft)]"}`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <span className={lbl}>Birthday</span>
                  <label className="nt-field flex h-14 items-center gap-2 px-3.5">
                    <NightIcon name="calendar" size={20} className="text-[var(--nt-muted)]" />
                    <input type="date" aria-label="Birthday" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="min-w-0 flex-1 bg-transparent text-[14.5px] font-medium text-[var(--nt-ink)] outline-none" />
                  </label>
                </div>
                <div className="min-w-0">
                  <span className={lbl}>Country</span>
                  <button type="button" onClick={openCountry} className="nt-field flex h-14 w-full items-center gap-2 px-3.5 text-left">
                    {ci ? <span className="text-[18px] leading-none">{countryFlag(ci.iso)}</span> : <NightIcon name="globe" size={20} className="text-[var(--nt-muted)]" />}
                    <span className={`min-w-0 flex-1 truncate text-[15px] ${country ? "font-medium" : "text-[var(--nt-muted)]"}`}>{country || "Select"}</span>
                    <NightIcon name={countryLocked ? "lock" : "down"} size={16} className="text-[var(--nt-muted)]" />
                  </button>
                </div>
              </div>
              <div>
                <span className={lbl}>Relationship</span>
                <label className="nt-field flex h-14 items-center gap-3 px-4">
                  <NightIcon name="heart" size={20} className="text-[var(--nt-muted)]" />
                  <select aria-label="Relationship" value={relationship} onChange={(e) => setRelationship(e.target.value)} className="min-w-0 flex-1 appearance-none bg-transparent text-[16px] font-medium text-[var(--nt-ink)] outline-none">
                    {RELATIONSHIPS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <NightIcon name="down" size={18} className="pointer-events-none text-[var(--nt-muted)]" />
                </label>
              </div>
              {error && <p className="px-2 text-[14px] font-medium text-[var(--nt-error)]">{error}</p>}
            </div>

            {/* always in reach */}
            <div className="sticky bottom-0 z-20 mt-4 bg-gradient-to-t from-[var(--nt-night)] via-[var(--nt-night)] to-transparent px-[18px] pb-[max(14px,env(safe-area-inset-bottom))] pt-4">
              <button type="button" onClick={save} disabled={saving || !!uploading} className={`${NIGHT_PRIMARY} h-[54px] w-full text-[17px]`}>
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Change cover: camera · gallery · ready-made · remove */}
      {coverSheet && (
        <WalletSheet title="Change cover" sub="Upload your own, or pick one" onAway={() => setCoverSheet(false)} onClose={() => setCoverSheet(false)}>
          <div className="flex gap-2.5">
            <label className={`${NIGHT_SECONDARY} h-12 flex-1 cursor-pointer gap-2 text-[15px]`}>
              <NightIcon name="camera" size={18} />
              Camera
              {file(true)}
            </label>
            <label className={`${NIGHT_SECONDARY} h-12 flex-1 cursor-pointer gap-2 text-[15px]`}>
              <NightIcon name="photo" size={18} />
              Gallery
              {file(false)}
            </label>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {READY_COVERS.map((name) => {
              const url = `${COVER_BASE}/${name}.jpg`;
              const on = (pickedCover || coverPhotoUrl) === url;
              return (
                <button
                  key={name}
                  type="button"
                  aria-label={`Cover ${name}`}
                  aria-pressed={on}
                  onClick={() => setPickedCover(url)}
                  className={`relative h-16 overflow-hidden rounded-[16px] border-[3px] ${on ? "border-[#3D7BFF]" : "border-transparent"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/covers/${name}.jpg`} alt="" className="h-full w-full object-cover" />
                  {on && (
                    <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#3D7BFF] text-white">
                      <NightIcon name="check" size={13} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mb-1 mt-3.5 flex gap-2.5">
            <button type="button" disabled={!coverPhotoUrl || !!uploading} onClick={() => setCoverLink("")} className={`${NIGHT_SECONDARY} h-12 flex-1 !text-[var(--nt-error)] text-[15px] disabled:opacity-40`}>
              Remove
            </button>
            <button type="button" disabled={!pickedCover || pickedCover === coverPhotoUrl || !!uploading} onClick={() => setCoverLink(pickedCover)} className={`${NIGHT_PRIMARY} h-12 flex-[1.4] text-[15.5px]`}>
              {uploading === "cover" ? "Saving…" : "Use this"}
            </button>
          </div>
        </WalletSheet>
      )}

      {countryOpen && (
        <CountryPickerDialog
          selected={country}
          onPick={(n) => {
            setCountry(n);
            setCountryOpen(false);
          }}
          onClose={() => setCountryOpen(false)}
        />
      )}
      {cropFile && (
        <PhotoCropDialog
          file={cropFile}
          frameAspect={1}
          round
          outWidth={560}
          hint="Drag to move · pinch or scroll to zoom · the circle is your profile photo"
          onCancel={() => setCropFile(null)}
          onCropped={(jpeg) => {
            setCropFile(null);
            upload("photo", jpeg);
          }}
        />
      )}
      {coverCropFile && (
        <PhotoCropDialog
          file={coverCropFile}
          frameAspect={3.2}
          round={false}
          outWidth={1280}
          hint="Drag to move · pinch or scroll to zoom · the frame is your cover photo"
          onCancel={() => setCoverCropFile(null)}
          onCropped={(jpeg) => {
            setCoverCropFile(null);
            upload("cover", jpeg);
          }}
        />
      )}
    </PageShell>
  );
}
