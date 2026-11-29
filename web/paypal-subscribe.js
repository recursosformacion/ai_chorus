(() => {
  const containers = {
    monthly: document.getElementById("paypal-subscribe-monthly"),
    yearly: document.getElementById("paypal-subscribe-yearly"),
  };
  if (!containers.monthly && !containers.yearly) return;

  const status = document.getElementById("paypal-status");
  const setStatus = (text, tone) => {
    if (!status) return;
    status.textContent = text;
    status.className = `paypal-status ${tone || ""}`.trim();
  };

  fetch("/api/v1/public/paypal", { credentials: "same-origin" })
    .then((response) => (response.ok ? response.json() : null))
    .then((config) => {
      const clientId = String(config?.client_id || "").trim();
      const plans = [
        { key: "monthly", planId: String(config?.plan_monthly || "").trim(), label: "mensual" },
        { key: "yearly", planId: String(config?.plan_yearly || "").trim(), label: "anual" },
      ].filter((item) => item.planId && containers[item.key]);

      if (!clientId || plans.length === 0) {
        Object.values(containers).forEach((node) => { if (node) node.hidden = true; });
        setStatus("La colaboración con PayPal no está configurada todavía.", "is-muted");
        return;
      }

      const sdk = document.createElement("script");
      sdk.src =
        "https://www.paypal.com/sdk/js?client-id=" +
        encodeURIComponent(clientId) +
        "&vault=true&intent=subscription&currency=EUR&locale=es_ES";
      sdk.async = true;
      sdk.dataset.sdkIntegrationSource = "button-factory";
      sdk.onload = () => {
        if (!window.paypal) {
          setStatus("No se pudo cargar PayPal. Inténtalo de nuevo.", "is-error");
          return;
        }
        plans.forEach((item) => {
          window.paypal.Buttons({
            style: { shape: "rect", color: "gold", layout: "vertical", label: "subscribe" },
            createSubscription: (_data, actions) =>
              actions.subscription.create({ plan_id: item.planId }),
            onApprove: (data) => {
              setStatus(
                `Suscripción ${item.label} creada. Gracias. Referencia: ${data.subscriptionID}`,
                "is-ok",
              );
            },
            onCancel: () => setStatus("Suscripción cancelada. No se ha cobrado nada.", "is-muted"),
            onError: () => setStatus("PayPal no pudo completar la suscripción. Inténtalo de nuevo.", "is-error"),
          }).render(containers[item.key]);
        });
      };
      sdk.onerror = () => setStatus("No se pudo cargar PayPal. Revisa tu conexión.", "is-error");
      document.head.appendChild(sdk);
    })
    .catch(() => setStatus("No se pudo cargar la configuración de PayPal.", "is-error"));
})();
