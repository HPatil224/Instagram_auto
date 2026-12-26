# Setup Guide (Windows + PowerShell)

Follow these steps to configure your free accounts and Meta Developer App before running **M1**.

---

## 1. Prerequisites
* **Node.js 22+** and **npm 10+**
* **cloudflared** (for local HTTPS webhook URL):
  ```powershell
  winget install --id Cloudflare.cloudflared
  ```

---

## 2. Free MongoDB Atlas Cluster
1. Create a free account at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas) and deploy an **M0 Free** cluster.
2. Under **Database Access**, create a database user with Read/Write permissions.
3. Under **Network Access**, add your IP (or `0.0.0.0/0` for local dev convenience).
4. Click **Connect -> Drivers**, copy the `mongodb+srv://...` URI, and paste it into `.env` as `MONGODB_URI` (include database name `apex_jee_ig`).

---

## 3. Free Gemini API Key (and Optional Groq)
1. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and create a free API key.
2. Set `LLM_PROVIDER=gemini` and `GEMINI_API_KEY=...` in `.env`.
3. *(Optional)* Get a free key at [console.groq.com](https://console.groq.com) if you want to test swapping `LLM_PROVIDER=groq`.

---

## 4. Free Cloudinary Account (for M5 Media Publishing)
1. Sign up at [cloudinary.com](https://cloudinary.com) (free tier).
2. From the **Dashboard**, copy **Cloud Name**, **API Key**, and **API Secret** into `.env`:
   * `CLOUDINARY_CLOUD_NAME`
   * `CLOUDINARY_API_KEY`
   * `CLOUDINARY_API_SECRET`

---

## 5. Meta Developer App & Instagram Professional Account
> **Important:** Use the **Instagram API with Unified Login (`graph.facebook.com`)** via a **Meta Business Portfolio**.

### A. Prepare Your Accounts
1. Ensure your test Instagram account is a **Public** **Professional Account** (Business or Creator):
   * Instagram App -> **Settings and activity -> Account type and tools -> Switch to professional account**.
2. Create or use a **Facebook Page** and link your Instagram Professional account to it:
   * Facebook Page -> **Settings -> Linked accounts -> Instagram -> Connect account**.
3. Put both the Facebook Page and Instagram account inside a **Meta Business Portfolio** at [business.facebook.com](https://business.facebook.com) (**Business Settings -> Accounts -> Pages / Instagram accounts**).

### B. Create the Meta App
1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps) -> **Create App**.
2. Choose **Other** -> **Business** app type.
3. Link it to your **Business Portfolio** when prompted.
4. In **App Settings -> Basic**, copy:
   * **App ID** -> `META_APP_ID` in `.env`
   * **App Secret** -> `META_APP_SECRET` in `.env`
5. Add **Use Cases / Products**:
   * Add **Instagram** / **Facebook Login for Business** (or **Webhooks** + **Messenger/Instagram Messaging** depending on the current dashboard layout).
   * Ensure your Facebook account and any test Instagram account you comment/DM from hold an **Admin / Developer / Tester** role under **App Roles -> Roles** while the app is in **Development Mode**.

### C. Generate a Token & Find Your IDs (Graph API Explorer)
1. Open [developers.facebook.com/tools/explorer](https://developers.facebook.com/tools/explorer/).
2. Select your Meta App in the top-right dropdown.
3. Under **User or Page**, click **Generate Access Token** and grant these permissions:
   * `instagram_basic`
   * `instagram_manage_comments`
   * `instagram_manage_messages`
   * `instagram_content_publish`
   * `pages_show_list`
   * `pages_read_engagement`
   * `pages_manage_metadata`
   * `business_management`
   * *(If prompted by `/messages`, also include `pages_messaging`)*
4. Query your Page & linked Instagram ID:
   ```text
   me/accounts?fields=id,name,access_token,instagram_business_account{id,username}
   ```
5. Copy:
   * Page `id` -> `META_PAGE_ID`
   * Page `access_token` -> `META_ACCESS_TOKEN` *(for long-lived/page tokens, you can exchange via Access Token Debugger -> Extend Access Token)*
   * `instagram_business_account.id` -> `META_IG_USER_ID`

### D. Configure Webhooks (Done in M1 with `cloudflared`)
1. Start your local server on port `4000`, then in a second PowerShell window run:
   ```powershell
   cloudflared tunnel --url http://localhost:4000
   ```
2. Copy the `https://*.trycloudflare.com` URL.
3. In Meta App Dashboard -> **Webhooks** (or **Instagram -> API setup with Facebook login -> Webhooks**):
   * Select **Instagram** object.
   * **Callback URL:** `https://<your-tunnel>.trycloudflare.com/webhooks/instagram`
   * **Verify Token:** Same value as `META_VERIFY_TOKEN` in `.env`.
   * Click **Verify and Save**, then subscribe to **`comments`** and **`messages`**.
4. Also subscribe your Facebook Page to the app (we will provide a helper script/endpoint in **M1** for `POST /{page-id}/subscribed_apps`).
