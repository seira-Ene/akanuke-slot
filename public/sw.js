// 垢抜けスロットのサービスワーカー（ホーム画面・デスクトップに追加できるようにするためだけのもの）。
// 何も覚えない（キャッシュしない）ので、いつも最新の版をネットから読む。fetch も横取りしない。
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
