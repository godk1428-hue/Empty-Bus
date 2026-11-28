(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  /* ================= autenticação (demo/MVP, sem backend) ================= */
  var USERS_KEY = "emptybus-gmap-users";
  var SESSION_KEY = "emptybus-gmap-session";
  function loadUsers() { try { return JSON.parse(localStorage.getItem(USERS_KEY) || "[]"); } catch (e) { return []; } }
  function saveUsers(l) { try { localStorage.setItem(USERS_KEY, JSON.stringify(l)); } catch (e) {} }
  function setSession(email) { try { localStorage.setItem(SESSION_KEY, email); } catch (e) {} }
  function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} }
  function getSession() { try { return localStorage.getItem(SESSION_KEY); } catch (e) { return null; } }

  function showError(el, msg) { el.textContent = msg; el.classList.add("show"); }
  function hideError(el) { el.classList.remove("show"); el.textContent = ""; }

  function showApp() {
    $("authScreen").style.display = "none";
    $("appScreen").style.display = "block";
    initMap();
  }
  function showAuth() {
    $("appScreen").style.display = "none";
    $("authScreen").style.display = "flex";
  }
  function showCard(which) {
    $("loginCard").style.display = which === "login" ? "block" : "none";
    $("cadastroCard").style.display = which === "cadastro" ? "block" : "none";
    hideError($("loginError"));
    hideError($("cadastroError"));
  }
  $("toCadastro").addEventListener("click", function () { showCard("cadastro"); });
  $("toLogin").addEventListener("click", function () { showCard("login"); });

  function socialLoginPlaceholder(provider) {
    var errEl = $("loginError");
    showError(errEl, "Login com " + provider + " ainda não está disponível nesta versão de demonstração.");
  }
  $("googleLoginBtn").addEventListener("click", function () { socialLoginPlaceholder("Google"); });
  $("appleLoginBtn").addEventListener("click", function () { socialLoginPlaceholder("Apple"); });

  $("loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var errEl = $("loginError"); hideError(errEl);
    var email = $("loginEmail").value.trim().toLowerCase();
    var senha = $("loginSenha").value;
    if (!email || !senha) { showError(errEl, "Preencha e-mail e senha."); return; }
    var user = loadUsers().filter(function (u) { return u.email === email; })[0];
    if (!user || user.senha !== senha) { showError(errEl, "E-mail ou senha incorretos."); return; }
    setSession(email);
    showApp();
  });

  $("cadastroForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var errEl = $("cadastroError"); hideError(errEl);
    var nome = $("cadNome").value.trim();
    var email = $("cadEmail").value.trim().toLowerCase();
    var senha = $("cadSenha").value;
    var senha2 = $("cadSenha2").value;
    var nasc = $("cadNasc").value;
    if (!nome || !email || !senha || !senha2 || !nasc) { showError(errEl, "Preencha todos os campos."); return; }
    if (senha !== senha2) { showError(errEl, "As senhas não coincidem."); return; }
    if (senha.length < 4) { showError(errEl, "A senha deve ter pelo menos 4 caracteres."); return; }
    var users = loadUsers();
    if (users.some(function (u) { return u.email === email; })) { showError(errEl, "Já existe uma conta com esse e-mail."); return; }
    users.push({ nome: nome, email: email, senha: senha, nasc: nasc });
    saveUsers(users);
    setSession(email);
    showApp();
  });

  $("logoutBtn").addEventListener("click", function () {
    clearSession();
    $("loginForm").reset();
    $("cadastroForm").reset();
    showCard("login");
    showAuth();
  });

  var session = getSession();
  if (session && loadUsers().some(function (u) { return u.email === session; })) {
    showApp();
  }

  /* ================= mapa real do Google + localização ================= */
  var DEFAULT_COORDS = { lat: -8.0578, lng: -34.8829 }; // Recife, PE
  var mapInitialized = false;
  var mapSkeletonTimer = null;

  function embedUrl(lat, lng, zoom) {
    return "https://maps.google.com/maps?q=" + lat + "," + lng + "&z=" + (zoom || 16) + "&output=embed";
  }

  function setMap(lat, lng, zoom) {
    var frame = $("gmap");
    var sk = $("skeleton");
    clearTimeout(mapSkeletonTimer);
    sk.classList.remove("hidden");
    $("skeletonMsg").textContent = "Carregando o Google Maps…";
    frame.onload = function () {
      sk.classList.add("hidden");
      clearTimeout(mapSkeletonTimer);
    };
    // se o Google Maps demorar demais (ou o evento onload não disparar,
    // o que pode acontecer com alguns bloqueadores), destrava a tela mesmo assim
    mapSkeletonTimer = setTimeout(function () { sk.classList.add("hidden"); }, 6000);
    frame.src = embedUrl(lat, lng, zoom);
  }

  function initMap() {
    if (mapInitialized) return;
    mapInitialized = true;
    setMap(DEFAULT_COORDS.lat, DEFAULT_COORDS.lng, 12);
  }

  function fmtCoord(v) { return v.toFixed(5); }

  function applyLocation(lat, lng, accuracy, simulated) {
    setMap(lat, lng, 16);
    $("coordGrid").style.display = "grid";
    $("latVal").textContent = fmtCoord(lat);
    $("lngVal").textContent = fmtCoord(lng);
    var link = $("openGmapLink");
    link.href = "https://www.google.com/maps?q=" + lat + "," + lng;
    link.style.display = "inline-block";
    var statusEl = $("locStatus");
    statusEl.textContent = simulated
      ? "Localização informada manualmente."
      : "Localização ativa" + (accuracy ? " (precisão ~" + Math.round(accuracy) + " m)" : "") + ".";
    var btn = $("locBtn");
    btn.textContent = "Atualizar localização";
    btn.className = "ghost-btn on";
    $("manualBox").style.display = "none";
  }

  function requestLocation() {
    var statusEl = $("locStatus"), btn = $("locBtn");
    if (!navigator.geolocation) {
      statusEl.textContent = "Este navegador não suporta geolocalização.";
      $("manualBox").style.display = "block";
      return;
    }
    statusEl.textContent = "Obtendo sua localização…";
    btn.disabled = true;
    navigator.geolocation.getCurrentPosition(function (pos) {
      btn.disabled = false;
      applyLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, false);
    }, function () {
      btn.disabled = false;
      statusEl.textContent = "Não foi possível obter sua localização (permissão negada ou indisponível).";
      btn.textContent = "Tentar novamente";
      btn.className = "ghost-btn simulate";
      $("manualBox").style.display = "block";
    }, { enableHighAccuracy: true, timeout: 8000 });
  }

  $("locBtn").addEventListener("click", requestLocation);

  $("manualBtn").addEventListener("click", function () {
    var lat = parseFloat($("manualLat").value.replace(",", "."));
    var lng = parseFloat($("manualLng").value.replace(",", "."));
    if (isNaN(lat) || isNaN(lng)) {
      alert("Informe latitude e longitude válidas.");
      return;
    }
    applyLocation(lat, lng, null, true);
  });
})();
