/**
 * UI partilhada entre app Electron (index + renderer.js) e prévia (preview + preview.js).
 * Carregar antes de renderer.js / preview.js.
 */
(function (global) {
  var THEME_KEY = 'mensagemSistema_uiTheme';
  var WHATSNEW_KEY = 'mensagemSistema_whatsNewDismissedFor';

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }

  global.MsUi = global.MsUi || {};
  /** Quando true, o próximo `change` do drawer não grava em localStorage (ex.: pausa durante boas-vindas). */
  global.MsUi._suppressDrawerPersist = false;

  global.MsUi.THEME_KEY = THEME_KEY;
  global.MsUi.WHATSNEW_KEY = WHATSNEW_KEY;

  global.MsUi.applyStoredThemeEarly = function () {
    try {
      var t = localStorage.getItem(THEME_KEY);
      if (t === 'light' || t === 'dark' || t === 'night' || t === 'marathon') {
        document.documentElement.setAttribute('data-theme', t);
        return t;
      }
    } catch (_) {}
    return null;
  };

  global.MsUi.applyTheme = function (theme) {
    var t = theme === 'light' || theme === 'dark' || theme === 'night' || theme === 'marathon' ? theme : 'marathon';
    document.documentElement.setAttribute('data-theme', t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch (_) {}
  };

  global.MsUi.initThemeController = function (toggleEl) {
    if (!toggleEl) return;
    var current = document.documentElement.getAttribute('data-theme') || 'night';
    toggleEl.checked = current === 'light';
    toggleEl.addEventListener('change', function () {
      global.MsUi.applyTheme(toggleEl.checked ? 'light' : 'night');
    });
  };

  global.MsUi.showToast = function (message, variant) {
    var host = document.getElementById('toastHost');
    if (!host) return;
    var alertClass =
      variant === 'error'
        ? 'alert-error'
        : variant === 'success'
          ? 'alert-success'
          : variant === 'warning'
            ? 'alert-warning'
            : 'alert-info';
    var wrap = document.createElement('div');
    wrap.className = 'alert ' + alertClass + ' shadow-lg text-sm py-2 px-3';
    wrap.setAttribute('role', 'status');
    wrap.innerHTML = '<span>' + escapeHtml(message) + '</span>';
    host.appendChild(wrap);
    setTimeout(function () {
      wrap.classList.add('opacity-0', 'transition-opacity', 'duration-300');
      setTimeout(function () {
        wrap.remove();
      }, 350);
    }, 3200);
  };

  var currentWelcomeVersion = '';
  var lastFocusBeforeWelcome = null;
  var welcomeListenersBound = false;
  var welcomeEscapeHandler = null;
  /** Estado do drawer antes de abrir boas-vindas (`null` = overlay fechado ou sem alteração). */
  var welcomeDrawerCheckedBefore = null;

  function syncMainDrawerToggleAria() {
    var drawerInput = document.getElementById('main-drawer');
    var toggle = document.getElementById('btnDrawerToggle');
    if (!drawerInput || !toggle) return;
    var open = !!drawerInput.checked;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Fechar menu lateral' : 'Abrir menu lateral');
  }

  /**
   * DaisyUI com drawer aberto aplica regras a `html` que, com overlay + inert, deixam o `drawer-side` “à rasca”.
   * Fechamos o toggle só enquanto o overlay está visível e restauramos depois, sem mudar a preferência em disco.
   */
  function pauseDrawerForWelcome() {
    var drawerInput = document.getElementById('main-drawer');
    if (!drawerInput) return;
    welcomeDrawerCheckedBefore = !!drawerInput.checked;
    if (welcomeDrawerCheckedBefore) {
      global.MsUi._suppressDrawerPersist = true;
      drawerInput.checked = false;
      drawerInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function restoreDrawerAfterWelcome() {
    if (welcomeDrawerCheckedBefore === null) return;
    var wasOpen = welcomeDrawerCheckedBefore;
    welcomeDrawerCheckedBefore = null;
    var drawerInput = document.getElementById('main-drawer');
    if (!drawerInput) return;
    if (!!drawerInput.checked !== wasOpen) {
      global.MsUi._suppressDrawerPersist = true;
      drawerInput.checked = wasOpen;
      drawerInput.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      syncMainDrawerToggleAria();
    }
  }

  function setMainAppInert(on) {
    var root = document.getElementById('msMainAppRoot');
    if (!root) return;
    try {
      if (on) {
        root.setAttribute('inert', '');
      } else {
        root.removeAttribute('inert');
      }
    } catch (_) {}
  }

  function isWelcomeOverlayOpen(overlay) {
    return overlay && !overlay.classList.contains('hidden');
  }

  function closeWelcomeOverlay(overlay, btnClose) {
    if (!overlay) return;
    overlay.classList.add('hidden');
    overlay.classList.remove('flex', 'items-center', 'justify-center');
    restoreDrawerAfterWelcome();
    setMainAppInert(false);
    if (welcomeEscapeHandler) {
      document.removeEventListener('keydown', welcomeEscapeHandler, true);
      welcomeEscapeHandler = null;
    }
    if (lastFocusBeforeWelcome && typeof lastFocusBeforeWelcome.focus === 'function') {
      try {
        lastFocusBeforeWelcome.focus();
      } catch (_) {}
    }
  }

  function openWelcomeOverlay(overlay, btnClose) {
    lastFocusBeforeWelcome = document.activeElement;
    pauseDrawerForWelcome();
    setMainAppInert(true);
    overlay.classList.remove('hidden');
    overlay.classList.add('flex', 'items-center', 'justify-center');

    if (welcomeEscapeHandler) {
      document.removeEventListener('keydown', welcomeEscapeHandler, true);
    }
    welcomeEscapeHandler = function (e) {
      if (e.key === 'Escape' && isWelcomeOverlayOpen(overlay)) {
        e.preventDefault();
        e.stopPropagation();
        closeWelcomeOverlay(overlay, btnClose);
      }
    };
    document.addEventListener('keydown', welcomeEscapeHandler, true);

    requestAnimationFrame(function () {
      if (btnClose && typeof btnClose.focus === 'function') {
        try {
          btnClose.focus();
        } catch (_) {}
      }
    });
  }

  /**
   * @param {string|number} version - versão da app (ex.: 1.0.0)
   */
  global.MsUi.setupWelcomeModal = function (version) {
    currentWelcomeVersion = String(version == null ? '' : version);
    var overlay = document.getElementById('whatsNewModal');
    var badge = document.getElementById('whatsNewVersionBadge');
    var btnClose = document.getElementById('btnCloseWhatsNew');
    var btnDismiss = document.getElementById('btnDismissWhatsNew');
    var btnAgain = document.getElementById('btnShowWelcomeAgain');
    var panel = overlay ? overlay.querySelector('.ms-whats-new-panel') : null;

    if (badge) badge.textContent = currentWelcomeVersion ? 'v' + currentWelcomeVersion : '';
    if (!overlay) return;

    if (!welcomeListenersBound) {
      welcomeListenersBound = true;
      if (btnClose) {
        btnClose.addEventListener('click', function () {
          closeWelcomeOverlay(overlay, btnClose);
        });
      }
      if (btnDismiss) {
        btnDismiss.addEventListener('click', function () {
          try {
            localStorage.setItem(WHATSNEW_KEY, currentWelcomeVersion);
          } catch (_) {}
          closeWelcomeOverlay(overlay, btnClose);
        });
      }
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) {
          closeWelcomeOverlay(overlay, btnClose);
        }
      });
      if (panel) {
        panel.addEventListener('click', function (e) {
          e.stopPropagation();
        });
      }
      if (btnAgain) {
        btnAgain.addEventListener('click', function () {
          try {
            localStorage.removeItem(WHATSNEW_KEY);
          } catch (_) {}
          openWelcomeOverlay(overlay, btnClose);
        });
      }
    }

    var dismissed = false;
    try {
      dismissed = localStorage.getItem(WHATSNEW_KEY) === currentWelcomeVersion;
    } catch (_) {}
    if (!dismissed) {
      openWelcomeOverlay(overlay, btnClose);
    }
  };

  var SIDEBAR_KEY = 'mensagemSistema_sidebarOpen';

  /**
   * Drawer DaisyUI: sem lg:drawer-open fixo — estado inicial e preferência em desktop (localStorage).
   * Mobile: menu começa fechado. Desktop: aberto por defeito ou valor guardado.
   */
  global.MsUi.initMainDrawer = function () {
    var drawerInput = document.getElementById('main-drawer');
    var toggle = document.getElementById('btnDrawerToggle');
    if (!drawerInput) return;

    function initState() {
      if (typeof window.innerWidth === 'number' && window.innerWidth < 1024) {
        drawerInput.checked = false;
      } else {
        try {
          var v = localStorage.getItem(SIDEBAR_KEY);
          if (v === '0') drawerInput.checked = false;
          else drawerInput.checked = true;
        } catch (_) {
          drawerInput.checked = true;
        }
      }
      syncMainDrawerToggleAria();
    }

    initState();

    drawerInput.addEventListener('change', function () {
      if (global.MsUi._suppressDrawerPersist) {
        global.MsUi._suppressDrawerPersist = false;
        syncMainDrawerToggleAria();
        return;
      }
      try {
        if (window.innerWidth >= 1024) {
          localStorage.setItem(SIDEBAR_KEY, drawerInput.checked ? '1' : '0');
        }
      } catch (_) {}
      syncMainDrawerToggleAria();
    });
  };

  /**
   * Barra de título custom (Electron Windows/Linux, janela sem frame).
   */
  global.MsUi.initElectronTitlebar = function () {
    var bar = document.getElementById('electronTitlebar');
    if (!bar || !window.api || typeof window.api.windowChrome !== 'function') return;
    bar.classList.remove('hidden');
    bar.classList.add('flex');

    var maxIcon = document.getElementById('titlebarMaxIcon');
    function setMaxIcon(maximized) {
      if (!maxIcon) return;
      if (maximized) {
        maxIcon.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 12 12" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="3" y="4" width="7" height="7" rx="0.5"/><rect x="2" y="2" width="7" height="7" rx="0.5"/></svg>';
      } else {
        maxIcon.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 12 12" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="1" y="1" width="10" height="10" rx="0.5"/></svg>';
      }
    }

    var minBtn = document.getElementById('titlebarMin');
    var maxBtn = document.getElementById('titlebarMax');
    var closeBtn = document.getElementById('titlebarClose');
    if (minBtn) {
      minBtn.addEventListener('click', function () {
        window.api.windowChrome('minimize');
      });
    }
    if (maxBtn) {
      maxBtn.addEventListener('click', function () {
        window.api.windowChrome('maximize-toggle').then(function (r) {
          if (r && typeof r.maximized === 'boolean') setMaxIcon(r.maximized);
        });
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        window.api.windowChrome('close');
      });
    }

    var dragEl = bar.querySelector('[data-titlebar-drag]');
    if (dragEl) {
      dragEl.addEventListener('dblclick', function () {
        window.api.windowChrome('maximize-toggle').then(function (r) {
          if (r && typeof r.maximized === 'boolean') setMaxIcon(r.maximized);
        });
      });
    }

    window.api.windowChrome('state').then(function (r) {
      if (r && r.ok && typeof r.maximized === 'boolean') setMaxIcon(r.maximized);
    });

    if (typeof window.api.onWindowChromeState === 'function') {
      window.api.onWindowChromeState(function (data) {
        if (data && typeof data.maximized === 'boolean') setMaxIcon(data.maximized);
      });
    }
  };
})(typeof window !== 'undefined' ? window : this);
