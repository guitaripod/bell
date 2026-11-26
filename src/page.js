(() => {
  const CHANNEL = "__bell_bridge";

  function context() {
    try {
      if (window.ytcfg && window.ytcfg.get) {
        const value = window.ytcfg.get("INNERTUBE_CONTEXT");
        if (value && value.client) return value;
      }
      const data = window.ytcfg && window.ytcfg.data_ ? window.ytcfg.data_ : null;
      if (data && data.INNERTUBE_CONTEXT) return data.INNERTUBE_CONTEXT;
    } catch (error) {
      return null;
    }
    return null;
  }

  function clientVersion(ctx) {
    if (ctx && ctx.client && ctx.client.clientVersion) return ctx.client.clientVersion;
    const meta = document.querySelector('meta[name="app-version"]');
    return meta ? meta.content : "2.20261125.00.00";
  }

  function apiKey(ctx) {
    try {
      if (window.ytcfg && window.ytcfg.get) {
        const value = window.ytcfg.get("INNERTUBE_API_KEY");
        if (value) return value;
      }
    } catch (error) {
      return "";
    }
    return "";
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function waitForContext() {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const value = context();
      if (value) return value;
      await sleep(150);
    }
    return null;
  }

  async function call(id, path, extra) {
    try {
      const ctx = (await waitForContext()) || {
        client: { clientName: "WEB", clientVersion: clientVersion(null), hl: "en", gl: "US" },
      };
      const key = apiKey(ctx);
      const url = `/youtubei/v1/${path}?prettyPrint=false${key ? `&key=${encodeURIComponent(key)}` : ""}`;
      const response = await fetch(url, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          "X-Youtube-Client-Name": "1",
          "X-Youtube-Client-Version": clientVersion(ctx),
        },
        body: JSON.stringify({ context: ctx || undefined, ...extra }),
      });
      const text = await response.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = null;
      }
      window.postMessage(
        { [CHANNEL]: true, id, ok: response.ok, status: response.status, data, body: data ? "" : text.slice(0, 400) },
        window.location.origin
      );
    } catch (error) {
      window.postMessage({ [CHANNEL]: true, id, ok: false, status: 0, error: String(error) }, window.location.origin);
    }
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const message = event.data;
    if (!message || message[CHANNEL] !== "request") return;
    call(message.id, message.path, message.body || {});
  });
})();
