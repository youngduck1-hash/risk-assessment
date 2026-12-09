// public/sw.js - 위험성평가 모바일 아이콘 알림 배지용 서비스 워커
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// 알림 터치 시 위험성평가 앱 열기
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) return client.focus();
        }
        if (self.clients.openWindow) return self.clients.openWindow("/");
      })
  );
});

// 앱에서 전달받은 건수로 아이콘 배지 동기화
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SET_BADGE") {
    const count = Number(event.data.count || 0);
    if (self.navigator && typeof self.navigator.setAppBadge === "function") {
      if (count > 0) {
        self.navigator.setAppBadge(count).catch(() => {});
      } else if (typeof self.navigator.clearAppBadge === "function") {
        self.navigator.clearAppBadge().catch(() => {});
      }
    }
  }
});
