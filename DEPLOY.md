# Putting the software online — step by step

Once it is online you get one web address that works on the shop PC **and**
on every phone, installs like a real app, and keeps working when the internet
drops.

---

## First: which host?

| | Cost | Good for you? |
|---|---|---|
| **GitHub Pages** | **Free forever** | ✅ Yes — this app is a plain website, which is exactly what Pages is for |
| Railway | Small trial credit, then **$5/month minimum** | Works, but you are paying for a server you do not need |

Railway removed its free tier. Your app has no backend — nothing runs on a
server, everything happens inside the browser — so Pages does the same job for
₹0. **Follow Path A.** Path B is there in case you still want Railway; the
`Dockerfile` and `Caddyfile` for it are already in the folder.

---

# PATH A — GitHub Pages (free, recommended)

## Step 1 — Log in to GitHub, once

Open a **new** PowerShell or Terminal window and run:

```bash
"C:\Program Files\GitHub CLI\gh.exe" auth login
```

Answer the questions with the arrow keys and Enter:

| Question | Answer |
|---|---|
| What account do you want to log into? | **GitHub.com** |
| What is your preferred protocol? | **HTTPS** |
| Authenticate Git with your GitHub credentials? | **Yes** |
| How would you like to authenticate? | **Login with a web browser** |

It shows a one-time code like `A1B2-C3D4`. Copy it, press Enter, your browser
opens, paste the code, press **Authorize**. Come back to the window — it will
say *Logged in as ...*

You only ever do this once on this PC.

## Step 2 — Create the repository and push

```bash
cd "C:\Users\Saketh chintawar\Downloads\WEBSITE"
"C:\Program Files\GitHub CLI\gh.exe" repo create jewellery-billing --public --source=. --remote=origin --push
```

The repository must be **public** — free GitHub accounts can only publish Pages
from a public repository. That is fine: it publishes the program, never your
shop data. Bills, stock and customer details live only in the browser on your
own devices and are never uploaded. Your backup files are excluded by
`.gitignore` so they can never be pushed by accident.

## Step 3 — Switch Pages on

```bash
"C:\Program Files\GitHub CLI\gh.exe" api --method POST /repos/:owner/jewellery-billing/pages -f "source[branch]=main" -f "source[path]=/"
```

Or with the mouse instead: open the repository on github.com →
**Settings** → **Pages** → under *Build and deployment* set
**Source: Deploy from a branch**, **Branch: main**, **Folder: / (root)** →
**Save**.

## Step 4 — Wait two minutes, then open it

Your address will be:

```
https://<your-github-username>.github.io/jewellery-billing/
```

Check progress on the repository's **Actions** tab — when the tick turns
green it is live.

---

# PATH B — Railway (only if you want to pay for it)

1. Go to **railway.app** → **Login with GitHub**.
2. **New Project** → **Deploy from GitHub repo** → pick `jewellery-billing`.
   (Do Path A steps 1 and 2 first — Railway deploys *from* GitHub.)
3. Railway sees the `Dockerfile` and builds it. No settings to change.
4. When it finishes: **Settings** → **Networking** → **Generate Domain**.
5. That gives you `https://something.up.railway.app` — same app, same usage.

The `Dockerfile` uses the Caddy web server and reads Railway's `PORT`
automatically, so there is nothing for you to configure.

---

# Install it on your phone and PC

Once you have the web address:

### Android
1. Open the address in **Chrome**.
2. Menu (⋮) → **Add to Home screen** → **Install**.
3. It gets its own icon and opens full screen, no browser bars.

### iPhone / iPad
1. Open the address in **Safari** (it must be Safari, not Chrome).
2. Share button (□↑) → **Add to Home Screen**.

### Windows PC
1. Open the address in **Chrome** or **Edge**.
2. Click the **install icon** (⊞) at the right of the address bar → **Install**.

After the first visit it works **without internet** — the app caches itself on
the device.

---

# Very important — how your data works

**Each device keeps its own separate data.** A bill made on the phone does not
appear on the PC, and the other way round. This is because everything is
stored inside that device's browser, which is also why it is free, private and
works offline.

So:

- Pick **one device as the billing machine** — normally the shop PC.
- Use the phone for looking things up, taking orders, checking rates.
- To move everything to another device: **Settings → Backup & data →
  Download backup**, copy that one `.json` file across, then **Restore from
  backup** on the other device.
- **Take a backup at the end of every day.** If the browser data is cleared or
  the device is lost, the data goes with it. There is no copy in the cloud.

Anyone who knows your web address can open the app, but they will see an
**empty** app with no data — they cannot see your bills, stock or customers.
Nothing of yours is on the internet.

If you later want the PC and phone to share the same live data, that needs a
real database and a login screen. It can be added — just ask.

---

# Changing the app later

Edit the files, then:

```bash
cd "C:\Users\Saketh chintawar\Downloads\WEBSITE"
git add -A
git commit -m "describe what you changed"
git push
```

GitHub Pages rebuilds by itself in about a minute. Phones pick up the new
version the next time they are opened with internet on.

If you also want the single-file version refreshed:

```bash
powershell -ExecutionPolicy Bypass -File build-standalone.ps1
```

---

# Running it with no internet at all

If the shop internet is down, or you want it purely local:

- **On the PC:** double-click `JewelleryBilling-Standalone.html` — the whole
  program in one file.
- **For the phone over shop WiFi:** double-click `START-SERVER.bat` on the PC
  and leave the window open. It prints a yellow address like
  `http://192.168.1.5:8080` — type that into the phone's browser. Phone and PC
  must be on the same WiFi. If Windows asks about the firewall, tick
  **Private networks** and allow it.

---

# If something goes wrong

| Problem | Fix |
|---|---|
| `gh` is not recognised | Close and reopen the terminal, or use the full path `"C:\Program Files\GitHub CLI\gh.exe"` |
| Page shows 404 after deploying | Wait 2–3 minutes; check the **Actions** tab is green; confirm Pages Branch = `main`, Folder = `/ (root)` |
| Page loads but is blank | Hard-refresh with `Ctrl+Shift+R`. On the phone, close the tab and reopen |
| Old version keeps showing | Close the app fully and reopen with internet on; the service worker updates itself |
| Phone cannot open the local WiFi address | Both must be on the same WiFi; allow the Windows firewall prompt; check the address printed in the black window |
| `repo create` says name already exists | Use another name, e.g. `jewellery-billing-shop`, and change it in the Pages URL too |
