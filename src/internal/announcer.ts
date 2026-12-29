// React Aria's live announcer (one node at the top of <body>, data-live-announcer) reads a message given by id as a
// child with role=img and aria-labelledby=<the ids>, and removes it 7 s later. A Button announces itself that way when
// it goes pending or back while focused. If the button goes away inside those 7 s (the dialog it sat in closed), the
// child names nothing: an img with no name, which axe reports (role-img-alt) and a screen reader may read as "image".
// The announcement was already made when the node was added, so a node whose ids are all gone is dropped: at the
// Button's unmount for messages already there, and as they land for messages that arrive later (React Aria's first
// announcement on a page waits 100 ms for its log to attach, so it can land after the Button is gone).

/** Removes live-announcer messages whose aria-labelledby ids no longer exist in the document. */
export function dropDanglingAnnouncements(): void {
  if (typeof document === 'undefined') return
  for (const node of document.querySelectorAll('[data-live-announcer] [aria-labelledby]')) {
    const ids = (node.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
    if (ids.every((id) => !document.getElementById(id))) node.remove()
  }
}

const watched = new WeakSet<Node>()

/**
 * Watches <body> (where the announcer is prepended, created lazily) and drops a dangling message the moment it is
 * added. One observer per document body, installed by the first Button that mounts and kept for the page's life: a
 * late message lands after the Button that caused it is gone.
 */
export function watchAnnouncements(): void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined' || !document.body) return
  if (watched.has(document.body)) return
  watched.add(document.body)
  new MutationObserver((records) => {
    if (records.some((r) => r.addedNodes.length > 0 && r.target instanceof Element && r.target.closest('[data-live-announcer]'))) dropDanglingAnnouncements()
  }).observe(document.body, { childList: true, subtree: true })
}
