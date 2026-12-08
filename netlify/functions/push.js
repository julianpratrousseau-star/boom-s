// Envoie une notification push (OneSignal) aux autres membres d'une conversation.
// La clé secrète OneSignal reste ICI (variables d'environnement Netlify), jamais dans le site.
const FIREBASE_API_KEY = "AIzaSyBsl4n7yUaaqN0AHAoOoBC9WRmI7QvmFdw"; // clé publique du site (pas secrète)
const PROJECT = "boom-s";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "POST only" };
  try {
    const { token, ref, name, text } = JSON.parse(event.body || "{}");
    if (!token || !/^(chats|groups)\/[A-Za-z0-9_]+$/.test(ref || "")) return { statusCode: 400, body: "bad request" };

    // 1) Qui envoie ? (on vérifie le jeton Firebase)
    const who = await (await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_API_KEY,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: token }) }
    )).json();
    const uid = who.users && who.users[0] && who.users[0].localId;
    if (!uid) return { statusCode: 401, body: "not signed in" };

    // 2) On lit la conversation AVEC le jeton de l'utilisateur : les règles Firestore vérifient qu'il en est membre
    const r = await fetch(
      "https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents/" + ref,
      { headers: { Authorization: "Bearer " + token } }
    );
    if (!r.ok) return { statusCode: 403, body: "forbidden" };
    const doc = await r.json();
    const f = doc.fields || {};
    const members = ((f.members && f.members.arrayValue.values) || []).map((v) => v.stringValue);
    if (!members.includes(uid)) return { statusCode: 403, body: "not a member" };
    const to = members.filter((m) => m !== uid);
    if (!to.length) return { statusCode: 200, body: "nobody" };

    const isGroup = ref.startsWith("groups/");
    const groupName = isGroup && f.name ? f.name.stringValue : "";
    const sender = String(name || "Quelqu'un").slice(0, 30);
    const body = String(text || "a envoyé un message").slice(0, 120);

    // 3) Envoi OneSignal
    const res = await fetch("https://api.onesignal.com/notifications?c=push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Key " + process.env.ONESIGNAL_API_KEY },
      body: JSON.stringify({
        app_id: process.env.ONESIGNAL_APP_ID,
        target_channel: "push",
        include_aliases: { external_id: to },
        headings: { en: isGroup ? groupName : sender, fr: isGroup ? groupName : sender },
        contents: { en: isGroup ? sender + " : " + body : body, fr: isGroup ? sender + " : " + body : body },
        url: "https://boom-ss.netlify.app/",
        web_push_topic: ref.replace("/", "-"),
      }),
    });
    return { statusCode: res.ok ? 200 : 502, body: res.ok ? "ok" : "onesignal error" };
  } catch (e) {
    return { statusCode: 500, body: "error" };
  }
};
