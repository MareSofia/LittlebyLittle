/* Ponte nativo: gira solo dentro l'app Capacitor. Sostituisce le funzioni del web che
   in una WebView non funzionano (notifiche, download, condivisione file, tasto indietro). */
(function () {
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  const P = cap.Plugins || {};
  const { LocalNotifications, Filesystem, Share, App, StatusBar } = P;

  /* ---------- barra di stato ---------- */
  try { StatusBar?.setStyle({ style: "LIGHT" }); StatusBar?.setBackgroundColor({ color: "#f6f4ec" }); } catch (e) {}

  /* ---------- tasto indietro ---------- */
  App?.addListener("backButton", () => {
    const open = [...document.querySelectorAll("dialog[open]")].pop();
    if (open) { open.close(); return; }
    App.exitApp();
  });

  /* ---------- file: salva in cache e apri il menu "Condividi" ---------- */
  const toBase64 = blob => new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = no;
    r.readAsDataURL(blob);
  });
  async function shareFile(file, title) {
    const written = await Filesystem.writeFile({ path: file.name, data: await toBase64(file), directory: "CACHE" });
    await Share.share({ title, url: written.uri, dialogTitle: title });
  }
  // exportBackup() usa navigator.share: nella WebView non esiste, lo forniamo noi
  navigator.canShare = data => !!(data && data.files && data.files.length);
  navigator.share = async data => {
    try { await shareFile(data.files[0], "Little by Little"); }
    catch (e) {
      if (/cancel/i.test(String(e && (e.message || e)))) { const a = new Error("cancel"); a.name = "AbortError"; throw a; }
      throw e;
    }
  };
  // il pulsante "Nel calendario del telefono" scaricava un .ics
  window.addToPhoneCalendar = async function (id) {
    const t = todoById(id);
    if (!t || !t.date) return;
    const file = new File([icsOf(t)], "little-by-little-promemoria.ics", { type: "text/calendar" });
    try { await shareFile(file, "Little by Little"); } catch (e) {}
  };

  /* ---------- promemoria: notifiche programmate dal sistema (funzionano ad app chiusa) ---------- */
  const CHANNEL = "reminders";
  const idOf = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2147483647 || 1; };
  let permission = null;

  async function allowed() {
    if (!LocalNotifications) return false;
    if (permission === true) return true;
    try {
      let p = await LocalNotifications.checkPermissions();
      if (p.display === "prompt" || p.display === "prompt-with-rationale") p = await LocalNotifications.requestPermissions();
      permission = p.display === "granted";
    } catch (e) { permission = false; }
    return permission;
  }
  let scheduling = Promise.resolve();
  function scheduleReminders() {
    scheduling = scheduling.then(async () => {
      if (!LocalNotifications) return;
      try {
        const pending = (await LocalNotifications.getPending()).notifications;
        if (pending.length) await LocalNotifications.cancel({ notifications: pending.map(n => ({ id: n.id })) });
        const now = new Date();
        const list = data.todos.filter(t => !t.done).map(t => ({ t, at: remindAt(t) })).filter(x => x.at && x.at > now);
        if (!list.length || !(await allowed())) return;
        try {
          await LocalNotifications.createChannel({ id: CHANNEL, name: "Promemoria", importance: 4, visibility: 1 });
        } catch (e) {}
        await LocalNotifications.schedule({
          notifications: list.map(({ t, at }) => ({
            id: idOf(t.id), title: "Little by Little", body: t.title, channelId: CHANNEL,
            schedule: { at, allowWhileIdle: true }
          }))
        });
      } catch (e) { console.warn("promemoria non programmati", e); }
    }).catch(() => {});
    return scheduling;
  }

  // ogni salvataggio dei dati riprogramma le notifiche
  const baseSave = window.saveData;
  window.saveData = function () { const r = baseSave.apply(this, arguments); scheduleReminders(); return r; };
  // la notifica "mentre l'app è aperta" ora la manda già il sistema: niente doppioni
  window.notifyPhone = async function () {};
  scheduleReminders();

  document.addEventListener("visibilitychange", () => { if (!document.hidden) scheduleReminders(); });
})();
