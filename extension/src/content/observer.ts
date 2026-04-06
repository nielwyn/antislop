/**
 * Batched MutationObserver factory and SPA navigation watcher.
 * All platform handlers use these utilities.
 */

type NodeCallback = (nodes: Element[]) => void;

/**
 * Creates a MutationObserver that batches added element nodes and
 * character data mutations, flushing via queueMicrotask to prevent
 * per-mutation overhead during rapid scroll.
 */
export function createBatchedObserver(
  root: Element | Document,
  postSelector: string,
  onNodes: NodeCallback,
  options: MutationObserverInit = {}
): MutationObserver {
  let pending = new Set<Element>();
  let scheduled = false;

  const flush = () => {
    scheduled = false;
    const nodes = [...pending];
    pending = new Set();
    onNodes(nodes);
  };

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "childList") {
        m.addedNodes.forEach((n) => {
          if (n.nodeType !== Node.ELEMENT_NODE) return;
          const el = n as Element;
          if (el.matches(postSelector)) {
            pending.add(el);
          } else {
            el.querySelectorAll(postSelector).forEach((p) => pending.add(p));
          }
        });
      }
      if (m.type === "characterData" && m.target.parentElement) {
        const post = m.target.parentElement.closest(postSelector);
        if (post) pending.add(post);
      }
    }

    if (!scheduled && pending.size > 0) {
      scheduled = true;
      queueMicrotask(flush);
    }
  });

  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    ...options,
  });

  return observer;
}

/**
 * Watches for the feed root to appear (or reappear after SPA navigation)
 * and calls setup whenever it changes.
 */
export function watchFeedRoot(
  selector: string,
  onMount: (root: Element) => MutationObserver | null
): MutationObserver {
  let currentRoot: Element | null = null;
  let activeObserver: MutationObserver | null = null;

  const docObserver = new MutationObserver(() => {
    const root = document.querySelector(selector);
    if (root && root !== currentRoot) {
      activeObserver?.disconnect();
      currentRoot = root;
      activeObserver = onMount(root);
    }
  });

  docObserver.observe(document.body, { childList: true, subtree: true });

  // Try immediately
  const root = document.querySelector(selector);
  if (root) {
    currentRoot = root;
    activeObserver = onMount(root);
  }

  return docObserver;
}

/**
 * Patches history.pushState/replaceState and listens to popstate
 * so content scripts can react to SPA navigation without a page reload.
 */
export function watchSPANavigation(onNavigate: (newUrl: string, oldUrl: string) => void): void {
  let lastUrl = location.href;

  const wrap = (original: typeof history.pushState) =>
    function (this: History, ...args: Parameters<typeof history.pushState>) {
      original.apply(this, args);
      const newUrl = location.href;
      if (newUrl !== lastUrl) {
        onNavigate(newUrl, lastUrl);
        lastUrl = newUrl;
      }
    };

  history.pushState = wrap(history.pushState);
  history.replaceState = wrap(history.replaceState);

  window.addEventListener("popstate", () => {
    const newUrl = location.href;
    if (newUrl !== lastUrl) {
      onNavigate(newUrl, lastUrl);
      lastUrl = newUrl;
    }
  });
}

/**
 * IntersectionObserver that calls the callback when posts enter the
 * viewport (with a 200px look-ahead), handling lazy-rendered content.
 */
export function createIntersectionWatcher(
  selector: string,
  onVisible: (el: Element) => void
): IntersectionObserver {
  const io = new IntersectionObserver(
    (entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e) => onVisible(e.target));
    },
    { rootMargin: "200px" }
  );

  document.querySelectorAll(selector).forEach((el) => io.observe(el));
  return io;
}
