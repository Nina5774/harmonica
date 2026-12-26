// ===== עזרה כשאין גישה למיקרופון =====
// אתרים לא יכולים לפתוח את מסך ההגדרות של הדפדפן, ולכן מציגים הוראות
// מותאמות למכשיר ולדפדפן, וקישור לדף העזרה הרשמי כשיש כזה.

function detectDevice() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const browser = /CriOS/.test(ua) ? "chrome"
    : /FxiOS|Firefox/.test(ua) ? "firefox"
    : /Edg/.test(ua) ? "edge"
    : /SamsungBrowser/.test(ua) ? "samsung"
    : /Chrome/.test(ua) ? "chrome"
    : /Safari/.test(ua) ? "safari"
    : "other";
  const os = ios ? "ios" : android ? "android" : /Mac/.test(ua) ? "mac" : /Windows/.test(ua) ? "windows" : "other";
  return { os, browser };
}

// סוג הבעיה לפי השגיאה שהדפדפן החזיר
function micErrorKind(e) {
  if (window.top !== window.self) return "embedded";
  if (!window.isSecureContext || !navigator.mediaDevices) return "unsupported";
  if (e && (e.name === "NotFoundError" || e.name === "OverconstrainedError")) return "no-device";
  if (e && (e.name === "NotReadableError" || e.name === "AbortError")) return "busy";
  return "denied";
}

const MIC_HELP_LINKS = {
  chrome: "https://support.google.com/chrome/answer/2693767?hl=iw",
  firefox: "https://support.mozilla.org/he/kb/how-manage-your-camera-and-microphone-permissions",
};

function micSteps({ os, browser }) {
  if (os === "ios") {
    if (browser === "chrome") {
      return ["פתחו את <b>הגדרות</b> של האייפון/אייפד.", "גללו ובחרו <b>Chrome</b>.", "הפעילו את <b>מיקרופון</b>.", "חזרו לאתר, רעננו את הדף ונסו שוב."];
    }
    return [
      "בשורת הכתובת של Safari, לחצו על <b>aA</b> (או על סמל ההגדרות) ובחרו <b>הגדרות אתר</b>.",
      "ליד <b>מיקרופון</b> בחרו <b>אפשר</b>.",
      "אם זה לא עוזר: <b>הגדרות</b> של המכשיר ← <b>Safari</b> ← <b>מיקרופון</b> ← <b>שאל</b> או <b>אפשר</b>.",
      "רעננו את הדף ונסו שוב.",
    ];
  }
  if (os === "android") {
    return [
      "לחצו על הסמל שמשמאל לכתובת האתר (מנעול או סמל הגדרות).",
      "בחרו <b>הרשאות</b> ← <b>מיקרופון</b> ← <b>אפשר</b>.",
      "אם עדיין חסום: <b>הגדרות</b> הטלפון ← <b>אפליקציות</b> ← הדפדפן ← <b>הרשאות</b> ← <b>מיקרופון</b> ← <b>אפשר</b>.",
      "רעננו את הדף ונסו שוב.",
    ];
  }
  const steps = browser === "firefox"
    ? ["לחצו על סמל המיקרופון או המנעול בשורת הכתובת.", "הסירו את החסימה של המיקרופון.", "רעננו את הדף ונסו שוב."]
    : browser === "safari"
      ? ["בתפריט <b>Safari</b> בחרו <b>הגדרות</b> ← <b>אתרים</b> ← <b>מיקרופון</b>.", "ליד האתר הזה בחרו <b>אפשר</b>.", "רעננו את הדף ונסו שוב."]
      : ["לחצו על הסמל שמשמאל לכתובת האתר (מנעול או סמל הגדרות).", "ליד <b>מיקרופון</b> בחרו <b>אפשר</b>.", "רעננו את הדף ונסו שוב."];
  if (os === "mac") steps.push("עדיין לא עובד? <b>הגדרות המערכת</b> ← <b>פרטיות ואבטחה</b> ← <b>מיקרופון</b>, וודאו שהדפדפן מסומן.");
  if (os === "windows") steps.push("עדיין לא עובד? <b>הגדרות</b> של Windows ← <b>פרטיות ואבטחה</b> ← <b>מיקרופון</b>, וודאו שהגישה פתוחה לדפדפן.");
  return steps;
}

// מחזיר {message, help, title}: הודעה קצרה, הוראות מפורטות (HTML) וכותרת להוראות
function micHelp(e) {
  const kind = micErrorKind(e);
  const url = location.href.split("#")[0];
  if (kind === "embedded" || kind === "unsupported") {
    return {
      message: "אי אפשר להקליט כאן. כנראה האתר פתוח בתוך אפליקציה אחרת.",
      help: `פתחו את האתר ישירות בדפדפן (Chrome או Safari), ושם ההקלטה תעבוד:<br>
        <a href="${url}" target="_blank" rel="noopener">פתיחת האתר בדפדפן ↗</a>`,
      title: "מה עושים?",
    };
  }
  if (kind === "no-device") {
    return { message: "לא נמצא מיקרופון במכשיר.", help: "חברו מיקרופון או אוזניות עם מיקרופון, ונסו שוב.", title: "מה עושים?" };
  }
  if (kind === "busy") {
    return {
      message: "המיקרופון תפוס.",
      help: "אולי תוכנה אחרת משתמשת בו, למשל שיחת וידאו. סגרו אותה ונסו שוב.",
      title: "מה עושים?",
    };
  }
  const device = detectDevice();
  const link = MIC_HELP_LINKS[device.browser];
  return {
    message: "אין גישה למיקרופון. צריך לאשר לדפדפן להשתמש בו.",
    help: `<ol>${micSteps(device).map((s) => `<li>${s}</li>`).join("")}</ol>
      ${link ? `<a href="${link}" target="_blank" rel="noopener">מדריך מלא באתר של הדפדפן ↗</a>` : ""}`,
    title: "איך מאשרים גישה למיקרופון?",
  };
}
