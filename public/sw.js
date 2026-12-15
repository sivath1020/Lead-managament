self.addEventListener("push", function (event) {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: "/icon.png", // Assuming there is an icon.png in public
      badge: "/badge.png", // Optional badge
      vibrate: [100, 50, 100],
      tag: data.url, // Prevents Chrome spam warning by replacing old notifications for the same lead
      data: {
        url: data.url,
      },
    };
    event.waitUntil(self.registration.showNotification(data.title, options));
  }
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      // First try to find a window already at the target URL
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.includes(targetUrl) && "focus" in client) {
          return client.focus();
        }
      }
      // If no window is at the exact URL but we have a CRM window open, navigate it
      if (clientList.length > 0) {
        const client = clientList[0];
        if ("navigate" in client && "focus" in client) {
          client.focus();
          return client.navigate(targetUrl);
        }
      }
      // Otherwise open a new window
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
