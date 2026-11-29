(() => {
  const monthly = document.querySelectorAll("[data-paypal-link]");
  const yearly = document.querySelectorAll("[data-paypal-yearly]");
  if (!monthly.length && !yearly.length) return;
  const hide = () => {
    monthly.forEach((link) => { link.hidden = true; });
    yearly.forEach((link) => { link.hidden = true; });
  };
  fetch("/api/v1/public/paypal", { credentials: "same-origin" })
    .then((response) => (response.ok ? response.json() : { url: "", yearly_url: "" }))
    .then((data) => {
      const url = String(data?.url || "").trim();
      const yearlyUrl = String(data?.yearly_url || url).trim();
      if (!url) {
        hide();
        return;
      }
      monthly.forEach((link) => { link.href = url; link.hidden = false; });
      yearly.forEach((link) => {
        if (!yearlyUrl) {
          link.hidden = true;
          return;
        }
        link.href = yearlyUrl;
        link.hidden = false;
      });
    })
    .catch(hide);
})();
