(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const MSG_LANG = (navigator.language || "es").slice(0, 2);
  const MSG_TEXT = {
    es: {
      eyebrow: "COMUNICADOS", title: "Mensajes del grupo", unread: "{n} sin leer",
      group: "Grupo", new: "Nuevo mensaje", to: "Para", people: "Personas",
      subject: "Asunto", body: "Mensaje", send: "Enviar",
      emptyTitle: "Sin grupo para comunicados",
      emptyText: "Cuando formes parte de un grupo podrás escribir a su administración, a todo el coro o a personas concretas.",
      scope_group: "Todo el grupo", scope_managers: "Administración del grupo",
      scope_users: "Una o varias personas", noMessages: "Todavía no hay mensajes en este grupo.",
      markRead: "Marcar como leído", sent: "Mensaje enviado.", choose: "Elige al menos una persona.",
      adminShort: "admin.", sending: "Enviando…",
    },
    en: {
      eyebrow: "MESSAGES", title: "Group messages", unread: "{n} unread",
      group: "Group", new: "New message", to: "To", people: "People",
      subject: "Subject", body: "Message", send: "Send",
      emptyTitle: "No group for messages",
      emptyText: "Once you belong to a group you can write to its managers, the whole choir or specific people.",
      scope_group: "Whole group", scope_managers: "Group managers",
      scope_users: "One or more people", noMessages: "There are no messages in this group yet.",
      markRead: "Mark as read", sent: "Message sent.", choose: "Choose at least one person.",
      adminShort: "manager", sending: "Sending…",
    },
    ca: {
      eyebrow: "COMUNICATS", title: "Missatges del grup", unread: "{n} sense llegir",
      group: "Grup", new: "Nou missatge", to: "Per a", people: "Persones",
      subject: "Assumpte", body: "Missatge", send: "Enviar",
      emptyTitle: "Sense grup per a comunicats",
      emptyText: "Quan formis part d'un grup podràs escriure a la seva administració, a tot el cor o a persones concretes.",
      scope_group: "Tot el grup", scope_managers: "Administració del grup",
      scope_users: "Una o diverses persones", noMessages: "Encara no hi ha missatges en aquest grup.",
      markRead: "Marcar com a llegit", sent: "Missatge enviat.", choose: "Tria almenys una persona.",
      adminShort: "admin.", sending: "Enviant…",
    },
    fr: {
      eyebrow: "MESSAGES", title: "Messages du groupe", unread: "{n} non lus",
      group: "Groupe", new: "Nouveau message", to: "À", people: "Personnes",
      subject: "Objet", body: "Message", send: "Envoyer",
      emptyTitle: "Aucun groupe pour les messages",
      emptyText: "Quand vous ferez partie d'un groupe, vous pourrez écrire à ses responsables, à tout le chœur ou à des personnes précises.",
      scope_group: "Tout le groupe", scope_managers: "Responsables du groupe",
      scope_users: "Une ou plusieurs personnes", noMessages: "Il n'y a pas encore de messages dans ce groupe.",
      markRead: "Marquer comme lu", sent: "Message envoyé.", choose: "Choisissez au moins une personne.",
      adminShort: "resp.", sending: "Envoi…",
    },
    de: {
      eyebrow: "MITTEILUNGEN", title: "Gruppennachrichten", unread: "{n} ungelesen",
      group: "Gruppe", new: "Neue Nachricht", to: "An", people: "Personen",
      subject: "Betreff", body: "Nachricht", send: "Senden",
      emptyTitle: "Keine Gruppe für Mitteilungen",
      emptyText: "Sobald du zu einer Gruppe gehörst, kannst du deren Leitung, dem ganzen Chor oder einzelnen Personen schreiben.",
      scope_group: "Ganze Gruppe", scope_managers: "Gruppenleitung",
      scope_users: "Eine oder mehrere Personen", noMessages: "In dieser Gruppe gibt es noch keine Nachrichten.",
      markRead: "Als gelesen markieren", sent: "Nachricht gesendet.", choose: "Wähle mindestens eine Person.",
      adminShort: "Leitung", sending: "Senden…",
    },
  };
  const msgT = (key) => (MSG_TEXT[MSG_LANG] || MSG_TEXT.es)[key] || MSG_TEXT.es[key] || key;
  function applyMessageI18n() {
    document.querySelectorAll("[data-msg]").forEach((el) => {
      if (el.id === "msg-unread") return;
      el.textContent = msgT(el.dataset.msg);
    });
  }
  let accessToken = null;
  let sessionRefreshTimer = null;
  let currentDraft = null;
  let lastResults = [];
  let profileAvatarUrl = null;
  let profileAvatarInitials = "M";
  let currentProfile = null;
  let spacesState = [];
  let activeProjectSpace = null;
  let agendaLoaded = false;

  // Preferencias de interfaz (grupo/proyecto activo): NO son credenciales y se
  // guardan en una cookie propia con prefijo, no en almacenamiento web.
  const UI_COOKIE_PREFIX = "chorus_ui_";

  function uiCookieName(key) {
    return UI_COOKIE_PREFIX + String(key).replace(/[^a-z0-9_-]/gi, "_");
  }

  function readUiState(key) {
    try {
      const name = uiCookieName(key);
      const entry = document.cookie
        .split("; ")
        .find((part) => part.startsWith(name + "="));
      if (!entry) return null;
      const raw = entry.slice(name.length + 1);
      return raw ? decodeURIComponent(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeUiState(key, value) {
    try {
      const name = uiCookieName(key);
      const secure = location.protocol === "https:" ? "; Secure" : "";
      if (value == null || value === "") {
        document.cookie = name + "=; Max-Age=0; path=/" + secure;
        return;
      }
      document.cookie =
        name + "=" + encodeURIComponent(String(value)) +
        "; path=/; SameSite=Lax; Max-Age=31536000" + secure;
    } catch (_) { /* almacenamiento opcional */ }
  }

  const messageTimers = {};
  function showMessage(id, message, kind = "") {
    const el = $(id);
    if (!el) return false;
    clearTimeout(messageTimers[id]);
    el.textContent = message || "";
    el.className = "message" + (kind ? " " + kind : "");
    if (message && kind === "success") {
      messageTimers[id] = setTimeout(() => {
        if (el.textContent === message) {
          el.textContent = "";
          el.className = "message";
        }
      }, 5000);
    }
    return true;
  }
  function setBusy(button, busy, label) {
    if (!button.dataset.label) button.dataset.label = button.textContent;
    button.disabled = busy;
    button.textContent = busy ? label : button.dataset.label;
  }
  async function request(path, options = {}, retry = true) {
    const headers = new Headers(options.headers || {});
    if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
    if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
    let response = await fetch(path, {...options, headers, credentials:"same-origin"});
    if (response.status === 401 && retry && path !== "/api/v1/auth/refresh" && path !== "/api/v1/auth/login") {
      const refreshed = await refreshSession();
      if (refreshed) return request(path, options, false);
      clearOidcAutoAt();
      maybeAutoOidc();
    }
    if (!response.ok) {
      let detail = "Error " + response.status;
      try { const body = await response.json(); detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail || body); } catch (_) {}
      throw new Error(detail);
    }
    if (response.status === 204) return null;
    return response.json();
  }
  async function downloadBlob(path, fallbackName) {
    const headers = new Headers();
    if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
    const response = await fetch(path, {headers, credentials: "same-origin"});
    if (!response.ok) throw new Error("No se pudo descargar el fichero");
    const disposition = response.headers.get("content-disposition") || "";
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(disposition);
    const name = match ? decodeURIComponent(match[1]) : fallbackName;
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }
  function scheduleSessionRefresh() {
    if (sessionRefreshTimer) clearTimeout(sessionRefreshTimer);
    sessionRefreshTimer = setTimeout(async () => {
      const ok = await refreshSession();
      if (!ok) {
        clearOidcAutoAt();
        maybeAutoOidc();
      }
    }, 10 * 60 * 1000);
  }
  async function refreshSession() {
    try {
      const response = await fetch("/api/v1/auth/refresh", {method:"POST", credentials:"same-origin"});
      if (!response.ok) { accessToken = null; return false; }
      const data = await response.json();
      accessToken = data.access_token;
      if (data.onboarding && data.onboarding.required) throw new Error("Tu cuenta necesita completar el alta de OSAP antes de utilizar Chorus.");
      scheduleSessionRefresh();
      return true;
    } catch (error) {
      accessToken = null;
      if (error.message) showMessage("login-error", error.message, "error");
      return false;
    }
  }
  function paintAvatar(el, initials, url) {
    if (!el) return;
    el.classList.toggle("has-image", Boolean(url));
    el.textContent = url ? "" : initials;
    el.style.backgroundImage = url ? `url("${url}")` : "";
  }
  function showWorkspace(profileLabel, profile) {
    currentProfile = profile || currentProfile || {};
    $("login-view").classList.add("hidden");
    $("workspace-view").classList.remove("hidden");
    $("logout-button").classList.remove("hidden");
    $("app-nav").classList.remove("hidden");
    $("inbox-button").classList.remove("hidden");
    void refreshUnread();
    void loadMaterialTree();
    void loadMaterialGroups();
    const preferredLabel = profile && (profile.nickname || profile.name || profile.email)
      ? (profile.nickname || profile.name || profile.email)
      : profileLabel;
    const rawName = String(preferredLabel || "").split("@")[0].replace(/[._-]+/g, " ").trim();
    const displayName = rawName ? rawName.charAt(0).toUpperCase() + rawName.slice(1) : "músico";
    const parts = rawName.split(/\s+/).filter(Boolean);
    const initials = parts.length > 1
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (parts[0] || "M").slice(0, 2).toUpperCase();
    profileAvatarUrl = profile && profile.avatar_url ? profile.avatar_url : null;
    profileAvatarInitials = initials;
    const avatar = document.createElement("span");
    avatar.className = "account-avatar";
    paintAvatar(avatar, initials, profileAvatarUrl);
    $("account-label").replaceChildren(avatar, document.createTextNode(displayName));
    if ($("dash-name")) $("dash-name").textContent = displayName;
    if ($("dash-avatar")) paintAvatar($("dash-avatar"), initials, profileAvatarUrl);
    if ($("profile-avatar-preview")) paintAvatar($("profile-avatar-preview"), initials, profileAvatarUrl);
    if (typeof renderProfileCard === "function") renderProfileCard();
    refreshLibrary().catch(()=>{});
    loadAgenda().catch(()=>{});
    loadSpaces().catch((error) => showMessage("project-message", error.message, "error"));
  }
  function showLogin() {
    $("workspace-view").classList.add("hidden");
    $("login-view").classList.remove("hidden");
    $("logout-button").classList.add("hidden");
    $("app-nav").classList.add("hidden");
    $("account-label").textContent = "";
    currentProfile = null;
    activeProjectSpace = null;
  }
  async function refreshLibrary(query) {
    const path = query
      ? "/api/v1/library?q=" + encodeURIComponent(query)
      : "/api/v1/library";
    const data = await request(path);
    renderLibrary(data || {});
  }
  let agendaState = { groups: [], entities: [], events: [], pending_requests: [], can_create_group: false };
  let directoryState = { groups: [] };
  let paypalState = { url: "", yearlyUrl: "" };
  let prepWorkMemberParts = [];

  function isProjectSpace(space) {
    return Boolean(space && (space.space_type === "project" || space.space_type === "group"));
  }

  function normalizePart(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function parseMyParts(group) {
    if (!group || String(group.kind || "").toLowerCase() === "personal") return [];
    const items = [];
    const seen = new Set();
    const pushPart = (value) => {
      const clean = String(value || "").trim();
      if (!clean) return;
      const key = normalizePart(clean);
      if (key && !seen.has(key)) {
        seen.add(key);
        items.push(clean);
      }
    };
    if (Array.isArray(group.my_parts) && group.my_parts.length) {
      group.my_parts.forEach((part) => {
        pushPart(part.voice_label || part.voice_code || part.section_name);
        if (part.section_name && part.section_name !== part.voice_label) {
          pushPart(part.section_name);
        }
      });
    }
    if (!items.length && group.my_voice_label) {
      String(group.my_voice_label)
        .split(/[,;/|]+/)
        .forEach(pushPart);
    }
    if (!items.length && group.my_section_name) {
      pushPart(group.my_section_name);
    }
    return items;
  }

  function fileMatchesMyParts(file, myParts) {
    if (!myParts || !myParts.length) return true;
    const partLabel = String(file?.part_label || "").trim();
    if (!partLabel) return true;
    return partMatches(partLabel, myParts);
  }

  function partMatches(filePart, myParts) {
    const needle = normalizePart(filePart);
    if (!needle) return false;
    return (myParts || []).some((part) => {
      const candidate = normalizePart(part);
      return candidate && (candidate === needle || needle.includes(candidate) || candidate.includes(needle));
    });
  }
  // Si el grupo activo tiene secciones: controla si "Seccion" es elegible.
  let eventSectionsAvailable = false;
  let activeGroupId = "";
  let groupPickerOpen = false;
  let agendaDayClickTimer = null;

  function activeGroup() {
    return (agendaState.groups || []).find((group) => group.id === activeGroupId) || null;
  }

  function groupById(groupId) {
    return (agendaState.groups || []).find((group) => group.id === groupId) || null;
  }

  function activeWorkName() {
    if (activeProjectSpace) return activeProjectSpace.name;
    const group = activeGroup();
    return group ? group.name : "";
  }

  function updateActiveGroupUi() {
    const button = $("active-group-button");
    if (!button) return;
    const group = activeGroup();
    const name = activeWorkName();
    button.classList.toggle("hidden", !name);
    $("articles-button")?.classList.toggle("hidden", !group);
    if (name) {
      button.textContent = `Mi Trabajo · ${name}`;
      button.title = `Trabajo activo: ${name}. Cambiar grupo o proyecto.`;
      button.setAttribute("aria-label", `Cambiar trabajo activo (${name})`);
    }
    const studioOrigin = ["localhost", "127.0.0.1"].includes(window.location.hostname)
      ? "http://osap-app"
      : "https://app.openmusicrepository.com";
    const studioParams = new URLSearchParams();
    if (activeProjectSpace && activeProjectSpace.id) {
      studioParams.set("chorus_space", activeProjectSpace.id);
    } else if (group && group.id) {
      studioParams.set("chorus_group", group.id);
    }
    if (name) studioParams.set("chorus_name", name);
    const studioHref = `${studioOrigin}/convertir-pdf${studioParams.toString() ? `?${studioParams.toString()}` : ""}`;
    for (const id of ["nav-studio-link", "repertoire-studio", "library-studio-link"]) {
      const link = $(id);
      if (link) link.href = studioHref;
    }
  }

  function openGroupPicker() {
    const list = $("group-picker-list");
    if (!list) return;
    groupPickerOpen = true;
    list.replaceChildren();

    const addSection = (label) => {
      const heading = document.createElement("p");
      heading.className = "group-picker-section";
      heading.textContent = label;
      list.append(heading);
    };
    const addCard = ({ markText, name, detail, active, onPick }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "group-picker-card" + (active ? " active" : "");
      const mark = document.createElement("span");
      mark.className = "group-mark";
      mark.textContent = markText;
      const copy = document.createElement("span");
      const strong = document.createElement("strong");
      strong.textContent = name;
      const small = document.createElement("small");
      small.textContent = detail;
      copy.append(strong, small);
      button.append(mark, copy);
      button.addEventListener("click", () => {
        onPick();
        $("group-picker-modal").classList.add("hidden");
        groupPickerOpen = false;
      });
      list.append(button);
    };

    const groups = agendaState.groups || [];
    const activeGroupIds = new Set(groups.map((g) => g.id));
    const projects = (spacesState || []).filter(
      (space) => space.space_type === "project" && (!space.group_id || activeGroupIds.has(space.group_id)),
    );
    if (groups.length) {
      addSection("Grupos");
      groups.forEach((group) => {
        addCard({
          markText: (group.name || "G").slice(0, 2).toUpperCase(),
          name: group.name,
          detail: group.role === "manager" ? "Responsable" : "Miembro",
          active: !activeProjectSpace && group.id === activeGroupId,
          onPick: () => setActiveGroup(group.id),
        });
      });
    }
    if (projects.length) {
      addSection("Proyectos");
      projects.forEach((space) => {
        const owner = groupById(space.group_id);
        addCard({
          markText: (space.name || "P").slice(0, 2).toUpperCase(),
          name: space.name,
          detail: owner ? `Proyecto de ${owner.name}` : (space.group_id ? "Proyecto de grupo" : "Proyecto personal"),
          active: activeProjectSpace?.id === space.id,
          onPick: () => setActiveProject(space),
        });
      });
    }
    if (!groups.length && !projects.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Todavía no tienes grupos ni proyectos. Crea un proyecto en «Mis proyectos».";
      list.append(empty);
    }
    $("group-picker-modal").classList.remove("hidden");
  }

  function setActiveGroup(groupId, reloadMessages = true) {
    activeGroupId = groupId;
    writeUiState("chorus.activeGroupId", groupId);
    writeUiState("chorus.activeWorkType", "group");
    writeUiState("chorus.activeWorkId", groupId);
    writeUiState("chorus.activeProjectSpaceId", null);
    activeProjectSpace = null;
    const repertoireTitle = $("dashboard-repertorio")?.querySelector("h2");
    if (repertoireTitle) repertoireTitle.textContent = "Lo que estamos preparando";
    if (typeof renderProjects === "function") renderProjects();
    if (!agendaFilter || !["all", "personal"].includes(agendaFilter)) {
      if (!(agendaState.groups || []).some((group) => group.id === agendaFilter)) {
        agendaFilter = groupId;
      }
    }
    updateActiveGroupUi();
    renderAgenda();
    renderGroupCard();
    void loadPreparationWorks();
    if (messageState.groupId !== groupId) {
      messageState.groupId = groupId;
      if (reloadMessages) void loadMessages();
    }
    const agendaModal = $("agenda-modal");
    if (agendaModal && !agendaModal.classList.contains("hidden")) {
      renderAgendaFilters();
      renderAgendaCalendar();
    }
  }

  function setActiveProject(space, reloadMessages = true) {
    if (!space) return;
    activeProjectSpace = space;
    const groupId = space.group_id || "";
    activeGroupId = groupId;
    writeUiState("chorus.activeWorkType", "project");
    writeUiState("chorus.activeWorkId", space.id);
    writeUiState("chorus.activeProjectSpaceId", space.id);
    writeUiState("chorus.activeGroupId", groupId || null);
    const repertoireTitle = $("dashboard-repertorio")?.querySelector("h2");
    if (repertoireTitle) repertoireTitle.textContent = space.name;
    agendaFilter = groupId || "personal";
    if (typeof renderProjects === "function") renderProjects();
    updateActiveGroupUi();
    renderAgenda();
    renderGroupCard();
    void loadPreparationWorks();
    if (groupId) {
      if (messageState.groupId !== groupId) {
        messageState.groupId = groupId;
        if (reloadMessages) void loadMessages();
      }
    } else {
      messageState.groupId = "";
      messageState.messages = [];
      if (typeof renderMessages === "function") renderMessages();
    }
    const agendaModal = $("agenda-modal");
    if (agendaModal && !agendaModal.classList.contains("hidden")) {
      renderAgendaFilters();
      renderAgendaCalendar();
    }
  }

  function ensureActiveGroup() {
    const savedType = readUiState("chorus.activeWorkType");
    const savedWorkId = readUiState("chorus.activeWorkId");
    if (savedType === "project" && savedWorkId) {
      const project = (spacesState || []).find(
        (space) => space.id === savedWorkId && isProjectSpace(space),
      );
      if (project) {
        setActiveProject(project, false);
        return;
      }
      if (!(spacesState || []).length) {
        // Los espacios aún no están cargados: loadSpaces restaurará el proyecto
        // guardado sin dejar que la selección por defecto de grupo lo pise.
        return;
      }
    }
    const groups = agendaState.groups || [];
    if (!groups.length) {
      activeGroupId = "";
      writeUiState("chorus.activeGroupId", null);
      updateActiveGroupUi();
      $("group-picker-modal")?.classList.add("hidden");
      return;
    }
    const savedId = readUiState("chorus.activeGroupId");
    const selected = groups.find((group) => group.id === activeGroupId)
      || groups.find((group) => group.id === savedId)
      || groups[0];
    if (activeGroupId !== selected.id) setActiveGroup(selected.id, false);
    else updateActiveGroupUi();
  }

  function kindLabel(kind) {
    return { rehearsal: "Ensayo", concert: "Actuación", note: "Nota" }[kind] || kind;
  }

  function formatDateOnly(value) {
    try {
      return new Intl.DateTimeFormat("es-ES", {
        day: "2-digit", month: "2-digit", year: "numeric",
      }).format(new Date(value));
    } catch (_) {
      return value || "";
    }
  }

  function formatEventDate(value) {
    try {
      return new Intl.DateTimeFormat("es-ES", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      }).format(new Date(value));
    } catch (_) {
      return value || "";
    }
  }

  async function loadAgenda() {
    agendaState = await request("/api/v1/agenda");
    agendaLoaded = true;
    ensureActiveGroup();
    if (!activeGroup()) activateDefaultPersonalProject();
    renderAgenda();
    const agendaModal = $("agenda-modal");
    if (agendaModal && !agendaModal.classList.contains("hidden")) {
      renderAgendaFilters();
      renderAgendaCalendar();
    }
    void loadMaterialGroups();
    void loadGroupDirectory();
    void loadPaypal();
    await loadMessages();
  }

  async function loadGroupDirectory() {
    try {
      const data = await request("/api/v1/groups/directory");
      directoryState.groups = Array.isArray(data) ? data : [];
      populateJoinGroupSelect();
      renderJoinSections();
      renderGroupCard();
    } catch (_) {
      directoryState.groups = [];
    }
  }

  function populateJoinGroupSelect() {
    const select = $("dash-join-group");
    if (!select) return;
    const current = select.value;
    select.replaceChildren(new Option("— Elige grupo —", ""));
    directoryState.groups.forEach((group) => {
      const suffix = group.joined
        ? " · ya perteneces"
        : group.pending
          ? " · solicitud pendiente"
          : "";
      const option = new Option(`${group.name}${suffix}`, group.id);
      option.disabled = Boolean(group.joined || group.pending);
      select.append(option);
    });
    if (current && Array.from(select.options).some((option) => option.value === current && !option.disabled)) {
      select.value = current;
    }
  }

  function renderJoinSections() {
    const sectionSelect = $("dash-join-section");
    if (!sectionSelect) return;
    const groupId = $("dash-join-group")?.value || "";
    const group = directoryState.groups.find((item) => item.id === groupId);
    sectionSelect.replaceChildren(new Option("— Sin asignar —", ""));
    (group?.sections || []).forEach((section) => {
      sectionSelect.append(new Option(section.name, section.id));
    });
  }

  async function loadPaypal() {
    try {
      const data = await request("/api/v1/public/paypal");
      paypalState.url = data?.url || "";
      paypalState.yearlyUrl = data?.yearly_url || paypalState.url;
    } catch (_) {
      paypalState.url = "";
      paypalState.yearlyUrl = "";
    }
    renderGroupCard();
  }

  function paypalLink(label, yearly = false) {
    const url = yearly ? paypalState.yearlyUrl : paypalState.url;
    if (!url) return null;
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = label || "Colaborar con PayPal";
    return link;
  }

  async function loadSpaces() {
    try {
      spacesState = await request("/api/v1/spaces");
      renderProjects();
      const savedType = readUiState("chorus.activeWorkType");
      const savedWorkId = readUiState("chorus.activeWorkId");
      const savedProject = savedType === "project" && savedWorkId
        ? (spacesState || []).find(
            (space) => space.id === savedWorkId && isProjectSpace(space),
          )
        : null;
      if (savedProject && activeProjectSpace?.id !== savedProject.id) {
        setActiveProject(savedProject);
      } else if (agendaLoaded && !activeGroup() && !activeProjectSpace) {
        activateDefaultPersonalProject();
      }
      renderGroupCard();
    } catch (error) {
      spacesState = [];
      renderProjects();
      renderGroupCard();
      showMessage(
        "project-message",
        "No se pudieron cargar los espacios. Comprueba en DEV las migraciones 040, 041 y 042 y revisa el registro de la API. Detalle: " + error.message,
        "error",
      );
    }
  }

  function activateDefaultPersonalProject() {
    if (activeGroup()) return false;
    const projects = (spacesState || []).filter(
      (space) => space.space_type === "project" && !space.group_id,
    );
    if (!projects.length) {
      activeProjectSpace = null;
      return false;
    }
    const savedId = readUiState("chorus.activeProjectSpaceId");
    activeProjectSpace = projects.find((space) => space.id === savedId) || projects[0];
    writeUiState("chorus.activeProjectSpaceId", activeProjectSpace.id);
    writeUiState("chorus.activeWorkType", "project");
    writeUiState("chorus.activeWorkId", activeProjectSpace.id);
    const heading = $("dashboard-repertorio")?.querySelector("h2");
    if (heading) heading.textContent = activeProjectSpace.name;
    renderProjects();
    updateActiveGroupUi();
    void loadPreparationWorks();
    return true;
  }

  function renderProjects() {
    const list = $("projects-list");
    const empty = $("projects-empty");
    if (!list || !empty) return;
    list.replaceChildren();
    const activeGroupIds = new Set((agendaState.groups || []).map((g) => g.id));
    const projects = (spacesState || []).filter((space) => {
      if (space.space_type !== "project") return false;
      if (!space.group_id) return true;
      if (!activeGroupIds.has(space.group_id)) return false;
      return !activeGroupId || space.group_id === activeGroupId;
    });
    empty.classList.toggle("hidden", projects.length > 0);
    projects.forEach((space) => {
      const row = document.createElement("div");
      row.className = "project-row" + (activeProjectSpace?.id === space.id ? " active" : "");
      const details = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = space.name;
      const description = document.createElement("small");
      description.textContent = space.space_type === "group"
        ? "Proyecto del grupo"
        : space.group_id
          ? "Proyecto compartido del grupo"
          : (space.description || "Proyecto privado");
      details.append(title, description);
      const open = document.createElement("button");
      open.type = "button";
      open.className = "button button-outline button-small";
      open.textContent = activeProjectSpace?.id === space.id ? "Proyecto abierto" : "Trabajar";
      const activate = () => {
        const changed = !activeProjectSpace || activeProjectSpace.id !== space.id;
        setActiveProject(space);
        const panel = $("dashboard-repertorio");
        if (panel) panel.scrollIntoView({behavior: "smooth", block: "start"});
        if (!changed) {
          // Ya estaba abierto: se devuelve una senal visible en vez de nada.
          showMessage("dash-event-message", `Proyecto «${space.name}» abierto.`, "success");
        }
      };
      open.addEventListener("click", activate);
      row.addEventListener("click", (ev) => {
        if (ev.target.closest("button")) return;
        activate();
      });
      row.append(details, open);
      list.append(row);
    });
  }

  async function createPersonalProject(event) {
    event.preventDefault();
    const name = $("project-name").value.trim();
    if (!name) return;
    const button = $("project-form").querySelector('button[type="submit"]');
    setBusy(button, true, "Creando…");
    try {
      const space = await request("/api/v1/spaces", {
        method: "POST",
        body: JSON.stringify({
          space_type: "project",
          name,
          description: $("project-description").value.trim() || null,
        }),
      });
      $("project-form").reset();
      $("project-form").classList.add("hidden");
      await loadSpaces();
      setActiveProject(space);
      showMessage("project-message", "Proyecto creado. Ya puedes añadir obras y programas.", "success");
    } catch (error) {
      showMessage("project-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }

  function createMyPartsEditor(group) {
    const wrap = document.createElement("div");
    wrap.className = "my-parts";
    if (String(group.kind || "").toLowerCase() === "personal") {
      return wrap;
    }
    const parts = Array.isArray(group.my_parts) ? group.my_parts : [];
    const current = document.createElement("p");
    current.className = "my-parts-current";
    const summaryLabels = parts.length
      ? parts.map((p) => [p.voice_label || p.voice_code, p.section_name].filter(Boolean).join(" · ")).filter(Boolean)
      : (group.my_voice_label ? [[group.my_voice_label, group.my_section_name].filter(Boolean).join(" · ")] : []);
    const accessText = group.my_join_method === "code"
      ? "Acceso aceptado con el código de invitación."
      : group.my_join_method === "request"
        ? "Acceso aprobado por el responsable."
        : "Miembro del grupo.";
    current.append(parts.length > 1 ? "Mis puestos: " : "Mi parte: ");
    const strong = document.createElement("strong");
    strong.textContent = summaryLabels.length ? summaryLabels.join(" | ") : "Sin asignar";
    current.append(strong, `. ${accessText}`);
    wrap.append(current);

    if (parts.length) {
      const chips = document.createElement("div");
      chips.className = "my-parts-list";
      parts.forEach((part) => {
        const chip = document.createElement("div");
        chip.className = "dash-group-row";
        const label = document.createElement("span");
        const textParts = [part.voice_label || part.voice_code || "Sin voz", part.section_name].filter(Boolean);
        label.textContent = textParts.join(" · ") + (part.is_primary ? " (principal)" : "");
        const del = document.createElement("button");
        del.type = "button";
        del.className = "button button-quiet button-small";
        del.textContent = "Quitar";
        del.addEventListener("click", async () => {
          setBusy(del, true, "Quitando…");
          try {
            await request(
              `/api/v1/groups/${encodeURIComponent(group.id)}/members/@me/parts/${encodeURIComponent(part.id)}`,
              { method: "DELETE" },
            );
            group.my_parts = (group.my_parts || []).filter((item) => item.id !== part.id);
            const first = group.my_parts[0] || null;
            group.my_voice_label = first ? first.voice_label : null;
            group.my_section_id = first ? first.section_id : null;
            group.my_section_name = first ? first.section_name : null;
            showMessage("dash-message", "Puesto eliminado.", "success");
            renderProfileCard();
          } catch (error) {
            showMessage("dash-message", error.message, "error");
          } finally {
            setBusy(del, false);
          }
        });
        chip.append(label, del);
        chips.append(chip);
      });
      wrap.append(chips);
    }

    const form = document.createElement("form");
    form.className = "my-parts-grid";
    const voiceLabel = document.createElement("label");
    voiceLabel.textContent = "Voz / instrumento";
    const voiceInput = document.createElement("input");
    voiceInput.type = "text";
    voiceInput.maxLength = 128;
    voiceInput.placeholder = "Bajo, trompeta, soprano...";
    voiceLabel.append(voiceInput);

    const sectionLabel = document.createElement("label");
    sectionLabel.textContent = "Sección del grupo";
    const sectionSelect = document.createElement("select");
    sectionSelect.append(new Option("— Sin asignar —", ""));
    const directoryGroup = directoryState.groups.find((item) => item.id === group.id);
    const fillSections = (sections) => {
      sectionSelect.replaceChildren(new Option("— Sin asignar —", ""));
      (sections || []).forEach((section) => {
        sectionSelect.append(new Option(section.name, section.id));
      });
    };
    if (directoryGroup?.sections?.length) {
      fillSections(directoryGroup.sections);
    } else {
      request(`/api/v1/groups/${encodeURIComponent(group.id)}/catalog`, {}, false)
        .then((catalog) => { if (catalog?.section?.length) fillSections(catalog.section); })
        .catch(() => {});
    }
    sectionLabel.append(sectionSelect);

    const save = document.createElement("button");
    save.type = "submit";
    save.className = "button button-outline button-small";
    save.textContent = parts.length ? "Añadir puesto" : "Guardar mi parte";
    form.append(voiceLabel, sectionLabel, save);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const vLabel = voiceInput.value.trim();
      const sId = sectionSelect.value || null;
      if (!vLabel && !sId) {
        showMessage("dash-group-message", "Indica una voz/instrumento o elige una sección del grupo.", "error");
        return;
      }
      setBusy(save, true, "Guardando…");
      try {
        const created = await request(`/api/v1/groups/${encodeURIComponent(group.id)}/members/@me/parts`, {
          method: "POST",
          body: JSON.stringify({
            voice_label: vLabel || null,
            voice_code: vLabel ? normalizePart(vLabel).replace(/\s+/g, "_") : null,
            section_id: sId,
          }),
        });
        group.my_parts = [...(group.my_parts || []), created];
        if (created.is_primary || !group.my_voice_label) {
          group.my_voice_label = created.voice_label || null;
          group.my_section_id = created.section_id || null;
          group.my_section_name = created.section_name || null;
        }
        showMessage("dash-message", "Puesto guardado en el grupo.", "success");
        renderProfileCard();
      } catch (error) {
        showMessage("dash-message", error.message, "error");
      } finally {
        setBusy(save, false);
      }
    });
    wrap.append(form);
    return wrap;
  }

  function appendPendingRequests(container) {
    (agendaState.pending_requests || []).forEach((pending) => {
      const line = document.createElement("p");
      line.className = "paypal-banner";
      line.textContent = `Solicitud pendiente en «${pending.group_name}»`;
      if (pending.section_name) line.textContent += ` · ${pending.section_name}`;
      if (pending.voice_label) line.textContent += ` · ${pending.voice_label}`;
      line.textContent += ". El responsable debe aprobarla.";
      container.append(line);
    });
  }

  function createPaypalBanner(group) {
    if (!paypalState.url) return null;
    const count = Number(group.member_count || 0);
    const box = document.createElement("div");
    box.className = "paypal-banner";
    if (Number.isFinite(count) && count > 30) {
      box.append(
        `Sois ${count} personas en «${group.name}». Chorus sigue siendo gratis; ` +
        "si os resulta útil, podéis sostener el proyecto con una colaboración voluntaria de 25 €/mes. ",
      );
    } else {
      box.append("Chorus es gratis. Si queréis sostener el proyecto, podéis colaborar por PayPal. ");
    }
    const link = paypalLink("25 €/mes");
    const yearly = paypalLink("250 €/año", true);
    if (link) box.append(link);
    if (yearly) {
      box.append(" · ");
      box.append(yearly);
    }
    return box;
  }

  function renderGroupCard() {
    const groups = agendaState.groups || [];
    const content = $("dash-group-content");
    const empty = $("dash-group-empty");
    if (activeProjectSpace && !activeProjectSpace.group_id) {
      content.classList.remove("hidden");
      empty.classList.add("hidden");
      content.replaceChildren();
      const identity = document.createElement("div");
      identity.className = "group-identity";
      const mark = document.createElement("span");
      mark.className = "group-mark";
      mark.textContent = (activeProjectSpace.name || "P").slice(0, 2).toUpperCase();
      const box = document.createElement("div");
      const title = document.createElement("h2");
      title.textContent = activeProjectSpace.name;
      const subtitle = document.createElement("p");
      subtitle.className = "muted";
      subtitle.textContent = activeProjectSpace.description || "Proyecto personal · Control total (sin voz ni sección obligatoria)";
      box.append(title, subtitle);
      identity.append(mark, box);
      content.append(identity);
      if (groups.length) {
        const menu = document.createElement("div");
        menu.className = "dash-group-menu";
        const menuTitle = document.createElement("p");
        menuTitle.className = "muted";
        menuTitle.textContent = "Cambiar a uno de mis grupos";
        menu.append(menuTitle);
        groups.forEach((item) => {
          const row = document.createElement("div");
          row.className = "dash-group-row";
          const name = document.createElement("span");
          name.textContent = item.name;
          const switchBtn = document.createElement("button");
          switchBtn.type = "button";
          switchBtn.className = "button button-outline button-small";
          switchBtn.textContent = "Trabajar en este grupo";
          switchBtn.addEventListener("click", () => setActiveGroup(item.id));
          row.append(name, switchBtn);
          menu.append(row);
        });
        content.append(menu);
      }
      renderProfileCard();
      return;
    }
    if (groups.length) {
      const group = groups.find((item) => item.id === activeGroupId) || groups[0];
      content.classList.remove("hidden");
      empty.classList.add("hidden");
      content.replaceChildren();
      const identity = document.createElement("div");
      identity.className = "group-identity";
      const mark = document.createElement("span");
      mark.className = "group-mark";
      mark.textContent = (group.name || "G").slice(0, 2).toUpperCase();
      const box = document.createElement("div");
      const title = document.createElement("h2");
      title.textContent = group.name;
      const subtitle = document.createElement("p");
      subtitle.className = "muted";
      subtitle.textContent = (group.role === "manager" ? "Responsable" : "Miembro")
        + (groups.length > 1 ? ` · ${groups.length} grupos` : "");
      box.append(title, subtitle);
      identity.append(mark, box);
      content.append(identity);
      appendPendingRequests(content);
      if (group.join_code) {
        const code = document.createElement("p");
        code.className = "dash-group-code";
        code.append("Código para invitar: ");
        const strong = document.createElement("strong");
        strong.textContent = group.join_code;
        code.append(strong);
        content.append(code);
      }
      const paypalBanner = createPaypalBanner(group);
      if (paypalBanner) content.append(paypalBanner);
      const menu = document.createElement("div");
      menu.className = "dash-group-menu";
      const menuTitle = document.createElement("p");
      menuTitle.className = "muted";
      menuTitle.textContent = "Mis grupos";
      menu.append(menuTitle);
      groups.forEach((item) => {
        const row = document.createElement("div");
        row.className = "dash-group-row";
        const name = document.createElement("span");
        name.textContent = item.name;
        row.append(name);
        if (item.can_manage) {
          const badge = document.createElement("span");
          badge.className = "badge badge-gold";
          badge.textContent = item.role === "manager" ? "Administro" : "Gestiono";
          row.append(badge);
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-outline button-small";
        button.textContent = item.can_manage ? "Administrar grupo y miembros" : "Abrir";
        button.addEventListener("click", () => {
          if (item.can_manage) {
            void openGroupAdmin(item);
            return;
          }
          messageState.groupId = item.id;
          $("msg-group").value = item.id;
          document.getElementById("dashboard-comunicados").scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
          void loadMessages();
        });
        row.append(button);
        const messages = document.createElement("button");
        messages.type = "button";
        messages.className = "button button-outline button-small";
        messages.textContent = "Mensajes";
        messages.addEventListener("click", () => {
          messageState.groupId = item.id;
          void openInbox(true);
          const select = $("msg-group");
          if (!Array.from(select.options).some((option) => option.value === item.id)) {
            select.append(new Option(item.name, item.id));
          }
          select.value = item.id;
          $("msg-form").classList.remove("hidden");
          void loadMessages();
        });
        row.append(messages);
        menu.append(row);
      });
      content.append(menu);
      renderProfileCard();
      return;
    }
    content.classList.add("hidden");
    empty.classList.remove("hidden");
    const personalProjects = (spacesState || []).filter(
      (space) => space.space_type === "project" && !space.group_id,
    );
    const emptyTitle = empty.querySelector("h2");
    const emptyText = empty.querySelector(".muted");
    if (personalProjects.length) {
      emptyTitle.textContent = "Espacio personal";
      emptyText.textContent = "Puedes trabajar en Chorus sin pertenecer a un grupo. Tus proyectos privados y sus obras aparecen en Repertorio.";
    } else {
      emptyTitle.textContent = "Sin grupo asignado";
      emptyText.textContent = "Puedes crear o unirte a un grupo, o crear un proyecto privado para trabajar de forma independiente.";
    }
    const pendingEl = $("dash-pending");
    if (pendingEl) {
      const pending = (agendaState.pending_requests || [])[0];
      pendingEl.textContent = pending
        ? `Solicitud pendiente en «${pending.group_name}». El responsable debe aprobarla.`
        : "";
    }
    const form = $("dash-group-form");
    form.classList.toggle(
      "hidden", !(agendaState.can_create_group && (agendaState.entities || []).length),
    );
    const select = $("dash-group-entity");
    select.replaceChildren(new Option("— Elegir entidad —", ""));
    (agendaState.entities || []).forEach((entity) => {
      select.append(new Option(`${entity.name} (${entity.kind})`, entity.id));
    });
    renderProfileCard();
  }

  function renderProfileCard() {
    const profile = currentProfile || {};
    const nameEl = $("profile-card-name");
    const emailEl = $("profile-card-email");
    const voiceEl = $("profile-card-voice");
    const sectionEl = $("profile-card-section");
    if (nameEl) {
      const fullName = profile.name || profile.nickname || "—";
      nameEl.textContent = (profile.name && profile.nickname && profile.name !== profile.nickname)
        ? `${profile.name} (@${profile.nickname})`
        : fullName;
    }
    if (emailEl) {
      emailEl.textContent = profile.email || "—";
    }
    const isPersonal = Boolean(activeProjectSpace && !activeProjectSpace.group_id);
    const currentGrp = isPersonal ? null : activeGroup();
    const collectiveFallback = (dashboard.groups || []).find(
      (g) => String(g.kind || "").toLowerCase() !== "personal",
    ) || null;
    const group = (currentGrp && String(currentGrp.kind || "").toLowerCase() !== "personal")
      ? currentGrp
      : collectiveFallback;
    const isCollective = Boolean(group);
    if (voiceEl && sectionEl) {
      if (!isCollective) {
        voiceEl.textContent = isPersonal ? "Espacio personal" : "Sin grupo activo";
        sectionEl.textContent = "—";
      } else {
        const parts = Array.isArray(group.my_parts) ? group.my_parts : [];
        const voices = Array.from(new Set(
          (parts.length ? parts.map((item) => item.voice_label || item.voice_code) : [group.my_voice_label])
            .map((v) => String(v || "").trim())
            .filter(Boolean),
        ));
        const sections = Array.from(new Set(
          (parts.length ? parts.map((item) => item.section_name) : [group.my_section_name])
            .map((v) => String(v || "").trim())
            .filter(Boolean),
        ));
        voiceEl.textContent = voices.length ? voices.join(", ") : "Sin asignar";
        sectionEl.textContent = sections.length ? sections.join(", ") : "Sin asignar";
      }
    }
  }

  let articlesState = {items: [], current: null};

  function articleStatusLabel(status) {
    return {draft: "Borrador", pending: "Pendiente", published: "Publicado", withdrawn: "Retirado"}[status] || status;
  }

  function renderArticlesList() {
    const list = $("articles-list");
    if (!list) return;
    list.replaceChildren();
    if (!articlesState.items.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Todavía no hay artículos en este grupo.";
      list.append(empty);
      return;
    }
    articlesState.items.forEach((article) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "article-row" + (articlesState.current?.id === article.id ? " active" : "");
      const title = document.createElement("strong");
      title.textContent = article.title;
      const meta = document.createElement("small");
      meta.textContent = [articleStatusLabel(article.status), article.event_date].filter(Boolean).join(" · ");
      button.append(title, meta);
      button.addEventListener("click", () => selectArticle(article));
      list.append(button);
    });
  }

  function selectArticle(article = null) {
    articlesState.current = article;
    $("article-title").value = article ? article.title : "";
    $("article-summary").value = article ? article.summary || "" : "";
    $("article-body").value = article ? article.body || "" : "";
    $("article-cover").value = article ? article.cover_url || "" : "";
    $("article-date").value = article ? article.event_date || "" : "";
    $("article-media-list").replaceChildren();
    (article?.media || []).forEach((media) => {
      const link = document.createElement("a");
      link.href = media.url;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = [media.kind, media.caption || media.url].filter(Boolean).join(" · ");
      $("article-media-list").append(link);
    });
    const editing = Boolean(article);
    $("article-delete").classList.toggle("hidden", !(editing && article.can_edit && article.status !== "published"));
    $("article-withdraw").classList.toggle("hidden", !(editing && article.can_edit && article.status === "published"));
    $("article-publish").classList.toggle("hidden", !(editing && article.can_publish && article.status !== "published"));
    $("article-message").textContent = "";
    renderArticlesList();
  }

  async function loadArticles() {
    const group = activeGroup();
    if (!group) return;
    $("articles-group-name").textContent = group.name;
    const items = await request(`/api/v1/groups/${encodeURIComponent(group.id)}/articles`);
    articlesState.items = Array.isArray(items) ? items : [];
    if (articlesState.current) {
      const current = articlesState.items.find((item) => item.id === articlesState.current.id);
      selectArticle(current || null);
    } else {
      renderArticlesList();
    }
  }

  async function openArticles() {
    if (!activeGroup()) {
      openGroupPicker();
      return;
    }
    articlesState.current = null;
    $("articles-modal").classList.remove("hidden");
    selectArticle(null);
    try { await loadArticles(); } catch (error) {
      showMessage("article-message", error.message, "error");
    }
  }

  function articlePayload() {
    return {
      title: $("article-title").value.trim(),
      summary: $("article-summary").value.trim() || null,
      body: $("article-body").value || null,
      cover_url: $("article-cover").value.trim() || null,
      event_date: $("article-date").value || null,
    };
  }

  async function saveArticle() {
    const group = activeGroup();
    if (!group) return;
    const payload = articlePayload();
    if (!payload.title) {
      showMessage("article-message", "El título es obligatorio.", "error");
      return;
    }
    const button = $("article-save");
    setBusy(button, true, "Guardando…");
    try {
      const current = articlesState.current;
      const article = current
        ? await request(`/api/v1/articles/${encodeURIComponent(current.id)}`, {
          method: "PATCH", body: JSON.stringify(payload),
        })
        : await request(`/api/v1/groups/${encodeURIComponent(group.id)}/articles`, {
          method: "POST", body: JSON.stringify(payload),
        });
      articlesState.current = article;
      await loadArticles();
      selectArticle(articlesState.items.find((item) => item.id === article.id) || article);
      showMessage("article-message", "Artículo guardado.", "success");
    } catch (error) {
      showMessage("article-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }

  async function articleAction(action) {
    const current = articlesState.current;
    if (!current) return;
    try {
      if (action === "delete") {
        await request(`/api/v1/articles/${encodeURIComponent(current.id)}`, {method: "DELETE"});
      } else {
        await request(`/api/v1/articles/${encodeURIComponent(current.id)}/${action}`, {
          method: "POST", body: JSON.stringify({}),
        });
      }
      articlesState.current = null;
      await loadArticles();
      selectArticle(null);
      showMessage("article-message", action === "delete" ? "Artículo eliminado." : "Estado actualizado.", "success");
    } catch (error) {
      showMessage("article-message", error.message, "error");
    }
  }
  function renderEvent(event, primary) {
    const card = document.createElement("article");
    card.className = "dash-event" + (primary ? " dash-event-primary" : "");
    const head = document.createElement("div");
    head.className = "dash-event-head";
    const left = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = event.title;
    const meta = document.createElement("p");
    meta.className = "dash-event-meta";
    meta.textContent = [
      formatEventDate(event.starts_at), event.location, event.group_name,
    ].filter(Boolean).join(" · ");
    left.append(title, meta);
    const creator = document.createElement("span");
    creator.className = "agenda-creator-badge";
    creator.textContent = event.creator_badge || "D";
    const kind = document.createElement("span");
    kind.className = "dash-event-kind " + event.kind;
    kind.textContent = kindLabel(event.kind);
    head.append(left, creator, kind);
    card.append(head);
    if (event.notes) {
      const notes = document.createElement("p");
      notes.className = "dash-event-notes";
      notes.textContent = event.notes;
      card.append(notes);
    }
    if (event.rsvp_required) {
      const row = document.createElement("div");
      row.className = "rsvp-buttons";
      [["yes", "Asisto"], ["no", "No asisto"]].forEach(([status, text]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "rsvp" + (event.my_rsvp === status ? " selected" : "");
        button.textContent = text;
        button.addEventListener("click", () => { void setRsvp(event.id, status, button); });
        row.append(button);
      });
      const state = document.createElement("span");
      state.className = "rsvp-status";
      if (event.my_rsvp === "yes") {
        state.textContent = event.my_rsvp_updated_at
          ? `Confirmado el ${formatDateOnly(event.my_rsvp_updated_at)}`
          : "Confirmado";
      } else if (event.my_rsvp === "no") {
        state.textContent = "No asistiré";
      } else {
        state.textContent = "Pendiente de confirmación";
      }
      row.append(state);
      card.append(row);
    }
    return card;
  }

  function renderAgendaLine(event) {
    const row = document.createElement("article");
    row.className = "agenda-line";
    const when = document.createElement("span");
    when.className = "agenda-line-when";
    when.textContent = formatEventDate(event.starts_at);
    const title = document.createElement("strong");
    title.className = "agenda-line-title";
    title.textContent = event.title;
    const place = document.createElement("span");
    place.className = "agenda-line-place";
    place.textContent = event.location || "Sin lugar";
    const rsvp = document.createElement("label");
    rsvp.className = "agenda-line-rsvp";
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = event.my_rsvp === "yes";
    check.addEventListener("click", (clickEvent) => clickEvent.stopPropagation());
    check.addEventListener("change", () => {
      void setRsvp(event.id, check.checked ? "yes" : "no", check);
    });
    rsvp.append(check, document.createTextNode(" Asisto"));
    row.append(when, title, place, rsvp);
    if (event.can_manage) {
      row.classList.add("agenda-line-editable");
      row.addEventListener("click", () => openEventForm(event));
    }
    return row;
  }

  function renderAgenda() {
    const now = Date.now();
    const weekEnd = now + 7 * 24 * 60 * 60 * 1000;
    const events = (agendaState.events || []).filter((event) => {
      const at = new Date(event.starts_at).getTime();
      if (at < now || at >= weekEnd) return false;
      if (!activeGroupId) return event.scope === "personal" || !event.group_id;
      return event.scope === "personal" || !event.group_id || event.group_id === activeGroupId;
    });
    const content = $("dash-next-content");
    const empty = $("dash-next-empty");
    const badge = $("dash-event-badge");
    if (events.length) {
      content.classList.remove("hidden");
      empty.classList.add("hidden");
      badge.textContent = `${events.length} ${events.length === 1 ? "evento" : "eventos"} · 7 días`;
      badge.className = "badge " + (events[0].my_rsvp ? "badge-green" : "badge-gold");
      content.replaceChildren();
      events.forEach((event) => content.append(renderAgendaLine(event)));
    } else {
      content.classList.add("hidden");
      content.replaceChildren();
      empty.classList.remove("hidden");
      badge.textContent = "Sin agenda";
      badge.className = "badge badge-muted";
    }
    renderGroupCard();
  }

  let messageState = { groupId: "", messages: [], people: [], catalog: { admin: [], musical: [], section: [] } };

  function messageScopeLabel(scope) {
    return msgT("scope_" + scope) || scope;
  }

  function renderMessageGroups() {
    const groups = agendaState.groups || [];
    const content = $("msg-content");
    const empty = $("msg-empty");
    content.classList.toggle("hidden", groups.length === 0);
    empty.classList.toggle("hidden", groups.length > 0);
    const select = $("msg-group");
    const previous = messageState.groupId || activeGroupId || select.value;
    select.replaceChildren();
    groups.forEach((group) => select.append(new Option(group.name, group.id)));
    if (!groups.length) {
      messageState = { groupId: "", messages: [] };
      return;
    }
    const exists = groups.some((group) => group.id === previous);
    select.value = exists
      ? previous
      : (groups.find((group) => group.id === activeGroupId) || groups[0]).id;
    messageState.groupId = select.value;
  }

  async function loadMessages() {
    renderMessageGroups();
    if (!messageState.groupId) return;
    try {
      const rows = await request(
        `/api/v1/groups/${encodeURIComponent(messageState.groupId)}/messages`,
      );
      messageState.messages = Array.isArray(rows) ? rows : [];
      renderMessages();
      await Promise.all([loadMessagePeople(), loadMessageCatalog()]);
    } catch (error) {
      showMessage("msg-message", error.message, "error");
    }
  }

  function renderMessages() {
    const list = $("msg-list");
    list.replaceChildren();
    const rows = messageState.messages || [];
    const unread = rows.filter((row) => !row.is_sender && !row.my_read_at).length;
    const badge = $("msg-unread");
    badge.textContent = msgT("unread").replace("{n}", String(unread));
    badge.className = "badge " + (unread ? "badge-gold" : "badge-muted");
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = msgT("noMessages");
      list.append(empty);
      return;
    }
    rows.forEach((row) => {
      const article = document.createElement("article");
      article.className = "dash-message" + (row.my_read_at || row.is_sender ? "" : " unread");
      const head = document.createElement("div");
      head.className = "dash-message-head";
      const title = document.createElement("h3");
      title.textContent = row.subject;
      const meta = document.createElement("span");
      meta.className = "badge badge-muted";
      meta.textContent = messageScopeLabel(row.scope);
      head.append(title, meta);
      const info = document.createElement("p");
      info.className = "dash-event-meta";
      info.textContent = `${row.sender_name} · ${formatEventDate(row.created_at)}`;
      const body = document.createElement("p");
      body.className = "dash-message-body";
      body.textContent = row.body;
      article.append(head, info, body);
      if (!row.is_sender && !row.my_read_at) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-quiet button-small";
        button.textContent = msgT("markRead");
        button.addEventListener("click", () => {
          void markMessageRead(row.id, button);
        });
        article.append(button);
      }
      list.append(article);
    });
  }

  function renderRecipients() {
    const select = $("msg-recipients");
    select.replaceChildren();
    const term = ($("msg-people-search").value || "").toLowerCase();
    const admin = $("msg-filter-admin").value;
    const musical = $("msg-filter-musical").value;
    const section = $("msg-filter-section").value;
    messageState.people
      .filter((member) => !term || String(member.name || "").toLowerCase().includes(term))
      .filter((member) => !admin || member.admin_role_id === admin)
      .filter((member) => !musical || member.musical_role_id === musical)
      .filter((member) => !section || member.section_id === section)
      .forEach((member) => {
        const label = `${member.name}${member.role === "manager" ? " (" + msgT("adminShort") + ")" : ""}`;
        select.append(new Option(label, member.user_sub));
      });
  }

  async function loadMessagePeople() {
    if (!messageState.groupId) return;
    try {
      const rows = await request(
        `/api/v1/groups/${encodeURIComponent(messageState.groupId)}/members`,
      );
      messageState.people = Array.isArray(rows) ? rows : [];
      renderRecipients();
    } catch (_) {
      messageState.people = [];
    }
  }

  async function loadMessageCatalog() {
    if (!messageState.groupId) return;
    try {
      const data = await request(
        `/api/v1/groups/${encodeURIComponent(messageState.groupId)}/catalog`,
      );
      messageState.catalog = data || { admin: [], musical: [], section: [] };
      const filters = [
        ["admin", "msg-filter-admin", "Cargo"],
        ["musical", "msg-filter-musical", "Rol musical"],
        ["section", "msg-filter-section", "Sección"],
      ];
      for (const [scope, id, empty] of filters) {
        const select = $(id);
        select.replaceChildren(new Option(empty, ""));
        (messageState.catalog[scope] || []).forEach((item) => {
          select.append(new Option(item.name, item.id || ""));
        });
      }
    } catch (_) {
      /* sin catálogo */
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (!messageState.groupId) return;
    const scope = $("msg-scope").value;
    const recipients = Array.from($("msg-recipients").selectedOptions).map(
      (option) => option.value,
    );
    if (scope === "users" && !recipients.length) {
      showMessage("msg-message", msgT("choose"), "error");
      return;
    }
    const button = event.submitter || $("msg-form").querySelector("button[type=submit]");
    setBusy(button, true, msgT("sending"));
    try {
      await request(`/api/v1/groups/${encodeURIComponent(messageState.groupId)}/messages`, {
        method: "POST",
        body: JSON.stringify({
          scope,
          subject: $("msg-subject").value.trim(),
          body: $("msg-body").value.trim(),
          recipient_subs: recipients,
        }),
      });
      $("msg-subject").value = "";
      $("msg-body").value = "";
      $("msg-form").classList.add("hidden");
      showMessage("msg-message", msgT("sent"), "success");
      await loadMessages();
    } catch (error) {
      showMessage("msg-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }

  async function markMessageRead(messageId, button) {
    setBusy(button, true, "Guardando…");
    try {
      await request(`/api/v1/messages/${encodeURIComponent(messageId)}/read`, {
        method: "POST",
      });
      await loadMessages();
    } catch (error) {
      showMessage("msg-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }

  let inboxCurrent = null;
  let mailboxMode = "inbox";
  let mailboxGroupId = "";
  let inboxRows = [];
  const inboxMemberNames = new Map();

  async function refreshUnread() {
    try {
      const data = await request("/api/v1/messages/unread-count");
      const count = Number(data.count || 0);
      $("inbox-count").textContent = String(count);
      $("inbox-button").classList.toggle("badge-gold", count > 0);
      const headerBadge = $("inbox-unread");
      if (headerBadge) {
        headerBadge.textContent = count ? `${count} sin leer` : "Al día";
        headerBadge.className = "badge " + (count ? "badge-gold" : "badge-muted");
      }
    } catch (_) {
      /* silencioso */
    }
  }

  function inboxInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "A";
    if (parts.length === 1) return parts[0].slice(0, 2);
    return `${parts[0][0]}${parts[parts.length - 1][0]}`;
  }

  function memberName(groupId, sub) {
    const map = inboxMemberNames.get(String(groupId || ""));
    return (map && map.get(String(sub || ""))) || "";
  }

  function senderLabel(row) {
    if (row.is_sender) return "Tú";
    return memberName(row.group_id, row.sender_sub) || "Administración del grupo";
  }

  function formatMessageTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    }
    return new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short" }).format(date);
  }

  async function loadInboxMemberNames(rows) {
    const groupIds = [...new Set(rows.map((row) => String(row.group_id || "")).filter(Boolean))];
    await Promise.all(groupIds.map(async (groupId) => {
      if (inboxMemberNames.has(groupId)) return;
      try {
        const members = await request(`/api/v1/groups/${encodeURIComponent(groupId)}/members`);
        const map = new Map();
        (Array.isArray(members) ? members : []).forEach((member) => {
          map.set(String(member.user_sub), member.name || String(member.user_sub).slice(0, 8));
        });
        inboxMemberNames.set(groupId, map);
      } catch (_) {
        inboxMemberNames.set(groupId, new Map());
      }
    }));
  }

  async function loadInboxRows() {
    const rows = await request("/api/v1/messages/inbox");
    const seen = new Set();
    inboxRows = (Array.isArray(rows) ? rows : []).filter((row) => {
      if (!row || seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
    await loadInboxMemberNames(inboxRows);
  }

  function setMailboxTab(mode) {
    document.querySelectorAll(".mailbox-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.mailbox === mode);
    });
  }

  function renderMailboxGroups() {
    const container = $("messages-groups");
    container.replaceChildren();
    (agendaState.groups || []).forEach((group) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "messages-group-card" + (
        mailboxMode === "group" && String(mailboxGroupId) === String(group.id) ? " active" : ""
      );
      const avatar = document.createElement("span");
      avatar.className = "messages-group-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = inboxInitials(group.name);
      const copy = document.createElement("span");
      copy.className = "messages-group-copy";
      const name = document.createElement("strong");
      name.textContent = group.name;
      const subtitle = document.createElement("small");
      subtitle.textContent = group.role === "manager" ? "Gestión del grupo" : "Mensajes del grupo";
      copy.append(name, subtitle);
      const badge = document.createElement("span");
      badge.className = "messages-group-active";
      badge.textContent = "Activo";
      button.append(avatar, copy, badge);
      button.addEventListener("click", () => {
        mailboxMode = "group";
        mailboxGroupId = group.id;
        messageState.groupId = group.id;
        setMailboxTab("");
        void openInbox(false);
      });
      container.append(button);
    });
  }

  function renderSupportPanel(list) {
    const panel = document.createElement("div");
    panel.className = "support-panel";
    const title = document.createElement("h3");
    title.textContent = "Ayuda y administración";
    const text = document.createElement("p");
    text.textContent = "Escribe directamente a la administración de tus grupos. Te responderán en la bandeja de entrada.";
    panel.append(title, text);
    const groups = agendaState.groups || [];
    if (!groups.length) {
      const empty = document.createElement("p");
      empty.textContent = "Todavía no perteneces a ningún grupo.";
      panel.append(empty);
    }
    groups.forEach((group) => {
      const card = document.createElement("div");
      card.className = "support-group";
      const copy = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = group.name;
      const subtitle = document.createElement("small");
      subtitle.textContent = "Administración y gestores del grupo";
      copy.append(name, subtitle);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button button-outline button-small";
      button.textContent = "Escribir a los gestores";
      button.addEventListener("click", () => {
        messageState.groupId = group.id;
        mailboxMode = "inbox";
        setMailboxTab("inbox");
        void openInbox(true);
        $("msg-scope").value = "managers";
        $("msg-people-wrap").classList.add("hidden");
        $("msg-filters").classList.add("hidden");
      });
      card.append(copy, button);
      panel.append(card);
    });
    list.append(panel);
  }

  function renderInboxRows() {
    const list = $("inbox-list");
    list.replaceChildren();
    const unread = inboxRows.filter((row) => !row.is_sender && !row.my_read_at).length;
    const count = $("mailbox-unread");
    if (count) {
      count.textContent = unread ? `(${unread} no ${unread === 1 ? "leído" : "leídos"})` : "";
    }
    const headerBadge = $("inbox-unread");
    if (headerBadge) {
      headerBadge.textContent = unread ? `${unread} sin leer` : "Al día";
      headerBadge.className = "badge " + (unread ? "badge-gold" : "badge-muted");
    }
    if (mailboxMode === "support") {
      renderSupportPanel(list);
      return;
    }
    let rows = inboxRows.slice();
    if (mailboxMode === "sent") rows = rows.filter((row) => row.is_sender);
    else if (mailboxMode === "group") rows = rows.filter((row) => String(row.group_id) === String(mailboxGroupId));
    else rows = rows.filter((row) => !row.is_sender);
    if (!rows.length) {
      const empty = document.createElement("div");
      empty.className = "inbox-empty-state";
      const icon = document.createElement("span");
      icon.className = "inbox-empty-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = mailboxMode === "sent" ? "➤" : "✉";
      const title = document.createElement("h3");
      title.textContent = mailboxMode === "sent"
        ? "Todavía no has enviado mensajes"
        : mailboxMode === "group"
          ? "Este grupo no tiene mensajes"
          : "Tu bandeja está vacía";
      const text = document.createElement("p");
      text.textContent = mailboxMode === "sent"
        ? "Cuando escribas al grupo o a sus gestores, verás aquí lo enviado."
        : mailboxMode === "group"
          ? "Los avisos y conversaciones del grupo aparecerán en este espacio."
          : "Los avisos de tus grupos y las conversaciones con sus gestores aparecerán aquí.";
      const action = document.createElement("button");
      action.type = "button";
      action.className = "button button-primary";
      action.textContent = "Escribir mensaje";
      action.addEventListener("click", () => void openInbox(true));
      empty.append(icon, title, text, action);
      list.append(empty);
      return;
    }
    rows.forEach((row) => {
      const unreadRow = !row.my_read_at && !row.is_sender;
      const item = document.createElement("button");
      item.type = "button";
      item.className = "inbox-item" + (unreadRow ? " unread" : "");
      const avatar = document.createElement("span");
      avatar.className = "inbox-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = inboxInitials(senderLabel(row));
      const main = document.createElement("span");
      main.className = "inbox-item-main";
      const top = document.createElement("span");
      top.className = "inbox-item-top";
      const from = document.createElement("strong");
      from.textContent = senderLabel(row);
      const time = document.createElement("span");
      time.className = "inbox-time";
      time.textContent = formatMessageTime(row.created_at);
      top.append(from, time);
      const subject = document.createElement("span");
      subject.className = "inbox-subject";
      subject.textContent = row.subject;
      const snippet = document.createElement("span");
      snippet.className = "inbox-snippet";
      snippet.textContent = `${row.group_name ? row.group_name + " · " : ""}${row.body || ""}`;
      main.append(top, subject, snippet);
      item.append(avatar, main);
      if (unreadRow) {
        const dot = document.createElement("span");
        dot.className = "inbox-unread-dot";
        dot.setAttribute("aria-hidden", "true");
        item.append(dot);
      }
      item.addEventListener("click", () => void openInboxMessage(row.id));
      list.append(item);
    });
  }

  async function openInbox(showCompose = false) {
    $("inbox-modal").classList.remove("hidden");
    $("inbox-detail").classList.add("hidden");
    $("inbox-compose").classList.add("hidden");
    if (showCompose) {
      if (!messageState.groupId) {
        const first = (agendaState.groups || [])[0];
        if (first) messageState.groupId = first.id;
      }
      $("inbox-list").classList.add("hidden");
      $("inbox-compose").classList.remove("hidden");
      $("msg-content").classList.remove("hidden");
      $("msg-form").classList.remove("hidden");
      renderMailboxGroups();
      void loadMessages();
      $("msg-subject").focus();
      return;
    }
    $("inbox-list").classList.remove("hidden");
    renderMailboxGroups();
    const loading = document.createElement("div");
    loading.className = "inbox-loading";
    loading.textContent = "Cargando mensajes…";
    $("inbox-list").replaceChildren(loading);
    try {
      await loadInboxRows();
      renderInboxRows();
      renderMailboxGroups();
    } catch (error) {
      const list = $("inbox-list");
      list.replaceChildren();
      const empty = document.createElement("p");
      empty.className = "inbox-empty";
      empty.textContent = error.message;
      list.append(empty);
    }
  }

  function normalizeMessageSubject(value) {
    return String(value || "").replace(/^(re|fw|fwd)\s*:\s*/gi, "").trim().toLowerCase();
  }

  function threadRowsFor(row) {
    const base = normalizeMessageSubject(row.subject);
    const rows = inboxRows.filter(
      (item) => String(item.group_id) === String(row.group_id)
        && normalizeMessageSubject(item.subject) === base,
    );
    if (!rows.some((item) => item.id === row.id)) rows.push(row);
    return rows.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  }

  function renderReplyTargets(row) {
    const chips = $("inbox-recipients");
    chips.replaceChildren();
    const add = (text) => {
      const chip = document.createElement("span");
      chip.className = "composer-chip";
      chip.textContent = text;
      chips.append(chip);
    };
    if (!row.is_sender) add(senderLabel(row));
    if (row.scope === "group") add(`Grupo: ${row.group_name} (Todos)`);
    else if (row.scope === "managers") add(`Gestores: ${row.group_name}`);
    else {
      const subs = Array.isArray(row.recipient_subs) ? row.recipient_subs : [];
      const names = subs
        .filter((sub) => sub !== row.sender_sub)
        .map((sub) => memberName(row.group_id, sub) || String(sub).slice(0, 8));
      if (names.length) names.forEach(add);
      else add("Personas concretas");
    }
  }

  function renderInboxThread(row) {
    const container = $("inbox-thread");
    container.replaceChildren();
    threadRowsFor(row).forEach((item) => {
      const article = document.createElement("article");
      article.className = "inbox-thread-item";
      const avatar = document.createElement("span");
      avatar.className = "inbox-thread-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = inboxInitials(senderLabel(item));
      const main = document.createElement("div");
      main.className = "inbox-thread-main";
      const head = document.createElement("div");
      head.className = "inbox-thread-head";
      const from = document.createElement("strong");
      from.textContent = senderLabel(item);
      const time = document.createElement("time");
      time.textContent = formatMessageTime(item.created_at);
      head.append(from, time);
      const body = document.createElement("p");
      body.className = "inbox-thread-body";
      body.textContent = item.body || "";
      main.append(head, body);
      article.append(avatar, main);
      container.append(article);
    });
  }

  function participantsLabel(row) {
    const group = row.group_name || "tu grupo";
    if (row.scope === "group") return `Todo el grupo «${group}»`;
    if (row.scope === "managers") return `Gestores de «${group}»`;
    return "Personas concretas del grupo";
  }

  async function openInboxMessage(messageId) {
    try {
      const row = await request(`/api/v1/messages/${encodeURIComponent(messageId)}`);
      inboxCurrent = row;
      await loadInboxMemberNames([...(inboxRows || []), row]);
      $("inbox-list").classList.add("hidden");
      $("inbox-compose").classList.add("hidden");
      $("inbox-detail").classList.remove("hidden");
      $("inbox-subject").textContent = row.subject;
      $("inbox-participants").textContent = participantsLabel(row);
      renderInboxThread(row);
      renderReplyTargets(row);
      $("inbox-reply").classList.toggle("hidden", Boolean(row.is_sender));
      $("inbox-reply-body").value = "";
      if (!row.is_sender) {
        await request(`/api/v1/messages/${encodeURIComponent(messageId)}/read`, { method: "POST" });
        await refreshUnread();
      }
    } catch (error) {
      showMessage("inbox-message", error.message, "error");
    }
  }

  async function sendInboxReply(event, all = false) {
    event.preventDefault();
    if (!inboxCurrent) return;
    const text = $("inbox-reply-body").value.trim();
    if (!text) return;
    const button = all
      ? $("inbox-reply").querySelector("button[type=submit]")
      : $("inbox-reply-sender");
    setBusy(button, true, "Enviando…");
    try {
      await request(`/api/v1/messages/${encodeURIComponent(inboxCurrent.id)}/reply`, {
        method: "POST",
        body: JSON.stringify({ body: text, all }),
      });
      $("inbox-reply-body").value = "";
      await loadInboxRows();
      await openInboxMessage(inboxCurrent.id);
      showMessage("inbox-message", "Respuesta enviada.", "success");
    } catch (error) {
      showMessage("inbox-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }
  let groupAdminState = {
    group: null,
    catalog: { admin: [], musical: [], section: [] },
    members: [],
    joinRequests: [],
    languages: [],
    repertoire: [],
    venues: [],
  };

  const ISO_LANGUAGES = {
    ca: "Català", es: "Español", en: "English", eu: "Euskara", gl: "Galego",
    fr: "Français", pt: "Português", it: "Italiano", de: "Deutsch", nl: "Nederlands",
    oc: "Occitan", ast: "Asturianu", ar: "العربية", ru: "Русский", zh: "中文",
  };

  function languageLabel(code) {
    const value = String(code || "").trim();
    if (!value) return "";
    const key = value.toLowerCase();
    return ISO_LANGUAGES[key] || value;
  }

  function normaliseGroupCodes(values) {
    if (!Array.isArray(values)) return [];
    const seen = new Set();
    const result = [];
    values.forEach((item) => {
      const raw = typeof item === "string" ? item : (item && item.value);
      const code = String(raw || "").trim();
      if (!code) return;
      const key = code.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      result.push(code);
    });
    return result;
  }

  function normaliseGroupPositions(values) {
    if (!Array.isArray(values)) return [];
    return values
      .map((item) => {
        if (typeof item === "string") return { value: item.trim(), position: 0 };
        return {
          value: String((item && item.value) || "").trim(),
          position: Number.isFinite(Number(item && item.position)) ? Number(item.position) : 0,
        };
      })
      .filter((item) => item.value);
  }

  function syncGroupActiveState() {
    const dissolved = Boolean($("ga-dissolution-date").value);
    $("ga-active").checked = !dissolved;
  }

  function renderGroupQuickFacts() {
    const select = $("ga-formation-type");
    const label = select.selectedOptions[0] ? select.selectedOptions[0].textContent : "Sin definir";
    if ($("ga-quick-type")) $("ga-quick-type").textContent = label;
    const count = Number($("ga-member-count").value);
    if ($("ga-quick-members")) {
      $("ga-quick-members").textContent = Number.isFinite(count) && count > 0 ? `${count} personas` : "—";
    }
  }

  function renderGroupLanguages() {
    const container = $("ga-language-chips");
    if (!container) return;
    container.replaceChildren();
    if (!groupAdminState.languages.length) {
      const empty = document.createElement("span");
      empty.className = "ga-chips-empty";
      empty.textContent = "Sin idiomas indicados.";
      container.append(empty);
      return;
    }
    groupAdminState.languages.forEach((code) => {
      const chip = document.createElement("span");
      chip.className = "ga-chip";
      const label = document.createElement("span");
      label.textContent = languageLabel(code);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ga-chip-x";
      remove.setAttribute("aria-label", `Quitar ${languageLabel(code)}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        groupAdminState.languages = groupAdminState.languages.filter((item) => item !== code);
        renderGroupLanguages();
      });
      chip.append(label, remove);
      container.append(chip);
    });
  }

  function addGroupLanguage() {
    const input = $("ga-language-input");
    String(input.value || "").split(",").forEach((raw) => {
      const code = raw.trim().toLowerCase();
      if (!code) return;
      if (!groupAdminState.languages.some((item) => item.toLowerCase() === code)) {
        groupAdminState.languages.push(code);
      }
    });
    input.value = "";
    renderGroupLanguages();
  }

  function renderGroupRows(kind) {
    const isRepertoire = kind === "repertoire";
    const container = $(isRepertoire ? "ga-repertoire-list" : "ga-venues-list");
    if (!container) return;
    const rows = isRepertoire ? groupAdminState.repertoire : groupAdminState.venues;
    container.replaceChildren();
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.className = "ga-rows-empty";
      empty.textContent = isRepertoire ? "Sin repertorio definido." : "Sin lugares habituales.";
      container.append(empty);
      return;
    }
    rows.forEach((row, index) => {
      const line = document.createElement("div");
      line.className = "ga-row";
      const name = document.createElement("input");
      name.type = "text";
      name.maxLength = 160;
      name.value = row.value || "";
      name.placeholder = isRepertoire ? "Ej. Música sacra" : "Ej. Auditorio municipal";
      name.setAttribute("aria-label", isRepertoire ? "Repertorio" : "Lugar habitual");
      name.addEventListener("input", () => { row.value = name.value; });
      const position = document.createElement("input");
      position.type = "number";
      position.min = "0";
      position.step = "1";
      position.className = "ga-row-position";
      position.value = String(row.position || index + 1);
      position.setAttribute("aria-label", "Posición");
      position.addEventListener("input", () => {
        row.position = parseInt(position.value, 10) || 0;
      });
      const up = document.createElement("button");
      up.type = "button";
      up.className = "ga-row-move";
      up.textContent = "↑";
      up.setAttribute("aria-label", "Subir");
      up.disabled = index === 0;
      up.addEventListener("click", () => {
        [rows[index - 1], rows[index]] = [rows[index], rows[index - 1]];
        renderGroupRows(kind);
      });
      const down = document.createElement("button");
      down.type = "button";
      down.className = "ga-row-move";
      down.textContent = "↓";
      down.setAttribute("aria-label", "Bajar");
      down.disabled = index === rows.length - 1;
      down.addEventListener("click", () => {
        [rows[index + 1], rows[index]] = [rows[index], rows[index + 1]];
        renderGroupRows(kind);
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ga-row-remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Quitar");
      remove.addEventListener("click", () => {
        rows.splice(index, 1);
        renderGroupRows(kind);
      });
      line.append(name, position, up, down, remove);
      container.append(line);
    });
  }

  function addGroupRow(kind) {
    const rows = kind === "repertoire" ? groupAdminState.repertoire : groupAdminState.venues;
    rows.push({ value: "", position: rows.length + 1 });
    renderGroupRows(kind);
  }

  function _options(items, selected, empty) {
    const fragment = document.createDocumentFragment();
    fragment.append(new Option(empty, ""));
    (items || []).forEach((item) => {
      fragment.append(new Option(item.name, item.id || "", false, item.id === selected));
    });
    return fragment;
  }

async function openGroupAdmin(item) {
    groupAdminState.group = item;
    groupAdminState.languages = normaliseGroupCodes(item.language);
    groupAdminState.repertoire = normaliseGroupPositions(item.repertoire);
    groupAdminState.venues = normaliseGroupPositions(item.venues);
    $("group-admin-modal").classList.remove("hidden");
    $("ga-title").textContent = item.name;
    $("ga-name").value = item.name;
    $("ga-timezone").value = item.timezone || "Europe/Madrid";
    // Campos corales
    $("ga-foundation-date").value = item.foundation_date || "";
    $("ga-dissolution-date").value = item.dissolution_date || "";
    $("ga-locality").value = item.locality || "";
    $("ga-region").value = item.region || "";
    $("ga-country-code").value = item.country_code || "";
    $("ga-venue").value = item.venue || "";
    const formation = String(item.formation_type || "").trim().toLowerCase();
    const formationSelect = $("ga-formation-type");
    if (formation && !Array.from(formationSelect.options).some((option) => option.value === formation)) {
      formationSelect.append(new Option(item.formation_type, formation));
    }
    formationSelect.value = formation;
    $("ga-member-count").value = item.member_count !== null && item.member_count !== undefined ? item.member_count : "";
    $("ga-public-email").value = item.public_email || item.email || "";
    $("ga-website").value = item.website || "";
    if ($("ga-logo-url")) $("ga-logo-url").value = item.logo_url || "";
    if ($("ga-image-url")) $("ga-image-url").value = item.image_url || "";
    if ($("ga-description")) $("ga-description").value = item.description || "";
    if ($("ga-technical-description")) $("ga-technical-description").value = item.technical_description || "";
    if ($("ga-editorial-mode")) $("ga-editorial-mode").value = item.editorial_mode || "";
    $("ga-social").value = item.social_links || "";
    $("ga-dissolution-enabled").checked = Boolean(item.dissolution_date);
    $("ga-dissolution-date").disabled = !item.dissolution_date;
    $("ga-logo-mark").textContent = (item.name || "G").trim().slice(0, 1).toUpperCase();
    $("ga-language-input").value = "";
    $("ga-members-message").textContent = "";
    syncGroupActiveState();
    renderGroupQuickFacts();
    renderGroupLanguages();
    renderGroupRows("repertoire");
    renderGroupRows("venues");
    try {
      showMessage("ga-message", "", "");
      const [catalog, members, joinRequests, socialLinks] = await Promise.all([
        request(`/api/v1/groups/${encodeURIComponent(item.id)}/catalog`).catch(() => ({
          admin: [], musical: [], section: [],
        })),
        request(`/api/v1/groups/${encodeURIComponent(item.id)}/members`),
        request(`/api/v1/groups/${encodeURIComponent(item.id)}/join-requests`).catch(() => []),
        request(`/api/v1/groups/${encodeURIComponent(item.id)}/social-links`).catch(() => []),
      ]);
      groupAdminState.catalog = catalog || { admin: [], musical: [], section: [] };
      groupAdminState.members = Array.isArray(members) ? members : [];
      groupAdminState.joinRequests = Array.isArray(joinRequests) ? joinRequests : [];
      if (!$("ga-social").value && Array.isArray(socialLinks) && socialLinks.length) {
        $("ga-social").value = socialLinks.map((link) => link.url || link.label).filter(Boolean).join(", ");
      }
      renderGroupSections();
      renderGroupRoles();
      void loadRoleTemplates(groupAdminState.group?.type_code);
      renderJoinRequests();
      renderGroupMembers();
      loadSectionTemplates(item.type_code || "");
    } catch (error) {
      showMessage("ga-message", error.message, "error");
    }
  }

  async function loadSectionTemplates(typeCode) {
    const datalist = $("ga-section-templates");
    if (!datalist) return;
    const defaults = [
      // Voces
      "Soprano", "Soprano 1", "Soprano 2", "Mezzosoprano",
      "Contralto", "Contralto 1", "Contralto 2", "Contratenor",
      "Tenor", "Tenor 1", "Tenor 2", "Barítono", "Bajo", "Bajo 1", "Bajo 2",
      // Cuerda, viento, teclado y percusión
      "Piano", "Órgano", "Clave", "Guitarra", "Arpa", "Laúd", "Bandurria", "Mandolina",
      "Violín", "Violín 1", "Violín 2", "Viola", "Violonchelo", "Contrabajo",
      "Flauta", "Flauta dulce", "Oboe", "Clarinete", "Fagot", "Saxofón",
      "Trompa", "Trompeta", "Trombón", "Tuba", "Timbales", "Percusión", "Acordeón",
    ];
    let templates = [];
    try {
      const qs = typeCode ? `?type_code=${encodeURIComponent(typeCode)}` : "";
      const res = await request(`/api/v1/catalog/section-templates${qs}`, {}, false);
      if (Array.isArray(res)) templates = res;
    } catch (_) {}
    datalist.replaceChildren();
    const names = new Set();
    templates.forEach((t) => {
      const n = String(t.name || "").trim();
      if (n && !/^direcci[oó]n$/i.test(n) && !/^director/i.test(n)) names.add(n);
    });
    defaults.forEach((d) => names.add(d));
    Array.from(names).forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      datalist.append(opt);
    });
  }

  function renderGroupSections() {
    const container = $("ga-sections-list");
    if (!container) return;
    container.replaceChildren();
    const sections = groupAdminState.catalog?.section || [];
    const summary = $("ga-sections-summary");
    if (summary) {
      summary.textContent = `Voces, secciones e instrumentos (${sections.length})`;
    }
    if (!sections.length) {
      const empty = document.createElement("p");
      empty.className = "muted small";
      empty.textContent = "Todavía no hay secciones definidas. Añade las voces o familias de tu agrupación.";
      container.append(empty);
      return;
    }
    sections.forEach((sec) => {
      const chip = document.createElement("span");
      chip.className = "badge badge-muted";
      chip.append(sec.name + " ");
      const del = document.createElement("button");
      del.type = "button";
      del.className = "button button-quiet button-small";
      del.textContent = "×";
      del.title = "Quitar sección";
      del.addEventListener("click", async () => {
        try {
          await request(
            `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/sections/${encodeURIComponent(sec.id)}`,
            { method: "DELETE" },
          );
          showMessage("ga-message", `Sección «${sec.name}» eliminada.`, "success");
          await openGroupAdmin(groupAdminState.group);
        } catch (error) {
          showMessage("ga-message", error.message, "error");
        }
      });
      chip.append(del);
      container.append(chip);
    });
  }

  async function addGroupSection() {
    const input = $("ga-section-input");
    if (!input || !groupAdminState.group) return;
    const name = input.value.trim();
    if (!name) return;
    try {
      await request(
        `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/sections`,
        { method: "POST", body: JSON.stringify({ name }) },
      );
      input.value = "";
      showMessage("ga-message", `Sección «${name}» añadida.`, "success");
      await openGroupAdmin(groupAdminState.group);
    } catch (error) {
      showMessage("ga-message", error.message, "error");
    }
  }

  async function loadRoleTemplates(typeCode) {
    const adminSel = $("ga-admin-role-select");
    const musicalSel = $("ga-musical-role-select");
    if (!adminSel || !musicalSel) return;
    const fallbackItems = [
      { scope: "admin", code: "director", name: "Dirección" },
      { scope: "admin", code: "subdirector", name: "Subdirección" },
      { scope: "admin", code: "president", name: "Presidencia" },
      { scope: "admin", code: "vicepresident", name: "Vicepresidencia" },
      { scope: "admin", code: "secretary", name: "Secretaría" },
      { scope: "admin", code: "treasurer", name: "Tesorería" },
      { scope: "admin", code: "librarian", name: "Archivo / Partituras" },
      { scope: "admin", code: "coordinator", name: "Coordinación" },
      { scope: "admin", code: "vocal", name: "Vocalía de junta" },
      { scope: "musical", code: "singer", name: "Cantante / Coralista" },
      { scope: "musical", code: "section_leader", name: "Jefe de cuerda" },
      { scope: "musical", code: "soloist", name: "Solista" },
      { scope: "musical", code: "accompanist", name: "Pianista acompañante" },
      { scope: "musical", code: "instrumentalist", name: "Instrumentista" },
      { scope: "musical", code: "vocal_coach", name: "Preparación vocal" },
      { scope: "musical", code: "concertmaster", name: "Concertino" },
    ];
    let items = [];
    try {
      const q = typeCode ? `?type_code=${encodeURIComponent(typeCode)}` : "";
      const res = await request(`/api/v1/catalog/role-templates${q}`, {}, false);
      if (Array.isArray(res) && res.length) items = res;
    } catch (_) {}
    if (!items.length) items = fallbackItems;
    const populate = (sel, scope, placeholder) => {
      sel.replaceChildren();
      sel.append(new Option(placeholder, ""));
      items.filter((t) => t.scope === scope).forEach((t) => {
        const opt = new Option(t.name, t.code);
        opt.dataset.defaultName = t.name;
        sel.append(opt);
      });
      sel.append(new Option("Otro (escribir nombre)…", "__custom__"));
    };
    populate(adminSel, "admin", "Elegir cargo estándar…");
    populate(musicalSel, "musical", "Elegir rol musical estándar…");
  }

  function renderGroupRoles() {
    const adminList = $("ga-admin-roles-list");
    const musicalList = $("ga-musical-roles-list");
    if (!adminList || !musicalList) return;
    const adminRoles = groupAdminState.catalog?.admin || [];
    const musicalRoles = groupAdminState.catalog?.musical || [];
    const summary = $("ga-roles-summary");
    if (summary) {
      summary.textContent = `Cargos y roles musicales (${adminRoles.length + musicalRoles.length})`;
    }

    const renderList = (container, items, emptyText) => {
      container.replaceChildren();
      if (!items.length) {
        const empty = document.createElement("p");
        empty.className = "muted small";
        empty.textContent = emptyText;
        container.append(empty);
        return;
      }
      items.forEach((role) => {
        const chip = document.createElement("span");
        chip.className = "badge badge-muted";
        chip.title = `Código interno: ${role.code}`;
        chip.append(role.name + " ");
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "button button-quiet button-small";
        edit.textContent = "✎";
        edit.title = `Renombrar «${role.name}» para tu entidad`;
        edit.addEventListener("click", async () => {
          const next = prompt(`Nombre visible para «${role.name}» (código interno: ${role.code}):`, role.name);
          if (next === null || !next.trim() || next.trim() === role.name) return;
          try {
            await request(
              `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/roles/${encodeURIComponent(role.id)}`,
              { method: "PATCH", body: JSON.stringify({ name: next.trim() }) },
            );
            showMessage("ga-message", `Renombrado a «${next.trim()}».`, "success");
            await openGroupAdmin(groupAdminState.group);
          } catch (error) {
            showMessage("ga-message", error.message, "error");
          }
        });
        const del = document.createElement("button");
        del.type = "button";
        del.className = "button button-quiet button-small";
        del.textContent = "×";
        del.title = `Quitar «${role.name}»`;
        del.addEventListener("click", async () => {
          try {
            await request(
              `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/roles/${encodeURIComponent(role.id)}`,
              { method: "DELETE" },
            );
            showMessage("ga-message", `«${role.name}» eliminado.`, "success");
            await openGroupAdmin(groupAdminState.group);
          } catch (error) {
            showMessage("ga-message", error.message, "error");
          }
        });
        chip.append(edit, del);
        container.append(chip);
      });
    };

    renderList(adminList, adminRoles, "Sin cargos definidos.");
    renderList(musicalList, musicalRoles, "Sin roles musicales definidos.");
  }

  async function addGroupRole(scope, inputId) {
    const input = $(inputId);
    const sel = $(scope === "admin" ? "ga-admin-role-select" : "ga-musical-role-select");
    if (!input || !groupAdminState.group) return;
    const selCode = sel ? sel.value : "";
    const selDefaultName = sel && sel.selectedOptions[0]?.dataset?.defaultName ? sel.selectedOptions[0].dataset.defaultName : "";
    const customName = input.value.trim();
    const name = customName || selDefaultName;
    if (!name) {
      showMessage("ga-message", "Elige una plantilla del desplegable o escribe un nombre.", "error");
      return;
    }
    const code = (selCode && selCode !== "__custom__")
      ? selCode
      : (normalizePart(name).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 48) || "custom");
    try {
      await request(
        `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/roles`,
        {
          method: "POST",
          body: JSON.stringify({ scope, code, name, active: true }),
        },
      );
      input.value = "";
      if (sel) sel.value = "";
      showMessage("ga-message", `«${name}» añadido.`, "success");
      await openGroupAdmin(groupAdminState.group);
    } catch (error) {
      showMessage("ga-message", error.message, "error");
    }
  }

  function renderJoinRequests() {
    const container = $("ga-join-requests");
    if (!container) return;
    container.replaceChildren();
    const requests = groupAdminState.joinRequests || [];
    if (!requests.length) {
      const empty = document.createElement("p");
      empty.className = "muted small";
      empty.textContent = "Sin solicitudes de acceso pendientes.";
      container.append(empty);
      return;
    }
    const title = document.createElement("p");
    title.className = "muted small";
    title.textContent = `Solicitudes de acceso pendientes (${requests.length})`;
    container.append(title);
    requests.forEach((item) => {
      const row = document.createElement("div");
      row.className = "ga-join-request";
      const detail = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = item.name || item.user_sub;
      const meta = document.createElement("small");
      const bits = [];
      if (item.section_name) bits.push(item.section_name);
      if (item.voice_label) bits.push(item.voice_label);
      if (item.requested_at) bits.push(`Solicitado ${formatDateOnly(item.requested_at)}`);
      meta.textContent = bits.join(" · ") || "Sin sección ni voz indicadas";
      detail.append(name, meta);
      const actions = document.createElement("div");
      actions.className = "ga-join-request-actions";
      const approve = document.createElement("button");
      approve.type = "button";
      approve.className = "button button-primary button-small";
      approve.textContent = "Aprobar";
      const reject = document.createElement("button");
      reject.type = "button";
      reject.className = "button button-quiet button-small";
      reject.textContent = "Rechazar";
      const resolve = async (action) => {
        setBusy(action === "approve" ? approve : reject, true, "…");
        try {
          await request(
            `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/join-requests/${encodeURIComponent(item.user_sub)}/${action}`,
            { method: "POST" },
          );
          showMessage("ga-message", action === "approve" ? "Solicitud aprobada." : "Solicitud rechazada.", "success");
          await openGroupAdmin(groupAdminState.group);
        } catch (error) {
          showMessage("ga-message", error.message, "error");
        } finally {
          setBusy(action === "approve" ? approve : reject, false);
        }
      };
      approve.addEventListener("click", () => void resolve("approve"));
      reject.addEventListener("click", () => void resolve("reject"));
      actions.append(approve, reject);
      row.append(detail, actions);
      container.append(row);
    });
  }

  function renderGroupMembers() {
    const container = $("ga-members");
    container.replaceChildren();
    const catalog = groupAdminState.catalog || { admin: [], musical: [], section: [] };
    const hasSections = Array.isArray(catalog.section) && catalog.section.length > 0;

    // Cabecera de columnas clara para evitar confusión entre Permiso, Cargo, Rol musical y Sección
    const header = document.createElement("div");
    header.className = `ga-member ga-member-head${hasSections ? "" : " ga-member-nosec"}`;
    const cols = ["Miembro"];
    if (hasSections) cols.push("Sección / Voz");
    cols.push("Rol musical", "Cargo", "Permiso", "Acciones");
    cols.forEach((label) => {
      const span = document.createElement("span");
      span.textContent = label;
      header.append(span);
    });
    container.append(header);

    groupAdminState.members.forEach((member) => {
      const card = document.createElement("div");
      card.className = "ga-member-card";

      const row = document.createElement("div");
      row.className = `ga-member${hasSections ? "" : " ga-member-nosec"}`;

      // Columna 1: Nombre + puestos/voces/instrumentos adicionales como chips compactos
      const nameCol = document.createElement("div");
      nameCol.className = "ga-member-namecol";
      const name = document.createElement("strong");
      name.textContent = member.name || member.user_sub;
      nameCol.append(name);

      const existingParts = Array.isArray(member.parts) ? member.parts : [];
      const extraParts = existingParts.filter(
        (p) => !p.is_primary && ((p.voice_label || p.voice_code || p.section_name) || "").trim(),
      );
      if (extraParts.length) {
        const chips = document.createElement("div");
        chips.className = "ga-member-chips";
        extraParts.forEach((part) => {
          const pill = document.createElement("span");
          pill.className = "badge badge-muted ga-part-chip";
          const label = part.voice_label || part.section_name || part.voice_code || "Puesto";
          pill.append(`+${label} `);
          const delPart = document.createElement("button");
          delPart.type = "button";
          delPart.className = "ga-chip-del";
          delPart.textContent = "×";
          delPart.title = `Quitar puesto «${label}»`;
          delPart.addEventListener("click", async () => {
            try {
              await request(
                `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/members/${encodeURIComponent(member.user_sub)}/parts/${encodeURIComponent(part.id)}`,
                { method: "DELETE" },
              );
              showMessage("ga-message", "Puesto eliminado.", "success");
              await openGroupAdmin(groupAdminState.group);
              void loadAgenda();
            } catch (error) {
              showMessage("ga-message", error.message, "error");
            }
          });
          pill.append(delPart);
          chips.append(pill);
        });
        nameCol.append(chips);
      }

      // Sección / Voz principal (solo si la entidad trabaja con secciones)
      let section = null;
      if (hasSections) {
        section = document.createElement("select");
        section.setAttribute("aria-label", "Sección principal");
        section.append(_options(catalog.section, member.section_id, "Sin sección"));
      }

      // Rol musical
      const musical = document.createElement("select");
      musical.setAttribute("aria-label", "Rol musical");
      musical.append(_options(catalog.musical, member.musical_role_id, "Sin rol"));

      // Cargo administrativo
      const admin = document.createElement("select");
      admin.setAttribute("aria-label", "Cargo en la entidad");
      admin.append(_options(catalog.admin, member.admin_role_id, "Sin cargo"));

      // Permiso técnico en Chorus
      const role = document.createElement("select");
      role.setAttribute("aria-label", "Permiso en Chorus");
      role.append(new Option("Miembro", "member", false, member.role === "member"));
      role.append(new Option("Gestor", "manager", false, member.role === "manager"));

      // Acciones compactas
      const actions = document.createElement("div");
      actions.className = "ga-member-actions";

      const save = document.createElement("button");
      save.type = "button";
      save.className = "button button-primary button-small";
      save.textContent = "Guardar";
      save.addEventListener("click", async () => {
        const selectedSec = section
          ? catalog.section.find((s) => String(s.id) === String(section.value))
          : null;
        const resolvedVoiceLabel = selectedSec ? selectedSec.name : (member.voice_label || "");
        try {
          await request(
            `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/members/${encodeURIComponent(member.user_sub)}`,
            {
              method: "PATCH",
              body: JSON.stringify({
                role: role.value,
                voice_label: resolvedVoiceLabel,
                admin_role_id: admin.value || null,
                musical_role_id: musical.value || null,
                section_id: section ? (section.value || null) : null,
              }),
            },
          );
          showMessage("ga-message", "Miembro actualizado.", "success");
          await openGroupAdmin(groupAdminState.group);
        } catch (error) {
          showMessage("ga-message", error.message, "error");
        }
      });

      const toggleExtra = document.createElement("button");
      toggleExtra.type = "button";
      toggleExtra.className = "button button-outline button-small";
      toggleExtra.textContent = "+ Voz/inst.";
      toggleExtra.title = "Añadir otra voz o instrumento a este miembro (p. ej. Tenor, Trompeta…)";

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button button-quiet button-small";
      remove.textContent = "Quitar";
      remove.addEventListener("click", async () => {
        if (!confirm(`¿Dar de baja a ${member.name || member.user_sub}?`)) return;
        try {
          await request(
            `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/members/${encodeURIComponent(member.user_sub)}`,
            { method: "DELETE" },
          );
          await openGroupAdmin(groupAdminState.group);
        } catch (error) {
          showMessage("ga-message", error.message, "error");
        }
      });

      actions.append(save, toggleExtra, remove);
      if (section) {
        row.append(nameCol, section, musical, admin, role, actions);
      } else {
        row.append(nameCol, musical, admin, role, actions);
      }
      card.append(row);

      // Panel desplegable bajo demanda para añadir una 2ª voz o instrumento
      const addPartRow = document.createElement("div");
      addPartRow.className = "ga-member-part-add";
      addPartRow.hidden = true;
      let extraSection = null;
      if (hasSections) {
        extraSection = document.createElement("select");
        extraSection.append(_options(catalog.section, "", "Elegir sección…"));
        addPartRow.append(extraSection);
      }
      const extraVoice = document.createElement("input");
      extraVoice.type = "text";
      extraVoice.maxLength = 128;
      extraVoice.placeholder = "O escribir instrumento / voz (p. ej. Trompeta, Barítono…)";
      const addPartBtn = document.createElement("button");
      addPartBtn.type = "button";
      addPartBtn.className = "button button-primary button-small";
      addPartBtn.textContent = "Añadir";
      const cancelPartBtn = document.createElement("button");
      cancelPartBtn.type = "button";
      cancelPartBtn.className = "button button-quiet button-small";
      cancelPartBtn.textContent = "Cancelar";
      cancelPartBtn.addEventListener("click", () => {
        addPartRow.hidden = true;
      });
      toggleExtra.addEventListener("click", () => {
        addPartRow.hidden = !addPartRow.hidden;
        if (!addPartRow.hidden) extraVoice.focus();
      });
      addPartBtn.addEventListener("click", async () => {
        const s = extraSection ? (extraSection.value || null) : null;
        const secObj = s ? catalog.section.find((item) => String(item.id) === String(s)) : null;
        const v = extraVoice.value.trim() || (secObj ? secObj.name : "");
        if (!v && !s) {
          showMessage("ga-message", "Elige una sección o escribe una voz/instrumento.", "error");
          return;
        }
        try {
          await request(
            `/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}/members/${encodeURIComponent(member.user_sub)}/parts`,
            {
              method: "POST",
              body: JSON.stringify({
                voice_label: v || null,
                voice_code: v ? normalizePart(v).replace(/\s+/g, "_") : null,
                section_id: s,
              }),
            },
          );
          showMessage("ga-message", "Voz/instrumento añadido al miembro.", "success");
          await openGroupAdmin(groupAdminState.group);
          void loadAgenda();
        } catch (error) {
          showMessage("ga-message", error.message, "error");
        }
      });
      addPartRow.append(extraVoice, addPartBtn, cancelPartBtn);
      card.append(addPartRow);
      container.append(card);
    });
  }

async function saveGroupData(event) {
    event.preventDefault();
    if (!groupAdminState.group) return;
    const save = $("ga-save");
    try {
      // Los idiomas pendientes de añadir se incorporan antes de guardar.
      if ($("ga-language-input").value.trim()) addGroupLanguage();

      const languageArray = groupAdminState.languages.length
        ? groupAdminState.languages.slice()
        : null;
      const repertoire = groupAdminState.repertoire
        .filter((row) => String(row.value || "").trim())
        .map((row, index) => ({ value: row.value.trim(), position: row.position || index + 1 }));
      const venues = groupAdminState.venues
        .filter((row) => String(row.value || "").trim())
        .map((row, index) => ({ value: row.value.trim(), position: row.position || index + 1 }));

      setBusy(save, true, "Guardando…");
      const updated = await request(`/api/v1/groups/${encodeURIComponent(groupAdminState.group.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: $("ga-name").value.trim(),
          timezone: $("ga-timezone").value.trim(),
          foundation_date: $("ga-foundation-date").value || null,
          dissolution_date: $("ga-dissolution-date").value || null,
          locality: $("ga-locality").value.trim() || null,
          region: $("ga-region").value.trim() || null,
          country_code: $("ga-country-code").value.trim().toUpperCase() || null,
          venue: $("ga-venue").value.trim() || null,
          formation_type: $("ga-formation-type").value || null,
          member_count: $("ga-member-count").value ? parseInt($("ga-member-count").value, 10) : null,
          public_email: $("ga-public-email").value.trim() || null,
          website: $("ga-website").value.trim() || null,
          logo_url: $("ga-logo-url") ? ($("ga-logo-url").value.trim() || null) : null,
          image_url: $("ga-image-url") ? ($("ga-image-url").value.trim() || null) : null,
          description: $("ga-description") ? ($("ga-description").value.trim() || null) : null,
          technical_description: $("ga-technical-description") ? ($("ga-technical-description").value.trim() || null) : null,
          editorial_mode: $("ga-editorial-mode") ? ($("ga-editorial-mode").value || null) : null,
          language: languageArray,
          repertoire: repertoire.length ? repertoire : null,
          venues: venues.length ? venues : null,
        }),
      });

      // El formulario no pierde nada de lo escrito: se repinta con la respuesta.
      if (updated && updated.id) {
        groupAdminState.group = { ...groupAdminState.group, ...updated };
        $("ga-title").textContent = updated.name || groupAdminState.group.name;
        $("ga-logo-mark").textContent = (updated.name || "G").trim().slice(0, 1).toUpperCase();
        const current = (agendaState.groups || []).find((group) => group.id === updated.id);
        if (current) Object.assign(current, updated);
        renderGroupCard();
        updateActiveGroupUi();
      }
      showMessage("ga-message", "Datos de la agrupación guardados.", "success");
    } catch (error) {
      showMessage("ga-message", error.message, "error");
    } finally {
      setBusy(save, false);
    }
  }
  async function loadMaterialGroups() {
    const select = $("material-group");
    const view = $("material-view-group");
    if (select) select.replaceChildren(new Option("Biblioteca personal", ""));
    if (view) view.replaceChildren(new Option("Mi biblioteca", ""));
    (agendaState.groups || []).forEach((group) => {
      if (select && group.can_manage) select.append(new Option(group.name, group.id));
      if (view) view.append(new Option(group.name, group.id));
    });
    if (select) {
      select.closest("label")?.classList.add("hidden");
      if (select.options.length > 1 && !select.value) select.value = select.options[1].value;
      void loadMaterialSections();
    }
  }

  async function loadMaterialSections() {
    const groupId = $("material-group").value;
    const select = $("material-section");
    const partInput = $("material-part");
    const partList = $("material-part-options");
    select.replaceChildren(new Option("Todas", ""));
    if (partList) partList.replaceChildren();
    if (!groupId) {
      if (partInput) partInput.disabled = false;
      return;
    }
    try {
      const catalog = await request(`/api/v1/groups/${encodeURIComponent(groupId)}/catalog`);
      const sections = Array.isArray(catalog.section) ? catalog.section : [];
      sections.forEach((item) => {
        select.append(new Option(item.name, item.id || ""));
        if (partList && item.name) {
          const opt = document.createElement("option");
          opt.value = item.name;
          partList.append(opt);
        }
      });
      if (partList) {
        ["Todas", "Dirección"].forEach((fallback) => {
          const opt = document.createElement("option");
          opt.value = fallback;
          partList.append(opt);
        });
      }
      if (partInput) partInput.disabled = false;
    } catch (_) {
      /* sin secciones */
    }
  }

  async function loadMaterialTree() {
    const container = $("material-tree");
    if (!container) return;
    try {
      const works = await request("/api/v1/material/tree");
      container.replaceChildren();
      if (!works.length) {
        const p = document.createElement("p");
        p.className = "muted";
        p.textContent = "Aún no hay material propio importado.";
        container.append(p);
        return;
      }
      works.forEach((work) => {
        const workBox = document.createElement("section");
        workBox.className = "material-work";
        const heading = document.createElement("h4");
        heading.textContent = work.title;
        workBox.append(heading);
        (work.resources || []).forEach((resource) => {
          const version = document.createElement("p");
          version.className = "material-version";
          version.textContent = `${resource.version_label || "Original"} · ${resource.material_status}`;
          workBox.append(version);
          (resource.files || []).forEach((file) => {
            const row = document.createElement("div");
            row.className = "material-file";
            const label = document.createElement("span");
            label.textContent = `${file.folder_path ? file.folder_path + "/" : ""}${file.display_name || file.name}`;
            const status = document.createElement("span");
            status.className = "badge badge-muted";
            status.textContent = file.status;
            row.append(label, status);
            workBox.append(row);
          });
          const review = document.createElement("button");
          review.type = "button";
          review.className = "button button-outline button-small";
          review.textContent = resource.material_status === "draft" ? "Marcar revisado" : "Revisado";
          review.disabled = resource.material_status !== "draft";
          review.addEventListener("click", async () => {
            try {
              await request(`/api/v1/material/resources/${encodeURIComponent(resource.id)}`, {
                method: "PATCH",
                body: JSON.stringify({ material_status: "reviewed" }),
              });
              await loadMaterialTree();
            } catch (error) {
              showMessage("material-message", error.message, "error");
            }
          });
          workBox.append(review);
          const publish = document.createElement("button");
          publish.type = "button";
          publish.className = "button button-quiet button-small";
          publish.textContent = resource.material_status === "published" ? "Publicado" : "Publicar";
          publish.disabled = resource.material_status === "published";
          publish.addEventListener("click", async () => {
            try {
              await request(`/api/v1/material/resources/${encodeURIComponent(resource.id)}/publish`, { method: "POST" });
              await loadMaterialTree();
            } catch (error) {
              showMessage("material-message", error.message, "error");
            }
          });
          workBox.append(publish);
        });
        container.append(workBox);
      });
    } catch (error) {
      showMessage("material-message", error.message, "error");
    }
  }

  let pendingMaterial = null;

  function renderMaterialPreview(data) {
    const container = $("material-preview");
    container.replaceChildren();
    const table = document.createElement("table");
    table.className = "material-preview-table";
    const head = document.createElement("tr");
    ["Original", "Nombre propuesto", "Carpeta", "SHA-256"].forEach((text) => {
      const th = document.createElement("th");
      th.textContent = text;
      head.append(th);
    });
    table.append(head);
    (data.files || []).forEach((file) => {
      const row = document.createElement("tr");
      [file.original, file.display_name, file.folder || "—", String(file.sha).slice(0, 12)]
        .forEach((value) => {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.append(cell);
        });
      table.append(row);
    });
    container.append(table);
    if (data.duplicates?.length) {
      const duplicate = document.createElement("p");
      duplicate.className = "muted";
      duplicate.textContent = `Duplicados omitidos: ${data.duplicates.join(", ")}`;
      container.append(duplicate);
    }
    const confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "button button-primary button-small";
    confirm.textContent = "Confirmar importación";
    confirm.addEventListener("click", () => void confirmMaterial());
    container.append(confirm);
  }

  async function importMaterial(event) {
    event.preventDefault();
    const files = [
      ...Array.from($("material-files").files || []),
      ...Array.from($("material-folder").files || []),
    ];
    if (!files.length) return;
    const metadata = {
      work_title: $("material-work").value.trim(),
      group_id: $("material-group").value || null,
      group_section_id: $("material-section").value || null,
      version_label: $("material-version").value.trim() || "Original",
      part_label: $("material-part").value.trim() || null,
      preview: true,
    };
    const form = new FormData();
    form.append("metadata", JSON.stringify(metadata));
    files.forEach((file) => form.append("files", file, file.webkitRelativePath || file.name));
    try {
      const data = await request("/api/v1/material/import", { method: "POST", body: form });
      pendingMaterial = { files, metadata };
      renderMaterialPreview(data);
      showMessage("material-message", "Revisa la propuesta y confirma.", "success");
    } catch (error) {
      showMessage("material-message", error.message, "error");
    }
  }

  async function confirmMaterial() {
    if (!pendingMaterial) return;
    const { files, metadata } = pendingMaterial;
    const form = new FormData();
    form.append("metadata", JSON.stringify({ ...metadata, preview: false }));
    files.forEach((file) => form.append("files", file, file.webkitRelativePath || file.name));
    try {
      const data = await request("/api/v1/material/import", { method: "POST", body: form });
      showMessage("material-message", data.duplicates?.length ? "Importado; algunos duplicados se omitieron." : "Material importado.", "success");
      pendingMaterial = null;
      $("material-preview").replaceChildren();
      $("material-form").classList.add("hidden");
      $("material-form").reset();
      $("material-version").value = "Original";
      await loadMaterialTree();
    } catch (error) {
      showMessage("material-message", error.message, "error");
    }
  }
  let agendaSelected = new Date();

  function eventDate(event) {
    const value = event.starts_at || event.created_at;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function agendaKindIcon(kind) {
    return { rehearsal: "♪", concert: "★", note: "✎" }[kind] || "♪";
  }

  let agendaCursor = new Date();
  let agendaFilter = "";

  function eventMatchesFilter(event) {
    if (agendaFilter === "all" || !agendaFilter) return true;
    if (agendaFilter === "personal") return event.scope === "personal" || !event.group_id;
    // Las citas «Particular» no pertenecen a ningún grupo: deben seguir visibles
    // aunque el filtro activo sea el de un grupo.
    return (
      event.scope === "personal"
      || !event.group_id
      || String(event.group_id || "") === agendaFilter
    );
  }

  function renderAgendaFilters() {
    const container = $("agenda-filters");
    if (!container) return;
    container.replaceChildren();
    const options = [["all", "Todos"], ["personal", "Personal"]];
    (agendaState.groups || []).forEach((group) => options.push([group.id, group.name]));
    options.forEach(([value, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "agenda-filter" + (agendaFilter === value ? " active" : "");
      button.textContent = label;
      button.addEventListener("click", () => {
        agendaFilter = value;
        renderAgendaCalendar();
      });
      container.append(button);
    });
  }

  function startOfWeek(date) {
    const value = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const offset = (value.getDay() + 6) % 7;
    value.setDate(value.getDate() - offset);
    return value;
  }
  function addDays(date, days) {
    const value = new Date(date);
    value.setDate(value.getDate() + days);
    return value;
  }
  function agendaWeekLabel(start) {
    const end = addDays(start, 6);
    const fmt = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short" });
    return `Semana del ${fmt.format(start)} al ${fmt.format(end)}`;
  }

  function agendaMonthLabel(date) {
    return new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(date);
  }

  function agendaMonthStart(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function renderAgendaCalendar() {
    const calendar = $("agenda-calendar");
    if (!calendar) return;
    const monthStart = agendaMonthStart(agendaCursor);
    const gridStart = startOfWeek(monthStart);
    $("agenda-month").textContent = agendaMonthLabel(monthStart);
    calendar.replaceChildren();
    ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].forEach((day) => {
      const cell = document.createElement("div");
      cell.className = "dow";
      cell.textContent = day;
      calendar.append(cell);
    });
    const events = (agendaState.events || []).filter(eventMatchesFilter);
    const todayKey = new Date().toDateString();
    for (let index = 0; index < 42; index += 1) {
      const date = addDays(gridStart, index);
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "day";
      if (date.getMonth() !== monthStart.getMonth()) cell.classList.add("outside-month");
      if (date.toDateString() === agendaSelected.toDateString()) cell.classList.add("selected");
      if (date.toDateString() === todayKey) cell.classList.add("today");
      const number = document.createElement("span");
      number.className = "day-number";
      number.textContent = String(date.getDate());
      cell.append(number);
      const count = events.filter((event) => {
        const eventAt = eventDate(event);
        return eventAt && eventAt.toDateString() === date.toDateString();
      }).length;
      if (count) {
        const dot = document.createElement("span");
        dot.className = "dot";
        dot.title = `${count} ${count === 1 ? "evento" : "eventos"}`;
        cell.append(dot);
      }
      cell.addEventListener("click", () => {
        // No re-renderizar de inmediato: destruiría la celda antes del dblclick.
        clearTimeout(agendaDayClickTimer);
        agendaDayClickTimer = setTimeout(() => {
          agendaSelected = date;
          agendaCursor = agendaMonthStart(date);
          renderAgendaCalendar();
        }, 220);
      });
      cell.addEventListener("dblclick", () => {
        clearTimeout(agendaDayClickTimer);
        agendaSelected = date;
        agendaCursor = agendaMonthStart(date);
        renderAgendaCalendar();
        void openEventForm();
      });
      calendar.append(cell);
    }
    renderAgendaDay();
  }

  function agendaTime(event) {
    const at = eventDate(event);
    return at ? at.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : "";
  }

  function renderAgendaDay() {
    const container = $("agenda-day-events");
    if (!container) return;
    container.replaceChildren();
    const start = agendaMonthStart(agendaCursor);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    $("agenda-day-title").textContent = `Eventos de ${agendaMonthLabel(start)}`;
    const rows = (agendaState.events || [])
      .filter(eventMatchesFilter)
      .filter((event) => {
        const at = eventDate(event);
        return at && at >= start && at < end;
      })
      .sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
    if (!rows.length) {
      const empty = document.createElement("div");
      empty.className = "agenda-day-empty";
      const icon = document.createElement("span");
      icon.className = "agenda-empty-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "▦";
      const text = document.createElement("p");
      text.textContent = "No hay eventos este mes.";
      empty.append(icon, text);
      container.append(empty);
      return;
    }
    rows.forEach((event) => container.append(renderAgendaLine(event)));
  }

  function openAgendaModal() {
    agendaSelected = new Date();
    agendaCursor = agendaMonthStart(agendaSelected);
    if (!agendaFilter) agendaFilter = activeGroupId || "all";
    $("agenda-modal").classList.remove("hidden");
    renderAgendaFilters();
    renderAgendaCalendar();
  }

  function agendaMessageTarget() {
    const modal = $("agenda-modal");
    return modal && !modal.classList.contains("hidden") ? "agenda-message" : "dash-event-message";
  }

  async function setRsvp(eventId, status, control) {
    const target = agendaMessageTarget();
    const isCheckbox = control && control.type === "checkbox";
    if (isCheckbox) control.disabled = true;
    else setBusy(control, true, "Guardando…");
    try {
      await request(`/api/v1/events/${encodeURIComponent(eventId)}/rsvp`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await loadAgenda();
      showMessage(
        target,
        status === "yes" ? "Asistencia confirmada." : "Ausencia registrada.",
        "success",
      );
    } catch (error) {
      showMessage(target, error.message, "error");
    } finally {
      if (isCheckbox) control.disabled = false;
      else setBusy(control, false);
    }
  }

  function renderLibrary(data) {
    const items = data.items || [];
    const collections = data.collections || [];
    $("library-summary").textContent = items.length + " elementos · " + collections.length + " colecciones";
    if ($("dash-library-count")) $("dash-library-count").textContent = items.length;
    if ($("dash-collections-count")) $("dash-collections-count").textContent = collections.length;
    if ($("dash-library-summary")) {
      $("dash-library-summary").textContent = items.length + " elementos · " + collections.length + " colecciones";
    }
    const dashRecent = $("dash-recent");
    if (dashRecent) {
      dashRecent.replaceChildren();
      if (!items.length) {
        const empty = document.createElement("li");
        empty.className = "muted";
        empty.textContent = "Aún no has guardado obras.";
        dashRecent.append(empty);
      } else {
        items.slice(0, 3).forEach((item) => {
          const li = document.createElement("li");
          const cover = document.createElement("span");
          cover.className = "mini-cover";
          cover.setAttribute("aria-hidden", "true");
          cover.textContent = "♫";
          const info = document.createElement("div");
          const title = document.createElement("strong");
          title.textContent = item.title || "Sin título";
          const meta = document.createElement("span");
          meta.className = "muted";
          meta.textContent = item.kind === "local_work"
            ? "Obra propia"
            : [item.provider, item.external_work_id].filter(Boolean).join(" · ") || "Referencia OSAP";
          info.append(title, meta);
          li.append(cover, info);
          dashRecent.append(li);
        });
      }
    }
    const list = $("library-items");
    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("li");
      empty.className = "muted";
      empty.textContent = "Aún no has guardado obras ni referencias.";
      list.append(empty);
      return;
    }
    items.forEach((item) => {
      const li = document.createElement("li");
      li.className = "library-item";
      const info = document.createElement("div");
      info.className = "library-info";
      const title = document.createElement("strong");
      title.textContent = item.title || "Sin título";
      const meta = document.createElement("span");
      meta.className = "muted";
      meta.textContent = item.kind === "local_work"
        ? "Obra propia"
        : [item.provider, item.external_work_id, item.external_resource_id]
          .filter(Boolean).join(" · ") || "Referencia OSAP";
      info.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "library-actions";
      const canOpen = item.kind !== "osap_reference" || Boolean(item.external_resource_id);
      const open = document.createElement("button");
      open.type = "button";
      open.className = "button button-outline";
      open.textContent = "Abrir en MuseEncore";
      open.disabled = !canOpen;
      open.addEventListener("click", () => {
        void openLibraryItem(item, open);
      });
      const download = document.createElement("button");
      download.type = "button";
      download.className = "button button-quiet";
      download.textContent = "Descargar";
      download.title = "Descargar para abrir con MuseScore";
      download.disabled = !canOpen;
      download.addEventListener("click", () => {
        void downloadLibraryItem(item);
      });
      actions.append(open, download);
      if (collections.length) {
        const select = document.createElement("select");
        select.className = "library-select";
        select.title = "Colección de destino";
        collections.forEach((collection) => {
          const option = document.createElement("option");
          option.value = collection.id;
          option.textContent = collection.name;
          select.append(option);
        });
        const add = document.createElement("button");
        add.type = "button";
        add.className = "button button-quiet";
        add.textContent = "Añadir a colección";
        add.addEventListener("click", () => {
          void addToCollection(select.value, item.id, add);
        });
        actions.append(select, add);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button button-quiet";
      remove.textContent = "Quitar";
      remove.addEventListener("click", () => {
        void removeLibraryItem(item.id, remove);
      });
      actions.append(remove);

      li.append(info, actions);
      list.append(li);
    });
  }
  async function removeLibraryItem(itemId, button) {
    setBusy(button, true, "Quitando…");
    try {
      await request("/api/v1/library/" + encodeURIComponent(itemId), {method: "DELETE"});
      await refreshLibrary($("library-query").value.trim());
      showMessage("library-message", "Elemento quitado de la biblioteca.", "success");
    } catch (error) {
      showMessage("library-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }
  async function addToCollection(collectionId, itemId, button) {
    if (!collectionId) return;
    setBusy(button, true, "Añadiendo…");
    try {
      await request(
        "/api/v1/collections/" + encodeURIComponent(collectionId) + "/items",
        {method: "POST", body: JSON.stringify({library_item_id: itemId})},
      );
      showMessage("library-message", "Añadido a la colección.", "success");
    } catch (error) {
      showMessage("library-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }
  async function downloadDraftSource() {
    if (!currentDraft) return;
    try {
      await downloadBlob(
        "/api/v1/drafts/" + encodeURIComponent(currentDraft.id) + "/source-file",
        "chorus-source.mxl",
      );
      showMessage(
        "draft-message",
        "Descargado. Ábrelo con MuseScore; al terminar, exporta .mxl y súbelo aquí.",
        "success",
      );
    } catch (error) {
      showMessage("draft-message", error.message, "error");
    }
  }
  async function openLibraryItem(item, button) {
    setBusy(button, true, "Preparando…");
    try {
      const draft = await request(
        "/api/v1/library/" + encodeURIComponent(item.id) + "/draft",
        {method: "POST"},
      );
      currentDraft = draft;
      const editor = await request(
        "/api/v1/drafts/" + encodeURIComponent(draft.id) + "/editor",
      );
      const title = item.title || "";
      window.open(
        "/editor.html?v=0.8.0&src=" + encodeURIComponent(editor.editor_url)
          + "&title=" + encodeURIComponent(title),
        "_blank", "noopener",
      );
    } catch (error) {
      showMessage("library-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }
  async function downloadLibraryItem(item) {
    try {
      await downloadBlob(
        "/api/v1/library/" + encodeURIComponent(item.id) + "/download",
        (item.title || "obra") + ".mxl",
      );
      showMessage("library-message", "Descargado para abrir con MuseScore.", "success");
    } catch (error) {
      showMessage("library-message", error.message, "error");
    }
  }
  function openDraftModal(title) {
    $("modal-draft-title").textContent = title || "Tu partitura";
    $("draft-modal").classList.remove("hidden");
  }
  function closeDraftModal() {
    $("draft-modal").classList.add("hidden");
  }
  async function saveReference(work, rep, button, title) {
    const workId = String(work.work_id || work.id || "");
    if (!workId) {
      showMessage("search-message", "OSAP no devolvió un identificador de obra.", "error");
      return;
    }
    setBusy(button, true, "Guardando…");
    try {
      await request("/api/v1/library/references", {method:"POST",body:JSON.stringify({
        provider: String(rep.provider || "osap").toLowerCase(),
        work_id: workId,
        representation_id: rep.id != null ? String(rep.id) : null,
        title: title || work.title || "Obra de OSAP",
        subtitle: work.composer || null
      })});
      showMessage("search-message", "Referencia guardada en tu biblioteca.", "success");
      await refreshLibrary();
    } catch (error) {
      showMessage("search-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }
  async function startOidc() {
    showMessage("login-error", "");
    await startOidcRedirect();
  }
  async function startOidcRedirect() {
    try {
      const data = await request("/api/v1/auth/oidc/start", {}, false);
      if (!data || !data.authorize_url) throw new Error("El acceso con OSAP no está configurado.");
      window.location.assign(data.authorize_url);
    } catch (error) {
      showMessage("login-error", error.message, "error");
    }
  }
  function readOidcAutoAt() {
    try {
      const entry = document.cookie
        .split("; ")
        .find((part) => part.startsWith("chorus_oidc_auto_at="));
      if (!entry) return 0;
      return Number(decodeURIComponent(entry.slice(entry.indexOf("=") + 1))) || 0;
    } catch (_) {
      return 0;
    }
  }
  function clearOidcAutoAt() {
    try {
      document.cookie = "chorus_oidc_auto_at=; Max-Age=0; path=/";
    } catch (_) { /* almacenamiento opcional */ }
  }
  function markOidcAutoAt() {
    try {
      document.cookie =
        "chorus_oidc_auto_at=" + Date.now() + "; path=/; SameSite=Lax; Max-Age=120";
    } catch (_) { /* almacenamiento opcional */ }
  }
  function ssoAuthOrigin() {
    const host = (location.hostname || "").toLowerCase();
    if (host === "openmusicrepository.com" || host.endsWith(".openmusicrepository.com")) {
      return "https://auth.openmusicrepository.com";
    }
    return null;
  }
  async function maybeAutoOidc() {
    const params = new URLSearchParams(location.search);
    if (params.get("local") === "1") return;
    if (Date.now() - readOidcAutoAt() < 15000) return;
    const origin = ssoAuthOrigin();
    if (origin) {
      try {
        const res = await fetch(`${origin}/auth/session`, { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (!data || data.authenticated !== true) return;
      } catch (_) {
        return;
      }
    } else if (Date.now() - readOidcAutoAt() < 120000) {
      return;
    }
    markOidcAutoAt();
    void startOidcRedirect();
  }
  async function completeHandoff(token) {
    try {
      const data = await request("/api/v1/auth/handoff", {
        method: "POST",
        body: JSON.stringify({ access_token: token }),
      }, false);
      accessToken = data.access_token;
      if (data.onboarding && data.onboarding.required) {
        showMessage("login-error", "Completa primero el alta de tu cuenta OSAP.", "error");
        return;
      }
      const profile = await request("/api/v1/auth/me", {}, false);
      showWorkspace(profile.nickname || profile.name || profile.email || profile.user_id, profile);
      scheduleSessionRefresh();
    } catch (error) {
      accessToken = null;
      showMessage("login-error", error.message || "No se pudo iniciar la sesión desde OSAP.", "error");
    }
  }

  async function completeOidc(accessTokenValue) {
    accessToken = accessTokenValue;
    try {
      const profile = await request("/api/v1/auth/me", {}, false);
      if (profile.onboarding && profile.onboarding.required) {
        showMessage("login-error", "Completa primero el alta de tu cuenta OSAP.", "error");
        return;
      }
      showWorkspace(profile.nickname || profile.email || profile.user_id, profile);
      scheduleSessionRefresh();
    } catch (error) {
      accessToken = null;
      showMessage("login-error", error.message, "error");
    }
  }
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin) return;
    const data = event.data || {};
    if (data.type === "chorus-oidc" && data.access_token) {
      void completeOidc(data.access_token);
    } else if (data.type === "chorus-oidc-error") {
      showMessage("login-error", data.message || "No se pudo completar el acceso.", "error");
    } else if (data.type === "chorus:score" && currentDraft && data.draftId === currentDraft.id) {
      const blob = new Blob([data.data], {type: "application/vnd.recordare.musicxml"});
      const file = new File([blob], data.fileName || "partitura.mxl", {type: blob.type});
      void uploadMxl(file);
    }
  });
  async function login(email, password) {
    const data = await request("/api/v1/auth/login", {method:"POST",body:JSON.stringify({email,password})}, false);
    accessToken = data.access_token;
    if (data.onboarding && data.onboarding.required) {
      throw new Error("Tu cuenta necesita completar el alta de OSAP antes de utilizar Chorus.");
    }
    const profile = await request("/api/v1/auth/me", {}, false);
    showWorkspace(profile.nickname || profile.name || profile.email || email, profile);
    scheduleSessionRefresh();
  }
  function unwrap(doc) {
    return doc && doc.success === true && Object.prototype.hasOwnProperty.call(doc,"data") ? doc.data : doc;
  }
  function formatLabel(fmt) {
    const f = String(fmt || "").toLowerCase();
    if (/mxl|musicxml|xml/.test(f)) return "MusicXML";
    if (f === "pdf") return "PDF";
    if (/midi|mid/.test(f)) return "MIDI";
    if (/mscz|mscx/.test(f)) return "MuseScore";
    if (f === "sib") return "Sibelius";
    if (f === "mus") return "Finale";
    if (/mp3|wav|ogg|audio/.test(f)) return "Audio";
    return fmt || "Archivo";
  }
  function uniqueRepresentations(reps) {
    const seen = new Set();
    const out = [];
    for (const rep of reps) {
      const meta = rep.metadata || {};
      const key = rep.id || rep.url
        || [rep.provider, rep.format, meta.resource_id, meta.source_rep_id].join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(rep);
    }
    return out;
  }
  function representationTitle(rep, work) {
    const meta = rep.metadata || {};
    return meta.representation_title || rep.title || work.title || "Sin título";
  }
  function representationPeople(rep, work) {
    const meta = rep.metadata || {};
    return [...new Set(
      [work.composer, meta.composer, meta.editor, meta.arranger, meta.translator]
        .filter(Boolean)
    )];
  }
  function representationType(rep) {
    const meta = rep.metadata || {};
    return [formatLabel(rep.format), meta.instrumentation, meta.voicing]
      .filter(Boolean).join(" · ");
  }
  function renderResults(doc) {
    const data = unwrap(doc);
    const results = Array.isArray(data) ? data : (data && (data.results || data.items)) || [];
    lastResults = results;
    const list = $("results-list");
    list.replaceChildren();
    $("result-count").textContent = (data && data.total != null ? data.total : results.length) + " resultados";
    if (!results.length) {
      list.textContent = "No se han encontrado resultados para esta búsqueda.";
      return;
    }
    results.forEach((item) => {
      const work = item.work || item;
      const reps = item.representations && item.representations.length ? item.representations : (item.representation ? [item.representation] : []);
      const components = uniqueRepresentations(reps);
      const providers = [...new Set(components.map((rep) => String(rep.provider || "origen")))];
      const card = document.createElement("article");
      card.className = "result-card";

      const head = document.createElement("div");
      head.className = "result-head";
      const info = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = work.title || "Obra sin título";
      const meta = document.createElement("div");
      meta.className = "result-meta";
      meta.textContent = [work.composer, work.catalogue,
        components.length ? components.length + " componentes · " + providers.join(", ") : "sin componentes"]
        .filter(Boolean).join(" · ");
      info.append(title, meta);

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "button button-outline result-toggle";
      toggle.disabled = !components.length;
      toggle.textContent = "Ver componentes (" + components.length + ")";

      const details = document.createElement("div");
      details.className = "result-details hidden";
      const componentList = document.createElement("div");
      componentList.className = "component-list";
      components.forEach((rep) => {
        const repMeta = rep.metadata || {};
        const row = document.createElement("div");
        row.className = "component-row";
        const main = document.createElement("div");
        main.className = "component-main";
        const name = document.createElement("strong");
        name.textContent = representationTitle(rep, work);
        const peopleValues = representationPeople(rep, work);
        const metaLine = document.createElement("span");
        metaLine.className = "component-meta component-line";
        const appendPart = (node) => {
          if (metaLine.childNodes.length) metaLine.append(" · ");
          metaLine.append(node);
        };
        if (peopleValues.length) appendPart(peopleValues.join(", "));
        const typeText = representationType(rep);
        if (typeText) appendPart(typeText);
        const license = document.createElement("span");
        const licenseLabel = repMeta.license || "Licencia no indicada";
        license.append("Licencia: ");
        if (repMeta.license_url) {
          const link = document.createElement("a");
          link.href = repMeta.license_url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = licenseLabel;
          license.append(link);
        } else {
          license.append(licenseLabel);
        }
        if (repMeta.license_conflict) license.append(" ⚠");
        appendPart(license);
        appendPart(rep.provider || "origen");
        if (repMeta.source_url) {
          const pageLink = document.createElement("a");
          pageLink.href = repMeta.source_url;
          pageLink.target = "_blank";
          pageLink.rel = "noopener noreferrer";
          pageLink.textContent = "Página de la obra";
          appendPart(pageLink);
        }
        if (repMeta.resource_id) appendPart("rec " + repMeta.resource_id);
        if (repMeta.source_rep_id) appendPart("orig " + repMeta.source_rep_id);
        main.append(name, metaLine);

        const actions = document.createElement("div");
        actions.className = "component-actions";
        const supported = /mxl|musicxml|\.xml|midi|\.mid|mscz|mscx|capella|\.capx|\.gp|\.gpx/.test(
          String(rep.format || "").toLowerCase(),
        );
        const use = document.createElement("button");
        use.type = "button";
        use.className = "button button-outline";
        use.textContent = "Usar";
        use.disabled = rep.available === false || !supported;
        use.title = use.disabled
          ? "Formato no descargable o no compatible con el editor"
          : "Crear borrador desde este componente";
        use.addEventListener("click", () => startFromOsap(work, rep, use));
        const save = document.createElement("button");
        save.type = "button";
        save.className = "button button-quiet";
        save.textContent = "Guardar";
        save.title = "Guardar esta referencia en tu biblioteca";
        save.addEventListener("click", () => saveReference(work, rep, save, representationTitle(rep, work)));
        actions.append(use, save);

        row.append(main, actions);
        componentList.append(row);
      });
      if (!components.length) {
        const note = document.createElement("span");
        note.className = "result-meta";
        note.textContent = "No hay representaciones disponibles.";
        componentList.append(note);
      }
      details.append(componentList);

      toggle.addEventListener("click", () => {
        const open = details.classList.contains("hidden");
        details.classList.toggle("hidden", !open);
        card.classList.toggle("open", open);
        toggle.textContent = open
          ? "Ocultar componentes"
          : "Ver componentes (" + components.length + ")";
      });

      head.append(info, toggle);
      card.append(head, details);
      list.append(card);
    });
  }
  async function waitForCatalogSearch(initial) {
    let data = unwrap(initial);
    if (!data || typeof data !== "object" || !data.search_id) return initial;
    if (data.status === "done") return initial;
    if (data.status === "error") throw new Error(data.error || data.message || "OSAP no pudo completar la búsqueda.");
    if (data.status !== "running") return initial;

    const searchId = String(data.search_id);
    for (let attempt = 0; attempt < 120; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 1000));
      const response = await request("/api/v1/catalog/searches/" + encodeURIComponent(searchId));
      data = unwrap(response);
      if (data && data.status === "done") return response;
      if (data && data.status === "error") {
        throw new Error(data.error || data.message || "OSAP no pudo completar la búsqueda.");
      }
      if (!data || data.status !== "running") return response;
      const progress = Number.isFinite(Number(data.progress)) ? Math.max(0, Math.min(100, Number(data.progress))) : null;
      showMessage("search-message", progress === null
        ? "OSAP está realizando la búsqueda…"
        : "OSAP está realizando la búsqueda… " + progress + "%");
    }
    throw new Error("La búsqueda de OSAP sigue en curso. Vuelve a consultar en unos instantes.");
  }
  async function searchCatalog(query, button) {
    setBusy(button,true,"Buscando…");
    showMessage("search-message","Consultando el catálogo OSAP…");
    $("results-section").classList.remove("hidden");
    $("results-list").replaceChildren();
    try {
      const initial = await request("/api/v1/catalog/searches",{method:"POST",body:JSON.stringify({query,limit:20,page:1})});
      const data = await waitForCatalogSearch(initial);
      renderResults(data);
      showMessage("search-message","Búsqueda completada.","success");
    } catch (error) { showMessage("search-message",error.message,"error"); }
    finally { setBusy(button,false); }
  }
  async function createDraft(title) {
    return request("/api/v1/drafts",{method:"POST",body:JSON.stringify({title:title || null,resource_type:"score"})});
  }
  async function startFromOsap(work, rep, button) {
    setBusy(button,true,"Preparando…");
    try {
      const draft = await createDraft(work.title || null);
      currentDraft = await request("/api/v1/drafts/" + encodeURIComponent(draft.id) + "/source",{
        method:"POST",body:JSON.stringify({work_id:String(work.work_id),representation_id:String(rep.id)})
      });
      currentDraft.id = draft.id;
      showDraft(work.title || "Obra de OSAP","Original: " + (rep.provider || "OSAP") + " · " + (rep.format || "formato no indicado"));
      showMessage("draft-message","Original preparado. Ábrelo en MuseEncore; el original de OSAP no se modifica.");
      openDraftModal(work.title || "Obra de OSAP");
    } catch (error) { showMessage("search-message",error.message,"error"); }
    finally { setBusy(button,false); }
  }
  function showDraft(title, description) {
    $("draft-title").textContent = title;
    $("draft-description").textContent = description || "Partitura nueva";
    $("draft-state").textContent = "En edición";
    $("draft-section").classList.remove("hidden");
  }
  async function openEditor() {
    if (!currentDraft) return;
    try {
      const data = await request("/api/v1/drafts/" + encodeURIComponent(currentDraft.id) + "/editor");
      const title = $("draft-title").textContent || "";
      const wrapper = "/editor.html?v=0.8.0&src=" + encodeURIComponent(data.editor_url)
        + "&title=" + encodeURIComponent(title)
        + "&draft_id=" + encodeURIComponent(currentDraft.id);
      window.open(wrapper,"_blank");
    } catch (error) { showMessage("draft-message",error.message,"error"); }
  }
  async function uploadMxl(file) {
    if (!currentDraft || !file) return;
    showMessage("draft-message","Validando y guardando la partitura…");
    const form = new FormData(); form.append("file",file);
    try {
      const data = await request("/api/v1/drafts/" + encodeURIComponent(currentDraft.id) + "/files",{method:"POST",body:form});
      $("draft-state").textContent = "Guardado";
      showMessage("draft-message","Partitura guardada. Work: " + data.work_id + " · Resource: " + data.resource_id + " · File: " + data.file_id,"success");
      refreshLibrary().catch(()=>{});
    } catch (error) { showMessage("draft-message",error.message,"error"); }
    $("mxl-file").value = "";
  }

  $("oidc-login").addEventListener("click",()=>{void startOidc();});
  $("login-form").addEventListener("submit",async (event)=>{
    event.preventDefault(); const button=event.submitter; setBusy(button,true,"Entrando…"); showMessage("login-error","");
    try { await login($("email").value.trim(),$("password").value); }
    catch(error){accessToken=null;showMessage("login-error",error.message,"error");}
    finally{setBusy(button,false);}
  });
  $("search-form").addEventListener("submit",(event)=>{event.preventDefault();searchCatalog($("search-query").value.trim(),event.submitter);});
  $("dash-search-form")?.addEventListener("submit",(event)=>{
    event.preventDefault();
    const query=$("dash-query").value.trim();
    if(!query){$("dash-query").focus();return;}
    $("search-query").value=query;
    $("search-form").requestSubmit();
    $("results-section").scrollIntoView({behavior:"smooth",block:"start"});
  });
  $("dash-notify").addEventListener("click",()=>{
    const message=$("dash-message");
    message.textContent="Aviso registrado. Cuando el grupo esté activo, el responsable lo verá en Chorus.";
    message.className="message success";
  });
  $("dash-group-form").addEventListener("submit",async (event)=>{
    event.preventDefault();
    const button=event.submitter; setBusy(button,true,"Creando…");
    try {
      await request("/api/v1/groups",{method:"POST",body:JSON.stringify({
        entity_id:$("dash-group-entity").value,
        name:$("dash-group-name").value.trim(),
      })});
      $("dash-group-name").value="";
      showMessage("dash-group-message","Grupo creado.","success");
      await loadAgenda();
    } catch(error) { showMessage("dash-group-message",error.message,"error"); }
    finally { setBusy(button,false); }
  });
  $("dash-join-group")?.addEventListener("change", renderJoinSections);
  $("dash-join-form").addEventListener("submit",async (event)=>{
    event.preventDefault();
    const button=event.submitter; setBusy(button,true,"Enviando…");
    try {
      const code = $("dash-join-code").value.trim();
      const groupId = $("dash-join-group").value;
      if (!code && !groupId) {
        showMessage("dash-join-status","Elige un grupo o escribe un código de invitación.","error");
        return;
      }
      const result = await request("/api/v1/groups/join",{method:"POST",body:JSON.stringify({
        group_id: groupId || null,
        section_id: $("dash-join-section").value || null,
        voice_label: $("dash-join-voice").value.trim() || null,
        code: code || null,
      })});
      $("dash-join-code").value="";
      const pending = result.status === "pending";
      showMessage(
        "dash-join-status",
        result.message || (pending ? "Solicitud pendiente de aprobación." : "Acceso aceptado."),
        pending ? "" : "success",
      );
      await loadAgenda();
      await loadGroupDirectory();
      if (!pending) {
        $("dash-join-voice").value = "";
        $("dash-join-section").value = "";
      }
    } catch(error) { showMessage("dash-join-status",error.message,"error"); }
    finally { setBusy(button,false); }
  });
  $("articles-button").addEventListener("click", () => void openArticles());
  $("articles-close").addEventListener("click", () => {
    $("articles-modal").classList.add("hidden");
  });
  $("article-new").addEventListener("click", () => selectArticle(null));
  $("article-save").addEventListener("click", () => void saveArticle());
  $("article-publish").addEventListener("click", () => void articleAction("publish"));
  $("article-withdraw").addEventListener("click", () => void articleAction("withdraw"));
  $("article-delete").addEventListener("click", () => {
    if (window.confirm("¿Eliminar este artículo?")) void articleAction("delete");
  });  $("active-group-button").addEventListener("click", openGroupPicker);

  let editingEvent = null;

  function localInputValue(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function populateEventGroups(selected) {
    // El grupo de la cita es el grupo activo del usuario (contexto de trabajo),
    // no una lista a elegir: agenda, mensajes y publicaciones dependen de el.
    // Al editar se admite tambien el grupo propio del evento.
    const select = $("event-group");
    const preferred = selected || activeGroupId;
    const groups = (agendaState.groups || []).filter(
      (group) => group.id === preferred,
    );
    select.replaceChildren();
    groups.forEach((group) => select.append(new Option(group.name, group.id)));
    if (groups.length) select.value = groups[0].id;
    return groups;
  }

  function currentEventGroup() {
    const groupId = $("event-group").value || activeGroupId || "";
    if (!groupId) return null;
    return (agendaState.groups || []).find((item) => item.id === groupId) || null;
  }

  function currentEventGroupId() {
    return currentEventGroup() ? $("event-group").value || activeGroupId : "";
  }

  function renderEventGroupAssigned() {
    // Grupo asignado: se obtiene del contexto activo, sin busquedas ni
    // normalizaciones de identificadores.
    const line = $("event-group-assigned");
    if (!line) return;
    const group = currentEventGroup();
    if (!group) {
      line.classList.add("hidden");
      line.textContent = "";
      return;
    }
    line.classList.remove("hidden");
    line.replaceChildren();
    line.append(document.createTextNode("Grupo asignado: "));
    const strong = document.createElement("span");
    strong.textContent = group.name;
    line.append(strong);
  }

  function renderEventScopeOptions() {
    // "Para" sólo ofrece lo que tiene sentido en el contexto actual:
    // Particular siempre; Grupo y Sección sólo si hay grupo activo.
    const scope = $("event-scope");
    const previous = scope.value;
    const group = currentEventGroup();
    scope.replaceChildren(new Option("Particular", "personal"));
    // Grupo y Sección sólo tienen sentido si hay grupo activo y se puede
    // gestionar; si no, "a quien enviaria" no tendria respuesta.
    if (group && group.can_manage) {
      scope.append(new Option("Grupo", "group"));
      const section = new Option("Sección", "section");
      if (!eventSectionsAvailable) {
        section.disabled = true;
        section.textContent = "Sección (ninguna)";
      }
      scope.append(section);
    }
    const values = Array.from(scope.options)
      .filter((option) => !option.disabled)
      .map((option) => option.value);
    scope.value = values.includes(previous) ? previous : "personal";
  }

  async function loadEventSections(selected) {
    const groupId = $("event-group").value;
    const select = $("event-section");
    select.replaceChildren(new Option("Selecciona una sección", ""));
    if (!groupId) return;
    try {
      const catalog = await request(
        `/api/v1/groups/${encodeURIComponent(groupId)}/catalog`,
      );
      (catalog.section || []).forEach((item) => {
        select.append(new Option(item.name, item.id || ""));
      });
      eventSectionsAvailable = select.options.length > 1;
      if (selected) select.value = selected;
    } catch (_) {
      eventSectionsAvailable = false;
    }
    renderEventScopeOptions();
    // Si la seccion deja de estar disponible, se vuelve a "Grupo".
    if ($("event-scope").value === "section" && !eventSectionsAvailable) {
      $("event-scope").value = "group";
    }
    syncEventForm();
  }

  function syncEventForm() {
    const scope = $("event-scope").value;
    renderEventGroupAssigned();
    $("event-section-wrap").classList.toggle("hidden", scope !== "section");
    $("event-until-wrap").classList.toggle(
      "hidden", $("event-recurrence").value === "none",
    );
    $("event-edit-scope-wrap").classList.toggle(
      "hidden", !(editingEvent && editingEvent.is_series),
    );
  }

  async function openEventForm(event = null) {
    if ($("agenda-modal").classList.contains("hidden")) openAgendaModal();
    if (!(agendaState.groups || []).length) {
      try { await loadAgenda(); } catch (_) { /* sin grupos */ }
    }
    editingEvent = event;
    const form = $("event-form");
    form.reset();
    $("event-form-title").textContent = event ? "Editar cita" : "Nueva cita";
    $("event-save").textContent = event ? "Guardar cambios" : "Guardar cita";
    $("event-delete").classList.toggle("hidden", !(event && event.can_manage));
    $("event-delete-choice").classList.add("hidden");
    $("event-message").textContent = "";
    $("event-message").className = "message";
    const groups = populateEventGroups(event && event.group_id);
    // El alcance se deduce del contexto: sin grupo activo sólo cabe Particular.
    eventSectionsAvailable = false;
    renderEventScopeOptions();
    let scope = "personal";
    if (event) {
      scope = event.group_id ? (event.section_id ? "section" : "group") : "personal";
    } else if (groups.length) {
      scope = "group";
    }
    if (!Array.from($("event-scope").options).some((option) => option.value === scope)) {
      scope = "personal";
    }
    $("event-scope").value = scope;
    $("event-title").value = event ? event.title : "";
    $("event-location").value = event ? event.location || "" : "";
    $("event-notes").value = event ? event.notes || "" : "";
    const start = event
      ? new Date(event.starts_at)
      : new Date(
        agendaSelected.getFullYear(), agendaSelected.getMonth(),
        agendaSelected.getDate(), 19, 0,
      );
    $("event-start").value = localInputValue(start);
    $("event-end").value = localInputValue(
      event && event.ends_at ? new Date(event.ends_at) : new Date(start.getTime() + 3600000),
    );
    $("event-recurrence").value = event ? event.recurrence || "none" : "none";
    $("event-until").value = event && event.recurrence_until
      ? new Date(event.recurrence_until).toISOString().slice(0, 10)
      : "";
    $("event-edit-scope").value = "single";
    $("event-scope").value = scope;
    syncEventForm();
    // Si hay grupo activo se carga su catalogo de secciones.
    if (currentEventGroupId()) {
      void loadEventSections(event ? event.section_id : "");
    }
    $("event-modal").classList.remove("hidden");
    $("event-title").focus();
  }

  function closeEventForm() {
    $("event-modal").classList.add("hidden");
    editingEvent = null;
  }

  $("agenda-new").addEventListener("click", () => openEventForm());
  $("event-close").addEventListener("click", closeEventForm);
  $("event-cancel").addEventListener("click", closeEventForm);
  $("event-delete-cancel").addEventListener("click", () => {
    $("event-delete-choice").classList.add("hidden");
  });
  $("event-scope").addEventListener("change", () => {
    syncEventForm();
    if ($("event-scope").value === "section") void loadEventSections();
  });
  $("event-group").addEventListener("change", () => { void loadEventSections(); });
  $("event-recurrence").addEventListener("change", () => {
    if ($("event-recurrence").value !== "none" && !$("event-until").value) {
      const start = new Date($("event-start").value);
      if (!Number.isNaN(start.getTime())) {
        const until = new Date(start.getFullYear(), start.getMonth() + 1, start.getDate());
        $("event-until").value = until.toISOString().slice(0, 10);
      }
    }
    syncEventForm();
  });
  $("event-start").addEventListener("change", () => {
    const start = new Date($("event-start").value);
    if (!Number.isNaN(start.getTime())) {
      $("event-end").value = localInputValue(new Date(start.getTime() + 3600000));
    }
  });

  $("event-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.submitter || $("event-save");
    setBusy(button, true, "Guardando…");
    const scope = $("event-scope").value;
    const startsAt = new Date($("event-start").value);
    const endsAt = $("event-end").value ? new Date($("event-end").value) : null;
    if (Number.isNaN(startsAt.getTime())) {
      showMessage("event-message", "Indica una fecha de inicio válida.", "error");
      setBusy(button, false);
      return;
    }
    if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= startsAt)) {
      showMessage("event-message", "La fecha de fin debe ser posterior al inicio.", "error");
      setBusy(button, false);
      return;
    }
    const recurrence = $("event-recurrence").value;
    const until = $("event-until").value;
    if (recurrence !== "none" && !until) {
      showMessage("event-message", "Indica hasta cuándo se repite.", "error");
      setBusy(button, false);
      return;
    }
    if (scope === "section" && !$("event-section").value) {
      showMessage("event-message", "Selecciona la sección a la que afecta.", "error");
      setBusy(button, false);
      return;
    }
    if (scope !== "personal" && !$("event-group").value) {
      showMessage("event-message", "No hay grupo activo: elige uno o crea la cita como Particular.", "error");
      setBusy(button, false);
      return;
    }
    const payload = {
      group_id: scope === "personal" ? null : $("event-group").value,
      scope,
      section_id: scope === "section" ? $("event-section").value || null : null,
      recipient_subs: [],
      kind: editingEvent ? editingEvent.kind : "rehearsal",
      title: $("event-title").value.trim(),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt ? endsAt.toISOString() : null,
      location: $("event-location").value.trim() || null,
      notes: $("event-notes").value.trim() || null,
      recurrence,
      recurrence_until: recurrence === "none" || !until
        ? null
        : new Date(`${until}T23:59:59`).toISOString(),
      edit_scope: editingEvent && editingEvent.is_series
        ? $("event-edit-scope").value
        : "single",
    };
    try {
      const wasEditing = Boolean(editingEvent);
      if (editingEvent) {
        await request(`/api/v1/events/${encodeURIComponent(editingEvent.id)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await request("/api/v1/events", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      closeEventForm();
      await loadAgenda();
      showMessage(
        "agenda-message",
        wasEditing ? "Cita actualizada." : "Cita creada.",
        "success",
      );
    } catch (error) {
      showMessage("event-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  });

  async function deleteEvent(scope) {
    if (!editingEvent) return;
    try {
      await request(
        `/api/v1/events/${encodeURIComponent(editingEvent.id)}?scope=${scope}`,
        { method: "DELETE" },
      );
      closeEventForm();
      await loadAgenda();
      showMessage(
        "agenda-message",
        scope === "series" ? "Secuencia eliminada." : "Cita eliminada.",
        "success",
      );
    } catch (error) {
      showMessage("event-message", error.message, "error");
    }
  }

  $("event-delete").addEventListener("click", () => {
    if (editingEvent && editingEvent.is_series) {
      $("event-delete-choice").classList.remove("hidden");
      return;
    }
    if (window.confirm("¿Eliminar esta cita?")) void deleteEvent("single");
  });
  $("event-delete-single").addEventListener("click", () => { void deleteEvent("single"); });
  $("event-delete-series").addEventListener("click", () => { void deleteEvent("series"); });
  const _msgContent = $("msg-content");
  if (_msgContent) {
    $("inbox-compose").appendChild(_msgContent);
    _msgContent.classList.add("hidden");
  }

  $("inbox-button").addEventListener("click",()=>{mailboxMode="inbox";mailboxGroupId="";setMailboxTab("inbox");void openInbox(false);});
  $("messages-new").addEventListener("click",()=>{void openInbox(true);});
  document.querySelectorAll(".mailbox-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      mailboxMode = tab.dataset.mailbox || "inbox";
      mailboxGroupId = "";
      setMailboxTab(mailboxMode);
      void openInbox(false);
    });
  });
  $("inbox-close").addEventListener("click",()=>{$("inbox-modal").classList.add("hidden");});
  $("inbox-back").addEventListener("click",()=>{void openInbox(false);});
  $("inbox-reply").addEventListener("submit",(event)=>{void sendInboxReply(event, true);});
  $("inbox-reply-sender").addEventListener("click",()=>{void sendInboxReply({preventDefault(){}}, false);});
  $("ga-close").addEventListener("click",()=>{$("group-admin-modal").classList.add("hidden");});
  $("ga-cancel").addEventListener("click",()=>{$("group-admin-modal").classList.add("hidden");});
  $("group-admin-modal").addEventListener("click",(event)=>{
    if (event.target === $("group-admin-modal")) $("group-admin-modal").classList.add("hidden");
  });
  $("ga-edit-form").addEventListener("submit",(event)=>{void saveGroupData(event);});
  $("ga-language-add").addEventListener("click", addGroupLanguage);
  $("ga-section-add")?.addEventListener("click", () => { void addGroupSection(); });
  $("ga-section-input")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); void addGroupSection(); }
  });
  $("ga-admin-role-add")?.addEventListener("click", () => { void addGroupRole("admin", "ga-admin-role-input"); });
  $("ga-admin-role-input")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); void addGroupRole("admin", "ga-admin-role-input"); }
  });
  $("ga-musical-role-add")?.addEventListener("click", () => { void addGroupRole("musical", "ga-musical-role-input"); });
  $("ga-musical-role-input")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); void addGroupRole("musical", "ga-musical-role-input"); }
  });
  $("ga-language-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addGroupLanguage();
    }
  });
  $("ga-repertoire-add").addEventListener("click", () => addGroupRow("repertoire"));
  $("ga-venues-add").addEventListener("click", () => addGroupRow("venues"));
  $("ga-dissolution-enabled").addEventListener("change", () => {
    const enabled = $("ga-dissolution-enabled").checked;
    $("ga-dissolution-date").disabled = !enabled;
    if (!enabled) $("ga-dissolution-date").value = "";
    syncGroupActiveState();
  });
  $("ga-active").addEventListener("change", () => {
    // "Agrupación activa" y fecha de disolución son dos caras del mismo dato.
    if ($("ga-active").checked && $("ga-dissolution-date").value) {
      $("ga-dissolution-date").value = "";
      $("ga-dissolution-enabled").checked = false;
      $("ga-dissolution-date").disabled = true;
    }
    syncGroupActiveState();
  });
  $("ga-formation-type").addEventListener("change", renderGroupQuickFacts);
  $("ga-member-count").addEventListener("input", renderGroupQuickFacts);
  const PROFILE_READ_ONLY = new Set([
    "user_id", "id", "sub", "email", "roles", "status", "email_verified",
    "avatar_url", "onboarding", "created_at", "updated_at", "last_login",
    "last_login_at", "permissions", "is_active", "is_admin", "is_staff",
    "role", "account_type", "account_status", "disabled", "deleted",
    "is_verified", "verified", "mfa_enabled", "security",
  ]);
  const PROFILE_HIDDEN = new Set([
    "user_id", "id", "sub", "roles", "status", "avatar_url", "onboarding",
    "created_at", "updated_at", "last_login", "last_login_at", "permissions",
    "is_active", "is_admin", "is_staff", "role", "account_type",
    "account_status", "disabled", "deleted", "is_verified", "verified",
    "mfa_enabled", "security",
  ]);
  const PROFILE_LABELS = {
    name: "Nombre y apellidos", nickname: "Nombre público",
    nickname_public_consent: "Permitir mostrar mi nombre público",
    first_name: "Nombre", last_name: "Apellidos", phone: "Teléfono",
    phone_number: "Teléfono", city: "Localidad", region: "Provincia o región",
    country: "País", address: "Dirección", postal_code: "Código postal",
    language: "Idioma de la cuenta", website: "Web personal",
    organization: "Organización", bio: "Presentación",
    biography: "Presentación", description: "Presentación",
    about: "Presentación", email_verified: "Correo verificado",
    news_opt_in: "Recibir novedades", news_language: "Idioma principal de noticias",
    news_languages: "Idiomas de noticias", news_topics: "Temas de noticias",
    memberships: "Pertenencias",
  };
  function profileFieldLabel(key) {
    return PROFILE_LABELS[key] || key.replace(/([A-Z])/g, " $1")
      .replace(/[_-]+/g, " ").replace(/^./, (letter) => letter.toUpperCase());
  }
  function profileDisplayValue(value) {
    if (value == null || value === "") return "—";
    if (typeof value === "boolean") return value ? "Sí" : "No";
    if (Array.isArray(value) || typeof value === "object") return "";
    return String(value);
  }
  function profileSection(container, title) {
    const section = document.createElement("section");
    section.className = "profile-section";
    const heading = document.createElement("h3");
    heading.className = "profile-section-title";
    heading.textContent = title;
    section.append(heading);
    container.append(section);
    return section;
  }
  function profileField(container, key, value, options = {}) {
    const field = document.createElement("label");
    field.className = "profile-field";
    const caption = document.createElement("span");
    caption.textContent = options.label || profileFieldLabel(key);
    field.append(caption);
    const editable = options.editable === true;
    if (options.checkbox || typeof value === "boolean") {
      const wrapper = document.createElement("span");
      wrapper.className = "profile-checkbox";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = value === true;
      input.disabled = !editable;
      if (editable) input.dataset.profileField = key;
      const status = document.createElement("span");
      status.textContent = value === true ? "Sí" : "No";
      wrapper.append(input, status);
      field.append(wrapper);
    } else if (editable) {
      const input = document.createElement("input");
      input.type = "text";
      input.value = value == null ? "" : String(value);
      input.dataset.profileField = key;
      if (key === "name") input.required = true;
      if (key === "nickname") { input.minLength = 3; input.maxLength = 30; }
      field.append(input);
    } else {
      const output = document.createElement("span");
      output.className = "profile-field-value";
      output.textContent = profileDisplayValue(value) || "—";
      field.append(output);
    }
    container.append(field);
  }
  function profileLanguageName(value) {
    const names = {
      es: "Español", ca: "Catalán", en: "Inglés", fr: "Francés",
      de: "Alemán", it: "Italiano", pt: "Portugués", eu: "Euskera",
      gl: "Gallego", oc: "Occitano",
    };
    const code = String(value || "").trim();
    return names[code.toLowerCase()] || code;
  }
  function profileChips(container, values, emptyText) {
    const list = document.createElement("div");
    list.className = "profile-chips";
    const clean = (Array.isArray(values) ? values : [])
      .filter((value) => typeof value === "string" && value.trim());
    if (!clean.length) {
      const empty = document.createElement("span");
      empty.className = "profile-field-value";
      empty.textContent = emptyText || "—";
      list.append(empty);
    } else {
      clean.forEach((value) => {
        const chip = document.createElement("span");
        chip.className = "profile-chip";
        chip.textContent = value;
        list.append(chip);
      });
    }
    container.append(list);
  }
  function renderProfileFields() {
    const container = $("profile-fields");
    const avatarEditor = $("profile-modal-avatar");
    container.replaceChildren();
    const profile = currentProfile || {};
    const modalAvatar = $("profile-modal-avatar-preview");
    if (modalAvatar) paintAvatar(modalAvatar, profileAvatarInitials, profileAvatarUrl);

    const left = document.createElement("div");
    left.className = "profile-column";
    const right = document.createElement("div");
    right.className = "profile-column";
    container.append(left, right);

    const personal = profileSection(left, "Datos personales");
    if (avatarEditor) personal.append(avatarEditor);
    const preferred = [
      "name", "nickname", "first_name", "last_name", "phone", "phone_number",
      "city", "region", "country", "postal_code", "address", "language",
      "website", "organization", "bio", "biography", "description", "about",
      "nickname_public_consent",
    ];
    const scalarKeys = Object.keys(profile).filter((key) => {
      const value = profile[key];
      return !PROFILE_HIDDEN.has(key) && ![
        "email", "email_verified", "memberships", "news_opt_in",
        "news_language", "news_languages", "news_topics",
      ].includes(key) && (value == null || ["string", "number", "boolean"].includes(typeof value));
    });
    scalarKeys.sort((a, b) => {
      const ai = preferred.indexOf(a), bi = preferred.indexOf(b);
      if (ai >= 0 || bi >= 0) return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
      return profileFieldLabel(a).localeCompare(profileFieldLabel(b), "es");
    });
    scalarKeys.forEach((key) => profileField(
      personal, key, profile[key],
      {editable: !PROFILE_READ_ONLY.has(key)},
    ));
    if (!scalarKeys.length) {
      const empty = document.createElement("p");
      empty.className = "profile-field-value";
      empty.textContent = "No hay más datos personales disponibles.";
      personal.append(empty);
    }

    const memberships = profileSection(left, "Pertenencias");
    const membershipRows = Array.isArray(profile.memberships) ? profile.memberships : [];
    if (!membershipRows.length) {
      const empty = document.createElement("p");
      empty.className = "profile-field-value";
      empty.textContent = "No hay pertenencias registradas.";
      memberships.append(empty);
    } else {
      const list = document.createElement("ul");
      list.className = "profile-memberships";
      membershipRows.forEach((membership) => {
        if (!membership || typeof membership !== "object") return;
        const item = document.createElement("li");
        const name = membership.entity_name || membership.group_name || membership.name || "Entidad";
        const kind = membership.entity_kind || membership.kind || "";
        const status = membership.status || "";
        const title = document.createElement("strong");
        title.textContent = name;
        item.append(title);
        if (kind) {
          const type = document.createElement("span");
          type.className = "profile-membership-kind";
          type.textContent = String(kind).replace(/[_-]+/g, " ");
          item.append(type);
        }
        if (status) {
          const state = document.createElement("span");
          state.className = "profile-membership-status";
          state.textContent = ({approved: "Aprobada", pending: "Pendiente", revoked: "Revocada", rejected: "Rechazada"})[status] || status;
          item.append(state);
        }
        list.append(item);
      });
      memberships.append(list);
    }

    const account = profileSection(right, "Cuenta");
    profileField(account, "email", profile.email, {label: "Correo electrónico"});
    profileField(account, "email_verified", profile.email_verified, {checkbox: true, editable: false});

    const preferences = profileSection(right, "Preferencias de noticias");
    if (typeof profile.news_opt_in === "boolean") {
      profileField(preferences, "news_opt_in", profile.news_opt_in, {checkbox: true, editable: false});
    }
    const languages = Array.isArray(profile.news_languages) ? profile.news_languages.slice() : [];
    if (profile.news_language && !languages.includes(profile.news_language)) {
      languages.unshift(profile.news_language);
    }
    const languageField = document.createElement("div");
    languageField.className = "profile-field profile-field-wide";
    const languageLabel = document.createElement("span");
    languageLabel.textContent = "Idiomas";
    languageField.append(languageLabel);
    profileChips(languageField, languages.map(profileLanguageName), "Sin idiomas seleccionados");
    preferences.append(languageField);
    const topicsField = document.createElement("div");
    topicsField.className = "profile-field profile-field-wide";
    const topicsLabel = document.createElement("span");
    topicsLabel.textContent = "Temas";
    topicsField.append(topicsLabel);
    const topics = Array.isArray(profile.news_topics)
      ? profile.news_topics.map((topic) => String(topic).replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase()))
      : [];
    profileChips(topicsField, topics, "Sin temas seleccionados");
    preferences.append(topicsField);
    const newsNote = document.createElement("p");
    newsNote.className = "profile-note";
    newsNote.textContent = "Estas preferencias se gestionan desde el apartado de noticias.";
    preferences.append(newsNote);
  }
  $("profile-modal-avatar-upload").addEventListener("click", () => $("avatar-file").click());
  $("profile-modal-avatar-remove").addEventListener("click", async () => {
    const button = $("profile-modal-avatar-remove");
    setBusy(button, true, "Quitando…");
    showMessage("profile-message", "Quitando foto…");
    try {
      const profile = await request("/api/v1/auth/me/avatar", {method: "DELETE"});
      profileAvatarUrl = profile && profile.avatar_url
        ? `${profile.avatar_url}?v=${Date.now()}`
        : null;
      if (currentProfile) currentProfile.avatar_url = profile && profile.avatar_url ? profile.avatar_url : null;
      paintAvatar($("account-label").querySelector(".account-avatar"), profileAvatarInitials, profileAvatarUrl);
      paintAvatar($("dash-avatar"), profileAvatarInitials, profileAvatarUrl);
      paintAvatar($("profile-avatar-preview"), profileAvatarInitials, profileAvatarUrl);
      paintAvatar($("profile-modal-avatar-preview"), profileAvatarInitials, profileAvatarUrl);
      showMessage("profile-message", "Foto de perfil eliminada.", "success");
    } catch (error) {
      showMessage("profile-message", error.message || "No se pudo quitar la foto.", "error");
    } finally {
      setBusy(button, false);
    }
  });
  function openProfileModal() {
    if (!currentProfile) return;
    renderProfileFields();
    showMessage("profile-message", "", "");
    $("profile-modal").classList.remove("hidden");
  }
  $("account-label").addEventListener("click", openProfileModal);
  $("profile-open-editor")?.addEventListener("click", openProfileModal);
  const closeProfile = () => $("profile-modal").classList.add("hidden");
  $("profile-close").addEventListener("click", closeProfile);
  $("profile-cancel").addEventListener("click", closeProfile);
  $("profile-modal").addEventListener("click", (event) => {
    if (event.target === $("profile-modal")) closeProfile();
  });
  $("profile-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const updates = {};
    $("profile-fields").querySelectorAll("[data-profile-field]").forEach((input) => {
      const key = input.dataset.profileField;
      let value;
      if (input.type === "checkbox") value = input.checked;
      else {
        const raw = input.value.trim();
        value = raw === "" ? null : raw;
        if (typeof currentProfile[key] === "number" && value !== null) value = Number(value);
      }
      if (value !== currentProfile[key]) updates[key] = value;
    });
    if (!Object.keys(updates).length) {
      showMessage("profile-message", "No hay cambios que guardar.", "success");
      return;
    }
    if (updates.name === null || (updates.name === undefined && !currentProfile.name)) {
      showMessage("profile-message", "El nombre es obligatorio.", "error");
      return;
    }
    if (updates.nickname !== undefined && updates.nickname !== null
        && (updates.nickname.length < 3 || updates.nickname.length > 30)) {
      showMessage("profile-message", "El nickname debe tener entre 3 y 30 caracteres.", "error");
      return;
    }
    const button = $("profile-save");
    setBusy(button, true, "Guardando…");
    try {
      const updated = await request("/api/v1/auth/me", {
        method: "PATCH", body: JSON.stringify(updates),
      });
      currentProfile = {...currentProfile, ...(updated || {}), ...updates};
      if (typeof renderProfileCard === "function") renderProfileCard();
      const display = currentProfile.nickname || currentProfile.name || currentProfile.email || "Usuario";
      const initials = display.split(/\s+/).filter(Boolean);
      profileAvatarInitials = initials.length > 1
        ? (initials[0][0] + initials[initials.length - 1][0]).toUpperCase()
        : display.slice(0, 2).toUpperCase();
      const avatar = document.createElement("span");
      avatar.className = "account-avatar";
      paintAvatar(avatar, profileAvatarInitials, profileAvatarUrl);
      $("account-label").replaceChildren(avatar, document.createTextNode(display));
      $("dash-name").textContent = display;
      paintAvatar($("dash-avatar"), profileAvatarInitials, profileAvatarUrl);
      renderProfileFields();
      showMessage("profile-message", "Ficha de usuario actualizada.", "success");
      setTimeout(() => closeProfile(), 700);
    } catch (error) {
      showMessage("profile-message", error.message, "error");
    } finally {
      setBusy(button, false);
    }
  });

  $("msg-new").addEventListener("click",()=>{
    $("msg-form").classList.toggle("hidden");
    $("msg-scope").value="group";
    $("msg-people-wrap").classList.add("hidden");
    $("msg-subject").focus();
  });
  $("msg-group").addEventListener("change",()=>{
    messageState.groupId=$("msg-group").value;
    $("msg-form").classList.add("hidden");
    void loadMessages();
  });
  $("msg-scope").addEventListener("change",()=>{
    const people = $("msg-scope").value === "users";
    $("msg-people-wrap").classList.toggle("hidden", !people);
    $("msg-filters").classList.toggle("hidden", !people);
  });
  ["msg-people-search", "msg-filter-admin", "msg-filter-musical", "msg-filter-section"].forEach((id) => {
    $(id).addEventListener("input", renderRecipients);
    $(id).addEventListener("change", renderRecipients);
  });
  $("msg-form").addEventListener("submit",(event)=>{void sendMessage(event);});
  applyMessageI18n();

  $("new-draft-button").addEventListener("click",async()=>{
    const button=$("new-draft-button");setBusy(button,true,"Creando borrador…");
    try {currentDraft=await createDraft($("new-title").value.trim() || null);showDraft($("new-title").value.trim() || "Nueva partitura","Borrador privado · partitura creada desde cero");showMessage("draft-message","Borrador creado. Abre MuseEncore para escribir y exporta el resultado como .mxl.");$("draft-section").scrollIntoView({behavior:"smooth",block:"center"});}
    catch(error){showMessage("draft-message",error.message,"error");}
    finally{setBusy(button,false);}
  });
  $("open-editor-button").addEventListener("click",openEditor);
  $("download-draft-button").addEventListener("click",()=>{void downloadDraftSource();});
  $("modal-close").addEventListener("click",closeDraftModal);
  $("draft-modal").addEventListener("click",(event)=>{if(event.target===$("draft-modal"))closeDraftModal();});
  $("modal-open-editor").addEventListener("click",()=>{closeDraftModal();void openEditor();});
  $("modal-download").addEventListener("click",()=>{void downloadDraftSource();});
  $("modal-file").addEventListener("change",(event)=>{const file=event.target.files&&event.target.files[0];if(file){closeDraftModal();void uploadMxl(file);}});
  $("library-refresh").addEventListener("click",()=>{refreshLibrary($("library-query").value.trim()).catch((error)=>showMessage("library-message",error.message,"error"));});
  $("material-import-toggle").addEventListener("click",()=>{$("material-form").classList.toggle("hidden");});
  $("material-form").addEventListener("submit",(event)=>{void importMaterial(event);});
  $("material-group").addEventListener("change",()=>{void loadMaterialSections();});
  $("open-agenda").addEventListener("click", openAgendaModal);
  $("agenda-close").addEventListener("click",()=>{
    closeEventForm();
    $("agenda-modal").classList.add("hidden");
  });
  $("agenda-modal").addEventListener("click", (event) => {
    if (event.target === $("agenda-modal")) {
      closeEventForm();
      $("agenda-modal").classList.add("hidden");
    }
  });
  $("project-create").addEventListener("click", () => {
    $("project-form").classList.remove("hidden");
    $("project-name").focus();
  });
  $("project-cancel").addEventListener("click", () => $("project-form").classList.add("hidden"));
  $("project-form").addEventListener("submit", (event) => { void createPersonalProject(event); });
  $("prep-work-close").addEventListener("click", closePrepWorkModal);
  $("prep-work-cancel").addEventListener("click", closePrepWorkModal);
  $("prep-work-modal").addEventListener("click", (event) => {
    if (event.target !== $("prep-work-modal")) return;
    // No cerrar al clicar fuera si hay borrador: se perdían título y archivos.
    if (prepWorkFiles.length > 0 || $("prep-work-title-input").value.trim()) return;
    closePrepWorkModal();
  });
  $("prep-work-form").addEventListener("submit", savePreparationWork);
  $("prep-work-destination").addEventListener("change", () => {
    const isProgram = $("prep-work-destination").value === "program";
    $("prep-work-event-wrap").classList.toggle("hidden", !isProgram);
    $("prep-work-date-wrap").classList.toggle("hidden", !isProgram);
  });
  function _prepAllowedFile(file) {
    if (!file || !file.name || file.name.startsWith(".")) return false;
    const ext = file.name.toLowerCase().split(".").pop();
    return ["pdf", "mxl", "musicxml", "xml", "mid", "midi", "mp3", "wav", "ogg", "flac", "m4a", "mp4", "mov", "webm", "mkv"].includes(ext);
  }

  function _prepGroupSectionNames() {
    const activeGroupForParts = activeGroup();
    const directoryGroupForParts = directoryState.groups.find((g) => g.id === activeGroupForParts?.id);
    return [
      ...(activeGroupForParts?.sections || []),
      ...(directoryGroupForParts?.sections || []),
    ]
      .map((s) => (typeof s === "string" ? s : s.name))
      .filter(Boolean);
  }

  function _matchVoiceOrInstrument(rawToken, groupSections) {
    const norm = normalizePart(rawToken || "");
    if (!norm || /^\d+$/.test(norm)) return null;
    if (["todo", "todos", "todas", "tutti", "general", "completa", "completo", "coro", "all"].includes(norm)) {
      return "Todo";
    }
    for (const sec of groupSections) {
      const sn = normalizePart(sec);
      if (sn && (norm === sn || norm.includes(sn) || sn.includes(norm))) return sec;
    }
    const aliases = [
      [/^sop(rano)?s?\b|\bsop(rano)?s?$/, "Soprano"],
      [/^mezzo(soprano)?\b|\bmezzo$/, "Mezzosoprano"],
      [/^(contr)?alt[oa]?s?\b|\balt[oa]?s?$/, "Contralto"],
      [/^ten(or(es)?)?\b|\bten(or(es)?)?$/, "Tenor"],
      [/^bar[ií]ton[oa]?\b|\bbaritono$/, "Barítono"],
      [/^(bajo|baix(os)?|bass)\b|\b(bajo|baix|bass)$/, "Bajo"],
      [/^piano\b|\bpiano$/, "Piano"],
      [/^(organo|orgue|organ)\b/, "Órgano"],
      [/^viol[ií]n\s*2\b|^violin\s*ii\b/, "Violín II"],
      [/^viol[ií]n(\s*1|\s*i)?\b/, "Violín I"],
      [/^viola\b/, "Viola"],
      [/^(violonchelo|violoncello|cello)\b/, "Violonchelo"],
      [/^(contrabajo|contrabaix|double\s*bass)\b/, "Contrabajo"],
      [/^flauta\b|^flute\b/, "Flauta"],
      [/^oboe\b/, "Oboe"],
      [/^clarinete?\b/, "Clarinete"],
      [/^fagot\b|^bassoon\b/, "Fagot"],
      [/^saxo(fon|fono)?\b/, "Saxofón"],
      [/^trompa\b|^horn\b/, "Trompa"],
      [/^trompeta\b|^trumpet\b/, "Trompeta"],
      [/^tromb[oó]n\b/, "Trombón"],
      [/^tuba\b/, "Tuba"],
      [/^(percusion|percussio|timbales)\b/, "Percusión"],
      [/^guitarra\b|^guitar\b/, "Guitarra"],
    ];
    for (const [rx, label] of aliases) {
      if (rx.test(norm)) {
        const matchSec = groupSections.find((s) => normalizePart(s) === normalizePart(label));
        return matchSec || label;
      }
    }
    return null;
  }

  function parsePrepFileConvention(file) {
    const groupSections = _prepGroupSectionNames();
    const extPurpose = detectFileType(file);
    const stem = file.name.replace(/\.[^.]+$/, "");
    const relPath = String(file.webkitRelativePath || "");
    const relParts = relPath.split("/").filter(Boolean);
    const subfolder = relParts.length >= 3 ? relParts[relParts.length - 2] : "";
    const normStem = normalizePart(stem).replace(/[\s\-]+/g, "_");

    let purpose = extPurpose;
    let partLabel = null;

    const explicit = normStem.match(/(?:^|_)(partitura|score|audio|voz|midi|video|letra|lyrics)(?:_(.+))?$/);
    if (explicit) {
      const kind = explicit[1];
      const suffix = (explicit[2] || "").replace(/^_+|_+$/g, "");
      if (kind === "letra" || kind === "lyrics") {
        purpose = "lyrics";
        partLabel = "Todo";
      } else if (kind === "partitura" || kind === "score") {
        const matched = suffix ? _matchVoiceOrInstrument(suffix.replace(/_/g, " "), groupSections) : null;
        if (matched && matched !== "Todo") {
          purpose = "part";
          partLabel = matched;
        } else if (suffix && !/^\d+$/.test(suffix) && !["tutti", "general", "completa", "completo", "coro"].includes(suffix)) {
          purpose = "part";
          partLabel = suffix.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        } else {
          purpose = "score";
          partLabel = "Todo";
        }
      } else if (kind === "audio" || kind === "voz") {
        purpose = extPurpose === "video" ? "video" : "audio";
        const matched = suffix ? _matchVoiceOrInstrument(suffix.replace(/_/g, " "), groupSections) : null;
        if (matched) {
          partLabel = matched;
        } else if (suffix && !/^\d+$/.test(suffix)) {
          partLabel = suffix.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        } else {
          partLabel = "Todo";
        }
      } else if (kind === "midi") {
        purpose = "midi";
        partLabel = (suffix && _matchVoiceOrInstrument(suffix.replace(/_/g, " "), groupSections)) || "Todo";
      } else if (kind === "video") {
        purpose = "video";
        partLabel = (suffix && _matchVoiceOrInstrument(suffix.replace(/_/g, " "), groupSections)) || "Todo";
      }
    } else {
      const tokens = normStem.split("_").filter(Boolean);
      for (let i = tokens.length - 1; i >= 0; i -= 1) {
        const m = _matchVoiceOrInstrument(tokens[i], groupSections);
        if (m) {
          partLabel = m;
          break;
        }
      }
      if (!partLabel && subfolder) {
        partLabel = _matchVoiceOrInstrument(subfolder, groupSections);
      }
      if (partLabel && partLabel !== "Todo" && purpose === "score") {
        purpose = "part";
      }
      if (!partLabel && (purpose === "score" || purpose === "audio" || purpose === "midi" || purpose === "video")) {
        partLabel = "Todo";
      }
    }
    return { purpose, part_label: partLabel };
  }

  function addPrepWorkFileList(rawFiles, fromFolder = false) {
    const valid = Array.from(rawFiles || []).filter(_prepAllowedFile);
    if (!valid.length) {
      showMessage("prep-work-message", "No se encontraron archivos compatibles en la selección.", "error");
      return;
    }
    if (fromFolder && valid[0].webkitRelativePath) {
      const folderName = valid[0].webkitRelativePath.split("/")[0] || "";
      const cleanFolder = folderName.replace(/[_]+/g, " ").trim();
      if (cleanFolder && !$("prep-work-title-input").value.trim()) {
        const dashParts = cleanFolder.split(/\s+[-–—]\s+/);
        if (dashParts.length >= 2) {
          $("prep-work-title-input").value = dashParts[0].trim();
          if (!$("prep-work-composer").value.trim()) {
            $("prep-work-composer").value = dashParts.slice(1).join(" - ").trim();
          }
        } else {
          $("prep-work-title-input").value = cleanFolder;
        }
      }
    } else if (!fromFolder && valid[0] && !$("prep-work-title-input").value.trim()) {
      const guessed = valid[0].name
        .replace(/\.[^.]+$/, "")
        .replace(/(?:[_\-\s]+)(partitura|score|audio|voz|midi|video|letra|lyrics)(?:[_\-\s]+.+)?$/i, "")
        .replace(/[_]+/g, " ")
        .trim();
      if (guessed) $("prep-work-title-input").value = guessed;
    }
    valid.forEach((file) => {
      const parsed = parsePrepFileConvention(file);
      prepWorkFiles.push({
        file,
        name: file.name,
        part_label: parsed.part_label,
        purpose: parsed.purpose,
      });
    });
    renderPrepWorkFiles();
    showMessage(
      "prep-work-message",
      `${valid.length} archivo${valid.length === 1 ? "" : "s"} clasificado${valid.length === 1 ? "" : "s"} automáticamente. Revisa y pulsa Guardar.`,
      "success",
    );
  }

  $("prep-work-files").addEventListener("change", (event) => {
    addPrepWorkFileList(event.target.files, false);
    event.target.value = "";
  });
  $("prep-work-folder")?.addEventListener("change", (event) => {
    addPrepWorkFileList(event.target.files, true);
    event.target.value = "";
  });
  let prepWorkSource = "local";
  function setPrepWorkSource(mode) {
    prepWorkSource = mode === "drive" ? "drive" : "local";
    const isDrive = prepWorkSource === "drive";
    $("prep-src-local")?.classList.toggle("active", !isDrive);
    $("prep-src-drive")?.classList.toggle("active", isDrive);
    $("prep-src-local")?.setAttribute("aria-selected", !isDrive ? "true" : "false");
    $("prep-src-drive")?.setAttribute("aria-selected", isDrive ? "true" : "false");
    $("prep-panel-local")?.classList.toggle("hidden", isDrive);
    $("prep-panel-drive")?.classList.toggle("hidden", !isDrive);
    const saveBtn = $("prep-work-save");
    if (saveBtn && !prepWorkEditing) {
      saveBtn.textContent = isDrive ? "☁ Importar desde Drive" : "Añadir obra";
    }
  }
  $("prep-src-local")?.addEventListener("click", () => setPrepWorkSource("local"));
  $("prep-src-drive")?.addEventListener("click", () => setPrepWorkSource("drive"));
  $("repertoire-add").addEventListener("click", openPrepWorkModal);
  $("prep-work-library-link")?.addEventListener("click", (event) => {
    event.preventDefault();
    closePrepWorkModal();
    document.getElementById("library-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("agenda-prev").addEventListener("click",()=>{
    agendaCursor = new Date(agendaCursor.getFullYear(), agendaCursor.getMonth() - 1, 1);
    agendaSelected = agendaCursor;
    renderAgendaCalendar();
  });
  $("agenda-next").addEventListener("click",()=>{
    agendaCursor = new Date(agendaCursor.getFullYear(), agendaCursor.getMonth() + 1, 1);
    agendaSelected = agendaCursor;
    renderAgendaCalendar();
  });
  $("agenda-today").addEventListener("click",()=>{
    agendaSelected = new Date();
    agendaCursor = agendaMonthStart(agendaSelected);
    renderAgendaCalendar();
  });
  $("material-view-button").addEventListener("click",()=>{void loadMaterialTree($("material-view-group").value);});
  $("material-section").addEventListener("change", () => {
    const sel = $("material-section");
    const label = sel.selectedOptions?.[0]?.textContent || "";
    if (sel.value && label && !$("material-part").value.trim()) {
      $("material-part").value = label;
    }
  });
  $("material-files").addEventListener("change",()=>{
    const first = $("material-files").files?.[0];
    if (first && !$("material-work").value) {
      $("material-work").value = first.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
    }
  });
  const materialForm = $("material-form");
  if (materialForm) {
    materialForm.prepend($("material-folder").closest("label"));
    materialForm.prepend($("material-files").closest("label"));
  }
  let libraryTimer = null;
  $("library-query").addEventListener("input",()=>{
    clearTimeout(libraryTimer);
    libraryTimer = setTimeout(()=>{refreshLibrary($("library-query").value.trim()).catch(()=>{});},300);
  });
  $("library-search-osap").addEventListener("click",()=>{
    const query=$("search-query");
    query.focus();
    query.scrollIntoView({behavior:"smooth",block:"center"});
  });
  $("mxl-file").addEventListener("change",(event)=>uploadMxl(event.target.files[0]));
  function avatarDataFromFile(file) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(file);
      image.onload = () => {
        try {
          const side = Math.min(image.width, image.height);
          const sx = (image.width - side) / 2;
          const sy = (image.height - side) / 2;
          const canvas = document.createElement("canvas");
          canvas.width = 256;
          canvas.height = 256;
          const context = canvas.getContext("2d");
          context.drawImage(image, sx, sy, side, side, 0, 0, 256, 256);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        } catch (error) {
          reject(error);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("No se pudo leer la imagen"));
      };
      image.src = url;
    });
  }
  const avatarFile = $("avatar-file");
  if (avatarFile) avatarFile.addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      showMessage("avatar-message", "Usa una imagen JPG, PNG o WebP.", "error");
      event.target.value = "";
      return;
    }
    showMessage("profile-message", "Subiendo foto…");
    showMessage("avatar-message", "Subiendo foto…");
    try {
      const data = await avatarDataFromFile(file);
      const profile = await request("/api/v1/auth/me/avatar", {
        method: "PATCH",
        body: JSON.stringify({data}),
      });
      profileAvatarUrl = profile && profile.avatar_url
        ? `${profile.avatar_url}?v=${Date.now()}`
        : null;
      if (currentProfile) currentProfile.avatar_url = profile && profile.avatar_url ? profile.avatar_url : null;
      paintAvatar($("account-label").querySelector(".account-avatar"), profileAvatarInitials, profileAvatarUrl);
      paintAvatar($("dash-avatar"), profileAvatarInitials, profileAvatarUrl);
      paintAvatar($("profile-avatar-preview"), profileAvatarInitials, profileAvatarUrl);
      paintAvatar($("profile-modal-avatar-preview"), profileAvatarInitials, profileAvatarUrl);
      showMessage("profile-message", "Foto de perfil actualizada.", "success");
      showMessage("avatar-message", "Foto actualizada.", "ok");
    } catch (error) {
      showMessage("profile-message", error.message || "No se pudo guardar la foto.", "error");
      showMessage("avatar-message", error.message, "error");
    } finally {
      event.target.value = "";
    }
  });


  // ===== Preparation Work Modal =====
  let prepWorkFiles = [];
  let prepWorkEditing = null;

  async function loadPrepWorkMemberParts(group) {
    prepWorkMemberParts = [];
    if (!group || (activeProjectSpace && !activeProjectSpace.group_id)) return;
    try {
      const members = await request(`/api/v1/groups/${encodeURIComponent(group.id)}/members`);
      const parts = new Set();
      (Array.isArray(members) ? members : []).forEach((member) => {
        String(member.voice_label || "")
          .split(/[,;/|]+/)
          .map((part) => part.trim())
          .filter(Boolean)
          .forEach((part) => parts.add(part));
      });
      prepWorkMemberParts = Array.from(parts);
    } catch (_) {
      prepWorkMemberParts = [];
    }
    renderPrepWorkFiles();
  }

  function openPrepWorkModal(allowEditOnly) {
    const editOnly = allowEditOnly === true;
    let group = activeGroup();
    if (!group && !activeProjectSpace && agendaLoaded) activateDefaultPersonalProject();
    group = activeGroup();

    if (!activeProjectSpace && !group) {
      // Sin espacio ni grupo no hay donde crear la obra: se explica y se ofrece
      // el alta de proyecto, en lugar de no hacer nada.
      const text = (agendaState.groups || []).length
        ? "Elige con qué grupo trabajas antes de añadir una obra."
        : "Para añadir una obra sin grupo, crea primero un proyecto privado en «Mis proyectos».";
      if (!showMessage("dash-event-message", text, "error")) alert(text);
      if ((agendaState.groups || []).length) {
        openGroupPicker();
      } else {
        const panel = $("dashboard-projects");
        if (panel) panel.scrollIntoView({behavior: "smooth", block: "center"});
      }
      return;
    }

    if (!canAddActivePreparation() && !(editOnly && canEditActivePreparation())) {
      showMessage("dash-event-message", "Sólo el gestor, el director musical o el responsable del proyecto pueden añadir obras.", "error");
      return;
    }

    // La autorización la decide el servidor al crear el trabajo: no se bloquea
    // en el cliente (evita que un estado incompleto impida abrir el formulario).
    prepWorkFiles = [];
    if ($("prep-work-drive-url")) $("prep-work-drive-url").value = "";
    setPrepWorkSource("local");
    prepWorkEditing = null;
    $("prep-work-form").reset();
    $("prep-work-title").textContent = activeProjectSpace
      ? `Añadir obra a «${activeProjectSpace.name}»`
      : `Añadir obra a «${group.name}»`;
    $("prep-work-files-list").replaceChildren();
    $("prep-work-event-wrap").classList.add("hidden");
    $("prep-work-date-wrap").classList.add("hidden");
    $("prep-work-destination").value = "repertoire";
    $("prep-work-message").textContent = "";
    $("prep-work-modal").classList.remove("hidden");
    $("prep-work-title-input").focus();
    void loadPrepWorkMemberParts(group);
  }

  function closePrepWorkModal() {
    $("prep-work-modal").classList.add("hidden");
    prepWorkEditing = null;
  }

  function renderPrepWorkFileEntry(file, index) {
    const div = document.createElement("div");
    div.className = "prep-work-file-entry";
    const name = document.createElement("span");
    name.className = "prep-work-file-name";
    name.textContent = file.name;
    const partSelect = document.createElement("select");
    partSelect.className = "prep-work-file-part";
    partSelect.innerHTML = '<option value="">— Voz/Instrumento —</option>';
    const activeGroupForParts = activeGroup();
    const directoryGroupForParts = directoryState.groups.find(
      (group) => group.id === activeGroupForParts?.id,
    );
    const groupSections = [
      ...(activeGroupForParts?.sections || []),
      ...(directoryGroupForParts?.sections || []),
    ]
      .map((section) => (typeof section === "string" ? section : section.name))
      .filter(Boolean);
    const defaultParts = [
      "Todo",
      "Soprano", "Mezzosoprano", "Contralto", "Tenor", "Barítono", "Bajo",
      "Violín I", "Violín II", "Viola", "Violonchelo", "Contrabajo",
      "Piano", "Órgano", "Flauta", "Oboe", "Clarinete", "Fagot",
      "Saxofón", "Trompa", "Trompeta", "Trombón", "Tuba", "Percusión", "Guitarra",
    ];
    const allOptions = [...new Set([...groupSections, ...prepWorkMemberParts, ...defaultParts])];
    if (file.part_label && !allOptions.includes(file.part_label)) {
      allOptions.unshift(file.part_label);
    }
    allOptions.forEach((label) => {
      partSelect.append(new Option(label, label));
    });
    if (file.part_label) partSelect.value = file.part_label;
    const purposeSelect = document.createElement("select");
    purposeSelect.className = "prep-work-file-purpose";
    purposeSelect.innerHTML = 
      '<option value="">— Tipo —</option>' +
      '<option value="score">Partitura completa</option>' +
      '<option value="part">Voz/Parte individual</option>' +
      '<option value="lyrics">Letra</option>' +
      '<option value="midi">MIDI</option>' +
      '<option value="audio">Audio</option>' +
      '<option value="video">Vídeo</option>' +
      '<option value="reference">Referencia</option>' +
      '<option value="other">Otro</option>';
    if (file.purpose) purposeSelect.value = file.purpose;
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "button button-quiet button-small prep-work-file-remove";
    removeBtn.textContent = "Eliminar";
    removeBtn.addEventListener("click", () => {
      prepWorkFiles = prepWorkFiles.filter((_, i) => i !== index);
      renderPrepWorkFiles();
    });
    div.append(name, partSelect, purposeSelect, removeBtn);
    return div;
  }

  function renderPrepWorkFiles() {
    const container = $("prep-work-files-list");
    container.replaceChildren();
    prepWorkFiles.forEach((file, index) => {
      container.append(renderPrepWorkFileEntry(file, index));
    });
  }

  function detectFileType(file) {
    const ext = file.name.toLowerCase().split(".").pop();
    if (["pdf"].includes(ext)) return "score";
    if (["mxl", "musicxml", "xml"].includes(ext)) return "score";
    if (["mid", "midi"].includes(ext)) return "midi";
    if (["mp3", "wav", "ogg", "flac", "m4a"].includes(ext)) return "audio";
    if (["mp4", "mov", "webm", "mkv"].includes(ext)) return "video";
    return "other";
  }

  async function savePreparationWork(event) {
    event.preventDefault();
    const group = activeGroup();
    if (!activeProjectSpace && !group) return;

    const title = $("prep-work-title-input").value.trim();
    const composer = $("prep-work-composer").value.trim() || null;
    const destination_type = $("prep-work-destination").value;
    const event_name = destination_type === "program" ? $("prep-work-event-name").value.trim() || null : null;
    const event_date = destination_type === "program" ? $("prep-work-event-date").value || null : null;
    const notes = $("prep-work-notes").value.trim() || null;

    if (!prepWorkEditing && prepWorkSource === "drive") {
      const folderUrl = ($("prep-work-drive-url")?.value || "").trim();
      if (!folderUrl) {
        showMessage("prep-work-message", "Pega el enlace de una carpeta compartida de Google Drive.", "error");
        $("prep-work-drive-url")?.focus();
        return;
      }
      const btn = $("prep-work-save");
      setBusy(btn, true, "Importando de Drive…");
      showMessage("prep-work-message", "Conectando con Google Drive y clasificando archivos…", "");
      try {
        const importPath = activeProjectSpace
          ? `/api/v1/spaces/${encodeURIComponent(activeProjectSpace.id)}/preparation-works/import-drive`
          : `/api/v1/groups/${encodeURIComponent(group.id)}/preparation-works/import-drive`;
        const res = await request(importPath, {
          method: "POST",
          body: JSON.stringify({
            folder_url: folderUrl,
            title: title || null,
            composer,
            destination_type,
            event_name,
            event_date,
            notes,
          }),
        });
        const count = Array.isArray(res.imported_files) ? res.imported_files.length : 0;
        const skipped = Array.isArray(res.skipped_files) && res.skipped_files.length
          ? ` (omitidos: ${res.skipped_files.length})`
          : "";
        showMessage("prep-work-message", `Obra importada desde Drive con ${count} archivos${skipped}.`, "success");
        closePrepWorkModal();
        await loadPreparationWorks();
        if (!$("work-modal").classList.contains("hidden")) await loadWorkList();
      } catch (error) {
        showMessage("prep-work-message", error.message || "No se pudo importar desde Google Drive.", "error");
      } finally {
        setBusy(btn, false);
      }
      return;
    }

    if (!title) {
      showMessage("prep-work-message", "Indica el título de la obra o selecciona una carpeta.", "error");
      $("prep-work-title-input")?.focus();
      return;
    }
    

    
    const entries = $("prep-work-files-list").querySelectorAll(".prep-work-file-entry");
    const filesMetadata = [];
    entries.forEach((entry, index) => {
      const part = entry.querySelector(".prep-work-file-part").value || null;
      const purpose = entry.querySelector(".prep-work-file-purpose").value || null;
      if (prepWorkFiles[index]) {
        filesMetadata.push({part_label: part, purpose: purpose});
      }
    });
    
    const btn = $("prep-work-save");
    setBusy(btn, true, "Guardando…");
    
    try {
      const workPath = activeProjectSpace
        ? `/api/v1/spaces/${encodeURIComponent(activeProjectSpace.id)}/preparation-works`
        : `/api/v1/groups/${encodeURIComponent(group.id)}/preparation-works`;
      const work = await request(
        prepWorkEditing
          ? `${workPath}/${encodeURIComponent(prepWorkEditing.id)}`
          : workPath,
        {
          method: prepWorkEditing ? "PATCH" : "POST",
          body: JSON.stringify({
            title,
            composer,
            destination_type,
            event_name,
            event_date,
            notes,
          }),
        },
      );

      if (prepWorkFiles.length > 0) {
        const form = new FormData();
        prepWorkFiles.forEach((f) => form.append("files", f.file));
        form.append("parts", JSON.stringify(filesMetadata));
        const uploadPath = activeProjectSpace
          ? `/api/v1/spaces/${encodeURIComponent(activeProjectSpace.id)}/preparation-works/${encodeURIComponent(work.id)}/uploads`
          : `/api/v1/groups/${encodeURIComponent(group.id)}/preparation-works/${encodeURIComponent(work.id)}/files`;
        await request(uploadPath, {
          method: "POST",
          body: form,
        });
      }
      
      showMessage("prep-work-message", "Obra añadida correctamente.", "success");
      closePrepWorkModal();
      await loadPreparationWorks();
      if (!$("work-modal").classList.contains("hidden")) await loadWorkList();
    } catch (error) {
      showMessage("prep-work-message", error.message, "error");
    } finally {
      setBusy(btn, false);
    }
  }

  function activePreparationGroup() {
    if (activeProjectSpace?.group_id) {
      return (agendaState.groups || []).find((group) => group.id === activeProjectSpace.group_id) || null;
    }
    return activeGroup();
  }

  function canAddActivePreparation() {
    const isOwnProject = activeProjectSpace
      && (activeProjectSpace.space_type === "personal"
        || (activeProjectSpace.space_type === "project" && !activeProjectSpace.group_id));
    if (isOwnProject) return true;
    const group = activePreparationGroup();
    return Boolean(group && group.can_manage_preparation);
  }

  function canEditActivePreparation() {
    return canAddActivePreparation();
  }

  function preparationBasePath() {
    if (activeProjectSpace) {
      return `/api/v1/spaces/${encodeURIComponent(activeProjectSpace.id)}/preparation-works`;
    }
    const group = activeGroup();
    return group ? `/api/v1/groups/${encodeURIComponent(group.id)}/preparation-works` : "";
  }

  async function loadPreparationWorks() {
    const group = activeGroup();
    if (!activeProjectSpace && !group) {
      // Sin proyecto ni grupo activo el panel no debe quedarse mudo: se
      // explica qué falta en lugar de no hacer nada.
      renderPreparationWorks([]);
      return;
    }
    try {
      const works = await request(preparationBasePath());
      renderPreparationWorks(Array.isArray(works) ? works : []);
    } catch (error) {
      renderPreparationWorks([]);
      showMessage("dash-event-message", error.message, "error");
    }
  }

  function renderPreparationWorks(works) {
    const container = $("dashboard-repertorio");
    if (!container) return;
    const emptyState = container.querySelector(".empty-state");
    const canAddPreparation = canAddActivePreparation();
    const canEditPreparation = canEditActivePreparation();
    const addButton = $("repertoire-add");
    if (addButton) addButton.classList.toggle("hidden", !canAddPreparation);
    const workButton = $("repertoire-work");
    if (workButton) workButton.classList.toggle("hidden", works.length === 0);
    let list = container.querySelector(".preparation-works-list");
    if (!list) {
      list = document.createElement("div");
      list.className = "preparation-works-list";
      container.append(list);
    }
    list.replaceChildren();

    if (emptyState) emptyState.classList.toggle("hidden", works.length > 0);
    list.classList.toggle("hidden", works.length === 0);
    if (!works.length) return;

    works.forEach((work) => {
      const row = document.createElement("div");
      row.className = "preparation-work-row";
      const main = document.createElement("div");
      main.className = "preparation-work-main";
      const title = document.createElement("strong");
      title.textContent = work.title || "Sin título";
      const meta = document.createElement("span");
      meta.className = "muted";
      meta.textContent = [
        work.composer || "Autor sin indicar",
        work.destination_type === "program"
          ? `Programa: ${work.event_name || "Sin nombre"}`
          : "Repertorio",
      ].join(" · ");
      main.append(title, meta);
      const badge = document.createElement("span");
      badge.className = "badge badge-muted";
      badge.textContent = work.status || "preparing";
      const actions = document.createElement("div");
      actions.className = "preparation-work-actions";
      const workBtn = document.createElement("button");
      workBtn.type = "button";
      workBtn.className = "button button-primary button-small";
      workBtn.textContent = "Trabajar";
      workBtn.addEventListener("click", () => { void openWorkModalFor(work.id); });
      actions.append(workBtn);
      if (canEditPreparation) {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "button button-primary button-small";
        editBtn.textContent = "Editar";
        editBtn.addEventListener("click", () => openPrepWorkEdit(work.id));
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "button button-quiet button-small";
        removeBtn.textContent = "Quitar obra";
        removeBtn.addEventListener("click", async () => {
          if (!window.confirm(`¿Quitar «${work.title || "esta obra"}» de la preparación?`)) return;
          setBusy(removeBtn, true, "Quitando…");
          try {
            await request(`${preparationBasePath()}/${encodeURIComponent(work.id)}`, { method: "DELETE" });
            await loadPreparationWorks();
          } catch (error) {
            showMessage("dash-event-message", error.message, "error");
          } finally {
            setBusy(removeBtn, false);
          }
        });
        actions.append(editBtn, removeBtn);
      }
      row.append(main, badge, actions);
      list.append(row);
    });
  }

  async function openPrepWorkDetail(workId) {
    const group = activeGroup();
    if (!activeProjectSpace && !group) return;
    try {
      const path = activeProjectSpace
        ? `/api/v1/spaces/${encodeURIComponent(activeProjectSpace.id)}/preparation-works/${encodeURIComponent(workId)}/files`
        : `/api/v1/groups/${encodeURIComponent(group.id)}/preparation-works/${encodeURIComponent(workId)}/files`;
      const files = await request(path);
      alert("Materiales: " + JSON.stringify(files, null, 2));
    } catch (error) {
      showMessage("dash-event-message", error.message, "error");
    }
  }

  function openPrepWorkEdit(workId) {
    const work = workState.works.find((item) => item.id === workId)
      || (workState.selected && workState.selected.id === workId ? workState.selected : null);
    if (!work) {
      showMessage("work-message", "No se encontró la obra. Vuelve a abrir la ventana de trabajo.", "error");
      return;
    }
    openPrepWorkModal(true);
    prepWorkEditing = work;
    $("prep-work-title").textContent = `Editar «${work.title}»`;
    $("prep-work-title-input").value = work.title || "";
    $("prep-work-composer").value = work.composer || "";
    $("prep-work-destination").value = work.destination_type === "program" ? "program" : "repertoire";
    $("prep-work-event-name").value = work.event_name || "";
    $("prep-work-event-date").value = work.event_date || "";
    $("prep-work-notes").value = work.notes || "";
    const isProgram = $("prep-work-destination").value === "program";
    $("prep-work-event-wrap").classList.toggle("hidden", !isProgram);
    $("prep-work-date-wrap").classList.toggle("hidden", !isProgram);
    $("prep-work-save").textContent = "Guardar cambios";
    if ($("prep-work-save").dataset.label) delete $("prep-work-save").dataset.label;
  }

  // ===== Trabajar: ventana con las obras del proyecto en curso =====
  const workState = { works: [], files: {}, selected: null, blobUrls: [] };

  const WORK_FILE_KINDS = {
    score: { label: "Partitura", icon: "♫" },
    part: { label: "Voz", icon: "♪" },
    midi: { label: "MIDI", icon: "🎹" },
    audio: { label: "Audio", icon: "🔊" },
    video: { label: "Vídeo", icon: "▶" },
    reference: { label: "Referencia", icon: "☰" },
    other: { label: "Archivo", icon: "☰" },
  };

  function workFileKind(file) {
    const purpose = String(file.purpose || "").toLowerCase();
    if (purpose && WORK_FILE_KINDS[purpose]) return purpose;
    const name = String(file.name || file.original_name || "").toLowerCase();
    if (name.endsWith(".pdf") || name.endsWith(".mxl") || name.endsWith(".musicxml") || name.endsWith(".xml")) return "score";
    if (name.endsWith(".mid") || name.endsWith(".midi")) return "midi";
    if (/\.(mp3|wav|ogg|flac|m4a)$/.test(name)) return "audio";
    if (/\.(mp4|mov|webm|mkv)$/.test(name)) return "video";
    return "other";
  }

  function workFileLabel(file) {
    const kind = workFileKind(file);
    const part = file.part_label ? ` · ${file.part_label}` : "";
    return `${WORK_FILE_KINDS[kind].label}${part}`;
  }

  function workStorageBase(workId) {
    if (activeProjectSpace) {
      return `/api/v1/spaces/${encodeURIComponent(activeProjectSpace.id)}/preparation-works/${encodeURIComponent(workId)}`;
    }
    const group = activeGroup();
    if (!group) return null;
    return `/api/v1/groups/${encodeURIComponent(group.id)}/preparation-works/${encodeURIComponent(workId)}`;
  }

  function releaseWorkBlobs() {
    workState.blobUrls.forEach((url) => { try { URL.revokeObjectURL(url); } catch (_) {} });
    workState.blobUrls = [];
  }

  async function fetchWorkFileBlobUrl(workId, file) {
    // Las rutas de visionado exigen token: se solicita como blob y se sirve
    // desde memoria para que <audio>, <video> y <iframe> funcionen.
    const base = workStorageBase(workId);
    if (!base) throw new Error("No hay proyecto ni grupo activo.");
    const headers = new Headers();
    if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
    const response = await fetch(`${base}/files/${encodeURIComponent(file.file_id)}/view`, {
      headers, credentials: "same-origin",
    });
    if (!response.ok) throw new Error("No se pudo abrir el archivo (" + response.status + ")");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    workState.blobUrls.push(url);
    return url;
  }

  function workTitle() {
    return activeProjectSpace ? activeProjectSpace.name : (activeGroup() ? activeGroup().name : "");
  }

  async function openWorkModal() {
    let group = activeGroup();
    if (!group && !activeProjectSpace && agendaLoaded) activateDefaultPersonalProject();
    group = activeGroup();
    if (!activeProjectSpace && !group) {
      showMessage("dash-event-message", "Elige un grupo o un proyecto para trabajar sus obras.", "error");
      return;
    }
    releaseWorkBlobs();
    workState.selected = null;
    workState.files = {};
    $("work-modal-subtitle").textContent = `Obras de «${workTitle()}»: partitura, voces, MIDI y vídeo.`;
    $("work-message").textContent = "";
    $("work-player").classList.add("hidden");
    const hint = document.createElement("div");
    hint.className = "work-empty";
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "♪";
    const text = document.createElement("p");
    text.textContent = "Elige una obra a la izquierda para ver su partitura y escuchar sus voces.";
    hint.append(icon, text);
    $("work-stage").replaceChildren(hint);
    $("work-modal").classList.remove("hidden");
    await loadWorkList();
  }

  function closeWorkModal() {
    $("work-modal").classList.add("hidden");
    releaseWorkBlobs();
    $("work-stage").replaceChildren();
    $("work-player").replaceChildren();
  }

  async function loadWorkList() {
    const list = $("work-list");
    list.replaceChildren();
    if (!activeProjectSpace && !activeGroup()) {
      const missing = document.createElement("p");
      missing.className = "work-list-empty";
      missing.textContent = "No hay proyecto ni grupo activo.";
      list.append(missing);
      return;
    }
    try {
      const path = activeProjectSpace
        ? `/api/v1/spaces/${encodeURIComponent(activeProjectSpace.id)}/preparation-works`
        : `/api/v1/groups/${encodeURIComponent(activeGroup().id)}/preparation-works`;
      const works = await request(path);
      workState.works = Array.isArray(works) ? works : [];
    } catch (error) {
      showMessage("work-message", error.message, "error");
      workState.works = [];
    }
    if (!workState.works.length) {
      const empty = document.createElement("p");
      empty.className = "work-list-empty";
      empty.textContent = "Todavía no hay obras en este proyecto. Usa «Añadir obra».";
      list.append(empty);
      return;
    }
    workState.works.forEach((work) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "work-item";
      button.dataset.workId = work.id;
      const title = document.createElement("strong");
      title.textContent = work.title || "Sin título";
      const meta = document.createElement("small");
      meta.textContent = [
        work.composer || "Autor sin indicar",
        work.destination_type === "program" ? (work.event_name || "Programa") : "Repertorio",
      ].join(" · ");
      button.append(title, meta);
      button.addEventListener("click", () => { void selectWork(work); });
      list.append(button);
    });
  }

  async function loadWorkFiles(work) {
    if (workState.files[work.id]) return workState.files[work.id];
    const base = workStorageBase(work.id);
    if (!base) return [];
    const files = await request(`${base}/files`);
    const list = Array.isArray(files) ? files : [];
    workState.files[work.id] = list;
    return list;
  }

  function availableWorkActions(files) {
    const actions = { partitura: [], voces: [], midi: [], audio: [], video: [] };
    files.forEach((file) => {
      const kind = workFileKind(file);
      if (kind === "score") actions.partitura.push(file);
      else if (kind === "part") actions.voces.push(file);
      else if (kind === "midi") actions.midi.push(file);
      else if (kind === "audio") actions.audio.push(file);
      else if (kind === "video") actions.video.push(file);
    });
    return actions;
  }

  function workActionButton(label, onClick, disabled) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button button-outline button-small";
    button.textContent = label;
    button.disabled = Boolean(disabled);
    if (!disabled) button.addEventListener("click", onClick);
    return button;
  }

  function renderWorkPlayer(work) {
    const player = $("work-player");
    player.replaceChildren();
    player.classList.remove("hidden");
    const myParts = parseMyParts(activeGroup());
    if (myParts.length) {
      const mine = document.createElement("span");
      mine.className = "badge";
      mine.textContent = `Tu parte: ${myParts.join(", ")}`;
      player.append(mine);
    }
    if (!work.files.length) {
      const note = document.createElement("p");
      note.className = "work-player-empty";
      note.textContent = "Esta obra no tiene archivos adjuntos todavía.";
      player.append(note);
      return;
    }
    const matchingFiles = myParts.length
      ? work.files.filter((file) => fileMatchesMyParts(file, myParts))
      : work.files;
    const filteredOutCount = work.files.length - matchingFiles.length;
    const visibleFiles = (myParts.length && !workState.showAllFiles && matchingFiles.length)
      ? matchingFiles
      : work.files;
    if (filteredOutCount > 0) {
      const toggle = workActionButton(
        workState.showAllFiles
          ? "Ver solo mis partes"
          : `Ver todos los archivos (${work.files.length})`,
        () => {
          workState.showAllFiles = !workState.showAllFiles;
          renderWorkPlayer(work);
        },
      );
      player.append(toggle);
    }
    const groups = availableWorkActions(visibleFiles);
    const audioKinds = [
      { key: "voces", label: "Voces" },
      { key: "midi", label: "MIDI" },
      { key: "audio", label: "Audio" },
    ].filter((item) => groups[item.key].length);

    if (groups.partitura.length) {
      const toolbar = document.createElement("div");
      toolbar.className = "work-player-track";
      const label = document.createElement("span");
      label.className = "work-player-label";
      label.textContent = "Partitura";
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Partitura a mostrar");
      groups.partitura.forEach((file) => select.append(new Option(file.name || file.original_name || "Partitura", file.file_id)));
      if (myParts.length) {
        const mine = groups.partitura.find((file) => partMatches(file.part_label, myParts));
        if (mine) select.value = mine.file_id;
      }
      select.addEventListener("change", () => {
        const file = groups.partitura.find((item) => item.file_id === select.value);
        if (file) void showPartitura(work, file);
      });
      const download = workActionButton("Descargar", () => {
        const file = groups.partitura.find((item) => item.file_id === select.value);
        if (file) void downloadWorkFile(work, file);
      });
      toolbar.append(label, select, download);
      player.append(toolbar);
    }

    audioKinds.forEach((item) => {
      const list = groups[item.key];
      const track = document.createElement("div");
      track.className = "work-player-track";
      const label = document.createElement("span");
      label.className = "work-player-label";
      label.textContent = item.label;
      track.append(label);
      if (list.length <= 6) {
        const chips = document.createElement("div");
        chips.className = "work-voice-chips";
        list.forEach((file) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "work-voice-btn";
          const shortLbl = file.part_label || file.name || "Audio";
          btn.textContent = `▶ ${shortLbl}`;
          btn.addEventListener("click", () => {
            player.querySelectorAll(".work-voice-btn.active").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            void playWorkAudio(work, file, `${item.label} · ${shortLbl}`);
          });
          chips.append(btn);
        });
        track.append(chips);
      } else {
        const select = document.createElement("select");
        select.setAttribute("aria-label", `Archivo de ${item.label}`);
        list.forEach((file) => {
          select.append(new Option(file.part_label ? `${file.part_label} · ${file.name || ""}` : (file.name || "Archivo"), file.file_id));
        });
        if (myParts.length) {
          const mine = list.find((file) => partMatches(file.part_label, myParts));
          if (mine) select.value = mine.file_id;
        }
        const play = workActionButton("▶ Escuchar", () => {
          const file = list.find((entry) => entry.file_id === select.value);
          if (file) void playWorkAudio(work, file, `${item.label}${file.part_label ? " · " + file.part_label : ""}`);
        });
        track.append(select, play);
      }
      player.append(track);
    });

    if (groups.video.length) {
      const track = document.createElement("div");
      track.className = "work-player-track";
      const label = document.createElement("span");
      label.className = "work-player-label";
      label.textContent = "Vídeo";
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Vídeo completo");
      groups.video.forEach((file) => select.append(new Option(file.name || "Vídeo", file.file_id)));
      const open = workActionButton("Ver vídeo completo", () => {
        const file = groups.video.find((entry) => entry.file_id === select.value);
        if (file) void openWorkVideo(work, file);
      });
      track.append(label, select, open);
      player.append(track);
    }

    // Reproductor de audio fijo: la voz y el MIDI se pueden escuchar mientras
    // se ve la partitura (el audio convive con el visor en la misma pantalla).
    const audio = document.createElement("audio");
    audio.id = "work-audio";
    audio.controls = true;
    audio.preload = "none";
    audio.className = "work-audio";
    player.append(audio);
  }

  async function showPartitura(work, file) {
    const stage = $("work-stage");
    stage.replaceChildren();
    const loading = document.createElement("div");
    loading.className = "work-empty";
    loading.textContent = "Cargando partitura…";
    stage.append(loading);
    try {
      const url = await fetchWorkFileBlobUrl(work.id, file);
      stage.replaceChildren();
      const name = String(file.name || file.original_name || "").toLowerCase();
      if (name.endsWith(".pdf")) {
        const frame = document.createElement("iframe");
        frame.className = "work-frame";
        frame.title = file.name || "Partitura";
        frame.src = url;
        stage.append(frame);
      } else {
        // MusicXML/MXL: el navegador no lo renderiza; se ofrece descarga.
        const box = document.createElement("div");
        box.className = "work-empty";
        const text = document.createElement("p");
        text.textContent = `${file.name || "Partitura"} es un archivo MusicXML: descárgalo para abrirlo en tu editor.`;
        box.append(text, workActionButton("Descargar partitura", () => { void downloadWorkFile(work, file); }));
        stage.append(box);
      }
    } catch (error) {
      stage.replaceChildren();
      const box = document.createElement("div");
      box.className = "work-empty";
      box.textContent = error.message;
      stage.append(box);
    }
  }

  async function playWorkAudio(work, file, label) {
    const audio = $("work-audio");
    if (!audio) return;
    showMessage("work-message", `Cargando ${label}…`);
    try {
      const url = await fetchWorkFileBlobUrl(work.id, file);
      audio.src = url;
      await audio.play();
      showMessage("work-message", `Escuchando ${label}.`, "success");
    } catch (error) {
      showMessage("work-message", error.message, "error");
    }
  }

  async function openWorkVideo(work, file) {
    const body = $("video-body");
    body.replaceChildren();
    $("video-modal-title").textContent = work.title ? `${work.title} · vídeo` : "Vídeo";
    $("video-modal").classList.remove("hidden");
    body.textContent = "Cargando vídeo…";
    try {
      const url = await fetchWorkFileBlobUrl(work.id, file);
      body.replaceChildren();
      const video = document.createElement("video");
      video.controls = true;
      video.autoplay = true;
      video.className = "work-video";
      video.src = url;
      body.append(video);
    } catch (error) {
      body.textContent = error.message;
    }
  }

  async function downloadWorkFile(work, file) {
    const base = workStorageBase(work.id);
    if (!base) return;
    try {
      await downloadBlob(`${base}/files/${encodeURIComponent(file.file_id)}/download`, file.name || "archivo");
    } catch (error) {
      showMessage("work-message", error.message, "error");
    }
  }

  async function selectWork(work) {
    workState.selected = work;
    Array.from($("work-list").querySelectorAll(".work-item")).forEach((item) => {
      item.classList.toggle("active", item.dataset.workId === work.id);
    });
    $("work-message").textContent = "";
    $("work-stage").replaceChildren();
    const loading = document.createElement("div");
    loading.className = "work-empty";
    loading.textContent = "Cargando obra…";
    $("work-stage").append(loading);
    try {
      const files = await loadWorkFiles(work);
      work.files = files || [];
      renderWorkPlayer(work);
      const scores = availableWorkActions(work.files).partitura;
      if (scores.length) {
        const myParts = parseMyParts(activeGroup());
        const mine = myParts.length
          ? scores.find((file) => partMatches(file.part_label, myParts))
          : null;
        await showPartitura(work, mine || scores[0]);
      } else {
        const box = document.createElement("div");
        box.className = "work-empty";
        box.innerHTML = '<span aria-hidden="true">♪</span><p>Esta obra no tiene partitura adjunta. Puedes escuchar sus voces o su MIDI.</p>';
        $("work-stage").replaceChildren(box);
      }
    } catch (error) {
      $("work-stage").replaceChildren();
      showMessage("work-message", error.message, "error");
    }
  }

  async function openWorkModalFor(workId) {
    await openWorkModal();
    const work = workState.works.find((item) => item.id === workId);
    if (work) void selectWork(work);
  }

  $("repertoire-work").addEventListener("click", () => { void openWorkModal(); });
  $("work-toggle-list")?.addEventListener("click", () => {
    const panel = document.querySelector(".work-panel");
    if (!panel) return;
    const collapsed = panel.classList.toggle("list-collapsed");
    $("work-toggle-list").setAttribute("aria-expanded", collapsed ? "false" : "true");
  });
  $("work-fullscreen")?.addEventListener("click", async () => {
    const panel = document.querySelector(".work-panel");
    if (!panel) return;
    try {
      if (!document.fullscreenElement) {
        await panel.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (_) {}
  });
  document.addEventListener("fullscreenchange", () => {
    const btn = $("work-fullscreen");
    if (!btn) return;
    btn.textContent = document.fullscreenElement ? "✕ Salir pantalla completa" : "⛶ Pantalla completa";
  });
  $("work-close").addEventListener("click", () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    closeWorkModal();
  });
  $("work-modal").addEventListener("click", (event) => {
    if (event.target === $("work-modal")) closeWorkModal();
  });
  $("video-close").addEventListener("click", () => {
    const video = $("video-body").querySelector("video");
    if (video) video.pause();
    $("video-body").replaceChildren();
    $("video-modal").classList.add("hidden");
  });
  $("video-modal").addEventListener("click", (event) => {
    if (event.target === $("video-modal")) $("video-close").click();
  });


  $("logout-button").addEventListener("click",async()=>{
    try{if(accessToken)await request("/api/v1/auth/logout",{method:"POST"},false);}catch(_){}
    try{const o=ssoAuthOrigin();if(o)await fetch(`${o}/auth/sso/logout`,{method:"POST",credentials:"include"});}catch(_){}
    accessToken=null;currentDraft=null;showLogin();
  });
  if (["chorus-app", "localhost", "127.0.0.1"].includes(location.hostname)) {
    document.querySelectorAll('a[href^="https://auth.openmusicrepository.com/"]').forEach((link) => {
      link.href = link.href.replace("https://auth.openmusicrepository.com/", "http://osap-auth/");
    });
  }
  const query = new URLSearchParams(location.search);
  const embedMode = query.get("embed");
  if (embedMode === "admin-entities") {
    document.body.classList.add("is-embed-admin");
    const embedRoot = $("embed-admin-entities");
    if (embedRoot) embedRoot.classList.remove("hidden");
    let embedGroups = [];

    const renderEmbedGroups = () => {
      const list = $("embed-admin-list");
      if (!list) return;
      list.replaceChildren();
      const needle = ($("embed-admin-search")?.value || "").trim().toLowerCase();
      const filtered = needle
        ? embedGroups.filter((g) => `${g.name || ""} ${g.kind || ""} ${g.type_code || ""}`.toLowerCase().includes(needle))
        : embedGroups;
      if (!filtered.length) {
        const empty = document.createElement("p");
        empty.className = "muted small";
        empty.textContent = needle ? "No hay entidades que coincidan con la búsqueda." : "Todavía no hay entidades en Chorus.";
        list.append(empty);
        return;
      }
      filtered.forEach((g) => {
        const row = document.createElement("div");
        row.className = "embed-entity-row";
        const meta = document.createElement("div");
        meta.className = "embed-entity-meta";
        const title = document.createElement("div");
        title.className = "embed-entity-name";
        title.textContent = g.name || g.id;
        const badges = document.createElement("div");
        badges.className = "embed-entity-badges";
        const kindTxt = g.kind || g.type_code || "entidad";
        badges.textContent = `${kindTxt} · ${g.member_count ?? 0} miembros (${g.manager_count ?? 0} gestores) · ${g.section_count ?? 0} voces/secciones · ${g.role_count ?? 0} cargos/roles`;
        meta.append(title, badges);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "button button-primary button-small";
        btn.textContent = "Gestionar";
        btn.addEventListener("click", () => {
          void openGroupAdmin(g);
        });
        row.append(meta, btn);
        list.append(row);
      });
    };

    const loadEmbedGroups = async () => {
      showMessage("embed-admin-message", "Cargando entidades…", "");
      try {
        embedGroups = await request("/api/v1/admin/groups");
        showMessage("embed-admin-message", "", "");
        renderEmbedGroups();
      } catch (error) {
        showMessage("embed-admin-message", error.message || "No se pudieron cargar las entidades.", "error");
      }
    };

    $("embed-admin-search")?.addEventListener("input", renderEmbedGroups);
    $("embed-admin-refresh")?.addEventListener("click", () => { void loadEmbedGroups(); });
    $("embed-admin-new-toggle")?.addEventListener("click", () => {
      $("embed-admin-new-form")?.classList.toggle("hidden");
      $("embed-admin-new-name")?.focus();
    });
    $("embed-admin-new-cancel")?.addEventListener("click", () => {
      $("embed-admin-new-form")?.classList.add("hidden");
    });
    $("embed-admin-new-form")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const name = ($("embed-admin-new-name")?.value || "").trim();
      const kind = $("embed-admin-new-kind")?.value || "coral";
      if (!name) return;
      try {
        const created = await request("/api/v1/groups", {
          method: "POST",
          body: JSON.stringify({ name, kind }),
        });
        $("embed-admin-new-name").value = "";
        $("embed-admin-new-form")?.classList.add("hidden");
        await loadEmbedGroups();
        if (created && created.id) void openGroupAdmin(created);
      } catch (error) {
        showMessage("embed-admin-message", error.message || "No se pudo crear la entidad.", "error");
      }
    });

    $("ga-close")?.addEventListener("click", () => { void loadEmbedGroups(); });
    $("ga-cancel")?.addEventListener("click", () => { void loadEmbedGroups(); });

    const trustedParentOrigins = new Set([
      "https://app.openmusicrepository.com",
      "http://osap-app",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:8000",
      "http://127.0.0.1:8000",
    ]);
    let embedLoaded = false;
    window.addEventListener("message", (event) => {
      if (!trustedParentOrigins.has(event.origin)) return;
      const msg = event.data;
      if (msg && msg.type === "osap-admin-token" && typeof msg.access_token === "string" && msg.access_token) {
        accessToken = msg.access_token;
        if (!embedLoaded) {
          embedLoaded = true;
          void loadEmbedGroups();
        }
      }
    });
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "chorus-embed-ready" }, "*");
    }
    void refreshSession().then((ok) => {
      if (ok && !embedLoaded) {
        embedLoaded = true;
        void loadEmbedGroups();
      }
    });
    return;
  }
  const handoffToken = query.get("token");
  const hashToken = new URLSearchParams(location.hash.replace(/^#/, "")).get("access_token");
  if (handoffToken) {
    // Los enlaces antiguos de OSAP traían tokens (incluido el refresh
    // compartido). Se ignoran y se crea una sesión OIDC propia de Chorus.
    clearOidcAutoAt();
    history.replaceState(null, "", location.pathname + location.hash);
    maybeAutoOidc();
  } else if (hashToken) {
    clearOidcAutoAt();
    history.replaceState(null, "", location.pathname + location.search);
    void completeOidc(hashToken);
  } else {
    const local = query.get("local") === "1";
    const hasChorusSession = document.cookie
      .split("; ")
      .some((part) => part.startsWith("chorus_oidc=1"));
    if (!hasChorusSession) {
      // Migración: descartar cookies heredadas del handoff que compartía el
      // refresh de OSAP. La sesión válida de Chorus se crea por OIDC.
      document.cookie = "chorus_refresh=; Max-Age=0; path=/api/v1/auth";
      if (!local) {
        clearOidcAutoAt();
        maybeAutoOidc();
        return;
      }
    }
    refreshSession().then(async(ok)=>{
      if(!ok){maybeAutoOidc();return;}
      try{const profile=await request("/api/v1/auth/me",{},false);if(profile.onboarding && profile.onboarding.required){showMessage("login-error","Completa primero el alta de tu cuenta OSAP.","error");return;}showWorkspace(profile.nickname || profile.email || profile.user_id, profile);}
      catch(_){accessToken=null;}
    });
  }
})();


