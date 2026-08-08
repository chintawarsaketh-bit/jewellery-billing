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

**No typing. Two files to double-click.**

## Open the folder

Press `Windows key + E` to open File Explorer, then go to:

```
This PC  →  Downloads  →  WEBSITE
```

Inside you will see two files with numbers at the front. Do them in order.

## Step 1 — double-click `1-LOGIN-TO-GITHUB.bat`

A blue window opens and explains what will happen. Press any key to start.

1. The window shows a code like `A1B2-C3D4` — **write it down or copy it**
2. Your web browser opens by itself
3. Type or paste the code into the browser
4. Click the green **Authorize** button
5. Go back to the blue window — it will say **DONE. You are logged in.**

You only ever do this once on this PC.

> If Windows shows a blue "Windows protected your PC" box, click
> **More info** → **Run anyway**. That box appears for any file downloaded or
> newly created; the file is a plain text script you can open in Notepad.

## Step 2 — double-click `2-PUBLISH-ONLINE.bat`

A green window opens and does everything by itself:

- uploads the code to your GitHub account
- switches on the free web hosting
- waits for it to go live (1–2 minutes, you will see dots appear)
- prints your web address, copies it to the clipboard, and opens it

When it finishes you will see:

```
   IT IS LIVE
   Your web address:
   https://<your-username>.github.io/jewellery-billing/
```

The address is already copied — you can paste it straight into WhatsApp and
send it to your own phone.

## What actually gets published

The repository is **public**, because free GitHub accounts can only publish
Pages from a public repository.

That publishes **the program only — never your shop data.** Bills, stock,
customers and rates live inside the browser on your own devices and are never
uploaded anywhere. Your backup files are blocked by `.gitignore` so they can
never be pushed by accident.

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
