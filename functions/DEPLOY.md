# Deploy notes (owner runs these)

Project: `migwith-mumbai`. Functions region: `asia-south1`.

## Latest changes that need a deploy

Deploy only the functions that changed:

```bash
firebase deploy --only functions:manageFounder,functions:changeManagementRole,functions:getLudoContest,functions:ceoLudoContest,functions:onCoinTransactionCreated --project migwith-mumbai
```

- `manageFounder`: founder and staff/admin permissions, permission mails.
- `changeManagementRole`: role Alerts and role Mails (Mentor, Merchant, Country Representative, Executive Board, Elite).
- `getLudoContest` / `ceoLudoContest`: Game Contests (start, stop, reset, edit, delete, prize).
- `onCoinTransactionCreated`: counts wins for every game contest.

## 🪙 Welcome Bonus (Secret → Welcome Bonus)

⚠️ This repo's `functions/index.js` is older than the deployed one (launchBonus
and others are missing here), so do NOT deploy this whole file. Make these
4 changes in your real `index.js`:

1. Replace `const WELCOME_BONUS_COINS = 200;` with the
   `WELCOME_BONUS_DEFAULT` / `WELCOME_BONUS_MAX` / `getWelcomeBonusCoins()`
   block from this repo.
2. `recordWelcomeBonus(uid, username)` → `recordWelcomeBonus(uid, username, coins)`,
   first line `if (!(coins > 0)) return;`, and every `WELCOME_BONUS_COINS`
   inside it → `coins`.
3. In `createNormalUserId` and `ceoCreateUserId`: add
   `const welcomeCoins = await getWelcomeBonusCoins();` just before
   `db.collection("users").doc(newUserRecord.uid).set({`, use
   `balance: welcomeCoins, welcomeBonus: welcomeCoins,` and
   `await recordWelcomeBonus(newUserRecord.uid, migId, welcomeCoins);`.
4. Copy `exports.welcomeBonusConfig = …` (just above `isMigIdTaken`).

```bash
firebase deploy --only functions:welcomeBonusConfig,functions:createNormalUserId,functions:ceoCreateUserId --project migwith-mumbai
```

## Firestore rules

```bash
firebase deploy --only firestore:rules --project migwith-mumbai
```

(`firestore.rules` in the repo root.)

## After deploy

- In the app: Clean → Rebuild.
- If a button says `internal [0]`, the function was not deployed yet.
