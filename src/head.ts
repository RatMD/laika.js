const layers = new Map<number, HTMLHeadElement>();
let server = new Map<string, Element>();
let title = "";
let sequence = 0;

/**
 * Identify an element using the same keys as the PHP head service.
 * @param node 
 * @param fallback 
 * @returns 
 */
function headKey(node: Element, fallback: string): string {
    const attr = (name: string) => node.getAttribute(name);
    const explicit = attr("head-key") || attr("data-laika-id");
    if (explicit) return explicit;
    switch (node.localName) {
        case "meta":
            return attr("name") || attr("property") || attr("http-equiv") || attr("charset") || fallback;
        case "link":
            if (attr("rel") === "canonical") return "canonical";
            return (attr("id") || attr("href") || fallback) + (attr("rel") ? "|" + attr("rel") : "");
        case "script":
            return attr("id") || attr("src") || fallback;
        default:
            return attr("id") || fallback;
    }
}

/**
 * Collect only tags owned by Laika, leaving the theme's other elements untouched.
 * @returns 
 */
function currentTags(): Map<string, Element> {
    return new Map(Array.from(document.head.querySelectorAll("[data-laika-id]"), node =>
        [node.getAttribute("data-laika-id")!, node] as const
    ));
}

/**
 * Reconcile tags without moving Vue's own nodes or replacing unchanged resources.
 */
function sync(): void {
    const desired = new Map(server);
    let nextTitle = title;
    for (const [id, layer] of layers) {
        Array.from(layer.children).forEach((node, index) => {
            if (node.localName === "title") {
                nextTitle = node.textContent ?? "";
                return;
            }
            const key = headKey(node, "vue:" + id + ":" + index);
            const copy = node.cloneNode(true) as Element;
            copy.removeAttribute("head-key");
            copy.setAttribute("data-laika-id", key);
            desired.set(key, copy);
        });
    }

    if (document.title !== nextTitle) document.title = nextTitle;
    const existing = currentTags();
    const last = Array.from(existing.values()).pop()?.nextSibling ?? null;
    for (const [key, node] of existing) {
        const replacement = desired.get(key);
        if (!replacement) node.remove();
        else if (!replacement.isEqualNode(node)) node.replaceWith(replacement);
        desired.delete(key);
    }
    for (const node of desired.values()) document.head.insertBefore(node, last);
}

/**
 * Apply a navigation response without dropping omitted fields on partial reloads. 
 * @param tags 
 * @param nextTitle 
 */
export function updateHead(tags?: Record<string, string>, nextTitle?: string): void {
    if (nextTitle !== undefined) title = nextTitle;
    else if (!layers.size) title = document.title;
    if (tags !== undefined) {
        server = new Map();
        const container = document.createElement("head");
        for (const [key, html] of Object.entries(tags)) {
            container.innerHTML = html.trim();
            const node = container.firstElementChild;
            if (node) {
                node.setAttribute("data-laika-id", key);
                server.set(key, node);
            }
        }
    }
    if (tags !== undefined || layers.size) sync();
    else if (nextTitle !== undefined) document.title = title;
}

/**
 * Give each Vue head its own teleport target and restore the previous layer on disposal.
 * @returns 
 */
export function createHeadLayer() {
    if (!layers.size) {
        server = currentTags();
        title = document.title;
    }
    const id = ++sequence;
    const target = document.createElement("head");
    layers.set(id, target);
    const observer = new MutationObserver(sync);
    observer.observe(target, { childList: true, subtree: true, attributes: true, characterData: true });

    return {
        target,
        dispose() {
            observer.disconnect();
            layers.delete(id);
            sync();
        },
    };
}
